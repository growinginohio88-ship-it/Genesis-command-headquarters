/** Stage the isolated tester from the same prepared/compacted game assets. Run after build:web and optional compact_beta_media.py. */
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const native=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const www=path.join(native,'www');
const game=await readFile(path.join(www,'index.html'),'utf8');
const lab=await readFile(path.join(www,'battle-lab.html'),'utf8');
const head=game.match(/<head>([\s\S]*?)<\/head>/i)?.[1];
const styles=lab.match(/<style>[\s\S]*?<\/style>/i)?.[0];
const body=lab.match(/<body>([\s\S]*?)<\/body>/i)?.[1];
const links=[...game.matchAll(/<link\s+rel="stylesheet"[^>]*>/gi)].map(x=>x[0]);
if(!head||!styles||!body||links.length<5)throw Error('Cannot locate current production stylesheet/entry contract');
const html='<!doctype html><html lang="en"><head>'+head.replace(/<title>[^<]*<\/title>/,'<title>Honor of Empires — Battle Lab</title>')+links.join('\n')+styles+'</head><body>'+body+'</body></html>';
await writeFile(path.join(www,'index.html'),html);
const cfgPath=path.join(native,'capacitor.config.json');
const cfg=JSON.parse(await readFile(cfgPath,'utf8'));cfg.appId='com.honorofempires.battlelab';cfg.appName='HoE Battle Lab';
await writeFile(cfgPath,JSON.stringify(cfg,null,2)+'\n');
console.log('Battle Lab entry prepared; production assets unchanged. Separate package: '+cfg.appId);
