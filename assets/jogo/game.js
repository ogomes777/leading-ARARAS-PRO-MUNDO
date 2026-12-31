// Araras World — jogo de voo. Túnel no trilho (scroll), depois mundo livre com mecânica de ave,
// câmera de jogo, coleta, missões, poderes, minimapa e pouso no Araras.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildWorld,WORLD,height,fbm,SUN,THEMES} from './world.js?v=0916';
import * as LB from './leaderboard.js?v=0910';
import {buildBar} from './bar.js?v=0910';
import {createPost} from './post.js?v=0914';
import {createClima} from './clima.js?v=0916';
import {createIce} from './ice.js?v=0916';
import {createSponsors} from './patrocinio.js?v=0916';
import {createAmbience} from './som.js?v=0916';
import {createRace,fmtTime} from './corrida.js?v=0916';
import {createVolcano} from './vulcao.js?v=0916';
import {createPlay} from './play.js?v=6';
import {createAtlas} from './atlas.js?v=0916';

const $=id=>document.getElementById(id);
// celular: nada de zoom com dois toques ou pinça (no site e no jogo), nem menu de copiar ao segurar
{let lastT=0;const free=e=>e.target&&e.target.closest&&e.target.closest('input,textarea,select,label.file');
 for(const ev of ['gesturestart','gesturechange','dblclick'])document.addEventListener(ev,e=>{if(!free(e))e.preventDefault();},{passive:false});
 document.addEventListener('touchend',e=>{const n=performance.now();if(n-lastT<320&&!free(e))e.preventDefault();lastT=n;},{passive:false});
 document.addEventListener('touchmove',e=>{if(e.touches.length>1&&!free(e))e.preventDefault();},{passive:false});
 document.addEventListener('contextmenu',e=>{if(!free(e))e.preventDefault();});}
const IN_SITE=/\/assets\/jogo(\/|$)/.test(location.pathname);   // a Vercel tira a barra final do endereço
window.IN_SITE=IN_SITE;
const canvas=$('view');
const TEXP={loaded:0,total:0,err:null};THREE.DefaultLoadingManager.onProgress=(u,l,t)=>{TEXP.loaded=l;TEXP.total=t;};THREE.DefaultLoadingManager.onError=u=>{TEXP.err=u;};
const R=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.AgXToneMapping;R.toneMappingExposure=1.05;R.autoClear=false;
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(58,1,.3,24000);
const world=buildWorld(R,scene);
const post=createPost(R);
// C5 · reflexo planar: câmera espelhada no nível da água (só desenha terreno, árvores e bar; o céu vem do shader da água)
const REFL=(()=>{const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:true});const vc=new THREE.PerspectiveCamera();
  const n=new THREE.Vector3(0,1,0),mp=new THREE.Vector3(),cp=new THREE.Vector3(),rot=new THREE.Matrix4(),look=new THREE.Vector3(),tgt=new THREE.Vector3(),view=new THREE.Vector3();
  const plane=new THREE.Plane(),cv=new THREE.Vector4(),q=new THREE.Vector4(),hide=[];let lastC=-1e9,lastN=-1,sz=new THREE.Vector2();
  function collect(){hide.length=0;scene.traverse(o=>{if(o===scene)return;const m=o.material;const std=m&&(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial||m.isMeshLambertMaterial);
    if((o.isMesh||o.isSprite||o.isLine||o.isPoints)&&(!std||m.transparent||o.userData.noRefl||o.layers.mask===2))hide.push(o);});lastN=scene.children.length;}
  return {render(cam,scale){
    mp.set(0,WORLD.water,0);cp.setFromMatrixPosition(cam.matrixWorld);if(cp.y<WORLD.water+.3){world.reflU.uROn.value=0;return;}
    R.getDrawingBufferSize(sz);const w=Math.max(2,Math.round(sz.x*scale)),h=Math.max(2,Math.round(sz.y*scale));if(rt.width!==w||rt.height!==h)rt.setSize(w,h);
    rot.extractRotation(cam.matrixWorld);view.copy(cp);view.y=2*WORLD.water-cp.y;   // posição espelhada
    look.set(0,0,-1).applyMatrix4(rot).add(cp);tgt.copy(look);tgt.y=2*WORLD.water-look.y;
    vc.position.copy(view);vc.up.set(0,1,0).applyMatrix4(rot);vc.up.y=-vc.up.y;vc.lookAt(tgt);vc.far=cam.far;vc.near=cam.near;vc.updateMatrixWorld();vc.projectionMatrix.copy(cam.projectionMatrix);
    const tm=world.reflU.uRMat.value;tm.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);tm.multiply(vc.projectionMatrix);tm.multiply(vc.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(n,mp);plane.applyMatrix4(vc.matrixWorldInverse);cv.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);   // corta o que está embaixo d'água
    const pm=vc.projectionMatrix,e=pm.elements;q.x=(Math.sign(cv.x)+e[8])/e[0];q.y=(Math.sign(cv.y)+e[9])/e[5];q.z=-1;q.w=(1+e[10])/e[14];cv.multiplyScalar(2/cv.dot(q));
    e[2]=cv.x;e[6]=cv.y;e[10]=cv.z+1;e[14]=cv.w;
    if(scene.children.length!==lastN&&performance.now()-lastC>1000){collect();lastC=performance.now();}for(const o of hide)o.userData._v=o.visible,o.visible=false;
    const ca=R.getClearAlpha();R.setClearAlpha(0);R.setRenderTarget(rt);R.clear();vc.layers.set(0);R.render(scene,vc);R.setRenderTarget(null);R.setClearAlpha(ca);
    for(const o of hide)o.visible=o.userData._v;
    world.reflU.uRefl.value=rt.texture;world.reflU.uROn.value=1;},
    off(){world.reflU.uROn.value=0;}};})();
// C5 · respingos: gotas que saem da água atrás da arara no rasante
const SPLASH=(()=>{const N=matchMedia('(pointer: coarse)').matches?160:420;const pos=new Float32Array(N*3),vel=new Float32Array(N*3),life=new Float32Array(N);let head=0;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const cv=document.createElement('canvas');cv.width=cv.height=32;const x=cv.getContext('2d');const gr=x.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.4,'rgba(230,245,255,.7)');gr.addColorStop(1,'rgba(230,245,255,0)');x.fillStyle=gr;x.fillRect(0,0,32,32);
  const pts=new THREE.Points(g,new THREE.PointsMaterial({map:new THREE.CanvasTexture(cv),size:.55,transparent:true,depthWrite:false,opacity:.85,color:0xe8f4ff}));pts.frustumCulled=false;pts.layers.set(1);scene.add(pts);
  for(let i=0;i<N;i++)pos[i*3+1]=-1e5;let acc=0;
  return {update(dt){const over=height(G.pos.x,G.pos.z)<WORLD.water-.3,alt=G.pos.y-WORLD.water;
    if(G.phase==='free'&&over&&alt<6&&G.speed>20){acc+=dt*(1-alt/6)*Math.min(1,G.speed/60)*(N<200?90:220);
      forward(G.yaw,0);while(acc>1){acc--;const i=head;head=(head+1)%N;const s=(Math.random()-.5)*2.6;
        pos[i*3]=G.pos.x-fwd.x*1.2+Math.cos(G.yaw)*s;pos[i*3+1]=WORLD.water+.05;pos[i*3+2]=G.pos.z-fwd.z*1.2-Math.sin(G.yaw)*s;
        vel[i*3]=-fwd.x*G.speed*.08+(Math.random()-.5)*2;vel[i*3+1]=2.5+Math.random()*4.5;vel[i*3+2]=-fwd.z*G.speed*.08+(Math.random()-.5)*2;life[i]=1;}}
    for(let i=0;i<N;i++){if(life[i]<=0)continue;life[i]-=dt*.9;vel[i*3+1]-=12*dt;pos[i*3]+=vel[i*3]*dt;pos[i*3+1]+=vel[i*3+1]*dt;pos[i*3+2]+=vel[i*3+2]*dt;
      if(pos[i*3+1]<WORLD.water||life[i]<=0){life[i]=0;pos[i*3+1]=-1e5;}}
    g.attributes.position.needsUpdate=true;}};})();
const bar=buildBar(R);bar.group.position.copy(WORLD.bar);bar.group.rotation.y=Math.PI;scene.add(bar.group); // fachada voltada para quem chega do sul
const doorWorld=bar.door.clone().applyMatrix4(bar.group.matrixWorld.compose(bar.group.position,bar.group.quaternion,bar.group.scale));

// ---------- arara: cena própria (luz do laboratório) compartilhando a profundidade do mundo ----------
const birdScene=new THREE.Scene();
birdScene.environment=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(),.04).texture;
canvas.addEventListener('webglcontextrestored',()=>{birdScene.environment=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(),.04).texture;});   // o ambiente da arara é um render target: refeito quando o contexto volta
const birdKey=new THREE.DirectionalLight(0xffffff,1.6);birdKey.position.set(2,3,2);birdScene.add(birdKey);const birdBack=new THREE.DirectionalLight(0xffffff,.9);birdBack.position.set(-2,1.5,-3);birdScene.add(birdBack);
const birdRim=new THREE.DirectionalLight(0xffc89a,0);birdScene.add(birdRim);   // contraluz do sol do tema (borda dourada nas penas)
// C2 · a arara recebe a luz do céu do tema: chave tingida pelo sol, contraluz vindo do sol e ambiente mais fraco à noite
function birdLight(name){const T=typeof name==='string'?(THEMES[name]||THEMES.amanhecer):name;const sc=new THREE.Color(T.sunL[0]),nt=T.night;
  birdKey.color.setRGB(1,1,1).lerp(sc,.45);birdKey.intensity=1.6-.7*nt;birdBack.color.setRGB(...T.hemi?new THREE.Color(T.hemi[0]).toArray():[1,1,1]);birdBack.intensity=.9-.35*nt;
  birdRim.color.copy(sc);birdRim.intensity=2.4-1.6*nt;birdRim.position.copy(SUN).multiplyScalar(10);birdScene.environmentIntensity=1-.55*nt;}
// C2 · sombra da arara no chão e na água (silhueta suave, segue o relevo, some com a altura)
const birdShadow=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d');g.filter='blur(5px)';g.fillStyle='#000';
  g.beginPath();g.ellipse(64,66,9,30,0,0,6.283);g.fill();
  for(const sx of [-1,1]){g.beginPath();g.moveTo(64,52);g.quadraticCurveTo(64+sx*34,40,64+sx*58,58);g.quadraticCurveTo(64+sx*30,64,64,72);g.closePath();g.fill();}
  const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:tx,color:0x000000,transparent:true,depthWrite:false,opacity:0,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,fog:false,toneMapped:false}));
  m.renderOrder=5;m.frustumCulled=false;m.visible=false;scene.add(m);return m;})();
const _sn=new THREE.Vector3(),_up=new THREE.Vector3(0,1,0),_sq=new THREE.Quaternion(),_yq=new THREE.Quaternion();
function updateShadow(){const m=birdShadow;if(G.phase==='tunnel'||!window.GAME_READY){m.visible=false;return;}
  const g0=Math.max(height(G.pos.x,G.pos.z),WORLD.water);const alt=Math.max(0,G.pos.y-g0);
  const hx=-SUN.x,hz=-SUN.z,hl=Math.hypot(hx,hz)||1,off=Math.min(alt,60)*.3;const x=G.pos.x+hx/hl*off,z=G.pos.z+hz/hl*off;
  const th=height(x,z),wet=th<WORLD.water,gy=Math.max(th,WORLD.water);
  const T=window.CLIMA?CLIMA.S.T:THEMES.amanhecer;const base=.5-.28*T.night;
  const a=base*(1-Math.min(1,Math.max(0,(alt-3)/75)))*(world.raining?.55:1)*(wet?.6:1);
  m.visible=a>.01;if(!m.visible)return;m.material.opacity=a;
  if(wet)_sn.set(0,1,0);else{const e=1.5;_sn.set(height(x-e,z)-height(x+e,z),2*e,height(x,z-e)-height(x,z+e)).normalize();}
  _sq.setFromUnitVectors(_up,_sn);_yq.setFromAxisAngle(_up,G.yaw);m.quaternion.copy(_sq).multiply(_yq);
  const sc=1+alt*.012;m.scale.set(4.8*sc,1,4.8*sc);m.position.set(x,gy+.08,z);m.layers.set(wet?1:0);}
const birdRoot=new THREE.Group();birdRoot.matrixAutoUpdate=false;birdScene.add(birdRoot);const mirror=new THREE.Object3D(),flipY=new THREE.Matrix4().makeScale(1,-1,1);
const flyer=new THREE.Group();birdRoot.add(flyer);           // trajetória + orientação aerodinâmica
const roller=new THREE.Group();flyer.add(roller);             // pirueta
const comp=new THREE.Group();roller.add(comp);                // compensação de postura por clip
let model=null,mixer=null,act={},bones={},span=1;const neck={x:0,y:0,z:0};
const CLIP_PITCH={AERO:12.2,BANK:12.2,LANDING:12.2,FLAP:67.2,GLIDE:67.2}; // medido no Laboratório
const b64=t=>{const s=atob(t.trim()),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;};
(IN_SITE?fetch('../araras-master.glb').then(r=>{if(!r.ok)throw Error('glb');return r.arrayBuffer();}):Promise.all(['master-0.txt','master-1.txt','master-2.txt'].map(u=>fetch(u).then(r=>r.text()).then(b64))).then(parts=>{const n=parts.reduce((a,p)=>a+p.length,0),u=new Uint8Array(n);let o=0;for(const p of parts){u.set(p,o);o+=p.length;}return u.buffer;}))
 .then(buf=>new GLTFLoader().parseAsync(buf,''))
 .then(g=>{model=g.scene;const an=R.capabilities.getMaxAnisotropy();
   model.traverse(o=>{if(o.isMesh){o.frustumCulled=false;for(const m of [].concat(o.material))for(const t of [m.map,m.normalMap])if(t){t.anisotropy=an;t.needsUpdate=true;}}
     if(o.isBone){if(/Head_0/.test(o.name))bones.h0=o;if(/Head_1/.test(o.name))bones.h1=o;if(/Head_2/.test(o.name))bones.h2=o;
       if(/0_Left_Limb_0/.test(o.name))bones.wl=o;if(/0_Right_Limb_0/.test(o.name))bones.wr=o;}});
   mixer=new THREE.AnimationMixer(model);window.__anims=g.animations;
   for(const c of g.animations){const k=Object.keys(CLIP_PITCH).find(k=>c.name.includes(k));if(k){act[k]=mixer.clipAction(c);act[k].play();act[k].setEffectiveWeight(k==='AERO'?1:0);}}
   mixer.update(0);model.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(model,true);
   const c=b.getCenter(new THREE.Vector3());span=b.getSize(new THREE.Vector3()).x;model.position.sub(c);
   comp.add(model);comp.scale.setScalar(3.9/span);           // envergadura de 3,9 m no mundo
   $('loading').hidden=true;window.GAME_READY=true;if(EMBED){try{parent.postMessage({araras:'ready'},location.origin);}catch(e){}}})
 .catch(e=>{$('loading').textContent='Não consegui carregar a arara';console.error(e);});

// ---------- configurações (salvas neste navegador) ----------
const CFG_DEF={theme:'auto',rainAuto:true,sfx:.8,friends:true,difficulty:'normal',music:'calma',volume:.6,camSens:1,camReturn:2.5,camTilt:1,btnScale:1,btnAlpha:.75,layout:{},sound:true,camDist:1,camHeight:.2,fov:58,sens:1,invert:false,hudMap:true,hudQuest:true,hudKeys:true,hudArrow:true,quality:1.5,fx:'cinema',autoFlap:false,joyFree:true,cv:3};
const MOBILE=matchMedia('(pointer: coarse)').matches;CFG_DEF.quality=Math.min(devicePixelRatio||1,2);if(MOBILE){CFG_DEF.fx='leve';CFG_DEF.quality=1;CFG_DEF.camDist=.36;CFG_DEF.camHeight=.08;CFG_DEF.fov=47;CFG_DEF.autoFlap=true;}
const CFG=Object.assign({},CFG_DEF);try{Object.assign(CFG,JSON.parse(localStorage.getItem('araras-game3')||'{}'));}catch(e){}
if((CFG.cv|0)<2){if(MOBILE){CFG.camDist=CFG_DEF.camDist;CFG.camHeight=CFG_DEF.camHeight;CFG.fov=CFG_DEF.fov;CFG.autoFlap=true;}CFG.joyFree=true;CFG.cv=2;}   // 0.9.7: câmera mais perto no celular
if((CFG.cv|0)<3){CFG.theme='auto';CFG.rainAuto=true;CFG.cv=3;}   // 0.9.14: o dia passa sozinho, começando no amanhecer
CFG.camDist=Math.min(1.8,Math.max(.3,+CFG.camDist||1));CFG.quality=Math.min(MOBILE?1.25:2,+CFG.quality||1);
const saveCfg=()=>{try{localStorage.setItem('araras-game3',JSON.stringify(CFG));}catch(e){}applyCfg();};
function applyCfg(){window.QUALITY=CFG.quality;const fixedT=!!THEMES[CFG.theme];if(typeof world!=='undefined'&&world.setTheme&&fixedT)world.setTheme(CFG.theme);if(typeof post!=='undefined'){if(fixedT){post.setTheme(CFG.theme);birdLight(CFG.theme);}if(window.CLIMA){if(fixedT)CLIMA.fixed();else CLIMA.setU(CLIMA.S.u);}post.state.mode=CFG.fx||'cinema';}applyLayout();setMusic&&setMusic(CFG.music);if(window.MUSICVOL)MUSICVOL.gain.value=CFG.volume*.5;document.body.classList.toggle('noMap',!CFG.hudMap);document.body.classList.toggle('noQuest',!CFG.hudQuest);document.body.classList.toggle('noKeys',!CFG.hudKeys);}
window.CFG=CFG;
// ---------- estado ----------
const G={phase:'tunnel',t:0,rail:0,railV:8,entryT:0,lat:new THREE.Vector2(),
  pos:new THREE.Vector3().copy(WORLD.tunnelStart).add(new THREE.Vector3(0,0,-8)),yaw:0,pitch:0,roll:0,speed:22,
  flap:0,rollSpin:0,rollDir:0,boostT:0,boostCD:0,mode:'story',
  powers:{roll:true,boost:false,turbo:false,magnet:false,wind:false},mem:0,lvl:0,score:0,pow:{magnet:0,x2:0,turbo:0},inWind:false,memT:0,items:{pena:0,uva:0,vinil:0,canastra:0},rings:0,landing:null,orbit:{yaw:0,pitch:0,tYaw:0,tPitch:0,rel:0,vy:0,vp:0,drag:false}};
window.G=G;
const EMBED=/[?&]embed=1/.test(location.search);
if(EMBED){document.body.classList.add('embed');window.PAUSED=true;addEventListener('message',e=>{if(e.origin===location.origin&&e.data&&e.data.araras==='start'){window.PAUSED=false;}});
  setTimeout(()=>{try{if(window.parent===window)window.PAUSED=false;}catch(_){}},0);}window.DOOR=doorWorld;window.tryLand=tryLand;window.SNAP=()=>{camVel&&camVel.set(0,0,0);forward(G.yaw,0);camPos.copy(G.pos).addScaledVector(fwd,-10).add(new THREE.Vector3(0,3,0));camLook.copy(G.pos);};

// ---------- entrada: teclado, mouse, touch ----------
const key={};
addEventListener('keydown',e=>{key[e.code]=true;
  if(e.code==='KeyM')toggleMap();if(e.code==='KeyP'&&G.mode==='game'&&G.phase==='free')endRun('manual');if(e.code==='KeyP'&&window.RACE&&window.RACE.active)quitRace();if(e.code==='Escape'){$('settings').hidden=true;$('bigmap').hidden=true;}if(e.code==='KeyQ')doRoll(-1);if(e.code==='KeyE')doRoll(1);if(e.code==='KeyF')doBoost();if(e.code==='KeyL')tryLand();
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();});
addEventListener('keyup',e=>{key[e.code]=false;});
addEventListener('wheel',e=>{if(e.target.closest&&e.target.closest('#settings'))return;if(G.phase==='tunnel'){G.railV=Math.min(26,Math.max(2,G.railV+e.deltaY*.02));}else{CFG.camDist=Math.min(1.8,Math.max(.3,CFG.camDist*(1+e.deltaY*.001)));saveCfg();window.syncCfg&&window.syncCfg();}},{passive:true});
const joy={x:0,y:0,id:null,ox:0,oy:0};const btn={flap:false,dive:false};
{const pad=$('joy'),knob=$('knob');
 pad.addEventListener('pointerdown',e=>{joy.id=e.pointerId;const r=pad.getBoundingClientRect();joy.ox=r.left+r.width/2;joy.oy=r.top+r.height/2;pad.setPointerCapture(e.pointerId);move(e);});
 const move=e=>{if(e.pointerId!==joy.id)return;let dx=(e.clientX-joy.ox)/50,dy=(e.clientY-joy.oy)/50;const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l;}knob.style.transform=`translate(${dx*36}px,${dy*36}px)`;
   const L=Math.hypot(dx,dy),dz=.12,k=L<dz?0:Math.pow((L-dz)/(1-dz),1.25)/(L||1);joy.x=dx*k;joy.y=dy*k;};joy.move=move;
 pad.addEventListener('pointermove',move);
 const end=e=>{if(e.pointerId!==joy.id)return;joy.id=null;joy.x=joy.y=0;knob.style.transform='';if(pad.classList.contains('float')){pad.classList.remove('float');applyLayout();}};joy.end=end;
 joy.startFree=e=>{joy.id=e.pointerId;joy.ox=e.clientX;joy.oy=e.clientY;pad.classList.add('float');pad.style.left=(e.clientX-60)+'px';pad.style.top=(e.clientY-60)+'px';pad.style.right=pad.style.bottom='auto';pad.style.transform='none';move(e);};pad.addEventListener('pointerup',end);pad.addEventListener('pointercancel',end);
 for(const [id,k] of [['bFlap','flap'],['bDive','dive']]){const b=$(id);b.addEventListener('pointerdown',()=>btn[k]=true);for(const ev of ['pointerup','pointerleave','pointercancel'])b.addEventListener(ev,()=>btn[k]=false);}
 // botões só com símbolo: nas 3 primeiras vezes que cada um é tocado, o nome aparece rapidinho em cima dele
 {let seen={};try{seen=JSON.parse(localStorage.getItem('aw-tips')||'{}');}catch(e){}
  for(const id of ['bFlap','bDive','bRoll','bBoost']){const b=$(id);b.addEventListener('pointerdown',()=>{if((seen[id]|0)>=3)return;seen[id]=(seen[id]|0)+1;try{localStorage.setItem('aw-tips',JSON.stringify(seen));}catch(e){}
   const r=b.getBoundingClientRect(),t=document.createElement('div');t.className='tbTip';t.textContent=b.getAttribute('aria-label');t.style.left=(r.left+r.width/2)+'px';t.style.top=(r.top-8)+'px';document.body.appendChild(t);setTimeout(()=>t.remove(),1400);});}}
 // voo limpo: esconder/mostrar a interface (botão do olho ou tecla H); a escolha fica guardada no aparelho
 {const set=on=>{document.body.classList.toggle('hudOff',on);$('hudBtn').setAttribute('aria-pressed',on);try{localStorage.setItem('aw-hud',on?'0':'1');}catch(e){}};
  let off=false;try{off=localStorage.getItem('aw-hud')==='0';}catch(e){}set(off);
  $('hudBtn').addEventListener('click',()=>set(!document.body.classList.contains('hudOff')));
  addEventListener('keydown',e=>{if(e.code==='KeyH'&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName||''))set(!document.body.classList.contains('hudOff'));});}
 $('bRoll').addEventListener('pointerdown',()=>doRoll(1));$('bBoost').addEventListener('pointerdown',()=>doBoost());$('bLand').onclick=()=>tryLand();}
// câmera: arrastar (mouse ou dedo fora dos controles) gira com inércia; solta e ela volta suave para trás da arara
{const ptrs=new Map();let pinch=0;
 canvas.addEventListener('pointerdown',e=>{if(CFG.joyFree!==false&&e.pointerType==='touch'&&joy.id===null&&G.phase==='free'&&document.body.classList.contains('playing')&&!document.body.classList.contains('editing')&&e.clientX<innerWidth*.45){canvas.setPointerCapture(e.pointerId);joy.startFree(e);return;}
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);G.orbit.rel=0;G.orbit.drag=true;});
 canvas.addEventListener('pointermove',e=>{if(e.pointerId===joy.id){joy.move(e);return;}const p=ptrs.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
   if(ptrs.size===2){const [a,b]=[...ptrs.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)CFG.camDist=Math.min(1.8,Math.max(.3,CFG.camDist*pinch/d));pinch=d;return;}
   if(G.phase==='tunnel'&&e.pointerType!=='mouse'){G.railV=Math.min(26,Math.max(2,G.railV-dy*.04));return;}
   const k=(e.pointerType==='mouse'?3.2:4.2)*CFG.camSens;G.orbit.vy=-dx/innerWidth*k*60;G.orbit.vp=dy/innerHeight*k*36;
   G.orbit.tYaw+=-dx/innerWidth*k;G.orbit.tPitch=Math.max(-.9,Math.min(1.1,G.orbit.tPitch+dy/innerHeight*k*.6));});
 const up=e=>{if(e.pointerId===joy.id){joy.end(e);return;}ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=0;if(!ptrs.size){G.orbit.drag=false;G.orbit.rel=performance.now();saveCfg();}};
 canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);}
function input(){
  const ax=(key.KeyD||key.ArrowRight?1:0)-(key.KeyA||key.ArrowLeft?1:0)+joy.x;
  const ay=((key.KeyW||key.ArrowUp?1:0)-(key.KeyS||key.ArrowDown?1:0)-joy.y)*(CFG.invert?-1:1);
  const dive=!!(key.ShiftLeft||key.ShiftRight||btn.dive),auto=CFG.autoFlap&&G.phase==='free'&&!dive&&G.speed<52+G.lvl*5;
  return {turn:Math.max(-1,Math.min(1,ax*CFG.sens)),climb:Math.max(-1,Math.min(1,ay)),flap:!!(key.Space||btn.flap||auto),dive};
}
function doRoll(dir){if(G.phase!=='free'||G.rollSpin>0)return;G.speed+=8;G.rollSpin=1;G.rollDir=dir;PLAY&&PLAY.onRoll();if(G.boostT>0){const b=Math.round(120*dif().score*(G.pow.x2>0?2:1));G.score+=b;G.speed+=18;floatScore('COMBO ARRANCADA + PIRUETA +'+b,'#ffd257');chime([660,880,1175],.5,.06,'triangle');}}
function doBoost(){if(G.phase!=='free'||G.boostCD>0)return;if(!G.powers.boost){toast('Arrancada bloqueada · passe por 5 arcos de videira');return;}G.boostT=1.4;G.boostCD=4;}

// ---------- itens e missões ----------
const haloT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');const gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,236,170,1)');gr.addColorStop(.25,'rgba(255,200,90,.6)');gr.addColorStop(1,'rgba(255,180,60,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);})();
const ITEMS=[];const itemGroup=new THREE.Group();scene.add(itemGroup);
const gold=new THREE.MeshStandardMaterial({color:0xffc63a,emissive:0x8a5a00,emissiveIntensity:.8,metalness:.6,roughness:.3});
const featherGeo=(()=>{const s=new THREE.Shape();s.moveTo(0,-1.4);s.quadraticCurveTo(.55,-.2,0,1.4);s.quadraticCurveTo(-.55,-.2,0,-1.4);return new THREE.ExtrudeGeometry(s,{depth:.08,bevelEnabled:false});})();
const MESH={
  pena:()=>{const g=new THREE.Group();const f=new THREE.Mesh(featherGeo,gold);f.scale.setScalar(1.5);g.add(f);const h=new THREE.Sprite(new THREE.SpriteMaterial({map:haloT,color:0xffd34d,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:.75}));h.scale.setScalar(7);g.add(h);return g;},
  uva:()=>{const g=new THREE.Group();const m=new THREE.MeshStandardMaterial({color:0x6a1a4a,emissive:0x2a0418,roughness:.25});for(let i=0;i<14;i++){const r=Math.floor(i/4);const s=new THREE.Mesh(new THREE.SphereGeometry(.38,10,8),m);s.position.set(Math.cos(i*2.4)*.5*(1-r*.2),-r*.5,Math.sin(i*2.4)*.5*(1-r*.2));g.add(s);}return g;},
  vinil:()=>{const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.4,.08,40),new THREE.MeshStandardMaterial({color:0x111111,roughness:.25,metalness:.4})));const l=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,.1,24),new THREE.MeshStandardMaterial({color:0xe8b323,emissive:0x664400}));g.add(l);g.rotation.x=Math.PI/2;return g;},
  canastra:()=>{const g=new THREE.Group();const m=new THREE.Mesh(new THREE.CylinderGeometry(2,2,1.3,40),new THREE.MeshStandardMaterial({color:0xf2d27a,emissive:0x5a3a00,emissiveIntensity:.6,roughness:.6}));g.add(m);const h=new THREE.Mesh(new THREE.TorusGeometry(2.6,.12,8,48),gold);h.rotation.x=Math.PI/2;g.add(h);return g;},
  arco:()=>{const g=new THREE.Group();const t=new THREE.Mesh(new THREE.TorusGeometry(9,.7,10,48),new THREE.MeshStandardMaterial({color:0x6a4a2e,roughness:.9}));g.add(t);
    const lm=new THREE.MeshStandardMaterial({color:0x5f8f2a,roughness:.8,side:THREE.DoubleSide});for(let i=0;i<40;i++){const a=i/40*6.28;const l=new THREE.Mesh(new THREE.CircleGeometry(.9,5),lm);l.position.set(Math.cos(a)*9,Math.sin(a)*9,(Math.random()-.5));l.rotation.set(Math.random()*3,Math.random()*3,0);g.add(l);}return g;}};
function addItem(kind,p,r=3){const o=MESH[kind]();o.position.copy(p);itemGroup.add(o);ITEMS.push({kind,o,p:o.position,r,got:false});}
// ---------- penas em trilhas pelo mapa ----------
const TPo={p:new THREE.Vector3(),t:new THREE.Vector3()},TPr=new THREE.Vector3();
const exit=WORLD.tunnelPath(WORLD.tunnelLen).p.clone();
const gy=(x,z,o)=>Math.max(height(x,z),0)+o;
for(let i=0;i<16;i++)addItem('pena',exit.clone().add(new THREE.Vector3(Math.sin(i*.55)*40,Math.sin(i*.8)*10-4,60+i*55)),4);
for(let i=0;i<22;i++){const a=i*.42;addItem('pena',new THREE.Vector3(Math.cos(a)*90+120,300+i*3,-1700+Math.sin(a)*90),4);}         // espiral sobre as nuvens
for(const [z0,side] of [[-700,1],[200,-1],[1000,1]])for(let i=0;i<18;i++){const z=z0+i*32,x=WORLD.riverX(z)+side*(20+Math.sin(i*.5)*30);addItem('pena',new THREE.Vector3(x,gy(x,z,14+Math.sin(i*.7)*6),z),4);} // rasantes no rio
for(let i=0;i<20;i++){const a=i/20*6.28;const x=-700+Math.cos(a)*120,z=300+Math.sin(a)*120;addItem('pena',new THREE.Vector3(x,gy(x,z,60),z),4);} // anel no morro
// trilhas dentro da mata: penas no meio do corredor (abaixo das copas) e portais de impulso
for(const C of WORLD.corridors)for(let z=C.z0+18;z<=C.z1-10;z+=20){const x=C.x(z)+Math.sin(z*.035)*4;addItem('pena',new THREE.Vector3(x,gy(x,z,8.5+Math.sin(z*.02)*2),z),4);const it=ITEMS[ITEMS.length-1];it.respawn=90;it.home=it.p.clone();}
// todos os portais num único desenho (uma chamada de GPU): anel externo, anel interno tracejado que gira e seta
const GATES=[];
{const base=[new THREE.TorusGeometry(7,.35,8,48),new THREE.TorusGeometry(5.4,.14,6,64),(()=>{const sh=new THREE.Shape();sh.moveTo(-1.6,-1);sh.lineTo(0,.6);sh.lineTo(1.6,-1);sh.lineTo(1.6,-.3);sh.lineTo(0,1.3);sh.lineTo(-1.6,-.3);return new THREE.ShapeGeometry(sh);})()];
 const parts=[],o=new THREE.Object3D();
 for(const C of WORLD.corridors)if(!C.ice)for(let z=C.z0+110;z<C.z1-40;z+=165){const x=C.x(z),p=new THREE.Vector3(x,gy(x,z,9),z),dir=new THREE.Vector3((C.x(z+1)-C.x(z-1))/2,0,1).normalize();
   o.position.copy(p);o.lookAt(p.clone().add(dir));o.updateMatrix();const gi=GATES.length;
   base.forEach((g0,k)=>{const g=g0.clone().toNonIndexed();g.deleteAttribute('normal');const n=g.attributes.position.count;g.setAttribute('aK',new THREE.Float32BufferAttribute(new Float32Array(n*2).map((_,i)=>i%2?gi:k),2));g.applyMatrix4(o.matrix);parts.push(g);});
   GATES.push({p,n:dir,prev:null,cd:0,hit:0});}
 if(GATES.length){const geo=mergeGeometries(parts);
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false,uniforms:{uTime:{value:0},uHit:{value:new Array(32).fill(0)}},
    vertexShader:'attribute vec2 aK;uniform float uHit[32];varying vec2 vUv;varying float vK,vH;void main(){vUv=uv;vK=aK.x;vH=uHit[int(aK.y)];gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float uTime;varying vec2 vUv;varying float vK,vH;void main(){float a=.75;if(vK>.5&&vK<1.5)a=step(.45,fract(vUv.x*10.-uTime*.8))*.9;if(vK>1.5)a=.55+.35*sin(uTime*5.);gl_FragColor=vec4(mix(vec3(.5,.91,1.),vec3(1.,.95,.6),vH)*a*(1.+vH*1.5),1.);}'});
  const m=new THREE.Mesh(geo,mat);m.frustumCulled=false;m.renderOrder=8;scene.add(m);GATES.mat=mat;}}
// Reino do Gelo e outdoors
const ICE=createIce({scene,WORLD,height,shared:world.shared,MOB:MOBILE});for(const A of ICE.arches)GATES.push({p:A.p,n:A.n,r:A.r,prev:null,cd:0,hit:0,ice:true});
const VOLC=createVolcano({scene,WORLD,height,shared:world.shared,G,MOB:MOBILE,audio:()=>AC,CFG,onEvent:(k,d)=>{
  if(k==='erupt'&&d<3200)toast('O vulcão entrou em erupção!');
  if(k==='updraft')toast('Corrente quente do vulcão · deixa ela te levar pro alto');
  if(k==='brave'&&G.mode==='game'){const pts=Math.round(300*dif().score);G.score+=pts;floatScore('CORAGEM NO VULCÃO +'+pts,'#ff8a3a');pop('score');chime([392,523,659,784],.8,.06,'triangle');}}});window.VOLC=VOLC;
const ADS=createSponsors({scene,WORLD,height,shared:world.shared,MOB:MOBILE});
const RACE=createRace({scene,WORLD,height,G,cam,chime,toast,$,MOB:MOBILE,onFinish:raceDone});window.RACE=RACE;
function startRace(){panel(null);$('menu').hidden=true;audio();curMusic=null;setMusic(CFG.music);CLIMA.reset();G.mode='race';G.phase='free';G.ended=false;G.landing=null;$('choice').hidden=true;document.body.classList.add('playing','racing');RACE.start();window.SNAP&&window.SNAP();}
function quitRace(){RACE.abort();document.body.classList.remove('racing');G.mode='race-end';$('menu').hidden=false;raceInfo();panel('racePanel');}
function raceInfo(r){const B=RACE.best,P=RACE.PAR;$('raceLen').textContent=(RACE.len/1000).toFixed(1).replace('.',',')+' km · '+RACE.course.pts.length+' controles';
  $('raceBest').textContent=B?fmtTime(B.time):'ainda sem tempo';$('raceMedals').innerHTML=[['ouro','Ouro'],['prata','Prata'],['bronze','Bronze']].map(([k,n])=>`<span class="rm ${k}">${n} <b>${fmtTime(P[k])}</b></span>`).join('');
  const o=$('raceResult');if(!r){o.hidden=true;return;}o.hidden=false;
  o.innerHTML=`<p class="big">${fmtTime(r.time)}</p><p>${r.medal?'<b class="rm '+r.medal+'">Medalha de '+{ouro:'Ouro',prata:'Prata',bronze:'Bronze'}[r.medal]+'</b>':'Sem medalha desta vez'}</p>`+
    `<p class="msg">${r.record?(r.prev?'Novo recorde! '+(r.prev-r.time).toFixed(2).replace('.',',')+' s mais rápido. Seu fantasma foi atualizado.':'Primeiro tempo salvo. Na próxima, voe contra o seu fantasma.'):'Seu recorde continua '+fmtTime(r.prev)+'.'}</p>`;}
function raceDone(r){document.body.classList.remove('racing');G.mode='race-end';$('menu').hidden=false;raceInfo(r);panel('racePanel');}
const AMB=createAmbience({audio:()=>AC,G,CFG,world,getClima:()=>window.CLIMA,getIce:()=>ICE,height});
let corrIn=null;
function updateGates(dt){if(GATES.mat){GATES.mat.uniforms.uTime.value=G.t;GATES.forEach((Q,i)=>{Q.hit=Math.max(0,Q.hit-dt*1.6);if(i<32)GATES.mat.uniforms.uHit.value[i]=Q.hit;});}
  for(const Q of GATES){Q.cd=Math.max(0,Q.cd-dt);const v=G.pos.clone().sub(Q.p),along=v.dot(Q.n),radial=v.addScaledVector(Q.n,-along).length();
    if(Q.prev!==null&&Math.sign(Q.prev)!==Math.sign(along)&&Math.abs(Q.prev-along)<30&&radial<(Q.r||8.5)&&Q.cd<=0){Q.cd=5;G.boostT=Math.max(G.boostT,1.1);G.speed=Math.max(G.speed,70);
      const pts=Math.round(20*dif().score*(G.pow.x2>0?2:1));G.score+=pts;floatScore((Q.ice?'ARCO DE GELO! +':'IMPULSO! +')+pts,Q.ice?'#cfefff':'#7fe8ff');(Q.ice?chime([1318,1760,2093,2637,3136],.6,.045,'sine'):chime([523,784,1046,1568],.4,.05,'triangle'));pop('score');Q.hit=1;}
    Q.prev=along;}
  // entrou numa trilha (rente às copas): mostra o nome uma vez por entrada
  const C=WORLD.corridors.find(C=>G.pos.z>C.z0&&G.pos.z<C.z1&&Math.abs(G.pos.x-C.x(G.pos.z))<14&&G.pos.y-Math.max(height(G.pos.x,G.pos.z),0)<30);
  if(C&&C!==corrIn)toast(C.name+' · siga as penas');corrIn=C||null;}
// subida da cachoeira: penas em escada pela queda, cada uma uma nota; corrente de ar ajuda a subir
const NOTES=[523,587,659,784,880,1046,1175,1318,1568,1760,2093,2349,2637,3136];let climbN=0,climbBest=0;
{const top=WORLD.fallTop,M=WORLD.mesa;let i=0;for(let y=12;y<=top+16;y+=10,i++){const it=(addItem('pena',new THREE.Vector3(WORLD.fallFront(y)-10-Math.sin(i*.9)*2,y,M.z+Math.sin(i*.55)*10),4),ITEMS[ITEMS.length-1]);it.note=i;it.climb=true;it.respawn=40;it.home=it.p.clone();}
 WORLD.climbN=i;}
// arcos de videira no céu, descendo pelas nuvens
// provas: 5 anéis de videira (mesmo estilo do túnel), do maior ao menor, em percurso com curva
const COURSES=[];const ringGroup=new THREE.Group();scene.add(ringGroup);
function addCourse(start,yaw,dy=0,curve=0,dynamic=false){const sizes=[10,8.6,7.4,6.4,5.6].map(r=>r*(CFG.difficulty==='facil'?1.35:CFG.difficulty==='dificil'?.85:1));
  const C={rings:[],done:0,t0:0,dynamic,complete:false};let p=start.clone(),y=yaw;
  for(let i=0;i<5;i++){const R=sizes[i];const g=world.makeRing(R);const dir=new THREE.Vector3(Math.sin(y),0,Math.cos(y));
    const c=p.clone();const gh=Math.max(height(c.x,c.z),WORLD.water)+R+3;if(c.y<gh)c.y=gh;
    g.position.copy(c);g.lookAt(c.clone().add(dir));ringGroup.add(g);
    C.rings.push({g,c,n:dir.clone(),R,prev:null,passed:false});y+=curve;p.addScaledVector(new THREE.Vector3(Math.sin(y),0,Math.cos(y)),75);p.y+=dy;}
  COURSES.push(C);return C;}
const riverYaw=z=>Math.atan2(Math.cos(z*.0011)*.0011*520+Math.cos(z*.0031+1.3)*.0031*130,1);
// uvas e vinis pelo vale, Canastra escondido numa curva do rio
for(let i=0;i<24;i++){const z=-900+i*110,x=WORLD.riverX(z)+Math.sin(i)*60;addItem(i%3?'uva':'vinil',new THREE.Vector3(x,gy(x,z,38+Math.sin(i*.7)*12),z),4);}
{const z=600,x=WORLD.riverX(z)-260;addItem('canastra',new THREE.Vector3(x,gy(x,z,20),z),6);}
function initCourses(){
  addCourse(exit.clone().add(new THREE.Vector3(0,-4,240)),0,-2,.05);
  addCourse(new THREE.Vector3(120,325,-1250),.5,-14,.08);
  {const z=-420;addCourse(new THREE.Vector3(WORLD.riverX(z),gy(WORLD.riverX(z),z,22),z),riverYaw(z),0,.06);}
  addCourse(new THREE.Vector3(560,16,-300),Math.PI/2,6,0);
  {const L=WORLD.lakes[1];addCourse(new THREE.Vector3(L.x-200,16,L.z+60),1.1,0,-.12);}
  addCourse(new THREE.Vector3(-760,gy(-760,560,55),560),.9,-4,.1);
  addCourse(WORLD.bar.clone().add(new THREE.Vector3(10,90,-820)),0,-12,0);
  {const L=WORLD.lakes[2];addCourse(new THREE.Vector3(L.x-80,15,L.z-260),.2,0,.12);}}
function updateCourses(dt){for(const C of COURSES){if(C.complete)continue;for(let i=0;i<C.rings.length;i++){const R=C.rings[i];if(R.passed)continue;
    const v=G.pos.clone().sub(R.c);const along=v.dot(R.n);const radial=v.clone().addScaledVector(R.n,-along).length();
    if(R.prev!==null&&Math.sign(R.prev)!==Math.sign(along)&&Math.abs(R.prev-along)<40&&radial<R.R*.95){R.passed=true;C.done++;G.rings++;if(C.done===1)C.t0=G.t;
      const spin=G.rollSpin>0,sc=dif().score*(G.pow.x2>0?2:1)*(spin?2:1)*(PLAY?PLAY.onRing():1),pts=Math.round(50*C.done*sc);G.score+=pts;floatScore((spin?'PIRUETA NO ANEL ':'ANEL ')+C.done+'/5 · +'+pts,spin?'#7fe0ff':'#9be05a');chime([392*Math.pow(1.12,C.done),523*Math.pow(1.12,C.done)],.45,.06,'triangle');pop('score');
      R.g.scale.setScalar(1.15);setTimeout(()=>R.g.scale.setScalar(1),180);R.g.traverse(o=>{if(o.isMesh&&o.material&&o.material.emissive){}});
      if(C.done===5){C.complete=true;PLAY&&PLAY.onCourse();const b=Math.round(400*sc*(G.t-C.t0<20?1.5:1));G.score+=b;unlockBanner('prova');floatScore('PROVA COMPLETA +'+b,'#ffd257');chime([523,659,784,1046,1318],.9,.06,'triangle');
        setTimeout(()=>{for(const r of C.rings)r.g.visible=false;},2500);}}
    R.prev=along;}}}
let courseT=30;function spawnCourse(){forward(G.yaw,0);const s=G.pos.clone().addScaledVector(fwd,320);s.y=Math.max(Math.max(height(s.x,s.z),0)+20,Math.min(500,G.pos.y+(Math.random()-.5)*40));
  addCourse(s,G.yaw+(Math.random()-.5)*.6,(Math.random()-.5)*10,(Math.random()-.5)*.2,true);
  for(let i=COURSES.length-1;i>=0;i--){const C=COURSES[i];if(C.dynamic&&(C.complete||C.rings[0].c.distanceTo(G.pos)>1600)){C.rings.forEach(r=>ringGroup.remove(r.g));COURSES.splice(i,1);}}}
// ---------- lembranças: a história da volta para casa ----------
const MEMS=[
 [exit.clone().add(new THREE.Vector3(0,6,950)),'Sozinha no céu, ela procura o caminho de casa.'],
 [new THREE.Vector3(120,345,-1700),'Cada pena dourada é uma lembrança que ficou pelo caminho.'],
 [new THREE.Vector3(WORLD.riverX(-600),gy(WORLD.riverX(-600),-600,30),-600),'Lá embaixo, a floresta ainda conhece o seu canto.'],
 [new THREE.Vector3(-700,gy(-700,300,90),300),'O som da casa: música, risadas, copos que se encontram.'],
 [new THREE.Vector3(WORLD.riverX(600)-200,gy(WORLD.riverX(600)-200,600,40),600),'O cheiro da cozinha mineira atravessa a mata.'],
 [new THREE.Vector3(WORLD.riverX(1150)+60,gy(WORLD.riverX(1150)+60,1150,22),1150),'Saudade também é um jeito de voltar.'],
 [WORLD.bar.clone().add(new THREE.Vector3(-40,70,-380)),'Ela não está mais sozinha. Está quase em casa.']];
const memMat=new THREE.MeshBasicMaterial({color:0xffe6a0});

MESH.memoria=()=>{const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.1,2),memMat));const f=new THREE.Mesh(featherGeo,gold);f.scale.setScalar(.7);g.add(f);
  const h=new THREE.Sprite(new THREE.SpriteMaterial({map:haloT,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));h.scale.setScalar(16);g.add(h);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.4,1.6,260,12,1,true),new THREE.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:.14,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));beam.position.y=130;g.add(beam);return g;};
MESH.esp=()=>{const g=new THREE.Group();const m=new THREE.Mesh(new THREE.OctahedronGeometry(1.6,0),new THREE.MeshBasicMaterial({color:0x7fe0ff}));g.add(m);
  const h=new THREE.Sprite(new THREE.SpriteMaterial({map:haloT,color:0x7fe0ff,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));h.scale.setScalar(12);g.add(h);return g;};
MEMS.forEach(([p,txt],i)=>{addItem('memoria',p,7);ITEMS[ITEMS.length-1].txt=txt;ITEMS[ITEMS.length-1].idx=i;});
const DIFF={facil:{r:2.5,mag:42,low:0,lead:1.3,score:.8},normal:{r:0,mag:26,low:.4,lead:1,score:1},dificil:{r:-1.2,mag:14,low:.85,lead:.8,score:1.5}};
const dif=()=>DIFF[CFG.difficulty]||DIFF.normal;
// gerador infinito de desafios: trilhas, anéis, rasantes e zigue-zagues à frente da arara
let spawnT=0;const PATTERNS=['linha','anel','zigue','rasante','espiral'];
function spawnPattern(){const d=dif();forward(G.yaw,0);const ahead=G.pos.clone().addScaledVector(fwd,260+Math.random()*220);
  ahead.x+=(Math.random()-.5)*260;ahead.z+=(Math.random()-.5)*120;const gh=Math.max(height(ahead.x,ahead.z),0);
  const kind=PATTERNS[Math.floor(Math.random()*PATTERNS.length)];const low=Math.random()<d.low;
  let base=low?gh+10+Math.random()*12:Math.max(gh+50,ahead.y=G.pos.y+(Math.random()-.4)*60);ahead.y=Math.min(560,base);
  const right=new THREE.Vector3(Math.cos(G.yaw),0,-Math.sin(G.yaw));const grp={t:0,n:0,got:0,id:Math.random()};const n=kind==='anel'?10:kind==='espiral'?14:9;
  for(let i=0;i<n;i++){let p;const f=i/(n-1);
    if(kind==='linha')p=ahead.clone().addScaledVector(fwd,i*26);
    else if(kind==='anel'){const a=f*6.28;p=ahead.clone().addScaledVector(right,Math.cos(a)*14).add(new THREE.Vector3(0,Math.sin(a)*14,0));}
    else if(kind==='zigue')p=ahead.clone().addScaledVector(fwd,i*28).addScaledVector(right,(i%2?1:-1)*22*d.lead);
    else if(kind==='rasante'){p=ahead.clone().addScaledVector(fwd,i*30);p.y=Math.max(height(p.x,p.z),0)+7+Math.sin(f*3.14)*6;}
    else{const a=f*12.56;p=ahead.clone().addScaledVector(fwd,i*16).addScaledVector(right,Math.cos(a)*16).add(new THREE.Vector3(0,Math.sin(a)*16,0));}
    p.y=Math.max(p.y,Math.max(height(p.x,p.z),0)+5);addItem(Math.random()<.08?'uva':'pena',p,4+d.r);const it=ITEMS[ITEMS.length-1];it.grp=grp;it.spawned=true;grp.n++;}
  if(Math.random()<.12){const p=ahead.clone().addScaledVector(fwd,300).add(new THREE.Vector3(0,20,0));addItem('vinil',p,4+d.r);ITEMS[ITEMS.length-1].spawned=true;}
  if(Math.random()<.22){const p=ahead.clone().addScaledVector(fwd,n*22+20);addItem('esp',p,5+d.r);const it=ITEMS[ITEMS.length-1];it.spawned=true;it.esp=['magnet','x2','turbo'][Math.floor(Math.random()*3)];}}
function cleanFar(){for(let i=ITEMS.length-1;i>=0;i--){const it=ITEMS[i];if(it.spawned&&(it.got||it.p.distanceTo(G.pos)>1700)){itemGroup.remove(it.o);ITEMS.splice(i,1);}}}
// ---------- desbloqueios (sem ordem obrigatória: voe, colete e brinque à vontade) ----------
const UNLOCKS=[
 {k:'magnet',when:()=>G.items.pena>=10,msg:'Poder liberado · Ímã de penas: elas vêm até você'},
 {k:'boost',when:()=>G.rings>=5,msg:'Poder liberado · Arrancada (F)'},
 {k:'turbo',when:()=>G.items.canastra>=1,msg:'Poder liberado · Mergulho turbo (Shift)'},
 {k:'wind',when:()=>G.mem>=5,msg:'A corrente de vento dourada apareceu · ela leva você para casa'}];
function missionText(){if(G.phase==='landed')return 'Em casa';if(G.mem<MEMS.length){const n=ATLAS.near(missionTarget());return n?`Próxima lembrança ${n}`:`Encontre as lembranças · siga a luz dourada`;}return 'Leve todas as lembranças para casa';}
function missionTarget(){if(window.RACE&&window.RACE.active)return window.RACE.target();if(G.mem>=MEMS.length||G.phase==='landing')return doorWorld;let best=null,bd=1e9;
  for(const it of ITEMS){if(it.got||it.kind!=='memoria')continue;const d=it.p.distanceToSquared(G.pos);if(d<bd){bd=d;best=it;}}return best?best.p:doorWorld;}
// ---------- corrente de vento dourada até o Araras ----------
const windCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(-300,200,-900),new THREE.Vector3(WORLD.riverX(-300),120,-300),new THREE.Vector3(WORLD.riverX(400)+80,90,400),new THREE.Vector3(WORLD.riverX(1100),70,1100),WORLD.bar.clone().add(new THREE.Vector3(0,45,-330))]);
const WS=windCurve.getSpacedPoints(400);const windG=new THREE.BufferGeometry();const NWP=1600,wp=new Float32Array(NWP*3),wseed=new Float32Array(NWP*2);
for(let i=0;i<NWP;i++){wseed[i*2]=Math.random();wseed[i*2+1]=Math.random();}
windG.setAttribute('position',new THREE.BufferAttribute(wp,3));
const windPts=new THREE.Points(windG,new THREE.PointsMaterial({color:0xffd27a,size:2.2,map:haloT,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.9}));
windPts.frustumCulled=false;windPts.visible=false;scene.add(windPts);
function updateWind(t){if(!windPts.visible)return;for(let i=0;i<NWP;i++){const u=(wseed[i*2]+t*.02)%1,pt=windCurve.getPointAt(u);const a=wseed[i*2+1]*6.28,rr=4+8*((i*7)%10)/10;
  wp[i*3]=pt.x+Math.cos(a+u*40)*rr;wp[i*3+1]=pt.y+Math.sin(a+u*40)*rr*.6;wp[i*3+2]=pt.z+Math.sin(a)*rr;}windG.attributes.position.needsUpdate=true;}
function windAt(p){let bi=0,bd=1e9;for(let i=0;i<WS.length;i+=2){const d=WS[i].distanceToSquared(p);if(d<bd){bd=d;bi=i;}}return {d:Math.sqrt(bd),i:bi};}
// ---------- companheiros: cada lembrança traz um pássaro para voar junto ----------
const friends=[];window.FRIENDS=friends;
// companheiras: cópias menores da própria arara MASTER (mesmo modelo, mesmas animações, mesma luz do laboratório)
function makeFriend(i){if(!model||CFG.friends===false)return;if(MOBILE&&friends.length>=2)return;
  const g=new THREE.Group(),inner=new THREE.Group();const c=cloneSkinned(model);inner.add(c);g.add(inner);
  inner.scale.setScalar(comp.scale.x*(.62+Math.random()*.08));inner.rotation.x=THREE.MathUtils.degToRad(6);
  c.traverse(o=>{if(o.isMesh)o.frustumCulled=false;});
  const mx=new THREE.AnimationMixer(c);const clip=(window.__anims||[]).find(a=>/AERO/.test(a.name));if(clip){const ac=mx.clipAction(clip);ac.play();ac.time=Math.random()*clip.duration;ac.setEffectiveTimeScale(.9+Math.random()*.25);}
  g.userData={mx};g.position.copy(G.pos).add(new THREE.Vector3((Math.random()-.5)*20,8,-20));birdRoot.add(g);friends.push(g);}
const fTmp=new THREE.Vector3(),fQ=new THREE.Quaternion();
function updateFriends(dt){friends.forEach((f,i)=>{const side=i%2?1:-1,row=Math.floor(i/2)+1;
  let tgt;if(G.phase==='landed'){const a=i/friends.length*3.14-1.57;tgt=doorWorld.clone().add(new THREE.Vector3(Math.cos(a)*7,4.5+Math.sin(i)*.5,-1+Math.sin(a)*2));}
  else{tgt=new THREE.Vector3(side*(6+row*3),1.6+row*.9+Math.sin(G.t*1.3+i)*.4,2-row*1.2).applyEuler(flyer.rotation).add(G.pos);}
  fTmp.copy(f.position);f.position.lerp(tgt,1-Math.exp(-2.4*dt));const v=f.position.clone().sub(fTmp);
  if(v.lengthSq()>1e-5){f.userData.dir=(f.userData.dir||v.clone()).lerp(v,1-Math.exp(-5*dt));f.lookAt(f.position.clone().add(f.userData.dir));f.rotateZ(G.roll*.8+(G.rollSpin>0?G.rollDir*(1-G.rollSpin)*Math.PI*2:0));}
  f.userData.mx.update(G.phase==='landed'&&f.position.distanceTo(tgt)<.8?dt*.2:dt);f.visible=CFG.friends!==false&&f.position.distanceTo(cam.position)>7;});}
// ---------- efeitos de coleta: brilho + som ----------
const bursts=[];const bGeo=new THREE.BufferGeometry();
function burst(p,color){const n=26,pos=new Float32Array(n*3),vel=[];for(let i=0;i<n;i++){pos.set([p.x,p.y,p.z],i*3);vel.push(new THREE.Vector3((Math.random()-.5),(Math.random()-.2),(Math.random()-.5)).normalize().multiplyScalar(6+Math.random()*8));}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));const m=new THREE.PointsMaterial({color,size:1.4,map:haloT,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  const pts=new THREE.Points(g,m);pts.frustumCulled=false;scene.add(pts);bursts.push({pts,vel,t:0});}
function updateBursts(dt){for(let k=bursts.length-1;k>=0;k--){const b=bursts[k];b.t+=dt;const P=b.pts.geometry.attributes.position;for(let i=0;i<b.vel.length;i++){P.setXYZ(i,P.getX(i)+b.vel[i].x*dt,P.getY(i)+b.vel[i].y*dt,P.getZ(i)+b.vel[i].z*dt);}P.needsUpdate=true;
  b.pts.material.opacity=Math.max(0,1-b.t/.8);if(b.t>.8){scene.remove(b.pts);b.pts.geometry.dispose();b.pts.material.dispose();bursts.splice(k,1);}}}
let AC=null,combo=0,comboT=0;
function audio(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();return AC;}
addEventListener('pointerdown',audio,{once:true});addEventListener('keydown',audio,{once:true});
function chime(freqs,dur=.5,vol=.08,type='sine'){if(CFG.sound===false||!audio())return;vol*=CFG.sfx??.8;const t0=AC.currentTime;freqs.forEach((f,i)=>{const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;
  g.gain.setValueAtTime(0,t0+i*.06);g.gain.linearRampToValueAtTime(vol,t0+i*.06+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+i*.06+dur);o.connect(g).connect(AC.destination);o.start(t0+i*.06);o.stop(t0+i*.06+dur+.05);});}
// pontos flutuando no centro e banner de poder liberado
function floatScore(txt,color){const e=document.createElement('div');e.className='fscore';e.textContent=txt;e.style.color=color;e.style.left=(46+Math.random()*8)+'%';$('fx').appendChild(e);setTimeout(()=>e.remove(),1100);}
const POWER_INFO={prova:['Prova completa','5 anéis de videira · bônus de pontos','M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10z'],esp_magnet:['Ímã gigante','12 s · tudo vem até você','M6 3v9a6 6 0 0 0 12 0V3h-4v9a2 2 0 0 1-4 0V3z'],esp_x2:['Pontos em dobro','12 s · cada item vale ×2','M4 12h16M12 4v16'],esp_turbo:['Turbo','6 s · velocidade máxima','M13 2 3 14h7l-1 8 10-12h-7z'],roll:['Pirueta','Q / E · gire no ar','M12 3a9 9 0 1 0 9 9h-3l4 4 4-4h-3A11 11 0 1 1 12 1z'],magnet:['Ímã de penas','as penas vêm até você','M6 3v9a6 6 0 0 0 12 0V3h-4v9a2 2 0 0 1-4 0V3z'],boost:['Arrancada','F · explosão de velocidade','M13 2 3 14h7l-1 8 10-12h-7z'],turbo:['Mergulho turbo','Shift · mergulho mais rápido','M12 2v14m0 0-5-5m5 5 5-5M5 21h14'],wind:['Vento de casa','a corrente dourada leva você ao Araras','M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8']};
function unlockBanner(k){const [t,d,ic]=POWER_INFO[k]||['Novo poder','',''];const b=$('unlock');b.innerHTML=`<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="#10233a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ic}"/></svg><div><small>Poder liberado</small><strong>${t}</strong><span>${d}</span></div>`;
  b.classList.remove('on');void b.offsetWidth;b.classList.add('on');}
function pop(id){const e=$(id);if(!e)return;e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop');}
// ---------- HUD ----------
let toastT=0,acc0=0;function toast(t){$('toast').textContent=t;$('toast').classList.add('on');toastT=3.2;}
function hud(){$('mission').textContent=missionText();
  $('cPena').textContent=G.items.pena;$('cUva').textContent=G.items.uva;$('cVinil').textContent=G.items.vinil;$('cQueijo').textContent=G.items.canastra;
  $('pw').innerHTML=Object.entries(G.pow).filter(([k,v])=>v>0).map(([k,v])=>`<span class="pwr">${{magnet:'Ímã',x2:'×2',turbo:'Turbo'}[k]} <b>${Math.ceil(v)}</b></span>`).join('');$('lvl').textContent='Velocidade '+(G.lvl+1);$('lvlBar').style.width=(G.lvl>=5?100:(G.items.pena%8)/8*100)+'%';$('score').textContent=G.score.toLocaleString('pt-BR');if($('mems').childElementCount!==MEMS.length||$('mems').dataset.n!=G.mem){$('mems').dataset.n=G.mem;$('mems').innerHTML=MEMS.map((_,i)=>`<i class="${i<G.mem?'on':''}"><svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z"/></svg></i>`).join('');}$('memN').textContent=G.mem+'/'+MEMS.length;
  for(const k of ['roll','boost','turbo','magnet','wind'])$('p_'+k).classList.toggle('on',G.powers[k]);
  $('bRoll').hidden=!G.powers.roll;$('bBoost').hidden=!G.powers.boost;}
// minimapa: terreno pré-renderizado + itens + arara + Araras
const mm=$('minimap'),mg=mm.getContext('2d'),MMS=mm.width;const base=document.createElement('canvas');
// mapa pintado: relevo sombreado (luz de noroeste), grama com variação, areia nas margens, rocha nas encostas, neve nos picos,
// água com profundidade e espuma na margem; feito uma vez com as alturas em cache (resolução maior que o minimapa)
{const BR=MOBILE?480:720;base.width=base.height=BR;const g=base.getContext('2d'),img=g.createImageData(BR,BR),S=WORLD.size,st=S/BR,N=BR+2;
 const HC=new Float32Array(N*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++)HC[y*N+x]=height(((x-1)/BR-.5)*S,((y-1)/BR-.5)*S+WORLD.cz);
 const H=(x,y)=>HC[(y+1)*N+x+1],nz=(x,y)=>{const v=Math.sin(x*12.9898+y*78.233)*43758.5453;return v-Math.floor(v);};
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],cl=(v,a,b)=>v<a?a:v>b?b:v;
 const M=WORLD.mesa;
 for(let y=0;y<BR;y++)for(let x=0;x<BR;x++){const h=H(x,y),gx=(H(x+1,y)-H(x-1,y))/(2*st),gy=(H(x,y+1)-H(x,y-1))/(2*st),slope=Math.hypot(gx,gy);
   const wx=(x/BR-.5)*S,wz=(y/BR-.5)*S+WORLD.cz;let c;
   if(h<.5){const d=cl(-h/11,0,1);c=mix([92,178,196],[18,70,118],d);const shore=H(x+1,y)>.5||H(x-1,y)>.5||H(x,y+1)>.5||H(x,y-1)>.5;if(shore)c=mix(c,[225,240,240],.55);}
   else{const n1=fbm(wx*.004,wz*.004,3),n2=nz(x,y);
     c=mix([66,126,52],[104,150,62],cl(n1*1.4-.2,0,1));                       // grama
     c=mix(c,[42,92,44],cl((fbm(wx*.0025+5,wz*.0025,2)-.48)*4,0,.75));          // mata mais fechada
     if(h<4)c=mix(c,[214,196,150],cl((4-h)/3.5,0,1));                            // areia na margem
     if(h>110&&Math.hypot(wx-M.x,wz-M.z)<M.r*1.25)c=mix(c,[176,128,92],.8);       // mesa de arenito
     c=mix(c,[132,120,104],cl((slope-.55)*1.6,0,1));                            // rocha nas encostas
     if(h>420)c=mix(c,[150,146,140],cl((h-420)/120,0,1));
     if(h>560)c=mix(c,[240,244,250],cl((h-560)/90,0,1));                         // neve
     {const nk=cl((wz-(WORLD.ice.z0-380))/450,0,1);if(nk>0){c=mix(c,h<3.2?[170,214,236]:[232,238,246],nk);if(slope>.9)c=mix(c,[150,156,170],nk*.5);}}   // Reino do Gelo
     {const VV=WORLD.volc,dv=Math.hypot(wx-VV.x,wz-VV.z);if(dv<VV.r*1.1){c=mix(c,[58,50,48],cl((VV.r*1.1-dv)/(VV.r*.45),0,1));   // vulcão: basalto e lava
       const a=Math.atan2(wz-VV.z,wx-VV.x);let L=dv<VV.cr*.75?1:0;for(let i=0;i<3;i++){let da=a-(2.3+i*.85)-Math.sin(dv*.011+i*1.7)*.32;da=Math.atan2(Math.sin(da),Math.cos(da));if(dv>VV.cr*1.05&&dv<VV.r*.8&&Math.abs(da)*dv<15+dv*.04)L=1;}
       if(L)c=[255,96,24];}}
     c=c.map(v=>v*(.96+n2*.08));}
   const sh=cl(.82+(-gx*.62-gy*.62)*1.15,.38,1.32);                             // relevo, luz de noroeste
   const cont=h>2&&Math.floor(h/60)!==Math.floor(H(x+1,y)/60)?.9:1;
   const i=(y*BR+x)*4;img.data[i]=c[0]*sh*cont;img.data[i+1]=c[1]*sh*cont;img.data[i+2]=c[2]*sh*cont;img.data[i+3]=255;}
 g.putImageData(img,0,0);}
const toMM=v=>[(v.x/WORLD.size+.5)*MMS,((v.z-WORLD.cz)/WORLD.size+.5)*MMS];
function drawMinimap(){mg.clearRect(0,0,MMS,MMS);mg.save();mg.beginPath();mg.arc(MMS/2,MMS/2,MMS/2-2,0,7);mg.clip();mg.fillStyle='#9a958c';mg.fillRect(0,0,MMS,MMS);   // além da borda: serras
  // centrado na arara, girando com o rumo (frente para cima)
  const [px,py]=toMM(G.pos),Z=2.6*WORLD.size/7000;mg.translate(MMS/2,MMS/2);mg.rotate(G.yaw+Math.PI);mg.scale(Z,Z);mg.translate(-px,-py);mg.drawImage(base,0,0,MMS,MMS);
  mg.globalAlpha=.35;mg.drawImage(explored,0,0);mg.globalAlpha=1;
  for(const C of COURSES){if(C.complete)continue;const [x,y]=toMM(C.rings[0].c);mg.strokeStyle='#9be05a';mg.lineWidth=.9;mg.beginPath();mg.arc(x,y,2.2,0,7);mg.stroke();}
  {const t=missionTarget(),[tx,ty]=toMM(t);mg.strokeStyle='rgba(255,255,255,.7)';mg.lineWidth=.6;mg.setLineDash([1.5,2.5]);mg.beginPath();mg.moveTo(px,py);mg.lineTo(tx,ty);mg.stroke();mg.setLineDash([]);}
  for(const it of ITEMS){if(it.got)continue;const [x,y]=toMM(it.p);mg.fillStyle={pena:'#ffd34d',uva:'#b0397a',vinil:'#111',canastra:'#fff1a8',arco:'#7fbf3f',memoria:'#fff4c8'}[it.kind];mg.beginPath();mg.arc(x,y,it.kind==='memoria'?3.2:it.kind==='canastra'?2.2:1.1,0,7);mg.fill();}
  const [bx,by]=toMM(doorWorld);mg.fillStyle='#e8b323';mg.strokeStyle='#124c85';mg.lineWidth=.8;mg.beginPath();mg.arc(bx,by,3,0,7);mg.fill();mg.stroke();
  ATLAS.drawMini(mg,Z);
  mg.restore();
  mg.fillStyle='#e8b323';mg.beginPath();mg.moveTo(MMS/2,MMS/2-7);mg.lineTo(MMS/2+5,MMS/2+5);mg.lineTo(MMS/2,MMS/2+2);mg.lineTo(MMS/2-5,MMS/2+5);mg.fill();
  mg.strokeStyle='rgba(246,238,220,.6)';mg.lineWidth=1.5;mg.beginPath();mg.arc(MMS/2,MMS/2,MMS/2-2,0,7);mg.stroke();
  const na=-(G.yaw+Math.PI);mg.fillStyle='#f6eedc';mg.font='800 26px Archivo';mg.textAlign='center';mg.fillText('N',MMS/2+Math.sin(na)*(MMS/2-22),MMS/2-Math.cos(na)*(MMS/2-22)+9);mg.textAlign='start';}
// áreas exploradas (o mapa se revela enquanto você voa)
const explored=document.createElement('canvas');explored.width=explored.height=MMS;const eg=explored.getContext('2d');eg.fillStyle='#0b1220';eg.fillRect(0,0,MMS,MMS);
function explore(){const [x,y]=toMM(G.pos);eg.globalCompositeOperation='destination-out';const gr=eg.createRadialGradient(x,y,0,x,y,16);gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(1,'rgba(0,0,0,0)');eg.fillStyle=gr;eg.beginPath();eg.arc(x,y,16,0,7);eg.fill();eg.globalCompositeOperation='source-over';}
let mapZoom=1;const trail=[];let trailT=0;
// atlas: lugares com nome, rios, destino marcado e descobertas
const ATLAS=createAtlas({scene,G,cam,WORLD,height,doorWorld,toast:t=>toast(t),chime:(...a)=>chime(...a),$,MMS,
  onDiscover:p=>{if(G.mode==='game'){const pts=Math.round(150*dif().score);G.score+=pts;floatScore('+'+pts+' · '+p.name,'#ffd257');}}});window.ATLAS=ATLAS;
// mapa aberto (M)
const big=$('bigmapC'),bg=big.getContext('2d');
function toggleMap(){$('bigmap').hidden=!$('bigmap').hidden;if(!$('bigmap').hidden)drawBig();}
function drawBig(){const W=big.width;bg.clearRect(0,0,W,W);bg.save();const [cx0,cy0]=toMM(G.pos);const k0=W/MMS;bg.translate(W/2,W/2);bg.scale(mapZoom,mapZoom);bg.translate(-(mapZoom>1?cx0*k0:W/2),-(mapZoom>1?cy0*k0:W/2));
  bg.drawImage(base,0,0,W,W);bg.globalAlpha=.5;bg.drawImage(explored,0,0,W,W);bg.globalAlpha=1;const k=k0;
  if(trail.length>1){bg.strokeStyle='rgba(255,226,140,.9)';bg.lineWidth=3/mapZoom;bg.setLineDash([6/mapZoom,6/mapZoom]);bg.beginPath();trail.forEach(([x,y],i)=>i?bg.lineTo(x*k,y*k):bg.moveTo(x*k,y*k));bg.stroke();bg.setLineDash([]);}
  {const t=missionTarget(),[tx,ty]=toMM(t),[qx,qy]=toMM(G.pos);bg.strokeStyle='rgba(255,255,255,.55)';bg.lineWidth=2/mapZoom;bg.setLineDash([2/mapZoom,8/mapZoom]);bg.beginPath();bg.moveTo(qx*k,qy*k);bg.lineTo(tx*k,ty*k);bg.stroke();bg.setLineDash([]);}
  for(const it of ITEMS){if(it.got)continue;const [x,y]=toMM(it.p);bg.fillStyle={pena:'#ffd34d',uva:'#b0397a',vinil:'#111',canastra:'#fff1a8',arco:'#7fbf3f',memoria:'#fff4c8'}[it.kind];bg.beginPath();bg.arc(x*k,y*k,it.kind==='memoria'?10:it.kind==='canastra'?6:3,0,7);bg.fill();if(it.kind==='memoria'){bg.strokeStyle='rgba(255,210,120,.8)';bg.lineWidth=3;bg.stroke();}}
  if(G.powers.wind){bg.strokeStyle='rgba(255,210,122,.8)';bg.lineWidth=4;bg.setLineDash([10,8]);bg.beginPath();WS.forEach((p,i)=>{const [x,y]=toMM(p);i?bg.lineTo(x*k,y*k):bg.moveTo(x*k,y*k);});bg.stroke();bg.setLineDash([]);}
  for(const C of COURSES){if(C.complete)continue;bg.strokeStyle='#9be05a';bg.lineWidth=3;for(const R of C.rings){const [x,y]=toMM(R.c);bg.beginPath();bg.arc(x*k,y*k,4,0,7);bg.stroke();}}
  const [bx,by]=toMM(doorWorld);bg.fillStyle='#e8b323';bg.strokeStyle='#124c85';bg.lineWidth=3;bg.beginPath();bg.arc(bx*k,by*k,9,0,7);bg.fill();bg.stroke();
  ATLAS.drawBig(bg,k,mapZoom);
  const [px,py]=toMM(G.pos);bg.save();bg.translate(px*k,py*k);bg.rotate(-G.yaw+Math.PI);bg.fillStyle='#e8b323';bg.strokeStyle='#124c85';bg.lineWidth=2;bg.beginPath();bg.moveTo(0,-16);bg.lineTo(11,11);bg.lineTo(0,5);bg.lineTo(-11,11);bg.closePath();bg.fill();bg.stroke();bg.restore();bg.restore();
  bg.fillStyle='rgba(10,14,28,.6)';bg.fillRect(0,W-54,W,54);bg.font='600 17px Archivo';const L=[['#fff4c8','Lembrança'],['#ffd34d','Pena'],['#b0397a','Uva'],['#e8b323','Araras'],['#9be05a','Anéis']];
  L.forEach(([c,t],i)=>{const x=24+i*(W-40)/5;bg.fillStyle=c;bg.beginPath();bg.arc(x,W-27,7,0,7);bg.fill();bg.fillStyle='#f6eedc';bg.fillText(t,x+14,W-21);});
  bg.fillStyle='#f6eedc';bg.font='800 18px Archivo';bg.fillText('N',W/2-6,26);}
// seta de direção na borda da tela
const v3=new THREE.Vector3();
function drawArrow(){const tgt=missionTarget();const a=$('arrow');if((G.phase!=='free'&&G.mode!=='story')||!CFG.hudArrow){a.hidden=true;return;}
  v3.copy(tgt).project(cam);const behind=v3.z>1;let x=v3.x,y=v3.y;if(behind){x=-x;y=-y;}
  const on=!behind&&Math.abs(x)<.85&&Math.abs(y)<.8;a.hidden=G.phase==='tunnel';
  const ang=Math.atan2(y,x);const m=Math.max(Math.abs(x)/.85,Math.abs(y)/.8,1);const ex=on?x:x/m,ey=on?y:y/m;
  a.style.left=((ex*.5+.5)*innerWidth)+'px';a.style.top=((-ey*.5+.5)*innerHeight)+'px';a.style.transform=`translate(-50%,-50%) rotate(${on?90:-ang*180/Math.PI+90}deg)`;
  a.classList.toggle('mark',on);$('dist').textContent=Math.round(tgt.distanceTo(G.pos))+' m';}

// ---------- utilidades ----------
const tmpQ=new THREE.Quaternion(),tmpQ2=new THREE.Quaternion(),ax=new THREE.Vector3();
function boneTurn(b,axis,angle){if(!b||!b.parent)return;b.parent.getWorldQuaternion(tmpQ);ax.copy(axis).applyQuaternion(model.getWorldQuaternion(tmpQ2));
  const dW=new THREE.Quaternion().setFromAxisAngle(ax.normalize(),angle);const inv=tmpQ.clone().invert();b.quaternion.premultiply(inv.multiply(dW).multiply(tmpQ));}
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const fwd=new THREE.Vector3();
function forward(y,p,out=fwd){return out.set(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p));}

// ---------- história: frases no alto ----------
const STORY=[[0,'Se puder, coloque fones. Sinta o voo.'],[.2,'O caminho de volta para casa'],[.5,'Uma homenagem à arara que deu nome à nossa casa'],[.8,'Na lembrança, ela voa de volta']];
let cap='';function caption(t){if(t===cap)return;cap=t;const c=$('cap');c.classList.remove('on');setTimeout(()=>{c.textContent=t;if(t)c.classList.add('on');},500);}

// ---------- piloto automático (modo história) ----------
const route=[exit.clone().add(new THREE.Vector3(0,0,500)),new THREE.Vector3(80,330,-1300),new THREE.Vector3(-60,200,-700),new THREE.Vector3(WORLD.riverX(-100),90,-100),new THREE.Vector3(WORLD.riverX(800),70,800),WORLD.bar.clone().add(new THREE.Vector3(0,60,-260))];
let rIdx=0;
function autopilot(){const tgt=route[Math.min(rIdx,route.length-1)];if(G.pos.distanceTo(tgt)<70&&rIdx<route.length-1)rIdx++;
  if(rIdx===route.length-1&&G.pos.distanceTo(tgt)<90&&!G.landing)tryLand(true);
  const d=tgt.clone().sub(G.pos);const wantYaw=Math.atan2(d.x,d.z);let dy=wantYaw-G.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));
  const wantPitch=Math.atan2(d.y,Math.hypot(d.x,d.z));return {turn:Math.max(-1,Math.min(1,-dy*2)),climb:Math.max(-1,Math.min(1,(wantPitch-G.pitch)*3)),flap:G.speed<26,dive:false};}

// ---------- pouso ----------
function tryLand(auto){if(G.landing||G.phase==='landed'||(window.RACE&&window.RACE.active))return;const d=G.pos.distanceTo(doorWorld);
  if(d>420&&!auto){toast('Chegue mais perto do Araras para pousar');return;}
  $('hintTunnel').classList.remove('on');G.phase='landing';G.landing={t:0,from:G.pos.clone(),yaw:G.yaw,ctl:G.pos.clone().lerp(doorWorld,.5).add(new THREE.Vector3(0,70,0))};caption('Prepare-se para pousar');}

function collect(it){const k=it.kind;const sc=dif().score;if(k==='esp'){const t=it.esp;G.pow[t]=t==='turbo'?6:12;unlockBanner('esp_'+t);chime([660,880,1320],.6,.06,'square');burst(it.p,0x7fe0ff);return;}
  const mu=PLAY?PLAY.onCollect(k):1;const pts=Math.round(({pena:10,uva:15,vinil:25,canastra:200,memoria:500,arco:50}[k]||0)*sc*(G.pow.x2>0?2:1)*mu);G.score+=pts;pop('score');
  floatScore('+'+pts+(mu>1?' ×'+mu:''),{pena:'#ffd34d',uva:'#f07ab8',vinil:'#e8b323',canastra:'#fff1a8',memoria:'#fff6d0',arco:'#9be05a'}[k]||'#fff');
  if(it.grp){it.grp.got++;if(it.grp.got===it.grp.n){G.score+=Math.round(150*sc);toast('Trilha completa · +'+Math.round(150*sc));chime([523,659,784,1046,1318],.7,.05,'triangle');}}
  if(k==='arco'){G.rings++;toast(`Arco de videira ${G.rings}/5`);burst(it.p,0x9be05a);chime([440,554,659],.5,.05);return;}
  if(k==='memoria'){G.mem++;G.memT=7;caption(it.txt);burst(it.p,0xffe08a);burst(it.p,0xffffff);chime([392,494,587,784],1.6,.06,'triangle');makeFriend(G.mem-1);pop('memN');
    if(G.mem===MEMS.length)setTimeout(()=>toast('Todas as lembranças reunidas · agora, para casa'),3000);return;}
  G.items[k]++;combo++;comboT=1.6;const base={pena:784,uva:659,vinil:523,canastra:392}[k];if(it.note!=null){chime([NOTES[Math.min(it.note,NOTES.length-1)]],.7,.06,'triangle');climbN=it.note===0?1:climbN+1;if(climbN>=WORLD.climbN){climbN=0;const b=Math.round(300*dif().score*(G.pow.x2>0?2:1));G.score+=b;floatScore('SUBIDA DA CACHOEIRA +'+b,'#9fe8ff');chime([1046,1318,1568,2093],1,.05,'triangle');}}else chime([base*Math.pow(1.06,Math.min(combo,12))],.35,.05);
  burst(it.p,{pena:0xffd34d,uva:0xd04a8a,vinil:0xe8b323,canastra:0xfff1a8}[k]);pop({pena:'cPena',uva:'cUva',vinil:'cVinil',canastra:'cQueijo'}[k]);
}
// respingos e ondas quando a arara passa rente à água
const rippleMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.5,depthWrite:false});const ripples=[];
// marolas do rasante: anéis finos sobre a superfície (camada da água), reaproveitados de um conjunto fixo
const ripplePool=[];{const rg=new THREE.RingGeometry(1,1.035,48);for(let i=0;i<14;i++){const m=new THREE.Mesh(rg,rippleMat.clone());m.rotation.x=-Math.PI/2;m.layers.set(1);m.renderOrder=6;m.visible=false;scene.add(m);ripplePool.push(m);}}
const dropG=new THREE.BufferGeometry();const ND=400,dp=new Float32Array(ND*3),dv=new Float32Array(ND*3),dl=new Float32Array(ND);dropG.setAttribute('position',new THREE.BufferAttribute(dp,3));
const drops=new THREE.Points(dropG,new THREE.PointsMaterial({color:0xeaf6ff,size:.45,map:haloT,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending}));drops.frustumCulled=false;scene.add(drops);let dI=0;
function waterFx(dt){const hw=G.pos.y-WORLD.water;const over=height(G.pos.x,G.pos.z)<WORLD.water+1;
  if(over&&hw<9&&G.phase==='free'){const k=1-hw/9;
    for(let n=0;n<Math.ceil(k*10);n++){const side=n%2?1:-1;const r=new THREE.Vector3(Math.cos(G.yaw),0,-Math.sin(G.yaw)).multiplyScalar(side*(1.2+Math.random()));
      const i=dI++%ND;dp.set([G.pos.x+r.x,WORLD.water+.1,G.pos.z+r.z],i*3);dv.set([r.x*1.5+(Math.random()-.5)*2,3+Math.random()*5*k,r.z*1.5+(Math.random()-.5)*2],i*3);dl[i]=1;}
    if(Math.random()<k*.5){const m=ripplePool.find(o=>!o.visible);if(m){m.visible=true;m.position.set(G.pos.x,WORLD.water+.06,G.pos.z);ripples.push({m,t:0});}}
    if(!G.splashHint&&k>.5){G.splashHint=1;}}
  for(let i=0;i<ND;i++){if(dl[i]<=0)continue;dv[i*3+1]-=14*dt;dp[i*3]+=dv[i*3]*dt;dp[i*3+1]+=dv[i*3+1]*dt;dp[i*3+2]+=dv[i*3+2]*dt;dl[i]-=dt*1.2;if(dp[i*3+1]<WORLD.water){dl[i]=0;dp[i*3+1]=-999;}}
  dropG.attributes.position.needsUpdate=true;
  for(let k=ripples.length-1;k>=0;k--){const r=ripples[k];r.t+=dt;const s=.8+r.t*9;r.m.scale.set(s,s,s);r.m.material.opacity=.32*(1-r.t/1.4);if(r.t>1.4){r.m.visible=false;ripples.splice(k,1);}}}
// ---------- jogabilidade: sequência, portais de vento, desafios-relâmpago e troféus ----------
function whoosh(){if(CFG.sound===false||!audio())return;const t0=AC.currentTime,n=AC.createBufferSource(),b=AC.createBuffer(1,AC.sampleRate*.5,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/d.length);
  n.buffer=b;const f=AC.createBiquadFilter();f.type='bandpass';f.Q.value=1.2;f.frequency.setValueAtTime(500,t0);f.frequency.exponentialRampToValueAtTime(2600,t0+.45);const g=AC.createGain();g.gain.value=.22*(CFG.sfx??.8);n.connect(f).connect(g).connect(AC.destination);n.start(t0);}
const PLAY=createPlay({scene,G,height,WORLD,CFG,dif,toast,floatScore,chime,burst,whoosh,spawnPattern,t:()=>G.t});window.PLAY=PLAY;
// ---------- laço principal ----------
const clock=new THREE.Clock();const camPos=new THREE.Vector3().copy(G.pos).add(new THREE.Vector3(0,3,-10)),camLook=new THREE.Vector3(),camVel=new THREE.Vector3();
const ENTRY=2.4,ENTRY_X=12;
function step(dt){
  G.t+=dt;const I=G.mode==='story'&&G.phase==='free'?autopilot():input();
  if(G.phase==='tunnel'){
    // trilho: scroll/toque define a velocidade; desvio limitado dentro dos arcos
    G.entryT+=dt;G.railV=damp(G.railV,Math.max(6,G.railV*.985),2,dt);G.rail+=G.railV*dt;
    G.lat.x=Math.max(-2.2,Math.min(2.2,G.lat.x-I.turn*dt*3));G.lat.y=Math.max(-1.8,Math.min(1.8,G.lat.y+I.climb*dt*3));G.lat.multiplyScalar(Math.pow(.6,dt));
    const TP=WORLD.tunnelPath(G.rail-8,TPo);TPr.set(TP.t.z,0,-TP.t.x).normalize();
    G.pos.copy(TP.p).addScaledVector(TPr,G.lat.x);G.pos.y+=G.lat.y-1.2;
    G.yaw=damp(G.yaw,Math.atan2(TP.t.x,TP.t.z)-I.turn*.25,4,dt);G.pitch=damp(G.pitch,Math.asin(TP.t.y)+I.climb*.2,4,dt);G.roll=damp(G.roll,I.turn*.5,4,dt);G.speed=G.railV;
    const pr=G.rail/(WORLD.tunnelLen+8);caption((STORY.filter(s=>pr>=s[0]).pop()||[0,''])[1]);
    $('hintTunnel').classList.toggle('on',true);
    if(pr>=1){G.phase='choice';G.speed=Math.max(22,G.railV);$('choice').hidden=true;startLoading();$('hintTunnel').classList.remove('on');caption('Existe um mundo além do horizonte');}
  } else if(G.phase==='free'||G.phase==='choice'){
    if(G.phase==='choice'){I.turn=0;I.climb=0;}
    // mecânica de ave: você aponta, o corpo responde
    for(const k in G.pow)G.pow[k]=Math.max(0,G.pow[k]-dt);const turbo=(G.powers.turbo&&I.dive)||G.pow.turbo>0;if(G.pow.turbo>0)acc0=40;
    const tPitch=I.dive?(turbo?-1.1:-.75):I.climb*.65;G.pitch=damp(G.pitch,tPitch,I.dive?4.2:3.6,dt);
    const tRoll=I.turn*(.95+Math.min(.3,G.speed/120));G.roll=damp(G.roll,tRoll,5.5,dt);
    G.yaw-=Math.sin(G.roll)*dt*(1.6+22/Math.max(14,G.speed));
    let acc=-Math.sin(G.pitch)*13+acc0;acc0=0;                      // gravidade: descer acelera, subir desacelera
    const lv=1+G.lvl*.1;if(I.flap||I.climb>.3){acc+=12.5*lv;G.flap=1;} else G.flap=damp(G.flap,0,2,dt);
    if(G.boostT>0){acc+=40;G.boostT-=dt;}G.boostCD=Math.max(0,G.boostCD-dt);
    if(!I.dive)acc+=7;acc-=G.speed*G.speed*.0044;      // planeio ativo e arrasto
    const W=G.powers.wind?windAt(G.pos):{d:1e9};G.inWind=W.d<32;
    if(G.inWind){const tg=windCurve.getTangentAt(Math.min(1,W.i/(WS.length-1)));const wy=Math.atan2(tg.x,tg.z),wpi=Math.asin(tg.y);let dy=wy-G.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));
      G.yaw+=dy*dt*1.2*(1-Math.abs(I.turn));G.pitch=damp(G.pitch,wpi,1.5,dt);acc+=60;if(!G.windHint){G.windHint=1;toast('Corrente de vento · ela leva você para casa');chime([523,659,784,1046],.9,.05,'triangle');}}
    G.speed=Math.max(20,Math.min(G.inWind?165:(turbo?115:G.boostT>0?105:76)*lv,G.speed+acc*dt));
    if(G.rollSpin>0){G.rollSpin=Math.max(0,G.rollSpin-dt/.75);}
    forward(G.yaw,G.pitch);G.pos.addScaledVector(fwd,G.speed*dt);if(window.CLIMA)G.pos.addScaledVector(CLIMA.S.push,dt);   // rajadas da tempestade
    // chão, teto e borda do mapa (curva sozinha de volta)
    {const th=height(G.pos.x,G.pos.z),overW=th<WORLD.water;const gh=overW?WORLD.water+3.4:th+6;
     if(G.pos.y<gh){G.pos.y=gh;G.pitch=Math.max(G.pitch,overW?.02:.15);}
     G.skim=damp(G.skim||0,overW&&G.pos.y-WORLD.water<14?1:0,3,dt);}
    if(G.pos.y>700){G.pitch=Math.min(G.pitch,-.1);}
    {const e=WORLD.edgeD(G.pos.x,G.pos.z),lim=WORLD.play-260;if(e>lim){   // mapa quadrado: perto das serras da borda a arara faz a curva de volta
      const back=Math.atan2(-G.pos.x,WORLD.cz-G.pos.z);let dy=back-G.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));G.yaw+=dy*dt*Math.min(2.4,.6+(e-lim)/80);
      if(e>WORLD.play-60){const k=(WORLD.play-60)/e;G.pos.x*=k;G.pos.z=WORLD.cz+(G.pos.z-WORLD.cz)*k;}
      if(!G.edgeHint||G.t-G.edgeHint>25){G.edgeHint=G.t;toast('Serras do fim do mapa · a arara volta');}}}
    // coleta
    comboT-=dt;if(comboT<=0)combo=0;
    for(const it of ITEMS){if(it.got)continue;const d=it.p.distanceTo(G.pos);
      if((G.powers.magnet||G.pow.magnet>0)&&d<dif().mag*(G.pow.magnet>0?2.4:1)&&(it.kind==='pena'||it.kind==='uva'||it.kind==='vinil'))it.p.lerp(G.pos,1-Math.exp(-6*dt));
      if(d<it.r+4.6){it.got=true;it.gotT=G.t;it.o.visible=false;collect(it);}
      else if(G.mode==='game'&&d<48&&it.kind!=='arco'&&it.kind!=='memoria'){const v=it.p.clone().sub(G.pos).normalize();forward(G.yaw,G.pitch);if(v.dot(fwd)>.78)it.p.lerp(G.pos,1-Math.exp(-(G.pow.magnet>0?7:3.2)*dt));}}
    for(const it of ITEMS)if(it.got&&it.respawn&&G.t-it.gotT>it.respawn&&it.home.distanceTo(G.pos)>60){it.got=false;it.p.copy(it.home);}   // trilhas e cachoeira voltam
    updateGates(dt);
    {const dx=G.pos.x-(WORLD.fallFront(G.pos.y)-10),dz=G.pos.z-WORLD.mesa.z;if(Math.hypot(dx,dz)<34&&G.pos.y<WORLD.fallTop+40){G.pos.y+=(I.climb>.2||I.flap?32:22)*dt;G.speed=Math.max(G.speed,34);   // corrente de ar subindo pela cachoeira
      if(!G.fallHint){G.fallHint=1;toast('Corrente de ar da cachoeira · suba pelas penas');}}}
    if(G.mode==='game'){spawnT-=dt;const live=ITEMS.filter(i=>i.spawned&&!i.got).length;if(spawnT<=0&&live<45){spawnPattern();spawnT=3.5;}if(Math.random()<.02)cleanFar();}
    for(const u of UNLOCKS){if(!G.powers[u.k]&&u.when()){G.powers[u.k]=true;unlockBanner(u.k);chime([392,523,659,784],.8,.06,'triangle');if(u.k==='wind')windPts.visible=true;}}
    const nl=Math.min(5,Math.floor(G.items.pena/8));if(nl>G.lvl){G.lvl=nl;floatScore('VELOCIDADE '+(nl+1),'#e8b323');chime([523,784,1046],.6,.06,'triangle');pop('lvl');}
    if(G.memT>0)G.memT-=dt;
    if(G.mode==='story'){const dist=G.pos.distanceTo(doorWorld);caption(dist>2600?'Existe um mundo além do horizonte':dist>1800?'O sabor de Minas espera por você':dist>1200?'É hora de descer':dist>700?'Queijo Canastra. Receitas com a nossa assinatura.':dist>350?'Drinks autorais. Novas histórias à mesa.':'Estamos chegando');}
    else if(G.memT<=0)caption(G.mem===0&&G.t<60?'Sozinha no céu, ela procura o caminho de casa.':'');
    $('bLand').hidden=G.pos.distanceTo(doorWorld)>420||!!(window.RACE&&window.RACE.active);
  }
  if(G.phase==='landing'||G.phase==='landed'){$('bLand').hidden=true;$('keys').style.display='none';}
  if(false){
  } else if(G.phase==='landing'){
    const L=G.landing;L.t=Math.min(1,L.t+dt/7);const u=L.t*L.t*(3-2*L.t);
    const a=L.from.clone().lerp(L.ctl,u),b=L.ctl.clone().lerp(doorWorld.clone().add(new THREE.Vector3(0,1.4,-3)),u);const np=a.lerp(b,u);
    const d=np.clone().sub(G.pos);if(d.lengthSq()>1e-6){G.yaw=damp(G.yaw,Math.atan2(d.x,d.z),3,dt);G.pitch=damp(G.pitch,Math.atan2(d.y,Math.hypot(d.x,d.z))*.5,3,dt);}
    G.pos.copy(np);G.roll=damp(G.roll,0,3,dt);G.speed=damp(G.speed,4,1.5,dt);
    if(L.t>=1){G.phase='landed';if(G.mode==='game')PLAY.onLand();const all=G.mem>=MEMS.length;chime([262,330,392,523,659],2.4,.06,'triangle');
      const seq=[['Ela chegou em casa.',0],[all?'E trouxe todas as lembranças com ela.':'Aqui sempre foi o lugar dela.',4200],['Bem-vinda de volta ao Araras · O bar que voa alto',8400]];
      seq.forEach(([t,d])=>setTimeout(()=>caption(t),d));setTimeout(()=>{if(G.mode==='game')endRun('landed');else $('end').hidden=false;},9000);}
  }
  // orientação do corpo
  flyer.position.copy(G.pos);{let ey=0,er=0;if(G.phase==='tunnel'&&G.entryT<ENTRY+.3){const u=Math.max(0,G.entryT-.3)/ENTRY,k=1-(1-Math.pow(1-u,3));   // chegada pela esquerda
      flyer.position.addScaledVector(TPr,ENTRY_X*k);flyer.position.y+=Math.sin(u*Math.PI)*1.1;ey=-.75*k;er=.8*k*(1-k*.4);}
    flyer.rotation.set(-G.pitch,G.yaw+ey,G.roll+er+(G.skim||0)*Math.sin(G.t*2.6)*.42,'YXZ');}
  roller.rotation.z=G.rollSpin>0?G.rollDir*(1-G.rollSpin)*Math.PI*2:0;
  // animação: clip pelo estado, batida ligada à velocidade
  if(mixer){const w={AERO:1,BANK:0,FLAP:0,GLIDE:0,LANDING:0};
    if(G.phase==='landing'||G.phase==='landed'){w.AERO=0;w.LANDING=1;}
    else if(G.phase==='free'||G.phase==='choice'){const turnA=Math.min(1,Math.abs(G.roll)/.7),diveA=Math.min(1,Math.max(0,-G.pitch-.25)/.4);
      const sk=G.skim||0;w.FLAP=G.flap*(1-diveA)*(1-sk*.6);w.BANK=Math.max(turnA,sk*.7)*(1-w.FLAP);w.GLIDE=Math.max(diveA*.7,sk*.3);w.AERO=Math.max(0,1-w.FLAP-w.BANK-w.GLIDE);}
    let pc=0,tot=0;for(const k in act){act[k].weight=damp(act[k].weight??0,w[k],5,dt);act[k].setEffectiveWeight(act[k].weight);pc+=act[k].weight*CLIP_PITCH[k];tot+=act[k].weight;}
    const rate=G.phase==='tunnel'?Math.min(2.6,.9+G.railV/7):(.95+G.speed/40+G.flap*.7);
    if(act.AERO)act.AERO.setEffectiveTimeScale(rate);if(act.FLAP)act.FLAP.setEffectiveTimeScale(rate);if(act.BANK)act.BANK.setEffectiveTimeScale(rate*.8);
    comp.rotation.x=THREE.MathUtils.degToRad((tot?pc/tot:12)-6);  // corpo deitado em todos os clips
    mixer.update(dt);
    // pescoço vivo e asas recolhidas no mergulho (sobre a animação, sem alterar o arquivo)
    if(model){model.updateMatrixWorld(true);
      // pescoço sutil: acompanha a curva e a subida/descida com atraso suave
      neck.y=damp(neck.y,-G.roll*.05,2.2,dt);neck.x=damp(neck.x,-G.pitch*.04,2.2,dt);neck.z=damp(neck.z,-G.roll*.12,2.2,dt);
      /* pescoço procedural desligado: a cabeça segue só a animação original */
      const tuck=Math.min(1,Math.max(0,-G.pitch-.3)/.45)*(G.phase==='free'?1:0);
      if(tuck>0){boneTurn(bones.wl,new THREE.Vector3(0,1,0),tuck*.9);boneTurn(bones.wr,new THREE.Vector3(0,1,0),-tuck*.9);}}}
  // câmera de jogo: mola atrás e acima, arara no terço inferior, inclina na curva, lente abre com a velocidade
  const o=G.orbit;if(!o.drag){o.tYaw+=o.vy*dt;o.tPitch=Math.max(-.9,Math.min(1.1,o.tPitch+o.vp*dt));o.vy*=Math.pow(.02,dt);o.vp*=Math.pow(.02,dt);}
  if(o.rel&&!o.drag&&performance.now()-o.rel>(CFG.camReturn*1000)){o.tYaw=Math.atan2(Math.sin(o.tYaw),Math.cos(o.tYaw))*Math.pow(.25,dt);o.tPitch*=Math.pow(.25,dt);}
  o.yaw=damp(o.yaw,o.tYaw,9,dt);o.pitch=damp(o.pitch,o.tPitch,9,dt);
  const close=(G.phase==='tunnel'?8:G.phase==='landed'?16:11+G.speed*.05)*(G.phase==='landed'?1:CFG.camDist);
  const cy=G.yaw+o.yaw,cp=CFG.camHeight+o.pitch;
  const want=G.pos.clone().add(new THREE.Vector3(-Math.sin(cy)*Math.cos(cp)*close,Math.sin(cp)*close+1.2,-Math.cos(cy)*Math.cos(cp)*close));
  if(G.phase==='landed')want.copy(doorWorld).add(new THREE.Vector3(-3,4.5,-17));
  else if(G.phase!=='tunnel'){ // câmera não atravessa morros: sobe e aproxima quando o relevo fica no caminho
    for(let i=1;i<=14;i++){const t=i/14;const px=G.pos.x+(want.x-G.pos.x)*t,pz=G.pos.z+(want.z-G.pos.z)*t,py=G.pos.y+(want.y-G.pos.y)*t;
      const need=Math.max(height(px,pz),WORLD.water)+3.5;if(py<need){want.y+=(need-py)/t;}}
    const gh=Math.max(height(want.x,want.z),WORLD.water)+3;if(want.y<gh)want.y=gh;}
  {const w=G.phase==='tunnel'?9:5.2;const ax=want.clone().sub(camPos).multiplyScalar(w*w).addScaledVector(camVel,-2*w);camVel.addScaledVector(ax,dt);camPos.addScaledVector(camVel,dt);} // mola criticamente amortecida
  if(G.phase!=='tunnel'){const gh=Math.max(height(camPos.x,camPos.z),WORLD.water)+2.5;if(camPos.y<gh){camPos.y=gh;camVel.y=Math.max(0,camVel.y);}}
  forward(G.yaw,0);const lookAt=G.phase==='landed'?doorWorld.clone().add(new THREE.Vector3(0,3,0)):G.pos.clone().addScaledVector(fwd,10).add(new THREE.Vector3(0,2.2,0));
  camLook.lerp(lookAt,1-Math.exp(-8*dt));cam.position.copy(camPos);cam.up.set(0,1,0);cam.lookAt(camLook);cam.rotateZ(G.roll*.18*CFG.camTilt);if(window.CLIMA&&window.CLIMA.S.shake>0){const k=window.CLIMA.S.shake;cam.rotateZ((Math.random()-.5)*.06*k);cam.rotateX((Math.random()-.5)*.04*k);}
  cam.fov=damp(cam.fov,CFG.fov+Math.min(MOBILE?14:26,Math.max(0,G.speed-25)*(MOBILE?.16:.25)),3,dt);cam.updateProjectionMatrix();
  // dentro da nuvem: véu
  const cd=world.cloudDensityAt(cam.position);$('veil').style.opacity=Math.min(.85,cd*1.4);
  // itens giram
  const farI=(MOBILE?230:340)**2;
  for(const it of ITEMS){if(it.respawn)it.o.visible=!it.got&&it.p.distanceToSquared(G.pos)<farI;if(!it.got){it.o.rotation.y+=dt*1.6;}}   // trilhas e cachoeira: só desenha perto
  updateFriends(dt);updateBursts(dt);PLAY.update(dt);updateWind(G.t);waterFx(dt);if(G.phase==='free'){updateCourses(dt);if(window.RACE)window.RACE.update(dt);if(G.mode==='game'){courseT-=dt;if(courseT<=0){spawnCourse();courseT=45;}}}
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').classList.remove('on');}
}
// som da cachoeira: ruído grave em laço, mais alto quanto mais perto da queda
let fallSnd=null;function fallAudio(){if(!AC)return;if(!fallSnd){const sr=AC.sampleRate,b=AC.createBuffer(1,sr*2,sr),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;l=(l+.08*w)/1.08;d[i]=l*2.4+w*.12;}
    const src=AC.createBufferSource();src.buffer=b;src.loop=true;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=1300;const g=AC.createGain();g.gain.value=0;src.connect(f).connect(g).connect(AC.destination);src.start();fallSnd={g};}
  const d=Math.hypot(G.pos.x-(WORLD.fallX-12),G.pos.y-70,G.pos.z-WORLD.mesa.z),on=CFG.sound!==false&&!window.PAUSED&&G.phase!=='tunnel';
  fallSnd.g.gain.setTargetAtTime(on?Math.pow(Math.max(0,1-d/480),2)*.4*(CFG.sfx??.8):0,AC.currentTime,.3);}
// celulares mais simples começam um degrau abaixo e sobem se aguentarem
const LOWEND=MOBILE&&((navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4);
let acc=0,fpsAcc=0,fpsN=0,autoQ=LOWEND?.75:1,pausedDraw=0;function frame(){requestAnimationFrame(frame);
  // no site, enquanto a marca 777 está na tela, o jogo carregado espera quase parado (não disputa o celular)
  if(EMBED&&window.PAUSED&&window.GAME_READY){const n=performance.now();if(n-pausedDraw<500){clock.getDelta();return;}pausedDraw=n;}
  flyer.visible=!(EMBED&&window.PAUSED&&G.entryT===0);
  const raw=clock.getDelta();const dt=Math.min(raw,.05);
  fpsAcc+=raw;fpsN++;if(fpsAcc>1.5){const fps=fpsN/fpsAcc;fpsAcc=0;fpsN=0;if(window.GAME_READY&&!window.__G){if(fps<(MOBILE?40:30)&&autoQ>.5){autoQ=Math.max(.5,autoQ-(fps<24?.2:.1));}else if(fps>56&&autoQ<1){autoQ=Math.min(1,autoQ+.04);}}window.FPS=fps;window.AUTOQ=autoQ;}else if(window.PAUSED){fpsAcc=0;fpsN=0;}
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,window.QUALITY||1.5)*autoQ;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){R.setPixelRatio(dpr);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();}
  if(window.GAME_READY&&!window.PAUSED)step(dt);
  if(window.CLIMA)window.CLIMA.update(window.GAME_READY?dt:0);
  fallAudio();
  if(G.phase!=='tunnel'){ICE.update(dt,cam);world.setIce(ICE.k);ADS.update();VOLC.update(dt,G.t);}
  AMB.update(dt);
  world.update(G.t,cam,dt);
  updateShadow();SPLASH.update(dt);
  {const want=CFG.fx||'cinema',near=cam.position.y-WORLD.water<900;if(window.GAME_READY&&want==='cinema'&&autoQ>.7&&near)REFL.render(cam,MOBILE?.33:.5);else REFL.off();}
  R.clear();cam.layers.set(0);R.render(scene,cam);
  if(window.GAME_READY&&(!MOBILE||autoQ>.8)&&G.pos.y-WORLD.water<90&&height(G.pos.x,G.pos.z)<WORLD.water+4){mirror.matrix.makeTranslation(0,2*WORLD.water,0).multiply(flipY);birdRoot.matrix.copy(mirror.matrix);birdRoot.matrixWorldNeedsUpdate=true;R.render(birdScene,cam);birdRoot.matrix.identity();birdRoot.matrixWorldNeedsUpdate=true;} // reflexo
  cam.layers.set(1);R.render(scene,cam);cam.layers.set(0);   // água por cima do reflexo
  R.render(birdScene,cam);   // arara testada contra a profundidade do mundo
  {const v=(G.speed-72)/70,b=G.boostT>0?.55:0;post.state.speed=G.phase==='free'?Math.min(1,Math.max(0,v)+b):0;post.state.rain=world.raining?1:0;
   const want=CFG.fx||'cinema';post.state.mode=(want==='cinema'&&autoQ<.7)?'leve':want;post.render(cam,SUN,G.t,dt);}   // camada de cinema
  trailT+=dt;if(trailT>.6&&G.phase!=='tunnel'){trailT=0;trail.push(toMM(G.pos));if(trail.length>600)trail.shift();}
  acc+=dt;if(acc>.1){acc=0;explore();hud();if(CFG.hudMap)drawMinimap();if(!$('bigmap').hidden)drawBig();}drawArrow();ATLAS.update(dt);}
frame();
if(new URLSearchParams(location.search).has('pular')){G.rail=WORLD.tunnelLen-2;window.__G=G;window.__R=R;window.__H=height;window.__W=world;window.__WORLD=WORLD;window.__ITEMS=ITEMS;window.__GATES=GATES;}   // teste: pula o túnel (?pular)

// ---------- tela de carregamento oficial (após o túnel) ----------
let loadingStarted=false;
async function startLoading(){if(loadingStarted)return;loadingStarted=true;const boot=$('boot'),bar=$('bootBar'),pct=$('bootPct'),txt=$('bootTxt');
  boot.hidden=false;requestAnimationFrame(()=>boot.classList.add('on'));$('hintTunnel').classList.remove('on');
  let land=0,comp=0;const show=()=>{const tex=TEXP.total?TEXP.loaded/TEXP.total:1;const p=Math.round((tex*.3+land*.5+comp*.2)*100);bar.style.width=p+'%';pct.textContent=p+'%';return p;};
  const tick=setInterval(show,100);
  try{
    txt.textContent='Carregando experiência...';
    await world.buildLand(v=>{land=v;show();});
    const t0=performance.now();while(TEXP.total&&TEXP.loaded<TEXP.total&&performance.now()-t0<45000){if(TEXP.err)throw new Error('textura');await new Promise(r=>setTimeout(r,120));}
    if(TEXP.err)throw new Error('textura');
    txt.textContent='Preparando o mundo...';
    if(R.compileAsync){await R.compileAsync(scene,cam);comp=.6;show();await R.compileAsync(birdScene,cam);}comp=1;show();
    clearInterval(tick);show();await new Promise(r=>setTimeout(r,450));
    boot.classList.add('out');setTimeout(()=>{boot.hidden=true;boot.classList.remove('on','out');openMenu();},900);
  }catch(e){clearInterval(tick);console.error(e);txt.textContent='Não foi possível carregar tudo.';$('bootRetry').hidden=false;}}
$('bootRetry').onclick=()=>location.reload();
// ---------- menu principal ----------
function openMenu(){$('menu').hidden=false;$('menuNick').textContent=LB.profile()?'Explorador: '+LB.profile().nickname:'';}
const panel=id=>{for(const p of ['rankPanel','profilePanel','aboutPanel','nickPanel','resultPanel','trophyPanel','racePanel'])$(p).hidden=p!==id;$('menu').classList.toggle('panelOpen',!!id);};
$('mRace').onclick=()=>{raceInfo();panel('racePanel');};$('raceGo').onclick=()=>startRace();$('raceQuit').onclick=()=>quitRace();
$('mPlay').onclick=()=>{if(!LB.profile()){panel('nickPanel');$('nickIn').focus();return;}startRun();};
$('mRank').onclick=()=>{panel('rankPanel');loadRank(0);};$('mProfile').onclick=()=>{panel('profilePanel');renderProfile();};$('mAbout').onclick=()=>panel('aboutPanel');$('mTroph').onclick=()=>{$('trophyBody').innerHTML=PLAY.trophyPanelHTML();panel('trophyPanel');};
$('mSet').onclick=()=>{$('settings').hidden=false;};$('mStory').onclick=()=>{$('menu').hidden=true;$('cStory').onclick();};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>panel(null));
$('nickGo').onclick=async()=>{const n=$('nickIn').value;$('nickMsg').textContent='Criando perfil...';
  try{await LB.createProfile(n);$('nickMsg').textContent='';panel(null);openMenu();startRun();}
  catch(e){$('nickMsg').textContent=e.code==='nickname_taken'?'Esse apelido já existe. Escolha outro.':e.code==='invalid_nickname'?e.message:'Sem conexão com o servidor. Seu perfil fica neste aparelho e sincroniza depois.';
    if(e.code!=='nickname_taken'&&e.code!=='invalid_nickname'){try{localStorage.setItem('aw-profile',JSON.stringify({nickname:n.trim(),secret:[...crypto.getRandomValues(new Uint8Array(24))].map(b=>b.toString(16).padStart(2,'0')).join(''),id:null,created:Date.now()}));}catch(_){}setTimeout(()=>{panel(null);startRun();},1400);}}};
$('nickSkip').onclick=()=>{panel(null);startRun(true);};
function startRun(guest){$('menu').hidden=true;CLIMA.reset();G.guest=!!guest;G.runStart=G.t;G.score=0;$('cPlay').onclick();}
// ---------- ranking ----------
let rankOff=0;
async function loadRank(off){rankOff=off;const L=$('rankList'),S=$('rankState'),me=$('rankMe');if(!off)L.innerHTML='';S.textContent='Carregando ranking...';me.textContent='';$('rankMore').hidden=true;
  if(!LB.configured()){S.textContent='Ranking global em ativação: o servidor ainda não foi conectado. Seus recordes ficam salvos neste aparelho.';me.textContent='Seu melhor: '+LB.localBest().toLocaleString('pt-BR');return;}
  try{const rows=await LB.leaderboard('livre',10,off);if(!rows.length&&!off){S.textContent='Seja o primeiro explorador a entrar para a história.';}else S.textContent='';
    L.insertAdjacentHTML('beforeend',rows.map(r=>`<li class="${r.rank<=3?'top top'+r.rank:''}"><b>${r.rank}</b><span></span><em>${Number(r.best_score).toLocaleString('pt-BR')}</em></li>`).join(''));
    [...L.querySelectorAll('li')].slice(-rows.length).forEach((li,i)=>li.querySelector('span').textContent=rows[i].nickname);
    $('rankMore').hidden=rows.length<10;
    const m=await LB.myRank('livre');me.textContent=m&&m.rank?`Você: ${m.rank}º de ${m.total} · ${Number(m.best_score).toLocaleString('pt-BR')}`:LB.profile()?'Você ainda não tem recorde no ranking.':'';}
  catch(e){S.textContent=navigator.onLine?'Não foi possível carregar o ranking agora.':'Sem conexão. Tente de novo quando estiver online.';}}
$('rankMore').onclick=()=>loadRank(rankOff+10);
// ---------- perfil ----------
function renderProfile(){const p=LB.profile();$('profNick').textContent=p?p.nickname:'Sem perfil';$('profBest').textContent=LB.localBest().toLocaleString('pt-BR');
  $('profSync').textContent=!LB.configured()?'Servidor do ranking ainda não conectado':LB.pendingCount()?`${LB.pendingCount()} resultado(s) aguardando envio`:'Tudo sincronizado';
  const c=LB.recoveryCode();$('profCode').textContent=c||'Disponível quando o perfil estiver registrado no servidor';}
$('profRestore').onclick=()=>{try{LB.restore($('profIn').value);renderProfile();$('profMsg').textContent='Perfil recuperado.';}catch(e){$('profMsg').textContent='Código inválido.';}};
// ---------- fim de partida ----------
async function endRun(reason){if(G.mode!=='game'||G.ended)return;G.ended=true;const dur=G.t-(G.runStart||0);
  $('menu').hidden=false;panel('resultPanel');$('resScore').textContent=G.score.toLocaleString('pt-BR');
  {const R=PLAY.endRun(G.score);$('resMedal').innerHTML=R.medal?`${R.medal.html}<b>Medalha ${R.medal.name}</b>`:'<b>Faça 2.000 pontos para a primeira medalha</b>';$('resMedal').classList.toggle('none',!R.medal);
   $('resStats').innerHTML=`<div class="rsRow"><span>Maior sequência <b>${R.combo}</b></span><span>Portais <b>${R.gates}</b></span><span>Desafios <b>${R.chals}</b></span></div>`+(R.earned.length?`<p class="msg">Troféus nesta partida: ${R.earned.map(([T,i])=>T.t+' '+['Bronze','Prata','Ouro'][i]).join(' · ')}</p>`:'')+(R.next?`<p class="tiny">${R.next}</p>`:'')+(R.nextMedal?`<p class="tiny">Medalha ${R.nextMedal[1]} a partir de ${R.nextMedal[0].toLocaleString('pt-BR')} pontos</p>`:'');}$('resInfo').textContent='Salvando resultado...';$('resRank').textContent='';
  if(G.guest){$('resInfo').textContent='Partida sem perfil: o resultado não entra no ranking.';return;}
  const r=await LB.finishRun({score:G.score,duration:dur,mode:'livre',stats:{mem:G.mem,rings:G.rings,pena:G.items.pena,lvl:G.lvl}});
  $('resInfo').textContent=(r.newLocalRecord?'Novo recorde pessoal! ':'Seu melhor: '+r.localBest.toLocaleString('pt-BR')+'. ')+({ok:'Enviado ao ranking global.',pendente:'Será enviado quando houver conexão.',offline:'Sem conexão: guardado para enviar depois.',sem_servidor:'Ranking global em ativação: guardado neste aparelho.',curta:'Partida curta demais para o ranking.',rate_limited:'Aguarde alguns segundos e tente de novo.'}[r.status]||'Guardado para enviar depois.');
  if(r.rank)$('resRank').textContent=`Posição global: ${r.rank}º de ${r.total}`;}
window.endRun=endRun;
$('resAgain').onclick=()=>location.reload();$('resRankBtn').onclick=()=>{panel('rankPanel');loadRank(0);};
// ---------- escolha na saída do túnel ----------
$('cStory').onclick=()=>{audio();curMusic=null;setMusic(CFG.music==='aventura'?'calma':CFG.music);G.mode='story';G.phase='free';$('choice').hidden=true;document.body.classList.remove('playing');};
$('cPlay').onclick=()=>{G.speed=Math.max(G.speed,40);G.boostT=.8;audio();curMusic=null;setMusic(CFG.music);let seen=null;try{seen=localStorage.getItem('araras-help');}catch(e){}if(!seen)showHelp();G.mode='game';G.phase='free';$('choice').hidden=true;document.body.classList.add('playing');toast(matchMedia('(pointer: coarse)').matches?'Você está no controle · joystick para voar · Asas acelera':'Você está no controle · W A S D voa · Espaço bate asa · H ajuda');};
$('toGame').onclick=()=>{if(G.phase==='free'&&G.mode==='story')$('cPlay').onclick();};
$('again').onclick=()=>location.reload();

// ---------- trilha sonora ----------
let musicNode=null,musicTimer=0,userTracks=[],userIdx=0,userAudio=null;
function stopMusic(){clearInterval(musicTimer);musicTimer=0;if(userAudio){userAudio.pause();}}
function synthTrack(kind){if(!audio())return;window.MUSICVOL=window.MUSICVOL||(()=>{const g=AC.createGain();g.gain.value=CFG.volume*.5;g.connect(AC.destination);return g;})();
  const V=window.MUSICVOL,bpm=kind==='aventura'?118:72,beat=60/bpm;let step=0;
  const prog=kind==='aventura'?[[57,60,64],[53,57,60],[48,52,55],[55,59,62]]:[[50,57,62],[46,53,58],[43,50,55],[48,55,60]];
  const n2f=n=>440*Math.pow(2,(n-69)/12);
  const tone=(f,t,d,v,type='sine')=>{const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(V);o.start(t);o.stop(t+d+.05);};
  const noise=(t,d,v,hp)=>{const b=AC.createBuffer(1,AC.sampleRate*d,AC.sampleRate),c=b.getChannelData(0);for(let i=0;i<c.length;i++)c[i]=(Math.random()*2-1)*(1-i/c.length);const s=AC.createBufferSource();s.buffer=b;const f=AC.createBiquadFilter();f.type='highpass';f.frequency.value=hp;const g=AC.createGain();g.gain.value=v;s.connect(f).connect(g).connect(V);s.start(t);};
  musicTimer=setInterval(()=>{const t=AC.currentTime+.05;const ch=prog[Math.floor(step/16)%4];
    if(kind==='aventura'){
      if(step%4===0){const o=AC.createOscillator(),g=AC.createGain();o.frequency.setValueAtTime(140,t);o.frequency.exponentialRampToValueAtTime(42,t+.18);g.gain.setValueAtTime(.55,t);g.gain.exponentialRampToValueAtTime(.001,t+.25);o.connect(g).connect(V);o.start(t);o.stop(t+.3);}
      if(step%8===4)noise(t,.18,.25,1200);if(step%2===1)noise(t,.05,.08,7000);
      if(step%2===0)tone(n2f(ch[0]-12),t,beat*.45,.18,'sawtooth');
      tone(n2f(ch[(step*2)%3]+12),t,beat*.4,.06,'triangle');
      if(step%16===0)ch.forEach(n=>tone(n2f(n),t,beat*16,.035,'sawtooth'));
    } else {
      if(step%16===0)ch.forEach(n=>tone(n2f(n),t,beat*18,.05,'sine'));
      if(step%4===0&&Math.random()<.7)tone(n2f(ch[Math.floor(Math.random()*3)]+24),t,beat*3,.04,'triangle');}
    step++;},beat/4*1000*(kind==='aventura'?1:2));}
function playUser(){if(!userTracks.length)return;if(!userAudio){userAudio=new Audio();userAudio.addEventListener('ended',()=>{userIdx=(userIdx+1)%userTracks.length;playUser();});}
  userAudio.src=URL.createObjectURL(userTracks[userIdx]);userAudio.volume=CFG.volume;userAudio.play().catch(()=>{});toast('Tocando · '+userTracks[userIdx].name.replace(/\.[^.]+$/,''));}
let curMusic=null;function setMusic(kind){if(kind===curMusic&&(musicTimer||(userAudio&&!userAudio.paused)))return;curMusic=kind;stopMusic();if(!G||G.phase==='tunnel'&&!AC)return;
  if(kind==='aventura'||kind==='calma')synthTrack(kind);else if(kind==='playlist'){if(userTracks.length)playUser();}}
window.setMusic=setMusic;
// ---------- layout dos botões de toque ----------
const TBTN=['joy','bFlap','bDive','bRoll','bBoost'];
function applyLayout(){for(const id of TBTN){const e=$(id);if(!e)continue;e.style.opacity=CFG.btnAlpha;e.style.scale=CFG.btnScale;const L=CFG.layout&&CFG.layout[id];
  if(L){e.style.left=L.x*100+'%';e.style.top=L.y*100+'%';e.style.right='auto';e.style.bottom='auto';e.style.transform='translate(-50%,-50%)';}else{e.style.left=e.style.top=e.style.right=e.style.bottom=e.style.transform='';}}}
function startLayoutEdit(){document.body.classList.add('editing','playing');$('editBar').hidden=false;
  for(const id of TBTN){const e=$(id);e.hidden=false;e.onpointerdown=ev=>{ev.preventDefault();ev.stopPropagation();e.setPointerCapture(ev.pointerId);
    const mv=m=>{CFG.layout=CFG.layout||{};CFG.layout[id]={x:Math.min(.95,Math.max(.05,m.clientX/innerWidth)),y:Math.min(.95,Math.max(.1,m.clientY/innerHeight))};applyLayout();};
    e.onpointermove=mv;e.onpointerup=()=>{e.onpointermove=null;saveCfg();};};}}
function endLayoutEdit(){document.body.classList.remove('editing');$('editBar').hidden=true;for(const id of TBTN){const e=$(id);e.onpointerdown=null;}location.reload();}
$('editDone').onclick=endLayoutEdit;$('editReset').onclick=()=>{CFG.layout={};saveCfg();};
// ---------- como jogar ----------
function showHelp(){$('help').hidden=false;}
$('helpBtn').onclick=showHelp;$('helpClose').onclick=()=>{$('help').hidden=true;try{localStorage.setItem('araras-help','1');}catch(e){}};
addEventListener('keydown',e=>{if(e.code==='KeyH')$('help').hidden=!$('help').hidden;});
function confirmRestart(){const b=$('restartGame');if(b.dataset.arm){return true;}b.dataset.arm='1';b.textContent='Toque de novo para recomeçar';setTimeout(()=>{delete b.dataset.arm;b.textContent='Recomeçar o voo';},3000);return false;}
// ---------- painel de configurações ----------
const F=(k,l,a,b,st)=>`<label class="rg">${l}<output data-o="${k}"></output><input type="range" data-k="${k}" min="${a}" max="${b}" step="${st}"></label>`;
const T=(k,l)=>`<label class="tg"><input type="checkbox" data-t="${k}">${l}</label>`;
const SEG=(title,attr,opts)=>`<div class="seg"><span>${title}</span>${opts.map(([k,l])=>`<button data-${attr}="${k}">${l}</button>`).join('')}</div>`;
$('setBody').innerHTML=`<div class="tabs">${[['jogo','Jogo'],['visual','Visual'],['hud','HUD'],['som','Som']].map(([k,l],i)=>`<button data-tab="${k}" class="${i?'':'on'}">${l}</button>`).join('')}</div>
<div class="pane on" data-pane="jogo"><button id="endRunBtn">Encerrar partida e salvar recorde (P)</button>${SEG('Dificuldade','diff',[['facil','Fácil'],['normal','Normal'],['dificil','Difícil']])}${F('sens','Sensibilidade da curva',.4,1.8,.05)}${T('autoFlap','Asas automáticas (você só direciona)')}${T('joyFree','Joystick onde o dedo encostar (toque)')}${T('invert','Inverter subir/descer')}${T('friends','Araras companheiras (lembranças)')}<button id="restartGame" class="glass">Recomeçar o voo</button><button id="setReset" class="glass">Restaurar padrão</button></div>
<div class="pane" data-pane="visual">${SEG('Hora do dia','theme',[['auto','Passa sozinho'],['amanhecer','Amanhecer'],['dia','Dia'],['por','Pôr do sol'],['noite','Noite']])}${T('rainAuto','Chuva e tempestade de vez em quando')}${F('camDist','Distância da câmera',.3,1.8,.01)}${F('camHeight','Altura da câmera',-.2,.9,.01)}${F('camSens','Velocidade de girar a câmera',.4,2,.05)}${F('camReturn','Câmera volta para trás após (s)',1,8,.5)}${F('camTilt','Inclinação da câmera nas curvas',0,1.5,.05)}${F('fov','Lente (FOV)',40,80,1)}${F('quality','Qualidade (resolução)',.6,2,.1)}${SEG('Efeitos de cinema','fx',[['cinema','Cinema'],['leve','Leve'],['off','Desligado']])}</div>
<div class="pane" data-pane="hud">${T('hudMap','Minimapa')}${T('hudQuest','Missão e itens')}${T('hudArrow','Seta de direção')}${F('btnScale','Tamanho dos botões (toque)',.7,1.5,.05)}${F('btnAlpha','Transparência dos botões',.3,1,.05)}<button id="editLayout" class="glass">Editar posição dos botões (toque)</button></div>
<div class="pane" data-pane="som">${SEG('Música','music',[['calma','Calma'],['aventura','Aventura'],['playlist','Minha playlist'],['off','Sem música']])}<label class="file">Escolher músicas do aparelho<input type="file" id="musicFiles" accept="audio/*" multiple></label>${F('volume','Volume da música',0,1,.05)}${T('sound','Efeitos sonoros')}${F('sfx','Volume dos efeitos',0,1,.05)}</div>`;
function syncCfg(){document.querySelectorAll('[data-theme]').forEach(b=>b.ariaPressed=String(b.dataset.theme===CFG.theme));document.querySelectorAll('[data-diff]').forEach(b=>b.ariaPressed=String(b.dataset.diff===CFG.difficulty));document.querySelectorAll('[data-music]').forEach(b=>b.ariaPressed=String(b.dataset.music===CFG.music));document.querySelectorAll('[data-fx]').forEach(b=>b.ariaPressed=String(b.dataset.fx===(CFG.fx||'cinema')));document.querySelectorAll('#setBody [data-k]').forEach(i=>{i.value=CFG[i.dataset.k];document.querySelector(`[data-o="${i.dataset.k}"]`).textContent=(+CFG[i.dataset.k]).toFixed(i.step<1?2:0);});document.querySelectorAll('#setBody [data-t]').forEach(i=>i.checked=!!CFG[i.dataset.t]);}
window.syncCfg=syncCfg;
$('setBody').addEventListener('input',e=>{const t=e.target;if(t.dataset.k)CFG[t.dataset.k]=+t.value;if(t.dataset.t)CFG[t.dataset.t]=t.checked;saveCfg();syncCfg();});
$('setBody').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.tab){document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('on',x===b));document.querySelectorAll('[data-pane]').forEach(p=>p.classList.toggle('on',p.dataset.pane===b.dataset.tab));return;}if(b.dataset.theme){CFG.theme=b.dataset.theme;saveCfg();syncCfg();return;}if(b.dataset.fx){CFG.fx=b.dataset.fx;saveCfg();syncCfg();return;}if(b.dataset.diff){CFG.difficulty=b.dataset.diff;saveCfg();syncCfg();}
  if(b.dataset.music){audio();curMusic=null;CFG.music=b.dataset.music;saveCfg();syncCfg();if(CFG.music==='playlist'&&!userTracks.length)$('musicFiles').click();}
  if(b.id==='editLayout'){$('settings').hidden=true;startLayoutEdit();}});
$('musicFiles').onchange=e=>{userTracks=[...e.target.files];userIdx=0;CFG.music='playlist';curMusic=null;saveCfg();syncCfg();audio();setMusic('playlist');};
$('restartGame').onclick=()=>{if(confirmRestart()){location.reload();}};
$('endRunBtn').onclick=()=>{$('settings').hidden=true;endRun('manual');};
$('setReset').onclick=()=>{Object.assign(CFG,CFG_DEF);saveCfg();syncCfg();};
$('exitBtn').onclick=()=>{try{parent.postMessage({araras:'exit'},location.origin);}catch(e){}};if(window.parent===window)$('exitBtn').hidden=true;
$('gear').onclick=()=>{$('values').hidden=true;$('settings').hidden=!$('settings').hidden;};
$('valBtn').onclick=()=>{$('settings').hidden=true;$('values').hidden=!$('values').hidden;};
$('minimap').onclick=()=>toggleMap();big.addEventListener('wheel',e=>{e.preventDefault();mapZoom=Math.min(4,Math.max(1,mapZoom*(1-e.deltaY*.0015)));drawBig();},{passive:false});$('mapZoomIn').onclick=e=>{e.stopPropagation();mapZoom=Math.min(4,mapZoom*1.5);drawBig();};$('mapZoomOut').onclick=e=>{e.stopPropagation();mapZoom=Math.max(1,mapZoom/1.5);drawBig();};$('bigmap').onclick=e=>{if(e.target.id==='bigmap')toggleMap();};big.addEventListener('click',e=>{ATLAS.pickBig(big,e,mapZoom,toMM(G.pos));drawBig();});$('mapClear').onclick=e=>{e.stopPropagation();ATLAS.setMark(null);drawBig();};
// tempo e clima: o dia passa sozinho e o clima acompanha (chuva, tempestade com raios e rajadas à noite)
const CLIMA=createClima({world,post,birdLight,scene,cam,G,CFG,toast,chime,audio,$,height,
  onHit(){combo=0;if(G.mode==='game'){G.score=Math.max(0,G.score-25);floatScore('RAIO! −25','#bfe0ff');}toast('Raio perto! Segura firme');},
  onStorm(k,hits){if(k!=='end')return;if(G.mode==='game'){const b=Math.round(150*dif().score*(hits?1:2));G.score+=b;floatScore((hits?'TEMPESTADE VENCIDA +':'SEM NENHUM RAIO +')+b,'#bfe0ff');pop('score');}
    chime([392,494,587,784],.9,.05,'triangle');toast('A tempestade passou');}});
window.CLIMA=CLIMA;
syncCfg();applyCfg();initCourses();
