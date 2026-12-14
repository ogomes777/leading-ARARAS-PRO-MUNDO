import http from 'node:http';
import {networkInterfaces} from 'node:os';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

if(process.env.NODE_ENV==='production')throw Error('A tela de TV é apenas para o piloto local.');
const host=process.env.ARARAS_TV_HOST||'127.0.0.1';
const port=Number(process.env.ARARAS_TV_PORT||4180);
const isLan=/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/;
const local=Object.values(networkInterfaces()).flat().find(address=>address.family==='IPv4'&&address.address===host);
if(!local||(!local.internal&&!isLan.test(host)))throw Error('Escolha um IPv4 local deste computador.');
const root=fileURLToPath(new URL('.',import.meta.url));
const store=process.env.ARARAS_DEMO_DATA||join(root,'dados-teste');
const db=new DatabaseSync(join(store,'pedidos.sqlite'),{readOnly:true});
const fromIp=ip=>ip.split('.').reduce((result,octet)=>(result<<8)|Number(octet),0);
const mask=fromIp(local.netmask);
const tableNumber=/^AR-M(\d{2})$/;
const activeOrders=db.prepare(
  "SELECT id,json_extract(payload,'$.details.mode') AS mode,json_extract(payload,'$.status') AS status FROM orders "+
  "WHERE json_extract(payload,'$.details.mode') IN ('pickup','delivery') "+
  "AND json_extract(payload,'$.status') IN ('novo','preparo','pronto','em_entrega') ORDER BY number DESC LIMIT 36"
);
const openTables=db.prepare('SELECT table_id FROM tabs WHERE closed_at IS NULL ORDER BY table_id');
const files=new Map([
  ['/',['tv.html','text/html; charset=utf-8']],
  ['/tv.css',['tv.css','text/css; charset=utf-8']],
  ['/tv.js',['tv.js','text/javascript; charset=utf-8']]
]);
http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'none'");
  res.setHeader('X-Content-Type-Options','nosniff');
  const client=req.socket.remoteAddress||'';
  if((fromIp(client)&mask)!==(fromIp(host)&mask)){res.writeHead(403).end();return;}
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
  try{
    const path=req.url.split('?')[0];
    if(path==='/estado'){
      const state={
        tables:openTables.all().map(row=>tableNumber.exec(row.table_id)?.[1]).filter(Boolean),
        orders:activeOrders.all().filter(order=>/^AR-\d{4,}$/.test(order.id))
      };
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'}).end(req.method==='HEAD'?undefined:JSON.stringify(state));
      return;
    }
    if(!files.has(path)){res.writeHead(404).end();return;}
    const [file,type]=files.get(path);
    const contents=readFileSync(join(root,'public',file));
    res.writeHead(200,{'Content-Type':type}).end(req.method==='HEAD'?undefined:contents);
  }catch{res.writeHead(503).end();}
}).listen(port,host,()=>console.log('TV Araras em http://'+host+':'+port));
