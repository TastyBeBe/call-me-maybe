// Two sibling scopes keep the review demo and connected candidate independent.
// The normal npm run build is still the only production deployment input.
import { build } from 'vite';
import { readFile,writeFile,mkdir } from 'node:fs/promises';
const root='dist/review';
await mkdir(root,{recursive:true});
for (const [mode,folder] of [['candidate','app'],['showcase','demo']]) {
  const outDir=root+'/'+folder;
  await build({mode,build:{outDir,emptyOutDir:true}});
  if(mode==='showcase'){
    const path=outDir+'/site.webmanifest';
    const manifest=JSON.parse(await readFile(path,'utf8'));
    manifest.name='Call me maybe · Ukázka';
    manifest.short_name='Ukázka';
    await writeFile(path,JSON.stringify(manifest,null,2));
    const html=outDir+'/index.html';
    await writeFile(html,(await readFile(html,'utf8'))
      .replace('app-title" content="Call me maybe"', 'app-title" content="Ukázka"')
      .replace('<title>Call me maybe — WEBDOMOV</title>', '<title>Ukázka · Call me maybe</title>'));
  }
}
await writeFile(root+'/.nojekyll','');
await writeFile(root+'/index.html','<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=./demo/#/oznacene"><title>Call me maybe</title></head><body><a href="./demo/#/oznacene">Otevřít ukázku</a></body></html>');
