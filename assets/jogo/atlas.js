// Atlas do Araras World: lugares com nome, rios, marcação de destino e descobertas.
// Os nomes são do jogo (mundo fictício), não descrevem a geografia real.
import * as THREE from 'three';

export function createAtlas(X) {
  const { scene, G, cam, WORLD, height, doorWorld, toast, chime, $ } = X;
  const S = WORLD.size, MMS = X.MMS;
  const toMM = v => [(v.x / S + .5) * MMS, ((v.z - WORLD.cz) / S + .5) * MMS];
  const fromMM = (mx, my) => new THREE.Vector3((mx / MMS - .5) * S, 0, (my / MMS - .5) * S + WORLD.cz);

  // ---------- lugares ----------
  // o pico mais alto do mapa (dentro da área de voo) vira a Serra Azul
  let peak = { x: 0, z: 0, h: -1e9 };
  for (let x = -2500; x <= 2500; x += 80) for (let z = -1900; z <= 3000; z += 80) {   // longe das bordas do mapa
    const h = height(x, z); if (h > peak.h) peak = { x, z, h };
  }
  const L = WORLD.lakes, M = WORLD.mesa, T0 = WORLD.tunnelStart;
  const rx = z => WORLD.riverX(z);
  const PLACES = [
    { id: 'araras', g: 'o', name: 'Araras', sub: 'a casa', x: doorWorld.x, z: doorWorld.z, r: 260, c: '#e8b323', icon: 'casa' },
    { id: 'parreiras', g: 'o', name: 'Vale das Parreiras', sub: 'saída do túnel', x: T0.x, z: T0.z + 420, r: 420, c: '#c07ad6', icon: 'uva' },
    { id: 'cachoeira', name: 'Cachoeira do Chapadão', sub: 'queda d’água', x: M.x, z: M.z, r: 330, c: '#7fd8ff', icon: 'agua' },
    { id: 'lagoa', name: 'Lagoa Dourada', sub: 'lagoa', x: L[4].x, z: L[4].z, r: L[4].r * 1.3, c: '#ffd34d', icon: 'agua' },
    { id: 'buritis', name: 'Floresta dos Buritis', sub: 'mata alta', x: rx(300) - 520, z: 300, r: 420, c: '#7fcf5a', icon: 'arvore' },
    { id: 'garcas', name: 'Lagoa das Garças', sub: 'lagoa', x: L[1].x, z: L[1].z, r: L[1].r * 1.3, c: '#bfe6ff', icon: 'agua' },
    { id: 'serra', g: 'os', name: 'Picos da Serra Azul', sub: 'o ponto mais alto', x: peak.x, z: peak.z, r: 380, c: '#d6e2ff', icon: 'pico' },
    { id: 'ipes', g: 'o', name: 'Campo dos Ipês', sub: 'ipês floridos', x: L[2].x - 260, z: L[2].z - 200, r: 360, c: '#ff8fc8', icon: 'flor' },
    { id: 'patrocinio', g: 'a', name: 'Floresta dos Patrocinadores', sub: 'alameda de outdoors', x: 2150, z: 1950, r: 430, c: '#ff6a55', icon: 'arvore' },
    { id: 'gelo', g: 'o', name: 'Reino do Gelo', sub: 'arcos e esculturas de gelo', x: WORLD.riverX(4500), z: 4500, r: 900, c: '#cfefff', icon: 'pico' },
    { id: 'vulcao', g: 'o', name: 'Vulcão Brasa', sub: 'cratera de lava', x: WORLD.volc.x, z: WORLD.volc.z, r: WORLD.volc.r * .9, c: '#ff6a2a', icon: 'pico' },
    { id: 'lagogelo', g: 'o', name: 'Lago Congelado', sub: 'lago de gelo', x: WORLD.ice.lake.x, z: WORLD.ice.lake.z, r: WORLD.ice.lake.r * 1.2, c: '#9fdcff', icon: 'agua' },
  ];
  const RIVERS = [
    { name: 'Rio das Araras', at: z => new THREE.Vector3(rx(z), 0, z), zs: [-1800, -200, 1250] },
    { name: 'Córrego do Chapadão', at: t => new THREE.Vector3(WORLD.channel.x0 + (WORLD.channel.x1 - WORLD.channel.x0) * t, 0, WORLD.channel.z), zs: [.55] },
  ];
  for (const p of PLACES) p.v = new THREE.Vector3(p.x, Math.max(height(p.x, p.z), WORLD.water) + 40, p.z);

  let found = {}; try { found = JSON.parse(localStorage.getItem('aw-places') || '{}'); } catch (e) {}
  const saveFound = () => { try { localStorage.setItem('aw-places', JSON.stringify(found)); } catch (e) {} };
  let here = null, hereT = 0;

  function placeAt(v) { let best = null, bd = 1e9; for (const p of PLACES) { const d = Math.hypot(v.x - p.x, v.z - p.z) / p.r; if (d < bd) { bd = d; best = p; } } return { p: best, k: bd }; }
  // nome usado nas dicas das missões ("perto da Lagoa Dourada")
  function near(v) { const { p, k } = placeAt(v); if (!p) return ''; const g = p.g || 'a'; return (k < 1 ? { a: 'na ', o: 'no ', os: 'nos ' } : { a: 'perto da ', o: 'perto do ', os: 'perto dos ' })[g] + p.name; }

  // ---------- marcação de destino ----------
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 5, 1400, 16, 1, true), beamMat);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(16, 19, 48), ringMat); ring.rotation.x = -Math.PI / 2;
  const mark = new THREE.Group(); mark.add(beam, ring); mark.visible = false; scene.add(mark);
  let target = null, targetName = '';
  function setMark(v, name) {
    if (!v) { target = null; mark.visible = false; try { localStorage.removeItem('aw-mark'); } catch (e) {} wp.hidden = true; return; }
    const gy = Math.max(height(v.x, v.z), WORLD.water);
    target = new THREE.Vector3(v.x, gy + 30, v.z); targetName = name || '';
    mark.position.set(v.x, gy, v.z); beam.position.y = 700; mark.visible = true;
    try { localStorage.setItem('aw-mark', JSON.stringify({ x: v.x, z: v.z, n: targetName })); } catch (e) {}
    chime && chime([660, 880], .35, .05, 'triangle');
    toast && toast(name ? 'Destino marcado · ' + name : 'Destino marcado no mapa');
  }
  try { const m = JSON.parse(localStorage.getItem('aw-mark') || 'null'); if (m) { target = new THREE.Vector3(m.x, 0, m.z); targetName = m.n || ''; } } catch (e) {}

  // indicador na tela: losango + distância; preso à borda quando o destino está fora de vista
  const wp = document.createElement('div'); wp.id = 'wp'; wp.hidden = true;
  wp.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2l8 10-8 10-8-10z"/></svg><b></b><small></small>';
  document.body.appendChild(wp);
  const st = document.createElement('style'); st.textContent = `
  #wp{position:fixed;left:0;top:0;transform:translate(-50%,-50%);display:grid;justify-items:center;gap:1px;pointer-events:none;z-index:6;color:#7fe8ff;text-shadow:0 1px 2px rgba(0,0,0,.7),0 0 12px rgba(0,0,0,.35);font:800 12px Archivo}
  #wp svg{width:20px;height:20px;fill:rgba(127,232,255,.25);stroke:#7fe8ff;stroke-width:2;filter:drop-shadow(0 0 6px rgba(127,232,255,.7));transition:transform .2s}
  #wp small{font:700 9px Archivo;letter-spacing:.1em;text-transform:uppercase;color:#fff;opacity:.85;max-width:140px;text-align:center}
  #wp.edge svg{transform:rotate(var(--a))}#wp.edge small{display:none}
  #placeTag{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);text-align:center;pointer-events:none;z-index:5;color:#fff;opacity:0;transition:opacity .8s;text-shadow:0 1px 2px rgba(0,0,0,.6),0 2px 16px rgba(0,0,0,.35)}
  #placeTag.on{opacity:1}#placeTag small{display:block;font:800 9px Archivo;letter-spacing:.24em;text-transform:uppercase;color:#ffd257}#placeTag b{font:900 22px Archivo;letter-spacing:.02em}
  body.hudOff #placeTag{opacity:0!important}
  .mapTools{position:absolute;left:50%;bottom:64px;transform:translateX(-50%);display:flex;gap:16px;align-items:center;font:700 12px Archivo;color:#f6eedc;text-shadow:0 1px 3px rgba(0,0,0,.7);white-space:nowrap}
  .mapTools button{background:none;border:1.4px solid rgba(127,232,255,.8);color:#7fe8ff;border-radius:99px;padding:7px 14px;font:800 11px Archivo;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}
  @media (pointer:coarse){#placeTag{bottom:calc(56px + env(safe-area-inset-bottom,0px))}#placeTag b{font-size:17px}.mapTools{bottom:8px;font-size:10px}#bigmap p{display:none}}`;
  document.head.appendChild(st);
  const tag = document.createElement('div'); tag.id = 'placeTag'; document.body.appendChild(tag);
  let tagT = 0;
  function showPlace(p, first) { tag.innerHTML = `<small>${first ? 'Lugar descoberto' : p.sub}</small><b>${p.name}</b>`; tag.classList.add('on'); tagT = 3.4; }

  const v3 = new THREE.Vector3();
  function indicator() {
    if (!target || !(G.phase === 'free' || G.phase === 'landing')) { wp.hidden = true; return; }
    if (!mark.visible) setMark(target, targetName);
    const d = Math.hypot(target.x - G.pos.x, target.z - G.pos.z);
    if (d < 45) { toast && toast('Você chegou' + (targetName ? ' · ' + targetName : '')); chime && chime([523, 659, 784], .5, .06, 'triangle'); setMark(null); return; }
    v3.copy(target).project(cam); const behind = v3.z > 1; let x = v3.x, y = v3.y; if (behind) { x = -x; y = -y; }
    const on = !behind && Math.abs(x) < .9 && Math.abs(y) < .72; const m = Math.max(Math.abs(x) / .9, Math.abs(y) / .72, 1);
    const ex = on ? x : x / m, ey = on ? y : y / m; wp.hidden = false; wp.classList.toggle('edge', !on);
    wp.style.left = ((ex * .5 + .5) * innerWidth) + 'px'; wp.style.top = ((-ey * .5 + .5) * innerHeight) + 'px';
    wp.style.setProperty('--a', (-Math.atan2(y, x) * 180 / Math.PI + 90) + 'deg');
    wp.querySelector('b').textContent = d > 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d) + ' m';
    wp.querySelector('small').textContent = targetName;
  }

  // ---------- desenho nos mapas ----------
  function label(g, txt, x, y, size, color, sub) {
    g.font = `800 ${size}px Archivo`; g.textAlign = 'center'; g.lineWidth = size * .28; g.strokeStyle = 'rgba(6,10,22,.75)';
    g.strokeText(txt, x, y); g.fillStyle = color; g.fillText(txt, x, y);
    if (sub) { g.font = `700 ${size * .62}px Archivo`; g.strokeText(sub, x, y + size * .95); g.fillStyle = 'rgba(246,238,220,.85)'; g.fillText(sub, x, y + size * .95); }
    g.textAlign = 'start';
  }
  function icon(g, p, x, y, s) {
    g.save(); g.translate(x, y); g.fillStyle = p.c; g.strokeStyle = 'rgba(6,10,22,.8)'; g.lineWidth = s * .18;
    g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(6,10,22,.85)'; g.beginPath();
    if (p.icon === 'pico') { g.moveTo(-s * .6, s * .4); g.lineTo(0, -s * .55); g.lineTo(s * .6, s * .4); }
    else if (p.icon === 'agua') { g.arc(0, s * .15, s * .38, 0, Math.PI); g.lineTo(0, -s * .55); }
    else if (p.icon === 'arvore') { g.moveTo(0, -s * .6); g.lineTo(s * .5, s * .25); g.lineTo(-s * .5, s * .25); }
    else if (p.icon === 'casa') { g.moveTo(-s * .55, 0); g.lineTo(0, -s * .55); g.lineTo(s * .55, 0); g.lineTo(s * .4, 0); g.lineTo(s * .4, s * .5); g.lineTo(-s * .4, s * .5); g.lineTo(-s * .4, 0); }
    else { g.arc(0, 0, s * .32, 0, 7); }
    g.fill(); g.restore();
  }
  // mapa grande: transformação já aplicada (k = pixels do mapa grande por pixel do minimapa)
  function drawBig(g, k, zoom) {
    const sz = 26 / Math.max(1, zoom * .8);
    for (const R of RIVERS) for (const z of R.zs) {
      const a = R.at(z), b = R.at(R === RIVERS[0] ? z + 60 : z + .02); const [ax, ay] = toMM(a), [bx, by] = toMM(b);
      g.save(); g.translate(ax * k, ay * k); let ang = Math.atan2(by - ay, bx - ax); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI; g.rotate(ang);
      g.font = `italic 700 ${sz * .8}px Archivo`; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(6,10,22,.6)'; g.strokeText(R.name, 0, -8); g.fillStyle = '#9fe0ff'; g.fillText(R.name, 0, -8); g.restore();
    }
    for (const p of PLACES) {
      const [x, y] = toMM(p.v), seen = found[p.id] || p.id === 'araras';
      g.strokeStyle = seen ? p.c + '88' : 'rgba(255,255,255,.25)'; g.lineWidth = 2 / zoom; g.setLineDash([5 / zoom, 6 / zoom]);
      g.beginPath(); g.arc(x * k, y * k, p.r / S * MMS * k, 0, 7); g.stroke(); g.setLineDash([]);
      icon(g, seen ? p : { ...p, c: '#8a93a8' }, x * k, y * k, 15 / zoom * 1.2);
      label(g, seen ? p.name : '???', x * k, y * k - 26 / zoom, sz / zoom, seen ? '#fff' : 'rgba(255,255,255,.6)', seen ? p.sub : 'ainda não descoberto');
    }
    if (target) {
      const [x, y] = toMM(target), [px, py] = toMM(G.pos);
      g.strokeStyle = 'rgba(127,232,255,.9)'; g.lineWidth = 3 / zoom; g.setLineDash([8 / zoom, 7 / zoom]); g.beginPath(); g.moveTo(px * k, py * k); g.lineTo(x * k, y * k); g.stroke(); g.setLineDash([]);
      g.save(); g.translate(x * k, y * k); g.fillStyle = 'rgba(127,232,255,.35)'; g.strokeStyle = '#7fe8ff'; g.lineWidth = 3 / zoom; const s = 14 / zoom;
      g.beginPath(); g.moveTo(0, -s * 1.3); g.lineTo(s, 0); g.lineTo(0, s * 1.3); g.lineTo(-s, 0); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
  }
  // minimapa: chamado dentro da transformação girada (Z = zoom); os textos ficam de pé
  function drawMini(g, Z) {
    const up = -(G.yaw + Math.PI);
    for (const p of PLACES) {
      const [x, y] = toMM(p.v), seen = found[p.id] || p.id === 'araras'; if (!seen) continue;
      const d = Math.hypot(p.x - G.pos.x, p.z - G.pos.z); if (d > 1500) continue;
      g.save(); g.translate(x, y); g.rotate(up); g.scale(1 / Z, 1 / Z); icon(g, p, 0, 0, 11); label(g, p.name, 0, -17, 22, '#fff'); g.restore();
    }
    if (target) {
      const [x, y] = toMM(target), [px, py] = toMM(G.pos);
      g.strokeStyle = 'rgba(127,232,255,.9)'; g.lineWidth = .9; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
      g.save(); g.translate(x, y); g.rotate(up); g.scale(1 / Z, 1 / Z); g.fillStyle = '#7fe8ff'; g.strokeStyle = 'rgba(6,10,22,.8)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 0); g.lineTo(0, 10); g.lineTo(-7, 0); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
  }
  // toque no mapa grande: marca o lugar mais próximo (se tocar num nome) ou o ponto exato
  function pickBig(canvas, e, zoom, center) {
    const r = canvas.getBoundingClientRect(), W = canvas.width;
    const cxp = (e.clientX - r.left) / r.width * W, cyp = (e.clientY - r.top) / r.height * W;
    const k0 = W / MMS; const mx = (cxp - W / 2) / zoom + (zoom > 1 ? center[0] * k0 : W / 2), my = (cyp - W / 2) / zoom + (zoom > 1 ? center[1] * k0 : W / 2);
    const v = fromMM(mx / k0, my / k0);
    if (target && Math.hypot(v.x - target.x, v.z - target.z) < 90 / zoom * 2) { setMark(null); toast && toast('Marca removida'); return; }
    let hit = null; for (const p of PLACES) { if (!(found[p.id] || p.id === 'araras')) continue; if (Math.hypot(v.x - p.x, v.z - p.z) < Math.max(140, 220 / zoom)) hit = p; }
    if (hit) setMark(new THREE.Vector3(hit.x, 0, hit.z), hit.name); else setMark(v, '');
  }

  function update(dt) {
    tagT -= dt; if (tagT <= 0) tag.classList.remove('on');
    hereT -= dt;
    if (hereT <= 0 && (G.phase === 'free' || G.phase === 'landing')) {
      hereT = .5; const { p, k } = placeAt(G.pos);
      if (p && k < 1) {
        if (here !== p) {
          here = p; const first = !found[p.id];
          if (first) { found[p.id] = 1; saveFound(); X.onDiscover && X.onDiscover(p); chime && chime([392, 523, 659, 784], .9, .06, 'triangle'); }
          showPlace(p, first);
        }
      } else if (k > 1.25) here = null;
    }
    indicator();
  }

  return { PLACES, RIVERS, near, placeAt, setMark, drawBig, drawMini, pickBig, update, get target() { return target; }, get found() { return found; } };
}
