import test from 'node:test'; import assert from 'node:assert/strict';
import { classifyBattle, VICTORY_RANKS, DEFEAT_RANKS, GREAT_BATTLE_MEN, VICTORY_INFLUENCE } from '../../honor-of-empires/web/src/sim/battle_reports.js';
import { ERAS } from '../../honor-of-empires/web/src/data/rules.js';
// w, l: soldiers of the winner and the loser; cost, ruin: the share each of them lost; odds: winner's strength against the loser's
const battle = (eraId, w, l, cost, ruin, odds) => classifyBattle({ eraId, odds, winStats: { deployed: w, lost: w * cost }, loseStats: { deployed: l, lost: l * ruin } });
for (const { id } of ERAS) test(`battles of the ${id} age get the name they earned`, () => {
  const G = GREAT_BATTLE_MEN[id]; assert.ok(G > 0);
  assert.equal(battle(id, G * .8, G * .1, .05, 1, 8).winRank, 'easy');
  assert.equal(battle(id, G * .8, G * .1, .05, 1, 8).isLegendary, false, 'crushing somebody weak is no legend');
  const hero = battle(id, G * .3, G * .7, .25, .5, .5); assert.equal(hero.winRank, 'heroic'); assert.equal(hero.isLegendary, true);
  assert.equal(battle(id, G * .03, G * .07, .25, .5, .5).isLegendary, false, 'a skirmish is no legend, however brave');
  const fair = battle(id, G * .6, G * .6, .12, .7, 1.2); assert.equal(fair.winRank, 'decisive'); assert.equal(fair.isLegendary, true);
  const dear = battle(id, G * .5, G * .4, .55, .8, 1.3); assert.equal(dear.winRank, 'pyrrhic'); assert.equal(dear.isLegendary, false);
  assert.equal(battle(id, G * .4, G * .4, .3, .45, 1.1).winRank, 'clear');
  assert.equal(battle(id, G * .4, G * .4, .3, .45, 1.1).isLegendary, false, 'an ordinary win is an ordinary win');
  assert.equal(battle(id, G * .6, G * .3, .35, .6, 2.2).loseRank, 'valiant_defeat');
  assert.equal(battle(id, G * .6, G * .3, .04, 1, 6).loseRank, 'catastrophic_defeat');
});
test('every rank is explained, and an easy win brings no influence', () => {
  for (const r of [...Object.values(VICTORY_RANKS), ...Object.values(DEFEAT_RANKS)]) assert.ok(r.text.length > 10);
  assert.equal(VICTORY_INFLUENCE.easy, 0); assert.ok(VICTORY_INFLUENCE.heroic > VICTORY_INFLUENCE.decisive);
  for (const k of Object.keys(VICTORY_RANKS)) assert.ok(k in VICTORY_INFLUENCE);
});
