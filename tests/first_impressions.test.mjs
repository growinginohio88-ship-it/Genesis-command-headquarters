/** First impressions: a homeland near home, faces that do not repeat, words that can be read and an honest footer. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { rankHomelands, landScore } from '../honor-of-empires/web/src/sim/founding.js';
import { terr, historicalNationAnchor, geoDistanceDegrees } from '../honor-of-empires/web/src/sim/world.js';
import { eraNations } from '../honor-of-empires/web/src/ui/nation_selection.js';
import { assignPortrait, portraitDescriptor, migratePortraits, PORTRAIT_ERAS } from '../honor-of-empires/web/src/data/portrait_library.js';
import { BUILD_INFO } from '../honor-of-empires/web/src/ui/build_info.js';
const ui = 'honor-of-empires/web/src/ui/';

test('every named Ancient realm is sent to a land near its real home', () => {
  for (const n of eraNations('ancient', 'Historical')) {
    const pv = previewWorld({ seed: 1, startEra: 'ancient', people: n.people, selectedNationId: n.id, nationSize: 'Single', placement: 'Historical', deferHomeland: true }), home = historicalNationAnchor(n), far = id => geoDistanceDegrees(terr(id).lon, terr(id).lat, ...home);
    const { ranked, count, near } = rankHomelands(pv.eligible, n); assert.ok(near); assert.equal(new Set(ranked).size, pv.eligible.length);
    const nearest = Math.min(...pv.eligible.map(far)); for (const id of ranked.slice(0, count)) assert.ok(far(id) <= Math.max(6, nearest + 3), `${n.name}: ${terr(id).name}`);
  }
});
test('a founding people, or random placement, still has the best land on Earth', () => {
  const ids = previewWorld({ seed: 1, startEra: 'ancient', people: 'Plains People', nationSize: 'Single', placement: 'Historical', deferHomeland: true }).eligible, best = Math.max(...ids.map(landScore));
  const n = eraNations('ancient', 'Historical').find(n => n.people === 'Plains People'); for (const r of [rankHomelands(ids), rankHomelands(ids, n, 'Random')]) { assert.equal(r.near, false); assert.equal(landScore(r.ranked[0]), best); }
});
test('a small pool borrows new faces from the ages next door before any face is shown twice, and keeps them', () => {
  for (const [folk, culture] of [['mongol', 'steppe'], ['burmese', 'indic'], ['sinhala', 'indic']]) for (const era of PORTRAIT_ERAS) {
    const civ = { eraId: era, cultureId: culture }, living = [];
    for (let i = 0; i < 20; i++) { const g = { id: 'p' + i, civId: 'n', cultureId: culture, folk, alive: true, portraitPresentation: 'male' }; assignPortrait(g, civ, living); living.push(g); }
    assert.ok(new Set(living.map(g => g.portraitId)).size >= 14, folk + ' ' + era);
    for (const g of living) assert.ok(portraitDescriptor(g, { ...civ, eraId: 'future' }).src.includes(g.portraitId));
    const state = { civilizations: { n: civ }, greatPeople: Object.fromEntries(living.map(g => [g.id, { ...g }])), facesSettled: true }; migratePortraits(state);
    for (const g of living) assert.equal(state.greatPeople[g.id].portraitId, g.portraitId);
  }
});
test('no style asks for words under 10 pixels, except the bottom bar on the narrowest phones', () => {
  const small = []; for (const f of readdirSync(ui).filter(f => f.endsWith('.css'))) for (const m of readFileSync(ui + f, 'utf8').matchAll(/font(?:-size)?: ?(?:italic )?(?:bold |\d{3} )?(?:clamp\()?(\d(?:\.\d+)?)px/g)) if (+m[1] >= 5 && +m[1] < 10) small.push(f + ' ' + m[0]);
  assert.deepEqual(small, ['final_polish.css font-size:9.4px']);
});
test('the footer names the version, not a development source', () => { assert.match(BUILD_INFO.label, /^Version 1\.1/); assert.doesNotMatch(BUILD_INFO.label, /development/); });
