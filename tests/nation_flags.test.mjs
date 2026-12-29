// Cities, armies and pages all show a nation's own flag: real ones where the state had one, never a bare colour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { flagSvg } from '../honor-of-empires/web/src/ui/art.js';
import { stateFlag, STATE_FLAG_IDS } from '../honor-of-empires/web/src/ui/state_flags.js';

const ERAS = ['bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const cloth = svg => svg.replace(/<defs>[\s\S]*?<\/defs>/g, '').replace(/title="[^"]*"/, '').replace(/url\(#[^)]*\)/g, '');
const civOf = r => ({ id: 'civ-x', displayName: r.name, historicalRealmId: r.id, rosterId: r.rosterId || null, cultureId: 'indic', proceduralRealm: true, color: { h: 200, s: 40, l: 40 }, flagDescription: r.flag || '' });

test('every recorded state flag belongs to a realm of the game and draws cleanly', () => {
  const ids = new Set([...ERAS.map(e => historicalRealms(e)), historicalRealms('modern', 1930)].flatMap(list => list.flatMap(r => [String(r.id).toLowerCase(), String(r.rosterId || '').toLowerCase()])));
  for (const id of STATE_FLAG_IDS) { assert.ok(ids.has(id), id); assert.doesNotMatch(stateFlag(id), /undefined|NaN/, id); assert.ok(stateFlag(id).length > 40, id); }
  assert.equal(stateFlag('realm_modern_atlantis'), ''); assert.equal(stateFlag('constructor'), ''); assert.equal(stateFlag('realm_modern_constructor'), '');
});
test('the countries of AD 2026 fly their real, different flags', () => {
  const realms = historicalRealms('modern'), seen = new Map();
  for (const r of realms) {
    const svg = flagSvg(civOf(r), 'sm'), key = cloth(svg); assert.doesNotMatch(svg, /undefined|NaN/, r.name);
    if (/^realm_/.test(r.id)) assert.ok(stateFlag(r.id), r.name + ' has its own flag');
    assert.ok(!seen.has(key), `${r.name} and ${seen.get(key)} share a flag`); seen.set(key, r.name);
  }
  assert.match(flagSvg(civOf(realms.find(r => r.name === 'Austria'))), /#ef3340/);
});
test('realms without a recorded flag get a banner of their culture, always the same one', () => {
  for (const era of ERAS) for (const r of historicalRealms(era)) {
    const a = flagSvg(civOf(r)), b = flagSvg(civOf(r)); assert.equal(a, b, r.name);
    assert.ok(/<image|<path|<polygon|<circle/.test(cloth(a)), r.name + ' shows more than a plain cloth');
  }
});
test('the map flies that flag over cities instead of a colored pennant', () => {
  const src = readFileSync(new URL('../honor-of-empires/web/src/ui/map_view.js', import.meta.url), 'utf8');
  assert.match(src, /drawCityFlag/); assert.doesNotMatch(src, /drawOwnershipFlag/);
  for (const m of src.matchAll(/fxFlags\.push\(\{([^\n]*)/g)) { assert.match(m[1], /flag:this\.nationFlag\(civ\)/); assert.doesNotMatch(m[1], /color:/); }
});
