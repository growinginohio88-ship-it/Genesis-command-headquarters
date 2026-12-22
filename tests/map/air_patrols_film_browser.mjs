// Animated air cover over fronts: films a few seconds of the real game map as frames (and a GIF if Pillow is around).
// Usage (from the repository root):  node tests/map/air_patrols_film_browser.mjs <out-dir> [era]
// A demonstration front with close air support, and enemy air cover over one shared sector, is laid on the
// map view's state for the film only (view-side). Fog is lifted. Nothing is saved or simulated.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';

const out = resolve(process.argv[2] || 'air-patrol-film'), era = process.argv[3] || 'modern';
const root = resolve('honor-of-empires/web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const server = createServer(async (req, res) => { try { const p = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname); if (!p.startsWith(root + '/')) { res.writeHead(403); res.end(); return; } res.setHeader('Content-Type', types[extname(p)] || 'application/octet-stream'); res.end(await readFile(p)); } catch { res.writeHead(404); res.end(); } });
await new Promise(r => server.listen(0, '127.0.0.1', r));
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const log = { era, viewport: '915x412 @2x', frames: 0, errors: [] };
try {
  const page = await browser.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, reducedMotion: 'no-preference', isMobile: true, hasTouch: true });
  page.on('pageerror', e => log.errors.push(e.message));
  await page.addInitScript(() => { let a = 20261211; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
  await page.goto('http://127.0.0.1:' + server.address().port + '/index.html', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#stage [data-open="panel-new"]').click();
  await page.locator('#era-tiles button').nth(['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'].indexOf(era)).click();
  await page.locator('#setup-next').click();
  await page.locator('#people-grid .people').first().click();
  await page.locator('#people-next').click();
  if (era === 'ancient') {
    await page.locator('#opening-start').waitFor({ state: 'visible', timeout: 60000 });
    await page.locator('#opening-start').click();
  }
  await page.locator('.opening-intro').waitFor({ state: 'visible', timeout: 60000 });
  await page.locator('.modal:has(.opening-intro) button').filter({ hasText: /^BEGIN$/ }).click();
  const scene = await page.evaluate(async () => {
    const { MAP } = await import('./src/sim/world.js'), { pointOf } = await import('./src/sim/sea.js');
    const m = window.__mapView, st = window.__ui.st, pid = st.playerCivilizationId;
    m.setIntelligence = () => {}; m.intel = null; m.visSet = null; m.expSet = null; m.mode = 'terrain'; m.setFxMode?.('full');
    document.querySelectorAll('.modal,.sheet,.coach').forEach(e => e.remove());
    // a border of the player's: one own land next to a foreign one
    let a = null, b = null;
    for (const [tid, t] of Object.entries(st.territories)) {
      if (t.owner !== pid) continue;
      const n = (MAP.byId.get(tid)?.adj || []).map(String).find(x => st.territories[x]?.owner && st.territories[x].owner !== pid);
      if (n) { a = tid; b = n; break; }
    }
    const enemy = st.territories[b].owner;
    const fronts = {
      demo: { id: 'demo', owner: pid, enemy, line: [a, b], armies: [], airCoverage: [{ tid: a, power: 15, unmanned: 0, mission: 'cas', superiority: true }, { tid: b, power: 7, unmanned: 0, mission: 'air_superiority', superiority: false }] },
      demoEnemy: { id: 'demoEnemy', owner: enemy, enemy: pid, line: [b], armies: [], airCoverage: [{ tid: b, power: 9, unmanned: 0, mission: 'air_superiority', superiority: true }] },
    };
    window.__ui.s.commitImmediate(d => { d.fronts = { ...(d.fronts || {}), ...fronts }; }); window.__ui.refresh?.();
    const pa = pointOf(a), pb = pointOf(b);
    m.cam = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2, z: 9 }; m.clamp(); m.invalidate();
    return { a, b, player: st.civilizations[pid].name, enemy: st.civilizations[enemy].name, era: st.civilizations[pid].eraId };
  });
  log.scene = scene;
  await page.waitForTimeout(1500);
  log.patrols = await page.evaluate(() => { const m = window.__mapView; m.draw(); return m.fxAirPatrols.length; });
  // film on a fixed clock: the live loop is paused and each frame is drawn at an exact time, so the clip plays smoothly
  const fps = +(process.env.FPS || 15), seconds = +(process.env.SECONDS || 12);
  await page.evaluate(() => { const m = window.__mapView; m.scheduleFrame = () => {}; m.draw(); });
  for (let i = 0; i < fps * seconds; i++) {
    await page.evaluate(([i, fps]) => { const m = window.__mapView; m.drawFx(1 / fps, 20000 + i * 1000 / fps); }, [i, fps]);
    await page.screenshot({ path: `${out}/frame-${String(i).padStart(3, '0')}.png` }); log.frames++;
  }
  log.fxFrameMs = await page.evaluate(() => { const m = window.__mapView, t = []; for (let i = 0; i < 30; i++) { const a = performance.now(); m.drawFx(0.033, performance.now()); t.push(performance.now() - a); } t.sort((x, y) => x - y); return +t[15].toFixed(2); });
} finally {
  await writeFile(`${out}/film.json`, JSON.stringify(log, null, 1));
  await browser.close(); server.close();
}
console.log(JSON.stringify(log, null, 1));
