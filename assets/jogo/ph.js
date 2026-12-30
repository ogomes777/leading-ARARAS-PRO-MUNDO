// Assets do Poly Haven (CC0) otimizados para o jogo: pedras com musgo, árvore-da-ilha com LOD + impostor,
// samambaias e capim perto da câmera e céu HDR para iluminação de ambiente dos materiais PBR.
// Tudo é carregado sob demanda e cada parte falha sem quebrar o mundo (o que já existia continua de reserva).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

export const PH_VERSION = 1;
export function createPH({R, scene, height, WORLD, MOB, windify, an}) {
  const B = 'ph/', V = '?v=' + PH_VERSION, Q = MOB ? 512 : 1024;
  const LITE = MOB && ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4);
  const TL = new THREE.TextureLoader(), GL = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const T = (f, srgb = true) => new Promise((ok, no) => TL.load(B + f + V, t => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(an || 1, 8); ok(t); }, undefined, no));
  const glb = f => GL.loadAsync(B + f + V);
  const stats = {rocks: 0, trees: 0, cover: 0, env: '', errors: []};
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
    theme = name; const f = HDR[name] || 'sky_day';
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

  // ---------- árvore-da-ilha na região piloto (Vale das Parreiras): LOD0 ~4,4k tri, LOD1 ~1,1k tri, impostor ----------
  async function trees() {
    try {
      const [t0, t1, bark, barkN, leaves, imp] = await Promise.all([glb('tree_l0.glb'), glb('tree_l1.glb'), T(`tree_bark_diff_${Q}.jpg`), MOB ? null : T('tree_bark_nor_512.jpg', false), T('tree_leaves.webp'), T('tree_imp.webp')]);
      const barkM = useEnv(windify(new THREE.MeshStandardMaterial({map: bark, normalMap: barkN, color: 0xd8ccc0, roughness: .95})), .4);
      const leafM = useEnv(windify(new THREE.MeshStandardMaterial({map: leaves, alphaTest: .42, side: THREE.DoubleSide, roughness: .85, emissive: 0x1d2a08, emissiveIntensity: .3}), .01), .35);
      bark.repeat.set(1, 1);
      const split = gs => [gs.find(g => g.userData.mat === 'bark'), gs.find(g => g.userData.mat === 'leaves')];
      const [w0, l0] = split(geos(t0)), [w1, l1] = split(geos(t1));
      // impostor: dois planos cruzados com as duas vistas do atlas (frente e lado)
      const H = 2.51, CX = .1, CY = 2.44, CZ = -.22, pa = new THREE.PlaneGeometry(2 * H, 2 * H), pb = new THREE.PlaneGeometry(2 * H, 2 * H);
      const uvh = (g, o) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, o + u.getX(i) * .5, 1 - u.getY(i)); };
      uvh(pa, 0); uvh(pb, .5); pb.rotateY(Math.PI / 2);
      const ig = mergeTwo(pa, pb); ig.translate(CX, CY, CZ); { const n = ig.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
      const impM = new THREE.MeshLambertMaterial({map: imp, alphaTest: .5, side: THREE.DoubleSide, color: 0xc8c8c8});
      // bosques: alguns centros e árvores espalhadas em volta, só em terra firme e fora da saída do túnel
      const C0 = {x: WORLD.tunnelStart.x, z: WORLD.tunnelStart.z + 520}, N = LITE ? 26 : MOB ? 40 : 78, items = [];
      let s = 4242; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, q = new THREE.Quaternion(), e = new THREE.Euler(), up = new THREE.Vector3(0, 1, 0);
      const groves = []; for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, r = 220 + rnd() * 900; groves.push([C0.x + Math.cos(a) * r, C0.z + Math.sin(a) * r * .9]); }
      let tries = 0;
      while (items.length < N && tries++ < N * 60) {
        const [gx, gz] = groves[Math.floor(rnd() * groves.length)], a = rnd() * 6.28, r = Math.sqrt(rnd()) * 150, x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
        const h = height(x, z); if (h < 2.5 || h > 260) continue;
        const sl = Math.abs(height(x + 5, z) - height(x - 5, z)) + Math.abs(height(x, z + 5) - height(x, z - 5)); if (sl > 6) continue;
        if (Math.abs(x - WORLD.riverX(z)) < 40 || Math.hypot(x - WORLD.tunnelStart.x, z - WORLD.tunnelStart.z - 150) < 300) continue;
        if (WORLD.lakes.some(L => Math.hypot(x - L.x, z - L.z) < L.r * 1.15)) continue;
        if (items.some(it => (it.p.x - x) ** 2 + (it.p.z - z) ** 2 < 18 * 18)) continue;
        const k = 4.3 + rnd() * 2.1; e.set((rnd() - .5) * .08, rnd() * 6.28, (rnd() - .5) * .08); q.setFromEuler(e);
        const p = new THREE.Vector3(x, h - .4, z); items.push({m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(k, k * (.9 + rnd() * .25), k)), p, r: 2.5 * k});
      }
      const n = items.length, IM = (g, m) => new THREE.InstancedMesh(g, m, n);
      const D = MOB ? [150, 520, 2600] : [240, 800, 3200];
      const lv = [{meshes: [IM(w0, barkM), IM(l0, leafM)], max: D[0]}, {meshes: [IM(w1, barkM), IM(l1, leafM)], max: D[1]}, {meshes: [IM(ig, impM)], max: D[2]}];
      updaters.push(lodSet(lv, items)); stats.trees = n; stats.treeLod = () => lv.map(L => L.n); stats.sample = items.slice(0, 4).map(it => [Math.round(it.p.x), Math.round(it.p.y), Math.round(it.p.z)]);
      if (!LITE) cover(items);
    } catch (e) { fail('árvores', e); }
  }
  function mergeTwo(a, b) {
    const g = new THREE.BufferGeometry(), na = a.attributes.position.count;
    for (const k of ['position', 'normal', 'uv']) { const A = a.attributes[k].array, Bb = b.attributes[k].array, o = new Float32Array(A.length + Bb.length); o.set(A); o.set(Bb, A.length); g.setAttribute(k, new THREE.BufferAttribute(o, a.attributes[k].itemSize)); }
    const ia = a.index.array, ib = b.index.array, idx = new Uint16Array(ia.length + ib.length); idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + na; g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
  }

  // ---------- samambaias e capim aos pés das árvores, só perto da câmera ----------
  async function cover(treeItems) {
    try {
      const [fg, gg, fd, gd] = await Promise.all([glb('fern.glb'), glb('grass.glb'), T('fern_diff_512.jpg'), T('grass_diff_512.jpg')]);
      const fm = useEnv(windify(new THREE.MeshStandardMaterial({map: fd, side: THREE.DoubleSide, roughness: .9}), .008), .3);
      const gm = useEnv(windify(new THREE.MeshStandardMaterial({map: gd, side: THREE.DoubleSide, roughness: .9}), .01), .3);
      const kinds = [...geos(fg).map(g => [g, fm, 1.4]), ...geos(gg).map(g => [g, gm, 1.2])];
      let s = 99; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, q = new THREE.Quaternion(), e = new THREE.Euler();
      const per = kinds.map(() => []);
      for (const t of treeItems) for (let j = 0; j < (MOB ? 5 : 9); j++) {
        const a = rnd() * 6.28, r = 3 + rnd() * 14, x = t.p.x + Math.cos(a) * r, z = t.p.z + Math.sin(a) * r, h = height(x, z); if (h < 1.5) continue;
        const v = Math.floor(rnd() * kinds.length), k = kinds[v][2] * (.8 + rnd() * .8); e.set(0, rnd() * 6.28, 0); q.setFromEuler(e);
        const p = new THREE.Vector3(x, h - .05, z); per[v].push({m: new THREE.Matrix4().compose(p, q, new THREE.Vector3(k, k, k)), p, r: 1});
      }
      per.forEach((items, v) => { if (items.length) { updaters.push(lodSet([{meshes: [new THREE.InstancedMesh(kinds[v][0], kinds[v][1], items.length)], max: MOB ? 110 : 170}], items)); stats.cover += items.length; } });
    } catch (e) { fail('cobertura', e); }
  }

  let acc = 1;
  return {
    stats, setTheme, rocks, trees, scene,
    update(cam, dt) { acc += dt; if (acc < .35) return; acc = 0; stats.cam = cam.position.toArray().map(Math.round); for (const u of updaters) u(cam); },
  };
}
