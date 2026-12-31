// SET77 · Araras World — consulta a API oficial do Poly Haven (/files e /info) e monta o plano de download.
// Uso: node scripts/polyhaven-plan.mjs  → escreve assets-source/polyhaven/plan.json (não baixa nada)
import {writeFileSync,mkdirSync} from 'node:fs';
const UA='SET77-ArarasWorld/1.0 (asset pipeline; https://set77labs)';
export const LIST=[
 // [id, prioridade, tipo, resolução]
 ['syferfontein_0d_clear_puresky','P0','hdri','2k'],['qwantani_puresky','P0','hdri','2k'],['qwantani_sunset_puresky','P0','hdri','2k'],
 ['aerial_grass_rock','P0','tex','2k'],['forrest_ground_01','P0','tex','2k'],['leafy_grass','P0','tex','2k'],['rocky_terrain','P0','tex','2k'],['cliff_side','P0','tex','2k'],['bark_willow_02','P0','tex','2k'],
 ['jacaranda_tree','P0','model','2k'],['island_tree_01','P0','model','2k'],['rock_moss_set_01','P0','model','2k'],['fern_02','P0','model','1k'],['grass_medium_01','P0','model','1k'],
 ['overcast_soil_puresky','P1','hdri','2k'],['kloppenheim_07_puresky','P1','hdri','2k'],
 ['forest_leaves_02','P1','tex','2k'],['grass_path_2','P1','tex','2k'],['river_small_rocks','P1','tex','2k'],['damp_sand','P1','tex','2k'],['palm_tree_bark','P1','tex','2k'],
 ['island_tree_02','P1','model','1k'],['tree_small_02','P1','model','1k'],['grass_bermuda_01','P1','model','1k'],['calathea_orbifolia_01','P1','model','1k'],['boulder_01','P1','model','2k'],
 ['rock_face','P2','tex','2k'],['island_tree_03','P2','model','1k'],['moss_01','P2','model','1k'],['shrub_01','P2','model','1k'],['periwinkle_plant','P2','model','1k'],
 ['mountainside','P2','model','2k'],['rock_face_02','P2','model','2k'],['dead_tree_trunk_02','U','model','2k'],
 // U: pedidos diretos do responsável (30/12/2026), integrados no jogo todo
 ['fir_tree_01','U','model','2k'],['searsia_burchellii','U','model','2k'],['sand_rocks_small_01','U','model','2k'],['quiver_tree_02','U','model','2k']];
const MAPS=['Diffuse','nor_gl','Rough','AO'];   // sem Displacement: o jogo não usa tesselação
const get=async u=>{for(let i=0;i<4;i++){const r=await fetch(u,{headers:{'User-Agent':UA}});if(r.ok)return r.json();await new Promise(s=>setTimeout(s,1500*(i+1)));}throw Error('falhou '+u);};
if(import.meta.url===`file://${process.argv[1]}`){
  const plan=[];
  for(const [id,pri,kind,res] of LIST){
    const [files,info]=await Promise.all([get(`https://api.polyhaven.com/files/${id}`),get(`https://api.polyhaven.com/info/${id}`)]);
    const out=[];
    if(kind==='hdri'){const f=files.hdri[res].hdr;out.push({path:`${id}_${res}.hdr`,...f});}
    else if(kind==='tex'){for(const m of MAPS){const f=files[m]?.[res]?.jpg;if(f)out.push({path:`${id}_${m}_${res}.jpg`,...f});}}
    else{const g=files.gltf[res].gltf;out.push({path:`${id}_${res}.gltf`,url:g.url,size:g.size,md5:g.md5});
      for(const [p,f] of Object.entries(g.include||{}))out.push({path:p,url:f.url,size:f.size,md5:f.md5});
      // folhagem: o glTF só referencia a cor; o recorte das folhas vem no mapa alfa separado
      for(const k of Object.keys(files).filter(k=>/alpha/i.test(k))){const f=files[k][res]?.jpg||files[k]['2k']?.jpg;if(f)out.push({path:'textures/'+f.url.split('/').pop(),url:f.url,size:f.size,md5:f.md5});}}
    const size=out.reduce((a,f)=>a+f.size,0);
    plan.push({id,priority:pri,kind,res,link:`https://polyhaven.com/a/${id}`,license:'CC0',name:info.name,authors:Object.keys(info.authors||{}),published:info.date_published,files:out,size});
    console.log(pri,kind.padEnd(5),id.padEnd(32),(size/1048576).toFixed(1)+' MB',out.length+' arquivos');
    await new Promise(s=>setTimeout(s,250));
  }
  for(const P of ['P0','P1','P2','U'])console.log(P,(plan.filter(a=>a.priority===P).reduce((a,b)=>a+b.size,0)/1048576).toFixed(1),'MB');
  mkdirSync('assets-source/polyhaven',{recursive:true});writeFileSync('assets-source/polyhaven/plan.json',JSON.stringify(plan,null,1));
}
