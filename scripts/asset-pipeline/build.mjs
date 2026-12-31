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

// (árvores, arbustos e objetos da flora: build-flora.mjs)

// ---------- samambaia e capim (cobertura de chão perto da câmera; cor + alfa em build-flora.mjs) ----------
for (const [id, ratio, name] of [['fern_02', .55, 'fern'], ['grass_medium_01', .5, 'grass']]) {
  const doc = await io.read(`${PH}/${id}/${id}_1k.gltf`);
  for (const n of doc.getRoot().listNodes()) n.setTranslation([0, 0, 0]);
  await doc.transform(weld(), simplify({simplifier: MeshoptSimplifier, ratio, error: .01}));
  if (name === 'grass') for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const t = m.listPrimitives().reduce((a, p) => a + p.getIndices().getCount() / 3, 0); if (t < 150 || t > 900) { n.dispose(); m.dispose(); } }   // só tufos médios
  await save(doc, name);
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
