/**
 * Headless-browser smoke test (Build 3.8): starts a campaign the way a player does and fails on any page error.
 * Needs Playwright (`npm i -D playwright` + `npx playwright install chromium`). Without it the test is skipped.
 *   node tools/ui_smoke.mjs            → serves this folder on a free port and runs the test
 *   CHROME_PATH=/path/to/chrome …      → use an installed Chrome instead of Playwright's
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';

let chromium;
try { ({ chromium } = await import('playwright')); } catch { console.log('UI smoke test: skipped (Playwright not installed)'); process.exit(0); }

const root = new URL('../', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.webm': 'audio/webm', '.mp4': 'video/mp4', '.woff': 'font/woff', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    const body = await readFile(join(root, path === '/' ? 'index.html' : path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/index.html`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true })).newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.setItem('hoe_coach_done', '1'));
  await page.click('[data-open="panel-new"]'); await page.fill('#nation-name', 'Smoke Realm');
  await page.click('#setup-next'); await page.click('[data-people="Plains People"]');
  if (await page.inputValue('#nation-name') !== 'Smoke Realm') errors.push('typed nation name was lost');
  await page.click('#people-next'); await page.waitForSelector('#settle-welcome button', { timeout: 20000 });
  await page.click('#settle-welcome button'); await page.click('#settle-card button');
  await page.waitForFunction(() => window.__ui?.st?.turn === 0, null, { timeout: 20000 });
  for (let i = 0; i < 6; i++) { const b = await page.$('.modal .act.primary'); if (!b) break; await b.click(); await page.waitForTimeout(150); }
  const drew = await page.evaluate(() => { try { window.__mapView.draw(); return true; } catch (e) { return String(e); } });
  if (drew !== true) errors.push(`map draw failed: ${drew}`);
  // open one of your armies, then end turns with it open (this soft-locked End Turn in 3.7)
  await page.evaluate(() => { const ui = window.__ui; const a = Object.values(ui.st.armies).find(x => x.owner === ui.s.playerId); if (a) ui.onArmyTap(a.id); });
  for (let i = 0; i < 3; i++) {
    const before = await page.evaluate(() => window.__ui.st.turn);
    await page.evaluate(() => window.__ui.endTurn(true));
    const after = await page.evaluate(() => ({ turn: window.__ui.st.turn, busy: window.__ui.busy, btn: document.getElementById('t-end').textContent }));
    if (after.turn !== before + 1 || after.busy || after.btn !== 'END TURN') errors.push(`end turn ${i + 1}: ${JSON.stringify(after)}`);
  }
  // save, reload, continue
  const saved = await page.evaluate(() => (localStorage.getItem('hoe_core_save_auto') || '').slice(0, 5));
  if (saved !== 'HOE1Z') errors.push('autosave missing or not compressed');
  await page.reload({ waitUntil: 'load' }); await page.click('#btn-continue');
  await page.waitForFunction(() => window.__ui?.st?.turn === 3, null, { timeout: 20000 });
} catch (e) { errors.push(String(e)); }
await browser.close(); server.close();
if (errors.length) { console.error(`UI smoke test failed:\n- ${errors.join('\n- ')}`); process.exit(1); }
console.log('UI smoke test: new campaign, map draw, army panel + 3 end turns, compressed autosave, continue OK');
