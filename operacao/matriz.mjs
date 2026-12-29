import http from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {readFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';

if(process.env.NODE_ENV==='production')throw Error('Esta prévia é exclusiva para testes locais.');
const directory=process.env.FENIX_MATRIZ_DATA||fileURLToPath(new URL('./dados-teste/matriz-77',import.meta.url));
const port=Number(process.env.FENIX_MATRIZ_PORT||4179);
const origin='http://127.0.0.1:'+port;
const publicDir=fileURLToPath(new URL('./public/',import.meta.url));
const files={'/':['matriz.html','text/html'],'/matriz.js':['matriz.js','text/javascript'],
  '/matriz.css':['matriz.css','text/css'],'/style.css':['style.css','text/css'],'/fenix.png':['fenix.png','image/png']};
mkdirSync(directory,{recursive:true,mode:0o700});
const db=new DatabaseSync(join(directory,'matriz.sqlite'));
db.exec('CREATE TABLE IF NOT EXISTS signals(id TEXT PRIMARY KEY, seen INTEGER NOT NULL, summary TEXT NOT NULL)');
const save=db.prepare('INSERT OR REPLACE INTO signals VALUES (?,?,?)');
const current=db.prepare('SELECT seen,summary FROM signals WHERE id=?');
function registry(){
  const rows=JSON.parse(readFileSync(join(directory,'casas.json'),'utf8'));
  if(!Array.isArray(rows)||rows.some(row=>!(/^[a-z0-9-]{1,50}$/.test(row.id)&&/^[a-f0-9]{64}$/.test(row.keyHash)))||
    new Set(rows.map(row=>row.keyHash)).size!==rows.length||new Set(rows.map(row=>row.id)).size!==rows.length)
    throw Error('Registro inválido de casas.');
  return rows;
}
function snapshot(){
  const now=Date.now();
  return registry().map(({id,name,city,demo,enabled,operations})=>{
    const row=current.get(id);
    const age=row?now-row.seen:Infinity;
    const state=!enabled?'Pausada':!row?'Aguardando':age<45000?'Conectada':'Sem sinal';
    const report=enabled&&row?JSON.parse(row.summary):{};
    return {id,name,city,demo:Boolean(demo),state,seen:row?.seen||null,
      delivery:report.delivery,pickup:report.pickup,operations:operations?report.operations:undefined};
  });
}
async function receive(req,unit){
  const auth=req.headers.authorization||'';
  if(!unit?.enabled||!auth.startsWith('Bearer '))return 401;
  const supplied=createHash('sha256').update(auth.slice(7)).digest();
  if(!timingSafeEqual(supplied,Buffer.from(unit.keyHash,'hex')))return 401;
  if(req.headers['content-type']!=='application/json')return 415;
  let raw='';
  req.setEncoding('utf8');
  for await(const chunk of req){
    raw+=chunk;
    if(raw.length>4096)return 413;
  }
  const input=JSON.parse(raw);
  if(input.house!==unit.name||input.city!==unit.city||typeof input.delivery!=='boolean'||typeof input.pickup!=='boolean')return 400;
  const report={delivery:input.delivery,pickup:input.pickup};
  if(input.operations&&unit.operations){
    const {orders,tables,reservations}=input.operations;
    if(![orders,tables,reservations].every(value=>Number.isSafeInteger(value)&&value>=0))return 400;
    report.operations={orders,tables,reservations};
  }
  save.run(unit.id,Date.now(),JSON.stringify(report));
  return 204;
}
registry();
http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  if(req.headers.host!=='127.0.0.1:'+port||req.socket.remoteAddress!=='127.0.0.1'||
     req.headers.origin&&req.headers.origin!==origin){res.writeHead(403);return res.end();}
  try{
    const path=new URL(req.url,origin).pathname;
    if(req.method==='GET'&&path==='/api/matriz'){
      res.writeHead(200,{'Content-Type':'application/json'});
      return res.end(JSON.stringify(snapshot()));
    }
    if(req.method==='GET'&&Object.hasOwn(files,path)){
      const [file,type]=files[path];
      res.writeHead(200,{'Content-Type':type});
      return res.end(readFileSync(join(publicDir,file)));
    }
    const match=path.match(/^\/api\/conexoes\/([a-z0-9-]+)$/);
    if(req.method==='POST'&&match){
      const status=await receive(req,registry().find(row=>row.id===match[1]));
      res.writeHead(status);
      return res.end();
    }
    res.writeHead(404);
  }catch(error){res.writeHead(error instanceof SyntaxError?400:500);}
  res.end();
}).listen(port,'127.0.0.1',()=>console.log('Matriz Fênix · '+origin));
