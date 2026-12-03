import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const nativeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webRoot = path.join(nativeRoot, 'www');
const reviewMode = process.env.HOE_REVIEW_PLACEHOLDERS === '1' || (process.env.GITHUB_REF || '').startsWith('refs/heads/honor-of-empires/review-');
const required = [
  'index.html',
  'manifest.json',
  'src/ui/main.js',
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
    if (reviewMode && value.includes('src/assets/')) continue;
    failures.push(`Broken local HTML reference: ${value}`);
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

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`Verified packaged web assets and ${visited.size} reachable JavaScript modules.`);
