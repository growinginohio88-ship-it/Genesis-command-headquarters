import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, extname } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = new URL('../', import.meta.url).pathname;
const failures = [];
const jsFiles = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (/\.(?:js|mjs)$/.test(entry.name)) jsFiles.push(path);
  }
}
await walk(join(root, 'src'));
await walk(join(root, 'tools'));
for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) failures.push(`${relative(root, file)}: ${result.stderr.trim()}`);
}

// Validate relative module imports and literal asset paths inside JavaScript.
for (const file of jsFiles.filter(f => f.includes('/src/'))) {
  const source = await readFile(file, 'utf8');
  for (const match of source.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g)) {
    const spec = match[1];
    if (!spec.startsWith('.')) continue;
    try { await stat(join(file.substring(0, file.lastIndexOf('/')), spec)); }
    catch { failures.push(`Unresolved module import in ${relative(root, file)}: ${spec}`); }
  }
  for (const match of source.matchAll(/['"](\.\/src\/assets\/[^'"]+)['"]/g)) {
    const ref = match[1];
    if (ref.includes('${')) continue;
    try { await stat(join(root, ref)); }
    catch { failures.push(`Missing asset in ${relative(root, file)}: ${ref}`); }
  }
  if (file.endsWith('/src/ui/art.js')) {
    for (const match of source.matchAll(/\$\{A\}([a-z0-9_/-]+\.(?:png|webp|jpg|svg))/gi)) {
      const ref = `src/assets/${match[1]}`;
      try { await stat(join(root, ref)); }
      catch { failures.push(`Missing art.js asset: ${ref}`); }
    }
    for (const side of ['friendly', 'enemy']) {
      for (const tier of ['ancient', 'classical', 'medieval', 'renaissance', 'industrial', 'future']) {
        const ref = `src/assets/map_armies/${side}_${tier}.png`;
        try { await stat(join(root, ref)); }
        catch { failures.push(`Missing map army sprite: ${ref}`); }
      }
    }
  }
}

const required = [
  'index.html',
  'src/sim/intelligence.js',
  'src/sim/systems.js',
  'src/sim/session.js',
  'src/ui/main.js',
  'src/ui/map_view.js',
  'src/ui/game_ui.js',
  'src/data/map_data.js',
  'src/data/roster.js'
];
for (const item of required) {
  try { await stat(join(root, item)); }
  catch { failures.push(`Missing required file: ${item}`); }
}

// Verify literal local image/font references in HTML and CSS. Ignore template
// expressions and remote/data URLs; runtime-generated art is checked separately.
for (const file of ['index.html', 'src/ui/game.css']) {
  const path = join(root, file);
  const source = await readFile(path, 'utf8');
  const refs = [];
  const patterns = file.endsWith('.html')
    ? [/\b(?:src|href)\s*=\s*["']([^"']+)["']/g]
    : [/url\(\s*["']?([^)"']+)["']?\s*\)/g];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const ref = match[1].trim();
      if (!ref || /^(?:https?:|data:|#)/i.test(ref) || ref.startsWith("//")) continue;
      if (ref.includes('${')) continue;
      refs.push(ref);
    }
  }
  for (const ref of refs) {
    try { await stat(join(root, file.includes('/') ? file.split('/').slice(0, -1).join('/') : '.', ref)); }
    catch { failures.push(`Missing local asset referenced by ${file}: ${ref}`); }
  }
}

const importTest = spawnSync(process.execPath, [join(root, 'tools/import_smoke.mjs')], { encoding: 'utf8', timeout: 120000 });
if (importTest.status !== 0) failures.push(`Module import smoke test: ${importTest.stderr.trim()}`);
else console.log(`Module import smoke test: ${importTest.stdout.split('\n').filter(x => x.startsWith('OK ')).length} modules loaded`);

const campaignTest = spawnSync(process.execPath, [join(root, 'tools/tests/campaign_smoke.mjs')], { encoding: 'utf8', timeout: 120000 });
if (campaignTest.status !== 0) failures.push(`Campaign smoke test: ${campaignTest.stderr.trim()}`);
else console.log(campaignTest.stdout.trim());

const eraTest = spawnSync(process.execPath, [join(root, 'tools/tests/era_start_smoke.mjs')], { encoding: 'utf8', timeout: 180000 });
if (eraTest.status !== 0) failures.push(`Later-era start test: ${eraTest.stderr.trim()}`);
else console.log(eraTest.stdout.trim());

const historyTest = spawnSync(process.execPath, [join(root, 'tools/tests/historical_nation_start_smoke.mjs')], { encoding: 'utf8', timeout: 180000 });
if (historyTest.status !== 0) failures.push(`Historical nation smoke test: ${historyTest.stderr.trim()}`);
else console.log(historyTest.stdout.trim());

const victoryTest = spawnSync(process.execPath, [join(root, 'tools/tests/victory_smoke.mjs')], { encoding: 'utf8', timeout: 180000 });
if (victoryTest.status !== 0) failures.push(`Victory smoke test: ${victoryTest.stderr.trim()}`);
else console.log(victoryTest.stdout.trim());

const intelTest = spawnSync(process.execPath, [join(root, 'tools/tests/intelligence_smoke.mjs')], { encoding: 'utf8' });
if (intelTest.status !== 0) failures.push(`Intelligence smoke test: ${intelTest.stderr.trim()}`);
else console.log(intelTest.stdout.trim());

const saveTest = spawnSync(process.execPath, [join(root, 'tools/tests/save_smoke.mjs')], { encoding: 'utf8', timeout: 300000 });
if (saveTest.status !== 0) failures.push(`Save smoke test: ${saveTest.stderr.trim()}`);
else console.log(saveTest.stdout.trim());

// Undefined names (the class of bug that blanked the map in 3.7) — uses TypeScript's checker when it is installed.
const tsc = [process.env.TSC_PATH, join(root, 'node_modules/typescript/bin/tsc')].filter(Boolean).find(p => spawnSync(process.execPath, [p, '-v'], { encoding: 'utf8' }).status === 0) ?? null;
if (tsc) {
  const r = spawnSync(process.execPath, [tsc, '--allowJs', '--checkJs', '--noEmit', '--target', 'es2022', '--module', 'esnext', '--moduleResolution', 'bundler', '--lib', 'es2023,dom,dom.iterable', '--skipLibCheck', ...jsFiles.filter(f => f.includes('/src/'))], { encoding: 'utf8', timeout: 300000 });
  const undef = (r.stdout || '').split('\n').filter(l => /error TS(2304|2552):/.test(l));
  if (undef.length) failures.push(`Undefined names:\n  ${undef.join('\n  ')}`); else console.log('Undefined-name check: OK');
} else console.log('Undefined-name check: skipped (set TSC_PATH or install typescript)');

const uiTest = spawnSync(process.execPath, [join(root, 'tools/ui_smoke.mjs')], { encoding: 'utf8', timeout: 300000 });
if (uiTest.status !== 0) failures.push(`UI smoke test: ${(uiTest.stderr || uiTest.stdout).trim()}`);
else console.log(uiTest.stdout.trim());

console.log(`Syntax checked: ${jsFiles.length} JavaScript modules`);
if (failures.length) {
  console.error(`Verification failed (${failures.length}):\n- ${failures.join('\n- ')}`);
  process.exitCode = 1;
} else {
  console.log('Required files and literal local assets: OK');
}