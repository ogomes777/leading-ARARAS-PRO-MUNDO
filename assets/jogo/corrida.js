// Araras World · Corrida de Orientação ("Fly Sim"): uma pista de controles numerados pelo mapa. Você passa por dentro
// de cada anel na ordem, escolhendo o próprio caminho entre eles, contra o relógio e contra o seu fantasma (o melhor
// voo salvo neste aparelho). Outdoors dos patrocinadores ficam ao lado dos controles.
import * as THREE from 'three';

// pista (só dados, usada também pelos outdoors antes da mata ser plantada)
export function raceCourse(WORLD) {
  const C = id => WORLD.corridors.find(c => c.id === id), L = WORLD.lakes, B = WORLD.bar, P = WORLD.plunge;
  const tr = (id, z, name) => ({x: C(id).x(z), z, alt: 7, r: 10, name, trail: true});
  const pts = [
    {x: L[4].x, z: L[4].z, alt: 9, r: 15, name: 'Lagoa Dourada'},
    tr('sul', -1260, 'Trilha do Sul'),
    {x: L[1].x, z: L[1].z, alt: 9, r: 15, name: 'Lagoa das Garças'},
    tr('cerrado', -820, 'Trilha do Cerrado'),
    {x: P.x - 60, z: P.z, alt: 16, r: 15, name: 'Cachoeira do Chapadão'},
    tr('leste', 450, 'Trilha do Leste'),
    tr('buriti', 360, 'Vereda dos Buritis'),
    {x: L[5].x, z: L[5].z, alt: 9, r: 15, name: 'Lagoa do Oeste'},
    {x: L[3].x, z: L[3].z, alt: 9, r: 15, name: 'Lagoa do Norte'},
    {x: B.x, z: B.z - 140, alt: 26, r: 15, name: 'Araras'},
    tr('norte', 1760, 'Trilha do Norte'),
    {x: C('patrocinio').x(1720), z: 1720, alt: 8, r: 13, name: 'Alameda dos Patrocinadores'},
    {x: C('patrocinio').x(2020), z: 2020, alt: 8, r: 13, name: 'Alameda dos Patrocinadores'},
    {x: C('patrocinio').x(2300), z: 2300, alt: 9, r: 14, name: 'Chegada', finish: true},
  ];
  const T0 = WORLD.tunnelStart;
  return {id: 'set77', name: 'Circuito SET77', start: {x: T0.x, z: T0.z + 380, alt: 55}, pts};
}

const fmt = s => { const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(2).replace('.', ','); };
export const fmtTime = fmt;

export function createRace({scene, WORLD, height, G, cam, chime, toast, $, onFinish, MOB}) {
  const course = raceCourse(WORLD), N = course.pts.length;
  const yOf = p => Math.max(height(p.x, p.z), WORLD.water) + Math.max(p.alt, (p.r || 0) + 3);
  for (const p of course.pts) p.y = yOf(p);
  const S = course.start; S.y = yOf(S);
  // tamanho da pista e tempos das medalhas (em relação a um voo "perfeito" de ~78 m/s)
  let len = 0; { let a = S; for (const p of course.pts) { len += Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z); a = p; } }
  const PAR = {ouro: len / 70, prata: len / 58, bronze: len / 46};
  // orientação de cada anel: do controle anterior para o próximo
  course.pts.forEach((p, i) => { const a = i ? course.pts[i - 1] : S, b = course.pts[i + 1] || p;
    const d = new THREE.Vector3(b.x - a.x, 0, b.z - a.z); if (d.lengthSq() < 1) d.set(p.x - a.x, 0, p.z - a.z); p.n = d.normalize(); });

  // ---------- visual: só o controle atual (dourado, com feixe de luz) e o seguinte (apagado) ----------
  const ringGeo = new THREE.TorusGeometry(1, .09, 10, 48);
  const mk = (col, op) => new THREE.MeshBasicMaterial({color: col, transparent: true, opacity: op, depthWrite: false, toneMapped: false, fog: false});
  const ringCur = new THREE.Mesh(ringGeo, mk(0xffc93a, 1)), ringNext = new THREE.Mesh(ringGeo, mk(0xffffff, .35));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1, .22, 8, 48), new THREE.MeshBasicMaterial({color: 0xffb020, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false}));
  ringCur.add(halo);
  const beamMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, uniforms: {uT: {value: 0}, uC: {value: new THREE.Color(0xffc040)}},
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float uT;uniform vec3 uC;varying vec2 vU;void main(){float e=1.-abs(vU.x-.5)*2.;float a=pow(e,2.2)*(1.-vU.y)*(.7+.3*sin(vU.y*40.-uT*6.))*1.4;gl_FragColor=vec4(uC*a,a);}'});
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 420, 16, 1, true), beamMat); beam.position.y = 210;
  const beamG = new THREE.Group(); beamG.add(beam);
  const numCv = document.createElement('canvas'); numCv.width = 256; numCv.height = 128; const numTex = new THREE.CanvasTexture(numCv);
  const num = new THREE.Sprite(new THREE.SpriteMaterial({map: numTex, transparent: true, depthWrite: false, toneMapped: false, fog: false})); num.scale.set(16, 8, 1);
  const grp = new THREE.Group(); grp.add(ringCur, ringNext, beamG, num); grp.visible = false; scene.add(grp);
  for (const o of [ringCur, ringNext, halo, beam, num]) { o.frustumCulled = false; o.renderOrder = 7; }
  function label(i) { const g = numCv.getContext('2d'), p = course.pts[i]; g.clearRect(0, 0, 256, 128); g.font = '800 92px Archivo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.strokeStyle = 'rgba(16,24,48,.8)'; const t = p.finish ? '🏁' : String(i + 1); g.strokeText(t, 128, 66); g.fillStyle = '#ffd257'; g.fillText(t, 128, 66); numTex.needsUpdate = true; }
  function place(m, p) { m.position.set(p.x, p.y, p.z); m.scale.setScalar(p.r); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.n); }
  function show() { const p = course.pts[R.cp], q = course.pts[R.cp + 1]; place(ringCur, p); beamG.position.set(p.x, p.y + p.r, p.z); num.position.set(p.x, p.y + p.r + 7, p.z); label(R.cp);
    beamMat.uniforms.uC.value.set(p.finish ? 0xfff3c0 : 0xffc040); ringNext.visible = !!q; if (q) place(ringNext, q); }

  // ---------- fantasma: o melhor voo salvo (posição a cada 0,1 s) ----------
  const KEY = 'aw-race-' + course.id;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  let best = load();
  const ghostMat = new THREE.SpriteMaterial({color: 0x9fe8ff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false,
    map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(160,230,255,.7)'); gr.addColorStop(1, 'rgba(80,180,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })()});
  const ghost = new THREE.Sprite(ghostMat); ghost.scale.setScalar(6); ghost.renderOrder = 8; ghost.visible = false; scene.add(ghost);
  const TL = 40, trailPos = new Float32Array(TL * 3), trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const ghostTrail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({color: 0x9fe8ff, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
  ghostTrail.frustumCulled = false; ghostTrail.visible = false; scene.add(ghostTrail);
  function ghostAt(t, out) { const P = best.path, n = P.length / 3, f = Math.min(n - 1, t * 10), i = Math.floor(f), k = f - i, j = Math.min(n - 1, i + 1);
    out.set(P[i * 3] + (P[j * 3] - P[i * 3]) * k, P[i * 3 + 1] + (P[j * 3 + 1] - P[i * 3 + 1]) * k, P[i * 3 + 2] + (P[j * 3 + 2] - P[i * 3 + 2]) * k); return out; }

  // ---------- HUD ----------
  const hud = $('raceHud'), hT = $('raceTime'), hC = $('raceCp'), hD = $('raceDelta'), cd = $('raceCount');
  const R = {on: false, cp: 0, t: 0, count: 0, splits: [], path: [], rec: 0, prev: new THREE.Vector3(), lastDelta: 0};
  const v = new THREE.Vector3(), seg = new THREE.Vector3(), tmp = new THREE.Vector3();
  function beep(f, d = .18) { chime([f], d, .07, 'triangle'); }
  function lock() { G.pos.set(S.x, S.y, S.z); const p = course.pts[0]; G.yaw = Math.atan2(p.x - S.x, p.z - S.z); G.pitch = 0; G.roll = 0; G.speed = 34; }

  const api = {
    course, PAR, len,
    get active() { return R.on; },
    get best() { return best; },
    target() { const p = course.pts[R.cp]; return tmp.set(p.x, p.y, p.z); },
    start() {
      best = load(); R.on = true; R.cp = 0; R.t = 0; R.count = 3.6; R.splits = []; R.path = []; R.rec = 0; R.lastDelta = 0;
      lock(); R.prev.copy(G.pos); grp.visible = true; show(); hud.hidden = false; hC.textContent = '1/' + N; hT.textContent = fmt(0); hD.textContent = ''; hD.className = '';
      ghost.visible = ghostTrail.visible = !!(best && best.path && best.path.length > 6); cd.hidden = false; cd.textContent = '3'; beep(440);
      toast(best ? 'Corrida contra o seu fantasma · melhor tempo ' + fmt(best.time) : 'Passe por dentro do controle 1 · siga a luz dourada');
    },
    abort() { R.on = false; grp.visible = false; ghost.visible = ghostTrail.visible = false; hud.hidden = true; cd.hidden = true; },
    update(dt) {
      if (!R.on) return;
      beamMat.uniforms.uT.value += dt; halo.material.opacity = .2 + .12 * Math.sin(beamMat.uniforms.uT.value * 5);
      ringCur.rotation.z += dt * .6;
      if (R.count > 0) {   // contagem 3, 2, 1, VAI (a arara espera parada na largada)
        const before = Math.ceil(R.count - .6); R.count -= dt; const now = Math.ceil(R.count - .6); lock(); R.prev.copy(G.pos);
        if (now !== before) { if (now > 0) { cd.textContent = String(now); beep(440); } else { cd.textContent = 'VAI!'; beep(880, .4); G.boostT = .9; } }
        if (R.count <= 0) setTimeout(() => { cd.hidden = true; }, 500);
        return;
      }
      R.t += dt; hT.textContent = fmt(R.t);
      R.rec += dt; while (R.rec >= .1) { R.rec -= .1; R.path.push(Math.round(G.pos.x * 10) / 10, Math.round(G.pos.y * 10) / 10, Math.round(G.pos.z * 10) / 10); }
      if (ghost.visible) { ghostAt(R.t, ghost.position); for (let i = 0; i < TL; i++) { ghostAt(Math.max(0, R.t - i * .06), v); trailPos.set([v.x, v.y, v.z], i * 3); } trailGeo.attributes.position.needsUpdate = true; }
      // passou por dentro do anel? (teste do segmento percorrido neste quadro contra o disco do controle)
      const p = course.pts[R.cp]; seg.subVectors(G.pos, R.prev); const c = tmp.set(p.x, p.y, p.z);
      const L2 = seg.lengthSq(); let k = L2 > 0 ? v.subVectors(c, R.prev).dot(seg) / L2 : 0; k = Math.max(0, Math.min(1, k));
      const d = v.copy(R.prev).addScaledVector(seg, k).distanceTo(c); R.prev.copy(G.pos);
      if (d < p.r * 1.08) {
        R.splits.push(R.t);
        let dl = null; if (best && best.splits[R.cp] != null) { dl = R.t - best.splits[R.cp]; hD.textContent = (dl > 0 ? '+' : '−') + Math.abs(dl).toFixed(2).replace('.', ',') + ' s'; hD.className = dl > 0 ? 'slow' : 'fast'; }
        if (p.finish) { api.finish(); return; }
        chime([660 + R.cp * 30, 990 + R.cp * 30], .35, .06, 'sine'); G.boostT = Math.max(G.boostT, .35);
        R.cp++; hC.textContent = (R.cp + 1) + '/' + N; show();
        if (course.pts[R.cp].finish) toast('Última reta · Chegada na Alameda dos Patrocinadores');
      }
    },
    finish() {
      const t = R.t, prev = best, rec = !prev || t < prev.time;
      chime([523, 659, 784, 1046, 1318], 1.6, .07, 'triangle');
      if (rec) { best = {time: t, splits: R.splits.slice(), path: R.path, date: Date.now()}; try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) { best.path = []; } }
      const medal = t <= PAR.ouro ? 'ouro' : t <= PAR.prata ? 'prata' : t <= PAR.bronze ? 'bronze' : null;
      api.abort(); onFinish({time: t, prev: prev && prev.time, record: rec, medal, splits: R.splits.slice()});
    },
  };
  return api;
}
