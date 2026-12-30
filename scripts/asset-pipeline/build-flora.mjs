// SET77 · Araras World — flora real do Poly Haven para o jogo.
// As folhas e raminhos são os ORIGINAIS de cada modelo (mesma textura, mesmo recorte alfa, mesma posição na copa):
// cada folha vira um quadrado de 2 triângulos (ajuste afim da folha no seu retângulo de UV) e ficam as da casca da copa,
// que são as que aparecem. Tronco e galhos grossos são simplificados com meshoptimizer. Sem cartões inventados.
//   node --max-old-space-size=12000 scripts/asset-pipeline/build-flora.mjs
// Saída em assets/jogo/ph: <nome>_l0.glb / _l1.glb (normalizados: base em y=0, altura 1), texturas e flora.json.
import {NodeIO, Document} from '@gltf-transform/core';
import {ALL_EXTENSIONS, EXTMeshoptCompression} from '@gltf-transform/extensions';
import {weld, simplify, dedup, prune, reorder, quantize, normals} from '@gltf-transform/functions';
import {MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder} from 'meshoptimizer';
import sharp from 'sharp';
import {writeFileSync, readFileSync, existsSync} from 'node:fs';

const PH = 'assets-source/polyhaven', OUT = 'assets/jogo/ph';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder});
const FLORA = existsSync(`${OUT}/flora.json`) ? JSON.parse(readFileSync(`${OUT}/flora.json`, 'utf8')) : {};
const ONLY = process.argv.slice(2);
let seed = 777; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

async function save(doc, name) {
  for (const t of doc.getRoot().listTextures()) t.dispose();
  await doc.transform(dedup(), prune({keepAttributes: true}), reorder({encoder: MeshoptEncoder}), quantize({pattern: /^(POSITION|NORMAL)$/, quantizePosition: 14, quantizeNormal: 10}));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.QUANTIZE});
  await io.write(`${OUT}/${name}.glb`, doc);
}
const tex = async (src, name, sizes = [1024, 512], q = 82) => { for (const s of sizes) await sharp(src).resize(s, s).jpeg({quality: q, mozjpeg: true}).toFile(`${OUT}/${name}_${s}.jpg`); };
// cor + alfa do Poly Haven num só WebP com transparência
async function rgba(diff, alpha, name, sizes = [1024, 512]) {
  for (const s of sizes) {
    const a = await sharp(alpha).resize(s, s).greyscale().raw().toBuffer(), c = await sharp(diff).resize(s, s).removeAlpha().raw().toBuffer(), o = Buffer.alloc(s * s * 4);
    for (let i = 0; i < s * s; i++) { o[i * 4] = c[i * 3]; o[i * 4 + 1] = c[i * 3 + 1]; o[i * 4 + 2] = c[i * 3 + 2]; o[i * 4 + 3] = a[i]; }
    await sharp(o, {raw: {width: s, height: s, channels: 4}}).webp({quality: 86, alphaQuality: 92}).toFile(`${OUT}/${name}_${s}.webp`);
  }
}

// primitivas de um nó (coordenadas locais do nó, sem a translação que separa as variantes no arquivo)
function arrays(p) {
  return {P: p.getAttribute('POSITION').getArray(), N: p.getAttribute('NORMAL')?.getArray(), UV: p.getAttribute('TEXCOORD_0').getArray(), I: p.getIndices().getArray()};
}

// ---------- folhas originais → quadrados (ajuste afim de cada folha no seu retângulo de UV) ----------
function leaves(p, maxTris = 30) {
  const {P, UV, I} = arrays(p), nv = P.length / 3, par = new Int32Array(nv).map((_, i) => i);
  const f = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let i = 0; i < I.length; i += 3) { const r = f(I[i]); par[f(I[i + 1])] = r; par[f(I[i + 2])] = r; }
  const comp = new Map();
  for (let i = 0; i < I.length; i += 3) { const r = f(I[i]); let c = comp.get(r); if (!c) comp.set(r, c = {v: new Set(), t: 0}); c.v.add(I[i]); c.v.add(I[i + 1]); c.v.add(I[i + 2]); c.t++; }
  const out = [];
  for (const c of comp.values()) {
    if (c.t > maxTris) continue;
    const vs = [...c.v]; let mu = 0, mv = 0; const mp = [0, 0, 0];
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const i of vs) { const u = UV[i * 2], v = UV[i * 2 + 1]; mu += u; mv += v; for (let k = 0; k < 3; k++) mp[k] += P[i * 3 + k]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    mu /= vs.length; mv /= vs.length; for (let k = 0; k < 3; k++) mp[k] /= vs.length;
    let Suu = 0, Svv = 0, Suv = 0; const Spu = [0, 0, 0], Spv = [0, 0, 0];
    for (const i of vs) { const du = UV[i * 2] - mu, dv = UV[i * 2 + 1] - mv; Suu += du * du; Svv += dv * dv; Suv += du * dv; for (let k = 0; k < 3; k++) { const dp = P[i * 3 + k] - mp[k]; Spu[k] += dp * du; Spv[k] += dp * dv; } }
    const det = Suu * Svv - Suv * Suv; if (!(det > 1e-14)) continue;
    const a = [0, 1, 2].map(k => (Spu[k] * Svv - Spv[k] * Suv) / det), b = [0, 1, 2].map(k => (Spv[k] * Suu - Spu[k] * Suv) / det);
    const at = (u, v) => [0, 1, 2].map(k => mp[k] + (u - mu) * a[k] + (v - mv) * b[k]);
    const q = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], ctr = at((u0 + u1) / 2, (v0 + v1) / 2);
    const area = Math.hypot(...cross(a, b)) * (u1 - u0) * (v1 - v0); if (!(area > 0)) continue;
    out.push({q, c: ctr, uv: [u0, v0, u1, v1], area, n: norm(cross(a, b))});
  }
  return out;
}
// escolhe as folhas da casca da copa (e do topo) e aumenta cada uma para manter a copa cheia
function pick(L, N, {cov = .85, smax = 3, shell = 4}) {
  let ymin = 1e9, ymax = -1e9; for (const l of L) { ymin = Math.min(ymin, l.c[1]); ymax = Math.max(ymax, l.c[1]); }
  const B = 14, rmax = new Float64Array(B), rs = Array.from({length: B}, () => []);
  const band = y => Math.min(B - 1, Math.floor((y - ymin) / (ymax - ymin + 1e-9) * B));
  for (const l of L) rs[band(l.c[1])].push(Math.hypot(l.c[0], l.c[2]));
  rs.forEach((a, i) => { a.sort((x, y) => x - y); rmax[i] = a.length ? a[Math.floor(a.length * .96)] || a[a.length - 1] : 1; });
  const keyed = L.map(l => { const outer = Math.min(1, Math.hypot(l.c[0], l.c[2]) / (rmax[band(l.c[1])] || 1)), top = (l.c[1] - ymin) / (ymax - ymin + 1e-9);
    const w = .06 + outer ** shell + top ** 6 * .8; return [Math.log(rnd()) / w, l]; });
  keyed.sort((x, y) => y[0] - x[0]);
  const S = keyed.slice(0, N).map(k => k[1]);
  const tot = L.reduce((a, l) => a + l.area, 0), sel = S.reduce((a, l) => a + l.area, 0);
  const s = Math.max(1, Math.min(smax, Math.sqrt(tot / sel) * cov));
  return {S, s};
}
function foliageGeo(S, s, cc) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const l of S) {
    const out = norm([l.c[0] - cc[0], (l.c[1] - cc[1]) * .7, l.c[2] - cc[2]]);
    const fn = (l.n[0] * out[0] + l.n[1] * out[1] + l.n[2] * out[2]) < 0 ? l.n.map(x => -x) : l.n;
    const base = pos.length / 3, [u0, v0, u1, v1] = l.uv;
    l.q.forEach((p, k) => {
      const v = [0, 1, 2].map(j => l.c[j] + (p[j] - l.c[j]) * s); pos.push(...v);
      const sn = norm([v[0] - cc[0], (v[1] - cc[1]) * .8, v[2] - cc[2]]);
      nor.push(...norm([sn[0] + fn[0] * .35, sn[1] + fn[1] * .35 + .3, sn[2] + fn[2] * .35]));
      uv.push(k === 0 || k === 3 ? u0 : u1, k < 2 ? v0 : v1);
    });
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return {pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx: new Uint32Array(idx)};
}
// pinheiro: as agulhas são modeladas uma a uma (805 mil tirinhas), então a copa é refeita com os raminhos
// fotografados da própria textura do pinheiro, colocados onde as agulhas originais estão, apontando para fora do tronco
const SPRIGS = [[.309, .408, .639, .773, 3], [.645, .457, .949, .828, 3], [.189, .053, .406, .309, 1.5], [.654, .053, .934, .367, 2], [.498, .264, .625, .398, 1]];
function cardGeo(S, [l0, l1], cc) {
  const pos = [], nor = [], uv = [], idx = [], wsum = SPRIGS.reduce((a, r) => a + r[4], 0);
  for (const l of S) {
    let k = rnd() * wsum, r = SPRIGS[0]; for (const R of SPRIGS) { if ((k -= R[4]) <= 0) { r = R; break; } }
    const [u0, v0, u1, v1] = r, len = l0 + rnd() * (l1 - l0), wid = len * (u1 - u0) / (v1 - v0);
    let d = norm([l.c[0], 0, l.c[2]]); if (!isFinite(d[0]) || Math.hypot(l.c[0], l.c[2]) < 1e-3) { const a = rnd() * 6.28; d = [Math.cos(a), 0, Math.sin(a)]; }
    const ya = (rnd() - .5) * 1.4, ca = Math.cos(ya), sa = Math.sin(ya);
    const along = norm([d[0] * ca - d[2] * sa, -.12 + rnd() * .2, d[0] * sa + d[2] * ca]);
    let across = norm(cross([0, 1, 0], along)); const roll = (rnd() - .5) * 1.1, up = cross(along, across);
    across = norm([0, 1, 2].map(j => across[j] * Math.cos(roll) + up[j] * Math.sin(roll)));
    const base = [0, 1, 2].map(j => l.c[j] - along[j] * len * .35), base0 = pos.length / 3;
    for (const [s, t] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) {
      const v = [0, 1, 2].map(j => base[j] + across[j] * wid * s + along[j] * len * t); pos.push(...v);
      const sn = norm([v[0] - cc[0], .55, v[2] - cc[2]]); nor.push(...sn);
      uv.push(u0 + (s + .5) * (u1 - u0), v1 - t * (v1 - v0));
    }
    idx.push(base0, base0 + 1, base0 + 2, base0, base0 + 2, base0 + 3);
  }
  return {pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx: new Uint32Array(idx)};
}
// tronco/galhos: só as primitivas pedidas, soldadas e simplificadas até ~alvo triângulos
async function wood(file, node, mats, target) {
  const doc = await io.read(file);
  for (const n of doc.getRoot().listNodes()) if (n.getName() !== node && n.getMesh()) { const m = n.getMesh(); n.dispose(); m.dispose(); }
  let tris = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { if (!mats.includes(p.getMaterial().getName())) p.dispose(); else tris += p.getIndices().getCount() / 3; }
  await doc.transform(weld(), simplify({simplifier: MeshoptSimplifier, ratio: Math.min(1, target / tris), error: 1}));
  const pos = [], nor = [], uv = [], idx = [];
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const {P, N, UV, I} = arrays(p), base = pos.length / 3; pos.push(...P); nor.push(...N); uv.push(...UV); for (const i of I) idx.push(i + base);
  }
  return {pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx: new Uint32Array(idx)};
}
function writeTree(name, parts, scale, ty) {
  const doc = new Document(), buf = doc.createBuffer(), mesh = doc.createMesh(name);
  const A = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
  for (const [mat, g] of parts) {
    if (!g || !g.idx.length) continue;
    const p = g.pos.slice(); for (let i = 0; i < p.length; i += 3) { p[i] *= scale; p[i + 1] = (p[i + 1] - ty) * scale; p[i + 2] *= scale; }
    const m = doc.createMaterial(mat); if (mat === 'leaves') m.setDoubleSided(true).setAlphaMode('MASK').setAlphaCutoff(.5);
    mesh.addPrimitive(doc.createPrimitive().setMaterial(m).setAttribute('POSITION', A(p, 'VEC3')).setAttribute('NORMAL', A(g.nor, 'VEC3')).setAttribute('TEXCOORD_0', A(g.uv, 'VEC2')).setIndices(A(g.idx, 'SCALAR')));
  }
  doc.createScene().addChild(doc.createNode(name).setMesh(mesh));
  return save(doc, name);
}
const tris = g => g ? g.idx.length / 3 : 0;

// ---------- árvores e arbustos com folhagem ----------
const TREES = [
  {name: 'itree1', file: `${PH}/island_tree_01/island_tree_01_2k.gltf`, node: 'island_tree_01_LOD0', leaf: 'island_tree_01_leaves', wood: ['island_tree_01'],
    lod: [[8000, 2600, {cov: 1.05, smax: 3, shell: 5}], [1300, 500, {cov: 1, smax: 6.5, shell: 5}]],
    tex: () => Promise.all([tex(`${PH}/island_tree_01/textures/island_tree_01_diff_2k.jpg`, 'itree1_bark'), rgba(`${PH}/island_tree_01/textures/island_tree_01_leaves_diff_2k.jpg`, `${PH}/island_tree_01/textures/island_tree_01_leaves_alpha_2k.jpg`, 'itree1_leaves')])},
  {name: 'itree2', file: `${PH}/island_tree_02/island_tree_02_1k.gltf`, node: 'island_tree_02_LOD0', leaf: 'island_tree_02_leaves', wood: ['island_tree_02'],
    lod: [[7000, 2200, {cov: 1.05, smax: 3, shell: 5}], [1200, 450, {cov: 1, smax: 6, shell: 5}]],
    tex: () => Promise.all([tex(`${PH}/island_tree_02/textures/island_tree_02_diff_1k.jpg`, 'itree2_bark'), rgba(`${PH}/island_tree_02/textures/island_tree_02_leaves_diff_1k.jpg`, `${PH}/island_tree_02/textures/island_tree_02_leaves_alpha_1k.jpg`, 'itree2_leaves')])},
  {name: 'fir_a', file: `${PH}/fir_tree_01/fir_tree_01_2k.gltf`, node: 'fir_tree_01_a_LOD0', leaf: 'fir_tree_01_twig', wood: ['fir_tree_01_trunk_a', 'fir_tree_01_bark'],
    cards: [[1.5, 2.4], [2.6, 3.6]], lod: [[3400, 2400, {shell: 2}], [950, 500, {shell: 2}]],
    tex: () => Promise.all([tex(`${PH}/fir_tree_01/textures/fir_tree_01_trunk_a_diff_2k.jpg`, 'fir_bark'), rgba(`${PH}/fir_tree_01/textures/fir_tree_01_twig_diff_2k.jpg`, `${PH}/fir_tree_01/textures/fir_tree_01_twig_alpha_2k.jpg`, 'fir_leaves')])},
  {name: 'fir_b', file: `${PH}/fir_tree_01/fir_tree_01_2k.gltf`, node: 'fir_tree_01_b_LOD0', leaf: 'fir_tree_01_twig', wood: ['fir_tree_01_trunk_b', 'fir_tree_01_bark'],
    cards: [[1.3, 2.1], [2.3, 3.2]], lod: [[2800, 2000, {shell: 2}], [800, 450, {shell: 2}]], tex: null},
  {name: 'shrub_l', file: `${PH}/searsia_burchellii/searsia_burchellii_2k.gltf`, node: 'searsia_burchellii_large_LOD0', leaf: 'searsia_burchellii_leaves', wood: ['searsia_burchellii'],
    lod: [[4500, 1800, {cov: .8, smax: 2.8}], [900, 350, {cov: .8, smax: 5.5}]],
    tex: () => rgba(`${PH}/searsia_burchellii/textures/searsia_burchellii_diff_2k.jpg`, `${PH}/searsia_burchellii/textures/searsia_burchellii_alpha_2k.jpg`, 'shrub_leaves')},
  {name: 'shrub_m', file: `${PH}/searsia_burchellii/searsia_burchellii_2k.gltf`, node: 'searsia_burchellii_medium_LOD0', leaf: 'searsia_burchellii_leaves', wood: ['searsia_burchellii'],
    lod: [[3000, 1200, {cov: .8, smax: 2.8}], [650, 260, {cov: .8, smax: 5.5}]], tex: null},
];
const cache = {};
for (const T of TREES) {
  if (ONLY.length && !ONLY.includes(T.name)) continue;
  const t0 = Date.now();
  const doc = cache[T.file] || (cache[T.file] = await io.read(T.file));
  const node = doc.getRoot().listNodes().find(n => n.getName() === T.node), prim = node.getMesh().listPrimitives().find(p => p.getMaterial().getName() === T.leaf);
  const L = leaves(prim);
  // normalização: base do tronco em y=0, altura total 1
  const W0 = await wood(T.file, T.node, T.wood, T.lod[0][1]);
  let ymin = 1e9, ymax = -1e9; for (let i = 1; i < W0.pos.length; i += 3) { ymin = Math.min(ymin, W0.pos[i]); ymax = Math.max(ymax, W0.pos[i]); }
  for (const l of L) for (const q of l.q) ymax = Math.max(ymax, q[1]);
  const scale = 1 / (ymax - ymin);
  const cc = [0, 0, 0]; { let w = 0; for (const l of L) { cc[0] += l.c[0] * l.area; cc[1] += l.c[1] * l.area; cc[2] += l.c[2] * l.area; w += l.area; } cc.forEach((_, k) => cc[k] /= w); }
  const info = {height: +(ymax - ymin).toFixed(3), leaves: L.length, lod: []};
  for (const [li, [N, wt, opt]] of T.lod.entries()) {
    seed = 777 + li;
    const {S, s} = pick(L, N, opt), F = T.cards ? cardGeo(S, T.cards[li], cc) : foliageGeo(S, s, cc), W = li === 0 ? W0 : await wood(T.file, T.node, T.wood.slice(0, 1), wt);
    await writeTree(`${T.name}_l${li}`, [['bark', W], ['leaves', F]], scale, ymin);
    info.lod.push({leafTris: tris(F), woodTris: tris(W), leafScale: +s.toFixed(2)});
  }
  let r = 0; for (const l of L) r = Math.max(r, Math.hypot(l.c[0], l.c[2])); info.radius = +(r * scale).toFixed(3);
  FLORA[T.name] = {...FLORA[T.name], ...info};
  if (T.tex) await T.tex();
  console.log(T.name, JSON.stringify(info), ((Date.now() - t0) / 1000).toFixed(1) + 's');
}

// ---------- objetos sólidos: pau-de-aljava, pedregulho, tronco caído, pedrinhas de areia ----------
const SOLIDS = [
  {name: 'quiver', id: 'quiver_tree_02', lod: [2600, 600]}, {name: 'boulder', id: 'boulder_01', lod: [1600, 320], shapeOnly: true},
  {name: 'deadtrunk', id: 'dead_tree_trunk_02', lod: [1600, 320]}, {name: 'sandrocks', id: 'sand_rocks_small_01', lod: [4200, 900]},
];
for (const S of SOLIDS) {
  if (ONLY.length && !ONLY.includes(S.name)) continue;
  const file = `${PH}/${S.id}/${S.id}_2k.gltf`, info = {lod: []};
  for (const [li, target] of S.lod.entries()) {
    const doc = await io.read(file); let t = 0;
    for (const n of doc.getRoot().listNodes()) n.setTranslation([0, 0, 0]);
    for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += p.getIndices().getCount() / 3;
    // pedregulho escaneado: milhares de ilhas de UV travam a simplificação; fica só a forma (textura triplanar no jogo)
    if (S.shapeOnly) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const k of p.listSemantics()) if (k !== 'POSITION') p.setAttribute(k, null);
    await doc.transform(weld(), simplify({simplifier: MeshoptSimplifier, ratio: Math.min(1, target / t), error: S.shapeOnly ? [.02, .08][li] : 1}));
    for (const m of doc.getRoot().listMaterials()) m.setName(S.shapeOnly ? 'triplanar' : 'solid');
    // malhas com muitas costuras de UV travam a simplificação normal: completa com a versão "sloppy" do meshoptimizer
    let now = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) now += p.getIndices().getCount() / 3;
    if (now > target * 1.5) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
      const I = p.getIndices(), n = I.getCount() / 3, want = Math.round(target * n / now);
      const P = p.getAttribute('POSITION').getArray(), out = MeshoptSimplifier.simplifySloppy(new Uint32Array(I.getArray()), P, 3, null, want * 3, 1)[0];
      I.setArray(new Uint32Array(out));
    }
    if (S.shapeOnly) await doc.transform(normals({overwrite: true}), weld());
    let tt = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tt += p.getIndices().getCount() / 3;
    await save(doc, `${S.name}_l${li}`); info.lod.push(tt);
  }
  await tex(`${PH}/${S.id}/textures/${S.id}_diff_2k.jpg`, `${S.name}_diff`);
  await tex(`${PH}/${S.id}/textures/${S.id}_nor_gl_2k.jpg`, `${S.name}_nor`, [512], 90);
  FLORA[S.name] = {...FLORA[S.name], ...info};
  console.log(S.name, JSON.stringify(info));
}
// ---------- capim e samambaia: cor + recorte alfa (os GLB vêm do build.mjs) ----------
if (!ONLY.length || ONLY.includes('cover')) for (const [id, name] of [['grass_medium_01', 'grass'], ['fern_02', 'fern']])
  await rgba(`${PH}/${id}/textures/${id}_diff_1k.jpg`, `${PH}/${id}/textures/${id}_alpha_1k.jpg`, `${name}_rgba`, [512]);
writeFileSync(`${OUT}/flora.json`, JSON.stringify(FLORA, null, 1));
