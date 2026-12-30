// Araras World · jogabilidade: sequência com multiplicador, portais de vento, desafios-relâmpago,
// troféus (bronze, prata e ouro, guardados neste aparelho) e medalha da partida.
// Sem compras, sem sorteio: tudo se ganha voando.
import * as THREE from 'three';

const ICON = {
  pena: 'M12 2c4 3 6 7 4 13l-4 7-4-7C6 9 8 5 12 2zM12 6v14',
  anel: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10z',
  vento: 'M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8',
  raio: 'M13 2 3 14h7l-1 8 10-12h-7z',
  corrente: 'M9 7H7a5 5 0 0 0 0 10h2M15 7h2a5 5 0 0 1 0 10h-2M8 12h8',
  onda: 'M2 14c3-4 5-4 8 0s5 4 8 0 3-2 4-1M2 19c3-3 5-3 8 0s5 3 8 0',
  giro: 'M12 3a9 9 0 1 0 9 9h-3l4 4 4-4h-3A11 11 0 1 1 12 1z',
  veloc: 'M4 18a8 8 0 1 1 16 0M12 18l5-6',
  estrela: 'M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z',
  casa: 'M3 11 12 3l9 8M5 10v10h14V10M10 20v-6h4v6',
  mapa: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  coroa: 'M3 8l4 4 5-7 5 7 4-4-2 11H5z',
};

const TROPHIES = [
  { k: 'penas', u: 'penas', t: 'Caçadora de penas', d: 'penas douradas', n: [50, 250, 1000], ic: 'pena' },
  { k: 'provas', s: 'prova de 5 anéis', u: 'provas completas', t: 'Mestre dos anéis', d: 'provas de 5 anéis', n: [1, 5, 20], ic: 'anel' },
  { k: 'portais', u: 'portais', t: 'Rajada de vento', d: 'portais de vento', n: [10, 60, 250], ic: 'vento' },
  { k: 'desafios', s: 'desafio-relâmpago vencido', u: 'desafios', t: 'Relâmpago', d: 'desafios-relâmpago vencidos', n: [1, 10, 30], ic: 'raio' },
  { k: 'combo', u: 'na sequência', t: 'Sequência de ouro', d: 'maior sequência numa partida', n: [10, 25, 50], ic: 'corrente' },
  { k: 'rasante', u: 'segundos de rasante', t: 'Rainha do rasante', d: 'segundos de rasante na água', n: [10, 60, 240], ic: 'onda' },
  { k: 'piruetas', u: 'piruetas', t: 'Acrobata', d: 'piruetas no ar', n: [5, 30, 100], ic: 'giro' },
  { k: 'veloc', u: 'de velocidade', t: 'Supersônica', d: 'velocidade máxima', n: [90, 120, 150], ic: 'veloc' },
  { k: 'mems', s: 'lembrança numa partida', u: 'lembranças', t: 'Guardiã das lembranças', d: 'lembranças numa partida', n: [1, 4, 7], ic: 'estrela' },
  { k: 'casa', s: 'pouso no Araras', u: 'pousos', t: 'De volta pra casa', d: 'pousos no Araras', n: [1, 3, 10], ic: 'casa' },
  { k: 'minutos', u: 'minutos de voo', t: 'Viajante', d: 'minutos de voo', n: [5, 30, 120], ic: 'mapa' },
  { k: 'recorde', u: 'pontos', t: 'Recordista', d: 'melhor pontuação', n: [2000, 8000, 20000], ic: 'coroa' },
];
const TIER = [['Bronze', '#b8692c', '#f3c08a'], ['Prata', '#8e9aa6', '#f4f8fb'], ['Ouro', '#d99a12', '#fff1b8']];
const MEDALS = [[25000, 'Diamante', '#5fd3ff', '#e9fbff'], [12000, 'Ouro', '#d99a12', '#fff1b8'], [6000, 'Prata', '#8e9aa6', '#f4f8fb'], [2000, 'Bronze', '#b8692c', '#f3c08a']];

// medalha em SVG: disco com degradê do metal, borda serrilhada, fita e o ícone no centro
let mid = 0;
export function medalSVG(icon, c1, c2, size = 64, locked = false) {
  const id = 'md' + (mid++);
  const teeth = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, r = i % 2 ? 26 : 28; return `${32 + Math.cos(a) * r},${36 + Math.sin(a) * r}`; }).join(' ');
  const a = locked ? '#3a4152' : c1, b = locked ? '#596277' : c2;
  return `<svg viewBox="0 0 64 70" width="${size}" height="${size * 70 / 64}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b}"/><stop offset=".55" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<path d="M18 0h10l6 14-8 6zM46 0H36l-6 14 8 6z" fill="${locked ? '#2a3040' : '#124c85'}"/><path d="M28 0h8l-4 12z" fill="${locked ? '#3a4152' : '#e8b323'}"/>
<polygon points="${teeth}" fill="url(#${id})"/><circle cx="32" cy="36" r="20" fill="none" stroke="${locked ? '#2a3040' : 'rgba(255,255,255,.55)'}" stroke-width="1.4"/>
<g transform="translate(20 24)" fill="none" stroke="${locked ? '#7a8397' : '#10233a'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[icon] || ICON.estrela}"/></g></svg>`;
}

export function createPlay(X) {
  const { scene, G, height, WORLD } = X;
  const $ = id => document.getElementById(id);
  // ---------- estatísticas de vida (neste aparelho) ----------
  const SK = 'aw-stats'; let S = {}; try { S = JSON.parse(localStorage.getItem(SK) || '{}'); } catch (e) { }
  for (const T of TROPHIES) if (typeof S[T.k] !== 'number') S[T.k] = 0;
  if (!S.tiers || typeof S.tiers !== 'object') S.tiers = {};
  const save = () => { try { localStorage.setItem(SK, JSON.stringify(S)); } catch (e) { } };
  const run = { penas: 0, gates: 0, rolls: 0, skim: 0, combo: 0, chals: 0, earned: [] };
  const tierOf = T => { let i = -1; for (let j = 0; j < 3; j++) if (S[T.k] >= T.n[j]) i = j; return i; };

  // ---------- DOM: sequência, desafio e cartão de troféu ----------
  const ui = document.createElement('div'); ui.innerHTML = `
<div id="combo" hidden><b id="comboX">×2</b><span id="comboN">4 seguidas</span></div>
<div id="chal" hidden><div class="chTop"><svg viewBox="0 0 24 24" width="15" height="15"><path d="${ICON.raio}"/></svg><small>Desafio-relâmpago</small><em id="chalP">0/12</em></div><strong id="chalT"></strong><div class="chBar"><i id="chalBar"></i></div></div>
<div id="trophy" aria-live="polite"></div>`;
  while (ui.firstChild) document.body.appendChild(ui.firstChild);
  const fbS = $('fbS'); if (fbS) fbS.innerHTML = Array.from({ length: 16 }, (_, i) => `<b class="${i >= 13 ? 'r' : i >= 9 ? 'o' : ''}"></b>`).join('');
  let fbT = 0, fbN = -1;
  function flightBar(dt) {
    const fb = $('fbar'); if (!fb) return; const on = G.phase === 'free' || G.phase === 'landing'; fb.hidden = !on; if (!on) return;
    fbT -= dt; if (fbT > 0) return; fbT = .1;
    const alt = Math.max(0, G.pos.y - Math.max(height(G.pos.x, G.pos.z), WORLD.water));
    $('fbA').textContent = Math.round(alt) + ' m'; $('fbV').firstChild.textContent = Math.round(G.speed * 3.6) + ' ';
    const n = Math.round(Math.max(0, Math.min(1, (G.speed - 20) / 110)) * 16); if (n !== fbN) { fbN = n; [...fbS.children].forEach((b, i) => b.classList.toggle('on', i < n)); }
  }

  // ---------- sequência: pegar coisas seguidas multiplica os pontos ----------
  let chain = 0, chainT = 0, mult = 1; const CH = 3.2, STEPS = [[4, 2], [10, 3], [20, 4], [35, 5]];
  function hit() {
    chain++; chainT = CH; let m = 1; for (const [n, v] of STEPS) if (chain >= n) m = v;
    if (m > mult) { X.floatScore('SEQUÊNCIA ×' + m, ['', '', '#7fe0ff', '#9be05a', '#ffd257', '#ff8fd0'][m]); X.chime([523, 659, 784, 1046].map(f => f * (1 + m * .06)), .5, .05, 'triangle'); const c = $('combo'); c.classList.remove('up'); void c.offsetWidth; c.classList.add('up'); }
    mult = m; if (chain > run.combo) run.combo = chain; if (chain > S.combo) S.combo = chain;
  }
  function comboHud() {
    const c = $('combo'); const on = chain >= 2 && G.phase === 'free' && G.mode === 'game'; c.hidden = !on; if (!on) return;
    $('comboX').textContent = '×' + mult; $('comboN').textContent = chain + ' seguidas';
    c.style.setProperty('--t', Math.max(0, chainT / CH)); c.dataset.m = mult;
  }

  // ---------- portais de vento: atravessar dá impulso ----------
  const gates = []; const gGroup = new THREE.Group(); scene.add(gGroup);
  const gGeo = new THREE.TorusGeometry(6.5, .42, 10, 48);
  const glow = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const r = g.createRadialGradient(128, 128, 60, 128, 128, 128); r.addColorStop(0, 'rgba(40,190,255,0)'); r.addColorStop(.7, 'rgba(40,190,255,.10)'); r.addColorStop(.93, 'rgba(90,220,255,.55)'); r.addColorStop(1, 'rgba(90,220,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(150,235,255,.85)'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.save(); g.translate(128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70); g.rotate(a + Math.PI); g.beginPath(); g.moveTo(-10, -12); g.lineTo(4, 0); g.lineTo(-10, 12); g.stroke(); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x12b8ff, toneMapped: false });   // fora do tone mapping: o ciano não desbota
  const discMat = new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
  const discGeo = new THREE.CircleGeometry(6.4, 40);
  function makeGate() {
    const g = new THREE.Group(); const t = new THREE.Mesh(gGeo, ringMat); g.add(t); const d = new THREE.Mesh(discGeo, discMat.clone()); g.add(d);
    g.userData.noRefl = true; t.userData.noRefl = true; d.userData.noRefl = true; return g;
  }
  const _f = new THREE.Vector3(), _r = new THREE.Vector3();
  function spawnGates(n = 5, near = false) {
    let yaw = G.yaw + (Math.random() - .5) * .5; const curve = (Math.random() - .5) * .16;
    const p = G.pos.clone(); _f.set(Math.sin(yaw), 0, Math.cos(yaw)); p.addScaledVector(_f, near ? 120 : 200);
    let y = G.pos.y + (Math.random() - .5) * 30;
    for (let i = 0; i < n; i++) {
      _f.set(Math.sin(yaw), 0, Math.cos(yaw)); const c = p.clone();
      const gh = Math.max(height(c.x, c.z), WORLD.water) + 14; c.y = Math.max(gh, Math.min(560, y + Math.sin(i * .9) * 8));
      const g = makeGate(); g.position.copy(c); g.lookAt(c.clone().add(_f)); gGroup.add(g);
      gates.push({ g, c, n: _f.clone(), R: 6.5, prev: null, passed: false, age: 0, fade: 0 });
      yaw += curve; p.addScaledVector(_f, 48); y = c.y;
    }
  }
  function updateGates(dt) {
    for (let i = gates.length - 1; i >= 0; i--) {
      const q = gates[i]; q.age += dt;
      if (q.passed) { q.fade += dt; const s = 1 + q.fade * 2.2; q.g.scale.setScalar(s); q.g.children[1].material.opacity = Math.max(0, 1 - q.fade * 2.5); q.g.children[0].visible = q.fade < .25; }
      else {
        q.g.children[1].rotation.z += dt * 1.5; const pulse = 1 + Math.sin(X.t() * 4 + i) * .04; q.g.children[0].scale.setScalar(pulse);
        const v = G.pos.clone().sub(q.c); const along = v.dot(q.n); const radial = v.addScaledVector(q.n, -along).length();
        if (q.prev !== null && Math.sign(q.prev) !== Math.sign(along) && Math.abs(q.prev - along) < 40 && radial < q.R * 1.08 && G.phase === 'free') {
          q.passed = true; hit(); run.gates++; S.portais++;
          G.boostT = Math.max(G.boostT, .9); G.speed = Math.min(G.speed + 16, 130);
          const pts = Math.round(30 * X.dif().score * mult * (G.pow.x2 > 0 ? 2 : 1)); G.score += pts; X.floatScore('+' + pts + ' VENTO', '#8ff0ff');
          X.whoosh(); X.burst(q.c, 0x8ff0ff);
        }
        q.prev = along;
      }
      if ((q.passed && q.fade > .6) || q.age > 70 || (q.c.distanceTo(G.pos) > 900 && q.age > 8)) { gGroup.remove(q.g); q.g.children[1].material.dispose(); gates.splice(i, 1); }
    }
  }

  // ---------- desafios-relâmpago ----------
  let chal = null, chalT = 32, base = 0;
  const nearWater = () => { for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; const x = G.pos.x + Math.cos(a) * 260, z = G.pos.z + Math.sin(a) * 260; if (height(x, z) < WORLD.water) return true; } return height(G.pos.x, G.pos.z) < WORLD.water; };
  const CHALS = [
    { id: 'penas', t: n => `Pegue ${n} penas`, n: 12, time: 26, start: () => { base = run.penas; X.spawnPattern(); X.spawnPattern(); }, prog: () => run.penas - base },
    { id: 'portais', t: n => `Atravesse ${n} portais de vento`, n: 4, time: 24, start: () => { base = run.gates; spawnGates(6, true); }, prog: () => run.gates - base },
    { id: 'piruetas', t: n => `Faça ${n} piruetas`, n: 3, time: 16, start: () => { base = run.rolls; }, prog: () => run.rolls - base, ok: () => G.powers.roll },
    { id: 'veloc', t: n => `Chegue à velocidade ${n}`, n: 95, time: 16, fixed: true, start: () => { base = 0; }, prog: () => Math.max(base, (base = Math.max(base, Math.round(G.speed)))) },
    { id: 'rasante', t: n => `Rasante na água por ${n} s`, n: 4, time: 36, start: () => { base = run.skim; }, prog: () => Math.floor(run.skim - base), ok: nearWater },
    { id: 'sequencia', t: n => `Faça uma sequência de ${n}`, n: 10, time: 30, start: () => { X.spawnPattern(); X.spawnPattern(); }, prog: () => chain },
  ];
  const REWARDS = [['x2', 10, 'Pontos em dobro por 10 s'], ['magnet', 12, 'Ímã gigante por 12 s'], ['turbo', 5, 'Turbo por 5 s']];
  function startChal() {
    const pool = CHALS.filter(c => !c.ok || c.ok()); const c = pool[Math.floor(Math.random() * pool.length)];
    const k = { facil: .75, normal: 1, dificil: 1.3 }[X.CFG.difficulty] || 1;
    const n = c.fixed ? c.n : Math.max(2, Math.round(c.n * k)); const time = c.time * (X.CFG.difficulty === 'facil' ? 1.25 : 1);
    chal = { c, n, time, left: time }; c.start(); $('chalT').textContent = c.t(n); $('chal').hidden = false; $('chal').classList.remove('win', 'lose');
    X.chime([660, 880, 660, 990], .45, .05, 'square');
  }
  function endChal(win) {
    const el = $('chal'); el.classList.add(win ? 'win' : 'lose');
    if (win) {
      const pts = Math.round(300 * X.dif().score); G.score += pts; run.chals++; S.desafios++; hit();
      const [k, s, txt] = REWARDS[Math.floor(Math.random() * REWARDS.length)]; G.pow[k] = Math.max(G.pow[k] || 0, s);
      X.floatScore('DESAFIO VENCIDO +' + pts, '#ffd257'); X.toast(txt); X.burst(G.pos, 0xffd257); X.burst(G.pos, 0xffffff);
      X.chime([523, 659, 784, 1046, 1318], 1.1, .06, 'triangle'); $('chalT').textContent = 'Vencido! ' + txt;
    } else { X.toast('Quase! O próximo desafio já vem.'); $('chalT').textContent = 'O tempo acabou'; }
    chal = null; chalT = 40 + Math.random() * 25; setTimeout(() => { if (!chal) $('chal').hidden = true; }, 2200);
  }
  function updateChal(dt) {
    if (G.mode !== 'game' || G.phase !== 'free') { if (chal) { chal = null; $('chal').hidden = true; } return; }
    if (!chal) { chalT -= dt; if (chalT <= 0) startChal(); return; }
    chal.left -= dt; const p = Math.min(chal.n, chal.c.prog());
    $('chalP').textContent = chal.c.fixed ? `${Math.round(G.speed)}/${chal.n}` : `${p}/${chal.n}`;
    $('chalBar').style.width = Math.max(0, chal.left / chal.time * 100) + '%'; $('chal').classList.toggle('hurry', chal.left < 5);
    if (p >= chal.n) endChal(true); else if (chal.left <= 0) endChal(false);
  }

  // ---------- troféus ----------
  const queue = []; let showUntil = 0;
  function checkTrophies() {
    for (const T of TROPHIES) { const i = tierOf(T), had = S.tiers[T.k] ?? -1; if (i > had) { S.tiers[T.k] = i; queue.push([T, i]); run.earned.push([T, i]); save(); } }
  }
  function showTrophy(dt) {
    if (performance.now() < showUntil) return; const nx = queue.shift(); if (!nx) return;
    const [T, i] = nx, [tn, c1, c2] = TIER[i]; const el = $('trophy');
    el.innerHTML = `<div class="trMedal">${medalSVG(T.ic, c1, c2, 70)}</div><div><small>Troféu ${tn}</small><strong>${T.t}</strong><span>${T.d[0].toUpperCase() + T.d.slice(1)}: ${T.n[i].toLocaleString('pt-BR')}</span></div>`;
    el.style.setProperty('--c', c1); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); showUntil = performance.now() + 4200;
    X.chime([392, 523, 659, 784, 1046], 1.4, .06, 'triangle'); X.burst(G.pos, 0xffe08a);
  }

  // ---------- painel de troféus (menu) ----------
  function trophyPanelHTML() {
    const got = TROPHIES.reduce((a, T) => a + (tierOf(T) + 1), 0);
    return `<p class="msg">${got} de ${TROPHIES.length * 3} conquistados · tudo se ganha voando</p><div class="trGrid">${TROPHIES.map(T => {
      const i = tierOf(T), nxt = T.n[Math.min(2, i + 1)], v = Math.floor(S[T.k]); const done = i >= 2; const [tn, c1, c2] = i >= 0 ? TIER[i] : TIER[0];
      const pct = done ? 100 : Math.min(100, v / nxt * 100);
      return `<div class="trCard${i < 0 ? ' locked' : ''}">${medalSVG(T.ic, c1, c2, 46, i < 0)}<b>${T.t}</b><small>${i >= 0 ? tn : 'Bloqueado'}</small><div class="chBar"><i style="width:${pct}%"></i></div><em>${done ? 'Completo' : `${v.toLocaleString('pt-BR')}/${nxt.toLocaleString('pt-BR')} ${T.d}`}</em></div>`;
    }).join('')}</div>`;
  }
  function nextGoal() {
    let best = null, bf = -1;
    for (const T of TROPHIES) { const i = tierOf(T); if (i >= 2) continue; const nxt = T.n[i + 1], f = S[T.k] / nxt; if (f > bf && f < 1) { bf = f; best = [T, i + 1, nxt]; } }
    if (!best) return '';
    const [T, i, nxt] = best; return `Próximo troféu: ${T.t} ${TIER[i][0]} · faltam ${Math.ceil(nxt - S[T.k]).toLocaleString('pt-BR')} ${T.u}`;
  }

  // ---------- laço ----------
  let tick = 0, saveT = 0;
  return {
    mult: () => mult,
    hit,
    spawnGates,
    onCollect(kind) { if (kind === 'pena') { run.penas++; S.penas++; } hit(); return mult; },
    onRing() { hit(); return mult; },
    onCourse() { S.provas++; },
    onRoll() { run.rolls++; S.piruetas++; },
    onLand() { S.casa++; checkTrophies(); save(); },
    gateT: 20,
    update(dt) {
      const playing = G.mode === 'game' && G.phase === 'free';
      if (chainT > 0) { chainT -= dt; if (chainT <= 0) { chain = 0; mult = 1; } }
      comboHud(); updateGates(dt); updateChal(dt); flightBar(dt);
      if (playing) {
        this.gateT -= dt; if (this.gateT <= 0) { spawnGates(4 + Math.floor(Math.random() * 3)); this.gateT = 22 + Math.random() * 12; }
        if ((G.skim || 0) > .6) { run.skim += dt; S.rasante += dt; }
        if (G.speed > S.veloc) S.veloc = Math.floor(G.speed);
        if (G.mem > S.mems) S.mems = G.mem;
        S.minutos += dt / 60;
      }
      tick += dt; if (tick > 1) { tick = 0; if (G.mode === 'game') checkTrophies(); }
      saveT += dt; if (saveT > 8) { saveT = 0; save(); }
      showTrophy(dt);
    },
    endRun(score) {
      if (score > S.recorde) S.recorde = score; checkTrophies(); save();
      const m = MEDALS.find(([n]) => score >= n);
      return { medal: m ? { name: m[1], html: medalSVG('coroa', m[2], m[3], 92) } : null, earned: run.earned.slice(), next: nextGoal(), combo: run.combo, chals: run.chals, gates: run.gates, nextMedal: (MEDALS.slice().reverse().find(([n]) => score < n) || null) };
    },
    trophyPanelHTML,
    debug: { startChal, checkTrophies, S, queue },
  };
}
