import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const nativeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webRoot = path.join(nativeRoot, 'www');
const required = [
  'index.html',
  'manifest.json',
  'src/ui/main.js',
  'src/ui/media_compatibility.js',
  'src/ui/game.css',
  'src/sim/session.js',
  'src/sim/save_repository.js',
  'src/sim/save_codec.js',
];

const failures = [];
for (const relative of required) {
  if (!existsSync(path.join(webRoot, relative))) failures.push(`Missing packaged asset: ${relative}`);
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

const html = await readFile(path.join(webRoot, 'index.html'), 'utf8');
if (!/<script[^>]+type=["']module["'][^>]+src=["'][^"']*src\/ui\/main\.js["']/.test(html)) {
  failures.push('index.html does not load the main UI module');
}
if (!/href=["'][^"']*src\/ui\/game\.css["']/.test(html)) {
  failures.push('index.html does not link the game stylesheet');
}

const manifest = JSON.parse(await readFile(path.join(webRoot, 'manifest.json'), 'utf8'));
if (!manifest.name || !manifest.short_name) failures.push('manifest.json is missing name or short_name');

const localPath = (base, value) => {
  const clean = value.split(/[?#]/, 1)[0];
  return path.resolve(base, decodeURIComponent(clean));
};
for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
  const value = match[1];
  if (/^(?:[a-z]+:|\/\/|#|data:)/i.test(value)) continue;
  const target = localPath(webRoot, value);
  if (!target.startsWith(webRoot + path.sep) && target !== path.join(webRoot, 'index.html')) {
    failures.push(`Local HTML reference escapes packaged web root: ${value}`);
  } else if (!existsSync(target)) {
    failures.push(`Broken local HTML reference: ${value}`);
  }
}

// A compact package must probe an actual packaged AVIF file (not a version string).
const guard = await readFile(path.join(webRoot,'src/ui/media_compatibility.js'),'utf8');
const probe = guard.match(/var probe = (null|"[^"]+"); \/\/ HOE_AVIF_PROBE/);
if (!probe || !html.includes('./src/ui/media_compatibility.js')) failures.push('Missing media compatibility startup guard');
else if(probe[1]!=='null'){
  const target=localPath(webRoot,JSON.parse(probe[1]));
  if(!target.startsWith(path.join(webRoot,'src','assets')+path.sep)||!existsSync(target)) failures.push('Missing packaged AVIF probe');
  else {
    const bytes=await readFile(target);
    if(bytes.toString('ascii',4,8)!=='ftyp'||!['avif','avis'].includes(bytes.toString('ascii',8,12))) failures.push('Compatibility probe is not AVIF');
  }
}
const visited = new Set();
async function verifyImports(file) {
  const absolute = path.resolve(file);
  if (visited.has(absolute) || !absolute.startsWith(path.join(webRoot, 'src') + path.sep)) return;
  visited.add(absolute);
  const source = await readFile(absolute, 'utf8');
  for (const match of source.matchAll(/(?:from\s*|import\s*(?:\(\s*)?)["']([^"']+)["']/g)) {
    const specifier = match[1];
    if (!specifier.startsWith('./') && !specifier.startsWith('../')) continue;
    let target = path.resolve(path.dirname(absolute), specifier);
    if (!path.extname(target)) target += '.js';
    if (!existsSync(target)) {
      failures.push(`Broken module import in ${path.relative(webRoot, absolute)}: ${specifier}`);
      continue;
    }
    if (target.endsWith('.js')) await verifyImports(target);
  }
}
await verifyImports(path.join(webRoot, 'src/ui/main.js'));

// If WO-026 is present, every activated clip must match its verified runtime manifest.
const wo026Dir=path.join(webRoot,'src/assets/cinematics/wo026');
const wo026Json=path.join(wo026Dir,'manifest.json');
const registry=await readFile(path.join(webRoot,'src/ui/wo026_media_manifest.js'),'utf8');
if (existsSync(wo026Json)) {
  const data=JSON.parse(await readFile(wo026Json,'utf8'));
  if(data.clips?.length!==30||new Set(data.clips?.map(x=>x.id)).size!==30) failures.push('WO-026 manifest must contain 30 distinct clips');
  for(const x of data.clips||[]){
    for(const [name,hash] of [[x.clip,x.clip_sha256],[x.poster,x.poster_sha256]]){
      if(!/^[a-z0-9-]+\.(mp4|webp)$/.test(name)||!existsSync(path.join(wo026Dir,name))){failures.push('Missing/invalid WO-026 media: '+name);continue;}
      const digest=createHash('sha256').update(await readFile(path.join(wo026Dir,name))).digest('hex');
      if(digest!==hash) failures.push('WO-026 hash mismatch: '+name);
      if(!registry.includes(JSON.stringify(name))) failures.push('WO-026 media missing from registry: '+name);
    }
  }
} else if(!registry.includes('Object.freeze({})')) failures.push('WO-026 registry activated without binary manifest');
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`Verified packaged web assets and ${visited.size} reachable JavaScript modules.`);
