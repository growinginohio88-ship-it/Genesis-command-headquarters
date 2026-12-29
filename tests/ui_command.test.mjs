// COMMAND UI: one map of pages, old addresses that still work, an honest market and a systems map that tells the truth.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const base = '../honor-of-empires/web/src/';
const { SECTIONS, routePage, fillsWindow, scrollsWhole } = await import(base + 'ui/ui_map.js');
const { NODES, LINKS } = await import(base + 'ui/systems_map.js');
const { goldFlow, storesOf, deskFor, mostAllowed } = await import(base + 'ui/economy_pages.js');
const { partName } = await import(base + 'ui/page_fit.js');
const { pageHelpFor } = await import(base + 'ui/page_help.js');
const { historicalRealms } = await import(base + 'sim/world.js');
const { Session, previewWorld } = await import(base + 'sim/session.js');
const { realmYield, peopleOf, nationStability } = await import(base + 'sim/effects.js');
const { stabilityBreakdown, taxEffects } = await import(base + 'sim/administration.js');
const { corruptionPressure } = await import(base + 'sim/corruption.js');
const { civPace } = await import(base + 'sim/util.js');
const src = readFileSync(new URL('../honor-of-empires/web/src/ui/game_ui.js', import.meta.url), 'utf8');

const nation = historicalRealms('modern')[0];
const settings = { startEra: 'modern', placement: 'Realistic', selectedNationId: nation.id, people: nation.people, seed: 7, aiDensity: 'Medium', difficulty: 'Classic', startingResources: 'Standard' };
const pv = previewWorld(settings);
const session = Session.newGame({ settings, people: settings.people, playerName: nation.name, homelandId: nation.capitalId, seed: pv.seed, world: pv.world });
const pid = session.playerId, fresh = () => structuredClone(session.state), mine = s => Object.values(s.territories).filter(t => t.owner === pid);
const gold = s => realmYield(s, pid).gold, net = s => { const y = realmYield(s, pid); return y.gold - y.upkeepGold; }, food = s => { const y = realmYield(s, pid); return y.food - y.foodUse - y.upkeepFood; };
const corrupt = s => corruptionPressure(s, pid).rows.reduce((a, r) => a + r.value, 0);

test('six sections; every page has a guide and no page belongs to two sections', () => {
  assert.deepEqual(SECTIONS.map(s => s.id), ['realm', 'economy', 'military', 'cities', 'research', 'diplomacy']);
  const all = SECTIONS.flatMap(s => s.pages.map(p => s.id + ':' + p)); assert.equal(new Set(all).size, all.length);
  for (const key of all) { const [panel, tab] = key.split(':'); assert.ok(pageHelpFor(panel, { [panel]: tab }), 'no guide for ' + key); }
  assert.ok(pageHelpFor('systems'));
});
test('addresses from before the reorganization lead to the new pages', () => {
  assert.deepEqual(routePage('realm', 'doomsday'), ['diplomacy', 'doomsday']); assert.deepEqual(routePage('realm', 'space'), ['realm', 'colonies']);
  assert.deepEqual(routePage('realm', 'ideology'), ['realm', 'faith']); assert.deepEqual(routePage('realm', 'decisions'), ['realm', 'laws']);
  assert.deepEqual(routePage('military', 'air'), ['military', 'air']); assert.ok(fillsWindow('economy', 'market')); assert.ok(!fillsWindow('economy', 'taxes'));
});
test('the Council, the technology tree and the other large pictures keep their own layout and scroll', () => {
  for (const [p, t] of [['realm', 'council'], ['research', 'modern'], ['realm', 'path'], ['era-map', null], ['news', 'front']]) assert.ok(scrollsWhole(p, t), p); assert.ok(!scrollsWhole('realm', 'laws'));
});
test('part names drop counts and stay short', () => {
  assert.equal(partName('LAWS · 7/15 IN FORCE ?'), 'LAWS'); assert.equal(partName('ARMIES (28)'), 'ARMIES'); assert.ok(partName('A VERY LONG HEADING THAT WOULD NEVER FIT').length <= 26);
});
test('the ledger no longer sells, and the market has one place', () => {
  assert.doesNotMatch(src, /phase7MarketDetails/); assert.match(src, /economyHtml\(this, tab/);
});
test('gold in minus gold out is the change in the resource bar', () => {
  const s = fresh(), f = goldFlow(s, pid), sum = list => list.reduce((n, [, v]) => n + v, 0);
  assert.ok(Math.abs(sum(f.in) - sum(f.out) - net(s) * civPace(s, pid)) < 0.01); assert.ok(f.in.concat(f.out).every(([, v]) => v >= -0.01));
});
test('the desk never offers more than the rules allow', () => {
  const s = fresh(); for (const x of storesOf(s, pid)) { const d = deskFor(s, pid, x.id, []); for (const mode of d.modes) { const step = d.step(mode), n = mostAllowed(d, mode);
    if (n) assert.equal(d.quote(mode, n).ok, true, x.id + ' ' + mode); if (n < d.max(mode)) assert.equal(d.quote(mode, n + step).ok, false, x.id + ' ' + mode); } }
});
test('systems map: links join known systems and appear once', () => {
  const ids = new Set(NODES.map(n => n.id)); for (const l of LINKS) { assert.ok(ids.has(l.from) && ids.has(l.to), l.from + '>' + l.to); assert.ok(l.text && l.rule && Math.abs(l.sign) === 1); }
  assert.equal(new Set(LINKS.map(l => l.from + l.to)).size, LINKS.length);
  for (const id of ids) assert.ok(LINKS.some(l => l.from === id || l.to === id), id + ' stands alone');
});
/** push the cause, read the effect: [change of the state, measure]. */
const PROOF = {
  'people>gold': [s => mine(s).forEach(t => { t.pop *= 1.3; }), gold], 'people>research': [s => mine(s).forEach(t => { t.pop *= 1.3; }), s => realmYield(s, pid).research],
  'people>army': [s => mine(s).forEach(t => { t.pop *= 1.3; }), s => realmYield(s, pid).manpower], 'people>food': [s => mine(s).forEach(t => { t.pop *= 1.3; }), s => -realmYield(s, pid).foodUse],
  'land>people': [s => { const t = Object.values(s.territories).find(t => t.owner !== pid && t.pop > 0); t.owner = pid; }, s => peopleOf(s, pid)],
  'land>corruption': [s => Object.values(s.territories).filter(t => t.owner !== pid).slice(0, 80).forEach(t => { t.owner = pid; t.integration = 100; }), corrupt],
  'land>stability': [s => Object.values(s.territories).filter(t => t.owner !== pid).slice(0, 200).forEach(t => { t.owner = pid; t.integration = 100; }), s => -stabilityBreakdown(s, pid).admin.penalty],
  'taxes>gold': [s => { s.civilizations[pid].taxRate = 70; }, gold], 'taxes>stability': [s => { s.civilizations[pid].taxRate = 95; }, s => stabilityBreakdown(s, pid).raw],
  'taxes>people': [s => { s.civilizations[pid].taxRate = 95; }, s => taxEffects(s, pid).growthPct], 'taxes>corruption': [s => { s.civilizations[pid].taxRate = 90; }, corrupt],
  'trade>gold': [s => { s.trade ??= {}; s.trade.routes = { q: { a: pid, b: 'x', value: 50, kind: 'land', path: [] } }; }, gold],
  'trade>influence': [s => { s.diplomacy = { ...s.diplomacy, [[pid, Object.keys(s.civilizations).find(x => x !== pid && !s.diplomacy[[pid, x].sort().join('|')]?.trade && s.diplomacy[[pid, x].sort().join('|')]?.status !== 'alliance')].sort().join('|')]: { status: 'peace', trade: true } }; }, s => realmYield(s, pid).influence],
  'prices>gold': [s => { s.civilizations[pid].inflation = 30; }, gold], 'prices>corruption': [s => { s.civilizations[pid].inflation = 30; }, corrupt],
  'stability>influence': [s => { s.civilizations[pid].stability = 90; }, s => realmYield(s, pid).influence, s => { s.civilizations[pid].stability = 70; }],
  'stability>gold': [s => { s.civilizations[pid].stability = 70; }, gold, s => { s.civilizations[pid].stability = 5; }], 'stability>research': [s => { s.civilizations[pid].stability = 70; }, s => realmYield(s, pid).research, s => { s.civilizations[pid].stability = 5; }],
  'stability>corruption': [s => { s.civilizations[pid].stability = 70; }, corrupt, s => { s.civilizations[pid].stability = 20; }],
  'corruption>gold': [s => { s.civilizations[pid].corruption = { level: 60 }; }, gold], 'corruption>research': [s => { s.civilizations[pid].corruption = { level: 60 }; }, s => realmYield(s, pid).research],
  'corruption>influence': [s => { s.civilizations[pid].corruption = { level: 60 }; }, s => realmYield(s, pid).influence], 'corruption>stability': [s => { s.civilizations[pid].corruption = { level: 60 }; }, s => stabilityBreakdown(s, pid).raw],
  'corruption>army': [s => { s.civilizations[pid].corruption = { level: 60 }; }, s => { const y = realmYield(s, pid); return (y.servicesGold || 0) - y.upkeepGold; }],
  'faith>gold': [s => { const c = s.civilizations[pid]; c.faith ||= 'catholicism'; c.taxes = { ...(c.taxes || {}), church: 60 }; }, s => realmYield(s, pid).tithe, s => { const c = s.civilizations[pid]; c.faith ||= 'catholicism'; c.taxes = { ...(c.taxes || {}), church: 0 }; }],
  'army>gold': [s => { const a = Object.values(s.armies).find(a => a.owner === pid); for (const u in a.units) a.units[u] *= 5; }, net], 'army>food': [s => { const a = Object.values(s.armies).find(a => a.owner === pid); for (const u in a.units) a.units[u] *= 5; }, food],
  'war>stability': [s => { const foe = Object.keys(s.civilizations).find(c => c !== pid); s.diplomacy = { ...s.diplomacy, [[pid, foe].sort().join('|')]: { status: 'war' } }; }, s => stabilityBreakdown(s, pid).raw],
  'war>gold': [s => { s.civilizations[pid].warExhaustion = 80; }, gold], 'war>corruption': [s => { s.civilizations[pid].warExhaustion = 80; }, corrupt],
};
for (const [key, [push, read, start]] of Object.entries(PROOF)) test('systems map tells the truth: ' + key, () => {
  const [from, to] = key.split('>'), link = LINKS.find(l => l.from === from && l.to === to); assert.ok(link, 'link missing');
  const a = fresh(), b = fresh(); start?.(a); start?.(b); push(b); const before = read(a), after = read(b);
  assert.ok((after - before) * link.sign > 0, `${key}: ${before} → ${after}, the map says ${link.sign > 0 ? 'up' : 'down'}`);
});
