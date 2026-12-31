// Gera assets/jogo/ph/<nome>_imp.webp (frente, lado e topo da árvore LOD0) e grava a caixa do impostor em flora.json.
// Requer servidor estático na raiz do repositório (porta 4190) e Playwright com Chromium. Uso: node impostor-flora.cjs itree1 fir_a ...
const {chromium} = require('playwright'); const sharp = require('sharp'); const fs = require('fs');
const OUT = 'assets/jogo/ph', names = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
  const F = JSON.parse(fs.readFileSync(`${OUT}/flora.json`, 'utf8'));
  for (const n of names) {
    const p = await b.newPage(); await p.goto(`http://localhost:4190/scripts/asset-pipeline/flora.html?imp=${n}`);
    await p.waitForFunction(() => window.READY, null, {timeout: 180000}); await p.waitForTimeout(2000);
    const shots = []; for (const a of [0, Math.PI / 2, 'top']) shots.push(Buffer.from((await p.evaluate(a => shot(a), a)).split(',')[1], 'base64'));
    F[n].imp = await p.evaluate(() => IMP_BOX); await p.close();
    const [l, r, t] = await Promise.all(shots.map(s => sharp(s).resize(256, 256).toBuffer()));
    await sharp({create: {width: 768, height: 256, channels: 4, background: {r: 0, g: 0, b: 0, alpha: 0}}}).composite([{input: l, left: 0, top: 0}, {input: r, left: 256, top: 0}, {input: t, left: 512, top: 0}]).webp({quality: 85, alphaQuality: 90}).toFile(`${OUT}/${n}_imp.webp`);
    console.log(n, JSON.stringify(F[n].imp));
  }
  fs.writeFileSync(`${OUT}/flora.json`, JSON.stringify(F, null, 1)); await b.close();
})();
