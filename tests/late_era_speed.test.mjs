/** Late-era speed: the sliding map picture, the borders in view, and turn sums that are kept without changing a result. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { glideOf, bordersInView, nationBorderModel, geometry, MapView } from '../honor-of-empires/web/src/ui/map_view.js';
import { MAP_WIDTH } from '../honor-of-empires/web/src/data/active_map.js';
import { territoryMods } from '../honor-of-empires/web/src/sim/effects.js';
import { territoryTownEffects, townEffects, townNeeds, TOWN_FOCI } from '../honor-of-empires/web/src/sim/towns.js';
import { knownInEra } from '../honor-of-empires/web/src/sim/research.js';
import { BUILDINGS, BUILDING_BY_ID } from '../honor-of-empires/web/src/data/rules.js';

const drawn = { x: 500, y: 300, s: 2, ox: 72, oy: 72, ob: 72 };
test('a drag slides the picture by exactly what the finger moved, as long as it covers the screen', () => {
  const g = glideOf(drawn, { x: 480, y: 310 }, 2, 800, 360);
  assert.deepEqual([g.k, g.dx, g.dy, g.covers], [1, 40, -20, true]);
  assert.equal(glideOf(drawn, { x: 460, y: 300 }, 2, 800, 360).covers, false, 'its edge would show');
  assert.equal(glideOf(drawn, { x: 500, y: 337 }, 2, 800, 360).covers, false, 'the lower edge would show');
});
test('a pinch grows the picture, and a large change asks for a new painting', () => {
  assert.equal(glideOf(drawn, drawn, 2.6, 800, 360).covers, true); assert.equal(glideOf(drawn, drawn, 3.2, 800, 360).covers, false); assert.equal(glideOf(drawn, drawn, 1.2, 800, 360).covers, false);
});
test('sliding across the edge of the world takes the short way', () => {
  assert.ok(Math.abs(glideOf({ ...drawn, x: MAP_WIDTH - 5 }, { x: 5, y: 300 }, 2, 800, 360).dx + 20) < 1e-9);
});
test('a quick device never slides, a slow one starts to and can stop again', () => {
  const m = Object.create(MapView.prototype); for (let i = 0; i < 9; i++) m.noteDrawCost(16.7); assert.ok(!m.slowDraw);
  for (let i = 0; i < 4; i++) m.noteDrawCost(60); assert.equal(m.slowDraw, true); for (let i = 0; i < 12; i++) m.noteDrawCost(16.7); assert.equal(m.slowDraw, false);
});

test('borders in view: only lands on a border are clipped to, and only lines that touch the view are drawn', () => {
  const path = () => ({ n: 0, lands: 0, moveTo() { this.n++; }, lineTo() {}, addPath() { this.lands++; } });
  const half = geometry.list.map(g => [g.id, g.lx < MAP_WIDTH / 2 ? 'W' : 'E']), owner = new Map(half), of = id => owner.get(id), model = nationBorderModel(of);
  const all = bordersInView(model, geometry.list, of, path); assert.equal(all.line.n, model.dividers.length);
  for (const [o, r] of all.realms) { assert.equal(r.edge.n, model.byOwner.get(o).length); assert.ok(r.lands === undefined && r.land.lands < half.filter(h => h[1] === o).length, 'inner lands are left out'); }
  const few = geometry.list.slice(0, 5), ids = new Set(few.map(g => g.id)), part = bordersInView(model, few, of, path);
  assert.equal(part.line.n, model.dividers.filter(e => ids.has(e[4]) || ids.has(e[5])).length);
});

const land = (buildings, shortages = null) => ({ civilizations: { a: { id: 'a', shortages } }, territories: { 1: { id: '1', owner: 'a' } }, cities: { 1: { buildings } }, greatPeople: {}, towns: {} });
test('kept building sums equal the sum of the buildings, follow shortages and cannot be spoiled by a caller', () => {
  const plain = BUILDINGS.filter(b => typeof b.effects?.gold === 'number').slice(0, 4).map(b => b.id), want = plain.reduce((n, b) => n + BUILDING_BY_ID[b].effects.gold, 0);
  const none = territoryMods(land([]), '1').gold || 0, first = territoryMods(land(plain), '1');
  assert.ok(Math.abs(first.gold - none - want) < 1e-9); first.gold = 999; assert.ok(Math.abs(territoryMods(land(plain), '1').gold - none - want) < 1e-9);
  const burner = BUILDINGS.find(b => b.fuel), fuel = Object.keys(burner.fuel)[0];
  assert.deepEqual(territoryMods(land([burner.id], { [fuel]: 1 }), '1'), territoryMods(land([]), '1')); assert.notDeepEqual(territoryMods(land([burner.id]), '1'), territoryMods(land([]), '1'));
});
test('kept town sums equal the towns, and change when a town grows', () => {
  const [a, b] = Object.keys(TOWN_FOCI), at = level => territoryTownEffects({ towns: { 1: [{ focus: a, level: 1 }, { focus: b, level }] } }, '1');
  for (const level of [1, 3]) { const sum = {}, need = {}; for (const t of [{ focus: a, level: 1 }, { focus: b, level }]) { for (const [k, v] of Object.entries(townEffects(t))) sum[k] = (sum[k] || 0) + v; for (const [k, v] of Object.entries(townNeeds(t))) need[k] = (need[k] || 0) + v; } assert.deepEqual({ ...at(level).mods }, sum); assert.deepEqual({ ...at(level).needs }, need); }
});
test('technologies known in an age are counted again when one is learned', () => {
  const known = ['bronze_working'], s = { research: { a: { known } } }, era = ['ancient', 'bronze'].find(e => knownInEra(s, 'a', e)); assert.equal(knownInEra(s, 'a', era), 1);
  const before = ['ancient', 'bronze'].map(e => knownInEra(s, 'a', e)).reduce((x, y) => x + y); known.push('archery'); assert.equal(['ancient', 'bronze'].map(e => knownInEra(s, 'a', e)).reduce((x, y) => x + y), before + 1);
});
