// SET77 · Araras World — baixa os pacotes do plano (assets-source/polyhaven/plan.json), confere o MD5 de cada arquivo
// e atualiza o manifesto. Nunca usado pelo jogo em tempo real.
// Uso: node scripts/polyhaven-fetch.mjs P0            (uma prioridade)
//      node scripts/polyhaven-fetch.mjs id1 id2 ...   (assets específicos)
import {readFileSync,writeFileSync,mkdirSync,existsSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';import {dirname,join} from 'node:path';
const UA='SET77-ArarasWorld/1.0 (asset pipeline; https://set77labs)';
const ROOT='assets-source/polyhaven',plan=JSON.parse(readFileSync(join(ROOT,'plan.json'),'utf8'));
const DEFER=new Set(JSON.parse(readFileSync(join(ROOT,'defer.json'),'utf8')).map(d=>d.id));
const want=process.argv.slice(2);const sel=plan.filter(a=>!DEFER.has(a.id)&&(want.includes(a.priority)||want.includes(a.id)));
const md5=b=>createHash('md5').update(b).digest('hex');
for(const a of sel){let got=0;
  for(const f of a.files){const out=join(ROOT,a.id,f.path);
    if(existsSync(out)&&statSync(out).size===f.size&&md5(readFileSync(out))===f.md5){got+=f.size;continue;}
    let buf;for(let i=0;i<4;i++){try{const r=await fetch(f.url,{headers:{'User-Agent':UA}});if(!r.ok)throw Error(r.status);buf=Buffer.from(await r.arrayBuffer());if(md5(buf)!==f.md5)throw Error('md5');break;}catch(e){buf=null;await new Promise(s=>setTimeout(s,2000*(i+1)));}}
    if(!buf){console.log('FALHOU',a.id,f.path);process.exitCode=1;continue;}
    mkdirSync(dirname(out),{recursive:true});writeFileSync(out,buf);got+=f.size;}
  console.log('ok',a.id,(got/1048576).toFixed(1)+' MB');}
