// SET77 · Araras World — converte os pacotes originais do Poly Haven (assets-source/polyhaven, fora da pasta pública)
// em arquivos leves de runtime (assets/jogo/ph). Rodar a partir da raiz do repositório:
//   node scripts/asset-pipeline/build.mjs
// Saída: GLB com meshopt + LOD, texturas JPG 1k/512, HDRI 512x256 (RGBE) e o relatório de triângulos.
import {NodeIO, Document} from '@gltf-transform/core';
import {ALL_EXTENSIONS, EXTMeshoptCompression} from '@gltf-transform/extensions';
import {weld, simplify, dedup, prune, reorder, quantize} from '@gltf-transform/functions';
import {MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder} from 'meshoptimizer';
import sharp from 'sharp';
import * as THREE from 'three';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';

const PH = 'assets-source/polyhaven', OUT = 'assets/jogo/ph';
mkdirSync(OUT, {recursive: true});
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder});
const REPORT = {};
const tris = doc => { const r = {}; for (const m of doc.getRoot().listMeshes()) r[m.getName()] = m.listPrimitives().reduce((a, p) => a + (p.getIndices() ? p.getIndices().getCount() / 3 : 0), 0); return r; };
async function save(doc, name) {
  for (const t of doc.getRoot().listTextures()) t.dispose();      // texturas ficam fora do GLB (o jogo escolhe 1k ou 512)
  // UV fica em float: a quantização de UV depende de KHR_texture_transform na textura, que não vai no GLB
  await doc.transform(dedup(), prune({keepAttributes: true}), reorder({encoder: MeshoptEncoder}), quantize({pattern: /^(POSITION|NORMAL)$/, quantizePosition: 14, quantizeNormal: 10}));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.QUANTIZE});
  await io.write(`${OUT}/${name}.glb`, doc); REPORT[name] = tris(doc);
}
async function tex(src, name, sizes = [1024, 512], q = 82) {
  for (const s of sizes) await sharp(src).resize(s, s).jpeg({quality: q, mozjpeg: true}).toFile(`${OUT}/${name}_${s}.jpg`);
}

// ---------- pedras: 6 rochas com musgo, LOD0 ~900 triângulos, LOD1 ~150 ----------
for (const [lod, ratio, error] of [['l0', .085, .02], ['l1', .016, .2]]) {
  const doc = await io.read(`${PH}/rock_moss_set_01/rock_moss_set_01_2k.gltf`);
  for (const n of doc.getRoot().listNodes()) n.setTranslation([0, 0, 0]);
  await doc.transform(weld(), simplify({simplifier: MeshoptSimplifier, ratio, error}));
  await save(doc, `rocks_${lod}`);
}
await tex(`${PH}/rock_moss_set_01/textures/rock_moss_set_01_diff_2k.jpg`, 'rocks_diff');
await tex(`${PH}/rock_moss_set_01/textures/rock_moss_set_01_nor_gl_2k.jpg`, 'rocks_nor', [1024, 512], 90);

// ---------- árvore-da-ilha: tronco simplificado + folhagem em cartões (k-means das 44 mil folhas) ----------
{
  const src = await io.read(`${PH}/island_tree_01/island_tree_01_2k.gltf`);
  const prims = Object.fromEntries(src.getRoot().listMeshes()[0].listPrimitives().map(p => [p.getMaterial().getName(), p]));
  // folhas: um ponto por folha (componente conexo), com área e normal média
  const lp = prims.island_tree_01_leaves, P = lp.getAttribute('POSITION').getArray(), I = lp.getIndices().getArray();
  const nv = P.length / 3, par = new Int32Array(nv).map((_, i) => i), f = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let i = 0; i < I.length; i += 3) { const r = f(I[i]); par[f(I[i + 1])] = r; par[f(I[i + 2])] = r; }
  const id = new Map(), acc = [];
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, r = f(I[i]);
    let k = id.get(r); if (k === undefined) { k = acc.length; id.set(r, k); acc.push([0, 0, 0, 0, 0, 0, 0]); }
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, ar = Math.hypot(nx, ny, nz) / 2, o = acc[k];
    o[0] += (P[a] + P[b] + P[c]) / 3 * ar; o[1] += (P[a + 1] + P[b + 1] + P[c + 1]) / 3 * ar; o[2] += (P[a + 2] + P[b + 2] + P[c + 2]) / 3 * ar;
    o[3] += nx / 2; o[4] += ny / 2; o[5] += nz / 2; o[6] += ar;
  }
  const L = acc.filter(o => o[6] > 0).map(o => ({p: [o[0] / o[6], o[1] / o[6], o[2] / o[6]], n: [o[3], o[4], o[5]], a: o[6]}));
  const cc = [0, 0, 0]; for (const l of L) for (let k = 0; k < 3; k++) cc[k] += l.p[k] / L.length;
  let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function cards(K) {
    const C = []; for (let i = 0; i < K; i++) C.push([...L[Math.floor(rnd() * L.length)].p]);
    const as = new Int32Array(L.length);
    for (let it = 0; it < 8; it++) {
      for (let i = 0; i < L.length; i++) { let bd = 1e9, bk = 0; const p = L[i].p; for (let k = 0; k < K; k++) { const c = C[k], d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; bk = k; } } as[i] = bk; }
      const S = C.map(() => [0, 0, 0, 0]); for (let i = 0; i < L.length; i++) { const s = S[as[i]], p = L[i].p; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
      S.forEach((s, k) => { if (s[3]) C[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
    }
    const G = C.map(c => ({c, n: [0, 0, 0], a: 0, r2: 0, m: 0}));
    for (let i = 0; i < L.length; i++) { const g = G[as[i]], l = L[i]; for (let k = 0; k < 3; k++) g.n[k] += l.n[k]; g.a += l.a; g.r2 += (l.p[0] - g.c[0]) ** 2 + (l.p[1] - g.c[1]) ** 2 + (l.p[2] - g.c[2]) ** 2; g.m++; }
    return G.filter(g => g.m > 0);
  }
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (const [lod, K, trunkRatio] of [['l0', 1150, .06], ['l1', 230, .013]]) {
    // tronco e galhos grossos (os 8 mil gravetos ficam escondidos sob a folhagem e saem)
    const tdoc = await io.read(`${PH}/island_tree_01/island_tree_01_2k.gltf`);
    for (const p of tdoc.getRoot().listMeshes()[0].listPrimitives()) if (p.getMaterial().getName() !== 'island_tree_01') p.dispose();
    await tdoc.transform(weld(), simplify({simplifier: MeshoptSimplifier, ratio: trunkRatio, error: 1}));
    const tp = tdoc.getRoot().listMeshes()[0].listPrimitives()[0];
    const doc = new Document(), buf = doc.createBuffer();
    const bark = doc.createMaterial('bark').setRoughnessFactor(.95), leaves = doc.createMaterial('leaves').setDoubleSided(true).setAlphaMode('MASK').setAlphaCutoff(.42);
    const acc3 = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
    const wood = doc.createPrimitive().setMaterial(bark)
      .setAttribute('POSITION', acc3(tp.getAttribute('POSITION').getArray().slice(), 'VEC3'))
      .setAttribute('NORMAL', acc3(tp.getAttribute('NORMAL').getArray().slice(), 'VEC3'))
      .setAttribute('TEXCOORD_0', acc3(tp.getAttribute('TEXCOORD_0').getArray().slice(), 'VEC2'))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(tp.getIndices().getArray())).setBuffer(buf));
    const G = cards(K), pos = [], nor = [], uv = [], idx = [];
    for (const g of G) {
      const out = norm([g.c[0] - cc[0], (g.c[1] - cc[1]) * .6, g.c[2] - cc[2]]), ln = norm(g.n);
      const n = norm([out[0] * 1.2 + ln[0] * .5, out[1] * 1.2 + ln[1] * .5 + .25, out[2] * 1.2 + ln[2] * .5]);
      const ang = rnd() * Math.PI * 2, rv = [Math.cos(ang), .3, Math.sin(ang)];
      const t = norm(cross(n, rv)), b = cross(n, t);
      const r = Math.sqrt(g.r2 / g.m), s = Math.max(r * 3.4, Math.sqrt(g.a) * 1.8) * (lod === 'l1' ? 1.1 : 1);
      const base = pos.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const q = [0, 1, 2].map(k => g.c[k] + (t[k] * u + b[k] * v) * s * .5);
        pos.push(...q); const sn = norm([q[0] - cc[0], (q[1] - cc[1]) + .6, q[2] - cc[2]]); nor.push(...norm([sn[0] + n[0] * .4, sn[1] + n[1] * .4, sn[2] + n[2] * .4]));
        uv.push((u + 1) / 2, (1 - v) / 2);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const lv = doc.createPrimitive().setMaterial(leaves)
      .setAttribute('POSITION', acc3(new Float32Array(pos), 'VEC3')).setAttribute('NORMAL', acc3(new Float32Array(nor), 'VEC3'))
      .setAttribute('TEXCOORD_0', acc3(new Float32Array(uv), 'VEC2')).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(idx)).setBuffer(buf));
    const mesh = doc.createMesh('island_tree_' + lod).addPrimitive(wood).addPrimitive(lv);
    doc.createScene().addChild(doc.createNode('island_tree_' + lod).setMesh(mesh));
    await save(doc, `tree_${lod}`);
  }
  await tex(`${PH}/island_tree_01/textures/island_tree_01_diff_2k.jpg`, 'tree_bark_diff', [1024, 512]);
  await tex(`${PH}/island_tree_01/textures/island_tree_01_nor_gl_2k.jpg`, 'tree_bark_nor', [512], 90);
  // cartão de folhas a partir das próprias folhas do pacote (fundo preto → alfa)
  {
    const leafSrc = `${PH}/island_tree_01/textures/island_tree_01_leaves_diff_2k.jpg`;
    const {data, info} = await sharp(leafSrc).resize(512, 512).raw().toBuffer({resolveWithObject: true});
    // recorta as 8 folhas do atlas (2 linhas) e espalha 46 delas num cartão 512x512 com alfa
    const W = 512, card = new Uint8ClampedArray(W * W * 4), cells = [];
    for (let i = 0; i < 5; i++) cells.push([i * 82 + 2, 0, 80, 256]); for (let i = 0; i < 3; i++) cells.push([i * 82 + 2, 256, 80, 256]);
    let s2 = 9; const r2 = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 78; k++) {
      const [cx0, cy0, cw, ch] = cells[Math.floor(r2() * cells.length)], ang = r2() * Math.PI * 2, sc = .46 + r2() * .26;
      const rr = Math.sqrt(r2()) * 185, aa = r2() * Math.PI * 2, ox = 256 + Math.cos(aa) * rr, oy = 256 + Math.sin(aa) * rr * .9;
      const ca = Math.cos(ang), sa = Math.sin(ang), dark = .78 + r2() * .3;
      for (let y = -ch * sc / 2; y < ch * sc / 2; y++) for (let x = -cw * sc / 2; x < cw * sc / 2; x++) {
        const tx = Math.round(ox + x * ca - y * sa), ty = Math.round(oy + x * sa + y * ca); if (tx < 0 || ty < 0 || tx >= W || ty >= W) continue;
        const sx = Math.round(cx0 + cw / 2 + x / sc), sy = Math.round(cy0 + ch / 2 + y / sc); if (sx < 0 || sy < 0 || sx >= 512 || sy >= 512) continue;
        const si = (sy * 512 + sx) * 3, lum = Math.max(data[si], data[si + 1], data[si + 2]); if (lum < 28) continue;
        const di = (ty * W + tx) * 4; card[di] = data[si] * dark; card[di + 1] = data[si + 1] * dark; card[di + 2] = data[si + 2] * dark; card[di + 3] = 255;
      }
    }
    await sharp(Buffer.from(card.buffer), {raw: {width: W, height: W, channels: 4}}).webp({quality: 84, alphaQuality: 90}).toFile(`${OUT}/tree_leaves.webp`);
  }
}

// ---------- samambaia e capim (cobertura de chão perto da câmera) ----------
for (const [id, ratio, name] of [['fern_02', .55, 'fern'], ['grass_medium_01', .5, 'grass']]) {
  const doc = await io.read(`${PH}/${id}/${id}_1k.gltf`);
  for (const n of doc.getRoot().listNodes()) n.setTranslation([0, 0, 0]);
  await doc.transform(weld(), simplify({simplifier: MeshoptSimplifier, ratio, error: .01}));
  if (name === 'grass') for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const t = m.listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0); if (t < 150 || t > 900) { n.dispose(); m.dispose(); } }   // só tufos médios
  await save(doc, name);
  await tex(`${PH}/${id}/textures/${id}_diff_1k.jpg`, `${name}_diff`, [512]);
}

// ---------- texturas de terreno: rocha de encosta e cume ----------
await tex(`${PH}/cliff_side/cliff_side_Diffuse_2k.jpg`, 'cliff_diff');
await tex(`${PH}/rocky_terrain/rocky_terrain_Diffuse_2k.jpg`, 'rocky_diff');

// ---------- céus HDR: 512x256 RGBE só para iluminação de ambiente (o céu visível continua o do jogo) ----------
for (const [id, name] of [['syferfontein_0d_clear_puresky', 'sky_day'], ['qwantani_sunset_puresky', 'sky_sunset'], ['qwantani_puresky', 'sky_soft']]) {
  const ld = new RGBELoader(); ld.setDataType(THREE.FloatType);
  const b = readFileSync(`${PH}/${id}/${id}_2k.hdr`), hd = ld.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  const W = 512, H = 256, fx = hd.width / W, fy = hd.height / H, out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, bl = 0, n = 0;
    for (let yy = 0; yy < fy; yy++) for (let xx = 0; xx < fx; xx++) { const i = ((y * fy + yy) * hd.width + x * fx + xx) * 4; r += hd.data[i]; g += hd.data[i + 1]; bl += hd.data[i + 2]; n++; }
    r /= n; g /= n; bl /= n; const v = Math.max(r, g, bl), o = (y * W + x) * 4;
    if (v < 1e-32) continue; const e = Math.ceil(Math.log2(v) + 1e-9), sc = 256 / 2 ** e;
    out[o] = Math.min(255, r * sc); out[o + 1] = Math.min(255, g * sc); out[o + 2] = Math.min(255, bl * sc); out[o + 3] = e + 128;
  }
  writeFileSync(`${OUT}/${name}.hdr`, Buffer.concat([Buffer.from(`#?RADIANCE\n# Poly Haven ${id} (CC0), reduzido para 512x256\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`), out]));
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(REPORT, null, 1));
console.log(JSON.stringify(REPORT));
