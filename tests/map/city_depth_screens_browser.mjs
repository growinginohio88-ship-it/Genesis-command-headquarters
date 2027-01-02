// Semi-3D city sprites: before/after screenshots and draw timings in the real game on an Android landscape viewport.
// Usage (from the repository root):  node tests/map/city_depth_screens_browser.mjs <out-dir> [modes]
//   modes: comma list of off,depth,lit (default all three). Every mode photographs the same seeded world.
// Fog of war is lifted for the photographs only (view-side). Nothing is saved.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';

const out = resolve(process.argv[2] || 'city-depth-screens');
const modes = (process.argv[3] || 'off,depth,lit').split(',');
const root = resolve('honor-of-empires/web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const server = createServer(async (req, res) => { try { const p = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname); if (!p.startsWith(root + '/')) { res.writeHead(403); res.end(); return; } res.setHeader('Content-Type', types[extname(p)] || 'application/octet-stream'); res.end(await readFile(p)); } catch { res.writeHead(404); res.end(); } });
await new Promise(r => server.listen(0, '127.0.0.1', r));
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
// map units: x = (lon + 180) * 5, y = (90 - lat) * 5
const SCENES = (process.env.SCENES ? JSON.parse(process.env.SCENES) : [
  ['italy', 960, 240, 6],
  ['italy-close', 962, 243, 11],
  ['france-close', 912, 222, 11],
  ['levant-close', 1080, 284, 11],
  ['china-close', 1495, 268, 10],
]);
const log = { viewport: '915x412 (Android landscape) @2x', era: process.env.ERA || 'medieval', runs: [], errors: [] };
try {
  const page = await browser.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, reducedMotion: 'reduce', isMobile: true, hasTouch: true });
  page.on('pageerror', e => log.errors.push(e.message));
  await page.addInitScript(() => { let a = 20261211; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
  await page.goto('http://127.0.0.1:' + server.address().port + '/index.html', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#stage [data-open="panel-new"]').click();
  await page.locator('#era-tiles button').nth(['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'].indexOf(log.era)).click();
  await page.locator('#setup-next').click();
  await page.locator('#people-grid .people').first().click();
  await page.locator('#people-next').click();
  if (log.era === 'ancient') {
    await page.locator('#opening-start').waitFor({ state: 'visible', timeout: 60000 });
    await page.locator('#opening-start').click();
  }
  await page.locator('.opening-intro').waitFor({ state: 'visible', timeout: 60000 });
  await page.locator('.modal:has(.opening-intro) button').filter({ hasText: /^BEGIN$/ }).click();
  await page.evaluate(mapMode => {
    const m = window.__mapView; if (mapMode) m.mode = mapMode; m.setIntelligence = () => {}; m.intel = null; m.visSet = null; m.expSet = null; m.invalidate();
    document.querySelectorAll('.modal,.sheet,.coach').forEach(e => e.remove());
  }, process.env.MAPMODE || null);
  for (const mode of modes) {
    const bake = await page.evaluate(async mode => {
      const depth = await import('./src/ui/sprite_depth.js');
      const t = performance.now(); depth.setSpriteDepthMode(mode); window.__mapView.invalidate(); window.__mapView.draw();
      return performance.now() - t;
    }, mode);
    const run = { mode, firstDrawMs: +bake.toFixed(1), scenes: [] };
    for (const [name, x, y, z] of SCENES) {
      // first frame at this view, with the real per-frame bake budget: the worst case a player would feel
      const firstMs = await page.evaluate(async ([x, y, z]) => {
        const sd = await import('./src/ui/sprite_depth.js'), m = window.__mapView; m.cam = { x, y, z }; m.clamp();
        const t = performance.now(); sd.beginDepthFrame(6); m.draw(); const ms = performance.now() - t; m.invalidate(); return ms;
      }, [x, y, z]);
      await page.waitForTimeout(900);
      const [ms, cityMs, sprites] = await page.evaluate(() => {
        const m = window.__mapView, t = [], c = [], orig = m.drawLabels; let acc = 0;
        m.drawLabels = function (...a) { const s = performance.now(); const r = orig.apply(this, a); acc += performance.now() - s; return r; };
        for (let i = 0; i < 15; i++) { acc = 0; const a = performance.now(); m.draw(); t.push(performance.now() - a); c.push(acc); }
        m.drawLabels = orig; t.sort((a, b) => a - b); c.sort((a, b) => a - b);
        return [t[7], c[7], [...(m.cityMarkerLayout?.values() || [])].filter(v => v.mode === 'sprite').length];
      });
      await page.screenshot({ path: `${out}/${mode}-${name}.png` });
      run.scenes.push({ name, x, y, z, firstFrameMs: +firstMs.toFixed(1), citySprites: sprites, drawMsMedian: +ms.toFixed(2), cityLayerMsMedian: +cityMs.toFixed(2) });
    }
    log.runs.push(run);
  }
} finally {
  await writeFile(`${out}/screens.json`, JSON.stringify(log, null, 1));
  await browser.close(); server.close();
}
console.log(JSON.stringify(log, null, 1));
