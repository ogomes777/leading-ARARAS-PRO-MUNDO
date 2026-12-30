// ARARAS WORLD™ · Score System + Sync Layer (SET77 Labs)
// Lógica separada da apresentação. Gameplay funciona offline; o ranking só usa o backend quando configurado.
// Backend: Supabase (RPCs em docs/supabase/001_araras_world_leaderboard.sql). Só a chave pública (anon/publishable) vai no cliente.
import {BACKEND} from './aw-config.js?v=0910';
export const VERSION='0.9.11-beta';
const LS={profile:'aw-profile',pending:'aw-pending',best:'aw-best'};
const board=()=>(/[?&]board=dev/.test(location.search)||/^(localhost|127\.)/.test(location.hostname))?'dev':'beta';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d;}catch(e){return d;}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
export const configured=()=>!!(BACKEND&&BACKEND.url&&BACKEND.key);
async function rpc(fn,args){if(!configured())throw Object.assign(new Error('not_configured'),{code:'not_configured'});
  const r=await fetch(`${BACKEND.url}/rest/v1/rpc/${fn}`,{method:'POST',headers:{'Content-Type':'application/json',apikey:BACKEND.key,Authorization:`Bearer ${BACKEND.key}`},body:JSON.stringify(args)});
  const t=await r.text();let j=null;try{j=t?JSON.parse(t):null;}catch(e){}
  if(!r.ok){const msg=(j&&(j.message||j.hint))||t||String(r.status);const code=/nickname_taken|unauthorized|rate_limited|implausible_score|invalid_duration|invalid_secret/.exec(msg)?.[0]||'server_error';throw Object.assign(new Error(msg),{code});}
  return j;}
const secret=()=>{const a=new Uint8Array(24);crypto.getRandomValues(a);return [...a].map(b=>b.toString(16).padStart(2,'0')).join('');};
export function profile(){return read(LS.profile,null);}
export function localBest(mode='livre'){return (read(LS.best,{})[board()+':'+mode])||0;}
export function pendingCount(){return read(LS.pending,[]).length;}
// Cria o perfil local já; registra no servidor quando houver conexão (o apelido é reservado no servidor).
export async function createProfile(nickname){nickname=String(nickname||'').trim();
  if(!/^[A-Za-z0-9_. -]{3,16}$/.test(nickname))throw Object.assign(new Error('Apelido: 3 a 16 letras, números, espaço, _ . -'),{code:'invalid_nickname'});
  const p={nickname,secret:secret(),id:null,created:Date.now()};
  if(configured()&&navigator.onLine){p.id=await rpc('aw_register_player',{p_nickname:nickname,p_secret:p.secret});}
  write(LS.profile,p);return p;}
async function ensureRegistered(){const p=profile();if(!p)throw Object.assign(new Error('no_profile'),{code:'no_profile'});
  if(!p.id){p.id=await rpc('aw_register_player',{p_nickname:p.nickname,p_secret:p.secret});write(LS.profile,p);}return p;}
// Recuperação: código com id+segredo para levar o perfil a outro aparelho.
export function recoveryCode(){const p=profile();return p&&p.id?btoa(JSON.stringify([p.id,p.secret,p.nickname])).replace(/=+$/,''):null;}
export function restore(code){const [id,s,n]=JSON.parse(atob(code.trim()));if(!id||!s)throw new Error('código inválido');write(LS.profile,{id,secret:s,nickname:n,created:Date.now()});return profile();}
// Fim de partida: guarda o recorde local, enfileira e tenta sincronizar.
export async function finishRun({score,duration,mode='livre',stats={}}){score=Math.max(0,Math.round(score));duration=Math.round(duration);
  const best=read(LS.best,{}),key=board()+':'+mode,prevLocal=best[key]||0;if(score>prevLocal){best[key]=score;write(LS.best,best);}
  const res={score,localBest:Math.max(prevLocal,score),newLocalRecord:score>prevLocal,synced:false,status:'offline',rank:null,total:null};
  if(score<=0||duration<15){res.status='curta';return res;}
  const q=read(LS.pending,[]);q.push({score,duration,mode,stats,version:VERSION,at:Date.now(),id:crypto.randomUUID?crypto.randomUUID():String(Math.random())});write(LS.pending,q.slice(-20));
  try{await sync();res.synced=pendingCount()===0;res.status=res.synced?'ok':'pendente';const r=await myRank(mode);if(r){res.rank=r.rank;res.total=r.total;res.serverBest=r.best_score;}}
  catch(e){res.status=e.code==='not_configured'?'sem_servidor':!navigator.onLine?'offline':e.code||'erro';}
  return res;}
let syncing=null;
export function sync(){if(syncing)return syncing;syncing=(async()=>{if(!configured())throw Object.assign(new Error('not_configured'),{code:'not_configured'});
  const p=await ensureRegistered();let q=read(LS.pending,[]);
  // envia só a melhor pendente por modo (o servidor guarda o melhor; evita limite de frequência)
  const bestBy={};for(const it of q){if(!bestBy[it.mode]||it.score>bestBy[it.mode].score)bestBy[it.mode]=it;}
  for(const it of Object.values(bestBy)){try{await rpc('aw_submit_score',{p_player:p.id,p_secret:p.secret,p_board:board(),p_mode:it.mode,p_score:it.score,p_duration:it.duration,p_version:it.version,p_stats:it.stats});
      q=q.filter(x=>x.mode!==it.mode);write(LS.pending,q);}
    catch(e){if(e.code==='implausible_score'||e.code==='invalid_duration'){q=q.filter(x=>x.mode!==it.mode);write(LS.pending,q);}else throw e;}}
  })().finally(()=>{syncing=null;});return syncing;}
export async function leaderboard(mode='livre',limit=10,offset=0){return await rpc('aw_leaderboard',{p_board:board(),p_mode:mode,p_limit:limit,p_offset:offset})||[];}
export async function myRank(mode='livre'){const p=profile();if(!p||!p.id)return null;const r=await rpc('aw_player_rank',{p_player:p.id,p_board:board(),p_mode:mode});return r&&r[0]&&r[0].rank?r[0]:(r&&r[0]?{rank:null,total:r[0].total}:null);}
export const boardName=board;
addEventListener('online',()=>{if(pendingCount())sync().catch(()=>{});});
