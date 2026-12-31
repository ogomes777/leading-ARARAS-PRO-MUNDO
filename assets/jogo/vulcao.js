// Araras World · Vulcão: coluna de fumaça, brilho da cratera, erupções com bombas de lava, ronco grave e uma corrente
// de ar quente em cima da cratera que joga a arara para o alto.
import * as THREE from 'three';

export function createVolcano({scene, WORLD, height, shared, G, MOB, audio, CFG, onEvent}) {
  const V = WORLD.volc, rim = V.h * Math.pow(1 - V.cr / V.r, 1.32), top = new THREE.Vector3(V.x, rim, V.z);
  // ---------- fumaça (tudo na GPU: cada partícula sobe, abre e some num ciclo) ----------
  const NS = MOB ? 220 : 520, sa = new Float32Array(NS * 4);
  for (let i = 0; i < NS; i++) sa.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3)); sg.setAttribute('aS', new THREE.BufferAttribute(sa, 4));
  const smokeMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {uT: {value: 0}, uNight: {value: 0}, uErupt: {value: 0}, uTop: {value: top.clone()}}]),
    vertexShader: `attribute vec4 aS;uniform float uT,uErupt;uniform vec3 uTop;varying float vA,vK,vH;
      #include <fog_pars_vertex>
      void main(){float life=fract(aS.x+uT*(.018+aS.y*.01)*(1.+uErupt*1.5));float H=life*(900.+aS.z*500.);
        float ang=aS.w*6.283+life*2.;float rad=(18.+life*260.)*(.4+aS.y*.6);
        vec3 p=uTop+vec3(cos(ang)*rad+life*life*420.,H,sin(ang)*rad+life*life*140.);
        vec4 mvPosition=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
        gl_PointSize=min(900.,(60.+life*420.)*(1.+uErupt*.4)*300./-mvPosition.z);
        vA=smoothstep(0.,.08,life)*(1.-smoothstep(.55,1.,life));vK=1.-life;vH=aS.z;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uNight,uErupt;varying float vA,vK,vH;
      #include <fog_pars_fragment>
      void main(){vec2 d=gl_PointCoord-.5;float r=length(d);float n=sin(d.x*13.+vH*20.)*sin(d.y*11.-vH*9.)*.12;float a=smoothstep(.5,.15,r+n)*vA*.55;if(a<.01)discard;
        vec3 c=mix(vec3(.32,.3,.3),vec3(.62,.6,.58),vH)*(1.-uNight*.75);c+=vec3(1.,.35,.06)*pow(vK,6.)*(.4+uNight*1.2+uErupt);
        gl_FragColor=vec4(c,a);
        #include <fog_fragment>
      }`});
  const smoke = new THREE.Points(sg, smokeMat); smoke.frustumCulled = false; smoke.renderOrder = 5; scene.add(smoke);
  // ---------- brilho da cratera ----------
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,200,120,1)'); gr.addColorStop(.25, 'rgba(255,110,30,.55)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false}));
  glow.position.copy(top).y -= 40; glow.scale.setScalar(380); glow.renderOrder = 6; scene.add(glow);
  // ---------- bombas de lava (CPU, só durante a erupção) ----------
  const NB = MOB ? 70 : 160, bp = new Float32Array(NB * 3), bv = new Float32Array(NB * 3), bl = new Float32Array(NB);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('aL', new THREE.BufferAttribute(bl, 1));
  const bombs = new THREE.Points(bg, new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: 'attribute float aL;varying float vL;void main(){vL=aL;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aL>0.?min(140.,(10.+aL*14.)*300./-mv.z):0.;gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying float vL;void main(){if(vL<=0.)discard;float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.05,d);gl_FragColor=vec4(mix(vec3(1.,.25,.02),vec3(1.,.85,.45),smoothstep(.2,0.,d))*a,a);}'}));
  bombs.frustumCulled = false; bombs.renderOrder = 7; scene.add(bombs);
  let bh = 0; function bomb() { const i = bh; bh = (bh + 1) % NB; const a = Math.random() * 6.283, s = 8 + Math.random() * 38;
    bp.set([V.x + Math.cos(a) * 20, rim - 20, V.z + Math.sin(a) * 20], i * 3); bv.set([Math.cos(a) * s, 70 + Math.random() * 70, Math.sin(a) * s], i * 3); bl[i] = 1; }

  // ---------- som: ronco grave constante perto do vulcão e estrondo na erupção ----------
  let snd = null;
  function sound(AC) { if (snd) return snd; const sr = AC.sampleRate, b = AC.createBuffer(1, sr * 3, sr), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) { l = (l + .015 * (Math.random() * 2 - 1)) / 1.015; d[i] = l * 5; }
    const s = AC.createBufferSource(); s.buffer = b; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 140; const g = AC.createGain(); g.gain.value = 0;
    s.connect(f).connect(g).connect(AC.destination); s.start(); snd = {g, f}; return snd; }
  function boom(AC, vol) { const sr = AC.sampleRate, n = sr * 3.5 | 0, b = AC.createBuffer(1, n, sr), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; l = (l + .03 * (Math.random() * 2 - 1)) / 1.03; d[i] = l * 6 * (Math.exp(-t * 1.1) + .5 * Math.exp(-Math.abs(t - .6) * 3)); }
    const s = AC.createBufferSource(); s.buffer = b; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; const g = AC.createGain(); g.gain.value = vol;
    s.connect(f).connect(g).connect(AC.destination); s.start(); }

  let nextE = 25 + Math.random() * 20, erupt = 0, braved = false, hintT = -99;
  const api = {
    top, rim,
    get erupting() { return erupt > 0; },
    erupt() { erupt = 7; braved = false; const AC = audio(); const dist = Math.hypot(G.pos.x - V.x, G.pos.z - V.z);
      if (AC && CFG.sound !== false && dist < 4200) setTimeout(() => boom(AC, Math.min(.9, 900 / Math.max(500, dist)) * (CFG.sfx ?? .8)), Math.min(4000, dist / 340 * 1000));
      onEvent && onEvent('erupt', dist); },
    update(dt, t) {
      smokeMat.uniforms.uT.value = t; smokeMat.uniforms.uNight.value = shared.uNight.value;
      nextE -= dt; if (nextE <= 0) { nextE = 40 + Math.random() * 35; api.erupt(); }
      if (erupt > 0) { erupt -= dt; for (let k = 0; k < (MOB ? 1 : 3); k++) if (Math.random() < .7) bomb(); }
      smokeMat.uniforms.uErupt.value += ((erupt > 0 ? 1 : 0) - smokeMat.uniforms.uErupt.value) * Math.min(1, dt * 1.5);
      const e = smokeMat.uniforms.uErupt.value, n = shared.uNight.value;
      glow.material.opacity = (.35 + n * .55 + e * .6) * (.85 + .15 * Math.sin(t * 2.3)); glow.scale.setScalar(380 + e * 260);
      let live = false;
      for (let i = 0; i < NB; i++) { if (bl[i] <= 0) continue; live = true; bv[i * 3 + 1] -= 32 * dt;
        bp[i * 3] += bv[i * 3] * dt; bp[i * 3 + 1] += bv[i * 3 + 1] * dt; bp[i * 3 + 2] += bv[i * 3 + 2] * dt; bl[i] -= dt * .18;
        if (bp[i * 3 + 1] < height(bp[i * 3], bp[i * 3 + 2])) bl[i] = 0; }
      bombs.visible = live; if (live) { bg.attributes.position.needsUpdate = true; bg.attributes.aL.needsUpdate = true; }
      // corrente quente: em cima da cratera a arara sobe
      const dh = Math.hypot(G.pos.x - V.x, G.pos.z - V.z);
      if (G.phase === 'free' && dh < V.cr * 1.7 && G.pos.y < rim + 650) { const k = (1 - dh / (V.cr * 1.7)) * (1 - Math.max(0, G.pos.y - rim) / 650);
        G.pos.y += (26 + e * 30) * k * dt; if (t - hintT > 30) { hintT = t; onEvent && onEvent('updraft'); }
        if (erupt > 0 && !braved) { braved = true; onEvent && onEvent('brave'); } }
      // som
      const AC = audio(); if (AC && AC.state === 'running') { const S = sound(AC), dd = Math.hypot(dh, G.pos.y - rim);
        S.g.gain.setTargetAtTime(CFG.sound === false || window.PAUSED ? 0 : Math.pow(Math.max(0, 1 - dd / 2600), 2) * (.35 + e * .5) * (CFG.sfx ?? .8), AC.currentTime, .5); }
    },
  };
  return api;
}
