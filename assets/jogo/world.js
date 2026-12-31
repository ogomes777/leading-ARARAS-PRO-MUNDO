// Mundo livre do Araras World: céu com temas, terreno com vale, lagos e cachoeira, água, floresta tropical,
// coqueiros e buritis, nuvens, chuva e túnel de videiras em curva.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createPH} from './ph.js?v=0916';
import {planSponsors} from './patrocinio.js?v=0916';
import {buildFlora} from './flora.js?v=0916';

// ---------- ruído determinístico ----------
const H=(x,y)=>{let h=Math.sin(x*127.1+y*311.7)*43758.5453;return h-Math.floor(h);};
function vnoise(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);
  const a=H(ix,iy),b=H(ix+1,iy),c=H(ix,iy+1),d=H(ix+1,iy+1);return a+(b-a)*ux+(c-a)*uy+(a-b-c+d)*ux*uy;}
export function fbm(x,y,o=5){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*vnoise(x*f,y*f);f*=2.03;a*=.5;}return s;}
const ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};

export const SUN=new THREE.Vector3(0,.06,1).normalize();
// mapa quadrado de 9,4 km: o mundo verde original (7 km, centro z=600) + serras dos lados + o Reino do Gelo ao norte
export const WORLD={size:9400,cz:1600,play:4500,green:7000,gcz:600,volc:{x:3150,z:-1500,r:1050,h:800,cr:120},inVolc(x,z,k=.92){const V=this.volc;return Math.hypot(x-V.x,z-V.z)<V.r*k;},ice:{z0:3500,z1:4300,lake:{x:-250,z:4950,r:520}},water:0,edgeD(x,z){const a=Math.abs(x),b=Math.abs(z-1600);return Math.pow(Math.pow(a,8)+Math.pow(b,8),1/8);},
  riverX:z=>Math.sin(z*.0011)*520+Math.sin(z*.0031+1.3)*130,
  bar:new THREE.Vector3(),tunnelStart:new THREE.Vector3(0,420,-2600),tunnelLen:150,deck:[235,300],
  lakes:[{x:700,z:-300,r:230},{x:-1150,z:-900,r:260},{x:1400,z:850,r:220},{x:-600,z:1450,r:240},{x:250,z:-1650,r:300},{x:-1500,z:400,r:200}],
  mesa:{x:1180,z:-300,r:230,top:190},plunge:{x:924,z:-300,r:30},channel:{z:-300,x0:-150,x1:700,w:34},
  // túnel em curva: centro e direção em função da distância percorrida
  tunnelPath(s,out={p:new THREE.Vector3(),t:new THREE.Vector3()}){const T0=WORLD.tunnelStart;
    out.p.set(T0.x+Math.sin(s*.03)*9,T0.y+Math.sin(s*.021+.6)*3.5,T0.z+s);
    out.t.set(Math.cos(s*.03)*.27,Math.cos(s*.021+.6)*.0735,1).normalize();return out;}};
export function height(x,z){
  let h=fbm(x*.0009,z*.0009,5)*260-60;              // colinas
  h+=Math.pow(Math.max(0,fbm(x*.0004+7,z*.0004+3,3)-.45),2)*1400; // serras ao fundo
  {const pm=vnoise(x*.00055+11.3,z*.00055-4.1);if(pm>.48){                   // W1 · picos com mata
    const r=1-Math.abs(2*fbm(x*.0021+3.7,z*.0021+9.2,3)-.9),k=ss(.48,.7,pm);
    const b=WORLD.bar,M=WORLD.mesa,keep=ss(520,900,Math.hypot(x,z+2480))*ss(330,650,Math.hypot(x-b.x,z-b.z))*ss(M.r*1.3,M.r*2.2,Math.hypot(x-M.x,z-M.z));
    if(keep>0)h+=Math.pow(Math.max(0,r),3.2)*560*k*keep+r*k*keep*40;}}
  const d=Math.abs(x-WORLD.riverX(z));
  const s=ss(35,295,d);h=-9+(h+9)*s;               // vale do rio
  const M=WORLD.mesa,dm=Math.hypot(x-M.x,z-M.z);h=Math.max(h,h+(M.top-h)*ss(M.r*1.07,M.r*.95,dm)); // mesa da cachoeira
  {const C=WORLD.channel,cx=WORLD.riverX(C.z);if(x>Math.min(cx,C.x0)-40&&x<C.x1){const k=ss(C.w*1.8,C.w*.5,Math.abs(z-C.z-Math.sin(x*.01)*18));if(k>0)h=h+(-9-h)*k;}}
  {const P=WORLD.plunge;if(x<P.x+20&&Math.abs(z-P.z)<80){   // poço ao pé da cachoeira e riacho até a lagoa
    const k=ss(P.r*1.5,P.r*.55,Math.hypot((x-P.x)*1.15,z-P.z))*ss(P.x+20,P.x+8,x);if(k>0)h=h+(-10-h)*k;
    if(x>P.x-120&&x<P.x){const k2=ss(15,5,Math.abs(z-P.z-Math.sin(x*.05)*6));if(k2>0)h=h+(-6-h)*k2;}}}
  for(const L of WORLD.lakes){const dl=Math.hypot(x-L.x,z-L.z);const k=ss(L.r*1.25,L.r*.6,dl);if(k>0)h=h+(-12-h)*k;} // lagos
  const b=WORLD.bar,db=Math.hypot(x-b.x,z-b.z);       // clareira plana do bar
  if(db<140){const k=ss(70,140,db);h=b.y+(h-b.y)*k;}
  {const ax=Math.abs(x);if(ax>2900){const k=ss(2900,3900,ax),rid=1-Math.abs(2*fbm(x*.0011-4,z*.0011+8,4)-1);h+=k*(Math.pow(rid,2.2)*820+160);}}   // serras dos lados
  {const V=WORLD.volc,dv=Math.hypot(x-V.x,z-V.z);if(dv<V.r*1.08){   // Vulcão: cone de lava com sulcos e cratera funda no topo
    const a=Math.atan2(z-V.z,x-V.x),f=Math.max(0,1-dv/V.r),gul=1-.06*Math.abs(Math.sin(a*11+fbm(x*.004,z*.004,2)*4))*ss(V.cr,V.r*.75,dv);
    let cone=V.h*Math.pow(f,1.32)*gul+fbm(x*.01+5,z*.01,2)*18*f;const rim=V.h*Math.pow(1-V.cr/V.r,1.32);
    if(dv<V.cr*1.25){const kr=ss(V.cr*1.25,V.cr*.85,dv);cone=cone+(rim+6-cone)*kr;}
    if(dv<V.cr){cone=rim-170*ss(V.cr,V.cr*.45,dv);}
    const kk=Math.max(h-cone,0)/60;h=Math.max(h,cone)+(kk<1?(1-kk)*(1-kk)*15:0);}}
  if(z>WORLD.ice.z0-200){const I=WORLD.ice,k=ss(I.z0-200,I.z1,z);   // Reino do Gelo: planalto gelado com cristas, rio e lago congelados
    const rid=1-Math.abs(2*fbm(x*.0024+31,z*.0024-12,4)-1),ice=40+fbm(x*.0012+9,z*.0012,3)*140+Math.pow(rid,3)*260;
    h=h+(Math.max(h*.55,ice)-h)*k;h=Math.max(h,2.6*k-9*(1-k));
    const dl=Math.hypot(x-I.lake.x,z-I.lake.z),kl=ss(I.lake.r*1.2,I.lake.r*.85,dl);if(kl>0)h=h+(2.6-h)*kl;
    const dr=Math.abs(x-WORLD.riverX(z));if(dr<70){const kr=ss(70,30,dr)*k;h=h+(2.6-h)*kr;}}
  {const e=WORLD.edgeD(x,z);if(e>WORLD.play-80){   // borda do mapa: paredão de serras em volta do quadrado jogável
    const k=ss(WORLD.play-80,WORLD.play+420,e),rid=1-Math.abs(2*fbm(x*.0016+21,z*.0016-7,4)-1);
    h=Math.max(h,h+(Math.max(h,0)*.2+880+Math.pow(rid,1.6)*620+fbm(x*.006,z*.006,3)*120-h)*k);}}
  return h;
}
{const z=1700;WORLD.bar.set(WORLD.riverX(z)+190,0,z);WORLD.bar.y=Math.max(14,height(WORLD.bar.x,WORLD.bar.z)+0);}
// ---------- trilhas dentro da mata: corredores livres com paredes de árvores, penas e impulsos ----------
// cada trilha acompanha o rio a uma distância fixa, com curvas; 'buriti' é a vereda da Floresta dos Buritis
WORLD.corridors=[{id:'sul',name:'Trilha da Mata do Sul',off:-300,z0:-1600,z1:-920},{id:'buriti',name:'Vereda dos Buritis',off:-560,z0:0,z1:700,palm:true},
  {id:'leste',name:'Trilha da Beira-Rio',off:240,z0:100,z1:800},{id:'cerrado',name:'Trilha do Cerradão',off:300,z0:-1300,z1:-640},{id:'norte',name:'Trilha do Norte',off:660,z0:1400,z1:2080},
  {id:'patrocinio',name:'Alameda dos Patrocinadores',z0:1560,z1:2340,fx:z=>2150+Math.sin(z*.004)*24,wall:46,clear:28},
  {id:'gelo',name:'Caminho dos Arcos de Gelo',z0:3720,z1:5520,fx:z=>WORLD.riverX(z)+Math.sin(z*.003)*40,ice:true}];
{const M=WORLD.mesa;let fx=0;for(let x=M.x-M.r*1.4;x<M.x;x+=2){if(height(x,M.z)>M.top*.5){fx=x;break;}}WORLD.fallX=fx;WORLD.fallTop=height(fx+18,M.z);
 WORLD.fallFront=y=>{const d=Math.max(0,WORLD.fallTop+1.2-y);return fx+18-(2.4*Math.sqrt(d)+d*.02);};}   // x da face da água na altura y   // borda da cachoeira
for(const C of WORLD.corridors){C.x=C.fx||(z=>WORLD.riverX(z)+C.off+Math.sin(z*.006)*60);C.len=C.z1-C.z0;}
planSponsors(WORLD,height);   // outdoors: posições fixas (a mata abre clareira em volta)
// distância (perpendicular, aproximada) até o eixo da trilha mais próxima; Infinity fora das trilhas
WORLD.corrD=(x,z)=>{let best=Infinity;for(const C of WORLD.corridors){if(z<C.z0-30||z>C.z1+30)continue;const dx=(C.x(z+1)-C.x(z-1))/2;const d=Math.abs(x-C.x(z))/Math.sqrt(1+dx*dx)-(C.clear||0);if(d<best)best=d;}return best;};

// ---------- temas de céu ----------
export const THEMES={
  amanhecer:{sun:[0,.06,1],g:[[1,.66,.34],[1,.55,.52],[.86,.52,.72],[.30,.36,.78],[.14,.20,.58]],glow:[1,.72,.4],cl:[1,.66,.66],cl2:[1,.80,.52],cd:[.58,.46,.66],fog:[.86,.62,.62],
    sunL:[0xffc89a,2.2],hemi:[0xd8c0e8,0x4a5a30,1.7],exp:1.05,night:0,under:[.95,.70,.72]},
  dia:{sun:[.35,.75,.55],g:[[.86,.92,1],[.72,.84,1],[.48,.68,.98],[.28,.50,.93],[.13,.32,.82]],glow:[1,.95,.82],cl:[1,1,1],cl2:[1,.98,.92],cd:[.62,.68,.80],fog:[.76,.84,.95],
    sunL:[0xfff3e0,2.6],hemi:[0xcfe3ff,0x50603a,1.9],exp:1.1,night:0,under:[.80,.86,.95]},
  por:{sun:[-.15,.035,1],g:[[1,.62,.30],[.98,.55,.40],[.80,.50,.58],[.40,.42,.70],[.16,.22,.50]],glow:[1,.58,.25],cl:[1,.62,.45],cl2:[1,.78,.45],cd:[.48,.38,.52],fog:[.86,.60,.52],
    sunL:[0xffaa66,2.1],hemi:[0xe8b8c0,0x40342a,1.5],exp:1.05,night:0,under:[.85,.45,.42]},
  noite:{sun:[.35,.42,.84],g:[[.10,.16,.34],[.07,.13,.30],[.05,.10,.25],[.03,.07,.19],[.015,.03,.11]],glow:[.55,.65,1],cl:[.30,.36,.52],cl2:[.34,.40,.56],cd:[.07,.09,.16],fog:[.06,.09,.18],
    sunL:[0xaec4ff,.7],hemi:[0x6a7cc0,0x141c28,.85],exp:1.15,night:1,under:[.08,.11,.22]}};

// ciclo do dia: mistura dois temas (cores, luz, névoa e sol) para a passagem contínua do tempo
export function mixTheme(A,B,f){const L=(a,b)=>Array.isArray(a)?a.map((v,i)=>L(v,b[i])):typeof a==='number'&&a>0xffff&&b>0xffff?new THREE.Color(a).lerp(new THREE.Color(b),f).getHex():typeof a==='number'?a+(b-a)*f:a;
  const o={};for(const k in A)o[k]=L(A[k],B[k]);return o;}
const PANO=`
uniform sampler2D uPano; uniform vec3 uSun,uG0,uG1,uG2,uG3,uG4,uGlow,uCl,uCl2,uCd,uUnder; uniform float uNight,uRain,uTime,uFlash;
vec3 pano(vec3 r){float u=atan(r.x,r.z+1e-4)/6.28318+.1477+uTime*.0006;float el=min(1.5707,asin(clamp(r.y,-1.,1.))+.19);
  float v=(1.5708-el)/(3.14159*.53);return pow(texture2D(uPano,vec2(fract(u),clamp(v,0.,.995))).rgb,vec3(1.12));}
float hsh(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}
vec3 skyColor(vec3 r){
  float mu=dot(r,uSun),d=acos(clamp(mu,-1.,1.)),y=max(r.y,0.),sw=pow(max(mu,0.),4.);
  vec3 g=mix(uG0,uG1,smoothstep(.0,.08,y));g=mix(g,uG2,smoothstep(.06,.22,y));g=mix(g,uG3,smoothstep(.18,.55,y));g=mix(g,uG4,smoothstep(.5,1.,y));
  g=mix(g,uGlow,sw*smoothstep(.35,0.,y)*.8*(1.-uNight*.7));
  vec3 p=pano(vec3(r.x,max(r.y,.0),r.z));float pl=dot(p,vec3(.299,.587,.114)),pb=p.b-p.r;
  float cm=smoothstep(.30,.62,pl)*(1.-smoothstep(.16,.42,pb))*smoothstep(-.005,.03,r.y)*(1.-smoothstep(.62,.9,r.y));
  vec3 cl=mix(uCd*(.6+.6*pl),mix(uCl,uCl2,sw)*(.75+.5*pl),smoothstep(.45,.85,pl));
  vec3 c=mix(g,cl,cm*(.92+uRain*.08));
  if(uNight>0.){vec3 q=floor(r*420.);float st=step(.9965,hsh(q))*smoothstep(.05,.3,r.y)*(1.-cm);c+=vec3(.9,.95,1.)*st*uNight*(.6+.4*sin(uTime*3.+hsh(q)*40.));}
  if(uNight>0.){float md=acos(clamp(dot(r,uSun),-1.,1.));c=mix(c,vec3(.95,.97,1.),smoothstep(.03,.026,md)*uNight);c+=vec3(.5,.6,.9)*exp(-md*14.)*.25*uNight;}
  vec3 under=mix(uUnder,uUnder*.6,smoothstep(-.02,-.5,r.y));c=mix(c,under,smoothstep(.0,-.06,r.y));
  float k=1.-uNight*.75;
  c+=uGlow*(exp(-d*3.)*.25+exp(-d*11.)*.5)*k+vec3(1.,.93,.8)*exp(-d*45.)*1.2*k+vec3(1.,.98,.92)*exp(-d*160.)*2.5*k;
  c=mix(c,vec3(dot(c,vec3(.33)))*.62,uRain*.45);
  c+=vec3(.75,.8,1.)*uFlash*(.35+.65*cm);
  return c;}
vec3 grade(vec3 c){c=1.-exp(-c*1.7);c=pow(c,vec3(1.04));return mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.14);}
`;
export const FOG=new THREE.Color().setRGB(.86,.62,.62,THREE.SRGBColorSpace);

export function buildWorld(R,scene){
  const an=R.capabilities.getMaxAnisotropy();const MOB=matchMedia('(pointer: coarse)').matches;
  const big=R.capabilities.maxTextureSize>=8192&&!MOB;
  const pano=new THREE.TextureLoader().load(big?(window.IN_SITE?'../sky-8k.jpg':'sky-8k.jpg'):'sky-pano.jpg');pano.colorSpace=THREE.NoColorSpace;
  const V3=a=>new THREE.Vector3(...a);
  const shared={uPano:{value:pano},uSun:{value:SUN},uTime:{value:0},uWind:{value:1},uCam:{value:new THREE.Vector3()},uNight:{value:0},uRain:{value:0},uFlash:{value:0},
    uG0:{value:new THREE.Vector3()},uG1:{value:new THREE.Vector3()},uG2:{value:new THREE.Vector3()},uG3:{value:new THREE.Vector3()},uG4:{value:new THREE.Vector3()},
    uGlow:{value:new THREE.Vector3()},uCl:{value:new THREE.Vector3()},uCl2:{value:new THREE.Vector3()},uCd:{value:new THREE.Vector3()},uUnder:{value:new THREE.Vector3()},uFog:{value:new THREE.Vector3(.86,.62,.62)}};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(11000,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,toneMapped:false,fog:false,uniforms:shared,
    vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader:PANO+'varying vec3 vD;void main(){gl_FragColor=vec4(grade(skyColor(normalize(vD))),1.);}'}));
  sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
  scene.fog=new THREE.FogExp2(FOG.clone(),.00019);
  const sun=new THREE.DirectionalLight(0xffc89a,2.2);scene.add(sun);
  const hemi=new THREE.HemisphereLight(0xd8c0e8,0x4a5a30,1.7);scene.add(hemi);
  const fill=new THREE.DirectionalLight(0xffd6c0,.9);fill.position.set(-600,900,-2500);scene.add(fill);
  let PH=null,themeName='amanhecer';
  let impK=null;
  function setTheme(name){applyTheme(THEMES[name]||THEMES.amanhecer,name);}
  // T pode ser um tema puro ou a mistura de dois (ciclo do dia); ph = tema mais próximo, para o céu HDR de ambiente
  let iceK=0,lastTh=null;
  function setIce(k){if(Math.abs(k-iceK)<.02&&!(k===0&&iceK>0))return;iceK=k;if(lastTh)applyTheme(...lastTh);}   // Reino do Gelo: neblina branca-azulada e luz refletida da neve
  function applyTheme(T,ph,ik){lastTh=[T,ph,ik];if(ph&&ph!==themeName){themeName=ph;PH&&PH.setTheme(ph);}if(ik!=null&&PH&&PH.setImpK){impK=ik;PH.setImpK(ik);}SUN.set(...T.sun).normalize();
    ['uG0','uG1','uG2','uG3','uG4'].forEach((k,i)=>shared[k].value.set(...T.g[i]));shared.uGlow.value.set(...T.glow);shared.uCl.value.set(...T.cl);shared.uCl2.value.set(...T.cl2);shared.uCd.value.set(...T.cd);
    const IF=[.56+.06*(1-T.night),.68+.06*(1-T.night),.86],fg=iceK>0?T.fog.map((v,i)=>v+(IF[i]*(1-T.night*.75)-v)*iceK*.85):T.fog;
    shared.uUnder.value.set(...T.under);shared.uFog.value.set(...fg);shared.uNight.value=T.night;
    scene.fog.color.setRGB(...fg,THREE.SRGBColorSpace);scene.fog.density=.00019*(1-iceK*.25);sun.color.setHex(T.sunL[0]);sun.intensity=T.sunL[1];sun.position.copy(SUN).multiplyScalar(3000).add(new THREE.Vector3(0,900,0));
    hemi.color.setHex(T.hemi[0]);hemi.groundColor.setHex(T.hemi[1]);if(iceK>0)hemi.groundColor.lerp(new THREE.Color(0xc8dcf0),iceK*.7);hemi.intensity=T.hemi[2];fill.intensity=.9-.75*T.night;R.toneMappingExposure=T.exp;}
  themeName='';setTheme('amanhecer');

  // ---------- terreno com textura aérea real de grama e pedra (Poly Haven, CC0) ----------
  const N=MOB?260:430,S=WORLD.size,SG=WORLD.green,CZ=WORLD.cz;const tg=new THREE.PlaneGeometry(S,S,N,N);tg.rotateX(-Math.PI/2);
  const snowA=new Float32Array(tg.attributes.position.count*2);   // [neve, gelo] por vértice
  const pos=tg.attributes.position,col=new Float32Array(pos.count*3);const c=new THREE.Color();
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i)+CZ;const h=height(x,z);pos.setY(i,h);pos.setZ(i,z);
    {const nn=fbm(x*.01+2,z*.01,2),north=ss(WORLD.ice.z0-450+nn*200,WORLD.ice.z0+150,z),alt=ss(500,600,h+nn*60)*ss(WORLD.volc.r*.95,WORLD.volc.r*1.25,Math.hypot(x-WORLD.volc.x,z-WORLD.volc.z));snowA[i*2]=Math.max(north,alt);snowA[i*2+1]=z>WORLD.ice.z0-300&&h<3.2?ss(WORLD.ice.z0-300,WORLD.ice.z0,z):0;}
    const n=fbm(x*.008,z*.008,3);
    if(h<1.5)c.setRGB(.80,.74,.60);else if(h>520)c.setRGB(.93+n*.05,.95+n*.04,.98);else if(h>410)c.setRGB(.58+n*.12,.55+n*.1,.50+n*.08);
    else if(h>110&&Math.hypot(x-WORLD.mesa.x,z-WORLD.mesa.z)<WORLD.mesa.r*1.25)c.setRGB(.78,.68,.55);
    else c.setRGB(.42+n*.25,.78+n*.2,.30+n*.12);
    {const V=WORLD.volc,dv=Math.hypot(x-V.x,z-V.z);if(dv<V.r*1.1){const k=ss(V.r*1.1,V.r*.62,dv),ash=ss(V.r*.45,V.r*.15,dv);c.lerp(new THREE.Color(.17+n*.06+ash*.16,.15+n*.05+ash*.14,.14+n*.05+ash*.13),k);}}
    col.set([c.r,c.g,c.b],i*3);}
  tg.setAttribute('color',new THREE.BufferAttribute(col,3));tg.setAttribute('aSnow',new THREE.BufferAttribute(snowA,2));tg.computeVertexNormals();
  {const nr=tg.attributes.normal;for(let i=0;i<pos.count;i++){const st=1-nr.getY(i);if(st>.22){const k=Math.min(1,(st-.22)/.25),n=fbm(pos.getX(i)*.05,pos.getZ(i)*.05,2);
    col[i*3]+=(.62+n*.15-col[i*3])*k;col[i*3+1]+=(.52+n*.12-col[i*3+1])*k;col[i*3+2]+=(.42+n*.1-col[i*3+2])*k;}}tg.attributes.color.needsUpdate=true;}
  const TL=new THREE.TextureLoader();
  const tx=(f,rep)=>{const t=TL.load(f);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=an;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);}return t;};
  const grassT=tx('grass.jpg',300);
  const tMat=new THREE.MeshStandardMaterial({vertexColors:true,map:grassT,roughness:.95});
  // Poly Haven · cliff_side (encostas) e rocky_terrain (cumes); só entram quando as duas texturas chegam
  const rockU={uCliff:{value:null},uRocky:{value:null},uRockOn:{value:0}};
  if(!(MOB&&((navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4))){const q=MOB?512:1024;let n=0;const ok=()=>{if(++n===2)rockU.uRockOn.value=1;};
   for(const [k,f] of [['uCliff','cliff_diff'],['uRocky','rocky_diff']])TL.load(`ph/${f}_${q}.jpg?v=1`,t=>{t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=an;rockU[k].value=t;ok();});}
  // lava: lago na cratera e três rios que descem o cone, crosta escura rachada com brasa por baixo
  const VV=WORLD.volc,f1=v=>v.toFixed(1);
  const LAVA_GLSL=`float lavaK(vec2 p){vec2 q=p-vec2(${f1(VV.x)},${f1(VV.z)});float d=length(q);if(d>${f1(VV.r*.82)})return 0.;float a=atan(q.y,q.x),L=smoothstep(${f1(VV.cr*.8)},${f1(VV.cr*.55)},d);
    for(int i=0;i<3;i++){float a0=2.3+float(i)*.85;float da=a-a0-sin(d*.011+float(i)*1.7)*.32;da=atan(sin(da),cos(da));float w=(15.+d*.04)/max(d,1.);
      L=max(L,smoothstep(w,w*.3,abs(da))*smoothstep(${f1(VV.r*.82)},${f1(VV.r*.45)},d)*smoothstep(${f1(VV.cr*1.05)},${f1(VV.cr*1.5)},d));}return L;}
    float lavaGlow(vec2 p,float t){vec2 s=p*.09;float c=abs(sin(s.x*3.3+sin(s.y*2.6+t*.25)*2.1)*sin(s.y*3.1+sin(s.x*2.2-t*.2)*2.3));return smoothstep(.3,0.,c);}`;
  tMat.onBeforeCompile=sh=>{sh.uniforms.uTime=shared.uTime;sh.uniforms.uNight=shared.uNight;Object.assign(sh.uniforms,rockU);
    sh.vertexShader='attribute vec2 aSnow;varying vec2 vSnow;varying vec3 vCW;varying vec3 vWN;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCW=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normal;vSnow=aSnow;');
    // C5 · cáusticas: luz dançando no fundo raso do rio e dos lagos
    sh.fragmentShader='varying vec2 vSnow;varying vec3 vCW;varying vec3 vWN;uniform float uTime,uNight,uRockOn;uniform sampler2D uCliff,uRocky;\n'+LAVA_GLSL+'\nfloat cauL(vec2 p,float t){vec2 q=p+vec2(sin(p.y*.9+t),cos(p.x*.8-t*.9))*.8;float v=sin(q.x*1.7)+sin(q.y*1.9)+sin((q.x+q.y)*1.3+t);return exp(-v*v*7.);}float cau(vec2 p){return cauL(p,uTime*.6)*.6+cauL(p*1.37+3.,uTime*.75)*.5;}\n'+sh.fragmentShader;
    sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{float lk=lavaK(vCW.xz);if(lk>.01){float gl=lavaGlow(vCW.xz,uTime);totalEmissiveRadiance+=vec3(1.,.3,.04)*lk*(.35+gl*2.4)*(.85+.15*sin(uTime*1.7+vCW.x*.02));}}\nif(vSnow.y>.01){totalEmissiveRadiance+=vec3(.06,.09,.12)*vSnow.y*(1.-uNight*.7);}\nif(vCW.y<-.1){float dp=-vCW.y;totalEmissiveRadiance+=vec3(.75,.95,.9)*cau(vCW.xz*.3)*.28*smoothstep(.1,.8,dp)*smoothstep(7.,1.5,dp)*(1.-uNight*.85);}');
    sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    {float lk=lavaK(vCW.xz);if(lk>.01){float gl=lavaGlow(vCW.xz,uTime);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.06,.04,.035),vec3(.75,.22,.04),gl),lk);}}
    if(vSnow.x>.01){   // neve: branco frio com grão e sombra azulada nas encostas; gelo: azul claro liso com rachaduras
      vec3 wn2=normalize(vWN);float g=dot(tA.rgb,vec3(.3,.59,.11)),g2=dot(tC.rgb,vec3(.3,.59,.11));
      vec3 snow=vec3(.72,.8,.94)*(.86+.2*g+.08*g2)*mix(vec3(1.),vec3(.78,.86,1.),smoothstep(.15,.5,1.-wn2.y));
      float ice=vSnow.y;if(ice>.01){vec2 q=vCW.xz*.05;float cr=abs(sin(q.x*3.1+sin(q.y*2.3)*2.)*sin(q.y*2.7+sin(q.x*1.9)*2.));
        snow=mix(snow,mix(vec3(.55,.78,.9),vec3(.86,.95,1.),g)*(.92+.1*smoothstep(.02,0.,cr)),ice);}
      float steep=smoothstep(.42,.72,1.-wn2.y)*(1.-vSnow.y);vec3 rockC=vec3(.42,.44,.5)*(.8+.4*g2);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(snow,rockC,steep*.75),smoothstep(0.,1.,vSnow.x));}`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
    vec4 tA=texture2D(map,vMapUv);vec4 tB=texture2D(map,vMapUv*.137+vec2(.31,.17));vec4 tC=texture2D(map,vMapUv*.023+vec2(.7,.4));
    vec4 sampledDiffuseColor=mix(mix(tA,tB,.5),tC,.35);
    if(uRockOn>.5){vec3 wn=normalize(vWN);float st=1.-wn.y;
      float kC=smoothstep(.2,.42,st)*(1.-smoothstep(540.,600.,vCW.y)),kR=smoothstep(300.,420.,vCW.y)*(1.-smoothstep(520.,580.,vCW.y))*(1.-kC)*.85;
      if(kC+kR>.001){vec2 pa=abs(wn.x)>abs(wn.z)?vCW.zy:vCW.xy;vec3 cl=texture2D(uCliff,pa/24.).rgb;
        vec3 rk=texture2D(uRocky,vCW.xz/34.).rgb;
        float lc=mix(.5,dot(cl,vec3(.3,.59,.11)),.75),lr=mix(.5,dot(rk,vec3(.3,.59,.11)),.8);   // só o relevo da pedra: a cor continua a do terreno
        sampledDiffuseColor.rgb*=mix(1.,lc*2.,kC)*mix(1.,lr*2.,kR);}}
    diffuseColor*=sampledDiffuseColor;
    #endif`);};
  const terrain=new THREE.Mesh(tg,tMat);scene.add(terrain);
  const flora=buildFlora(scene,{shared,terrain,height,WORLD,MOB});   // C4 · grama 3D, samambaias, flores e bananeiras
  // ---------- W1 · cordilheira no horizonte: rocha e neve, fora da área de voo ----------
  {const RN=MOB?180:300,RR=MOB?14:22,R0=6500,R1=11500;const g=new THREE.RingGeometry(R0,R1,RN,RR);g.rotateX(-Math.PI/2);
   const p=g.attributes.position,cc=new Float32Array(p.count*3),q=new THREE.Color();
   for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z),a=Math.atan2(z,x),t=(r-R0)/(R1-R0);
     const u=Math.cos(a)*9,v=Math.sin(a)*9;const rid=1-Math.abs(2*fbm(u+t*2.2,v+t*2.2,5)-1);
     const y=-90+ss(0,.32,t)*(Math.pow(rid,2.4)*1500+fbm(u*2+5,v*2,3)*420+160)*(1-ss(.8,1,t)*.5);
     p.setY(i,y);p.setZ(i,z+CZ);const n=fbm(x*.004,z*.004,2);
     if(y>820)q.setRGB(.95,.96,1);else if(y>520)q.setRGB(.55+n*.1,.54+n*.1,.56+n*.1);else q.setRGB(.22+n*.1,.36+n*.12,.20+n*.06);
     cc.set([q.r,q.g,q.b],i*3);}
   g.setAttribute('color',new THREE.BufferAttribute(cc,3));g.computeVertexNormals();
   {const nr=g.attributes.normal;for(let i=0;i<p.count;i++){const st=1-nr.getY(i);if(st>.3&&p.getY(i)<900){const k=Math.min(1,(st-.3)/.3);cc[i*3]+=(.5-cc[i*3])*k;cc[i*3+1]+=(.48-cc[i*3+1])*k;cc[i*3+2]+=(.46-cc[i*3+2])*k;}}}
   const rm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});rm.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>','#ifdef USE_FOG\nfloat fogFactor=(1.0-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth))*.62;gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);\n#endif');};
   const ring=new THREE.Mesh(g,rm);ring.name='cordilheira';scene.add(ring);}
  // ---------- W1 · pedras e rochedos: encostas, margens do rio e cumes ----------
  let rocksOld=null;{const geo=new THREE.IcosahedronGeometry(1,MOB?1:2);const gp=geo.attributes.position,gc=new Float32Array(gp.count*3);const v=new THREE.Vector3();
   for(let i=0;i<gp.count;i++){v.fromBufferAttribute(gp,i);const n=fbm(v.x*1.7+3,v.z*1.7+v.y*1.3,3);v.multiplyScalar(.72+n*.6);v.y*=.62;gp.setXYZ(i,v.x,v.y,v.z);
     const d=.26+n*.34;gc.set([d*1.02,d*.96,d*.88],i*3);}
   geo.setAttribute('color',new THREE.BufferAttribute(gc,3));geo.computeVertexNormals();
   const NR=MOB?320:900,rocks=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0}),NR);
   const m=new THREE.Matrix4(),qq=new THREE.Quaternion(),e=new THREE.Euler(),sc=new THREE.Vector3(),ps=new THREE.Vector3(),col=new THREE.Color();
   let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;let k=0,tries=0;
   while(k<NR&&tries<NR*40){tries++;const x=(rnd()-.5)*SG*.96,z=(rnd()-.5)*SG*.96+600;const h=height(x,z);if(h<1.2)continue;
     const sl=Math.abs(height(x+6,z)-height(x-6,z))+Math.abs(height(x,z+6)-height(x,z-6));const dr=Math.abs(x-WORLD.riverX(z));
     const want=sl>9||(dr>36&&dr<120)||h>300;if(!want&&rnd()>.08)continue;
     const b=WORLD.bar;if(Math.hypot(x-b.x,z-b.z)<200||Math.hypot(x,z+2480)<500)continue;
     const big=rnd()<.18,s0=big?7+rnd()*16:1.6+rnd()*5;sc.set(s0*(.8+rnd()*.5),s0*(.7+rnd()*.6),s0*(.8+rnd()*.5));
     e.set((rnd()-.5)*.5,rnd()*6.28,(rnd()-.5)*.5);qq.setFromEuler(e);ps.set(x,h-sc.y*.28,z);m.compose(ps,qq,sc);rocks.setMatrixAt(k,m);
     const t=.75+rnd()*.35;col.setRGB(t,t*.95,t*(h>300?.95:.86));rocks.setColorAt(k,col);k++;}
   rocks.count=k;rocks.instanceMatrix.needsUpdate=true;if(rocks.instanceColor)rocks.instanceColor.needsUpdate=true;rocks.name='pedras';scene.add(rocks);rocksOld=rocks;}
   // C4 · grama 3D, samambaias, flores e bananeiras

  // ---------- água: profundidade real (mapa de alturas), margens com espuma, reflexo do céu ----------
  const HN=320,hd=new Uint8Array(HN*HN*4);
  for(let y=0;y<HN;y++)for(let x=0;x<HN;x++){const wx=(x/(HN-1)-.5)*S,wz=(y/(HN-1)-.5)*S+CZ;const h=Math.min(255,Math.max(0,(height(wx,wz)+40)*2));hd[(y*HN+x)*4]=h;hd[(y*HN+x)*4+3]=255;}
  const hTex=new THREE.DataTexture(hd,HN,HN);hTex.magFilter=hTex.minFilter=THREE.LinearFilter;hTex.needsUpdate=true;
  // C5 · reflexo planar (renderizado em game.js) só no nível principal da água
  const reflU={uRefl:{value:null},uRMat:{value:new THREE.Matrix4()},uROn:{value:0}};
  const waterMat=level=>new THREE.ShaderMaterial({toneMapped:false,transparent:true,depthWrite:true,uniforms:{...shared,uH:{value:hTex},uLevel:{value:level},uSize:{value:S},
      uRefl:reflU.uRefl,uRMat:reflU.uRMat,uROn:level===WORLD.water?reflU.uROn:{value:0}},
    vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:PANO+`uniform vec3 uCam,uFog;uniform sampler2D uH,uRefl;uniform mat4 uRMat;uniform float uLevel,uSize,uROn;varying vec3 vW;
      vec3 aces(vec3 x){x*=1.05;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      float wav(vec2 q){return n(q+uTime*.3)+n(q*2.3-uTime*.22)*.5+n(q*6.1+uTime*.5)*.18;}
      void main(){vec2 q=vW.xz*.06;float e=.03;float a=wav(q);
        vec3 N=normalize(vec3((a-wav(q+vec2(e,0)))*1.4,1.,(a-wav(q+vec2(0,e)))*1.4));N=normalize(N+vec3(sin(uTime*2.+vW.x*.4)*.02*uRain,0.,cos(uTime*2.3+vW.z*.4)*.02*uRain));
        if(uRain>.02){vec2 rc=vW.xz*.5;vec2 ci=floor(rc);vec2 rp=vec2(0.);float ring=0.;   // anéis das gotas de chuva
          for(int k=0;k<4;k++){vec2 o=vec2(mod(float(k),2.),floor(float(k)/2.));vec2 cc=ci+o;float ph=fract(uTime*.9+h(cc)*7.);vec2 ctr=cc+vec2(h(cc+3.1),h(cc+7.7));
            vec2 d=rc-ctr;float r=length(d);float w=exp(-pow((r-ph*.9)*14.,2.))*(1.-ph);ring+=w;rp+=d/(r+1e-3)*w;}
          N=normalize(N+vec3(rp.x,0.,rp.y)*.35*uRain);}
        vec3 V=normalize(vW-uCam);vec3 Rf=reflect(V,N);Rf.y=abs(Rf.y);
        float fr=.03+.97*pow(1.-max(dot(-V,N),0.),5.);
        float th=texture2D(uH,vec2(vW.x/uSize+.5,(vW.z-${CZ.toFixed(1)})/uSize+.5)).r*255./2.-40.;float depth=uLevel-th;if(uLevel<1.&&depth<.25)discard;
        vec3 shallow=vec3(.16,.50,.46),deep=vec3(.03,.13,.18);vec3 body=mix(shallow,deep,smoothstep(.5,9.,depth))*mix(1.,.35,uNight);
        vec3 rcol=grade(skyColor(normalize(Rf)));float ra=0.;
        if(uROn>.5){vec4 pc=uRMat*vec4(vW,1.);vec2 ruv=pc.xy/pc.w+N.xz*.035;vec4 rr=texture2D(uRefl,ruv);
          float edge=smoothstep(0.,.04,ruv.x)*smoothstep(1.,.96,ruv.x)*smoothstep(0.,.04,ruv.y)*smoothstep(1.,.96,ruv.y);
          ra=rr.a*edge;rcol=mix(rcol,pow(aces(rr.rgb*1.25),vec3(1./2.2)),ra*.92);}   // árvores e margens refletidas; céu continua o do próprio shader
        float kr=clamp(fr*1.25,.18,1.);kr=mix(kr,max(kr,.66),ra);   // água parada vira espelho onde há margem refletida
        vec3 c=mix(body,rcol,kr);
        c+=mix(vec3(1.,.85,.65),vec3(.8,.85,1.),uNight)*pow(max(dot(Rf,uSun),0.),300.)*2.4*(1.-uNight*.6);
        float foam=smoothstep(1.6,.2,depth)*smoothstep(.45,.75,n(vW.xz*.35+uTime*.4)+.3*n(vW.xz*1.3-uTime*.6));c=mix(c,vec3(.95,.97,1.)*(1.-uNight*.6),foam*.75);
        float fd=1.-exp(-length(vW-uCam)*.00019);c=mix(c,uFog,fd*.9);
        gl_FragColor=vec4(c,mix(.55,.97,clamp(fr*1.6+smoothstep(1.,6.,depth)*.25,0.,1.)));}`});
  const water=new THREE.Mesh(new THREE.PlaneGeometry(S,S),waterMat(WORLD.water));water.rotation.x=-Math.PI/2;water.position.set(0,WORLD.water,CZ);water.layers.set(1);scene.add(water);

  let mists=[];
  let seed=11;const r=()=>((seed=(seed*16807)%2147483647)/2147483647);
  const V=new THREE.Vector3(),C0=new THREE.Vector3();
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),p=new THREE.Vector3(),e=new THREE.Euler();
  const barkT=tx('jac_trunk.jpg');barkT.wrapS=barkT.wrapT=THREE.RepeatWrapping;
  // vento: tronco e copa balançam juntos (curva y², base presa), folhas tremulam por cima
  const windify=(m,flutter=0)=>{m.onBeforeCompile=sh=>{sh.uniforms.uTime=shared.uTime;sh.uniforms.uWind=shared.uWind;
    sh.vertexShader='uniform float uTime,uWind;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec2 wIp=instanceMatrix[3].xz;
      #else
      vec2 wIp=vec2(0.);
      #endif
      float wPh=dot(wIp,vec2(.031,.047));float wY=max(transformed.y,0.);float wB=wY*wY*uWind;
      transformed.x+=(sin(uTime*1.15+wPh)*.6+sin(uTime*2.3+wPh*1.7)*.25)*.022*wB;
      transformed.z+=(cos(uTime*.95+wPh*1.3)*.5)*.016*wB;
      ${flutter?`transformed+=normal*sin(uTime*7.+dot(position,vec3(41.,23.,37.))+wPh)*${flutter.toFixed(4)}*uWind*wY;`:''}`);};
    m.customProgramCacheKey=()=>'wind'+flutter;return m;};
  const barkM=windify(new THREE.MeshStandardMaterial({map:barkT,color:0xb59a82,roughness:1}));
  // Poly Haven (CC0): pedras escaneadas, árvore-da-ilha com LOD/impostor, cobertura de chão e céu HDR de ambiente
  PH=createPH({R,scene,height,WORLD,MOB,windify,an});PH.setTheme(themeName||'amanhecer');if(impK!=null)PH.setImpK(impK);window.__PH=PH;
  const leafM=f=>windify(new THREE.MeshStandardMaterial({map:tx(f),alphaTest:.42,side:THREE.DoubleSide,roughness:.85,emissive:0x1d2a08,emissiveIntensity:.35}),.012);
  // ---------- montagem do continente (cachoeira, floresta, palmeiras): feita na tela de carregamento, com progresso real ----------
  // C4 · LOD: as árvores mais próximas da câmera trocam pela versão 3D; as demais seguem leves
  const NEAR_CAP=MOB?36:90,NEAR_R=MOB?170:290,treeSets=[];let lodT=0;
  function treeLod(cam){const cx=cam.position.x,cz=cam.position.z,R2=NEAR_R*NEAR_R;
    for(const T2 of treeSets){if(T2.off)continue;const A=T2.all,n=T2.total;let near=[];
      for(let i=0;i<n;i++){const dx=A[i*16+12]-cx,dz=A[i*16+14]-cz,d=dx*dx+dz*dz;if(d<R2)near.push([d,i]);}
      if(near.length>NEAR_CAP){near.sort((a,b)=>a[0]-b[0]);near.length=NEAR_CAP;}
      near=near.map(v=>v[1]).sort((a,b)=>a-b);const key=near.join(',');if(key===T2.key)continue;T2.key=key;
      const isN=new Uint8Array(n);for(const i of near)isN[i]=1;
      const FM=T2.ci.instanceMatrix.array,WM=T2.wi.instanceMatrix.array,FC=T2.ci.instanceColor&&T2.ci.instanceColor.array;let f=0;
      for(let i=0;i<n;i++){if(isN[i])continue;const src=A.subarray(i*16,i*16+16);FM.set(src,f*16);WM.set(src,f*16);if(FC&&T2.allC)FC.set(T2.allC.subarray(i*3,i*3+3),f*3);f++;}
      T2.ci.count=T2.wi.count=f;T2.ci.instanceMatrix.needsUpdate=T2.wi.instanceMatrix.needsUpdate=true;if(FC)T2.ci.instanceColor.needsUpdate=true;
      const HM=T2.hci.instanceMatrix.array,HW=T2.hwi.instanceMatrix.array,HC=T2.hci.instanceColor.array;let h=0;
      for(const i of near){const src=A.subarray(i*16,i*16+16);HM.set(src,h*16);HW.set(src,h*16);if(T2.allC)HC.set(T2.allC.subarray(i*3,i*3+3),h*3);h++;}
      T2.hci.count=T2.hwi.count=h;T2.hci.instanceMatrix.needsUpdate=T2.hwi.instanceMatrix.needsUpdate=true;T2.hci.instanceColor.needsUpdate=true;}}
  const LAND=[];
  LAND.push(()=>{PH.rocks(rocksOld);});
  LAND.push(()=>{
  // ---------- cachoeira: véu d'água que sai da borda em arco, em três camadas, até o poço; espuma, borrifo e névoa ----------
  const M=WORLD.mesa,fx=WORLD.fallX,top=WORLD.fallTop,P=WORLD.plunge,lipX=fx+18,lipY=top+1.2,DROP=lipY+2,FW=54;
  const outAt=d=>2.4*Math.sqrt(d)+d*.02;   // a água sai para fora da borda e cai (parábola)
  const fallGeo=(w,o)=>{const nx=MOB?18:32,ny=MOB?40:70,pos=[],uv=[],idx=[];
    for(let j=0;j<=ny;j++){const v=j/ny,d=Math.pow(v,1.15)*DROP;for(let i=0;i<=nx;i++){const u=i/nx;pos.push(lipX-outAt(d)-o,lipY-d,M.z+(u-.5)*w*(1+v*.16));uv.push(u,1-v);}}
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i;idx.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);return g;};
  const NOISE=`float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}`;
  const fallMat=L=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,uniforms:{...shared,uL:{value:L}},
    vertexShader:`uniform float uTime,uL;varying vec2 vUv;varying vec3 vW;
      void main(){vUv=uv;vec3 p=position;float d=1.-uv.y;p.x-=(sin(uv.x*23.+uTime*2.6+uL*4.)*.5+sin(uv.x*61.-uTime*3.1)*.25)*d;
        vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform float uTime,uNight,uL,uFlash,uRain;uniform vec3 uSun;varying vec2 vUv;varying vec3 vW;`+NOISE+`
      void main(){float d=1.-vUv.y,sp=1.2+d*5.5;float y=vUv.y*9.+uTime*sp*(1.+uL*.35);
        float s=n(vec2(vUv.x*58.+uL*7.,y))*.5+n(vec2(vUv.x*150.+uL*3.,y*2.4))*.3+n(vec2(vUv.x*13.+uL,y*.45))*.2;
        float e1=.05+.07*n(vec2(vUv.y*14.,uTime*.7+uL)),e2=.05+.07*n(vec2(vUv.y*11.+5.,uTime*.6-uL));
        float edge=smoothstep(0.,e1,vUv.x)*smoothstep(1.,1.-e2,vUv.x);
        float clump=smoothstep(.2,.75,n(vec2(vUv.x*7.+uL*3.,y*.11)))*.6+.4;   // feixes mais grossos e mais finos ao longo da largura
        float foam=smoothstep(.7,1.,d),gap=smoothstep(.22,.5,s*clump+.12*clump);
        float a=mix(.06,.9,gap)*edge;a=max(a,foam*.85*edge*(.6+.4*s));a*=mix(1.,.5,uL);
        vec3 deep=vec3(.30,.42,.44),white=vec3(.93,.96,.98);vec3 c=mix(deep,white,smoothstep(.4,.85,s*clump+.15)*.9+foam*.5+d*.1);
        float sunK=max(0.,uSun.y)*.25+.75;c*=sunK*mix(1.,.3,uNight)*(1.-uRain*.15);c+=vec3(.7,.8,1.)*uFlash*.5;
        gl_FragColor=vec4(c,a);}`});
  [[FW,0,0],[FW*.86,1.6,1],[FW*.7,-1.4,2]].forEach(([w,o,L])=>{const m=new THREE.Mesh(fallGeo(w,o),fallMat(L));m.frustumCulled=false;m.renderOrder=4+L;scene.add(m);});
  // espuma no poço: anéis que se abrem a partir do impacto
  const foamMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,uniforms:shared,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uTime,uNight;varying vec2 vUv;`+NOISE+`
      void main(){vec2 q=(vUv-.5)*2.;q.x*=1.4;float r=length(q),a0=atan(q.y,q.x);float ring=n(vec2(a0*6.,r*9.-uTime*1.6))*.6+n(vec2(a0*17.,r*22.-uTime*2.4))*.4;
        float a=smoothstep(1.,.15,r)*smoothstep(.35,.75,ring)*.85+smoothstep(.45,0.,r)*.55;
        gl_FragColor=vec4(vec3(.94,.97,1.)*mix(1.,.32,uNight),a);}`});
  const foam=new THREE.Mesh(new THREE.PlaneGeometry(76,76),foamMat);foam.rotation.x=-Math.PI/2;foam.position.set(lipX-outAt(DROP)+2,WORLD.water+.25,M.z);foam.renderOrder=6;scene.add(foam);
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(60,80),waterMat(top+.6));pool.rotation.x=-Math.PI/2;pool.position.set(fx+34,top+.6,M.z);pool.layers.set(1);scene.add(pool);
  const haloC=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d');const gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,.9)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(cv);})();
  // borrifo: partículas que sobem do impacto, abrem e somem (ciclo no shader, sem custo de CPU)
  {const NS=MOB?160:420,g=new THREE.BufferGeometry(),a=new Float32Array(NS*4);for(let i=0;i<NS;i++)a.set([Math.random(),Math.random(),Math.random(),Math.random()],i*4);
   g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(NS*3),3));g.setAttribute('aS',new THREE.Float32BufferAttribute(a,4));
   const bx=lipX-outAt(DROP);
   const sm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,uniforms:{...shared,uMap:{value:haloC},uB:{value:new THREE.Vector3(bx,WORLD.water,M.z)},uW:{value:FW}},
     vertexShader:`attribute vec4 aS;uniform float uTime,uW;uniform vec3 uB;varying float vA;
       void main(){float t=fract(aS.x+uTime*(.16+aS.w*.12));vec3 p=uB+vec3(-t*(10.+aS.y*26.),t*(6.+aS.z*30.)-t*t*8.,(aS.y-.5)*uW*.9+(aS.z-.5)*t*30.);
         vA=sin(t*3.14159)*(.35+.4*aS.w);vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=(260.+aS.z*520.)*(.4+t)/-mv.z;gl_Position=projectionMatrix*mv;}`,
     fragmentShader:`uniform sampler2D uMap;uniform float uNight;varying float vA;void main(){float a=texture2D(uMap,gl_PointCoord).a*vA;gl_FragColor=vec4(vec3(.95,.97,1.)*mix(1.,.35,uNight)*a,a);}`,
     blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
   const spray=new THREE.Points(g,sm);spray.frustumCulled=false;spray.renderOrder=7;scene.add(spray);}
  for(let i=0;i<12;i++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:haloC,transparent:true,depthWrite:false,opacity:.35}));sp.position.set(lipX-outAt(DROP)-4-Math.random()*30,6+Math.random()*22,M.z+(Math.random()-.5)*60);sp.scale.setScalar(34+Math.random()*30);scene.add(sp);mists.push(sp);}
  WORLD.waterfall=new THREE.Vector3(fx,top,M.z);

  });
  LAND.push(()=>{
  // ---------- floresta: árvores com folhagem fotográfica (CC0), instanciadas por espécie ----------
  function cards(n,cy,rx,ry,size,flat=0){const gs=[];for(let i=0;i<n;i++){
      const u=r()*6.28,v=Math.acos(1-r()*(1.7-flat*.6)),k=.55+.45*Math.cbrt(r());
      V.set(Math.sin(v)*Math.cos(u)*rx*k,Math.cos(v)*ry*k,Math.sin(v)*Math.sin(u)*rx*k);
      const g=new THREE.PlaneGeometry(size*(.8+r()*.5),size*(.8+r()*.5));
      g.rotateX(-Math.PI/2+(r()-.5)*(1.6-flat*1.2));g.rotateY(r()*6.28);g.rotateZ((r()-.5)*.8);g.translate(V.x,V.y+cy,V.z);
      const n2=g.attributes.normal;C0.set(V.x,V.y*1.4+ry*.3,V.z).normalize();for(let j=0;j<n2.count;j++)n2.setXYZ(j,C0.x,C0.y,C0.z);
      gs.push(g);}return mergeGeometries(gs);}
  function wood(h,branches){const gs=[];const t=new THREE.CylinderGeometry(.018,.035,h,7,1);t.translate(0,h/2,0);gs.push(t);
    for(let i=0;i<branches;i++){const a=r()*6.28,len=.18+r()*.2,b=new THREE.CylinderGeometry(.006,.014,len,5,1);b.translate(0,len/2,0);b.rotateZ(.6+r()*.5);b.rotateY(a);b.translate(0,h*(.55+r()*.35),0);gs.push(b);}
    const g=mergeGeometries(gs);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*2,uv.getY(i)*4);return g;}
  // ---------- C4 · árvore 3D de perto: tronco curvo, galhos que se abrem e copa em tufos (com buracos e sombra interna) ----------
  let hs=7771;const hr=()=>{hs=(hs*16807)%2147483647;return (hs-1)/2147483646;};   // sorteio próprio: não mexe no mapa
  const _up3=new THREE.Vector3(0,1,0),_q3=new THREE.Quaternion();
  function tube(a0,b,r0,r1,seg){const dd=new THREE.Vector3().subVectors(b,a0).normalize();const a=a0.clone().addScaledVector(dd,-r0*1.6);   // recua para dentro do segmento anterior: emenda sem fresta
    const d=new THREE.Vector3().subVectors(b,a),len=d.length();const g=new THREE.CylinderGeometry(r1,r0,len,seg,2,true);g.translate(0,len/2,0);
    _q3.setFromUnitVectors(_up3,d.normalize());g.applyQuaternion(_q3);g.translate(a.x,a.y,a.z);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*2,uv.getY(i)*len*5);
    g.deleteAttribute('normal');g.computeVertexNormals();return g;}
  function clump(o,c,rad,n,size,out){for(let i=0;i<n;i++){
      const u=hr()*6.28,v=Math.acos(1-hr()*1.8),k=Math.cbrt(hr());const p=new THREE.Vector3(Math.sin(v)*Math.cos(u)*rad*k,Math.cos(v)*rad*k*.75,Math.sin(v)*Math.sin(u)*rad*k).add(c);
      const sz=size*(.75+hr()*.55);const g=new THREE.PlaneGeometry(sz,sz);
      g.rotateX(-Math.PI/2+(hr()-.5)*1.5);g.rotateY(hr()*6.28);g.rotateZ((hr()-.5)*.9);g.translate(p.x,p.y,p.z);
      const nv=new THREE.Vector3().subVectors(p,c).multiplyScalar(.6/rad).add(new THREE.Vector3(p.x,(p.y-o.cy)*1.3+o.ry*.35,p.z).normalize()).normalize();
      const N=g.attributes.normal;for(let j=0;j<N.count;j++)N.setXYZ(j,nv.x,nv.y,nv.z);
      // sombra interna: folhas de baixo e de dentro da copa mais escuras
      const hgt=Math.min(1,Math.max(0,(p.y-(o.cy-o.ry))/(2*o.ry))),edge=Math.min(1,Math.hypot(p.x,p.z)/o.rx),ao=.5+.32*hgt+.18*edge;
      const col=new Float32Array(N.count*3).fill(ao);g.setAttribute('color',new THREE.BufferAttribute(col,3));out.push(g);}}
  function treeHi(o){const W=[],L=[];const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
    const top=o.split,b1=V3((hr()-.5)*.05,top*.5,(hr()-.5)*.05),b2=V3((hr()-.5)*.07,top,(hr()-.5)*.07);
    W.push(tube(V3(0,-.05,0),b1,.045,.032,10),tube(b1,b2,.032,.025,9));
    for(let i=0;i<o.limbs;i++){const a=i/o.limbs*6.28+(hr()-.5)*.7,rr=o.rx*(.5+hr()*.42);
      const tip=V3(Math.cos(a)*rr,o.cy+o.ry*((hr()-.35)*.9)*(1-o.flat*.6),Math.sin(a)*rr);
      const mid=new THREE.Vector3().lerpVectors(b2,tip,.45);mid.y+=.05+hr()*.05;
      W.push(tube(b2,mid,.022,.015,7),tube(mid,tip,.015,.007,5));
      clump(o,tip,o.ry*(.5+hr()*.25),o.leaves,o.size,L);
      if(hr()<.55){let a1=tip.clone();a1.y-=.02;const drop=.18+hr()*.28,sw=(hr()-.5)*.06;   // cipó pendurado
        for(let k=1;k<=4;k++){const a2=V3(tip.x+sw*Math.sin(k*.8),tip.y-drop*k/4,tip.z+sw*Math.cos(k*.8));W.push(tube(a1,a2,.0035,.003,3));a1=a2;}
        clump(o,a1,.03,3,o.size*.3,L);}
      for(let j=0;j<2;j++){const a2=a+(hr()-.5)*1.6,t2=V3(mid.x+Math.cos(a2)*o.rx*.3,mid.y+.06+hr()*o.ry*.5,mid.z+Math.sin(a2)*o.rx*.3);
        W.push(tube(mid,t2,.009,.004,4));clump(o,t2,o.ry*.38,Math.round(o.leaves*.55),o.size*.85,L);}}
    clump(o,V3(0,o.cy+o.ry*.45*(1-o.flat),0),o.ry*.6,Math.round(o.leaves*1.2),o.size,L);   // miolo do topo
    return {wood:mergeGeometries(W),leaf:mergeGeometries(L)};}
  const leafHiM=f=>windify(new THREE.MeshStandardMaterial({map:tx(f),alphaTest:.42,side:THREE.DoubleSide,roughness:.85,vertexColors:true,emissive:0x1d2a08,emissiveIntensity:.3}),.012);
  const SPECIES=[
    {w:.12,leaf:'spray_broad.png',cards:()=>cards(70,.6,.56,.42,.6),wood:()=>wood(.55,6),tint:[[.40,.64,.30],[.34,.56,.26],[.44,.70,.32]],H:[12,20],R:1.25,hi:{cy:.6,rx:.55,ry:.4,flat:0,split:.3,limbs:6,leaves:15,size:.25}},   // mangueira: copa redonda e escura
    {w:.24,leaf:'spray_broad.png',cards:()=>cards(62,.74,.5,.36,.62),wood:()=>wood(.8,6),tint:[[.62,.95,.45],[.55,.85,.40],[.70,1.,.50]],H:[18,30],R:1,hi:{cy:.74,rx:.5,ry:.34,flat:0,split:.46,limbs:5,leaves:13,size:.26}},
    {w:.24,leaf:'spray_fern.png',cards:()=>cards(54,.72,.56,.30,.64,.5),wood:()=>wood(.75,7),tint:[[.85,1.,.75],[.75,.95,.7]],H:[16,26],R:1.1,hi:{cy:.72,rx:.56,ry:.28,flat:.5,split:.42,limbs:6,leaves:12,size:.26}},
    {w:.10,leaf:'spray_pink.png',cards:()=>cards(50,.72,.52,.32,.6,.4),wood:()=>wood(.75,7),tint:[[1,1,1]],H:[14,24],R:1,hi:{cy:.72,rx:.52,ry:.3,flat:.4,split:.44,limbs:5,leaves:12,size:.25}},   // ipê-rosa
    {w:.10,leaf:'spray_yellow.png',cards:()=>cards(50,.72,.52,.32,.6,.4),wood:()=>wood(.75,7),tint:[[1,1,1]],H:[14,24],R:1,hi:{cy:.72,rx:.52,ry:.3,flat:.4,split:.44,limbs:5,leaves:12,size:.25}}, // ipê-amarelo
    {w:.10,leaf:'spray_broad.png',cards:()=>cards(56,.88,.7,.2,.62,1),wood:()=>wood(.92,8),tint:[[.6,.9,.45]],H:[34,48],R:1.3,hi:{cy:.88,rx:.7,ry:.18,flat:1,split:.62,limbs:7,leaves:11,size:.24}}];  // emergentes
  const NT=MOB?2200:8000;
  const sp=SPECIES.map(S2=>{const cg=S2.cards(),wg=S2.wood();const n=Math.ceil(NT*S2.w*1.25);
    const ci=new THREE.InstancedMesh(cg,leafM(S2.leaf),n),wi=new THREE.InstancedMesh(wg,barkM,n);ci.count=wi.count=0;scene.add(wi,ci);
    const H3=treeHi(S2.hi),hci=new THREE.InstancedMesh(H3.leaf,leafHiM(S2.leaf),NEAR_CAP),hwi=new THREE.InstancedMesh(H3.wood,barkM,NEAR_CAP);
    hci.setColorAt(0,c.setRGB(1,1,1));hci.count=hwi.count=0;hci.frustumCulled=hwi.frustumCulled=false;scene.add(hwi,hci);
    return {S2,ci,wi,n,hci,hwi};});
  const nearLake=(x,z,f=1)=>WORLD.lakes.some(L=>Math.hypot(x-L.x,z-L.z)<L.r*f);
  for(let i=0,placed=0;i<NT*7&&placed<NT;i++){
    const z=(r()-.5)*SG*.9+600,x=WORLD.riverX(z)+(r()-.5)*(r()<.72?1900:SG*.9);if(z>WORLD.ice.z0-380||WORLD.inVolc(x,z))continue;const h=height(x,z);
    if(h<4||h>430)continue;   // W1: a mata sobe pelas encostas dos picosif(Math.abs(x-WORLD.riverX(z))<55||nearLake(x,z,.95))continue;
    {const dx=x-WORLD.bar.x,dz=z-WORLD.bar.z;if(Math.hypot(dx,dz)<170||(dz<0&&dz>-500&&Math.abs(dx)<60))continue;}
    if(fbm(x*.004,z*.004,2)<.33)continue;
    if(WORLD.corrD(x,z)<20)continue;   // trilhas ficam livres
    let k=r(),j=0;while(j<sp.length-1&&k>sp[j].S2.w){k-=sp[j].S2.w;j++;}const T2=sp[j];if(T2.ci.count>=T2.n)continue;
    const H2=T2.S2.H[0]+r()*(T2.S2.H[1]-T2.S2.H[0]),W2=H2*(.75+r()*.35)*T2.S2.R;
    q.setFromEuler(e.set((r()-.5)*.08,r()*6.28,(r()-.5)*.08));m.compose(p.set(x,h-1,z),q,s.set(W2,H2,W2));
    T2.ci.setMatrixAt(T2.ci.count,m);T2.wi.setMatrixAt(T2.wi.count,m);
    const t=T2.S2.tint[Math.floor(r()*T2.S2.tint.length)],v=.82+r()*.3;T2.ci.setColorAt(T2.ci.count,c.setRGB(t[0]*v,t[1]*v,t[2]*v));
    T2.ci.count++;T2.wi.count++;placed++;}
  for(const T2 of sp){if(T2.ci.instanceColor)T2.ci.instanceColor.needsUpdate=true;
    T2.total=T2.ci.count;T2.all=T2.ci.instanceMatrix.array.slice(0,T2.total*16);T2.allC=T2.ci.instanceColor?T2.ci.instanceColor.array.slice(0,T2.total*3):null;T2.key='';treeSets.push(T2);}

  });
  LAND.push(()=>{
  // ---------- coqueiros (margens e clareiras) e buritis (veredas, palmeira onde a arara-canindé faz ninho) ----------
  const trunkT=tx('palm_trunk.jpg');trunkT.wrapS=trunkT.wrapT=THREE.RepeatWrapping;
  const trunkM=windify(new THREE.MeshStandardMaterial({map:trunkT,roughness:1}));
  const frondM=windify(new THREE.MeshStandardMaterial({map:tx('coco_frond.png'),alphaTest:.45,side:THREE.DoubleSide,roughness:.75,color:0xd6e8b8,emissive:0x142208,emissiveIntensity:.3}),.01);
  const dryM=windify(new THREE.MeshStandardMaterial({map:tx('dry_frond.png'),alphaTest:.45,side:THREE.DoubleSide,roughness:.9}),.01);
  const fanM=windify(new THREE.MeshStandardMaterial({map:tx('buriti_fan.png'),alphaTest:.45,side:THREE.DoubleSide,roughness:.8,color:0xd8ecc0,emissive:0x142208,emissiveIntensity:.3}),.01);
  const nutM=windify(new THREE.MeshStandardMaterial({color:0x6a7a2a,roughness:.6}));
  const bentTrunk=(bend,rad=.035)=>{const g=new THREE.CylinderGeometry(rad*.75,rad,1,9,10);g.translate(0,.5,0);const P=g.attributes.position;for(let i=0;i<P.count;i++){const y=P.getY(i);P.setX(i,P.getX(i)+y*y*bend);}
    const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i),uv.getY(i)*6);g.computeVertexNormals();return g;};
  const frondGeo=(len,droop)=>{const g=new THREE.PlaneGeometry(len,len*.32,10,1);g.translate(len/2,0,0);const P=g.attributes.position;
    for(let i=0;i<P.count;i++){const x=P.getX(i)/len;P.setZ(i,P.getY(i)*.0);P.setY(i,P.getY(i));P.setZ(i,-x*x*droop*len);}g.rotateX(-Math.PI/2);g.computeVertexNormals();return g;};
  // coqueiro (altura 1 = topo do tronco)
  const cocoCrown=[];for(let k=0;k<15;k++){const g=frondGeo(.42,.75);g.rotateZ(.25+r()*.35);g.rotateY(k/15*6.28+r()*.2);g.translate(.12,1,0);cocoCrown.push(g);}
  const cocoLeaf=mergeGeometries(cocoCrown);const cocoNut=(()=>{const gs=[];for(let k=0;k<7;k++){const g=new THREE.SphereGeometry(.022,8,6);g.translate(.12+Math.cos(k)*.03,.97-(k%3)*.012,Math.sin(k)*.03);gs.push(g);}return mergeGeometries(gs);})();
  const cocoTrunk=bentTrunk(.12);
  // buriti: tronco reto, coroa de leques e saia de folhas secas
  // buriti: tronco reto; cada leque nasce na ponta de um pecíolo que sai do topo do tronco (sem vão entre tronco e coroa);
  // capitel de bainhas no topo e saia de folhas secas presa ao tronco
  const basis=(dir,roll)=>{const Y=dir.clone().normalize(),X=new THREE.Vector3(0,1,0).cross(Y);if(X.lengthSq()<1e-6)X.set(1,0,0);X.normalize();const Z=X.clone().cross(Y);
    const M=new THREE.Matrix4().makeBasis(X,Y,Z);if(roll)M.multiply(new THREE.Matrix4().makeRotationY(roll));return M;};
  const BTOP=.995,burCrown=[],burStalks=[];
  for(let k=0;k<18;k++){const a=k/18*6.28+(r()-.5)*.25,up=k%3===0,el=up?.95+r()*.35:.15+r()*.5,L=.07+r()*.05;
    const dir=new THREE.Vector3(Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)),hub=dir.clone().multiplyScalar(L).add(new THREE.Vector3(0,BTOP,0));
    const st=new THREE.CylinderGeometry(.0035,.0065,L+.01,5,1);st.translate(0,(L+.01)/2-.005,0);st.applyMatrix4(basis(dir));st.translate(0,BTOP,0);burStalks.push(st);
    const fd=dir.clone();fd.y=fd.y*.8+.12;   // o leque abre um pouco acima da direção do pecíolo
    const g=new THREE.PlaneGeometry(.27,.27);g.translate(0,.135-.27*.075,0);g.applyMatrix4(basis(fd,(r()-.5)*.5));g.translate(hub.x,hub.y,hub.z);burCrown.push(g);}
  const burLeaf=mergeGeometries(burCrown);const burDry=(()=>{const gs=[];for(let k=0;k<12;k++){const g=frondGeo(.2,.15);g.rotateZ(-1.15-r()*.35);g.rotateY(k/12*6.28+r()*.3);g.translate(0,.975-(k%2)*.02,0);gs.push(g);}return mergeGeometries(gs);})();
  const burTrunk=(()=>{const t=bentTrunk(0,.028);const cap=new THREE.CylinderGeometry(.017,.026,.07,9,2);cap.translate(0,BTOP-.03,0);   // capitel: bainhas grossas no topo
    const P=cap.attributes.position;for(let i=0;i<P.count;i++){const y=P.getY(i)-(BTOP-.03),w=1+.25*Math.sin(Math.atan2(P.getZ(i),P.getX(i))*6)*Math.max(0,.5-y*10);P.setX(i,P.getX(i)*w);P.setZ(i,P.getZ(i)*w);}cap.computeVertexNormals();
    return mergeGeometries([t,cap,...burStalks]);})();
  const NCO0=MOB?260:620,NBU0=MOB?140:360,NCO=MOB?310:900,NBU=MOB?320:1250;   // lagos e margens + Floresta dos Buritis
  const iCT=new THREE.InstancedMesh(cocoTrunk,trunkM,NCO),iCL=new THREE.InstancedMesh(cocoLeaf,frondM,NCO),iCN=new THREE.InstancedMesh(cocoNut,nutM,NCO);
  const iBT=new THREE.InstancedMesh(burTrunk,trunkM,NBU),iBL=new THREE.InstancedMesh(burLeaf,fanM,NBU),iBD=new THREE.InstancedMesh(burDry,dryM,NBU);
  let co=0,bu=0;
  for(let i=0;i<NCO0*6&&co<NCO0;i++){let x,z;if(r()<.5){const L=WORLD.lakes[Math.floor(r()*WORLD.lakes.length)];const a=r()*6.28,d=L.r*(.95+r()*.45);x=L.x+Math.cos(a)*d;z=L.z+Math.sin(a)*d;}
    else{z=(r()-.5)*SG*.85+600;x=WORLD.riverX(z)+(r()<.5?-1:1)*(50+r()*170);if(z>WORLD.ice.z0-380||WORLD.inVolc(x,z))continue;}
    if(i<60){const a=r()*6.28,d=60+r()*90;x=WORLD.bar.x+Math.cos(a)*d;z=WORLD.bar.z+Math.sin(a)*d*.8;if(z<WORLD.bar.z-10&&Math.abs(x-WORLD.bar.x)<30)continue;}
    const h=height(x,z);if(h<2||h>140)continue;const th=15+r()*12;
    q.setFromEuler(e.set(0,r()*6.28,0));m.compose(p.set(x,h-.5,z),q,s.set(th,th,th));iCT.setMatrixAt(co,m);iCL.setMatrixAt(co,m);iCN.setMatrixAt(co,m);co++;}
  for(let i=0;i<NBU0*8&&bu<NBU0;i++){const L=WORLD.lakes[Math.floor(r()*WORLD.lakes.length)];const a=r()*6.28,d=L.r*(.9+r()*.7);const x=L.x+Math.cos(a)*d,z=L.z+Math.sin(a)*d;
    const h=height(x,z);if(h<1||h>90)continue;const th=20+r()*14;
    q.setFromEuler(e.set((r()-.5)*.04,r()*6.28,(r()-.5)*.04));m.compose(p.set(x,h-.5,z),q,s.set(th,th,th));iBT.setMatrixAt(bu,m);iBL.setMatrixAt(bu,m);iBD.setMatrixAt(bu,m);bu++;}
  // Floresta dos Buritis: buritizal fechado (veredas úmidas), coqueiros entre eles e as paredes da Vereda dos Buritis
  {const nearLake=(x,z,f=1)=>WORLD.lakes.some(L=>Math.hypot(x-L.x,z-L.z)<L.r*f);const BX=WORLD.riverX(300)-520,BZ=300,BR=470,V=WORLD.corridors.find(C=>C.palm);
   const putB=(x,z,th)=>{if(bu>=NBU)return;const h=height(x,z);if(h<1||h>140||nearLake(x,z,.92))return;q.setFromEuler(e.set((r()-.5)*.05,r()*6.28,(r()-.5)*.05));m.compose(p.set(x,h-.5,z),q,s.set(th,th,th));iBT.setMatrixAt(bu,m);iBL.setMatrixAt(bu,m);iBD.setMatrixAt(bu,m);bu++;};
   const putC=(x,z,th)=>{if(co>=NCO)return;const h=height(x,z);if(h<1||h>140||nearLake(x,z,.95))return;q.setFromEuler(e.set(0,r()*6.28,0));m.compose(p.set(x,h-.5,z),q,s.set(th,th,th));iCT.setMatrixAt(co,m);iCL.setMatrixAt(co,m);iCN.setMatrixAt(co,m);co++;};
   // paredes da vereda (os dois lados), depois o buritizal em volta
   for(let z=V.z0;z<=V.z1;z+=MOB?15:10)for(const sd of [-1,1]){const cx=V.x(z);putB(cx+sd*(13+r()*4),z+(r()-.5)*4,24+r()*12);if(!MOB||r()<.4)putB(cx+sd*(24+r()*6),z+(r()-.5)*6,20+r()*14);}
   for(let i=0;i<9000&&bu<NBU;i++){const a=r()*6.28,d=BR*Math.sqrt(r()),x=BX+Math.cos(a)*d,z=BZ+Math.sin(a)*d*1.2;if(WORLD.corrD(x,z)<16)continue;
     if(fbm(x*.006+3,z*.006,2)<.36&&r()<.7)continue;putB(x,z,18+r()*16);}
   for(let i=0;i<3000&&co<NCO;i++){const a=r()*6.28,d=BR*Math.sqrt(r()),x=BX+Math.cos(a)*d,z=BZ+Math.sin(a)*d*1.2;if(WORLD.corrD(x,z)<16)continue;putC(x,z,14+r()*10);}}
  for(const im of [iCT,iCL,iCN])im.count=co;for(const im of [iBT,iBL,iBD])im.count=bu;WORLD.palmCount={coqueiros:co,buritis:bu};scene.add(iCT,iCL,iCN,iBT,iBL,iBD);

  });

  // ---------- nuvens (camada atravessável que se move + névoa entre as árvores) ----------
  const ctex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');
    for(let i=0;i<60;i++){const x=128+(Math.random()-.5)*120,y=128+(Math.random()-.5)*80,rr=30+Math.random()*60;const gr=g.createRadialGradient(x,y,0,x,y,rr);
      gr.addColorStop(0,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,256,256);}
    return new THREE.CanvasTexture(cv);})();
  const cloudMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,uniforms:{...shared,uTex:{value:ctex}},
    vertexShader:`attribute vec4 aCloud;varying vec2 vUv;varying float vD,vY,vSide,vMist;uniform vec3 uCam;uniform float uTime;
      void main(){vUv=uv;vec3 c=(instanceMatrix*vec4(0,0,0,1)).xyz;float sz=aCloud.x;vMist=aCloud.z;c.x+=uTime*1.6*(1.-vMist);c.z+=uTime*.6*(1.-vMist);
        vec4 mv=viewMatrix*vec4(c,1.);mv.xy+=position.xy*sz*vec2(1.,mix(.62,.28,vMist));vD=-mv.z;vY=position.y;vSide=aCloud.y;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D uTex;uniform vec3 uFog,uCl,uCl2,uCd;uniform float uNight,uRain,uFlash;varying vec2 vUv;varying float vD,vY,vSide,vMist;
      void main(){float a=texture2D(uTex,vUv).a;if(a<.01)discard;float lit=smoothstep(-.5,.6,vY);
        vec3 col=mix(uCd,mix(uCl,uCl2,vSide),lit);col=mix(col,vec3(.62),uRain*.4);col+=vec3(.8,.85,1.)*uFlash*.9;
        col=mix(col,mix(vec3(.93,.88,.92),vec3(.25,.28,.38),uNight),vMist*.7);a*=mix(1.,.38,vMist);float near=smoothstep(4.,40.,vD);float fd=1.-exp(-vD*.00028);col=mix(col,uFog,fd*.85);
        a*=near*(1.-fd*.6);gl_FragColor=vec4(col*a,a);}`,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  const quad=new THREE.PlaneGeometry(1,1);const NC=MOB?800:1450;const clouds=new THREE.InstancedMesh(quad,cloudMat,NC);
  const aC=new Float32Array(NC*4);const centers=[];let k=0;
  for(let i=0;i<NC*3&&k<NC;i++){
    let x,y,z,sz,side;
    if(k<NC*.9){x=(r()-.5)*S*.95;z=-3300+r()*4300;if(fbm(x*.0016+5,z*.0016,3)<.43)continue;y=WORLD.deck[0]+r()*(WORLD.deck[1]-WORLD.deck[0]);sz=110+r()*170;}
    else{z=-600+r()*2000;x=WORLD.riverX(z)+(r()-.5)*1400;const h=height(x,z);if(h<0||WORLD.corrD(x,z)<140)continue;y=h+28+r()*30;sz=120+r()*140;}
    side=Math.max(0,Math.min(1,.5+(z-x*.1)/6000));
    m.compose(p.set(x,y,z),q.identity(),s.set(1,1,1));clouds.setMatrixAt(k,m);aC.set([sz,side,k>=NC*.9?1:0,0],k*4);centers.push([x,y,z,sz*.42,k>=NC*.9?1:0]);k++;}
  clouds.count=k;quad.setAttribute('aCloud',new THREE.InstancedBufferAttribute(aC,4));clouds.frustumCulled=false;clouds.renderOrder=5;scene.add(clouds);
  const cloudDensityAt=v=>{const t=shared.uTime.value;let best=0;for(const [x,y,z,rr,mist] of centers){const dx=v.x-(x+(mist?0:t*1.6)),dy=(v.y-y)*1.6,dz=v.z-(z+(mist?0:t*.6));const d2=dx*dx+dy*dy+dz*dz;if(d2<rr*rr){best=Math.max(best,1-Math.sqrt(d2)/rr);}}return best;};

  // ---------- chuva (não interfere no jogo) ----------
  const ND=MOB?900:2200,rg=new THREE.BufferGeometry(),rp=new Float32Array(ND*6),rv=new Float32Array(ND);for(let i=0;i<ND;i++){rv[i]=Math.random();}
  rg.setAttribute('position',new THREE.BufferAttribute(rp,3));
  const rain=new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0xcfdcff,transparent:true,opacity:0,depthWrite:false}));rain.frustumCulled=false;scene.add(rain);
  let rainAmt=0,rainTarget=0;

  // ---------- materiais de videira (túnel e anéis) ----------
  const bark=TL.load('bark.jpg');bark.colorSpace=THREE.SRGBColorSpace;bark.wrapS=bark.wrapT=THREE.RepeatWrapping;bark.repeat.set(10,1);bark.anisotropy=an;
  const barkMat=new THREE.MeshStandardMaterial({map:bark,color:0xd8b89a,roughness:.95});
  const leafTex=tx('leaf.webp');
  const leafMat=new THREE.MeshStandardMaterial({map:leafTex,alphaTest:.5,side:THREE.DoubleSide,roughness:.75,emissive:0x2a3a08,emissiveIntensity:.3});
  const grapeMat=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.32,clearcoat:.6,clearcoatRoughness:.25,sheen:.4,sheenColor:new THREE.Color(0x9a7aa8),emissive:0x1a0410});
  const stemMat=new THREE.MeshStandardMaterial({color:0x5a4a2a,roughness:.9});
  // arco de videira trançado (raio rr0) com folhas, gavinhas e cachos; geometria em coordenadas locais (anel no plano XY)
  function vineArch(rr0,opt={}){const ph0=r()*6.28,out={tubes:[],leaves:[],grapes:[],stems:[]};const strands=opt.strands||5;
    for(let st=0;st<strands;st++){const pts=[];const ph=ph0+st*2.094,thick=st<3;const tw=(thick?.28:.55)*(rr0/4.6),turns=thick?9:14;
      for(let i=0;i<=120;i++){const t=i/120*Math.PI*2;const rr=rr0+Math.cos(t*turns+ph)*tw+Math.sin(t*3+ph0)*.15*(rr0/4.6);
        pts.push(new THREE.Vector3(Math.cos(t)*rr,Math.sin(t)*rr,Math.sin(t*turns+ph)*tw+Math.sin(t*2+ph0)*.35));}
      out.tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),240,(thick?.24+r()*.08:.06+r()*.03)*Math.max(1,rr0/6),8,true));}
    const tend=opt.tendrils??4;for(let k2=0;k2<tend;k2++){const pts=[];const a0=Math.PI*(.1+r()*.8),b0=new THREE.Vector3(Math.cos(a0)*rr0,Math.sin(a0)*rr0,(r()-.5)*1.5);const len=1.4+r()*1.6;
      for(let i=0;i<24;i++){const f=i/24;pts.push(b0.clone().add(new THREE.Vector3(Math.cos(f*18)*.25*(1-f),-f*len,Math.sin(f*18)*.25*(1-f))));}
      out.tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),48,.018,4));}
    const nl=Math.round((opt.leaves||190)*(rr0/4.6));for(let i=0;i<nl;i++){const t=r()*Math.PI*2,rr=rr0+(r()-.5)*1.8;e.set(r()*6,r()*6,r()*6);q.setFromEuler(e);
      out.leaves.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(t)*rr,Math.sin(t)*rr,(r()-.5)*2.8),q.clone(),new THREE.Vector3().setScalar(.6+r()*.8)));}
    const ng=opt.grapes??10;for(let g=0;g<ng;g++){const t=Math.PI*(.12+r()*.76),rr=rr0-.6;const cx=Math.cos(t)*rr,cy=Math.sin(t)*rr-.35,cz=(r()-.5)*2.2;
      const len=.55+r()*.35,hue=r();const stg=new THREE.CylinderGeometry(.012,.02,.3,5);stg.translate(cx,cy+.12,cz);out.stems.push(stg);
      for(let b=0;b<30;b++){const f=b/30,y=-f*len,rad=(1-f)*.17+.03;const an2=b*2.399+r()*.4;const br=.055+r()*.03;const v=.75+r()*.35;
        out.grapes.push([new THREE.Matrix4().compose(new THREE.Vector3(cx+Math.cos(an2)*rad*r(),cy+y,cz+Math.sin(an2)*rad*r()),new THREE.Quaternion(),new THREE.Vector3().setScalar(br)),hue<.8?[.36*v,.06*v,.20*v]:[.55*v,.62*v,.22*v]]);}}
    return out;}
  function assemble(parts,group){const tubes=mergeGeometries(parts.tubes);group.add(new THREE.Mesh(tubes,barkMat));
    if(parts.stems.length)group.add(new THREE.Mesh(mergeGeometries(parts.stems),stemMat));
    const L2=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5,1),leafMat,parts.leaves.length);parts.leaves.forEach((mm,i)=>L2.setMatrixAt(i,mm));group.add(L2);
    if(parts.grapes.length){const G2=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),grapeMat,parts.grapes.length);parts.grapes.forEach(([mm,cc],i)=>{G2.setMatrixAt(i,mm);G2.setColorAt(i,c.setRGB(...cc));});G2.instanceColor.needsUpdate=true;group.add(G2);}
    return group;}
  const xform=(parts,M4)=>{parts.tubes.forEach(g=>g.applyMatrix4(M4));parts.stems.forEach(g=>g.applyMatrix4(M4));parts.leaves=parts.leaves.map(mm=>M4.clone().multiply(mm));parts.grapes=parts.grapes.map(([mm,cc])=>[M4.clone().multiply(mm),cc]);return parts;};

  // ---------- túnel de videiras em curva: arcos de tamanhos variados, folhagem densa, gavinhas e cachos ----------
  {const L=WORLD.tunnelLen,all={tubes:[],leaves:[],grapes:[],stems:[]};const P={p:new THREE.Vector3(),t:new THREE.Vector3()};const T0=WORLD.tunnelStart;
    for(let a=0;a*5.2<L+4;a++){const z=a*5.2+r()*1.2;WORLD.tunnelPath(z,P);const rr0=4.4+Math.sin(a*.7)*.5+(a%6===0?1.1:0)+r()*.3;
      const parts=vineArch(rr0,{leaves:220,grapes:a%2?12:8,tendrils:5});
      const M4=new THREE.Matrix4().lookAt(new THREE.Vector3(),P.t.clone().negate(),new THREE.Vector3(0,1,0));M4.setPosition(P.p.clone().sub(T0));
      xform(parts,M4.multiply(new THREE.Matrix4().makeRotationZ((r()-.5)*.3)));for(const k2 in all)all[k2].push(...parts[k2]);}
    const T=assemble(all,new THREE.Group());T.position.copy(T0);scene.add(T);}

  // anéis das provas (mesmo estilo do túnel), criados pelo jogo
  function makeRing(R){return assemble(vineArch(R,{leaves:Math.round(120*R/6),grapes:Math.max(3,Math.round(R)),tendrils:3,strands:4}),new THREE.Group());}

  function setRain(on){rainTarget=on===true?1:on===false?0:+on||0;}   // 0 a 1,4 (tempestade)
  let landDone=false;
  LAND.push(()=>{PH.flora(treeSets);});   // flora real do Poly Haven: troca as árvores verdes procedurais pelas reais, nas mesmas posições
  async function buildLand(onStep){if(landDone)return;const n=LAND.length;for(let i=0;i<n;i++){LAND[i]();onStep&&onStep((i+1)/n);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));}landDone=true;}
  return {setIce,reflU,treeSets,shared,cloudDensityAt,terrain,makeRing,setTheme,applyTheme,setRain,buildLand,lights:{sun,hemi,fill},
    get rainLevel(){return rainAmt;},
    get raining(){return rainAmt>.05;},
    update(t,cam,dt=.016){shared.uTime.value=t;lodT-=dt;if(lodT<=0&&treeSets.length){lodT=.35;treeLod(cam);}flora.update(cam);PH&&PH.update(cam,dt);shared.uCam.value.copy(cam.position);
      rainAmt+=(rainTarget-rainAmt)*Math.min(1,dt*.4);shared.uRain.value=Math.min(1,rainAmt);shared.uWind.value=1+rainAmt*1.6;rain.material.opacity=Math.min(.8,rainAmt*.55);
      if(rainAmt>.01){for(let i=0;i<ND;i++){const ph=(rv[i]+t*.9*(.8+rv[i]*.4))%1;const x=cam.position.x+((rv[i]*97.3)%1-.5)*140,z=cam.position.z+((rv[i]*61.7)%1-.5)*140,y=cam.position.y+60-ph*120,sl=Math.max(0,rainAmt-1)*6;
        rp.set([x,y,z,x+.4+sl,y-3.2-sl*.5,z+.2+sl*.4],i*6);}rg.attributes.position.needsUpdate=true;}
      for(const ms of mists){ms.material.opacity=.25+.12*Math.sin(t*1.3+ms.position.x);}}};
}
