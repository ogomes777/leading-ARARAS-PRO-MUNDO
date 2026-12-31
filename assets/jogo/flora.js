// ARARAS WORLD — C4 parte 2: chão vivo
// Grama 3D, samambaias e flores nascem só em volta da câmera (campo que acompanha a arara,
// com posição fixa no mundo para não "nadar"); bananeiras ficam espalhadas nas beiras de rio e lagos.
// Tudo é procedural: texturas desenhadas em canvas, sem imagens novas.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const hash = (x, z, s = 0) => { const v = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

// balanço de vento próprio da flora (base presa, ponta solta), mesmo relógio do mundo
function sway(mat, shared, amp, opts = {}) {
  mat.onBeforeCompile = sh => {
    // folhas finas: frente e verso recebem a mesma luz (sem verso preto)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    sh.uniforms.uTime = shared.uTime; sh.uniforms.uWind = shared.uWind; sh.uniforms.uCam = shared.uCam;
    sh.vertexShader = 'uniform float uTime,uWind;uniform vec3 uCam;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 fIp=vec3(0.);float fS=1.;
      #ifdef USE_INSTANCING
      fIp=instanceMatrix[3].xyz;fS=length(instanceMatrix[1].xyz);
      #endif
      float fPh=dot(fIp.xz,vec2(.21,.17));float fY=max(transformed.y,0.);
      float fW=(sin(uTime*1.7+fPh)*.7+sin(uTime*3.1+fPh*1.9)*.3)*uWind*${amp.toFixed(3)}*fY*fY;
      transformed.x+=fW;transformed.z+=fW*.6;
      ${opts.fade ? `float fD=distance(fIp.xz,uCam.xz);transformed*=smoothstep(${opts.fade.toFixed(1)},${(opts.fade * .72).toFixed(1)},fD);` : ''}`);
  };
  mat.customProgramCacheKey = () => 'flora' + amp + (opts.fade || 0);
  return mat;
}

export function buildFlora(scene, { shared, terrain, height, WORLD, MOB }) {
  // ---------- altura e cor exatas da malha do terreno (bilinear nos vértices) ----------
  const P = terrain.geometry.attributes.position, C = terrain.geometry.attributes.color;
  const N = Math.round(Math.sqrt(P.count)) - 1;
  const x0 = P.getX(0), z0 = P.getZ(0), dx = P.getX(1) - x0, dz = P.getZ(N + 1) - z0;
  function ground(x, z, out) {
    const fx = (x - x0) / dx, fz = (z - z0) / dz; const ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= N || iz >= N) return null;
    const tx = fx - ix, tz = fz - iz, i00 = iz * (N + 1) + ix, i10 = i00 + 1, i01 = i00 + N + 1, i11 = i01 + 1;
    const h = (P.getY(i00) * (1 - tx) + P.getY(i10) * tx) * (1 - tz) + (P.getY(i01) * (1 - tx) + P.getY(i11) * tx) * tz;
    if (out) { const k = tx + tz < 1 ? i00 : i11; out.setRGB(C.getX(k), C.getY(k), C.getZ(k)); }
    return h;
  }
  const isGrass = c => c.g > c.r * 1.35 && c.g > c.b * 1.6;   // só onde o terreno é verde (não areia, pedra ou mesa)

  // ---------- texturas desenhadas ----------
  const fernTex = canvasTex(64, 256, (g, w, h) => {
    g.strokeStyle = '#4f6b2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 6); g.stroke();
    for (let y = 14; y < h - 6; y += 7) {
      const k = Math.sin((y / h) * Math.PI) * .9 + .1, L = (w / 2 - 3) * k;
      for (const s of [-1, 1]) {
        const gr = g.createLinearGradient(w / 2, y, w / 2 + s * L, y - 6); gr.addColorStop(0, '#3f6a22'); gr.addColorStop(1, '#7fae46');
        g.fillStyle = gr; g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * L * .6, y - 6, w / 2 + s * L, y - 7); g.quadraticCurveTo(w / 2 + s * L * .5, y + 1, w / 2, y + 4); g.fill();
      }
    }
  });
  const flowerTex = canvasTex(128, 128, (g) => {
    for (let i = 0; i < 9; i++) {   // folhinhas
      g.fillStyle = i % 2 ? '#3d6a24' : '#4f7d2c'; g.save(); g.translate(64, 120); g.rotate((i - 4) * .3);
      g.beginPath(); g.ellipse(0, -30, 6, 30, 0, 0, 6.283); g.fill(); g.restore();
    }
    const pts = [[64, 40], [38, 58], [90, 56], [52, 78], [80, 82], [64, 62]];
    for (const [x, y] of pts) {
      g.fillStyle = '#ffffff'; for (let p = 0; p < 5; p++) { const a = p / 5 * 6.283; g.beginPath(); g.ellipse(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 6, 4, a, 0, 6.283); g.fill(); }
      g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(x, y, 3.5, 0, 6.283); g.fill();
    }
  });
  const bananaTex = canvasTex(512, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5f9a2e'); gr.addColorStop(.5, '#7cba3c'); gr.addColorStop(1, '#4f8726');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, h / 2);
    g.bezierCurveTo(w * .25, 4, w * .8, 6, w, h / 2); g.bezierCurveTo(w * .8, h - 6, w * .25, h - 4, 0, h / 2); g.fill();
    g.globalCompositeOperation = 'destination-out';   // rasgos típicos da folha de bananeira
    for (let i = 0; i < 9; i++) { const x = w * (.25 + Math.random() * .7), up = Math.random() < .5; g.fillRect(x, up ? 0 : h / 2 + 6, 2, h / 2 - 6); }
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(230,240,190,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.strokeStyle = 'rgba(40,70,20,.25)'; g.lineWidth = 1;
    for (let x = 12; x < w; x += 9) { g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + 14, 8); g.moveTo(x, h / 2); g.lineTo(x + 14, h - 8); g.stroke(); }
  });

  // ---------- geometrias (altura 1 = topo, base em y=0) ----------
  const blades = (() => {   // tufo de 7 lâminas curvas, verde escuro na base e claro na ponta
    const gs = [];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(.09, 1, 1, 3); g.translate(0, .5, 0);
      const p = g.attributes.position; const bend = .15 + Math.random() * .25;
      for (let j = 0; j < p.count; j++) { const y = p.getY(j); p.setX(j, p.getX(j) * (1 - y * .9)); p.setZ(j, y * y * bend); }
      g.scale(1, .65 + Math.random() * .5, 1); g.rotateY(i / 9 * 6.283 + Math.random()); g.translate((Math.random() - .5) * .25, 0, (Math.random() - .5) * .25);
      const col = new Float32Array(p.count * 3); for (let j = 0; j < p.count; j++) { const y = p.getY(j), k = .35 + .65 * Math.min(1, y); col.set([k, k, k], j * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const nr = g.attributes.normal; for (let j = 0; j < nr.count; j++) nr.setXYZ(j, 0, 1, 0);   // luz igual à do chão: some o contorno escuro
      gs.push(g);
    }
    return mergeGeometries(gs);
  })();
  const fern = (() => {
    const gs = []; const n = 9;
    for (let i = 0; i < n; i++) {
      const g = new THREE.PlaneGeometry(.22, 1, 1, 6); g.translate(0, .5, 0); const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) { const y = p.getY(j); p.setZ(j, y * .9); p.setY(j, Math.sin(y * 2.2) * .55); }
      g.rotateY(i / n * 6.283 + Math.random() * .3); gs.push(g);
    }
    const m = mergeGeometries(gs); const nr = m.attributes.normal; for (let j = 0; j < nr.count; j++) nr.setXYZ(j, 0, 1, 0); return m;
  })();
  const flower = (() => { const a = new THREE.PlaneGeometry(1, 1); a.translate(0, .5, 0); const b = a.clone().rotateY(Math.PI / 2); return mergeGeometries([a, b]); })();
  const banana = (() => {
    const gs = []; const stem = new THREE.CylinderGeometry(.035, .05, .55, 7, 1, true); stem.translate(0, .275, 0); gs.push(stem);
    const leaves = [];
    for (let i = 0; i < 8; i++) {
      const g = new THREE.PlaneGeometry(.62, .17, 8, 1); g.translate(.31, 0, 0); const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) { const x = p.getX(j) / .62; p.setZ(j, p.getY(j)); p.setY(j, Math.sin(x * 1.6) * .22 - x * x * .25); }
      g.rotateZ(.55 + Math.random() * .4); g.rotateY(i / 8 * 6.283 + Math.random() * .3); g.translate(0, .5 + Math.random() * .08, 0); leaves.push(g);
    }
    return { stem: mergeGeometries(gs), leaf: mergeGeometries(leaves) };
  })();

  // ---------- materiais ----------
  const grassM = sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .95 }), shared, .09, { fade: MOB ? 46 : 74 });
  const fernM = sway(new THREE.MeshStandardMaterial({ map: fernTex, alphaTest: .45, side: THREE.DoubleSide, roughness: .85, color: 0xcfe0b0 }), shared, .06, { fade: MOB ? 60 : 95 });
  const flowerM = sway(new THREE.MeshStandardMaterial({ map: flowerTex, alphaTest: .45, side: THREE.DoubleSide, roughness: .7, emissive: 0x222222, emissiveIntensity: .25 }), shared, .07, { fade: MOB ? 50 : 80 });
  const bLeafM = sway(new THREE.MeshStandardMaterial({ map: bananaTex, alphaTest: .4, side: THREE.DoubleSide, roughness: .7, emissive: 0x112208, emissiveIntensity: .25 }), shared, .05);
  const bStemM = sway(new THREE.MeshStandardMaterial({ color: 0x6f7a3a, roughness: .9 }), shared, .05);

  // ---------- bananeiras nas beiras de rio e lagos (fixas, espalhadas) ----------
  {
    const NB = MOB ? 320 : 900; const st = new THREE.InstancedMesh(banana.stem, bStemM, NB), lf = new THREE.InstancedMesh(banana.leaf, bLeafM, NB);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    let n = 0;
    for (let i = 0; i < NB * 12 && n < NB; i++) {
      let x, z;
      if (i % 3) { z = (hash(i, 1) - .5) * WORLD.green * .9 + 600; const side = hash(i, 2) < .5 ? -1 : 1; x = WORLD.riverX(z) + side * (62 + hash(i, 3) * 90); }
      else { const L = WORLD.lakes[i % WORLD.lakes.length]; const a = hash(i, 4) * 6.283, r = L.r * (1.02 + hash(i, 5) * .35); x = L.x + Math.cos(a) * r; z = L.z + Math.sin(a) * r; }
      const h = ground(x, z, c); if (h == null || h < 2 || h > 300 || !isGrass(c)) continue;
      if (Math.hypot(x - WORLD.bar.x, z - WORLD.bar.z) < 170) continue;
      const H = 4.5 + hash(i, 6) * 3.5; q.setFromEuler(e.set((hash(i, 7) - .5) * .12, hash(i, 8) * 6.283, (hash(i, 9) - .5) * .12));
      m.compose(p.set(x, h - .3, z), q, s.set(H * .9, H, H * .9)); st.setMatrixAt(n, m); lf.setMatrixAt(n, m);
      const v = .85 + hash(i, 10) * .3; lf.setColorAt(n, c.setRGB(.95 * v, 1 * v, .85 * v)); n++;
    }
    st.count = lf.count = n; if (lf.instanceColor) lf.instanceColor.needsUpdate = true; scene.add(st, lf);
  }

  // ---------- campo vivo em volta da câmera: grama, samambaias e flores ----------
  const GR = MOB ? 34 : 74, CELL = MOB ? 2.1 : 1.55;   // celular: ~5× menos trabalho por reconstrução   // raio e espaçamento da grama
  const capG = Math.ceil(Math.PI * (GR / CELL) ** 2 * .92), capF = Math.ceil(capG * .06), capN = Math.ceil(capG * .05);
  const grass = new THREE.InstancedMesh(blades, grassM, capG), ferns = new THREE.InstancedMesh(fern, fernM, capN), flowers = new THREE.InstancedMesh(flower, flowerM, capF);
  for (const im of [grass, ferns, flowers]) { im.userData.noRefl = true; im.count = 0; im.frustumCulled = false; im.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(im); }
  const PETALS = [[1, .45, .7], [1, .86, .3], [1, 1, 1], [1, .42, .25], [.78, .55, 1]];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), tint = new THREE.Color();
  let lastX = 1e9, lastZ = 1e9, hidden = true;
  function rebuild(cx, cz) {
    let ng = 0, nf = 0, nn = 0; const r2 = GR * GR;
    const ix0 = Math.floor((cx - GR) / CELL), ix1 = Math.ceil((cx + GR) / CELL), iz0 = Math.floor((cz - GR) / CELL), iz1 = Math.ceil((cz + GR) / CELL);
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
      const x = (ix + hash(ix, iz, 1)) * CELL, z = (iz + hash(ix, iz, 2)) * CELL; const ddx = x - cx, ddz = z - cz; if (ddx * ddx + ddz * ddz > r2) continue;
      if (z > WORLD.ice.z0 - 380 || Math.abs(x) > 3000 || WORLD.inVolc(x, z, 1)) continue;   // neve e serras novas: sem capim tropical
      const h = ground(x, z, c); if (h == null || h < WORLD.water + .8 || !isGrass(c)) continue;
      const k = hash(ix, iz, 3); q.setFromEuler(e.set(0, hash(ix, iz, 4) * 6.283, 0));
      if (k < .05 && nn < capN) {   // samambaia
        const S = 1.1 + hash(ix, iz, 5) * 1.3; m.compose(p.set(x, h - .05, z), q, s.set(S, S * .8, S)); ferns.setMatrixAt(nn, m); ferns.setColorAt(nn, tint.setRGB(.9 + k, 1, .85)); nn++;
      } else if (k < .11 && nf < capF) {   // flores
        const S = 1 + hash(ix, iz, 6) * .6, P2 = PETALS[Math.floor(hash(ix, iz, 7) * PETALS.length)];
        m.compose(p.set(x, h - .02, z), q, s.set(S, S, S)); flowers.setMatrixAt(nf, m); flowers.setColorAt(nf, tint.setRGB(P2[0], P2[1], P2[2])); nf++;
      }
      if (ng < capG) {   // grama sempre (também em volta das plantas)
        const S = .7 + hash(ix, iz, 8) * .75; m.compose(p.set(x, h - .04, z), q, s.set(1.1, S, 1.1)); grass.setMatrixAt(ng, m);
        const v = .8 + hash(ix, iz, 9) * .35; grass.setColorAt(ng, tint.setRGB(c.r * .62 * v, c.g * .66 * v, c.b * .5 * v));   // escurece: o chão leva textura por cima da cor ng++;
      }
    }
    grass.count = ng; ferns.count = nn; flowers.count = nf;
    for (const im of [grass, ferns, flowers]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  }
  return {
    update(cam) {
      const cx = cam.position.x, cz = cam.position.z; const gy = height(cx, cz);
      const show = cam.position.y - Math.max(gy, WORLD.water) < (MOB ? 60 : 140) && !(MOB && (window.AUTOQ ?? 1) < .7);   // lá do alto não precisa; celular apertado desliga
      if (!show) { if (!hidden) { grass.visible = ferns.visible = flowers.visible = false; hidden = true; } return; }
      if (hidden) { grass.visible = ferns.visible = flowers.visible = true; hidden = false; }
      if (Math.hypot(cx - lastX, cz - lastZ) > GR * (MOB ? .32 : .2)) { lastX = cx; lastZ = cz; rebuild(cx, cz); }
    },
  };
}
