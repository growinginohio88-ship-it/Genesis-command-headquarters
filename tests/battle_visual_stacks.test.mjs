// Battle schematic: mixed armies show every unit type, shots start on drawn stacks, fleets keep their wakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderTacticalVisual } from '../honor-of-empires/web/src/ui/tactical_visual.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';

const known = ['musketeers', 'knights', 'cannon', 'galleon'].map(id => UNIT_BY_ID[id].requires).filter(Boolean);
const state = { civilizations: { a: { eraId: 'renaissance' }, b: { eraId: 'renaissance' } }, research: { a: { known }, b: { known } }, cities: {} };
const eng = { attackerId: 'a', defenderId: 'b', lastRound: { phase: 'main', attackerLost: 120, defenderLost: 300 }, visualCues: {} };

test('a large infantry contingent does not hide cavalry and artillery', () => {
  const svg = renderTacticalVisual(state, eng, [{ owner: 'a', units: { musketeers: 14, knights: 2, cannon: 1 } }], [{ owner: 'b', units: { musketeers: 3 } }], false);
  const titles = [...svg.matchAll(/<title>([^<]+)<\/title>/g)].map(m => m[1]);
  for (const id of ['musketeers', 'knights', 'cannon']) assert.ok(titles.includes(UNIT_BY_ID[id].name), id + ' is drawn');
});

test('shots start next to a drawn attacker stack and land on a drawn defender stack', () => {
  const svg = renderTacticalVisual(state, eng, [{ owner: 'a', units: { musketeers: 2 } }], [{ owner: 'b', units: { musketeers: 2 } }], true);
  const m = svg.match(/<animateMotion path="M([\d.]+) ([\d.]+) L([\d.]+) ([\d.]+)"/);
  assert.ok(m, 'a shot is animated');
  const [x0, , x1, y1] = m.slice(1).map(Number);
  assert.ok(x0 > 64 && x0 < 100, 'shot starts at the front attacker stack, got ' + x0);
  assert.equal(x1, 576); assert.equal(y1, 57);
});

test('fleets keep a wake behind every ship stack', () => {
  const svg = renderTacticalVisual(state, { ...eng, naval: true }, [{ owner: 'a', units: { galleon: 2 } }], [{ owner: 'b', units: { galleon: 1 } }], false);
  assert.equal((svg.match(/stroke="#b9d5d6"/g) || []).length, 3);
});
