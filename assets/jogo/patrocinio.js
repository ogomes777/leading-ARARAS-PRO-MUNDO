// Araras World · outdoors de patrocinadores. A Floresta dos Patrocinadores tem uma alameda de outdoors e há outros
// espalhados pelo mapa. Para vender uma cota: coloque a arte (2:1, ex. 2048×1024) em assets/jogo/patrocinio/ e
// preencha `art` no patrocinador abaixo. Sem arte, o outdoor usa o modelo desenhado aqui.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {raceCourse} from './corrida.js?v=0916';

export const SPONSORS = [
  {id: 'set77', kind: 'set77', name: 'SET77 Labs'},          // quem desenvolveu o jogo
  {id: 'araras', kind: 'araras', name: 'Araras Bar'},        // a casa
  {id: 'world', kind: 'world', name: 'ARARAS WORLD'},        // o próprio jogo
  {id: 'cota', kind: 'cota', name: 'Cota disponível'},       // espaço à venda
];

// posições (chamado pelo mundo antes da mata, para abrir clareira em volta de cada outdoor)
export function planSponsors(WORLD, height) {
  const spots = [], C = WORLD.corridors.find(c => c.id === 'patrocinio'), deg = Math.PI / 180;
  let i = 0;
  for (let z = C.z0 + 70; z < C.z1 - 30; z += 96, i++) {
    const sd = i % 2 ? 1 : -1, x = C.x(z) + sd * 34;
    spots.push({x, z, n: [-sd * Math.cos(28 * deg), -Math.sin(28 * deg)], s: [0, 1, 2, 3, 0, 2, 1, 3, 0][i % 9], alley: true});
  }
  // espalhados: onde a arara passa bastante
  const T0 = WORLD.tunnelStart, B = WORLD.bar, L = WORLD.lakes;
  const extra = [
    [T0.x + 130, T0.z + 640, [0, -1], 0], [T0.x - 150, T0.z + 980, [.3, -1], 2],
    [B.x + 230, B.z - 260, [-.5, -1], 1], [L[4].x + L[4].r * 1.35, L[4].z, [-1, -.3], 3],
    [WORLD.mesa.x - 470, WORLD.mesa.z - 180, [-1, 0], 0], [WORLD.riverX(3420) + 160, 3420, [-.2, -1], 2],
    [WORLD.riverX(-1150) - 120, -1150, [.4, -1], 1],
  ];
  for (const [x, z, n, s] of extra) { if (height(x, z) < 3) continue; spots.push({x, z, n, s}); }
  // Corrida de Orientação: um outdoor ao lado de cada controle aberto, virado para quem chega
  { const R = raceCourse(WORLD); let prev = R.start, k = 0;
    for (const p of R.pts) { const dx = p.x - prev.x, dz = p.z - prev.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; prev = p;
      if (p.trail || (WORLD.corridors.find(c => c.id === 'patrocinio') && Math.abs(p.x - 2150) < 120 && p.z > 1500)) continue;
      put: for (const sd of [1, -1]) for (const off of [p.r + 34, p.r + 70]) {
        const x = p.x + uz * sd * off - ux * 30, z = p.z - ux * sd * off - uz * 30;
        if (height(x, z) < 3 || spots.some(q => Math.hypot(q.x - x, q.z - z) < 60)) continue;
        spots.push({x, z, n: [-ux * .8 - uz * sd * .45, -uz * .8 + ux * sd * .45], s: [0, 3, 1, 2][k++ % 4], race: true}); break put; }
    } }
  for (const p of spots) { const l = Math.hypot(p.n[0], p.n[1]); p.n = [p.n[0] / l, p.n[1] / l]; }
  WORLD.sponsors = spots;
  WORLD.sponsorD = (x, z) => { let b = Infinity; for (const p of spots) { const d = Math.hypot(x - p.x, z - p.z); if (d < b) b = d; } return b; };
  return spots;
}

export function createSponsors({scene, WORLD, height, shared, MOB}) {
  const spots = WORLD.sponsors || [];
  // ---------- artes num atlas (2 colunas × 2 linhas de 1024×512) ----------
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const cell = i => [(i % 2) * 1024, Math.floor(i / 2) * 512];
  const img = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  const font = (async () => { try { const f = new FontFace('AWBebas', 'url(../BebasNeue.ttf)'); await f.load(); document.fonts.add(f); return 'AWBebas'; } catch (e) { return 'Impact'; } })();
  const fit = (t, max, size, face) => { let s = size; g.font = `${s}px ${face}`; while (g.measureText(t).width > max && s > 20) { s -= 4; g.font = `${s}px ${face}`; } return s; };
  async function draw() {
    const [face, set77, logo] = await Promise.all([font, img('set77.png'), img('logo.png')]);
    const B = 'Archivo, system-ui, sans-serif';
    for (let i = 0; i < SPONSORS.length; i++) {
      const S = SPONSORS[i], [ox, oy] = cell(i); g.save(); g.translate(ox, oy); g.beginPath(); g.rect(0, 0, 1024, 512); g.clip();
      const art = S.art ? await img(S.art) : null;
      if (art) { g.drawImage(art, 0, 0, 1024, 512); g.restore(); continue; }
      if (S.kind === 'set77') {
        const gr = g.createLinearGradient(0, 0, 1024, 512); gr.addColorStop(0, '#0b0b0e'); gr.addColorStop(1, '#2a0608'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
        g.fillStyle = 'rgba(255,40,40,.08)'; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(560 + k * 70, 0); g.lineTo(620 + k * 70, 0); g.lineTo(420 + k * 70, 512); g.lineTo(360 + k * 70, 512); g.fill(); }
        if (set77) g.drawImage(set77, 70, 96, 252, 320);
        g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.font = `150px ${face}`; g.fillText('SET77 LABS', 370, 250);
        g.fillStyle = '#ff3b3b'; g.fillRect(372, 280, 120, 8);
        g.fillStyle = '#e8e8ec'; g.font = `600 42px ${B}`; g.fillText('Criamos o ARARAS WORLD™', 372, 350);
        g.fillStyle = '#a8a8b4'; g.font = `400 32px ${B}`; g.fillText('experiências digitais e jogos', 372, 400);
      } else if (S.kind === 'araras') {
        const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#0f3d8a'); gr.addColorStop(1, '#06204d'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
        g.fillStyle = 'rgba(255,205,40,.14)'; g.beginPath(); g.arc(250, 256, 230, 0, 7); g.fill();
        if (logo) g.drawImage(logo, 70, 30, 377, 453);
        g.fillStyle = '#ffd23f'; g.font = `150px ${face}`; g.fillText('ARARAS BAR', 470, 250);
        g.fillStyle = '#fff'; g.font = `600 46px ${B}`; g.fillText('A casa da arara', 474, 330);
        g.fillStyle = 'rgba(255,255,255,.7)'; g.font = `400 32px ${B}`; g.fillText('siga a seta até a porta', 474, 385);
      } else if (S.kind === 'world') {
        const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#ff9a6b'); gr.addColorStop(.55, '#ffcf7a'); gr.addColorStop(1, '#3f8f5a'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
        g.fillStyle = '#2f6e45'; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, 400 - Math.sin(x * .012) * 40 - Math.sin(x * .031) * 18); g.lineTo(1024, 512); g.fill();
        g.fillStyle = '#123'; g.font = `170px ${face}`; const t = 'ARARAS WORLD™'; g.fillText(t, 512 - g.measureText(t).width / 2, 230);
        g.fillStyle = '#fff'; g.font = `700 44px ${B}`; const t2 = 'Voe com os amigos · bata o seu recorde'; g.fillText(t2, 512 - g.measureText(t2).width / 2, 300);
      } else {   // cota disponível
        g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#1b1b1f'; g.lineWidth = 10; g.setLineDash([34, 20]); g.strokeRect(40, 40, 944, 432); g.setLineDash([]);
        g.fillStyle = '#1b1b1f'; const s1 = fit('SEU OUTDOOR AQUI', 880, 150, face); g.fillText('SEU OUTDOOR AQUI', 512 - g.measureText('SEU OUTDOOR AQUI').width / 2, 230);
        g.fillStyle = '#c0392b'; g.font = `700 42px ${B}`; const t = 'Cotas de patrocínio no ARARAS WORLD™'; g.fillText(t, 512 - g.measureText(t).width / 2, 310);
        g.fillStyle = '#555'; g.font = `400 34px ${B}`; const t2 = 'fale com a SET77 Labs'; g.fillText(t2, 512 - g.measureText(t2).width / 2, 370);
      }
      g.restore();
    }
    tex.needsUpdate = true;
  }
  draw();

  // ---------- estrutura: pernas, viga, moldura, passarela e refletores (tudo num desenho só) ----------
  const W = 24, H = 12, LEG = 13;
  const box = (w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); return b; };
  const frameParts = [
    box(1.1, LEG + H, 1.1, -W * .28, (LEG + H) / 2, -.9), box(1.1, LEG + H, 1.1, W * .28, (LEG + H) / 2, -.9),   // pernas
    box(W + 1.2, H + 1.2, .6, 0, LEG + H / 2, -.45),                                                              // placa de trás
    box(W + 1.6, .5, .5, 0, LEG + H + .55, .05), box(W + 1.6, .5, .5, 0, LEG - .55, .05),                         // moldura
    box(.5, H + 1.6, .5, -W / 2 - .55, LEG + H / 2, .05), box(.5, H + 1.6, .5, W / 2 + .55, LEG + H / 2, .05),
    box(W, .22, 1.6, 0, LEG - 1.4, .6), box(W, .9, .08, 0, LEG - .9, 1.4),                                        // passarela
    box(W * .6, .5, .5, 0, LEG * .45, -.9),                                                                        // travessa
  ];
  const lampParts = [];
  for (const lx of [-W * .36, -W * .12, W * .12, W * .36]) { frameParts.push(box(.18, .18, 2.6, lx, LEG - 1.2, 1.9)); lampParts.push(box(1.1, .45, .7, lx, LEG - 1.1, 3.2)); }
  const frameGeo = mergeGeometries(frameParts), lampGeo = mergeGeometries(lampParts);
  const steel = new THREE.MeshStandardMaterial({color: 0x3a3f46, roughness: .55, metalness: .6});
  const lampMat = new THREE.MeshStandardMaterial({color: 0x222222, emissive: 0xfff1c8, emissiveIntensity: .2, roughness: .4});
  const panelMat = new THREE.MeshStandardMaterial({map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: .12, roughness: .62});
  // painéis: um plano por outdoor com o UV da arte certa, todos num desenho só
  const allF = [], allL = [], allP = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), ps = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  for (const p of spots) {
    const gy = height(p.x, p.z), yaw = Math.atan2(p.n[0], p.n[1]); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw); ps.set(p.x, gy - .6, p.z); m4.compose(ps, q, one);
    allF.push(frameGeo.clone().applyMatrix4(m4)); allL.push(lampGeo.clone().applyMatrix4(m4));
    const pl = new THREE.PlaneGeometry(W, H); pl.translate(0, LEG + H / 2, .12); const uv = pl.attributes.uv, [cx, cy] = cell(p.s);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + uv.getX(k) * 1024) / 2048, 1 - (cy + (1 - uv.getY(k)) * 512) / 1024);
    allP.push(pl.applyMatrix4(m4));
  }
  const meshes = [];
  if (spots.length) for (const [geos, m] of [[allF, steel], [allL, lampMat], [allP, panelMat]]) { const me = new THREE.Mesh(mergeGeometries(geos), m); me.name = 'outdoors'; scene.add(me); meshes.push(me); }
  return {
    meshes, spots,
    update() { const n = shared.uNight.value; panelMat.emissiveIntensity = .12 + .8 * n; lampMat.emissiveIntensity = .2 + 2.2 * n; },
  };
}
