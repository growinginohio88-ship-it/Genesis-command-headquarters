/** Stage the isolated tester from the same prepared/compacted game assets. Run after build:web and optional compact_beta_media.py. */
import {readFile,writeFile,rm,readdir,stat} from 'node:fs/promises';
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
if(!head||!styles||!body||links.length<5||!links.some(link=>link.includes('/campaign_battle_view.css')))throw Error('Cannot locate current production stylesheet/entry contract');
// The game loads its external styles near the end of body, not necessarily in head.
// Preserve their source order and include each once, before the lab's local overrides.
const sharedHead=head.replace(/<link\s+rel="stylesheet"[^>]*>/gi,'');
const html='<!doctype html><html lang="en"><head>'+sharedHead.replace(/<title>[^<]*<\/title>/,'<title>Honor of Empires — Battle Lab</title>')+links.join('\n')+styles+'</head><body>'+body+'</body></html>';
await writeFile(path.join(www,'index.html'),html);
// Only campaign music is excluded: the lab never starts menuMusic/eraMusic,
 // and uses the production combat renderer, effects, portraits and data unchanged.
 // Keep other audio, including all combat SFX, and leave the campaign source alone.
 const audio=path.join(www,'src/audio');
 const music=path.join(audio,'music');
 const tracks=(await readdir(music,{withFileTypes:true})).filter(e=>e.isFile()&&e.name.endsWith('.webm'));
 if(tracks.length!==24)throw Error('Unexpected staged campaign soundtrack; review lab isolation');
 const menu=path.join(audio,'menu_valkyries.webm');
 const bytes=(await stat(menu)).size+(await Promise.all(tracks.map(e=>stat(path.join(music,e.name))))).reduce((n,s)=>n+s.size,0);
 for(const e of tracks)await rm(path.join(music,e.name));
 await rm(menu);
 console.log('Battle Lab only: excluded 25 unused campaign tracks / '+bytes+' bytes. Combat art, SFX and source retained.');
 const cfgPath=path.join(native,'capacitor.config.json');
const cfg=JSON.parse(await readFile(cfgPath,'utf8'));cfg.appId='com.honorofempires.battlelab';cfg.appName='HoE Battle Lab';
await writeFile(cfgPath,JSON.stringify(cfg,null,2)+'\n');
console.log('Battle Lab entry prepared; shared production code and combat assets unchanged. Separate package: '+cfg.appId);
