// HOE-MAP-BETA-01 evidence: before/after screenshots of the named map areas in the real game on an Android landscape
// viewport, plus live ownership changes. Usage (from the repository root of the build to photograph):
//   node tests/map/map_beta01_screens_browser.mjs <out-dir> [label]
// Fog of war is lifted for the photographs only (view-side), so every border is visible. Nothing is saved.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';

const out = resolve(process.argv[2] || 'map-screens'), label = process.argv[3] || 'build';
const root = resolve('honor-of-empires/web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const server = createServer(async (req, res) => { try { const p = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname); if (!p.startsWith(root + '/')) { res.writeHead(403); res.end(); return; } res.setHeader('Content-Type', types[extname(p)] || 'application/octet-stream'); res.end(await readFile(p)); } catch { res.writeHead(404); res.end(); } });
await new Promise(r => server.listen(0, '127.0.0.1', r));
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
// map units: x = (lon + 180) * 5, y = (90 - lat) * 5
const SCENES = [
  ['world-far', 900, 330, 1],
  ['europe-political', 930, 215, 3.2],
  ['gibraltar-mid', 874, 266, 6],
  ['gibraltar-close', 873, 268, 16],
  ['sicily-mid', 970, 252, 6],
  ['sicily-close', 975, 258, 16],
  ['italy-mid', 958, 238, 4.5],
  ['scotland-mid', 878, 168, 5],
  ['corsica-sardinia', 945, 243, 9],
  ['suez', 1062, 296, 9],
  ['kerch', 1082.7, 223.5, 14],
  ['sunda', 1429, 479.5, 9],
  ['cook-strait', 1772, 656.5, 8],
  ['aegean', 1025, 255, 5],
];
const log = { label, viewport: '915x412 (Android landscape)', scenes: [], ownership: [], errors: [] };
try {
  const page = await browser.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, reducedMotion: 'reduce', isMobile: true, hasTouch: true });
  page.on('pageerror', e => log.errors.push(e.message));
  // same world on both builds: a fixed random sequence (mulberry32) so the before/after campaigns are identical
  await page.addInitScript(() => { let a = 20261207; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
  await page.goto('http://127.0.0.1:' + server.address().port + '/index.html', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#stage [data-open="panel-new"]').click();
  await page.locator('#era-seg [data-era="modern"]').click();
  await page.locator('#placement-seg [data-placement="Dated"]').click();
  await page.locator('#setup-next').click();
  await page.locator('#people-grid .people').first().click();
  await page.locator('#people-next').click();
  await page.locator('#opening-start').waitFor({ state: 'visible', timeout: 60000 });
  await page.locator('#opening-start').click();
  await page.locator('.opening-intro').waitFor({ state: 'visible', timeout: 60000 });
  await page.locator('.modal:has(.opening-intro) button').filter({ hasText: /^BEGIN$/ }).click();
  // lift the fog for the photographs, close panels, hide HUD chrome that is not the map
  await page.evaluate(() => {
    const m = window.__mapView; m.setIntelligence = () => {}; m.intel = null; m.visSet = null; m.expSet = null; m.invalidate();
    document.querySelectorAll('.modal,.sheet,.coach').forEach(e => e.remove());
  });
  const shot = async (name, x, y, z) => {
    await page.evaluate(([x, y, z]) => { const m = window.__mapView; m.cam = { x, y, z }; m.clamp(); m.invalidate(); }, [x, y, z]);
    await page.waitForTimeout(900);
    const [ms, bms] = await page.evaluate(async () => {
      const m = window.__mapView, t = [], b = [], orig = m.drawNationBorders; let acc = 0;
      m.drawNationBorders = function (...a) { const s = performance.now(); orig.apply(this, a); acc += performance.now() - s; };
      for (let i = 0; i < 12; i++) { acc = 0; const a = performance.now(); m.draw(); t.push(performance.now() - a); b.push(acc); }
      m.drawNationBorders = orig; t.sort((a, b) => a - b); b.sort((a, b) => a - b); return [t[6], b[6]];
    });
    await page.screenshot({ path: `${out}/${name}.png` });
    log.scenes.push({ name, x, y, z, drawMsMedian: +ms.toFixed(1), nationBordersMsMedian: +bms.toFixed(2) });
  };
  for (const s of SCENES) await shot(...s);
  // single-territory selection highlight on top of the national borders
  await page.evaluate(() => { window.__mapView.selected = '1446'; });
  await shot('select-sicily', 975, 258, 12);
  await page.evaluate(() => { window.__mapView.selected = null; });
  // live ownership changes through the real session: conquest of Sicily, then its breakaway, then Corsica changing hands
  const owners = await page.evaluate(() => { const st = window.__ui.st; return Object.fromEntries(['1446', '1455', '723', '1458', '1245', '607'].map(id => [id, st.territories[id]?.owner || null])); });
  log.ownership.push({ step: 'start', owners });
  const change = async (step, moves, view) => {
    await page.evaluate(moves => {
      const s = window.__ui.s;
      s.commitImmediate(d => { for (const [id, to] of moves) { const t = d.territories[id]; if (to === '@player') t.owner = s.playerId; else if (to === '@none') t.owner = null; else t.owner = d.territories[to]?.owner ?? null; } });
      window.__ui.refresh?.();
    }, moves);
    await page.waitForTimeout(300);
    const st = await page.evaluate(() => { const st = window.__ui.st; return Object.fromEntries(['1446', '1455', '723', '1458'].map(id => [id, st.territories[id]?.owner || null])); });
    log.ownership.push({ step, moves, owners: st });
    await shot('own-' + step, ...view);
  };
  await change('1-sicily-to-player', [['1446', '@player']], [972, 255, 7]);
  await change('2-calabria-to-player', [['1455', '@player']], [972, 255, 7]);
  await change('3-sicily-breaks-away', [['1446', '@none']], [972, 255, 7]);
  await change('4-corsica-to-sardinia-owner', [['723', '1458']], [945, 243, 9]);
} finally {
  await writeFile(`${out}/screens.json`, JSON.stringify(log, null, 1));
  await browser.close(); server.close();
}
console.log(JSON.stringify(log, null, 1));
