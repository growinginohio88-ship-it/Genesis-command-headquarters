import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { planePose, planesFor, budgetSites, MAX_PLANES, sortieTiming } from '../../honor-of-empires/web/src/ui/air_patrols.js';

const site = (id, extra = {}) => ({ id, x: 100, y: 100, power: 10, mission: 'air_superiority', kind: 'jet', ...extra });

test('air power decides 1 to 3 planes and the screen never shows more than the cap', () => {
  assert.deepEqual([0, 5, 6, 13, 14, 40].map(planesFor), [1, 1, 2, 2, 3, 3]);
  const many = Array.from({ length: 10 }, (_, i) => site('s' + i, { power: 20 }));
  const chosen = budgetSites(many);
  assert.equal(chosen.reduce((n, s) => n + s.planes, 0), MAX_PLANES);
});

test('flights cross the sector on straight, gently curving tracks and then leave the sky clear', () => {
  const s = site('front:42'), { period, transit } = sortieTiming(s), dirs = new Set();
  let seen = 0, clear = 0;
  for (let t = 0; t < period * 6; t += 0.05) {
    const p = planePose(s, 0, 2, t);
    if (!p) { clear++; continue; } seen++;
    assert.ok(Math.abs(p.gx - 100) <= 155 && Math.abs(p.gy - 100) <= 60, 'track passes over the sector');
    assert.ok(p.alt > 12, 'airborne');
    assert.ok(Math.abs(p.heading) <= 0.5, 'gentle dives and climbs: no loops or spins');
    const q = planePose(s, 0, 2, t + 0.05); if (q && Math.abs(q.gx - p.gx) > 0.05) assert.equal(Math.sign(q.gx - p.gx), p.facing, 'nose points along the flight path');
    dirs.add(p.facing);
  }
  assert.ok(seen > 0 && clear > 0, 'sorties come and go');
  assert.ok(clear / (seen + clear) > (period - transit) / period * 0.8, 'the sky is clear between sorties');
  assert.deepEqual([...dirs].sort(), [-1, 1], 'flights come from both sides over time');
  const a = planePose(s, 0, 3, 1.3 * transit / 2 + 0.01), b = planePose(s, 1, 3, 1.3 * transit / 2 + 0.01);
  if (a && b) assert.ok(Math.hypot(a.gx - b.gx, a.gy - b.gy) > 4 && Math.hypot(a.gx - b.gx, a.gy - b.gy) < 40, 'wingman flies close in echelon');
});

test('close air support dives once per pass and strikes at the bottom; other missions stay level', () => {
  const cas = site('front:7', { mission: 'cas' }), { period } = sortieTiming(cas);
  let minAlt = 1e9; const struck = new Set();
  for (let t = 0; t < period * 3; t += 0.02) { const p = planePose(cas, 0, 1, t); if (!p) continue; minAlt = Math.min(minAlt, p.alt); if (p.strike) struck.add(p.cycle); }
  assert.ok(minAlt < 12, 'dives low'); assert.ok(struck.size >= 2 && struck.size <= 4, 'one strike per pass');
  for (let t = 0; t < period * 2; t += 0.05) { const p = planePose(site('front:7'), 0, 1, t); if (p) assert.ok(p.alt > 12); const w = planePose(cas, 1, 2, t); if (w) assert.ok(w.alt > 12, 'only the lead dives deep'); }
});

test('every culture has flying art for each era of flight, and the map wires patrols to the effects layer only', () => {
  const dir = new URL('../../honor-of-empires/web/src/assets/map_sprites/flight/', import.meta.url);
  for (const c of ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic', 'andean', 'austronesian_pacific', 'circumpolar', 'first_nations', 'slavic', 'south_asian', 'steppe', 'sub_saharan'])
    for (const k of ['prop', 'jet', 'orbital']) assert.ok(existsSync(new URL(`${c}_${k}.webp`, dir)), `${c}_${k}`);
  const view = readFileSync(new URL('../../honor-of-empires/web/src/ui/map_view.js', import.meta.url), 'utf8');
  assert.ok(view.includes('drawAirPatrols(g, this.fxAirPatrols'), 'drawn on the effects canvas');
  assert.match(view, /animating\(t\) \{\n\s+if \(this\.vfx\.active \|\| this\.fxQueue\.length\) return true;\n\s+if \(!this\.fxOn\(\)\) return false;\n\s+return !!\([^\n]*this\.fxAirPatrols\?\.length/, 'only animates while effects are on');
});

test('planes dive and climb smoothly along a pass, and the nose follows the climb or dive', () => {
  const s = site('front:9'); let up = 0, down = 0, prev = null;
  for (let t = 0; t < 60; t += 1 / 60) {
    const p = planePose(s, 0, 1, t);
    if (!p) { prev = null; continue; }
    if (prev && prev.cycle === p.cycle) {
      assert.ok(Math.abs(p.alt - prev.alt) < 1.2 && Math.abs(p.heading - prev.heading) < 0.06 && Math.hypot(p.gx - prev.gx, p.gy - prev.gy) < 1.5, 'no jumps between 60 fps frames');
      const climb = p.alt - prev.alt; if (Math.abs(climb) > 0.08) { if (climb > 0) up++; else down++; if (Math.abs(climb) > 0.25) assert.equal(Math.sign(-p.heading * p.facing), Math.sign(climb) * 1 || 0, 'nose up in a climb, down in a dive'); }
    }
    prev = p;
  }
  assert.ok(up > 20 && down > 20, 'both climbs and dives');
});
