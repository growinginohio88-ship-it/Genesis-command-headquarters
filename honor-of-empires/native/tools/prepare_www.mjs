import { cp, copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const nativeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.resolve(nativeRoot, '../web');
const destination = path.join(nativeRoot, 'www');
const reviewMode = process.env.HOE_REVIEW_PLACEHOLDERS === '1' || (process.env.GITHUB_REF || '').startsWith('refs/heads/honor-of-empires/review-');

const requiredFiles = ['index.html', 'manifest.json', 'src/ui/main.js', 'src/ui/game.css'];
if (reviewMode) requiredFiles.push('index.review.html', 'src/ui/review-mode.js', 'src/ui/review-mode.css');
for (const required of requiredFiles) {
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
  filter: (entry) => {
    const relative = path.relative(source, entry).split(path.sep).join('/');
    if (reviewMode && (relative === 'src/assets' || relative.startsWith('src/assets/') || relative === 'src/audio' || relative.startsWith('src/audio/') || (relative.startsWith('src/') && /\\.(png|webp|jpe?g|gif|svg|mp3|m4a|wav|ogg|webm|mp4)$/i.test(relative)))) return false;
    return !['.DS_Store', 'Thumbs.db'].includes(path.basename(entry));
  },
});

if (reviewMode) {
  await copyFile(path.join(source, 'index.review.html'), path.join(destination, 'index.html'));
  const manifestPath = path.join(destination, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  manifest.icons = [];
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log('REVIEW PLACEHOLDER MODE: excluded web/src/assets and web/src/audio from packaged game.');
}

const [sourceIndex, copiedIndex] = await Promise.all([
  stat(path.join(source, reviewMode ? 'index.review.html' : 'index.html')),
  stat(path.join(destination, 'index.html')),
]);
if (sourceIndex.size !== copiedIndex.size) {
  throw new Error('Copied index.html size does not match web source');
}
console.log(`Prepared offline web assets: ${source} -> ${destination}`);
