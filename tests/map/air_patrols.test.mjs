import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { planePose, planesFor, budgetSites, MAX_PLANES, CAS_PERIOD, DIVE_TIME, seedOf } from '../../honor-of-empires/web/src/ui/air_patrols.js';

const site = (id, extra = {}) => ({ id, x: 100, y: 100, power: 10, mission: 'air_superiority', kind: 'jet', ...extra });

test('air power decides 1 to 3 planes and the screen never shows more than the cap', () => {
  assert.deepEqual([0, 5, 6, 13, 14, 40].map(planesFor), [1, 1, 2, 2, 3, 3]);
  const many = Array.from({ length: 10 }, (_, i) => site('s' + i, { power: 20 }));
  const chosen = budgetSites(many);
  assert.equal(chosen.reduce((n, s) => n + s.planes, 0), MAX_PLANES);
});

test('planes circle their own sector, flying above it, and turn to face where they are going', () => {
  const s = site('front:42'), headings = new Set();
  for (let t = 0; t < 12; t += 0.1) {
    const p = planePose(s, 0, 2, t);
    assert.ok(Math.abs(p.gx - 100) <= 39 && Math.abs(p.gy - 100) <= 16, 'stays over the sector');
    assert.ok(p.alt > 15, 'airborne');
    const q = planePose(s, 0, 2, t + 0.02); if (Math.abs(q.gx - p.gx) > 0.05) assert.equal(Math.sign(q.gx - p.gx), p.heading, 'nose points along the flight path');
    headings.add(p.heading);
  }
  assert.deepEqual([...headings].sort(), [-1, 1]);
  const a = planePose(s, 0, 2, 3), b = planePose(s, 1, 2, 3);
  assert.ok(Math.hypot(a.gx - b.gx, a.gy - b.gy) > 20, 'wingmen are spread around the loop');
});

test('close air support dives once per cycle and strikes at the bottom; other missions never dive', () => {
  const cas = site('front:7', { mission: 'cas' }), seed = seedOf('front:7');
  let minAlt = 1e9, struck = new Set();
  for (let t = 0; t < CAS_PERIOD * 2; t += 0.02) { const p = planePose(cas, 0, 1, t); minAlt = Math.min(minAlt, p.alt); if (p.strike) struck.add(p.cycle); }
  assert.ok(minAlt < 8, 'dives low'); assert.equal(struck.size, 2, 'one strike per dive');
  for (let t = 0; t < CAS_PERIOD * 2; t += 0.05) { assert.equal(planePose(site('front:7'), 0, 1, t).diving, false); assert.equal(planePose(cas, 1, 2, t).diving, false, 'only the lead plane dives'); }
  assert.ok(DIVE_TIME < CAS_PERIOD && seed >= 0 && seed < 1);
});

test('every culture has flying art for each era of flight, and the map wires patrols to the effects layer only', () => {
  const dir = new URL('../../honor-of-empires/web/src/assets/map_sprites/flight/', import.meta.url);
  for (const c of ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic', 'andean', 'austronesian_pacific', 'circumpolar', 'first_nations', 'slavic', 'south_asian', 'steppe', 'sub_saharan'])
    for (const k of ['prop', 'jet', 'orbital']) assert.ok(existsSync(new URL(`${c}_${k}.webp`, dir)), `${c}_${k}`);
  const view = readFileSync(new URL('../../honor-of-empires/web/src/ui/map_view.js', import.meta.url), 'utf8');
  assert.ok(view.includes('drawAirPatrols(g, this.fxAirPatrols'), 'drawn on the effects canvas');
  assert.match(view, /animating\(t\) \{\n\s+if \(this\.vfx\.active \|\| this\.fxQueue\.length\) return true;\n\s+if \(!this\.fxOn\(\)\) return false;\n\s+return !!\([^\n]*this\.fxAirPatrols\?\.length/, 'only animates while effects are on');
});
