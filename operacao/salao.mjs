import {createHash, randomBytes, randomUUID, timingSafeEqual} from 'node:crypto';
import {roomCatalog as defaultRoom} from './catalogo-piloto.mjs';

export const tables = Object.fromEntries(Array.from({length:60}, (_, index) => {
  const number = String(index + 1).padStart(2, '0');
  return ['AR-M' + number, 'Mesa ' + number];
}));
const stations = {cozinha:'Cozinha', balcao:'Balcão de drinks', caixa:'Caixa'};
const account = (name, role, env) => ({name, role, password:process.env[env] || randomBytes(9).toString('base64url')});
const users = {
  pedro:account('Pedro', 'garcom', 'ARARAS_DEMO_PEDRO_PASSWORD'),
  flavio:account('Flávio', 'caixa', 'ARARAS_DEMO_FLAVIO_PASSWORD'),
  gestao:account('Gestão', 'gestor', 'ARARAS_DEMO_GESTAO_PASSWORD')
};
const digest = value => createHash('sha256').update(value).digest();
const payments = ['pix','cartao','dinheiro'];
const ttl = 8 * 60 * 60;
const sessionCookie = 'araras_operacao';
const publicUser = (id, user) => ({id, name:user.name, role:user.role});

export function roomRoutes({db, tx, all, save, makeOrder, available, fail, read, json, orderKey, cashierPreview=false, hostedDemo=false, roomCatalog=defaultRoom}) {
  db.exec('PRAGMA foreign_keys=ON;');
  db.exec(
    'CREATE TABLE IF NOT EXISTS tabs (id TEXT PRIMARY KEY, table_id TEXT NOT NULL, opened_at TEXT NOT NULL, opened_by TEXT NOT NULL, closed_at TEXT, closed_by TEXT);' +
    'CREATE UNIQUE INDEX IF NOT EXISTS one_open_tab ON tabs(table_id) WHERE closed_at IS NULL;' +
    'CREATE TABLE IF NOT EXISTS tab_rounds (order_id TEXT PRIMARY KEY REFERENCES orders(id), tab_id TEXT NOT NULL REFERENCES tabs(id), actor TEXT NOT NULL);' +
    'CREATE INDEX IF NOT EXISTS rounds_by_tab ON tab_rounds(tab_id);' +
    'CREATE TABLE IF NOT EXISTS tab_payments (key TEXT PRIMARY KEY, tab_id TEXT NOT NULL REFERENCES tabs(id), method TEXT NOT NULL, cents INTEGER NOT NULL CHECK(cents>0), actor TEXT NOT NULL, created_at TEXT NOT NULL);' +
    'CREATE INDEX IF NOT EXISTS payments_by_tab ON tab_payments(tab_id);' +
    'CREATE TABLE IF NOT EXISTS print_jobs (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES tab_rounds(order_id), station TEXT NOT NULL, printed_at TEXT, UNIQUE(order_id,station));' +
    'CREATE TABLE IF NOT EXISTS print_events (key TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES print_jobs(id), kind TEXT NOT NULL, actor TEXT NOT NULL, created_at TEXT NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS stock_changes (key TEXT PRIMARY KEY, sku TEXT NOT NULL, kind TEXT NOT NULL, quantity INTEGER NOT NULL, delta INTEGER NOT NULL, actor TEXT NOT NULL, created_at TEXT NOT NULL);'
  );
  const sessions = new Map();
  const readCookie = req => (req.headers.cookie || '').split(';').map(part=>part.trim()).find(part=>part.startsWith(sessionCookie+'='))?.slice(sessionCookie.length + 1);
  function staff(req, role) {
    let user;
    if(cashierPreview){
      const view=req.headers['x-fenix-view'];
      const profile=hostedDemo&&['garcom','gestor'].includes(view)?view:'caixa';
      user={id:profile+'-local',name:hostedDemo?'Demonstração':'Prévia local',role:profile,preview:true};
    }else{
      const token=readCookie(req);
      const session=sessions.get(token);
      if(!session||session.until<=Date.now()){
        sessions.delete(token);
        throw fail(401,'Entre com sua conta de teste.');
      }
      user=session.user;
    }
    if (role === 'cashier' && user.role === 'garcom' || role === 'manager' && user.role !== 'gestor') {
      throw fail(403, 'Sua função não tem acesso a esta ação.');
    }
    return user;
  }
  function getTab(id) {
    const tab = db.prepare('SELECT * FROM tabs WHERE id=?').get(id);
    if (!tab) throw fail(404, 'Comanda não encontrada.');
    return tab;
  }
  function demandOpen(tab) {
    if (tab.closed_at) throw fail(409, 'Essa comanda já foi fechada.');
  }
  function detail(id) {
    const tab = getTab(id);
    const rounds = db.prepare('SELECT o.payload,r.actor FROM tab_rounds r JOIN orders o ON o.id=r.order_id WHERE r.tab_id=? ORDER BY o.number').all(id).map(row => {
      const {id, status, createdAt, details, history} = JSON.parse(row.payload);
      const jobs = db.prepare('SELECT id,station,printed_at FROM print_jobs WHERE order_id=? ORDER BY station').all(id);
      return {id, status, createdAt, items:details.items, total:details.total, actor:row.actor, jobs, history};
    });
    const entries = db.prepare('SELECT method,cents,actor,created_at FROM tab_payments WHERE tab_id=? ORDER BY rowid').all(id);
    const total = rounds.filter(round=>round.status!=='cancelado').reduce((sum,round)=>sum+round.total, 0);
    const paid = entries.reduce((sum,entry)=>sum+entry.cents, 0);
    return {tab, rounds, payments:entries, total, paid, due:total-paid};
  }
  function visibleTab(id,user) {
    const result=detail(id);
    if(user.role!=='garcom')return result;
    return {tab:result.tab,rounds:result.rounds,total:result.total};
  }
  function enableTicket(jobId) {
    const row = db.prepare('SELECT j.id,j.station,j.printed_at,o.payload,r.tab_id,r.actor FROM print_jobs j JOIN tab_rounds r ON r.order_id=j.order_id JOIN orders o ON o.id=r.order_id WHERE j.id=?').get(jobId);
    if (!row) throw fail(404, 'Via não encontrada.');
    const order = JSON.parse(row.payload);
    if (order.status === 'cancelado') throw fail(409, 'A rodada foi cancelada.');
    const tab = getTab(row.tab_id);
    return {
      id:row.id, station:stations[row.station], printedAt:row.printed_at, order:order.id,
      table:tables[tab.table_id], waiter:row.actor, createdAt:order.createdAt,
      items:order.details.items.filter(item=>item.station===row.station),
      reprints:db.prepare("SELECT COUNT(*) AS n FROM print_events WHERE job_id=? AND kind='reimpressao'").get(jobId).n
    };
  }
  function checkRole(user, allowed) {
    if (!allowed.includes(user.role)) throw fail(403, 'Sua função não tem acesso a esta ação.');
  }
  function movement(input, user, stock) {
    const key = orderKey(input.key);
    const product = stock ? stock.get(input.sku) : roomCatalog.find(item=>item.id===input.sku);
    if (!product || product.pending || !(stock?['entrada','perda','contagem','consumo']:['entrada','perda','contagem']).includes(input.kind) || !Number.isInteger(input.quantity) || input.quantity < (input.kind==='contagem'?0:1) || input.quantity>10000) {
      throw fail(400, 'Selecione um item e uma quantidade válida.');
    }
    const old = db.prepare('SELECT * FROM stock_changes WHERE key=?').get(key);
    const current = available(product.id);
    if (old) {
      if(old.sku!==product.id || old.kind!==input.kind || old.quantity!==input.quantity || old.actor!==user.id) throw fail(409, 'Esta tentativa já pertence a outro ajuste.');
      return {sku:product.id, available:current};
    }
    const delta = input.kind==='contagem' ? input.quantity-current : ['perda','consumo'].includes(input.kind) ? -input.quantity : input.quantity;
    if (current+delta<0) throw fail(409, 'O ajuste deixaria o estoque negativo.');
    db.prepare('INSERT INTO stock_changes VALUES (?,?,?,?,?,?,?)').run(key,product.id,input.kind,input.quantity,delta,user.id,new Date().toISOString());
    return {sku:product.id, available:current+delta};
  }
  async function handle(req, res, path) {
    const method = req.method;
    if (method==='POST' && path==='/api/salao/login') {
      const {user:id, password} = await read(req);
      const user = typeof id==='string' && Object.hasOwn(users,id) ? users[id] : null;
      if (!user || typeof password!=='string' || !timingSafeEqual(digest(password),digest(user.password))) throw fail(401, 'Usuário ou senha inválidos.');
      sessions.delete(readCookie(req));
      for (const [key, value] of sessions) if(value.until<=Date.now()) sessions.delete(key);
      const token=randomBytes(32).toString('base64url');
      const identity=publicUser(id,user);
      sessions.set(token,{user:identity,until:Date.now()+ttl*1000});
      res.setHeader('Set-Cookie',sessionCookie+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+ttl);
      return json(res,200,identity);
    }
    if (method==='POST' && path==='/api/salao/sair') {
      sessions.delete(readCookie(req));
      res.setHeader('Set-Cookie',sessionCookie+'=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');
      return json(res,200,{ok:true});
    }
    const user = staff(req);
    const time=()=>new Date().toISOString();
    if(method==='GET' && path==='/api/salao/sessao') return json(res,200,user);
    if(method==='GET' && path==='/api/salao/mesas') {
      const open=Object.fromEntries(db.prepare('SELECT table_id,id FROM tabs WHERE closed_at IS NULL').all().map(row=>[row.table_id,row.id]));
      return json(res,200,Object.entries(tables).map(([id,label])=>({id,label,tab:open[id]??null})));
    }
    if(method==='GET' && path==='/api/salao/catalogo') {
      const sold=new Map();
      for (const order of all()) if(order.status!=='cancelado'){
        for(const item of order.details.items)sold.set(item.id,(sold.get(item.id)||0)+item.qty);
      }
      return json(res,200,roomCatalog.map(({stock,...product})=>({...product,available:available(product.id),sold:sold.get(product.id)||0})));
    }
    if(method==='GET' && path==='/api/salao/historico') {
      staff(req,'cashier');
      return json(res,200,db.prepare('SELECT id,table_id,closed_at,closed_by FROM tabs WHERE closed_at IS NOT NULL ORDER BY closed_at DESC LIMIT 50').all());
    }
    if(path==='/api/salao/estoque') {
      staff(req,'manager');
      if(method==='POST') {
        const input=await read(req);
        return json(res,200,tx(()=>movement(input,user)));
      }
      if(method==='GET') return json(res,200,db.prepare('SELECT sku,kind,delta,actor,created_at FROM stock_changes ORDER BY rowid DESC LIMIT 50').all());
    }
    const table = /^\/api\/salao\/mesas\/(AR-M\d{2})\/abrir$/.exec(path)?.[1];
    if (method==='POST' && table && Object.hasOwn(tables,table)) {
      return json(res,200,tx(()=>{
        const current=db.prepare('SELECT id FROM tabs WHERE table_id=? AND closed_at IS NULL').get(table);
        if (current) return visibleTab(current.id,user);
        const id=randomUUID();
        db.prepare('INSERT INTO tabs(id,table_id,opened_at,opened_by) VALUES (?,?,?,?)').run(id,table,time(),user.id);
        return visibleTab(id,user);
      }));
    }
    const command = /^\/api\/salao\/comandas\/([a-f0-9-]{36})(?:\/(rodadas|pagamentos|fechar|cancelar))?$/.exec(path);
    if (command) {
      const [,id,action]=command;
      if (method==='GET' && !action) return json(res,200,visibleTab(id,user));
      if (method==='POST' && action) {
        if(action!=='rodadas')checkRole(user,['caixa','gestor']);
        const input=await read(req);
        const result=tx(()=>{
          const tab=getTab(id);
          if(action==='rodadas'){
            const key=orderKey(input.key);
            const prior=db.prepare('SELECT r.tab_id,r.actor FROM tab_rounds r JOIN orders o ON o.id=r.order_id WHERE o.idem=?').get(key);
            if(prior && (prior.tab_id!==id||prior.actor!==user.id))throw fail(409,'Esta tentativa pertence a outra rodada.');
            if(!prior)demandOpen(tab);
            const [status,order]=makeOrder({...input,mode:'table',card:tab.table_id},true);
            if(status===201){
              db.prepare('INSERT INTO tab_rounds VALUES (?,?,?)').run(order.id,id,user.id);
              const items=JSON.parse(db.prepare('SELECT payload FROM orders WHERE id=?').get(order.id).payload).details.items;
              for(const station of new Set(items.map(item=>item.station))){
                db.prepare('INSERT INTO print_jobs(id,order_id,station) VALUES (?,?,?)').run(randomUUID(),order.id,station);
              }
            }
          }
          if(action==='pagamentos'){
            const key=orderKey(input.key);
            const previous=db.prepare('SELECT * FROM tab_payments WHERE key=?').get(key);
            if(previous){
              if(previous.tab_id!==id||previous.method!==input.method||previous.cents!==input.cents||previous.actor!==user.id)throw fail(409,'Esta tentativa pertence a outro pagamento.');
              return detail(id);
            }
            demandOpen(tab);
            const {due}=detail(id);
            if(!payments.includes(input.method)||!Number.isInteger(input.cents)||input.cents<=0||input.cents>due)throw fail(400,'Informe um valor entre zero e o saldo da comanda.');
            db.prepare('INSERT INTO tab_payments VALUES (?,?,?,?,?,?)').run(key,id,input.method,input.cents,user.id,time());
          }
          if(action==='fechar'&&!tab.closed_at){
            const {due}=detail(id);
            if(due!==0)throw fail(409,'Confirme o saldo antes de liberar a mesa.');
            db.prepare('UPDATE tabs SET closed_at=?,closed_by=? WHERE id=?').run(time(),user.id,id);
          }
          if(action==='cancelar'){
            const round=db.prepare('SELECT order_id FROM tab_rounds WHERE order_id=? AND tab_id=?').get(input.order??'',id);
            const order=all().find(item=>item.id===round?.order_id);
            if(!order)throw fail(404,'Rodada não encontrada.');
            if(order.status==='cancelado')return detail(id);
            demandOpen(tab);
            if(detail(id).paid>0)throw fail(409,'A comanda tem pagamento registrado. Confira no caixa antes de estornar.');
            if(typeof input.returned!=='boolean')throw fail(400,'Indique se os itens voltaram ao estoque.');
            save({...order,status:'cancelado',stockReturned:input.returned,history:[...order.history,{status:'cancelado',actor:user.id,at:time(),stockReturned:input.returned}]});
          }
          return detail(id);
        });
        return json(res,200,user.role==='garcom'?{tab:result.tab,rounds:result.rounds,total:result.total}:result);
      }
    }
    const ticket = /^\/api\/salao\/vias\/([a-f0-9-]{36})$/.exec(path)?.[1];
    if(ticket && method==='GET')return json(res,200,enableTicket(ticket));
    if(ticket && method==='POST'){
      const input=await read(req);
      const key=orderKey(input.key);
      return json(res,200,tx(()=>{
        const job=enableTicket(ticket);
        const kind=input.kind;
        if(!['confirmacao','reimpressao'].includes(kind))throw fail(400,'Ação de impressão inválida.');
        const prior=db.prepare('SELECT job_id,kind,actor FROM print_events WHERE key=?').get(key);
        if(prior){
          if(prior.job_id!==ticket||prior.kind!==kind||prior.actor!==user.id)throw fail(409,'Esta tentativa pertence a outra impressão.');
          return job;
        }
        if(kind==='confirmacao' && job.printedAt)return job;
        if(kind==='reimpressao' && !job.printedAt)throw fail(409,'Confirme a primeira impressão antes de reimprimir.');
        db.prepare('INSERT INTO print_events VALUES (?,?,?,?,?)').run(key,ticket,kind,user.id,time());
        if(kind==='confirmacao')db.prepare('UPDATE print_jobs SET printed_at=? WHERE id=?').run(time(),ticket);
        return enableTicket(ticket);
      }));
    }
    throw fail(404,'Página de operação não encontrada.');
  }
  return {handle,staff,movement};
}
export const localAccounts = () => Object.entries(users).map(([id,user])=>id+' / '+user.password).join('\n');
