import http from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync, mkdirSync, createReadStream, statSync, realpathSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { basename, dirname, join, resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalog, roomCatalog, pickupMinutes, zones } from './catalogo-piloto.mjs';
import { deliveryCatalog } from './delivery-catalog.mjs';
import { localAccounts, roomRoutes, tables as cards } from './salao.mjs';
import { visits } from './visitas.mjs';

if(process.env.NODE_ENV==='production')throw Error('O servidor do piloto usa catálogo e endereços fictícios.');

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4173);
const cashierPreview = process.env.ARARAS_CAIXA_PREVIEW==='1';
const password = process.env.ARARAS_DEMO_PASSWORD || randomBytes(18).toString('base64url');
const basic = Buffer.from('Basic ' + Buffer.from('araras:' + password).toString('base64'));
const storeDir = process.env.ARARAS_DEMO_DATA || join(root, 'dados-teste');
const storeFile = join(storeDir, 'pedidos.sqlite');
const stockCatalog = new Map([...deliveryCatalog,...roomCatalog].map(item=>[item.id,item]));
const deliveryItems = new Map(deliveryCatalog.map(item=>[item.id,item]));
process.umask(0o077);
function available(id){
  const adjusted=db.prepare('SELECT COALESCE(SUM(delta),0) AS units FROM stock_changes WHERE sku=?').get(id).units;
  const used=orders.filter(o=>o.status!=='cancelado'||o.stockReturned===false).reduce((sum,o)=>sum+o.details.items.filter(i=>i.id===id).reduce((n,i)=>n+i.qty,0),0);
  return stockCatalog.get(id).stock+adjusted-used;
}
const files = {
  '/':'checkout.html','/checkout':'checkout.html','/delivery':'checkout.html','/painel':'panel.html','/pdv':'pdv.html','/ticket':'ticket.html','/ticket.js':'ticket.js',
  '/araras-operacao.css':'style.css','/checkout.js':'checkout.js','/panel.js':'panel.js','/araras-pedido.js':'../../araras-pedido.js','/araras-pedido.css':'../../araras-pedido.css',
  '/garcom':'salao.html','/caixa':'salao.html','/gestao':'salao.html','/via':'via.html','/salao.js':'salao.js','/via.js':'via.js',
  '/garcom.webmanifest':'garcom.webmanifest','/garcom-192.png':'garcom-192.png','/garcom-512.png':'garcom-512.png',
  '/idioma.js':'../../idioma.js','/idioma-textos.js':'../../idioma-textos.js','/galerias.js':'../../galerias.js'
};
const siteRoot=!cashierPreview&&process.env.ARARAS_LOCAL_SITE==='1'?realpathSync(join(root,'..')):null;
const deliveryImages=new Set(deliveryCatalog.flatMap(item=>[item.image,item.detailImage]).filter(Boolean));
for(const name of ['picanha','linguica','panceta'])deliveryImages.add('assets/gastronomy/foto-'+name+'-1120.avif');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.svg':'image/svg+xml','.gif':'image/gif','.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.ogg':'audio/ogg','.woff2':'font/woff2','.ttf':'font/ttf','.glb':'model/gltf-binary','.json':'application/json','.wasm':'application/wasm'};
function serveLocalSite(req,res,path){
 if(!['GET','HEAD'].includes(req.method))return false;
 const deliveryImage=deliveryImages.has(path.slice(1));
 if(!siteRoot&&!deliveryImage)return false;
 const baseRoot=siteRoot||realpathSync(join(root,'..'));
 if(path!=='/'&&!/^\/(?:[a-zA-Z0-9_-]+\.(?:html|css|js)|assets\/[a-zA-Z0-9_.\/-]+)$/.test(path))return false;
 if(path.split('/').some(x=>x.startsWith('.')))return false;
 const relative=path==='/'?'index.html':path.slice(1);
 try{
  let checked=realpathSync(resolve(baseRoot,relative)), info=statSync(checked);
  if(!checked.startsWith(baseRoot+sep))return false;
  if(info.isDirectory()){
   checked=realpathSync(join(checked,'index.html'));
   info=statSync(checked);
  }
  const type=mime[extname(checked).toLowerCase()];
  if(!checked.startsWith(baseRoot+sep)||!info.isFile()||!type)return false;
  if(siteRoot)res.removeHeader('Content-Security-Policy'); // Local landing uses external artwork and maps.
  const base={'Content-Type':type,'Accept-Ranges':'bytes'};
  const range=req.headers.range;
  if(range){
   const m=/^bytes=(\d+)-(\d*)$/.exec(range), start=m&&Number(m[1]), end=m&&Math.min(info.size-1,m[2]?Number(m[2]):info.size-1);
   if(!m||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end){res.writeHead(416,{'Content-Range':'bytes */'+info.size});res.end();return true;}
   res.writeHead(206,{...base,'Content-Range':'bytes '+start+'-'+end+'/'+info.size,'Content-Length':end-start+1});
   if(req.method==='HEAD')res.end();else createReadStream(checked,{start,end}).on('error',()=>res.destroy()).pipe(res);
   return true;
  }
  res.writeHead(200,{...base,'Content-Length':info.size});
  if(req.method==='HEAD')res.end();else createReadStream(checked).on('error',()=>res.destroy()).pipe(res);
  return true;
 }catch(e){if(e.code==='ENOENT'||e.code==='ENOTDIR')return false;throw e;}
}
const limit = 8192;
mkdirSync(storeDir, {recursive:true,mode:0o700});
const db = new DatabaseSync(storeFile);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, number INTEGER UNIQUE NOT NULL, idem TEXT UNIQUE NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload)));
CREATE TABLE IF NOT EXISTS store (id INTEGER PRIMARY KEY CHECK(id=1), accepting INTEGER NOT NULL CHECK(accepting IN (0,1)), changed_at TEXT);
INSERT OR IGNORE INTO store VALUES (1,0,NULL);
CREATE TABLE IF NOT EXISTS channels (mode TEXT PRIMARY KEY CHECK(mode IN ('pickup','delivery')), enabled INTEGER NOT NULL CHECK(enabled IN (0,1)));
INSERT OR IGNORE INTO channels VALUES ('pickup',0),('delivery',0);
CREATE TABLE IF NOT EXISTS channel_changes (id INTEGER PRIMARY KEY, channel TEXT NOT NULL, enabled INTEGER NOT NULL, actor TEXT NOT NULL, changed_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS delivery_pauses (sku TEXT PRIMARY KEY, actor TEXT NOT NULL, changed_at TEXT NOT NULL);`);
const pausedDelivery = db.prepare('SELECT sku FROM delivery_pauses');
const deliveryPaused = db.prepare('SELECT 1 FROM delivery_pauses WHERE sku=?');
function deliveryAvailability(){
  const paused=new Set(pausedDelivery.all().map(row=>row.sku));
  return deliveryCatalog.map(({stock,...item})=>({
    ...item,available:item.pending?0:available(item.id),deliveryPaused:paused.has(item.id)
  }));
}
function all(){return db.prepare('SELECT payload FROM orders ORDER BY number').all().map(x=>JSON.parse(x.payload));}
let orders=[];
function tx(fn){
  db.exec('BEGIN IMMEDIATE');
  try{orders=all();const result=fn();db.exec('COMMIT');return result;}
  catch(e){db.exec('ROLLBACK');throw e;}
}
function insert(o){db.prepare('INSERT INTO orders VALUES (?,?,?,?)').run(o.id,o.number,o.key,JSON.stringify(o));}
function save(o){db.prepare('UPDATE orders SET payload=? WHERE id=?').run(JSON.stringify(o),o.id);}
const hours=process.env.ARARAS_HOURS_JSON ? JSON.parse(process.env.ARARAS_HOURS_JSON) : null;
if(hours!==null&&(!Array.isArray(hours)||!hours.every(r=>Array.isArray(r)&&r.length===3&&Number.isInteger(r[0])&&r[0]>=0&&r[0]<=6&&r.slice(1).every(v=>typeof v==='string'&&/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(v))&&r[1]!==r[2])))throw Error('Horário de teste inválido.');
function storeStatus(now=new Date()){
 const row=db.prepare('SELECT accepting,changed_at FROM store WHERE id=1').get();
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(x=>[x.type,x.value]));
 const day=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(parts.weekday), hm=parts.hour+':'+parts.minute;
 const scheduled=hours===null||hours.some(([d,a,b])=>a<b?d===day&&hm>=a&&hm<b:(d===day&&hm>=a)||((d+1)%7===day&&hm<b));
 const flags=Object.fromEntries(db.prepare('SELECT mode,enabled FROM channels').all().map(x=>[x.mode,Boolean(x.enabled)]));
 const channels={pickup:scheduled&&flags.pickup,delivery:scheduled&&flags.delivery};
 return {enabled:flags.pickup||flags.delivery,flags,channels,open:channels.pickup||channels.delivery,changedAt:row.changed_at};
}
function json(res, status, data) {res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));}
function fail(status,message){return Object.assign(new Error(message),{status});}
async function read(req) {
  if(req.headers['content-type']!=='application/json')throw fail(415,'Envie JSON.');
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>limit)throw fail(413,'Pedido muito grande.');chunks.push(chunk);}
  try {const obj=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error();return obj;}
  catch {throw fail(400,'Pedido inválido.');}
}
function permit(req) {
  const a=Buffer.from(req.headers.authorization||'');
  return a.length===basic.length&&timingSafeEqual(a,basic);
}
function orderKey(key){
  if(typeof key!=='string'||!(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(key)))throw fail(400,'Pedido sem identificador.');
  return key.toLowerCase();
}
const signature=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const visit = siteRoot && visits({ db, transaction: tx, fail, keyFrom: orderKey, sign: signature });
function receipt(order){
  return {id:order.id,total:order.details.total,paymentStatus:'nao_cobrado',status:order.status};
}
function getQuote(input, staff=false, products=staff?roomCatalog:catalog){
  const {mode,lines}=input;
  if(!(staff?['table','counter']:['pickup','delivery']).includes(mode))throw fail(400,'Canal de pedido inválido.');
  if(mode==='table'&&!(typeof input.card==='string'&&Object.hasOwn(cards,input.card)))throw fail(400,'Selecione um cartão de comanda de teste.');
  if(!Array.isArray(lines)||!lines.length||lines.length>30)throw fail(400,'Escolha de 1 a 30 combinações de itens.');
  const seen=new Set();
  const quantities=new Map();
  const items=lines.map(row=>{
    const item=products.find(p=>p.id===row?.id);
    if(!item||!Number.isInteger(row.qty)||row.qty<1||row.qty>20)throw fail(400,'Item ou quantidade inválida.');
    if(item.pending)throw fail(409,'As opções de '+item.name+' ainda estão em revisão.');
    if(item.variantRequired&&!row.variant)throw fail(400,'Escolha o tamanho de '+item.name+'.');
    const variantId=row.variant??item.variants[0]?.id??null;
    const variant=item.variants.find(option=>option.id===variantId);
    if(variantId!==null&&!variant)throw fail(400,'Variante inválida para '+item.name+'.');
    const requested=row.addons??[];
    if(!Array.isArray(requested)||requested.length>item.addons.length||new Set(requested).size!==requested.length)throw fail(400,'Adicionais inválidos.');
    const addons=item.addons.filter(option=>requested.includes(option.id));
    if(addons.length!==requested.length)throw fail(400,'Adicional inválido para '+item.name+'.');
    const combination=JSON.stringify([item.id,variantId,addons.map(option=>option.id)]);
    if(seen.has(combination))throw fail(400,'Some a quantidade dos itens com as mesmas opções.');
    seen.add(combination);
    quantities.set(item.id,(quantities.get(item.id)||0)+row.qty);
    if(quantities.get(item.id)>20)throw fail(400,'Limite de 20 unidades por item.');
    const line={id:item.id,name:item.name,qty:row.qty,cents:item.cents+(variant?.cents??0)+addons.reduce((sum,option)=>sum+option.cents,0),variant:variant??null,addons};
    const note=row.note??'';
    if(typeof note!=='string'||note.length>140)throw fail(400,'A observação deve ter até 140 caracteres.');
    if(note.trim())line.note=note.trim();
    if(mode==='table')line.station=item.station;
    return line;
  }).sort((a,b)=>a.id.localeCompare(b.id)||(a.variant?.id??'').localeCompare(b.variant?.id??'')||a.addons.map(option=>option.id).join().localeCompare(b.addons.map(option=>option.id).join()));
  let address=null, zone=null;
  if(mode==='delivery'){
    const cep=typeof input.address?.cep==='string'?input.address.cep.trim().replace('-',''):'';
    const number=typeof input.address?.number==='string'?input.address.number.trim():'';
    if(!/^\d{8}$/.test(cep)||!/^\d{1,5}$/.test(number))throw fail(400,'Informe um CEP de teste e um número.');
    zone=Object.values(zones).find(entry=>entry.cep===cep);
    if(!zone)throw fail(422,'Esse CEP está fora da área de teste.');
    address={cep,number};
  }
  const subtotal=items.reduce((sum,item)=>sum+item.qty*item.cents,0);
  const fee=zone?.cents??0;
  const details={mode,address,destination:zone?zone.street+', '+address.number:mode==='table'?cards[input.card]:mode==='counter'?'Balcão':'Retirada no Araras',card:mode==='table'?input.card:null,items,subtotal,fee,total:subtotal+fee,minutes:zone?.minutes??(mode==='pickup'?pickupMinutes:null)};
  return {details,quantities,quote:signature(details)};
}
function checkAvailability(mode,quantities,staff){
  if(!staff&&!storeStatus().channels[mode])throw fail(409,'Pedidos online fechados no momento.');
  for(const [id,qty] of quantities){
    if(mode==='delivery'&&deliveryPaused.get(id))throw fail(409,'Entrega pausada para '+deliveryItems.get(id).name+'.');
    if(qty>available(id))throw fail(409,'Estoque insuficiente: '+stockCatalog.get(id).name+'.');
  }
}
function safeCheckout(input, staff=false, products) {
  const key=orderKey(input.key);
  const {details,quantities,quote}=getQuote(input,staff,products);
  const old=orders.find(o=>o.key===key&&(staff?['table','counter']:['pickup','delivery']).includes(o.details.mode));
  if(old){
    if(signature(old.details)!==quote)throw fail(409,'O identificador já pertence a outro pedido.');
    return [200,receipt(old)];
  }
  if(orders.some(o=>o.key===key))throw fail(409,'O identificador já pertence a outro pedido.');
  checkAvailability(details.mode,quantities,staff);
  if(!staff&&input.quote!==quote)throw fail(409,'Revise o total e o prazo atualizados antes de enviar.');
  const id='AR-'+String((orders.at(-1)?.number??0)+1).padStart(4,'0');
  const now=new Date().toISOString();
  const order={id,number:(orders.at(-1)?.number??0)+1, key,details,status:'novo',history:[{status:'novo',at:now}],createdAt:now};
  insert(order);return [201,receipt(order)];
}
const steps = ['novo','preparo','pronto','concluido'];
const room=roomRoutes({db,tx,all,save,makeOrder:safeCheckout,available,fail,read,json,orderKey,cashierPreview});
const cashierPages=new Set(['/caixa','/painel','/ticket','/via','/ticket.js','/panel.js','/salao.js','/via.js','/araras-operacao.css']);
const cashierApis=new Set(['/api/salao/sessao','/api/salao/mesas','/api/salao/catalogo','/api/salao/historico','/api/painel','/api/painel/loja','/api/painel/estoque','/api/painel/visao','/api/painel/produtos']);
const cashierResource=/^\/api\/(?:painel\/AR-\d{4,}|salao\/(?:mesas\/AR-M\d{2}\/abrir|comandas\/[a-f0-9-]{36}(?:\/(?:pagamentos|fechar|cancelar))?|vias\/[a-f0-9-]{36}))$/;
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  const loc = 'http://'+req.headers.host;
  try{
    if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))throw fail(421,'Este ambiente só funciona no próprio computador.');
    const path=new URL(req.url,loc).pathname;
    if(req.method==='POST'&&req.headers.origin!==loc)throw fail(403,'Origem inválida.');
    if(cashierPreview){
      if(req.socket.remoteAddress!=='127.0.0.1')throw fail(403,'Prévia disponível apenas neste computador.');
      if(req.method==='GET'&&path==='/'){res.writeHead(302,{Location:'/painel'});return res.end();}
      if(!cashierPages.has(path)&&!cashierApis.has(path)&&!cashierResource.test(path))throw fail(404,'Página não encontrada.');
    }
    if (visit) {
      if (req.method === 'GET' && path === '/api/eventos') return json(res, 200, visit.agenda());
      if (req.method === 'POST' && path === '/api/eventos/ingressos') return json(res, ...visit.bookTickets(await read(req)));
      if (req.method === 'POST' && path === '/api/eventos/pix-teste') return json(res, 200, visit.simulatePix(await read(req)));
      const admission = /^\/api\/eventos\/entrada\/([a-f0-9]{32})(\.svg)?$/.exec(path);
      if (req.method === 'GET' && admission) {
        if (!admission[2]) return json(res, 200, visit.admission(admission[1]));
        const image = visit.qr(admission[1], loc);
        res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
        return res.end(image);
      }
      if (req.method === 'GET' && path === '/api/reservas/disponibilidade') {
        const params = new URL(req.url, loc).searchParams;
        return json(res, 200, visit.availability({
          date: params.get('date'), time: params.get('time'), guests: Number(params.get('guests'))
        }));
      }
      if (req.method === 'POST' && path === '/api/reservas') return json(res, ...visit.reserve(await read(req)));
    }
    orders=all();
    if(path.startsWith('/api/salao/'))return await room.handle(req,res,path);
    let actor='araras';
    if(['/painel','/pdv','/ticket','/api/painel','/api/pdv'].includes(path)||path.startsWith('/api/painel/')){
      if(!permit(req)){
        try { actor=room.staff(req,'cashier').id; }
        catch (error) {
          if(error.status===401)res.setHeader('WWW-Authenticate','Basic realm="Araras Demo", charset="UTF-8"');
          throw error;
        }
      }
    }
    if(req.method==='GET'&&path==='/api/catalogo')return json(res,200,{catalog:catalog.map(p=>({...p,available:available(p.id)})),zones,cards,open:storeStatus().open,channels:storeStatus().channels});
    if(req.method==='GET'&&path==='/api/loja/catalogo'){
      return json(res,200,{catalog:deliveryAvailability(),channels:storeStatus().channels});
    }
    if(req.method==='POST'&&path==='/api/painel/produtos'){
      const {id,paused}=await read(req);
      if(!deliveryItems.has(id)||typeof paused!=='boolean')throw fail(400,'Produto ou disponibilidade inválida.');
      if(paused)db.prepare('INSERT OR IGNORE INTO delivery_pauses(sku,actor,changed_at) VALUES (?,?,?)').run(id,actor,new Date().toISOString());
      else db.prepare('DELETE FROM delivery_pauses WHERE sku=?').run(id);
      return json(res,200,{id,paused});
    }
    if(req.method==='GET'&&path==='/api/status'){const {open,channels}=storeStatus();return json(res,200,{open,channels});}
    if(req.method==='GET'&&path==='/api/painel/loja')return json(res,200,storeStatus());
    if(req.method==='POST'&&path==='/api/painel/loja'){
      const input=await read(req);if(typeof input.enabled!=='boolean')throw fail(400,'Informe se a loja deve aceitar pedidos.');
      if(input.channel!==undefined&&!['pickup','delivery'].includes(input.channel))throw fail(400,'Canal inválido.');
      return json(res,200,tx(()=>{
        if(input.channel)db.prepare('UPDATE channels SET enabled=? WHERE mode=?').run(Number(input.enabled),input.channel);
        else db.prepare('UPDATE channels SET enabled=?').run(Number(input.enabled));
        const changedAt=new Date().toISOString();
        db.prepare('UPDATE store SET changed_at=? WHERE id=1').run(changedAt);
        db.prepare('INSERT INTO channel_changes(channel,enabled,actor,changed_at) VALUES (?,?,?,?)').run(input.channel??'both',Number(input.enabled),actor,changedAt);
        return storeStatus();
      }));
    }
    if(req.method==='POST'&&['/api/cotacao','/api/loja/cotacao'].includes(path)){
      const {details,quantities,quote}=getQuote(await read(req),false,path.startsWith('/api/loja/')?deliveryCatalog:catalog);
      orders=all();
      checkAvailability(details.mode,quantities,false);
      const {subtotal,fee,total,minutes}=details;
      return json(res,200,{subtotal,fee,total,minutes,quote});
    }
    if(req.method==='POST'&&path==='/api/pedidos/recibo'){
      const key=orderKey((await read(req)).key);
      const row=db.prepare("SELECT payload FROM orders WHERE idem=? AND json_extract(payload,'$.details.mode') IN ('pickup','delivery')").get(key);
      if(!row)throw fail(404,'Pedido ainda não localizado.');
      return json(res,200,receipt(JSON.parse(row.payload)));
    }
    if(req.method==='POST'&&['/api/pedidos','/api/loja/pedidos'].includes(path)){
      const data=await read(req);
      return json(res,...tx(()=>safeCheckout(data,false,path.startsWith('/api/loja/')?deliveryCatalog:catalog)));
    }
    if(req.method==='POST'&&path==='/api/pdv'){
      const data=await read(req);
      if(data.mode!=='counter')throw fail(400,'Abra a comanda pela grade do salão para lançar numa mesa.');
      return json(res,...tx(()=>safeCheckout(data,true)));
    }
    if(req.method==='GET'&&path==='/api/painel/estoque')return json(res,200,catalog.map(p=>({name:p.name,available:available(p.id)})));
    if(req.method==='GET'&&path==='/api/painel/visao'){
      const queued=orders.filter(o=>o.details.mode!=='table');
      const active=queued.filter(o=>!['concluido','cancelado'].includes(o.status));
      const closed=queued.filter(o=>['concluido','cancelado'].includes(o.status)).slice(-80).reverse();
      const openTables=new Set(db.prepare('SELECT table_id FROM tabs WHERE closed_at IS NULL').all().map(row=>row.table_id));
      const tables=Object.entries(cards).map(([id,label])=>({id,label,occupied:openTables.has(id)}));
      return json(res,200,{
        store:storeStatus(),occupied:openTables.size,totalTables:tables.length,tables,
        orders:[...active,...closed].map(({key,...order})=>order),
        products:deliveryAvailability().map(item=>({
          id:item.id,name:item.displayName||item.name,group:item.category||item.group,
          paused:item.deliveryPaused,available:item.available,pending:!!item.pending,cents:item.cents
        })),
        stock:[...stockCatalog.values()].filter(item=>!item.pending).map(item=>({id:item.id,name:item.name,available:available(item.id)}))
      });
    }
    if(req.method==='GET'&&path==='/api/painel')return json(res,200,orders.filter(o=>o.details.mode!=='table').reverse().map(({key,...o})=>o));
    const match=path.match(/^\/api\/painel\/(AR-\d{4,})$/);
    if(match&&req.method==='GET'){
      const o=orders.find(o=>o.id===match[1]);
      if(!o||o.details.mode==='table')throw fail(404,'Pedido não encontrado.');
      const {key,...publicOrder}=o; return json(res,200,publicOrder);
    }
    if(match&&req.method==='POST'){
      const {status,returned}=await read(req);
      const result=tx(()=>{
        const old=orders.find(o=>o.id===match[1]);
        if(!old||old.details.mode==='table')throw fail(404,'Pedido não encontrado.');
        const flow=old.details.mode==='delivery'?['novo','preparo','pronto','em_entrega','concluido']:steps;
        const index=flow.indexOf(old.status);
        const cancelling=status==='cancelado'&&['novo','preparo','pronto'].includes(old.status);
        if(!cancelling&&(index<0||index===flow.length-1||flow[index+1]!==status))throw fail(409,'Etapa indisponível para este pedido. Atualize o painel.');
        if(cancelling&&returned!==undefined&&typeof returned!=='boolean')throw fail(400,'Indique se os itens voltaram ao estoque.');
        const cancellation=cancelling?{stockReturned:returned??true}:{};
        const event={status,actor,at:new Date().toISOString(),...cancellation};
        save({...old,...cancellation,status,history:[...old.history,event]});
        return {id:old.id,status};
      });
      return json(res,200,result);
    }
    if(serveLocalSite(req,res,path))return;
    if(req.method==='GET'&&Object.hasOwn(files,path)){
      const name=basename(files[path]);
      const type=name.endsWith('.webmanifest')?'application/manifest+json':mime[extname(name)];
      res.writeHead(200,{'Content-Type':type});return res.end(readFileSync(join(root,'public',files[path])));
    }
    return json(res,404,{error:'Página não encontrada.'});
  }catch(e){if(!e.status)console.error('Falha local:',e.code || e.name);if(!res.headersSent)return json(res,e.status||500,{error:e.status?e.message:'Não foi possível concluir. Tente novamente.'});res.end();}
});
server.listen(port,'127.0.0.1',()=>{
  const address='http://127.0.0.1:'+port;
  if(cashierPreview){console.log('Caixa de teste sem login: '+address+'/caixa');return;}
  console.log('Checkout: '+address+'\nGarçom: '+address+'/garcom\nCaixa: '+address+'/caixa\nPainel online: '+address+'/painel\nContas individuais de teste:\n'+localAccounts()+'\nConta legada do painel online: araras / '+password);
});
