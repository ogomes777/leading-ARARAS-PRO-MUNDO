import {copyFileSync, cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// A saída pública contém só a landing e sua mídia. A operação roda à parte.
const root = fileURLToPath(new URL('..',import.meta.url));
const output = join(root,'dist');
mkdirSync(output,{recursive:true});
for (const name of readdirSync(root,{withFileTypes:true})) {
  if(name.isFile() && (/\.(css|js)$/.test(name.name) || name.name === 'ingresso.html')) copyFileSync(join(root,name.name),join(output,name.name));
}
const landing = readFileSync(join(root,'index.html'),'utf8');
writeFileSync(join(output,'index.html'),landing.replace('<head>','<head><meta name="araras-checkout" content="closed">'));
cpSync(join(root,'assets'),join(output,'assets'),{recursive:true});
