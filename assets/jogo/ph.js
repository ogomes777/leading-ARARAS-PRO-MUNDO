// Assets do Poly Haven (CC0) otimizados para o jogo: pedras com musgo, mata de árvores reais (folhas originais) com LOD +
// impostor, pinheiros na serra, arbustos, pau-de-aljava, pedregulhos, troncos caídos, pedrinhas de margem, capim e samambaia
// perto da câmera e céu HDR para iluminação de ambiente dos materiais PBR.
// Tudo é carregado sob demanda e cada parte falha sem quebrar o mundo (o que já existia continua de reserva).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

export const PH_VERSION = 2;
export function createPH({R, scene, height, WORLD, MOB, windify, an}) {
  const B = 'ph/', V = '?v=' + PH_VERSION, Q = MOB ? 512 : 1024;
  const LITE = MOB && ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4);
  const TL = new THREE.TextureLoader(), GL = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const T = (f, srgb = true) => new Promise((ok, no) => TL.load(B + f + V, t => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(an || 1, 8); ok(t); }, undefined, no));
  const glb = f => GL.loadAsync(B + f + V);
  const stats = {rocks: 0, trees: 0, env: '', errors: []};
  const fail = (what, e) => { stats.errors.push(what + ': ' + (e && e.message || e)); console.warn('[ph]', what, e); };
  // geometrias do GLB já com a transformação do nó (quantização meshopt) aplicada
  // (atributos quantizados viram float antes de transformar, senão a escala do nó é cortada em ±1)
  const toFloat = g => { for (const k in g.attributes) { const A = g.attributes[k]; if (A.normalized || !(A.array instanceof Float32Array)) { const f = new Float32Array(A.count * A.itemSize); for (let i = 0; i < A.count; i++) for (let c = 0; c < A.itemSize; c++) f[i * A.itemSize + c] = A.getComponent(i, c); g.setAttribute(k, new THREE.BufferAttribute(f, A.itemSize)); } } return g; };
  const geos = gltf => { const out = []; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isMesh) { const g = toFloat(o.geometry.clone()); g.applyMatrix4(o.matrixWorld); g.userData.mat = o.material.name; out.push(g); } }); return out; };

  // ---------- céu HDR por tema (um só carregado por vez; refeito se o contexto WebGL for perdido) ----------
  const pm = new THREE.PMREMGenerator(R), envs = {}, envMats = [];
  const HDR = {amanhecer: 'sky_sunset', dia: 'sky_day', por: 'sky_sunset', noite: 'sky_soft'}, ENVK = {noite: .12, amanhecer: .8, por: .85};
  let theme = 'amanhecer', envTex = null;
  async function setTheme(name) {
    theme = name; const f = HDR[name] || 'sky_day'; for (const m of impMats) themeImp(m);
    try {
      if (!envs[f]) envs[f] = new RGBELoader().loadAsync(B + f + '.hdr' + V).then(t => { const e = pm.fromEquirectangular(t).texture; t.dispose(); return e; });
      const e = await envs[f]; if (theme !== name) return; envTex = e; stats.env = f;
      for (const [m, k] of envMats) { const first = !m.envMap; m.envMap = e; m.envMapIntensity = k * (ENVK[name] ?? 1); if (first) m.needsUpdate = true; }
    } catch (err) { delete envs[f]; fail('hdr', err); }
  }
  const useEnv = (m, k) => { envMats.push([m, k]); if (envTex) { m.envMap = envTex; m.envMapIntensity = k * (ENVK[theme] ?? 1); } return m; };
  R.domElement.addEventListener('webglcontextrestored', () => { for (const k in envs) delete envs[k]; envTex = null; setTheme(theme); });

  // ---------- LOD por distância: cada instância vai para o nível certo (recalculado a cada ~0,35 s) ----------
  const tmpM = new THREE.Matrix4(), tmpP = new THREE.Vector3();
  function lodSet(levels, items) {   // levels: [{meshes:[InstancedMesh...], max:dist}], items: [{m:Matrix4, p:Vector3, r:raio}]
    for (const L of levels) for (const im of L.meshes) { im.count = 0; im.frustumCulled = false; scene.add(im); }
    return cam => {
      const k = (window.AUTOQ ?? 1) < .7 ? .6 : 1;   // modo leve: distâncias menores quando o jogo reduz a qualidade
      for (const L of levels) L.n = 0;
      for (const it of items) {
        const d = it.p.distanceTo(cam.position) - it.r;
        for (const L of levels) if (d < L.max * k) { for (const im of L.meshes) { im.setMatrixAt(L.n, it.m); if (it.c) im.setColorAt(L.n, it.c); } L.n++; break; }
      }
      for (const L of levels) for (const im of L.meshes) { im.count = L.n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    };
  }
  const updaters = [];

  // ---------- pedras: usa as posições das pedras procedurais e troca a forma pelas rochas escaneadas ----------
  async function rocks(old) {
    try {
      const [g0, g1, diff, nor] = await Promise.all([glb('rocks_l0.glb'), glb('rocks_l1.glb'), T(`rocks_diff_${Q}.jpg`), MOB ? null : T('rocks_nor_1024.jpg', false)]);
      const A = geos(g0), Bv = geos(g1), box = new THREE.Box3(), c = new THREE.Vector3(), sz = new THREE.Vector3();
      A.forEach((g, i) => { g.computeBoundingBox(); box.copy(g.boundingBox); box.getCenter(c); box.getSize(sz); const k = 1 / Math.max(sz.x, sz.z);
        for (const h of [g, Bv[i]]) { h.translate(-c.x, -box.min.y, -c.z); h.scale(k, k, k); h.computeBoundingSphere(); } });
      const mat = useEnv(new THREE.MeshStandardMaterial({map: diff, normalMap: nor, roughness: .92, metalness: 0}), .55);
      const NV = A.length, per = Array.from({length: NV}, () => []), col = new THREE.Color(), S2 = new THREE.Matrix4().makeScale(2, 2, 2);
      for (let i = 0; i < old.count; i++) { old.getMatrixAt(i, tmpM); tmpM.multiply(S2); const p = new THREE.Vector3().setFromMatrixPosition(tmpM);
        const r = new THREE.Vector3().setFromMatrixScale(tmpM).x; per[i % NV].push({m: tmpM.clone(), p, r, c: old.instanceColor ? (old.getColorAt(i, col), col.clone()) : null}); }
      per.forEach((items, v) => {
        const L0 = new THREE.InstancedMesh(A[v], mat, items.length), L1 = new THREE.InstancedMesh(Bv[v], mat, items.length);
        const up = lodSet([{meshes: [L0], max: 160}, {meshes: [L1], max: 1e9}], items);
        L0.name = L1.name = 'pedras-ph';
        updaters.push(up);
      });
      old.visible = false; stats.rocks = old.count;
    } catch (e) { fail('pedras', e); }
  }

  // ---------- LOD com teto por nível: as instâncias mais perto da câmera (e à frente dela) ganham o modelo mais detalhado ----------
  const fwd = new THREE.Vector3();
  function lodCap(levels, items) {   // levels: [{meshes, max, cap}], items: [{m, p, r, c}]
    for (const L of levels) for (const im of L.meshes) { im.count = 0; im.frustumCulled = false; scene.add(im); }
    const n = items.length, d = new Float32Array(n), back = new Uint8Array(n), ord = new Uint32Array(n).map((_, i) => i);
    return cam => {
      const k = (window.AUTOQ ?? 1) < .7 ? .6 : 1, cp = cam.position; cam.getWorldDirection(fwd);
      for (let i = 0; i < n; i++) { const P = items[i].p, dx = P.x - cp.x, dy = P.y - cp.y, dz = P.z - cp.z, dd = Math.sqrt(dx * dx + dy * dy + dz * dz);
        d[i] = dd - items[i].r; back[i] = dd > 60 + items[i].r && (dx * fwd.x + dy * fwd.y + dz * fwd.z) < -items[i].r ? 1 : 0; }
      ord.sort((a, b) => d[a] - d[b]);
      for (const L of levels) L.n = 0;
      const last = levels.length - 1;
      for (const i of ord) {
        let li = 0;
        while (li <= last && (d[i] >= levels[li].max * k || (levels[li].cap !== undefined && levels[li].n >= levels[li].cap) || (back[i] && li < last))) li++;
        if (li > last) continue;
        const L = levels[li], it = items[i];
        for (const im of L.meshes) { im.setMatrixAt(L.n, it.m); if (it.c && im.instanceColor !== undefined) im.setColorAt(L.n, it.c); }
        L.n++;
      }
      for (const L of levels) for (const im of L.meshes) { im.count = L.n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    };
  }
  const leafMat = (map, k = .35, color = 0xffffff) => {
    const m = windify(new THREE.MeshStandardMaterial({map, color, alphaTest: .5, side: THREE.DoubleSide, roughness: .82, emissive: 0x16220a, emissiveIntensity: .25}), .01);
    const wind = m.onBeforeCompile;   // normais da copa (esféricas) valem dos dois lados da folha: sem verso escuro
    m.onBeforeCompile = (sh, r) => { wind(sh, r); sh.fragmentShader = sh.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;'); };
    m.customProgramCacheKey = () => 'ph-leaf'; return useEnv(m, k);
  };
  const barkMat = (map, k = .4) => useEnv(windify(new THREE.MeshStandardMaterial({map, roughness: .95, color: 0xe0d6cc})), k);
  // GLB de objeto sólido normalizado: base em y=0, centro em x/z, maior medida = 1
  const unit = (gs, by = 'max') => { const box = new THREE.Box3(), c = new THREE.Vector3(), sz = new THREE.Vector3(); box.makeEmpty(); for (const g of gs) { g.computeBoundingBox(); box.union(g.boundingBox); }
    box.getCenter(c); box.getSize(sz); const k = 1 / (by === 'y' ? sz.y : Math.max(sz.x, sz.y, sz.z)); for (const g of gs) { g.translate(-c.x, -box.min.y, -c.z); g.scale(k, k, k); g.computeBoundingSphere(); } return gs; };
  const near = (x, z, f = 1) => WORLD.lakes.some(L => Math.hypot(x - L.x, z - L.z) < L.r * f);
  const slope = (x, z) => Math.abs(height(x + 5, z) - height(x - 5, z)) + Math.abs(height(x, z + 5) - height(x, z - 5));
  const offLimits = (x, z) => { const b = WORLD.bar; return Math.hypot(x - b.x, z - b.z) < 190 || Math.hypot(x - WORLD.tunnelStart.x, z - WORLD.tunnelStart.z - 150) < 260 || (WORLD.corrD && WORLD.corrD(x, z) < 15) || z > WORLD.ice.z0 - 330 || (WORLD.sponsorD && WORLD.sponsorD(x, z) < 22) || WORLD.inVolc(x, z); };
  let fs = 1777; const frnd = () => (fs = (fs * 16807) % 2147483647) / 2147483647;
  const q = new THREE.Quaternion(), eu = new THREE.Euler();
  const place = (x, y, z, yaw, k, tilt = .06, ky = 1) => { eu.set((frnd() - .5) * tilt, yaw, (frnd() - .5) * tilt); q.setFromEuler(eu); const p = new THREE.Vector3(x, y, z); return {m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(k, k * ky, k)), p}; };
  const tint = (r, g, b, v = .12) => { const j = 1 - v / 2 + frnd() * v; return new THREE.Color(r * j, g * j, b * j); };

  // impostor: a luz já está na foto do atlas; o brilho só acompanha o tema do céu (noite escurece)
  const impMats = [], IMPK = {amanhecer: .8, dia: 1, por: .82, noite: .24};
  const impMat = (map, color) => { const m = new THREE.MeshBasicMaterial({map, alphaTest: .5, side: THREE.DoubleSide}); m.userData.base = new THREE.Color(color).lerp(new THREE.Color(1, 1, 1), .35); impMats.push(m); themeImp(m); return m; };
  let impK = null;   // brilho contínuo vindo do ciclo do dia (null = valor do tema)
  const themeImp = m => m.color.copy(m.userData.base).multiplyScalar(impK ?? IMPK[theme] ?? 1);
  function setImpK(k) { impK = k; for (const m of impMats) themeImp(m); }
  // ---------- flora real (Poly Haven): substitui as árvores verdes procedurais da mata, nas mesmas posições ----------
  async function flora(treeSets) {
    let F; try { F = await (await fetch(B + 'flora.json' + V)).json(); } catch (e) { return fail('flora.json', e); }
    const TQ = MOB ? 512 : 1024;
    // impostor: três planos (frente, lado, topo) com o atlas 768x256
    const impGeo = info => {
      const {h, c} = info, mk = (o, rot) => { const g = new THREE.PlaneGeometry(2 * h, 2 * h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (o + u.getX(i)) / 3, 1 - u.getY(i)); rot(g); return g; };
      const a = mk(0, () => {}), b = mk(1, g => g.rotateY(Math.PI / 2)), t = mk(2, g => { g.rotateX(-Math.PI / 2); g.translate(0, h * .35, 0); });
      const g = mergeAll([a, b, t]); g.translate(c[0], c[1], c[2]); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g;
    };
    // cor das folhas puxada para o verde tropical da mata aprovada (a textura original é verde-amarelada)
    const KINDS = {
      itree1: {bark: 'itree1_bark', leaves: 'itree1_leaves', color: 0x9fd070}, itree2: {bark: 'itree2_bark', leaves: 'itree2_leaves', color: 0x9fd070},
      fir_a: {bark: 'fir_bark', leaves: 'fir_leaves', color: 0xb8d8a0}, fir_b: {bark: 'fir_bark', leaves: 'fir_leaves', color: 0xb8d8a0},
    };
    const texC = {}, tx = (f, ext) => texC[f] || (texC[f] = T(`${f}_${TQ}.${ext}`));
    const loadKind = async n => {
      const K = KINDS[n], [g0, g1, bt, lt, it] = await Promise.all([glb(`${n}_l0.glb`), glb(`${n}_l1.glb`), tx(K.bark, 'jpg'), tx(K.leaves, 'webp'), T(`${n}_imp.webp`)]);
      const bm = barkMat(bt), lm = leafMat(lt, .35, K.color), im = impMat(it, K.color);
      const split = gs => [gs.find(g => g.userData.mat === 'bark'), gs.find(g => g.userData.mat === 'leaves')];
      return {n, l0: split(geos(g0)), l1: split(geos(g1)), imp: impGeo(F[n].imp), bm, lm, im, items: []};
    };
    let kinds;
    try { kinds = Object.fromEntries(await Promise.all(Object.keys(KINDS).map(async n => [n, await loadKind(n)]))); } catch (e) { return fail('árvores reais', e); }
    // mata: pega as posições das espécies verdes procedurais (ipês rosa e amarelo continuam como estão)
    const v = new THREE.Vector3(), green = treeSets.filter(T2 => !/pink|yellow/.test(T2.S2.leaf));
    for (const T2 of green) {
      const A = T2.all;
      for (let i = 0; i < T2.total; i++) {
        const o = i * 16, x = A[o + 12], y = A[o + 13], z = A[o + 14], H = v.set(A[o + 4], A[o + 5], A[o + 6]).length(), yaw = Math.atan2(-A[o + 2], A[o]);
        const fir = y > 235 || (y > 165 && frnd() < (y - 165) / 70), K = fir ? (frnd() < .55 ? kinds.fir_a : kinds.fir_b) : (frnd() < .5 ? kinds.itree1 : kinds.itree2);
        const k = fir ? H * (.95 + frnd() * .3) : H * (.84 + frnd() * .24);
        const it = place(x, y + .6, z, yaw, k, .05); it.r = k * .45; it.c = fir ? tint(.92, 1, .9) : tint(.92, 1, .86, .28); K.items.push(it);
        // copas reais são mais abertas que as procedurais: uma árvore companheira ao lado fecha a mata
        if (frnd() < (MOB ? .25 : .85)) { const a = frnd() * 6.28, r = k * (.55 + frnd() * .4), x2 = x + Math.cos(a) * r, z2 = z + Math.sin(a) * r, h2 = height(x2, z2);
          if (h2 > 3 && Math.abs(x2 - WORLD.riverX(z2)) > 50 && !near(x2, z2, 1.02) && !offLimits(x2, z2)) { const K2 = fir ? K : (K === kinds.itree1 ? kinds.itree2 : kinds.itree1), k2 = k * (.7 + frnd() * .25);
            const it2 = place(x2, h2 - .4, z2, frnd() * 6.28, k2, .05); it2.r = k2 * .45; it2.c = it.c.clone().multiplyScalar(.92 + frnd() * .12); K2.items.push(it2); } }
      }
      T2.off = true; T2.ci.count = T2.wi.count = T2.hci.count = T2.hwi.count = 0;
    }
    // paredes das trilhas: duas fileiras de árvores reais de cada lado, copas quase se tocando por cima
    for (const C of WORLD.corridors || []) { if (C.palm || C.ice) continue; const W0 = C.wall || 16;
      for (let z = C.z0; z <= C.z1; z += MOB ? 16 : 9) for (const sd of [-1, 1]) for (let row = 0; row < (MOB ? 1 : 2); row++) {
        const cx = C.x(z), x = cx + sd * (row ? W0 + 11 + frnd() * 8 : W0 + frnd() * 4), zz = z + (frnd() - .5) * 5, h = height(x, zz);
        if (h < 3 || near(x, zz, 1.02)) continue; const K = frnd() < .5 ? kinds.itree1 : kinds.itree2, k = 15 + frnd() * 9;
        const it = place(x, h - .4, zz, frnd() * 6.28, k, .05); it.r = k * .45; it.c = tint(.92, 1, .86, .28); K.items.push(it); } }
    // pinheiros nas serras novas dos lados e na subida para o Reino do Gelo (copa salpicada de neve no norte)
    for (let t = 0, n = MOB ? 320 : 1100, got = 0; t < n * 12 && got < n; t++) {
      const north = t % 3 === 0, x = north ? (frnd() - .5) * 8200 : (frnd() < .5 ? -1 : 1) * (2950 + frnd() * 1250), z = north ? WORLD.ice.z0 - 520 + frnd() * 900 : WORLD.cz + (frnd() - .5) * 8000, h = height(x, z);
      if (h < 25 || h > 720 || slope(x, z) > 13 || WORLD.edgeD(x, z) > WORLD.play - 120 || near(x, z, 1.02) || (WORLD.sponsorD && WORLD.sponsorD(x, z) < 22) || WORLD.inVolc(x, z, 1)) continue;
      const lake = WORLD.ice.lake; if (Math.hypot(x - lake.x, z - lake.z) < lake.r * 1.3) continue;
      const K = frnd() < .55 ? kinds.fir_a : kinds.fir_b, k = 17 + frnd() * 13, snowK = Math.max(0, Math.min(1, (z - WORLD.ice.z0 + 450) / 500)), cc = tint(.92 + snowK * .5, 1 + snowK * .4, .9 + snowK * .6);
      const it = place(x, h + .4, z, frnd() * 6.28, k, .05); it.r = k * .45; it.c = cc; K.items.push(it); got++; }
    const D = LITE ? [[0, 0], [300, 30], [2400]] : MOB ? [[110, 5], [380, 45], [2800]] : [[240, 22], [900, 160], [4200]];
    for (const K of Object.values(kinds)) {
      const n = K.items.length; if (!n) continue;
      const IM = (g, m) => { const im = new THREE.InstancedMesh(g, m, n); im.setColorAt(0, new THREE.Color(1, 1, 1)); return im; };
      const lv = [{meshes: [IM(K.l0[0], K.bm), IM(K.l0[1], K.lm)], max: D[0][0], cap: D[0][1]}, {meshes: [IM(K.l1[0], K.bm), IM(K.l1[1], K.lm)], max: D[1][0], cap: D[1][1]}, {meshes: [IM(K.imp, K.im)], max: D[2][0]}];
      updaters.push(lodCap(lv, K.items)); K.lv = lv; stats.trees += n;
    }
    stats.kinds = Object.fromEntries(Object.values(kinds).map(K => [K.n, K.items.length]));
    stats.treeLod = () => Object.fromEntries(Object.values(kinds).filter(K => K.lv).map(K => [K.n, K.lv.map(L => L.n)]));
    stats.sample = kinds.itree1.items.slice(0, 3).map(it => it.p.toArray().map(Math.round));
    extras(green).catch(e => fail('extras', e));
    if (!LITE) field().catch(e => fail('capim', e));
  }
  function mergeAll(gs) {
    const g = new THREE.BufferGeometry(); let nv = 0; const P = [], N = [], U = [], I = [];
    for (const a of gs) { P.push(...a.attributes.position.array); N.push(...a.attributes.normal.array); U.push(...a.attributes.uv.array); for (const i of a.index.array) I.push(i + nv); nv += a.attributes.position.count; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  }

  // ---------- arbustos, pau-de-aljava, pedregulhos, troncos caídos e pedrinhas de margem ----------
  async function extras(green) {
    const TQ = MOB ? 512 : 1024;
    const [s0, s1, m0, m1, sl, q0, q1, qd, b0, b1, d0, d1, dd, r0, r1, rd, cliff] = await Promise.all([
      glb('shrub_l_l0.glb'), glb('shrub_l_l1.glb'), glb('shrub_m_l0.glb'), glb('shrub_m_l1.glb'), T(`shrub_leaves_${TQ}.webp`),
      glb('quiver_l0.glb'), glb('quiver_l1.glb'), T(`quiver_diff_${TQ}.jpg`), glb('boulder_l0.glb'), glb('boulder_l1.glb'),
      glb('deadtrunk_l0.glb'), glb('deadtrunk_l1.glb'), T(`deadtrunk_diff_${TQ}.jpg`), glb('sandrocks_l0.glb'), glb('sandrocks_l1.glb'), T(`sandrocks_diff_${TQ}.jpg`), T(`cliff_diff_${TQ}.jpg`)]);
    const S = MOB ? (LITE ? .3 : .45) : 1, add = (levels, items) => { if (items.length) updaters.push(lodCap(levels, items)); return items.length; };
    const solid = (map, k = .45) => useEnv(new THREE.MeshStandardMaterial({map, roughness: .92}), k);
    // arbustos (searsia): campos abertos e beira de mata
    {
      const lm = leafMat(sl, .3), wm = barkMat(sl, .3), split = gs => [gs.find(g => g.userData.mat === 'bark'), gs.find(g => g.userData.mat === 'leaves')];
      const V = [[split(geos(s0)), split(geos(s1))], [split(geos(m0)), split(geos(m1))]], items = [[], []];
      for (let t = 0, n = Math.round(1500 * S); t < n * 12 && items[0].length + items[1].length < n; t++) {
        const z = (frnd() - .5) * WORLD.green * .9 + 600, x = WORLD.riverX(z) + (frnd() - .5) * WORLD.green * .8, h = height(x, z);
        if (h < 4 || h > 330 || Math.abs(x - WORLD.riverX(z)) < 45 || near(x, z, 1.05) || offLimits(x, z) || slope(x, z) > 9) continue;
        const v2 = frnd() < .45 ? 0 : 1, k = (v2 ? 2.6 : 3.4) * (.75 + frnd() * .6), it = place(x, h - .15, z, frnd() * 6.28, k, .1); it.r = k * .5; it.c = tint(1, 1, .92, .25); items[v2].push(it);
      }
      const D = MOB ? [[90, 20], [300, 120]] : [[140, 50], [420, 260]];
      V.forEach(([a, b], v2) => { const n = items[v2].length; if (!n) return; const IM = (g, m) => new THREE.InstancedMesh(g, m, n);
        stats.shrubs = (stats.shrubs || 0) + add([{meshes: [IM(a[0], wm), IM(a[1], lm)], max: D[0][0], cap: D[0][1]}, {meshes: [IM(b[0], wm), IM(b[1], lm)], max: D[1][0], cap: D[1][1]}], items[v2]); });
    }
    // objetos sólidos simples (LOD0 perto, LOD1 longe, somem depois)
    const solidSet = (name, ga, gb, mat, items, D) => { if (!items.length) return; const [A] = unit(geos(ga)), [Bg] = unit(geos(gb));
      // as duas versões normalizadas pela mesma caixa do LOD0 (a simplificação muda um pouco a caixa)
      const n = items.length; stats[name] = add([{meshes: [new THREE.InstancedMesh(A, mat, n)], max: D[0][0], cap: D[0][1]}, {meshes: [new THREE.InstancedMesh(Bg, mat, n)], max: D[1]}], items); };
    // pau-de-aljava: chapadão da cachoeira e encostas secas e rochosas
    {
      const items = [], M = WORLD.mesa;
      for (let t = 0, n = Math.round(260 * S); t < n * 30 && items.length < n; t++) {
        const onMesa = t % 3 === 0, a = frnd() * 6.28, r = Math.sqrt(frnd());
        const x = onMesa ? M.x + Math.cos(a) * r * M.r * 1.05 : (frnd() - .5) * WORLD.size * .9, z = onMesa ? M.z + Math.sin(a) * r * M.r * 1.05 : (frnd() - .5) * WORLD.size * .9 + WORLD.cz, h = height(x, z);
        if ((onMesa ? h < M.top * .9 : (h < 260 || h > 520)) || slope(x, z) > 14 || near(x, z) || offLimits(x, z)) continue;
        const k = 4 + frnd() * 3.5, it = place(x, h - .2, z, frnd() * 6.28, k, .12); it.r = k * .4; items.push(it);
      }
      solidSet('quiver', q0, q1, solid(qd, .4), items, MOB ? [[120, 30], 700] : [[200, 90], 1400]);
    }
    // pedregulhos: cumes, encostas e algumas margens de rio (textura de rocha em projeção triplanar)
    {
      const items = [];
      if (WORLD.plunge) { const P = WORLD.plunge;   // pedras em volta do poço da cachoeira e no riacho
        for (let i = 0; i < 22; i++) { const a = .7 + i / 21 * 4.9 + (frnd() - .5) * .15, r = P.r * (1.05 + frnd() * .35), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r * 1.2, h = height(x, z);
          const k = 4 + frnd() * 7, it = place(x, Math.max(h, -2) - k * .2, z, frnd() * 6.28, k, .6); it.r = k * .6; it.c = tint(1, .95, .9, .25); items.push(it); }
        // paredão da mesa: blocos de rocha grandes encaixados na encosta (a malha do terreno é larga demais para o penhasco)
        const M = WORLD.mesa, NR = Math.round((MOB ? 50 : 110) * Math.max(S, .5));
        for (let i = 0, t = 0; i < NR && t < NR * 6; t++) { const west = t % 3 !== 0, a = west ? Math.PI + (frnd() - .5) * 1.1 : frnd() * 6.28, ty = 18 + frnd() * (M.top - 30);
          let dm = M.r * .85; while (dm < M.r * 1.25 && height(M.x + Math.cos(a) * dm, M.z + Math.sin(a) * dm) > ty) dm += 1.5;
          const x = M.x + Math.cos(a) * dm, z = M.z + Math.sin(a) * dm; if (Math.abs(z - P.z) < 34 && x < M.x) continue;   // a frente da cachoeira fica livre
          const k = 22 + frnd() * 26, it = place(x - Math.cos(a) * k * .2, height(x, z) - k * .45, z - Math.sin(a) * k * .2, frnd() * 6.28, k, 1.2); it.r = k * .6; it.c = tint(.62, .55, .5, .18); items.push(it); i++; }
        for (let i = 0; i < 10; i++) { const x = P.x - 30 - i * 9, z = P.z + Math.sin(x * .05) * 6 + (i % 2 ? 9 : -9) + (frnd() - .5) * 4, k = 2.5 + frnd() * 3.5;
          const it = place(x, height(x, z) - k * .25, z, frnd() * 6.28, k, .6); it.r = k * .6; it.c = tint(1, .95, .9, .25); items.push(it); } }
      for (let t = 0, n = Math.round(650 * S); t < n * 20 && items.length < n; t++) {
        const river = t % 4 === 0, z = river ? (frnd() - .5) * WORLD.green * .9 + 600 : (frnd() - .5) * WORLD.size * .9 + WORLD.cz, x = river ? WORLD.riverX(z) + (frnd() < .5 ? -1 : 1) * (30 + frnd() * 40) : (frnd() - .5) * WORLD.size * .9, h = height(x, z);
        if (h < 1.5 || offLimits(x, z) || near(x, z, .98) || (!river && h < 200 && slope(x, z) < 10)) continue;
        const k = (river ? 3 : 4) + frnd() * (river ? 4 : 8), it = place(x, h - k * .18, z, frnd() * 6.28, k, .6); it.r = k * .6; it.c = tint(1, .95, .9, .25); items.push(it);
      }
      solidSet('boulders', b0, b1, triplanar(cliff), items, MOB ? [[140, 40], 900] : [[260, 160], 2000]);
    }
    // troncos caídos no chão da mata, perto das árvores
    {
      const items = [], src = green.flatMap(T2 => Array.from({length: T2.total}, (_, i) => T2.all.subarray(i * 16 + 12, i * 16 + 15)));
      for (let t = 0, n = Math.round(320 * S); t < n * 6 && items.length < n && src.length; t++) {
        const P = src[Math.floor(frnd() * src.length)], a = frnd() * 6.28, r = 8 + frnd() * 16, x = P[0] + Math.cos(a) * r, z = P[2] + Math.sin(a) * r, h = height(x, z);
        if (h < 3 || slope(x, z) > 8 || near(x, z) || offLimits(x, z)) continue;
        const k = 5 + frnd() * 3.5, it = place(x, h - .12 * k * .26, z, frnd() * 6.28, k, .05); it.r = k * .5; items.push(it);
      }
      solidSet('deadtrunks', d0, d1, solid(dd, .35), items, MOB ? [[90, 20], 380] : [[160, 60], 700]);
    }
    // pedrinhas de margem: beira dos lagos e do rio
    {
      const items = [];
      for (let t = 0, n = Math.round(300 * S); t < n * 10 && items.length < n; t++) {
        let x, z; if (frnd() < .55) { const L = WORLD.lakes[Math.floor(frnd() * WORLD.lakes.length)], a = frnd() * 6.28, d = L.r * (1.0 + frnd() * .12); x = L.x + Math.cos(a) * d; z = L.z + Math.sin(a) * d; }
        else { z = (frnd() - .5) * WORLD.green * .85 + 600; x = WORLD.riverX(z) + (frnd() < .5 ? -1 : 1) * (22 + frnd() * 16); }
        const h = height(x, z); if (h < -1 || h > 40 || offLimits(x, z)) continue;
        const k = 6 + frnd() * 5, it = place(x, Math.max(h, WORLD.water) - .25, z, frnd() * 6.28, k, .08); it.r = k * .5; items.push(it);
      }
      solidSet('shorerocks', r0, r1, solid(rd, .45), items, MOB ? [[90, 25], 360] : [[170, 80], 700]);
    }
  }
  // rocha com projeção triplanar (o pedregulho escaneado não tem UV depois da simplificação)
  function triplanar(map) {
    const m = useEnv(new THREE.MeshStandardMaterial({roughness: .9, color: 0xc9b9a6}), .5);
    m.onBeforeCompile = sh => {
      sh.uniforms.tRock = {value: map};
      sh.vertexShader = 'varying vec3 vTW,vTN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { mat4 mw = modelMatrix;
          #ifdef USE_INSTANCING
          mw = mw * instanceMatrix;
          #endif
          vTW = (mw * vec4(transformed, 1.)).xyz; vTN = normalize(mat3(mw) * objectNormal); }`);
      sh.fragmentShader = 'uniform sampler2D tRock;varying vec3 vTW,vTN;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        { vec3 bw = pow(abs(normalize(vTN)), vec3(4.)); bw /= bw.x + bw.y + bw.z; vec3 P = vTW / 7.;
          vec3 tc = texture2D(tRock, P.zy).rgb * bw.x + texture2D(tRock, P.xz).rgb * bw.y + texture2D(tRock, P.xy).rgb * bw.z;
          diffuseColor.rgb *= tc * 1.25; }`);
    };
    m.customProgramCacheKey = () => 'ph-triplanar'; return m;
  }

  // ---------- capim e samambaia reais em volta da câmera (refeito quando a câmera anda; posições fixas por célula) ----------
  async function field() {
    const [fg, gg, fd, gd] = await Promise.all([glb('fern.glb'), glb('grass.glb'), T('fern_rgba_512.webp'), T('grass_rgba_512.webp')]);
    const fm = useEnv(windify(new THREE.MeshStandardMaterial({map: fd, alphaTest: .5, side: THREE.DoubleSide, roughness: .9, color: 0xc8e0a8}), .008), .3);
    const gm = useEnv(windify(new THREE.MeshStandardMaterial({map: gd, alphaTest: .5, side: THREE.DoubleSide, roughness: .9, color: 0xd8e8b0}), .012), .3);
    // os tufos do pacote têm 15–28 cm: normalizados e usados como touceiras de capim de 1,2–2,5 m (escala de jogo de voo)
    const kinds = [...geos(gg).map(g => [unit([g])[0], gm, 2.5, 5]), ...geos(fg).map(g => [unit([g])[0], fm, 2.1, 1])];
    const W = [], per = MOB ? 420 : 1300; let tw = 0; for (const k of kinds) { tw += k[3]; W.push(tw); }
    const ims = kinds.map(([g, m]) => { const im = new THREE.InstancedMesh(g, m, per); im.count = 0; im.frustumCulled = false; scene.add(im); return im; });
    const CELL = 12, RAD = MOB ? 70 : 115, hash = (a, b, s) => { let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    let lx = 1e9, lz = 1e9; const M = new THREE.Matrix4(), P = new THREE.Vector3(), S3 = new THREE.Vector3();
    stats.field = 0;
    updaters.push(cam => {
      const cx = cam.position.x, cz = cam.position.z, above = cam.position.y - Math.max(0, height(cx, cz));
      if (above > 160) { if (lx !== 1e9) { for (const im of ims) im.count = 0; lx = lz = 1e9; } return; }
      if (Math.hypot(cx - lx, cz - lz) < 14) return; lx = cx; lz = cz;
      const cnt = ims.map(() => 0);
      for (let i = Math.floor((cx - RAD) / CELL); i <= Math.floor((cx + RAD) / CELL); i++) for (let j = Math.floor((cz - RAD) / CELL); j <= Math.floor((cz + RAD) / CELL); j++) {
        for (let s = 0; s < (MOB ? 6 : 10); s++) {
          const x = (i + hash(i, j, s)) * CELL, z = (j + hash(j, i, s + 7)) * CELL; if ((x - cx) ** 2 + (z - cz) ** 2 > RAD * RAD) continue;
          if (z > WORLD.ice.z0 - 380 || Math.abs(x) > 3000 || WORLD.inVolc(x, z, 1)) continue; const h = height(x, z); if (h < 2.5 || h > 300 || Math.abs(x - WORLD.riverX(z)) < 26 || near(x, z, 1.02) || slope(x, z) > 7) continue;
          const r = hash(i * 3 + s, j, 3) * tw; let v = 0; while (W[v] < r) v++; if (cnt[v] >= per) continue;
          const k = kinds[v][2] * (.7 + hash(i, j * 5 + s, 11) * .7);
          q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, hash(j, i, s + 21) * 6.28); M.compose(P.set(x, h - .08, z), q, S3.set(k, k, k)); ims[v].setMatrixAt(cnt[v]++, M);
        }
      }
      ims.forEach((im, v) => { im.count = cnt[v]; im.instanceMatrix.needsUpdate = true; }); stats.field = cnt.reduce((a, b) => a + b, 0);
    });
  }

  let acc = 1;
  return {
    stats, setTheme, setImpK, rocks, flora, scene, useEnv,
    update(cam, dt) { acc += dt; if (acc < .35) return; acc = 0; stats.cam = cam.position.toArray().map(Math.round); for (const u of updaters) u(cam); },
  };
}
