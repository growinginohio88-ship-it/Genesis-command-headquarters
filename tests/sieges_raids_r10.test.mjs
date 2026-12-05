import test from 'node:test';
import assert from 'node:assert/strict';

import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { createSystems } from '../honor-of-empires/web/src/sim/systems.js';

const opts = {
  difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: true, wondersEnabled: true, pace: 'Standard',
  eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '',
  customTraits: [], startEra: 'medieval', selectedNationId: null, people: 'Woodland People', seed: 20261211,
};
const preview = previewWorld(opts);
const session = Session.newGame({ settings: opts, people: opts.people, playerName: 'R10 Siege Test', homelandId: preview.eligible[0], seed: preview.seed, world: preview.world });
const base = structuredClone(session.state);
const pid = base.playerCivilizationId;
const tid = Object.keys(base.cities).find(id => base.territories[id]?.owner && base.territories[id].owner !== pid && !base.civilizations[base.territories[id].owner]?.isTribe);
const eid = base.territories[tid].owner;
const relation = [pid, eid].sort().join('|');
base.diplomacy[relation] ||= {};
base.diplomacy[relation].status = 'war';
for (const army of Object.values(base.armies)) if (army.territoryId === tid) delete base.armies[army.id];
const systems = createSystems();

function attack(garrison, units, stance, turns = 1, city = {}, land = {}) {
  const s = structuredClone(base);
  Object.assign(s.cities[tid], { garrison }, city);
  Object.assign(s.territories[tid], land);
  s.armies.r = { id: 'r', owner: pid, name: 'Raiders', territoryId: tid, units, hp: {}, xp: {}, morale: 70, fatigue: 0, organization: 70, lowSupply: false, generalId: null, order: null, auto: false };
  const gold = s.resources[pid].gold;
  for (let t = 0; t < turns && s.armies.r && s.territories[tid].owner === eid; t++) {
    s.turn += 1;
    s.armies.r.order ??= { stance, targetId: tid };
    systems.militaryUpdates(s);
  }
  return { s, loot: s.resources[pid].gold - gold, raiders: s.armies.r };
}

test('R10: garrisons resist raids, mounted garrisons best, and stripped land yields less', () => {
  const open = attack({}, { knights: 6 }, 'raid');
  const foot = attack({ pikemen: 4 }, { knights: 6 }, 'raid');
  const horse = attack({ knights: 12 }, { knights: 6 }, 'raid');
  assert.ok(open.loot > 0 && foot.loot > 0 && foot.loot < open.loot, 'a weaker garrison still cuts the plunder');
  assert.ok(foot.raiders.hp.knights < 1, 'raiders pay for fighting the garrison');
  assert.equal(horse.loot, 0, 'a stronger mounted garrison drives the raid off');
  assert.ok(horse.raiders.morale < 70);
  assert.ok(horse.s.newsLog.some(n => /drives off/.test(n.text)));
  const stripped = attack({}, { knights: 6 }, 'raid', 1, {}, { devastation: 50 });
  assert.ok(stripped.loot > 0 && stripped.loot < open.loot, 'devastated land yields less plunder');
});

test('R10: a besieging camp loses men to disease, and a starved city is reported', () => {
  const siege = attack({ pikemen: 2 }, { pikemen: 30, trebuchet: 2 }, 'attack', 8);
  const camp = siege.s.cities[tid].siege;
  assert.ok(camp.turns === 8 && camp.attritionLost > 0, 'the camp loses men while the siege drags on');
  const starving = attack({ pikemen: 2 }, { pikemen: 30, trebuchet: 2 }, 'attack', 1, { foodStore: 0.5, walls: 3, wallHp: 100 });
  assert.equal(starving.s.territories[tid].owner, pid, 'the city surrenders when its stores run out');
  const report = starving.s.battleReports.find(b => b.siege && b.territoryId === tid);
  assert.equal(report?.tacticText, 'Starved Into Surrender');
  assert.ok(report.attackerWins && report.def.deployed > 0);
});
