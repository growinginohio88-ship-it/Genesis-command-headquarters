import { cp, mkdir, rm, stat, writeFile, readdir, rename } from 'node:fs/promises';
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

await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
await cp(source, destination, {
  recursive: true,
  dereference: false,
  preserveTimestamps: true,
  filter: (entry) => !['.DS_Store', 'Thumbs.db'].includes(path.basename(entry)),
});

const [sourceIndex, copiedIndex] = await Promise.all([
  stat(path.join(source, 'index.html')),
  stat(path.join(destination, 'index.html')),
]);
if (sourceIndex.size !== copiedIndex.size) {
  throw new Error('Copied index.html size does not match web source');
}
// Build-only production profile: retain original repository art and sound.
if (process.env.HOE_COMPACT_VISUALS === '1') {
  execFileSync('python3',[path.join(nativeRoot,'tools/optimize_visual_media.py'),destination,path.join(nativeRoot,'visual-media-report.json')],{stdio:'inherit'});
}
// Legacy experimental audio profile retained for local comparisons only.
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
const build = { version: process.env.VERSION_NAME || '1.1', code: process.env.VERSION_CODE || '3', revision, label: `v${process.env.VERSION_NAME || '1.1'} (${process.env.VERSION_CODE || '3'}) · ${revision.slice(0,12)}` };
await writeFile(path.join(destination,'src/ui/build_info.js'), 'export const BUILD_INFO = '+JSON.stringify(build)+';\n');
console.log(`Prepared offline web assets: ${source} -> ${destination}`);
