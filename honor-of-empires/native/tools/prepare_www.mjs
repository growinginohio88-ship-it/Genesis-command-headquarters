import { cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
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
let revision = 'local-unverified';
try { revision = execFileSync('git',['rev-parse','HEAD'],{cwd:nativeRoot,encoding:'utf8'}).trim(); } catch {}
const build = { version: process.env.VERSION_NAME || '1.1', code: process.env.VERSION_CODE || '3', revision, label: `v${process.env.VERSION_NAME || '1.1'} (${process.env.VERSION_CODE || '3'}) · ${revision.slice(0,12)}` };
await writeFile(path.join(destination,'src/ui/build_info.js'), 'export const BUILD_INFO = '+JSON.stringify(build)+';\n');
console.log(`Prepared offline web assets: ${source} -> ${destination}`);
