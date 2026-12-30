// Araras World · tempo e clima: o dia passa sozinho (amanhecer → dia → pôr do sol → noite) e o clima
// muda com ele (chuva de manhã, tempestade com raios e rajadas à noite). Relógio discreto junto do mapa.
import * as THREE from 'three';
import {THEMES, mixTheme} from './world.js?v=0915';

// ciclo de 10 min: [início da fase, tema]; entre uma fase e a seguinte há uma transição suave
const DAY = 600;
const KEYS = [[0, 'amanhecer'], [.08, 'amanhecer'], [.16, 'dia'], [.42, 'dia'], [.50, 'por'], [.56, 'por'], [.64, 'noite'], [.90, 'noite'], [1, 'amanhecer']];
const HOURS = [[0, 5.5], [.16, 8], [.42, 16], [.50, 17.5], [.56, 18.5], [.64, 19.5], [.90, 28.5], [1, 29.5]];
const IMPK = {amanhecer: .8, dia: 1, por: .82, noite: .24};
const lerpK = (K, u) => { for (let i = 0; i < K.length - 1; i++) if (u <= K[i + 1][0]) { const f = (u - K[i][0]) / (K[i + 1][0] - K[i][0] || 1); return [K[i], K[i + 1], f]; } return [K[K.length - 1], K[K.length - 1], 0]; };
const smooth = f => f * f * (3 - 2 * f);

export function createClima(X) {
  const {world, post, birdLight, scene, cam, G, CFG, toast, chime, audio, $, onStorm} = X;
  const S = {u: 0, T: THEMES.amanhecer, name: 'amanhecer', night: 0, hour: 5.5, weather: 'clear', flash: 0, push: new THREE.Vector3(), shake: 0, running: false};
  let applyT = 0, wT = 50 + Math.random() * 40, stormHits = 0, nightStorm = false;
  const isAuto = () => CFG.theme === 'auto' || !THEMES[CFG.theme];

  // ---------- céu e luz ----------
  function apply(force) {
    const [a, b, f0] = lerpK(KEYS, S.u), f = smooth(f0), A = THEMES[a[1]], B = THEMES[b[1]];
    S.T = a[1] === b[1] ? A : mixTheme(A, B, f); S.name = f < .5 ? a[1] : b[1]; S.night = S.T.night;
    const hh = lerpK(HOURS, S.u); S.hour = (hh[0][1] + (hh[1][1] - hh[0][1]) * hh[2]) % 24;
    world.applyTheme(S.T, S.name, IMPK[a[1]] + (IMPK[b[1]] - IMPK[a[1]]) * f);
    post.setMix(a[1], b[1], f); birdLight(S.T);
    base.hemi = world.lights.hemi.intensity; base.sun = world.lights.sun.intensity;
  }
  const base = {hemi: 1, sun: 1};

  // ---------- relógio ----------
  const clock = $('clock');
  function drawClock() {
    if (!clock) return;
    const h = S.hour, day = h >= 5 && h < 19, k = day ? (h - 5) / 14 : ((h - 19 + 24) % 24) / 10;   // posição no arco
    const a = Math.PI * (1 - Math.min(1, Math.max(0, k))), x = 20 + Math.cos(a) * 15, y = 17 - Math.sin(a) * 12;
    const hm = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 6) * 10).padStart(2, '0');
    const st = S.weather === 'storm' ? '<path d="M33 1 29 7h3l-1 4 4-6h-3z" fill="#bfe0ff"/>' : S.weather === 'warn' ? '<circle cx="33" cy="4" r="2" fill="#9fb4d8"/>' : '';
    clock.innerHTML = `<svg viewBox="0 0 40 20" width="40" height="20" aria-hidden="true"><path d="M5 17a15 12 0 0 1 30 0" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.2" stroke-dasharray="2 2.4"/><line x1="2" y1="17.5" x2="38" y2="17.5" stroke="rgba(255,255,255,.45)" stroke-width="1"/>`
      + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${day ? 3.4 : 2.8}" fill="${day ? (h < 7 || h > 16.5 ? '#ffb36b' : '#ffd65a') : '#e6ecff'}"/>${st}</svg><b>${hm}</b>`;
    clock.title = (S.night > .5 ? 'Noite' : S.name === 'amanhecer' ? 'Amanhecer' : S.name === 'por' ? 'Pôr do sol' : 'Dia') + ' · ' + hm;
    clock.classList.toggle('dusk', S.u > .44 && S.u < .64);
  }

  // ---------- raios: canal principal com galhos e sub-galhos, núcleo branco, halo azul suave (perfil gaussiano no shader),
  // líder que desce em ~90 ms antes do clarão, re-descargas piscando e clarão no chão ----------
  const boltMatBase = new THREE.ShaderMaterial({transparent: true, depthWrite: false, depthTest: true, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: {uOp: {value: 1}, uRev: {value: 1}, uCol: {value: new THREE.Color(0xdfe9ff)}, uGlow: {value: 0}},
    vertexShader: 'attribute float aT,aW;varying float vT,vW;void main(){vT=aT;vW=aW;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uOp,uRev,uGlow;uniform vec3 uCol;varying float vT,vW;
      void main(){if(vT>uRev)discard;float tip=smoothstep(uRev,uRev-.04,vT);
        float a=uGlow>.5?exp(-vW*vW*3.)*.35:exp(-vW*vW*9.)+exp(-vW*vW*40.)*.8;
        vec3 c=uGlow>.5?vec3(.45,.6,1.):mix(uCol,vec3(1.),exp(-vW*vW*30.));gl_FragColor=vec4(c*a*uOp*tip,a*uOp*tip);}`});
  const bolts = [], warns = [];
  const glowMat = new THREE.MeshBasicMaterial({color: 0x9fc4ff, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide});
  const ringGeo = new THREE.RingGeometry(10, 26, 40); ringGeo.rotateX(-Math.PI / 2);
  const flashTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(190,215,255,.6)'); gr.addColorStop(1, 'rgba(120,160,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  // fita virada para a câmera; aT = posição ao longo do raio (0 no céu, 1 no chão), aW = -1..1 através da largura
  function ribbon(pts, w0, w1, t0, t1, right, out) {
    const n = pts.length, base = out.pos.length / 3;
    pts.forEach((p, i) => { const f = i / (n - 1), w = w0 + (w1 - w0) * f, t = t0 + (t1 - t0) * f;
      out.pos.push(p.x - right.x * w, p.y - right.y * w, p.z - right.z * w, p.x + right.x * w, p.y + right.y * w, p.z + right.z * w); out.t.push(t, t); out.w.push(-1, 1);
      if (i) { const k = base + i * 2; out.idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
  }
  function jag(a, b, n, amp) { const out = []; for (let i = 0; i <= n; i++) { const f = i / n, e = Math.sin(f * Math.PI); out.push(new THREE.Vector3().lerpVectors(a, b, f).add(new THREE.Vector3((Math.random() - .5) * amp * e, (Math.random() - .5) * amp * .3 * e, (Math.random() - .5) * amp * e))); } return out; }
  function boltGeo(top, bot) {
    const right = new THREE.Vector3().subVectors(top, cam.position).cross(new THREE.Vector3(0, 1, 0)).normalize(), len = top.y - bot.y;
    const core = {pos: [], t: [], w: [], idx: []}, halo = {pos: [], t: [], w: [], idx: []};
    // canal principal em zigue-zague fractal (dois níveis de detalhe)
    const coarse = jag(top, bot, 9, len * .16), main = [];
    for (let i = 0; i < coarse.length - 1; i++) { const seg = jag(coarse[i], coarse[i + 1], 4, len * .025); if (i) seg.shift(); main.push(...seg); }
    ribbon(main, 1.1 + len * .0018, .7 + len * .001, 0, 1, right, core); ribbon(main, 7 + len * .008, 5 + len * .006, 0, 1, right, halo);
    const nb = 4 + Math.floor(Math.random() * 4);
    for (let b = 0; b < nb; b++) {
      const si = 3 + Math.floor(Math.random() * (main.length * .7)), st = main[si], tf = si / (main.length - 1), L = len * (.12 + Math.random() * .25);
      const dir = new THREE.Vector3((Math.random() - .5) * 2, -.6 - Math.random() * .8, (Math.random() - .5) * 2).normalize();
      const br = jag(st, st.clone().addScaledVector(dir, L), 10, L * .35); ribbon(br, .7 + len * .0009, .15, tf, tf + .25, right, core); ribbon(br, 3.5, 1, tf, tf + .25, right, halo);
      if (Math.random() < .6) { const sj = br[4 + Math.floor(Math.random() * 4)], d2 = dir.clone().add(new THREE.Vector3((Math.random() - .5) * 1.6, -.3, (Math.random() - .5) * 1.6)).normalize();
        const sb = jag(sj, sj.clone().addScaledVector(d2, L * .45), 6, L * .2); ribbon(sb, .35, .08, tf + .1, tf + .3, right, core); }
    }
    const mk = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(o.t, 1)); g.setAttribute('aW', new THREE.Float32BufferAttribute(o.w, 1)); g.setIndex(o.idx); return g; };
    return [mk(core), mk(halo)];
  }
  function thunder(dist, vol = 1) {   // estalo seco quando é perto + ronco que rola e vai sumindo
    if (CFG.sound === false) return; const AC = audio(); if (!AC) return;
    const t0 = AC.currentTime + Math.min(3.2, dist / 340), dur = 3.2 + Math.min(2.5, dist / 500), sr = AC.sampleRate, V = (CFG.sfx ?? .8) * vol;
    const out = AC.createGain(); out.gain.value = 1; out.connect(AC.destination);
    if (dist < 700) {   // estalo: ruído branco curtíssimo, agudo, com eco
      const n = Math.floor(sr * .35), cb = AC.createBuffer(2, n, sr);
      for (let ch = 0; ch < 2; ch++) { const d = cb.getChannelData(ch); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * (Math.exp(-t * 38) + .35 * Math.exp(-Math.abs(t - .045 - ch * .01) * 90) + .2 * Math.exp(-Math.abs(t - .12) * 60)); } }
      const cs = AC.createBufferSource(); cs.buffer = cb; const hp = AC.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900; const cg = AC.createGain();
      cg.gain.value = Math.min(.9, 260 / Math.max(80, dist)) * V * .8; cs.connect(hp).connect(cg).connect(out); cs.start(t0);
    }
    const n = Math.floor(sr * dur), buf = AC.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let last = 0, roll = 0;
      for (let i = 0; i < n; i++) { const t = i / sr, w = Math.random() * 2 - 1; last = (last + .025 * w) / 1.025;
        if (Math.random() < 4 / sr) roll = 1; roll *= .99993;   // novos "rolos" do trovão em momentos aleatórios
        d[i] = last * 3.4 * (.55 + roll * .9 + .3 * Math.sin(t * (6 + ch))); } }
    const src = AC.createBufferSource(); src.buffer = buf; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(dist < 300 ? 1800 : 600, t0); lp.frequency.exponentialRampToValueAtTime(220, t0 + dur);
    const g = AC.createGain(), v = Math.min(.6, 180 / Math.max(160, dist)) * V;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + (dist < 300 ? .03 : .35)); g.gain.exponentialRampToValueAtTime(v * .4, t0 + 1.1); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    src.connect(lp).connect(g).connect(out); src.start(t0); src.stop(t0 + dur + .1);
  }
  function strike(at, hazard) {
    at = new THREE.Vector3(at.x, 0, at.z);
    const gy = Math.max(X.height(at.x, at.z), 0), top = new THREE.Vector3(at.x + (Math.random() - .5) * 120, Math.max(gy + 260, 520), at.z + (Math.random() - .5) * 120);
    const [g, h] = boltGeo(top, new THREE.Vector3(at.x, gy, at.z)), mc = boltMatBase.clone(), mg = boltMatBase.clone(); mg.uniforms.uGlow.value = 1;
    const m = new THREE.Mesh(g, mc), mh = new THREE.Mesh(h, mg), fl = new THREE.Sprite(new THREE.SpriteMaterial({map: flashTex, color: 0xcfe0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false}));
    fl.position.set(at.x, gy + 8, at.z); fl.scale.setScalar(120); fl.material.opacity = 0;
    m.frustumCulled = mh.frustumCulled = false; m.renderOrder = mh.renderOrder = fl.renderOrder = 6; scene.add(m, mh, fl); bolts.push({m, mh, fl, t: 0, re: Math.random() < .7 ? .18 + Math.random() * .12 : 9});
    const dist = at.distanceTo(cam.position); S.flash = Math.max(S.flash, Math.min(1, 700 / Math.max(300, dist)));
    thunder(dist);
    if (hazard && G.phase === 'free') {
      const dx = G.pos.x - at.x, dz = G.pos.z - at.z, near = Math.hypot(dx, dz) < 30 && G.pos.y < top.y;
      if (near) { stormHits++; G.speed *= .62; S.shake = 1; X.onHit && X.onHit(); }
    }
  }
  function warnAt(p) {   // aviso no chão: o raio cai ali em 1,2 s
    const gy = Math.max(X.height(p.x, p.z), 0) + .6; const m = new THREE.Mesh(ringGeo, glowMat.clone()); m.position.set(p.x, gy, p.z); m.renderOrder = 6; scene.add(m);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.5, 560, 10, 1, true), glowMat.clone()); col.position.set(p.x, gy + 280, p.z); col.material.opacity = 0; scene.add(col);
    warns.push({m, col, p: p.clone(), t: 0});
  }

  // ---------- clima ----------
  function setWeather(w) {
    S.weather = w;
    if (w === 'clear') world.setRain(0);
    else if (w === 'rain') { world.setRain(.75); toast('Começou a chover'); }
    else if (w === 'warn') { world.setRain(.45); toast('Tempestade se aproximando…'); thunder(1400, .8); }
    else if (w === 'storm') { world.setRain(1.35); stormHits = 0; toast('Tempestade! Cuidado com os raios'); onStorm && onStorm('start'); }
  }
  function weatherStep(dt) {
    if (CFG.rainAuto === false) { if (S.weather !== 'clear') setWeather('clear'); return; }
    const auto = isAuto(), night = auto ? S.u > .62 && S.u < .9 : CFG.theme === 'noite';
    if (!night) nightStorm = false;
    wT -= dt;
    if (S.weather === 'storm') {
      if (wT <= 0 || !night) { onStorm && onStorm('end', stormHits); setWeather('clear'); wT = auto ? 60 + Math.random() * 40 : 120 + Math.random() * 60; nightStorm = auto; }
      return;
    }
    if (S.weather === 'warn') { if (wT <= 0) { setWeather('storm'); wT = 45 + Math.random() * 20; } return; }
    if (S.weather === 'rain') { if (wT <= 0) { setWeather('clear'); wT = 90 + Math.random() * 90; } return; }
    // tempo firme: à noite, uma tempestade por noite (anunciada); de dia, chuva de vez em quando
    if (night && !nightStorm && (auto ? S.u > .66 : wT <= 0)) { nightStorm = true; setWeather('warn'); wT = 10; return; }
    if (wT <= 0) { if (!night && Math.random() < .6) { setWeather('rain'); wT = 35 + Math.random() * 20; } else wT = 60 + Math.random() * 60; }
  }
  let boltT = 3;
  function stormStep(dt) {
    if (S.weather !== 'storm' && S.weather !== 'warn') { S.push.multiplyScalar(Math.pow(.2, dt)); return; }
    const k = S.weather === 'storm' ? 1 : .3;
    // rajadas: empurram a arara de lado (mais fortes no alto)
    const g = (Math.sin(G.t * .7) * .6 + Math.sin(G.t * 1.9 + 1) * .4) * k * (G.pos.y > 120 ? 16 : 10);
    const dir = new THREE.Vector3(Math.cos(G.t * .05), 0, Math.sin(G.t * .05));
    S.push.lerp(dir.multiplyScalar(g), 1 - Math.exp(-2 * dt));
    boltT -= dt;
    if (boltT <= 0) {
      if (S.weather === 'warn') { boltT = 4 + Math.random() * 3; strike(G.pos.clone().add(new THREE.Vector3((Math.random() - .5) * 3000, 0, (Math.random() - .5) * 3000)).setY(0), false); return; }
      boltT = 2.2 + Math.random() * 3.2;
      if (G.phase === 'free' && Math.random() < .45) {   // perto: aviso no caminho da arara
        const fw = new THREE.Vector3(Math.sin(G.yaw), 0, Math.cos(G.yaw)), rt = new THREE.Vector3(fw.z, 0, -fw.x);
        warnAt(G.pos.clone().addScaledVector(fw, G.speed * 1.4 + 20).addScaledVector(rt, (Math.random() - .5) * 50));
      } else { const a = Math.random() * 6.28, d = 260 + Math.random() * 1400; strike(new THREE.Vector3(G.pos.x + Math.cos(a) * d, 0, G.pos.z + Math.sin(a) * d), false); }
    }
  }
  function fxStep(dt) {
    for (let i = warns.length - 1; i >= 0; i--) { const w = warns[i]; w.t += dt; const pulse = .25 + .25 * Math.sin(w.t * 22);
      w.m.material.opacity = pulse + w.t * .3; w.m.scale.setScalar(1.4 - w.t * .35); w.col.material.opacity = (.04 + w.t * .12) * (.5 + .5 * Math.sin(w.t * 40));
      if (w.t > 1.2) { scene.remove(w.m, w.col); w.m.material.dispose(); w.col.geometry.dispose(); w.col.material.dispose(); warns.splice(i, 1); strike(w.p, true); } }
    for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t += dt; const L = .09, rev = Math.min(1, b.t / L);   // líder descendo, depois clarão e re-descargas
      const after = b.t - L, on = after < 0 ? .45 : after < .07 ? 1 : (after > b.re && after < b.re + .06) ? .9 : Math.max(0, .35 * (1 - after / .55)) * (Math.random() < .3 ? .4 : 1);
      for (const mm of [b.m, b.mh]) { mm.material.uniforms.uRev.value = rev * 1.02; mm.material.uniforms.uOp.value = on; }
      b.fl.material.opacity = after < 0 ? 0 : on * .9;
      if (b.t > .75) { scene.remove(b.m, b.mh, b.fl); b.m.geometry.dispose(); b.mh.geometry.dispose(); b.m.material.dispose(); b.mh.material.dispose(); b.fl.material.dispose(); bolts.splice(i, 1); } }
    S.flash = Math.max(0, S.flash - dt * 3.2); const fl = S.flash * (S.flash > .25 ? 1 : .4 + .6 * Math.random());
    world.shared.uFlash.value = fl; world.lights.hemi.intensity = base.hemi + fl * 2.4; world.lights.sun.intensity = base.sun * (1 - Math.min(.6, world.rainLevel * .4)) + fl * 1.5;
    S.shake = Math.max(0, S.shake - dt * 1.8);
  }

  return {
    S,
    // começa sempre no amanhecer
    reset() { S.u = 0; wT = 50 + Math.random() * 40; nightStorm = false; if (S.weather !== 'clear') setWeather('clear'); apply(true); drawClock(); },
    get auto() { return isAuto(); },
    // tema fixo escolhido nas configurações: guarda a luz base (para os relâmpagos somarem por cima)
    fixed() { base.hemi = world.lights.hemi.intensity; base.sun = world.lights.sun.intensity; S.night = (THEMES[CFG.theme] || THEMES.amanhecer).night; S.T = THEMES[CFG.theme] || THEMES.amanhecer; },
    update(dt) {
      const auto = isAuto();
      if (auto) { if (G.phase === 'free' && !window.PAUSED) S.u = (S.u + dt / DAY) % 1;
        applyT -= dt; if (applyT <= 0) { applyT = .2; apply(); drawClock(); } }
      if (clock) clock.hidden = !auto;
      if (G.phase === 'free' && !window.PAUSED) { weatherStep(dt); stormStep(dt); }
      fxStep(dt);
    },
    // testes / ajuste fino
    setU(u) { S.u = ((u % 1) + 1) % 1; apply(true); drawClock(); },
    weather(w) { setWeather(w); wT = w === 'storm' ? 50 : 20; },
    strike, warnAt,
  };
}
