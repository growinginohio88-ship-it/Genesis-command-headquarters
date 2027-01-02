import { cp, mkdir, rm, stat, writeFile, readdir, rename, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const nativeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.resolve(nativeRoot, '../web');
const destination = path.join(nativeRoot, 'www');

for (const required of ['index.html', 'manifest.json', 'src/ui/main.js', 'src/ui/game.css']) {
  if (!existsSync(path.join(source, required))) {
    throw new Error(`Web source is incomplete: missing ${required}`);
  }
}

// A08: copy only the CEO-approved active music set into the Android web bundle.
// Do not alter selected recordings or credits. Retired optional originals are recoverable from Git history. Fail before copying if
// the playlist contract or a selected source file is missing.
const musicSource = await readFile(path.join(source, 'src/ui/music.js'), 'utf8');
const musicStart = musicSource.indexOf('const GROUP_ANCIENT_IRON');
const musicEnd = musicSource.indexOf('/** Historically compatible neighboring-era');
if (musicStart < 0 || musicEnd <= musicStart) throw new Error('A08 playlist structure changed; review music packaging');
const selectedMusic = new Set([...musicSource.slice(musicStart, musicEnd).matchAll(/\bT\('([a-z0-9_]+)',/g)].map(m => m[1] + '.webm'));
const menuMatch = musicSource.match(/export const MENU_TRACK = \{ file: '([a-z0-9_]+\.webm)'/);
if (selectedMusic.size !== 24 || !menuMatch) throw new Error('A08 requires 24 distinct campaign tracks plus the title theme');
const sourceMusic = path.join(source, 'src/audio/music');
// The active playlist is exclusively WebM. Older .ogg masters were leaking
// through the WebM-only filter even though no runtime playlist selects them.
const isRecording = name => /\.(webm|ogg|opus|mp3|m4a|aac|wav|flac|oga)$/i.test(name);
const musicFiles = (await readdir(sourceMusic, { withFileTypes: true })).filter(e => e.isFile() && isRecording(e.name)).map(e => e.name);
for (const name of selectedMusic) {
  if (!musicFiles.includes(name) || (await stat(path.join(sourceMusic, name))).size === 0) throw new Error('Missing/empty selected music: ' + name);
}
const titlePath = path.join(source, 'src/audio', menuMatch[1]);
if (!existsSync(titlePath) || (await stat(titlePath)).size === 0) throw new Error('Missing/empty title theme');
const excludedMusic = musicFiles.filter(name => !selectedMusic.has(name));
const excludedBytes = (await Promise.all(excludedMusic.map(name => stat(path.join(sourceMusic, name))))).reduce((sum, info) => sum + info.size, 0);

// Preserve original art in Git; stage only the active map-art generation.
// The cultures' city pictures left the map but are the besieged city on the siege screen: they stay in the package.
const retiredMapArt = relative => /^(?:src\/assets\/map_sprites\/(?:hoe-city-culture-atlas\.webp|towns\/town_[^/]+\.webp|cultures\/[^/]+\/(?:[^/]+_)?army_stack\.webp)|src\/assets\/map_armies\/(?:friendly|enemy)_[^/]+\.png|src\/assets\/(?:emblems|map_ships)\/.+|src\/assets\/ui\/v6\/(?!meander)[^/]+\.svg)$/.test(relative);
// The painted shields, the small map ships and the old title ornaments are drawn nowhere: kept in Git, left out of the package.
const retired = [];
async function collectRetired(dir) {
 for(const e of await readdir(dir,{withFileTypes:true})){
  const file=path.join(dir,e.name),relative=path.relative(source,file).split(path.sep).join('/');
  if(e.isDirectory())await collectRetired(file);
  else if(e.isFile()&&retiredMapArt(relative))retired.push({path:relative,bytes:(await stat(file)).size});
 }
}
await collectRetired(path.join(source,'src/assets/map_sprites'));
await collectRetired(path.join(source,'src/assets/map_armies'));
for (const unused of ['emblems','map_ships','ui/v6']) await collectRetired(path.join(source,'src/assets',unused));
// Superseded by the later dedicated WO-020 cards. Source masters stay in Git.
// Exclude only the specifically audited files; if another runtime reference
// is discovered, retain that file and report the unresolved dependency.
const supersededCardCandidates = [
  'src/assets/cards/ships/hoe_bronze_galley.webp',
  'src/assets/cards/ships/hoe_iron_trireme.webp',
  'src/assets/cards/units/hoe_medieval_knight.webp',
  'src/assets/cards/units/hoe_renaissance_musketeer.webp',
  'src/assets/cards/units/hoe_renaissance_cannon.webp',
  'src/assets/cards/ships/hoe_renaissance_galleon.webp',
  'src/assets/cards/units/hoe_industrial_tank.webp',
  'src/assets/cards/units/hoe_modern_mbt.webp',
  'src/assets/cards/units/hoe_future_exosuit.webp',
  'src/assets/cards/units/hoe_future_drop_pod.webp',
];
const runtimeReferences = [];
async function collectRuntimeText(dir) {
  for (const e of await readdir(dir,{withFileTypes:true})) {
    const file=path.join(dir,e.name);
    if(e.isDirectory()) await collectRuntimeText(file);
    else if(e.isFile() && /\.(js|mjs|html|css|json|svg)$/i.test(e.name))
      runtimeReferences.push({file:path.relative(source,file),text:await readFile(file,'utf8')});
  }
}
await collectRuntimeText(source);
const retiredCards = new Map();
for(const relative of supersededCardCandidates) {
  const stem=path.basename(relative,'.webp');
  const refs=runtimeReferences.filter(x=>x.text.includes(stem));
  // A dynamically assembled legacy hoe_ card filename also needs review.
  const dynamic=runtimeReferences.filter(x=>/hoe_\$\{|hoe_['"]\s*\+/.test(x.text)&&/cards\//.test(x.text));
  if(refs.length||dynamic.length) {
    console.log('Keep superseded candidate pending reference review: '+relative+' -> '+[...new Set([...refs,...dynamic].map(x=>x.file))].join(', '));
  } else if(existsSync(path.join(source,relative))) retiredCards.set(relative,(await stat(path.join(source,relative))).size);
}
console.log('Superseded card exclusions: '+retiredCards.size+' files / '+[...retiredCards.values()].reduce((a,b)=>a+b,0)+' source bytes; originals retained.');
await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
await cp(source, destination, {
  recursive: true,
  dereference: false,
  preserveTimestamps: true,
  filter: (entry) => {
    if (['.DS_Store', 'Thumbs.db'].includes(path.basename(entry))) return false;
    if(retiredMapArt(path.relative(source,entry).split(path.sep).join('/')))return false;
    if(retiredCards.has(path.relative(source,entry).split(path.sep).join('/')))return false;
    if (path.dirname(entry) === sourceMusic && isRecording(entry)) return selectedMusic.has(path.basename(entry));
    return true;
  },
});

for(const relative of retiredCards.keys())if(existsSync(path.join(destination,relative)))throw Error('Superseded card leaked into staging: '+relative);
for(const {path:relative} of retired)if(existsSync(path.join(destination,relative)))throw Error('Retired map art leaked into staging: '+relative);
for(const f of ['src/assets/map_armies/hoe-army-culture-atlas.webp',...['woodland','mountain','plains','coastal','desert','arctic','structures'].map(c=>'src/assets/map_sprites/phase8/'+c+'.bin')])if(!existsSync(path.join(destination,f)))throw Error('Canonical map art missing: '+f);
console.log('Retired map-art runtime exclusions: '+retired.length+' files / '+retired.reduce((n,f)=>n+f.bytes,0)+' source bytes; original source retained.');
const packagedMusic = (await readdir(path.join(destination, 'src/audio/music'), { withFileTypes: true })).filter(e => e.isFile() && isRecording(e.name)).map(e => e.name);
if (packagedMusic.length !== 24 || packagedMusic.some(name => !selectedMusic.has(name)) || !existsSync(path.join(destination, 'src/audio', menuMatch[1]))) {
  throw new Error('Packaged audio does not match the approved 25-track set');
}
console.log('A08 music: 25 tracks packaged; excluded ' + excludedMusic.length + ' unused recordings (' + excludedBytes + ' source bytes). Retired optional masters retained in Git history.');

const [sourceIndex, copiedIndex] = await Promise.all([
  stat(path.join(source, 'index.html')),
  stat(path.join(destination, 'index.html')),
]);
if (sourceIndex.size !== copiedIndex.size) {
  throw new Error('Copied index.html size does not match web source');
}
// Optional candidate only. Never overwrite the source/master library or remove a track.
if (process.env.HOE_COMPACT_MEDIA === '1') {
  const root = path.join(destination, 'src/audio');
  const entries = [];
  const duration = file => Number(execFileSync('ffprobe', ['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',file], { encoding:'utf8' }).trim());
  async function optimize(dir) {
    for (const entry of await readdir(dir, {withFileTypes:true})) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) { await optimize(file); continue; }
      if (!entry.isFile() || !/\.webm$/i.test(entry.name)) continue;
      const before = (await stat(file)).size;
      const temp = file + '.compact.webm';
      try {
        const originalDuration = duration(file);
        if (!Number.isFinite(originalDuration) || originalDuration <= 0) throw new Error('Unknown original duration');
        execFileSync('ffmpeg',['-nostdin','-v','error','-y','-i',file,'-map','0:a:0','-vn','-c:a','libopus','-b:a','48k','-vbr','on','-compression_level','10','-application','audio',temp],{stdio:'inherit'});
        const after = (await stat(temp)).size;
        if (Math.abs(duration(temp)-originalDuration)>0.15 || !Number.isFinite(duration(temp))) throw new Error('Duration differs');
        if (after < before) { await rename(temp,file); entries.push({path:path.relative(destination,file),before,after}); }
        else entries.push({path:path.relative(destination,file),before,after:before});
      } catch (error) { entries.push({path:path.relative(destination,file),before,after:before,warning:String(error)}); }
      finally { await rm(temp,{force:true}); }
    }
  }
  await optimize(root);
  const before=entries.reduce((n,e)=>n+e.before,0), after=entries.reduce((n,e)=>n+e.after,0);
  await writeFile(path.join(nativeRoot,'compact-media-report.json'),JSON.stringify({profile:'48kbps Opus, duration preserved, originals retained',before,after,entries},null,2)+'\n');
  console.log('Compact audio candidate:',before,'->',after,'bytes; listening acceptance required');
}
let revision = 'local-unverified';
try { revision = execFileSync('git',['rev-parse','HEAD'],{cwd:nativeRoot,encoding:'utf8'}).trim(); } catch {}
const build = { version: process.env.VERSION_NAME || '1.1', code: process.env.VERSION_CODE || '3', revision, label: `Version ${String(process.env.VERSION_NAME || '1.1').replace(/-/g, ' ').replace(/\b[a-z]/g, c => c.toUpperCase())} · build ${process.env.VERSION_CODE || '3'}` };
await writeFile(path.join(destination,'src/ui/build_info.js'), 'export const BUILD_INFO = '+JSON.stringify(build)+';\n');
console.log(`Prepared offline web assets: ${source} -> ${destination}`);
