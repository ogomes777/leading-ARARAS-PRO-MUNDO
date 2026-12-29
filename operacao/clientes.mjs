import {DatabaseSync} from 'node:sqlite';
import {randomBytes, randomUUID, scrypt, timingSafeEqual, createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {join} from 'node:path';

const hashPassword=promisify(scrypt);
const token=()=>randomBytes(32).toString('base64url');
const digest=value=>createHash('sha256').update(value).digest('base64url');
const googleId=process.env.VERCEL_ENV==='preview'?null:process.env.ARARAS_GOOGLE_CLIENT_ID;
const googleSecret=process.env.ARARAS_GOOGLE_CLIENT_SECRET;
const googleEnabled=Boolean(googleId&&googleSecret);
const cookie=(req,name)=>req.headers.cookie?.split(/; */).find(value=>value.startsWith(name+'='))?.slice(name.length+1);
const setCookie=(res,name,value,seconds)=>res.setHeader('Set-Cookie',
  name+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+seconds);

export function customers(directory,{read,json,fail}){
  const db=new DatabaseSync(join(directory,'clientes.sqlite'));
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS clients(id TEXT PRIMARY KEY, email TEXT NOT NULL, salt TEXT, password BLOB,
      google_sub TEXT UNIQUE, created INTEGER NOT NULL);
    CREATE UNIQUE INDEX IF NOT EXISTS email_login ON clients(email) WHERE google_sub IS NULL;
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, client TEXT REFERENCES clients(id), expires INTEGER);
    CREATE TABLE IF NOT EXISTS addresses(id TEXT PRIMARY KEY, client TEXT REFERENCES clients(id),
      label TEXT, cep TEXT, street TEXT, number TEXT, extra TEXT, latitude REAL, longitude REAL, UNIQUE(client,label));`);
  const attempts=new Map();
  const session=db.prepare('SELECT id,email FROM clients JOIN sessions ON id=client WHERE hash=? AND expires>?');
  const addresses=db.prepare('SELECT id,label,cep,street,number,extra,latitude,longitude FROM addresses WHERE client=? ORDER BY rowid DESC');
  const key=req=>digest(cookie(req,'araras_cliente')||'');
  const current=req=>session.get(key(req),Date.now());
  function profile(res,client){
    return json(res,200,{email:client?.email||null,google:googleEnabled,addresses:client?addresses.all(client.id):[]});
  }
  function start(req,res,client){
    const value=token(), seconds=7*86400;
    db.prepare('DELETE FROM sessions WHERE expires<=? OR hash=?').run(Date.now(),key(req));
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(value),client.id,Date.now()+seconds*1000);
    setCookie(res,'araras_cliente',value,seconds);
  }
  function address(req,id){
    const client=current(req);
    if(!client)throw fail(401,'Entre novamente para usar o endereço salvo.');
    const saved=addresses.all(client.id).find(row=>row.id===id);
    if(!saved)throw fail(404,'Endereço indisponível. Escolha outro endereço.');
    return saved;
  }
  async function google(req,res,url,origin){
    const callback=origin+'/api/cliente/google/retorno';
    if(!googleEnabled)throw fail(503,'O acesso com Google aguarda configuração.');
    if(url.pathname.endsWith('/google')){
      const state=token(), verifier=token();
      const page=url.searchParams.get('page')==='delivery'?'delivery':'site';
      setCookie(res,'araras_google',[state,verifier,page].join('.'),600);
      const query=new URLSearchParams({client_id:googleId,redirect_uri:callback,response_type:'code',
        scope:'openid email',state,code_challenge:digest(verifier),code_challenge_method:'S256'});
      res.writeHead(302,{Location:'https://accounts.google.com/o/oauth2/v2/auth?'+query});
      return res.end();
    }
    const [state,verifier,page]=(cookie(req,'araras_google')||'').split('.');
    setCookie(res,'araras_google','',0);
    const target=page==='delivery'?'/delivery':'/';
    try{
      const code=url.searchParams.get('code');
      if(!code||!state||!verifier||url.searchParams.get('state')!==state)throw Error();
      const result=await fetch('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',
        signal:AbortSignal.timeout(9000),body:new URLSearchParams({code,client_id:googleId,
          client_secret:googleSecret,code_verifier:verifier,grant_type:'authorization_code',redirect_uri:callback})});
      if(!result.ok)throw Error();
      const {access_token}=await result.json();
      const user=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{redirect:'error',
        signal:AbortSignal.timeout(9000),headers:{Authorization:'Bearer '+access_token}});
      if(!user.ok)throw Error();
      const {sub,email,email_verified}=await user.json();
      if(!sub||!email||email_verified!==true)throw Error();
      const client=db.prepare(`INSERT INTO clients(id,email,google_sub,created) VALUES(?,?,?,?)
        ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email RETURNING id`).get(randomUUID(),email,sub,Date.now());
      start(req,res,client);
      res.writeHead(303,{Location:target+'?conta=ok'});
    }catch{
      res.writeHead(303,{Location:target+'?conta=erro'});
    }
    res.end();
  }
  async function login(req,res,input,register){
    const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof input.password!=='string'||input.password.length<10||input.password.length>128)
      throw fail(400,'Confira o e-mail e use uma senha de 10 a 128 caracteres.');
    const now=Date.now();
    for(const [key,entry] of attempts)if(entry.until<=now)attempts.delete(key);
    const attempt=attempts.get(email)||{count:0,until:now+60000};
    if(++attempt.count>8)throw fail(429,'Aguarde um minuto para tentar novamente.');
    attempts.set(email,attempt);
    let client=db.prepare('SELECT id,email,salt,password FROM clients WHERE email=? AND google_sub IS NULL').get(email);
    const salt=client?.salt||token();
    const password=await hashPassword(input.password,salt,64,{N:32768,r:8,p:3,maxmem:67108864});
    if(register){
      client=db.prepare('INSERT OR IGNORE INTO clients(id,email,salt,password,created) VALUES(?,?,?,?,?) RETURNING id,email')
        .get(randomUUID(),email,salt,password,Date.now());
      if(!client)throw fail(409,'Esse e-mail já tem uma conta. Escolha Entrar.');
    }else if(!client||!timingSafeEqual(client.password,password))throw fail(401,'E-mail ou senha incorretos.');
    start(req,res,client);
    return profile(res,client);
  }
  function save(client,input){
    const field=name=>typeof input[name]==='string'?input[name].trim():'';
    const label=field('label'), cep=field('cep').replace('-',''), street=field('street'), number=field('number'), extra=field('extra');
    if(!['Casa','Trabalho','Outro'].includes(label)||!/^\d{8}$/.test(cep)||!street||street.length>120||
       !/^\d{1,5}$/.test(number)||extra.length>80)throw fail(400,'Confira o CEP, a rua, o número e o complemento.');
    const {latitude=null,longitude=null}=input;
    if((latitude!==null||longitude!==null)&&(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180))
      throw fail(400,'Localização inválida.');
    db.prepare(`INSERT INTO addresses VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(client,label) DO UPDATE SET
      cep=excluded.cep,street=excluded.street,number=excluded.number,extra=excluded.extra,
      latitude=excluded.latitude,longitude=excluded.longitude`).run(randomUUID(),client.id,label,cep,street,number,extra,latitude,longitude);
  }
  async function handle(req,res,url,origin){
    const action=url.pathname.slice('/api/cliente/'.length);
    if(req.method==='GET'&&action==='session')return profile(res,current(req));
    if(req.method==='GET'&&['google','google/retorno'].includes(action))return google(req,res,url,origin);
    if(req.method!=='POST')throw fail(404,'Página não encontrada.');
    const input=await read(req);
    if(action==='logout'){
      db.prepare('DELETE FROM sessions WHERE hash=?').run(key(req));
      setCookie(res,'araras_cliente','',0);
      return profile(res,null);
    }
    if(['login','register'].includes(action))return login(req,res,input,action==='register');
    const client=current(req);
    if(!client)throw fail(401,'Entre na sua conta para salvar endereços.');
    if(action==='remove')db.prepare('DELETE FROM addresses WHERE client=? AND id=?').run(client.id,address(req,input.id).id);
    else if(action==='address')save(client,input);
    else throw fail(404,'Página não encontrada.');
    return profile(res,client);
  }
  return {handle,address};
}
