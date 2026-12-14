import http from 'node:http';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync, mkdirSync, createReadStream, statSync, realpathSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { basename, dirname, join, resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4173);
const password = process.env.ARARAS_DEMO_PASSWORD || randomBytes(18).toString('base64url');
const basic = Buffer.from('Basic ' + Buffer.from('araras:' + password).toString('base64'));
const storeDir = process.env.ARARAS_DEMO_DATA || join(root, 'dados-teste');
const storeFile = join(storeDir, 'pedidos.sqlite');
process.umask(0o077);
const catalog = [
  {id:'linguica', name:'Linguiça mineira', note:'Uma clássica porção da casa.', cents:3990},
  {id:'traira', name:'Traíra desossada', note:'Para compartilhar na mesa.', cents:6990},
  {id:'bolinho', name:'Bolinho quatro queijos', note:'Crocante por fora, cremoso por dentro.', cents:3590}
];
const openingStock={linguica:24,traira:15,bolinho:30};
const cards={'AR-M01':'Mesa 1','AR-M02':'Mesa 2','AR-M03':'Mesa 3'};
function available(id){
  return openingStock[id]-orders.filter(o=>o.status!=='cancelado').reduce((sum,o)=>sum+o.details.items.filter(i=>i.id===id).reduce((n,i)=>n+i.qty,0),0);
}
const zones = {'zona-a': {name:'Zona de Teste A', cents:800}, 'zona-b': {name:'Zona de Teste B', cents:1200}};
const files = {'/':'checkout.html','/painel':'panel.html','/pdv':'pdv.html','/ticket':'ticket.html','/ticket.js':'ticket.js','/araras-operacao.css':'style.css','/checkout.js':'checkout.js','/panel.js':'panel.js'};
const siteRoot=process.env.ARARAS_LOCAL_SITE==='1'?realpathSync(join(root,'..')):null;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.gif':'image/gif','.mp4':'video/mp4','.mp3':'audio/mpeg','.ogg':'audio/ogg','.woff2':'font/woff2','.glb':'model/gltf-binary','.json':'application/json','.wasm':'application/wasm'};
function serveLocalSite(req,res,path){
 if(!siteRoot||!['GET','HEAD'].includes(req.method))return false;
 if(path!=='/'&&!/^\/(?:[a-zA-Z0-9_-]+\.(?:html|css|js)|assets\/[a-zA-Z0-9_.\/-]+)$/.test(path))return false;
 if(path.split('/').some(x=>x.startsWith('.')))return false;
 const file=resolve(siteRoot,path==='/'?'index.html':path.slice(1));
 try{
  const checked=realpathSync(file), info=statSync(checked), type=mime[extname(checked).toLowerCase()];
  if(!checked.startsWith(siteRoot+sep)||!info.isFile()||!type)return false;
  res.removeHeader('Content-Security-Policy'); // only for the existing landing, which uses third-party artwork/maps; not a production policy.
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
INSERT OR IGNORE INTO channels VALUES ('pickup',0),('delivery',0);`);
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
function safeCheckout(input, staff=false) {
  const {key,mode,zone,lines}=input;
  if(typeof key!=='string'||!(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(key)))throw fail(400,'Pedido sem identificador.');
  if(!(staff?['table','counter']:['pickup','delivery']).includes(mode))throw fail(400,'Canal de pedido inválido.');
  if(mode==='table'&&!(typeof input.card==='string'&&Object.hasOwn(cards,input.card)))throw fail(400,'Selecione um cartão de comanda de teste.');
  if(!Array.isArray(lines)||!lines.length||lines.length>catalog.length)throw fail(400,'Escolha pelo menos um item.');
  const seen=new Set();
  const items=lines.map(row=>{
    const item=catalog.find(p=>p.id===row?.id);
    if(!item||seen.has(item.id)||!Number.isInteger(row.qty)||row.qty<1||row.qty>20)throw fail(400,'Item ou quantidade inválida.');
    seen.add(item.id);return {id:item.id,name:item.name,qty:row.qty,cents:item.cents};
  }).sort((a,b)=>a.id.localeCompare(b.id));
  if(mode==='delivery' && !(typeof zone==='string' && Object.hasOwn(zones,zone)))throw fail(400,'Escolha uma zona fictícia.');
  const subtotal=items.reduce((sum,item)=>sum+item.qty*item.cents,0);
  const fee=mode==='delivery'?zones[zone].cents:0;
  const details={mode,zone:mode==='delivery'?zone:null,destination:mode==='delivery'?zones[zone].name:mode==='table'?cards[input.card]:mode==='counter'?'Balcão':'Retirada no Araras',card:mode==='table'?input.card:null,items,subtotal,fee,total:subtotal+fee};
  const old=orders.find(o=>o.key===key);
  if(old){
    if(JSON.stringify(old.details)!==JSON.stringify(details))throw fail(409,'O identificador já pertence a outro pedido.');
    return [200,{id:old.id,total:old.details.total}];
  }
  if(!staff&&!storeStatus().channels[mode])throw fail(409,'Pedidos online fechados no momento.');
  for(const item of items)if(item.qty>available(item.id))throw fail(409,'Estoque insuficiente: '+item.name+'.');
  const id='AR-'+String((orders.at(-1)?.number??0)+1).padStart(4,'0');
  const now=new Date().toISOString();
  const order={id,number:(orders.at(-1)?.number??0)+1, key,details,status:'novo',history:[{status:'novo',at:now}],createdAt:now};
  insert(order);return [201,{id,total:details.total}];
}
const steps = ['novo','preparo','pronto','concluido'];
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  const loc = 'http://'+req.headers.host;
  try{
    if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))throw fail(421,'Este ambiente só funciona no próprio computador.');
    const path=new URL(req.url,loc).pathname;
    if(req.method==='POST'&&req.headers.origin!==loc)throw fail(403,'Origem inválida.');
    if(['/painel','/pdv','/ticket','/api/painel','/api/pdv'].includes(path)||path.startsWith('/api/painel/')){
      if(!permit(req)){res.setHeader('WWW-Authenticate','Basic realm="Araras Demo", charset="UTF-8"');return json(res,401,{error:'Acesso da equipe necessário.'});}
    }
    orders=all();
    if(req.method==='GET'&&path==='/api/catalogo')return json(res,200,{catalog:catalog.map(p=>({...p,available:available(p.id)})),zones,cards,open:storeStatus().open,channels:storeStatus().channels});
    if(req.method==='GET'&&path==='/api/status'){const {open,channels}=storeStatus();return json(res,200,{open,channels});}
    if(req.method==='GET'&&path==='/api/painel/loja')return json(res,200,storeStatus());
    if(req.method==='POST'&&path==='/api/painel/loja'){
      const input=await read(req);if(typeof input.enabled!=='boolean')throw fail(400,'Informe se a loja deve aceitar pedidos.');
      if(input.channel!==undefined&&!['pickup','delivery'].includes(input.channel))throw fail(400,'Canal inválido.');
      return json(res,200,tx(()=>{
        if(input.channel)db.prepare('UPDATE channels SET enabled=? WHERE mode=?').run(Number(input.enabled),input.channel);
        else db.prepare('UPDATE channels SET enabled=?').run(Number(input.enabled));
        db.prepare('UPDATE store SET changed_at=? WHERE id=1').run(new Date().toISOString());return storeStatus();
      }));
    }
    if(req.method==='POST'&&path==='/api/pedidos'){const data=await read(req);return json(res,...tx(()=>safeCheckout(data)));}
    if(req.method==='POST'&&path==='/api/pdv'){const data=await read(req);return json(res,...tx(()=>safeCheckout(data,true)));}
    if(req.method==='GET'&&path==='/api/painel/estoque')return json(res,200,catalog.map(p=>({name:p.name,available:available(p.id)})));
    if(req.method==='GET'&&path==='/api/painel')return json(res,200,orders.slice().reverse().map(({key,...o})=>o));
    const match=path.match(/^\/api\/painel\/(AR-\d{4,})$/);
    if(match&&req.method==='GET'){
      const o=orders.find(o=>o.id===match[1]);
      if(!o)throw fail(404,'Pedido não encontrado.');
      const {key,...publicOrder}=o; return json(res,200,publicOrder);
    }
    if(match&&req.method==='POST'){
      const {status}=await read(req);
      const result=tx(()=>{
      const old=orders.find(o=>o.id===match[1]);
      if(!old)throw fail(404,'Pedido não encontrado.');
      const index=steps.indexOf(old.status);
      if(!(status==='cancelado'&&['novo','preparo'].includes(old.status))&&(index<0||index===steps.length-1||steps[index+1]!==status))throw fail(409,'O pedido mudou. Atualize o painel.');
      save({...old,status,history:[...old.history,{status,at:new Date().toISOString()}]});
      return {id:old.id,status};
      });
      return json(res,200,result);
    }
    if(serveLocalSite(req,res,path))return;
    if(req.method==='GET'&&Object.hasOwn(files,path)){
      const name=basename(files[path]);
      const type=name.endsWith('.html')?'text/html':name.endsWith('.js')?'text/javascript':'text/css';
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});return res.end(readFileSync(join(root,'public',name)));
    }
    return json(res,404,{error:'Página não encontrada.'});
  }catch(e){if(!e.status)console.error('Falha local:',e.code || e.name);if(!res.headersSent)return json(res,e.status||500,{error:e.status?e.message:'Não foi possível concluir. Tente novamente.'});res.end();}
});
server.listen(port,'127.0.0.1',()=>console.log('Checkout: http://127.0.0.1:'+port+'\nPDV: http://127.0.0.1:'+port+'/pdv\nPainel: http://127.0.0.1:'+port+'/painel\nUsuário: araras\nSenha local: '+password));
