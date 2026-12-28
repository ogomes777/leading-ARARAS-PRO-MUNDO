import * as THREE from 'three';

const curtainVertex = `
  uniform float time, seed, floorY, depth, height, slant, spread, offset;
  varying vec2 ribbon;
  varying float folds;
  void main(){
    ribbon=uv;
    float u=uv.x*2.0-1.0;
    float v=uv.y;
    float bend=u+.16*sin(u*4.2+seed*.23-time*.10);
    float wave=sin(bend*3.5+seed+time*.13)*.43;
    wave+=sin(bend*8.3+seed*.62-time*.19)*.13;
    float pleat=sin(bend*15.1+seed-time*.20+v*.88);
    float y=floorY+wave+bend*slant+v*(height+sin(u*5.4+seed)*.64);
    float z=depth+wave*1.72+pleat*.48+v*.41;
    float x=offset+u*spread+v*(.10+wave*.37)+sin(v*1.8+time*.15+u*5.0)*.23*v;
    folds=pleat;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(x,y,z,1.0);
  }
`;

const curtainFragment = `
  uniform float time,seed,strength;
  uniform vec3 lowColor,highColor;
  varying vec2 ribbon;
  varying float folds;
  float hash(float x){return fract(sin(x*127.1+39.7)*43758.5453);}
  float noise(float x){
    float f=fract(x);
    return mix(hash(floor(x)),hash(floor(x)+1.0),f*f*(3.0-2.0*f));
  }
  void main(){
    float u=ribbon.x;
    float v=ribbon.y;
    float drift=u+noise(u*16.0+seed-time*.10)*.045+v*.009;
    float envelope=noise(u*7.5+seed+time*.10);
    float group=noise(drift*37.0+seed+time*.10);
    float thin=noise(drift*184.0+seed*.73);
    float strands=pow(.39+group*.32+thin*.19,2.0);
    float lower=smoothstep(0.0,.034+envelope*.112,v);
    float veil=lower*exp(-v*(1.8+group*2.7))*(1.0-smoothstep(.61,.99,v));
    float rim=exp(-pow((v-.093-envelope*.070)*(15.0+group*5.0),2.0))*lower;
    float ends=smoothstep(.005,.24,u)*(1.0-smoothstep(.77,.995,u));
    float pulse=.84+.16*sin(u*17.0+seed-time*.20)*sin(u*8.0+time*.42);
    float intensity=(veil*(.52+envelope*.56)+rim*.12)*strands*ends*pulse*strength;
    intensity*=mix(.65,1.16,folds*.5+.5);
    vec3 color=mix(lowColor,highColor,smoothstep(.11,.76,v+envelope*.11));
    color=mix(color,vec3(.73,1.0,.88),rim*strands*.21);
    gl_FragColor=vec4(color,clamp(intensity,0.0,.9));
  }
`;

const starVertex = `
  attribute float phase, magnitude, warmth;
  uniform float time;
  varying float glow, hue, brilliance;
  void main(){
    float blink=sin(time*(.38+fract(phase)*.86)+phase);
    float flutter=sin(time*.88+phase*2.3);
    glow=magnitude*(.81+.13*blink+.06*flutter);
    hue=warmth;
    brilliance=magnitude;
    gl_PointSize=1.0+magnitude*3.15;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  }
`;
const starFragment = `
  varying float glow, hue, brilliance;
  void main(){
    vec2 p=gl_PointCoord-.5;
    float r=length(p);
    float core=exp(-r*r*68.0);
    float halo=(1.0-smoothstep(.02,.49,r))*.36;
    float gleam=(exp(-abs(p.x)*75.0)*exp(-abs(p.y)*7.0)+
      exp(-abs(p.y)*75.0)*exp(-abs(p.x)*7.0))*smoothstep(.81,1.0,brilliance)*.27;
    vec3 tint=mix(vec3(.63,.81,1.),vec3(1.,.86,.66),hue);
    gl_FragColor=vec4(mix(tint,vec3(1.),core*.52),(core+halo+gleam)*glow);
  }
`;

export function mountAurora(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'low-power'});
  renderer.setClearColor(0,0);
  renderer.setPixelRatio(1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(47,1,.1,40);
  camera.position.set(0,.15,7.3);
  const time = {value:0};
  const geometry = new THREE.PlaneGeometry(1,1,140,14);
  const curtains = [
    [2.4,1.86,-4.6,4.5,.45,8.8,-3.5,.55,[.08,.53,1],[.16,.23,.78]],
    [3.6,1.48,-2.2,3.7,.48,8.4,-1.65,1.06,[.06,.96,.66],[.01,.47,.89]],
    [4.12,1.63,-2.8,3.5,.32,7.5,2.15,.66,[.48,.92,.46],[.04,.66,.72]]
  ];
  for (const [seed,floorY,depth,height,slant,spread,offset,strength,low,high] of curtains) {
    const material = new THREE.ShaderMaterial({
      uniforms:{
        time, seed:{value:seed}, floorY:{value:floorY}, depth:{value:depth},
        height:{value:height}, slant:{value:slant}, spread:{value:spread}, strength:{value:strength},
        offset:{value:offset},
        lowColor:{value:new THREE.Vector3(...low)}, highColor:{value:new THREE.Vector3(...high)}
      },
      vertexShader:curtainVertex, fragmentShader:curtainFragment,
      transparent:true, depthWrite:false, depthTest:false, side:THREE.DoubleSide,
      blending:THREE.AdditiveBlending
    });
    const mesh = new THREE.Mesh(geometry,material);
    mesh.frustumCulled=false;
    scene.add(mesh);
  }
  const starPositions = [];
  const starPhases = [];
  const starMagnitudes = [];
  const starTemperatures = [];
  let seed = 731;
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i=0; i<740; i++) {
    const x = (random()-.5)*38;
    const y = (random()-.5)*23;
    starPositions.push(x,y,-8-random()*8);
    starPhases.push(random()*43);
    starMagnitudes.push(.17+Math.pow(random(),5.4)*.79);
    starTemperatures.push(Math.pow(random(),1.7));
  }
  const stars = new THREE.BufferGeometry();
  stars.setAttribute('position',new THREE.Float32BufferAttribute(starPositions,3));
  stars.setAttribute('phase',new THREE.Float32BufferAttribute(starPhases,1));
  stars.setAttribute('magnitude',new THREE.Float32BufferAttribute(starMagnitudes,1));
  stars.setAttribute('warmth',new THREE.Float32BufferAttribute(starTemperatures,1));
  scene.add(new THREE.Points(stars,new THREE.ShaderMaterial({
    uniforms:{time},vertexShader:starVertex,fragmentShader:starFragment,
    transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending
  })));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let frame = 0;
  let lastFrame = 0;
  function size() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(.8,(width < 600 ? 530 : 900)/width,620/height);
    renderer.setSize(Math.ceil(width*ratio),Math.ceil(height*ratio),false);
    camera.aspect = width/height;
    camera.fov = width < 600 ? 55 : 47;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  function tick(now) {
    frame=0;
    if (!visible || document.hidden || reduced.matches) return;
    if (now-lastFrame >= 33) {
      time.value += lastFrame ? Math.min(.08,(now-lastFrame)/1000) : 0;
      lastFrame=now;
      renderer.render(scene,camera);
    }
    frame=requestAnimationFrame(tick);
  }
  function resume() {
    if (visible && !frame && !document.hidden && !reduced.matches) frame=requestAnimationFrame(tick);
  }
  size();
  new ResizeObserver(size).observe(canvas);
  reduced.addEventListener('change',resume);
  document.addEventListener('visibilitychange',()=>{lastFrame=0;resume();});
  canvas.addEventListener('webglcontextlost',()=>{
    if (frame) cancelAnimationFrame(frame);
    frame=0;
    visible=false;
  });
  return active => {
    visible=active;
    if (active) resume();
    else {
      if (frame) cancelAnimationFrame(frame);
      frame=lastFrame=0;
    }
  };
}
