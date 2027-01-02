// CEO, 27 December 2026: peace limited only by war score, victory at the end of history, realistic openings,
// war easy to declare, one set of map buttons, and 2026 as the only modern date.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const W = '../honor-of-empires/web/src/';
const { historicalRealms, historicalStartYear } = await import(W + 'sim/world.js');
const { Session, previewWorld } = await import(W + 'sim/session.js');
const { evaluateVictoryProgress, WORLD_CONQUEST_PCT } = await import(W + 'sim/victory.js');
const { realmYield } = await import(W + 'sim/effects.js');
const { toSigned, pairKey } = await import(W + 'sim/util.js');
const { settlementFor, peaceBudget } = await import(W + 'sim/peace.js').then(m => ({ ...m, peaceBudget: m.peaceBudget }));
const { OPENING_TIES } = await import(W + 'data/opening_ties.js');
const { defendersOf } = await import(W + 'sim/opening_ties.js');
const { TECHS } = await import(W + 'data/rules.js');
const { TECH_YEAR: TECH_DATES } = await import(W + 'data/tech_dates.js');
const { terr } = await import(W + 'sim/world.js');
const read = f => readFileSync(new URL(W + f, import.meta.url), 'utf8');
const cache = {};
const start = (era, name = null) => cache[era + name] ??= (() => {
  const l = historicalRealms(era), n = l.find(x => x.name === name) || l.filter(x => !x.otherCentury && x.power >= 1)[0], settings = { seed: 9, aiDensity: 'Medium', nationSize: 'Historical', placement: 'Realistic', startEra: era, selectedNationId: n.id, people: n.people, difficulty: 'Classic' }, p = previewWorld(settings);
  return Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world });
})();
const ERAS = ['bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern'];

test('every nation of every dated start can pay its way and feed itself', () => {
  for (const era of ERAS) { const st = start(era).state; for (const c of Object.values(st.civilizations)) if (!c.isTribe) { const y = realmYield(st, c.id); assert.ok(y.gold >= y.upkeepGold, `${era} ${c.displayName}: ${y.gold} income, ${y.upkeepGold} upkeep`); assert.ok(st.resources[c.id].gold >= 0 && st.resources[c.id].food >= 0); } }
});
test('no nation has won, or is close to winning, when a campaign opens', () => {
  for (const era of ERAS) { const st = start(era).state; for (const c of Object.values(st.civilizations)) { const v = evaluateVictoryProgress(st, c.id); assert.equal(v.achieved, null, c.displayName); for (const p of v.paths) assert.ok(p.pct <= 20, `${era} ${c.displayName} ${p.name} ${p.pct}%`); } }
});
test('before the Modern era only the conquest of most of the Earth wins', () => {
  const st = structuredClone(start('medieval').state), me = st.playerCivilizationId, all = Object.values(st.territories), first = all.map(t => t.owner), won = n => { all.forEach((t, i) => { t.owner = i < n ? me : first[i]; }); /* the rest of the world keeps its own land: handing it all to one rival would make him a real contender */ return evaluateVictoryProgress(st, me).paths.find(p => p.id === 'domination').won; };
  assert.equal(won(Math.floor(all.length * .6)), false, '60% of the world is not enough in 1200'); assert.equal(won(Math.ceil(all.length * WORLD_CONQUEST_PCT / 100) + 1), true);
  st.resources[me].influence = 9999; st.wonders = { built: Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['w' + i, { owner: me, turn: 5 }])) }; all.forEach((t, i) => { t.owner = i < 50 ? me : t.owner; });
  won(50); for (const id of ['cultural', 'diplomatic', 'exodus']) assert.equal(evaluateVictoryProgress(st, me).paths.find(p => p.id === id).won, false, id);
});
test('a peace settlement has no limit on lands but the war score', () => {
  const src = read('sim/peace.js'); assert.doesNotMatch(src, /Math\.min\(200/);
  const st = structuredClone(start('modern', 'United States').state), me = st.playerCivilizationId, foe = Object.values(st.civilizations).find(c => c.displayName === 'Canada').id;
  const lands = Object.values(st.territories).filter(t => t.owner === foe).length, rel = st.diplomacy[pairKey(me, foe)] = { ...st.diplomacy[pairKey(me, foe)], status: 'war', since: 0, warScore: { [me]: 5000, [foe]: 0 } };
  st.turn = 40; assert.equal(settlementFor(st, me, foe, terr).annex.length, lands, 'a crushing war can take everything'); rel.warScore[me] = 12; assert.ok(settlementFor(st, me, foe, terr).annex.length < lands / 3, 'a small lead takes little');
});
test('2026 is the only modern date and no screen offers 2000', () => {
  assert.equal(historicalStartYear('modern'), 2026); assert.equal(toSigned(start('modern').state.calendar), 2026);
  assert.doesNotMatch(readFileSync(new URL('../honor-of-empires/web/index.html', import.meta.url), 'utf8'), /AD 2000|era-years/);
});
test('the pacts and quarrels of each age name real nations of the map, and allies stand together', () => {
  for (const [era, t] of Object.entries(OPENING_TIES)) { const names = new Set(historicalRealms(era).map(r => r.name)), used = [...(t.pacts || []).filter(p => p.members !== '*').flatMap(p => p.members.split('|')), ...(t.allies || '').split('|').flatMap(r => r.split('+')), ...(t.hostile || '').split('|').flatMap(r => r.slice(0, r.lastIndexOf(' ')).split('+'))]; for (const n of used) assert.ok(names.has(n), `${era}: ${n}`); }
  const st = start('modern', 'United States').state, id = n => Object.values(st.civilizations).find(c => c.displayName === n).id;
  assert.ok(defendersOf(st, id('Republic of Poland'), id('Russian Federation')).length >= 28, 'NATO answers together'); assert.ok(defendersOf(st, id('Japan'), id('North Korea')).includes(st.playerCivilizationId)); assert.equal(defendersOf(st, id('Mongolia'), id('Russian Federation')).length, 0);
});
test('no technology is dated before the one it needs', () => {
  for (const t of TECHS) for (const p of [t.requires, ...(t.prereqs || [])].flat().filter(x => typeof x === 'string')) if (TECH_DATES[t.id] != null && TECH_DATES[p] != null) assert.ok(TECH_DATES[t.id] >= TECH_DATES[p], `${t.id} ${TECH_DATES[t.id]} before ${p} ${TECH_DATES[p]}`);
});
test('an established nation opens with its ruler seated; no empty throne', async () => {
  const S = start('industrial', 'British Empire'), me = S.state.playerCivilizationId; await S.endTurn(); await S.endTurn();
  assert.ok(S.state.governance[me].ruler?.name); assert.equal(S.state.governance[me].court, undefined);
  const canada = Object.values(S.state.civilizations).find(c => /Canada/.test(c.displayName)); assert.equal(S.state.diplomacy[pairKey(me, canada.id)].overlord, me, 'Canada does not leave the Empire in its first month');
});
test('armies, fleets and cities share one set of map buttons, the same in every era', async () => {
  const m = read('ui/map_buttons.js'); assert.doesNotMatch(m, /eraId/); const g = read('ui/game_ui.js'); assert.match(g, /map_buttons\.js/);
  assert.match(read('ui/war_table.js'), /warButton|declare-war/);
});
