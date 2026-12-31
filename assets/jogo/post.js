// ARARAS WORLD — camada de cinema (pós-processamento)
// O mundo continua sendo desenhado direto na tela, exatamente como antes. Depois disso,
// a imagem pronta é copiada para uma textura e passa por: bloom, raios de sol
// (luz volumétrica em tela), desfoque de velocidade, color grading por tema,
// vinheta e grão. Com o modo "off" nada disso roda e o jogo fica idêntico ao anterior.
import * as THREE from 'three';

const VS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

// tri único que cobre a tela inteira
function fsTriangle() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  return g;
}

// grading por tema: tint das sombras, tint das altas luzes, contraste, saturação, força do bloom e dos raios
const GRADES = {
  // con = força da curva em S (0 = sem curva), lift = quanto os pretos afundam
  amanhecer: { lo: [0.93, 0.91, 1.09], hi: [1.07, 0.98, 0.88], con: 0.5, lift: 0.05, sat: 1.22, bloom: 0.6, rays: 0.9, rayCol: [1, 0.78, 0.52] },
  dia:       { lo: [0.92, 0.98, 1.07], hi: [1.06, 1.0, 0.92], con: 0.45, lift: 0.04, sat: 1.18, bloom: 0.45, rays: 0.6, rayCol: [1, 0.95, 0.82] },
  por:       { lo: [0.92, 0.88, 1.06], hi: [1.1, 0.95, 0.82], con: 0.55, lift: 0.05, sat: 1.22, bloom: 0.7, rays: 1.0, rayCol: [1, 0.66, 0.36] },
  noite:     { lo: [0.86, 0.94, 1.16], hi: [1.0, 1.0, 1.04], con: 0.4, lift: 0.02, sat: 1.1, bloom: 0.9, rays: 0.25, rayCol: [0.62, 0.72, 1] },
};

export function createPost(R) {
  const tri = fsTriangle();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(tri);
  quad.frustumCulled = false;
  scene.add(quad);

  const rtOpts = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const LEVELS = 5;
  const down = [];
  for (let i = 0; i < LEVELS; i++) down.push(new THREE.WebGLRenderTarget(1, 1, rtOpts));
  const rays = new THREE.WebGLRenderTarget(1, 1, rtOpts);
  let frameTex = null, W = 0, H = 0;

  const mk = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra,
  });

  // 1) brilho: só o que passa do limiar vai para o bloom (joelho suave)
  const prefilter = mk(`uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uThr;varying vec2 vUv;
    vec3 tap(vec2 o){return texture2D(tSrc,vUv+o*uTexel).rgb;}
    void main(){vec3 c=(tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.25;
      float l=max(c.r,max(c.g,c.b));float k=uThr*.5;float s=clamp(l-uThr+k,0.,2.*k);s=s*s/(4.*k+1e-4);
      float w=max(s,l-uThr)/max(l,1e-4);gl_FragColor=vec4(c*w,1.);}`,
  { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThr: { value: 0.84 } });

  // 2) desce (dual kawase)
  const downM = mk(`uniform sampler2D tSrc;uniform vec2 uTexel;varying vec2 vUv;
    void main(){vec2 t=uTexel;vec3 c=texture2D(tSrc,vUv).rgb*4.;
      c+=texture2D(tSrc,vUv+vec2(-t.x,-t.y)).rgb+texture2D(tSrc,vUv+vec2(t.x,-t.y)).rgb+texture2D(tSrc,vUv+vec2(-t.x,t.y)).rgb+texture2D(tSrc,vUv+vec2(t.x,t.y)).rgb;
      gl_FragColor=vec4(c/8.,1.);}`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });

  // 3) sobe somando nos níveis maiores
  const upM = mk(`uniform sampler2D tSrc;uniform vec2 uTexel;varying vec2 vUv;
    void main(){vec2 t=uTexel;vec3 c=vec3(0.);
      c+=texture2D(tSrc,vUv+vec2(-2.*t.x,0.)).rgb+texture2D(tSrc,vUv+vec2(2.*t.x,0.)).rgb+texture2D(tSrc,vUv+vec2(0.,-2.*t.y)).rgb+texture2D(tSrc,vUv+vec2(0.,2.*t.y)).rgb;
      c+=(texture2D(tSrc,vUv+vec2(-t.x,t.y)).rgb+texture2D(tSrc,vUv+vec2(t.x,t.y)).rgb+texture2D(tSrc,vUv+vec2(-t.x,-t.y)).rgb+texture2D(tSrc,vUv+vec2(t.x,-t.y)).rgb)*2.;
      gl_FragColor=vec4(c/12.*.9,1.);}`,
  { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } },
  { blending: THREE.AdditiveBlending, transparent: true });

  // 4) raios de sol: amostra o brilho em direção ao sol na tela (luz volumétrica em espaço de tela)
  const raysM = mk(`uniform sampler2D tSrc;uniform vec2 uSun;uniform float uAspect;varying vec2 vUv;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec2 d=(uSun-vUv);float dist=length(d*vec2(uAspect,1.));d*=.9/28.;vec2 p=vUv+d*h(vUv*512.);
      vec3 acc=vec3(0.);float w=1.;for(int i=0;i<28;i++){acc+=texture2D(tSrc,p).rgb*w;w*=.94;p+=d;}
      acc/=10.;acc*=smoothstep(1.25,.0,dist);gl_FragColor=vec4(acc,1.);}`,
  { tSrc: { value: null }, uSun: { value: new THREE.Vector2(.5, .5) }, uAspect: { value: 1 } });

  // 5) composição final: desfoque de velocidade + aberração, bloom, raios, grading, vinheta e grão
  const finalM = mk(`uniform sampler2D tFrame,tBloom,tRays;uniform float uBloom,uRays,uSpeed,uVig,uGrain,uTime,uCon,uLift,uSat,uOn,uAspect;
    uniform vec3 uLo,uHi,uRayCol;uniform vec2 uSunUv;varying vec2 vUv;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec2 c=vUv-.5;float r=length(c*vec2(uAspect,1.));
      vec3 col;
      if(uSpeed>.01){ // desfoque radial: forte nas bordas, nulo no centro (a arara fica nítida)
        float amt=uSpeed*smoothstep(.12,.75,r)*.055;vec3 s=vec3(0.);float j=h(vUv*731.+uTime);
        for(int i=0;i<8;i++){float f=(float(i)+j)/8.;vec2 o=c*amt*f;
          s.r+=texture2D(tFrame,vUv-o*1.08).r;s.g+=texture2D(tFrame,vUv-o).g;s.b+=texture2D(tFrame,vUv-o*.92).b;}
        col=s/8.;
      } else col=texture2D(tFrame,vUv).rgb;
      if(uOn>.5){
        vec3 b=texture2D(tBloom,vUv).rgb*uBloom;
        vec3 ry=texture2D(tRays,vUv).rgb*uRays*uRayCol;
        col=1.-(1.-col)*(1.-b);           // bloom em "screen": não estoura o branco
        col+=ry*(1.-col*.6);
        float l=dot(col,vec3(.2126,.7152,.0722));
        col=mix(vec3(l),col,uSat);        // saturação
        col=mix(col*uLo,col*uHi,smoothstep(.05,.85,l)); // sombras frias, luzes quentes (por tema)
        col=clamp((col-uLift)/(1.-uLift),0.,1.); // pretos mais fundos
        col=mix(col,col*col*(3.-2.*col),uCon);   // curva em S (contraste de filme)
        col*=mix(1.,smoothstep(1.05,.25,r),uVig); // vinheta
        col+=(h(vUv*vec2(1733.,977.)+fract(uTime))-.5)*uGrain; // grão de filme
      }
      gl_FragColor=vec4(clamp(col,0.,1.),1.);}`,
  {
    tFrame: { value: null }, tBloom: { value: null }, tRays: { value: null },
    uBloom: { value: .5 }, uRays: { value: .6 }, uSpeed: { value: 0 }, uVig: { value: .35 }, uGrain: { value: .018 }, uTime: { value: 0 },
    uCon: { value: .5 }, uLift: { value: .04 }, uSat: { value: 1.08 }, uOn: { value: 1 }, uAspect: { value: 1 },
    uLo: { value: new THREE.Vector3(1, 1, 1) }, uHi: { value: new THREE.Vector3(1, 1, 1) }, uRayCol: { value: new THREE.Vector3(1, .8, .6) },
    uSunUv: { value: new THREE.Vector2() },
  });

  const grade = { lo: new THREE.Vector3(1, 1, 1), hi: new THREE.Vector3(1, 1, 1), rayCol: new THREE.Vector3(1, .8, .6), con: .5, lift: .04, sat: 1.2, bloom: .5, rays: .6 };
  const target = { ...GRADES.amanhecer };
  const tmpV = new THREE.Vector3(), camDir = new THREE.Vector3(), size = new THREE.Vector2();

  function resize(w, h) {
    if (w === W && h === H) return;
    W = w; H = h;
    if (frameTex) frameTex.dispose();
    frameTex = new THREE.FramebufferTexture(w, h);
    frameTex.minFilter = frameTex.magFilter = THREE.LinearFilter;
    let dw = Math.max(1, w >> 2), dh = Math.max(1, h >> 2);
    for (let i = 0; i < LEVELS; i++) { down[i].setSize(dw, dh); dw = Math.max(1, dw >> 1); dh = Math.max(1, dh >> 1); }
    rays.setSize(down[0].width, down[0].height);
  }

  function pass(mat, rt) { quad.material = mat; R.setRenderTarget(rt); R.render(scene, cam); }

  const state = { mode: 'cinema', theme: 'amanhecer', speed: 0, rain: 0 };

  return {
    state,
    setTheme(name) { state.theme = name; Object.assign(target, GRADES[name] || GRADES.amanhecer); },
    // ciclo do dia: grading entre dois temas
    setMix(a, b, f) { const A = GRADES[a] || GRADES.amanhecer, B = GRADES[b] || A; state.theme = f < .5 ? a : b;
      for (const k in A) target[k] = Array.isArray(A[k]) ? A[k].map((v, i) => v + (B[k][i] - v) * f) : A[k] + (B[k] - A[k]) * f; },
    // chamada depois que o mundo e a arara já foram desenhados na tela
    render(worldCam, sunDir, t, dt) {
      if (state.mode === 'off') return;
      R.getDrawingBufferSize(size);
      resize(size.x, size.y);
      R.copyFramebufferToTexture(frameTex);
      const k = Math.min(1, dt * 2.5);
      // grading caminha suavemente até o tema atual (troca de tema sem "pulo")
      grade.lo.lerp(tmpV.set(...target.lo), k); grade.hi.lerp(tmpV.set(...target.hi), k); grade.rayCol.lerp(tmpV.set(...target.rayCol), k);
      grade.con += (target.con - grade.con) * k; grade.lift += (target.lift - grade.lift) * k; grade.sat += (target.sat - grade.sat) * k;
      grade.bloom += (target.bloom - grade.bloom) * k; grade.rays += (target.rays - grade.rays) * k;
      const rainK = 1 - state.rain * .35;
      const full = state.mode === 'cinema';

      // bloom
      prefilter.uniforms.tSrc.value = frameTex; prefilter.uniforms.uTexel.value.set(1 / W, 1 / H);
      pass(prefilter, down[0]);
      // raios de sol (só quando o sol está à frente da câmera)
      let rayAmt = 0;
      if (full) {
        worldCam.getWorldDirection(camDir);
        const facing = camDir.dot(sunDir);
        if (facing > .05) {
          tmpV.copy(worldCam.position).addScaledVector(sunDir, 4000).project(worldCam);
          const sx = tmpV.x * .5 + .5, sy = tmpV.y * .5 + .5;
          const off = Math.max(Math.abs(sx - .5), Math.abs(sy - .5));
          rayAmt = grade.rays * rainK * Math.min(1, (facing - .05) * 3) * Math.max(0, 1 - Math.max(0, off - .5) * 1.4);
          if (rayAmt > .01) {
            raysM.uniforms.tSrc.value = down[0].texture; raysM.uniforms.uSun.value.set(sx, sy); raysM.uniforms.uAspect.value = W / H;
            pass(raysM, rays);
          }
        }
      }
      for (let i = 1; i < LEVELS; i++) {
        downM.uniforms.tSrc.value = down[i - 1].texture; downM.uniforms.uTexel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height);
        pass(downM, down[i]);
      }
      for (let i = LEVELS - 1; i > 0; i--) {
        upM.uniforms.tSrc.value = down[i].texture; upM.uniforms.uTexel.value.set(1 / down[i].width, 1 / down[i].height);
        pass(upM, down[i - 1]);
      }

      const u = finalM.uniforms;
      u.tFrame.value = frameTex; u.tBloom.value = down[0].texture; u.tRays.value = rays.texture;
      u.uBloom.value = grade.bloom * rainK; u.uRays.value = rayAmt; u.uRayCol.value.copy(grade.rayCol);
      u.uSpeed.value = full ? state.speed : 0; u.uVig.value = full ? .48 : .32; u.uGrain.value = full ? .016 : 0;
      u.uTime.value = t; u.uCon.value = full ? grade.con : grade.con * .6; u.uLift.value = grade.lift; u.uSat.value = grade.sat * (1 - state.rain * .12);
      u.uLo.value.copy(grade.lo); u.uHi.value.copy(grade.hi); u.uAspect.value = W / H; u.uOn.value = 1;
      pass(finalM, null);
    },
  };
}
