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
const preview=process.env.VERCEL_ENV==="preview";
const closed = html => preview ? html : html.replace('<head>','<head><meta name="araras-checkout" content="closed">');
writeFileSync(join(output,'index.html'),closed(landing.replaceAll('href="/delivery"','href="/delivery.html"')));
const checkout=readFileSync(join(root,'operacao/public/checkout.html'),'utf8');
writeFileSync(join(output,'delivery.html'),closed(checkout));
copyFileSync(join(root,'operacao/public/style.css'),join(output,'araras-operacao.css'));
copyFileSync(join(root,'operacao/public/fenix.png'),join(output,'fenix.png'));
cpSync(join(root,'assets'),join(output,'assets'),{recursive:true});

if(preview){
  const folder=join(root,'operacao','public');
  for(const filename of readdirSync(folder)){
    if(!["style.css","fenix.png"].includes(filename)&&/\.(js|css|webmanifest|png)$/.test(filename))copyFileSync(join(folder,filename),join(output,filename));
  }
  for(const [page,source] of Object.entries({painel:'panel',caixa:'salao',garcom:'salao',gestao:'salao',via:'via',pdv:'pdv',ticket:'ticket',matriz:'matriz'})){
    const html=readFileSync(join(folder,source+'.html'),'utf8').replaceAll('href="/style.css"','href="/araras-operacao.css"').replaceAll('{{house}}','Araras · Teste').replaceAll('Prévia local','Demonstração · Dados temporários');
    writeFileSync(join(output,page+'.html'),html);
  }
}
