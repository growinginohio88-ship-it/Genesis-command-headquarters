// The siege war mode (CEO, 22 Dec 2026): one painted scene, orders given on the ground, real numbers, every age.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
import { siegeOutlook, stormOutlook, siegeTurn } from '../honor-of-empires/web/src/sim/systems.js';
import { SIEGE_WORKS, SIEGE_ANSWERS } from '../honor-of-empires/web/src/data/siege_works.js';
import { ERAS } from '../honor-of-empires/web/src/data/rules.js';
import { siegeModel, siteCardHtml, raceHtml, siegeScreenHtml, siegeDiary, reliefOptions, siegeCityPath, siegeCampPath, sitePicture } from '../honor-of-empires/web/src/ui/siege_mode.js';
import { siegeSceneSvg, siegeLayout, SCENE_H } from '../honor-of-empires/web/src/ui/siege_field.js';

console.warn = () => {};
const WEB = new URL('../honor-of-empires/web/', import.meta.url), file = (p) => existsSync(new URL(p.replace(/^\.\//, ''), WEB));
function siege(era, match, { units, techs = [], wall = 100, works = {}, attack = true, garrison = { militia: 4 } }) {
  const nat = historicalRealms(era).find(n => match.test(n.name)); assert.ok(nat, `${match}`);
  const settings = { startEra: era, difficulty: 'normal', aiDensity: 'Low', placement: 'Realistic', selectedNationId: nat.id, eventsMode: 'Standard' }, { world, eligible, seed } = previewWorld({ ...settings, seed: 11 });
  const S = Session.newGame({ settings, people: world.selectedPeople, playerName: nat.name, homelandId: eligible[0], seed, world }), st = S.state, me = st.playerCivilizationId;
  const foe = Object.values(st.civilizations).find(c => c.alive && c.id !== me && !c.isTribe && c.capitalId && st.cities[c.capitalId]).id, by = attack ? me : foe, tid = st.civilizations[attack ? foe : me].capitalId;
  S.commitImmediate(d => {
    d.diplomacy[[me, foe].sort().join('|')] = { status: 'war', opinion: -100, since: 0 }; Object.assign(d.resources[me], { gold: 5000, wood: 5000, stone: 5000 });
    for (const id of [me, foe]) d.research[id].known.push(...techs.filter(t => !d.research[id].known.includes(t)));
    const src = Object.values(d.armies)[0]; for (const k of Object.keys(d.armies)) if (d.armies[k].territoryId === tid || attack && d.armies[k].owner === foe) delete d.armies[k];
    d.armies['army-s'] = { ...structuredClone(src), id: 'army-s', owner: by, name: 'First Army', territoryId: tid, units, hp: {}, xp: {}, generalId: null, juniorIds: [], order: { stance: 'attack', targetId: tid, fate: 'occupy' }, morale: 85 };
    Object.assign(d.cities[tid], { walls: 2, wallHp: wall, foodStore: 60, garrison, siege: { by, turns: 3, walled: true, fate: 'occupy', works } }); return { ok: true };
  });
  const probe = (o) => validateOrder({ orderId: 'probe', civId: me, expectedTurn: S.state.turn, ...o }, S.state, S.pending);
  return { S, me, foe, tid, probe, model: () => siegeModel(S.state, tid, me, { pending: S.pending, probe }) };
}
const MEDIEVAL = { units: { trebuchet: 4, men_at_arms: 8 }, techs: ['siege_craft', 'siege_engines'] };

test('the besieger sees every open work as a place, with what it would change', () => {
  const g = siege('medieval', /England/, MEDIEVAL), m = g.model();
  assert.ok(m.attacking && m.sites.length); const mine = m.sites.find(x => x.id === 'breach');
  assert.equal(mine.state, 'open'); assert.equal(mine.why, ''); assert.match(mine.changes.join(), /Walls fall in \d+ phases → <b>\d+ phases?<\/b>/);
  const card = siteCardHtml(mine); assert.match(card, /data-siege-work=/); assert.match(card, /gold/);
  assert.ok(m.sites.every(x => x.kind === 'work')); assert.match(raceHtml(m), /data-siege-plan="starve"/);
});

test('an ordered work is counted at once, can be called off and stands after the turn', async () => {
  const g = siege('medieval', /England/, MEDIEVAL), before = g.model(); assert.ok(g.S.order(before.sites.find(x => x.id === 'breach').order).accepted);
  const m = g.model(), x = m.sites.find(q => q.id === 'breach');
  assert.equal(x.state, 'ordered'); assert.ok(m.out.wallTurns < before.out.wallTurns, 'the race answers to the order'); assert.match(siteCardHtml(x), new RegExp(`data-siege-undo="${x.orderId}"`));
  assert.equal(siegeOutlook(g.S.state, g.tid).wallTurns, before.now.wallTurns, 'looking changes nothing'); assert.ok(!g.S.state.cities[g.tid].siege.works?.breach);
  await g.S.endTurn(); const after = g.model(); if (after) assert.equal(after.sites.find(q => q.id === 'breach').state, 'built');
});

test('the defender sees the enemy works, the answers and the armies that could come', () => {
  const g = siege('renaissance', /France/, { units: { cannon: 4, musketeers: 10 }, techs: ['ballistics', 'fortification', 'bastion_forts', 'siege_engines'], attack: false, wall: 50, works: { breach: 3 } }), m = g.model();
  assert.ok(!m.attacking && !m.canPlan); assert.equal(m.sites.find(x => x.id === 'breach').kind, 'enemy'); assert.doesNotMatch(siteCardHtml(m.sites.find(x => x.id === 'breach')), /data-siege-work/);
  const repair = m.sites.find(x => x.id === 'repair'); assert.ok(repair && repair.kind === 'answer'); assert.match(repair.changes[0], /Walls 50% → <b>\d+%/);
  const help = reliefOptions(g.S.state, g.tid, g.me, g.probe); assert.ok(help.length); assert.ok(help.every(x => x.turns >= 1 && (x.order || x.why)));
  assert.equal(siegeModel(g.S.state, g.tid, 'nobody', {}), null, 'nobody else commands this siege');
});

test('the odds of a storm rise with a breach, storm works and a bigger army, and match what a storm does', () => {
  const at = (o) => { const g = siege('medieval', /England/, { ...MEDIEVAL, garrison: { men_at_arms: 5, longbowmen: 3 }, ...o }); return stormOutlook(g.S.state, g.tid); };
  const base = at({}), breached = at({ wall: 0 }), works = at({ works: { storm: 2 } }), big = at({ units: { trebuchet: 4, men_at_arms: 40 } });
  for (const x of [base, breached, works, big]) assert.ok(x.chance >= 0 && x.chance <= 1 && x.winLoss > 0 && x.failLoss > x.winLoss);
  assert.ok(breached.chance >= base.chance && works.chance >= base.chance && big.chance >= base.chance); assert.ok(big.chance > base.chance || base.chance === 1);
  // the odds on the screen are the share of rolls that win: fight the storm at every roll and count
  for (const men of [1, 8, 10, 12, 14, 60]) {
    const g = siege('medieval', /England/, { ...MEDIEVAL, units: { men_at_arms: men }, garrison: { men_at_arms: 5, longbowmen: 3 } }), shown = stormOutlook(g.S.state, g.tid).chance; let won = 0;
    for (let i = 0; i < 40; i++) {
      const s = structuredClone(g.S.state), a = s.armies['army-s']; a.order.assault = true;
      siegeTurn(s, s.territories[g.tid], s.cities[g.tid], [a], { range: (lo, hi) => lo + (hi - lo) * (i + 0.5) / 40, chance: () => false, int: () => 0, next: () => 0.5, pick: (l) => l[0] }); if (s.territories[g.tid].owner === g.me) won++;
    }
    assert.ok(Math.abs(won / 40 - shown) < 0.03, `${men} units: shown ${shown}, won ${won} of 40`);
  }
});

test('every work is drawn in every age, with art that exists', () => {
  const g = siegeLayout(1.6, null), eras = ['iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
  for (const line of [...SIEGE_WORKS, ...SIEGE_ANSWERS]) line.ages.forEach((_, i) => {
    assert.ok(file(sitePicture(line.id, i + 1)), `${line.id} ${i + 1} has a painting`);
    for (const state of ['open', 'ordered', 'built']) {
      const svg = siegeSceneSvg({ terrain: 'plains', era: eras[Math.min(i, 5)], defenderEra: eras[Math.min(i, 5)], wall: 40, works: [{ id: line.id, tier: i + 1, state }], engines: [], troops: [], garrison: [], art: {}, animate: state === 'built' }, g);
      assert.doesNotMatch(svg, /NaN|undefined|null/); for (const [, src] of svg.matchAll(/href="(\.\/src\/[^"]+)"/g)) assert.ok(file(src), src);
      if (state === 'open') assert.match(svg, /sg-ghost/);
    }
  });
});

test('all terrains have ground, and both sides of the walls fit on a phone and on a monitor', () => {
  for (const terrain of ['plains', 'woodland', 'desert', 'mountains', 'jungle', 'arctic']) { const svg = siegeSceneSvg({ terrain, era: 'medieval', defenderEra: 'medieval', wall: 0, works: [], engines: [], troops: [{ id: 'men_at_arms', role: 'infantry' }], garrison: [], art: {} }, siegeLayout(1, null)); for (const [, src] of svg.matchAll(/href="(\.\/src\/[^"]+)"/g)) assert.ok(file(src), src); }
  for (const [aspect, o] of [[0.6, { top: 0.2 }], [1.6, {}], [2.2, { sides: 0.35, low: true }], [3, {}]]) { const g = siegeLayout(aspect, null, o); for (const id of ['breach', 'storm', 'fire', 'ring', 'gate', 'repair', 'sally', 'camp']) { assert.ok(g[id].x > 0 && g[id].x < g.W, `${id} at ${aspect}`); assert.ok(g[id].y > 0 && g[id].y < SCENE_H, `${id} at ${aspect}`); } }
});

test('city and camp pictures exist for every nation and age, and sea or snow stay where they belong', () => {
  for (const era of ERAS.map(e => e.id)) for (const n of historicalRealms(era).slice(0, 40)) for (const tid of ['1462']) {
    const civ = { id: 'x', eraId: era, cultureId: n.cultureId, people: n.people, capitalId: n.capitalId || tid }, s = { civilizations: { x: civ } }, m = { tid: civ.capitalId, t: { owner: 'x' }, siege: { by: 'x' }, city: { level: 3 }, walled: true };
    const city = siegeCityPath(s, m), camp = siegeCampPath(s, m); assert.ok(file(city), city); assert.ok(file(camp), camp); assert.doesNotMatch(city, /coastal|\/arctic/);
  }
});

test('the screen opens with its technology only, tells the story and is wired into the game', () => {
  const g = siege('bronze', /Egypt/, { units: { spearmen: 6 }, wall: 80 }), m = g.model(); assert.ok(m); g.S.commitImmediate(d => { d.research[g.me].known = d.research[g.me].known.filter(t => !SIEGE_WORKS.some(l => l.ages.some(a => a.tech === t))); return { ok: true }; });
  assert.deepEqual(g.model().sites, [], 'no works before their technology'); assert.ok(!g.model().canPlan); assert.match(siegeScreenHtml(g.S.state, m), /data-siege-scene/); assert.ok(Array.isArray(siegeDiary(g.S.state, m)));
  const ui = readFileSync(new URL('src/ui/game_ui.js', WEB), 'utf8'), html = readFileSync(new URL('index.html', WEB), 'utf8');
  assert.match(ui, /openSiegeDeck\(tid\) \{ return openSiegeMode\(this, tid\); \}/); assert.match(ui, /this\.siegeMode\?\.afterTurn\(\)/); assert.match(html, /siege_mode\.css/);
});

test('the diary counts the turns of the siege, like the header', async () => {
  const g = siege('iron', /Roman Republic/, { units: { battering_ram: 4, legionaries: 8 }, techs: ['siege_craft'] });
  g.S.commitImmediate(d => {
    delete d.cities[g.tid].siege; d.cities[g.tid].garrison = { militia: 12 };
    for (const t of Object.values(d.territories)) if (t.owner === g.foe && t.id !== g.tid && d.cities[t.id]) d.cities[t.id].garrison = {};
    Object.assign(d.resources[g.foe], { manpower: 0, gold: 0, food: 50, wood: 0, stone: 0 }); return { ok: true };   // nobody comes to relieve the city
  });
  for (let turn = 1; turn <= 3; turn++) {
    await g.S.endTurn(); const m = g.model(); assert.equal(m?.siege.turns, turn);
    const first = siegeDiary(g.S.state, m).at(-1); assert.match(first.text, /lays siege to/); assert.equal(first.turn, 1, `after turn ${turn}`);
  }
});
