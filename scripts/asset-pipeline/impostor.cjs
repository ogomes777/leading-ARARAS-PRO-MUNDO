// Gera assets/jogo/ph/tree_imp.webp (duas vistas da árvore LOD0) a partir de preview.html?imp.
// Requer um servidor estático na raiz do repositório (porta 4190) e Playwright com Chromium.
const {chromium} = require('playwright'); const sharp = require('sharp');
(async () => {
  const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  const p = await b.newPage(); await p.goto('http://localhost:4190/scripts/asset-pipeline/preview.html?imp');
  await p.waitForFunction(() => window.READY, null, {timeout: 120000}); await p.waitForTimeout(2500);
  const shots = []; for (const a of [0, Math.PI / 2]) shots.push(Buffer.from((await p.evaluate(a => shot(a), a)).split(',')[1], 'base64'));
  console.log('caixa', await p.evaluate(() => IMP_BOX)); await b.close();
  const [l, r] = await Promise.all(shots.map(s => sharp(s).resize(256, 256).toBuffer()));
  await sharp({create: {width: 512, height: 256, channels: 4, background: {r: 0, g: 0, b: 0, alpha: 0}}}).composite([{input: l, left: 0, top: 0}, {input: r, left: 256, top: 0}]).webp({quality: 85}).toFile('assets/jogo/ph/tree_imp.webp');
})();
