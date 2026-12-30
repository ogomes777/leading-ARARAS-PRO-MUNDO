// SET77 · Araras World — gera assets-source/polyhaven/manifest.json (fontes) com status e hashes,
// e lista os arquivos de runtime em assets/jogo/ph com tamanho e SHA-256.
import {readFileSync,writeFileSync,existsSync,statSync,readdirSync} from 'node:fs';import {createHash} from 'node:crypto';import {join} from 'node:path';
const ROOT='assets-source/polyhaven',RT='assets/jogo/ph';
const plan=JSON.parse(readFileSync(join(ROOT,'plan.json'),'utf8')),defer=JSON.parse(readFileSync(join(ROOT,'defer.json'),'utf8'));
const sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex');
// o que cada pacote virou no jogo (status final desta etapa)
const USE={
 syferfontein_0d_clear_puresky:['integrado','sky_day.hdr (512x256) · iluminação de ambiente do tema dia'],
 qwantani_sunset_puresky:['integrado','sky_sunset.hdr (512x256) · temas amanhecer e pôr do sol'],
 qwantani_puresky:['integrado','sky_soft.hdr (512x256) · tema noite (intensidade baixa)'],
 aerial_grass_rock:['existente','o terreno já usa uma textura aérea de grama e pedra do Poly Haven (grass.jpg); pacote guardado na biblioteca'],
 cliff_side:['integrado','cliff_diff_1024/512.jpg · relevo de pedra nas encostas (modula o brilho, preserva a cor aprovada)'],
 rocky_terrain:['integrado','rocky_diff_1024/512.jpg · relevo de pedra nos cumes'],
 forrest_ground_01:['baixado','biblioteca; sem ganho comprovado sobre a grama atual nesta etapa'],
 leafy_grass:['baixado','biblioteca'],
 bark_willow_02:['baixado','biblioteca; a árvore-da-ilha usa a casca do próprio pacote'],
 island_tree_01:['integrado','tree_l0.glb (~4,4k tri) · tree_l1.glb (~1,2k tri) · tree_imp.webp (impostor) · região piloto Vale das Parreiras'],
 rock_moss_set_01:['integrado','rocks_l0.glb (~420–1.400 tri/rocha) · rocks_l1.glb (~80–260) · substitui as pedras procedurais no mapa todo'],
 fern_02:['integrado','fern.glb · cobertura de chão nos bosques da região piloto (desligada no modo leve)'],
 grass_medium_01:['integrado','grass.glb (só tufos médios) · cobertura de chão na região piloto (desligada no modo leve)'],
};
const out=[];let tot={},rt=[];
for(const a of plan){const d=defer.find(x=>x.id===a.id);let have=0,files=[];
  for(const f of a.files){const p=join(ROOT,a.id,f.path);const ok=existsSync(p)&&statSync(p).size===f.size;if(ok)have+=f.size;files.push({path:f.path,size:f.size,md5:f.md5,sha256:ok?sha(p):null,url:f.url});}
  const [status,note]=d?['adiado',d.why]:USE[a.id]||(have===a.size?['baixado','biblioteca; integração em etapa futura']:['adiado',a.priority==='P2'?'P2 opcional: só entra com ganho visual comprovado e folga de desempenho':'não baixado']);
  out.push({id:a.id,priority:a.priority,kind:a.kind,resolution:a.res,link:a.link,license:'CC0 1.0 (Poly Haven)',name:a.name,authors:a.authors,version:'publicado '+new Date(a.published*1000).toISOString().slice(0,10)+' · arquivos conferidos pelo MD5 da API',size_bytes:a.size,downloaded_bytes:have,status,note,files});
  tot[a.priority]=(tot[a.priority]||0)+have;}
for(const f of readdirSync(RT).sort())if(!/\.json$/.test(f))rt.push({file:f,bytes:statSync(join(RT,f)).size,sha256:sha(join(RT,f))});
const m={generated:new Date().toISOString(),source:'https://polyhaven.com/ (API oficial /files e /info)',budget:{p0_MB:250,total_MB:600},downloaded_MB:Object.fromEntries(Object.entries(tot).map(([k,v])=>[k,+(v/1048576).toFixed(1)])),assets:out,runtime:{dir:RT,total_bytes:rt.reduce((a,b)=>a+b.bytes,0),files:rt}};
writeFileSync(join(ROOT,'manifest.json'),JSON.stringify(m,null,1));
console.log(m.downloaded_MB,'runtime',(m.runtime.total_bytes/1048576).toFixed(2),'MB');for(const a of out)console.log(a.priority,a.status.padEnd(10),a.id);
