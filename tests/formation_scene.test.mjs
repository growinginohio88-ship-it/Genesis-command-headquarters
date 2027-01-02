import test from 'node:test';
import assert from 'node:assert/strict';
const W = '../honor-of-empires/web/src/';
const { TACTICS, TECH_BY_ID } = await import(W + 'data/rules.js');
const { FORMATION, deploy, blocksOf, formationPicture } = await import(W + 'ui/field_formation.js');
const { DRILL_TECHS, drillLevel, drillMult, nextDrill } = await import(W + 'sim/drill.js');
const { tacticsShown, beatsOf } = await import(W + 'ui/battle_moments.js');
test('every tactic has a formation, and every regiment gets a place on the field', () => {
  const land = { men_at_arms: 6, knights: 4, crossbowmen: 3, trebuchet: 2 }, sea = { galleon: 5 };
  for (const [id, t] of Object.entries(TACTICS)) {
    assert.ok(FORMATION[id], id); const list = deploy(t.naval ? sea : land, id);
    assert.equal(list.length, blocksOf(t.naval ? sea : land).length, id);
    for (const b of list) assert.ok(b.x >= 0 && b.x <= 1 && Math.abs(b.y) <= 1, `${id} ${b.id} ${b.x} ${b.y}`);
    assert.match(formationPicture(t.naval ? sea : land, id), /^<svg/);
  }
});
test('formations look like what they are', () => {
  const u = { men_at_arms: 6, knights: 4, crossbowmen: 3 };
  assert.ok(deploy(u, 'flank').some(b => b.wing && b.kind === 'horse'), 'the horse rides round');
  const wedge = deploy(u, 'charge'), tip = wedge.find(b => b.x === 0); assert.equal(tip.kind, 'horse'); assert.equal(tip.y, 0);
  assert.ok(deploy(u, 'hold').filter(b => b.kind === 'shot').every(b => b.x > 0), 'archers behind the line');
  assert.equal(blocksOf({ rifle_division: 40, field_artillery: 8 }).length <= 11, true); assert.ok(blocksOf({ rifle_division: 40 })[0].stands > 1);
  assert.deepEqual(deploy({}, 'hold'), []);
});
test('drill grows with technologies that already exist and strengthens a formation, most when it beats theirs', () => {
  for (const id of DRILL_TECHS) assert.ok(TECH_BY_ID[id], id);
  const s = known => ({ research: { a: { known } } });
  assert.equal(drillLevel(s([]), 'a'), 0); assert.equal(drillMult(s([]), 'a', true), 1); assert.equal(nextDrill(s([]), 'a'), DRILL_TECHS[0]);
  const three = s(DRILL_TECHS.slice(0, 3)); assert.equal(drillLevel(three, 'a'), 3); assert.ok(drillMult(three, 'a', true) > drillMult(three, 'a') && drillMult(three, 'a') > 1); assert.equal(drillLevel(undefined, 'a'), 0);
});
test('the scene shows the tactics of the round that decided the battle', () => {
  const rep = { winnerId: 'a', attackerId: 'a', defenderId: 'b', phases: [{ attackerLost: 1, defenderLost: 2, attackerTactics: ['charge'], defenderTactics: ['hold'] }, { attackerLost: 1, defenderLost: 9, attackerTactics: ['flank'], defenderTactics: ['hold'] }] };
  assert.deepEqual(tacticsShown(rep), { attacker: 'flank', defender: 'hold' }); assert.equal(beatsOf(rep, 'a')[0].text, 'FROM THE FLANK!');
  assert.deepEqual(tacticsShown({ ...rep, siege: true }), { attacker: 'storm', defender: 'hold' });
});
test('a military tile shows its sign, its strength and its cracks', async () => {
  const { tileInner, tileSvg, SHARDS } = await import(W + 'ui/military_tile.js');
  for (const k of ['foot', 'shot', 'horse', 'armor', 'guns', 'ship']) assert.match(tileSvg(k, '#2c5f9b', 10, 10, 20), /^<svg/);
  assert.notEqual(tileInner('foot', '#000', { damage: 3 }), tileInner('foot', '#000')); assert.notEqual(tileInner('foot', '#000'), tileInner('horse', '#000'));
  const area = SHARDS.reduce((n, s) => n + Math.abs(s.reduce((k, p, i) => { const q = s[(i + 1) % s.length]; return k + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, 0); assert.ok(Math.abs(area - 1) < .02, `the pieces make up the whole tile: ${area}`);
});
test('better formations retire older ones; expanded choices stay unique and each beats one and loses to one', async () => {
  const { tacticBeats, TECHS, ERA_BY_ID } = await import(W + 'data/rules.js'), { tacticsFor, currentTactic } = await import(W + 'sim/tactics.js');
  const ages = { ancient: { warriors: 4, archers: 2, horsemen: 1 }, bronze: { hoplites: 4, archers: 2 }, iron: { legionaries: 4, archers: 2, catapult: 1 }, medieval: { men_at_arms: 4, crossbowmen: 2, trebuchet: 1 }, renaissance: { musketeers: 5, cannon: 1 }, industrial: { rifle_division: 5, artillery_corps: 2 }, modern: { main_battle_tank: 2, mech_infantry: 3, sp_artillery: 1 }, future: { hover_tank: 2, powered_armour: 3, plasma_artillery: 1 } };
  for (const [era, units] of Object.entries(ages)) {
    const known = TECHS.filter(t => (ERA_BY_ID[t.era]?.index ?? 9) <= ERA_BY_ID[era].index).map(t => t.id), s = { civilizations: { a: { eraId: era } }, research: { a: { known } }, territories: {} }, army = { owner: 'a', units }, list = tacticsFor(s, army).map(x => x[0]);
    // CEO RC-02 decision: retain expanded U08 choices, with no arbitrary seven-choice cap.
    assert.ok(list.length >= 5, `${era}: ${list.length}`);
    assert.equal(new Set(list).size, list.length, `${era}: duplicate formations`);
    for (const id of list) { assert.ok(list.some(x => tacticBeats(id, x)), `${era} ${id} beats nothing`); assert.ok(list.some(x => tacticBeats(x, id)), `${era} ${id} cannot be beaten`); }
    for (const old of ['hold', 'charge', 'engine_volley']) if (era === 'modern' || era === 'future') assert.ok(list.includes(currentTactic(s, army, old)), `${era} ${old}`);
  }
  const s = { civilizations: { a: { eraId: 'modern' } }, research: { a: { known: ['combined_arms'] } }, territories: {} };
  assert.ok(tacticsFor(s, { owner: 'a', units: { mech_infantry: 4 } }).some(x => x[0] === 'charge'), 'without tanks the charge stays');
});
