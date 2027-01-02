import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MapView, STRENGTH_RANGE } from '../honor-of-empires/web/src/ui/map_view.js';
import { CITY_DOT_ZOOM, CITY_MODEL_ZOOM, cityMiniatureWidth } from '../honor-of-empires/web/src/ui/city_visuals.js';
import { armyMarkerWidth } from '../honor-of-empires/web/src/ui/army_formations.js';
import { strengthBand } from '../honor-of-empires/web/src/sim/intelligence.js';
import { symbolDevice } from '../honor-of-empires/web/src/ui/map_symbols.js';

test('while cities are dots and stars, forces are symbols and no sprite, aircraft or scene is drawn', () => {
  for (const z of [1, CITY_DOT_ZOOM, 5, CITY_MODEL_ZOOM - 0.01]) assert.equal(MapView.prototype.lodTier.call({ cam: { z } }), 'strategic');
  assert.equal(MapView.prototype.lodTier.call({ cam: { z: CITY_MODEL_ZOOM } }), 'tactical');
  globalThis.Image ??= class {};
  const drawn = [], ctx = new Proxy({}, { get: (o, k) => k === 'drawImage' ? () => drawn.push(k) : o[k] ?? (() => {}), set: (o, k, v) => (o[k] = v, true) });
  const view = { cam: { z: 5 }, CW: 800, CH: 600, state: { turn: 3, playerCivilizationId: 'p', armies: { a: { territoryId: 't', lastDropTurn: 3, dropSupplyUntil: 9 } }, cities: { t: { buildings: ['shield_generator'] } }, territories: { t: { owner: 'p', orbitalBlockadeUntil: 9, fieldWorks: { aa_nest: 1, orbital_gun: 1, missile_site: 1, trenches: 2 } } } },
    isVisible: () => true, era: () => 'future', toScreenFlat: () => ({ x: 300, y: 300 }), addGunSite: () => drawn.push('gun') };
  MapView.prototype.drawWarfareInfrastructure.call(view, ctx, [{ id: 't', lx: 0, ly: 0 }]);
  assert.deepEqual(drawn, []);
  const src = readFileSync('honor-of-empires/web/src/ui/map_view.js', 'utf8');
  assert.match(src, /symbol: z < CITY_MODEL_ZOOM \|\| crowded/);
});
test('symbols change with the eras and differ between armies, fleets and aircraft', () => {
  for (const kind of ['land', 'sea']) assert.ok(new Set([0, 1, 2, 3, 4, 5, 6, 7].map(e => symbolDevice(kind, e))).size >= 4);
  for (let e = 0; e < 8; e++) assert.equal(new Set(['land', 'sea', 'air'].map(k => symbolDevice(k, e))).size, 3);
});
test('no army stands larger than a city of its size, at any close zoom', () => {
  for (const z of [7, 9, 14]) for (const t of [0, 1, 2]) for (const naval of [false, true]) assert.ok(armyMarkerWidth(t, z, Infinity, naval) < cityMiniatureWidth(t * 2 + 1, z, 1e4));
});
test('a foreign force shows the range its scouts report; your own shows its count', () => {
  const size = (owner, n) => MapView.prototype.armySize.call({ state: { playerCivilizationId: 'p' }, intel: {} }, { id: 'a', owner }, n).label;
  assert.deepEqual([4, 5, 11, 12, 29, 30].map(n => size('q', n)), ['<5', '5+', '5+', '12+', '12+', '30+']);
  for (const n of [1, 5, 12, 30]) assert.equal(size('q', n), STRENGTH_RANGE[strengthBand(n)]);
  assert.equal(size('p', 7), '7');
});
