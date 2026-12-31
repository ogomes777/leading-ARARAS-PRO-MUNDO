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
 island_tree_01:['integrado','itree1_l0.glb (16k tri de folhas ORIGINAIS + 2,6k de tronco) · itree1_l1.glb (2,6k + 0,7k) · itree1_imp.webp (frente/lado/topo) · mata do mapa todo, nas posições das árvores verdes procedurais'],
 island_tree_02:['integrado','itree2_l0/l1.glb + impostor · mata do mapa todo (alterna com a árvore-da-ilha 01)'],
 tree_small_02:['baixado','biblioteca: as folhas vêm em cachos de 15–170 triângulos e a redução para quadrados não preserva o formato'],
 fir_tree_01:['integrado','fir_a/fir_b (l0/l1 + impostor) · as agulhas são modeladas uma a uma (805 mil tirinhas): a copa foi refeita com os raminhos fotografados da própria textura do pinheiro, onde as agulhas estão · serras altas'],
 searsia_burchellii:['integrado','shrub_l/shrub_m (folhas originais) · arbustos nos campos abertos e na beira da mata'],
 boulder_01:['integrado','boulder_l0/l1 · forma simplificada (as ilhas de UV travavam a redução) com rocha triplanar do cliff_side · cumes, encostas e margens'],
 dead_tree_trunk_02:['integrado','deadtrunk_l0/l1 · troncos caídos no chão da mata'],
 sand_rocks_small_01:['integrado','sandrocks_l0/l1 · pedrinhas nas margens dos lagos e do rio'],
 quiver_tree_02:['integrado','quiver_l0/l1 · chapadão da cachoeira e encostas secas e rochosas'],
 rock_moss_set_01:['integrado','rocks_l0.glb (~420–1.400 tri/rocha) · rocks_l1.glb (~80–260) · substitui as pedras procedurais no mapa todo'],
 fern_02:['integrado','fern.glb + fern_rgba_512.webp · samambaias reais em volta da câmera (desligadas no modo leve)'],
 grass_medium_01:['integrado','grass.glb + grass_rgba_512.webp · touceiras de capim real em volta da câmera, até 115 m (desligadas no modo leve)'],
};
const out=[];let tot={},rt=[];
for(const a of plan){const d=defer.find(x=>x.id===a.id);let have=0,files=[];
  for(const f of a.files){const p=join(ROOT,a.id,f.path);const ok=existsSync(p)&&statSync(p).size===f.size;if(ok)have+=f.size;files.push({path:f.path,size:f.size,md5:f.md5,sha256:ok?sha(p):null,url:f.url});}
  const [status,note]=d?['adiado',d.why]:USE[a.id]||(have===a.size?['baixado','biblioteca; integração em etapa futura']:['adiado',a.priority==='P2'?'P2 opcional: só entra com ganho visual comprovado e folga de desempenho':'não baixado']);
  out.push({id:a.id,priority:a.priority,kind:a.kind,resolution:a.res,link:a.link,license:'CC0 1.0 (Poly Haven)',name:a.name,authors:a.authors,version:'publicado '+new Date(a.published*1000).toISOString().slice(0,10)+' · arquivos conferidos pelo MD5 da API',size_bytes:a.size,downloaded_bytes:have,status,note,files});
  tot[a.priority]=(tot[a.priority]||0)+have;}
for(const f of readdirSync(RT).sort())if(!/\.json$/.test(f))rt.push({file:f,bytes:statSync(join(RT,f)).size,sha256:sha(join(RT,f))});
const m={generated:new Date().toISOString(),source:'https://polyhaven.com/ (API oficial /files e /info)',budget:{p0_MB:250,total_MB:600,obs:'U = pedidos diretos do responsável em 30/12/2026; o pacote do pinheiro (487 MB) leva a biblioteca acima de 600 MB — fica fora do git e do site'},downloaded_MB:Object.fromEntries(Object.entries(tot).map(([k,v])=>[k,+(v/1048576).toFixed(1)])),assets:out,runtime:{dir:RT,total_bytes:rt.reduce((a,b)=>a+b.bytes,0),files:rt}};
writeFileSync(join(ROOT,'manifest.json'),JSON.stringify(m,null,1));
console.log(m.downloaded_MB,'runtime',(m.runtime.total_bytes/1048576).toFixed(2),'MB');for(const a of out)console.log(a.priority,a.status.padEnd(10),a.id);
