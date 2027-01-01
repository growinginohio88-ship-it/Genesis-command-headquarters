// Battle phases run on their own clock: fighting on does not end the campaign turn.
import test from 'node:test';
import assert from 'node:assert/strict';

import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import * as SY from '../honor-of-empires/web/src/sim/systems.js';
import { MAP, terr } from '../honor-of-empires/web/src/sim/world.js';
import { ZONES } from '../honor-of-empires/web/src/sim/sea.js';
import { countArmiesMen } from '../honor-of-empires/web/src/sim/battle_reports.js';

const settings = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: false, wondersEnabled: true, pace: 'Standard', gameLength: process.env.HOE_GAME_LENGTH || 'long', eventsMode: 'Standard', startingResources: 'Standard', customCapitalName: '', customColorHex: '', startEra: 'medieval', people: 'woodland', seed: 5 };
const preview = previewWorld(settings);
const session = Session.newGame({ settings, people: settings.people, playerName: 'Clock', homelandId: preview.eligible[0], seed: preview.seed, world: preview.world });
const pid = session.playerId;
const force = (id, owner, territoryId, order, units) => ({ id, owner, name: id, territoryId, units: { ...units }, hp: Object.fromEntries(Object.keys(units).map(u => [u, 1])), xp: Object.fromEntries(Object.keys(units).map(u => [u, 0])), morale: 100, fatigue: 0, organization: 100, generalId: null, order });

/** What only a turn may change. (Manpower and influence also answer the battle: the wounded come home, a victory is told.) */
const stores = s => Object.fromEntries(Object.entries(s.resources).map(([id,r])=>[id,{gold:r.gold,food:r.food,wood:r.wood,stone:r.stone,oil:r.oil??0}]));
/** A battle one round old, on land or at sea. */
function battle(naval = false) {
  const s = structuredClone(session.state); s.turn = Math.max(1, s.turn); s.armies = {}; s.activeEngagements = {};
  const foe = Object.keys(s.civilizations).find(id => id !== pid && s.civilizations[id].alive && !s.civilizations[id].isTribe);
  (s.diplomacy[[pid, foe].sort().join('|')] ??= {}).status = 'war';
  const free = id => !s.cities[id] && !s.territories[id].owner, coastal = z => z?.kind === 'coastal';
  let here, home;
  if (naval) { const z = [...ZONES.values()].find(z => coastal(z) && z.nb.some(n => coastal(ZONES.get(n)))); here = z.id; home = z.nb.find(n => coastal(ZONES.get(n))); }
  else { here = MAP.ids.find(id => free(id) && (terr(id).adj || []).filter(free).length > 1); home = terr(here).adj.find(free); s.territories[here].owner = foe; s.territories[home].owner = pid; }
  const units = naval ? { galley: 9 } : { spearmen: 9 };
  s.armies.A = force('A', pid, here, { stance: 'attack', targetId: here, fate: 'occupy' }, units);
  s.armies.B = force('B', foe, here, null, units);
  SY.createSystems().militaryUpdates(s); s.turn++;
  const key = Object.keys(s.activeEngagements)[0]; assert.ok(key, 'a battle has begun');
  return { s, foe, here, home, key, e: s.activeEngagements[key] };
}

for (const naval of [false, true]) test(`${naval ? 'a sea' : 'a land'} battle can be fought to its end within one turn`, () => {
  const { s, key, e } = battle(naval), turn = s.turn, calendar = JSON.stringify(s.calendar), purse = stores(s), paid=structuredClone(e.combatCosts||{}), research=JSON.stringify(s.research), years = [];
  let n = 0, last = countArmiesMen(Object.values(s.armies)), out;
  do {
    out = SY.fightBattleRound(s, pid, key); assert.equal(out.ok, true); n++; years.push(e.elapsedYears);
    const men = countArmiesMen(Object.values(s.armies)); assert.ok(men < last, 'every round costs men'); last = men;
  } while (!out.over && n < 60);
  assert.equal(out.over, true, 'the battle ends');
  assert.ok(n > 1, 'over several rounds'); assert.equal(e.rounds, n + 1);
  assert.equal(s.turn, turn); assert.equal(JSON.stringify(s.calendar), calendar); for(const [id,res] of Object.entries(stores(s)))for(const [k,value] of Object.entries(res)){const phasePaid=(e.combatCosts?.[id]?.[k]||0)-(paid[id]?.[k]||0);assert.ok(Math.abs(value-purse[id][k]+phasePaid)<1e-8,`${id} ${k}: only recorded local expenditure`);} assert.equal(JSON.stringify(s.research),research);
  assert.equal(new Set(years).size, 1, 'no years pass between the rounds of one turn');
  assert.equal(SY.fightBattleRound(s, pid, key).ok, false, 'a battle that is over cannot be fought on');
});

test('the turn does not add a round to a battle already fought on this turn, and fights one otherwise', () => {
  const a = battle(); SY.fightBattleRound(a.s, pid, a.key); const rounds = a.e.rounds;
  SY.createSystems().militaryUpdates(a.s); assert.equal(a.e.rounds, rounds);
  a.s.turn++; SY.createSystems().militaryUpdates(a.s); assert.equal(a.e.rounds, rounds + 1);
});

test('a retreat happens at once and closes the battle', () => {
  const { s, key, home } = battle();
  s.armies.A.order = { stance: 'retreat', targetId: home };
  assert.equal(SY.withdrawNow(s, pid, 'A'), true);
  assert.equal(s.armies.A.territoryId, home); assert.equal(s.activeEngagements[key], undefined);
});

test('only the nations in a battle can fight it on', () => {
  const { s, foe, key } = battle(), other = Object.keys(s.civilizations).find(id => id !== pid && id !== foe);
  assert.equal(SY.fightBattleRound(s, other, key).ok, false);
});

test('fighting on goes through the campaign like any order given at once', async () => {
  const { s, key } = battle(), live = Session.fromEnvelope({ ...session.envelope() }).session;
  live.core.commitImmediate(d => { d.armies = s.armies; d.activeEngagements = s.activeEngagements; d.diplomacy = s.diplomacy; d.territories = s.territories; });
  const turn = live.state.turn, r = live.commitImmediate(d => SY.fightBattleRound(d, pid, key));
  assert.equal(r.ok, true); assert.equal(live.state.turn, turn); assert.equal(live.state.activeEngagements[key].rounds, 2);
});
