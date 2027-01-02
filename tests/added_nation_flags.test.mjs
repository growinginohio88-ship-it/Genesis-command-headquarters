/** All 80 added nations and the Future State of Israel the CEO asked for (RC-03) stay playable, and none of them flies the plain crown or a bare geometric mark any more. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER } from '../honor-of-empires/web/src/data/roster.js';
import { flagSvg } from '../honor-of-empires/web/src/ui/art.js';
import { eraNations } from '../honor-of-empires/web/src/ui/nation_selection.js';
const added = ROSTER.filter(n => n.id.startsWith('nat_add_')), inner = n => flagSvg(n).replace(/title="[^"]*"/, '');
test('the 81 added nations can all be chosen', () => {
  assert.equal(added.length, 81); for (const n of added) assert.ok(eraNations(n.era, 'Historical').some(x => x.id === n.id), n.name);
});
test('every one has a flag that no other nation of its age shares, drawn without errors', () => {
  const PLAIN = ['M11 16 L12.5 9', '18,6 24,12 18,18', 'M8 16 L18 7.5', 'r="4.5" fill="none"'];
  for (const n of added) { const f = inner(n); for (const p of PLAIN) assert.ok(!f.includes(p), n.name); assert.doesNotMatch(f, /NaN|undefined/, n.name); for (const o of ROSTER) if (o !== n && o.era === n.era) assert.notEqual(inner(o), f, `${n.name} and ${o.name}`); }
});
