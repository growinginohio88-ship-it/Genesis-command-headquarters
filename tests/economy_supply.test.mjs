/** Economy (30 December 2026): fuel, repairs, the market's stock, heritage and the campaign grade. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { strategicIncome, repairCost, unitCost, civMods } from '../honor-of-empires/web/src/sim/effects.js';
import { resolveStrategicEconomy } from '../honor-of-empires/web/src/sim/resource_flow.js';
import { reinforceArmiesFromManpower } from '../honor-of-empires/web/src/sim/military_xp.js';
import { marketSupply, MARKET_SUPPLY } from '../honor-of-empires/web/src/sim/warfare_24.js';
import { quoteStrategicPurchase, purchaseStrategic } from '../honor-of-empires/web/src/sim/resource_market.js';
import { transformationEffects, heritageForms } from '../honor-of-empires/web/src/sim/transform.js';
import { TRANSFORMATIONS } from '../honor-of-empires/web/src/data/transformations.js';
import { campaignGrade, evaluateVictoryProgress } from '../honor-of-empires/web/src/sim/victory.js';
import { depositsOf } from '../honor-of-empires/web/src/data/resources.js';
import { terr } from '../honor-of-empires/web/src/sim/world.js';

console.warn = () => {};
function game(startEra = 'modern') {
  const settings = { difficulty: 'Classic', aiDensity: 'Low', startEra, people: 'Desert People', nationSize: 'Multiple', placement: 'Historical', seed: 777 }, pv = previewWorld(settings);
  const S = Session.newGame({ settings, people: settings.people, playerName: 'Bench', homelandId: pv.eligible[0], seed: pv.seed, world: pv.world }); return { S, me: S.playerId, st: structuredClone(S.state) };
}
/** One nation without fuel of its own: no trade, no deposits, one factory that burns coal. */
function starving(stock = 0) {
  const { st, me } = game(), home = st.civilizations[me].capitalId; for (const r of Object.values(st.diplomacy)) r.trade = false;
  for (const t of Object.values(st.territories)) if (t.owner === me && depositsOf(terr(t.id)).includes('coal')) t.owner = null;
  for (const id of Object.keys(st.armies)) if (st.armies[id].owner === me) delete st.armies[id];
  for (const c of Object.values(st.cities)) if (st.territories[c.territoryId]?.owner === me) { c.garrison = {}; c.buildings = c.territoryId === home ? ['factory'] : []; }
  st.resources[me].coal = stock; st.civilizations[me].fuelContracts = false; return { st, me };
}

test('a works that stands idle for want of fuel burns none, and starts again when there is enough', () => {
  const { st, me } = starving(0), before = strategicIncome(st, me); assert.ok(before.burn.coal > 0); const need = before.burn.coal, own = before.income.coal || 0;
  assert.ok(own < need, 'the test needs a nation short of coal'); resolveStrategicEconomy(st); assert.ok(st.civilizations[me].shortages?.coal);
  const idle = strategicIncome(st, me); assert.equal(idle.burn.coal || 0, 0); assert.ok(Math.abs(idle.idle.coal - need) < 1e-9);
  resolveStrategicEconomy(st); assert.ok(st.civilizations[me].shortages?.coal, 'no demand is not the same as no shortage');
  st.resources[me].coal = need * 3; resolveStrategicEconomy(st); assert.equal(st.civilizations[me].shortages?.coal, undefined); assert.ok(strategicIncome(st, me).burn.coal > 0);
});
test('fuel contracts restart idle works, and never pay for more than the stores hold', () => {
  const { st, me } = starving(0); resolveStrategicEconomy(st); assert.ok(st.civilizations[me].shortages?.coal);
  st.civilizations[me].fuelContracts = true; st.resources[me].gold = 5000; resolveStrategicEconomy(st); assert.equal(st.civilizations[me].shortages, undefined); assert.ok(st.resources[me].gold < 5000);
  const big = starving(0); big.st.civilizations[big.me].fuelContracts = true; big.st.resources[big.me].gold = 1e6; const home = big.st.civilizations[big.me].capitalId; big.st.cities[home].buildings = Array(60).fill('factory');
  const cap = strategicIncome(big.st, big.me).cap.coal; resolveStrategicEconomy(big.st); const bought = big.st.marketPurchases?.[big.me]?.coal?.reduce((n, r) => n + r.qty, 0) || 0; assert.ok(bought <= cap, `${bought} bought for ${cap}`);
});
test('a new game buys missing fuel from the start', () => { const { S, me } = game(); assert.equal(S.state.civilizations[me].fuelContracts, true); });

test('merchants sell what other nations dig, not without end, and bring more after five turns', () => {
  const { st, me } = game(), first = marketSupply(st, me, 'coal'); assert.ok(first > MARKET_SUPPLY.base && first <= MARKET_SUPPLY.most);
  Object.assign(st.resources[me], { gold: 1e6, coal: 0 }); const q = Math.min(20, first); assert.equal(purchaseStrategic(st, me, 'coal', q).ok, true); assert.equal(marketSupply(st, me, 'coal'), first - q);
  st.turn += 5; assert.equal(marketSupply(st, me, 'coal'), first);
  const alone = game().st; for (const t of Object.values(alone.territories)) if (t.owner !== me) t.owner = null;
  assert.equal(marketSupply(alone, me, 'oil'), MARKET_SUPPLY.base); alone.resources[me].gold = 1e6; alone.resources[me].oil = 0;
  assert.match(quoteStrategicPurchase(alone, me, 'oil', MARKET_SUPPLY.base + 1).reason, /only 10 more/); assert.equal(purchaseStrategic(alone, me, 'oil', 10).ok, true); assert.match(purchaseStrategic(alone, me, 'oil', 1).reason, /No merchant/);
});

test('tanks and ships are mended with gold and steel, foot soldiers with recruits alone', () => {
  const { st, me } = game(), home = st.civilizations[me].capitalId, src = Object.values(st.armies)[0]; assert.equal(repairCost(st, me, 'warriors'), null);
  for (const u of ['armored_division', 'ironclad', 'fighter_wing']) { const c = repairCost(st, me, u); assert.ok(c.gold > 0 && c.iron > 0, u); assert.ok(c.gold < unitCost(st, me, u).gold); }
  const run = (u, purse) => { const s = structuredClone(st); s.armies = { x: { ...structuredClone(src), id: 'x', owner: me, territoryId: home, units: { [u]: 10 }, hp: { [u]: 0.5 }, xp: {}, order: null } }; for (const c of Object.values(s.cities)) delete c.garrisonHp; Object.assign(s.resources[me], { manpower: 5000, gold: 9000, stone: 9000, iron: 900, oil: 900, ...purse }); const was = { ...s.resources[me] }; reinforceArmiesFromManpower(s, () => 1000, () => 0, (id, x) => repairCost(s, id, x)); return { hp: s.armies.x.hp[u], was, now: s.resources[me] }; };
  const tank = run('armored_division', {}), bill = repairCost(st, me, 'armored_division'), mended = (tank.hp - 0.5) * 10; assert.ok(mended > 0); assert.ok(Math.abs(tank.was.gold - tank.now.gold - bill.gold * mended) < 1); assert.ok(tank.now.iron < tank.was.iron);
  assert.equal(run('armored_division', { gold: 0 }).hp, 0.5, 'no gold, no repairs'); const poor = run('armored_division', { iron: 1 }); assert.ok(poor.hp > 0.5 && poor.hp < tank.hp && poor.now.iron >= 0);
  const foot = run('warriors', {}); assert.ok(foot.hp > 0.5); assert.equal(foot.now.gold, foot.was.gold); assert.ok(foot.now.manpower < foot.was.manpower);
});

test('an evolved nation keeps a quarter of the bonuses of its last two forms', () => {
  const { st, me } = game('ancient'), pick = TRANSFORMATIONS.filter(n => n.effects?.goldPct > 0).slice(0, 4), h = n => pick.slice(0, n).map((x, i) => ({ id: x.id, turn: i }));
  st.nationTransformations[me] = { current: pick[0].id, history: h(1) }; assert.deepEqual(transformationEffects(st, me), pick[0].effects); assert.deepEqual(heritageForms(st, me), []);
  st.nationTransformations[me] = { current: pick[3].id, history: h(4) }; assert.deepEqual(heritageForms(st, me), [pick[1].id, pick[2].id]);
  assert.ok(Math.abs(transformationEffects(st, me).goldPct - (pick[3].effects.goldPct + (pick[1].effects.goldPct + pick[2].effects.goldPct) / 4)) < 0.01); assert.ok(civMods(st, me)); assert.ok(pick.every(n => Object.isFrozen(n) || n.effects.goldPct > 0));
});
test('a late start is graded on what it adds, not on what it was given', () => {
  assert.deepEqual([0, 250, 550, 900].map(campaignGrade), ['C', 'B', 'A', 'S']);
  const { S, me } = game('future'); const v = evaluateVictoryProgress(S.state, me); assert.ok(v.legacy > 900); assert.equal(v.grade, 'C');
});
