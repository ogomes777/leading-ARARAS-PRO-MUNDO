// Araras World · tempo e clima: o dia passa sozinho (amanhecer → dia → pôr do sol → noite) e o clima
// muda com ele (chuva de manhã, tempestade com raios e rajadas à noite). Relógio discreto junto do mapa.
import * as THREE from 'three';
import {THEMES, mixTheme} from './world.js?v=0914';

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

  // ---------- raios ----------
  const boltMat = new THREE.MeshBasicMaterial({color: 0xe6eeff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide});
  const glowMat = new THREE.MeshBasicMaterial({color: 0x9fc4ff, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide});
  const bolts = [], warns = [];
  const ringGeo = new THREE.RingGeometry(10, 26, 40); ringGeo.rotateX(-Math.PI / 2);
  function ribbon(pts, w, right) {
    const pos = [], idx = [];
    pts.forEach((p, i) => { pos.push(p.x - right.x * w, p.y - right.y * w, p.z - right.z * w, p.x + right.x * w, p.y + right.y * w, p.z + right.z * w); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  }
  function boltGeo(top, bot) {
    const right = new THREE.Vector3().subVectors(top, cam.position).cross(new THREE.Vector3(0, 1, 0)).normalize();
    const main = [], n = 22, len = top.y - bot.y; let p = top.clone();
    for (let i = 0; i <= n; i++) { const f = i / n; main.push(new THREE.Vector3().lerpVectors(top, bot, f).add(new THREE.Vector3((Math.random() - .5) * len * .09 * (1 - f * .6), 0, (Math.random() - .5) * len * .09 * (1 - f * .6)))); }
    const geos = [ribbon(main, .9 + len * .0015, right)], halo = [ribbon(main, 3.5 + len * .005, right)];
    for (let b = 0; b < 3; b++) {   // galhos
      const s = 3 + Math.floor(Math.random() * 10), br = [main[s].clone()]; p = main[s].clone(); const dx = (Math.random() - .5) * 2, dz = (Math.random() - .5) * 2;
      for (let i = 0; i < 6; i++) { p = p.clone().add(new THREE.Vector3(dx * len * .03 + (Math.random() - .5) * len * .02, -len * .035, dz * len * .03)); br.push(p); }
      geos.push(ribbon(br, .7 + len * .001, right));
    }
    const merge = gs => { const pos = [], idx = []; let o = 0; for (const g of gs) { const P = g.attributes.position.array; for (const v of P) pos.push(v); for (const i of g.index.array) idx.push(i + o); o += P.length / 3; g.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
    return [merge(geos), merge(halo)];
  }
  function thunder(dist, vol = 1) {
    if (CFG.sound === false) return; const AC = audio(); if (!AC) return;
    const t0 = AC.currentTime + Math.min(3.2, dist / 340), dur = 2.6 + Math.min(2, dist / 600), sr = AC.sampleRate;
    const buf = AC.createBuffer(1, Math.floor(sr * dur), sr), d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + .03 * w) / 1.03; d[i] = last * 3.2 * (1 + .6 * Math.sin(i / sr * 9) * Math.random()); }
    const src = AC.createBufferSource(); src.buffer = buf; const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = dist < 250 ? 1400 : 520;
    const g = AC.createGain(), v = Math.min(.55, 160 / Math.max(160, dist)) * vol * (CFG.sfx ?? .8);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + (dist < 250 ? .02 : .25)); g.gain.exponentialRampToValueAtTime(v * .35, t0 + .9); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    src.connect(lp).connect(g).connect(AC.destination); src.start(t0); src.stop(t0 + dur + .1);
  }
  function strike(at, hazard) {
    at = new THREE.Vector3(at.x, 0, at.z);
    const gy = Math.max(X.height(at.x, at.z), 0), top = new THREE.Vector3(at.x + (Math.random() - .5) * 120, Math.max(gy + 260, 520), at.z + (Math.random() - .5) * 120);
    const [g, h] = boltGeo(top, new THREE.Vector3(at.x, gy, at.z)); const m = new THREE.Mesh(g, boltMat.clone()), mh = new THREE.Mesh(h, glowMat.clone());
    m.frustumCulled = mh.frustumCulled = false; m.renderOrder = mh.renderOrder = 6; scene.add(m, mh); bolts.push({m, mh, t: 0});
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
    for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t += dt; const on = b.t < .06 || (b.t > .1 && b.t < .16) || (b.t > .22 && b.t < .3);
      b.m.material.opacity = on ? 1 : .15 * (1 - b.t / .5); b.mh.material.opacity = on ? .16 : .03;
      if (b.t > .5) { scene.remove(b.m, b.mh); b.m.geometry.dispose(); b.mh.geometry.dispose(); b.m.material.dispose(); b.mh.material.dispose(); bolts.splice(i, 1); } }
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
