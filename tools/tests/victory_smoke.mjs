import assert from 'node:assert/strict';
import { GameCore } from '../../src/core/game_core_shell.js';
import { createSystems } from '../../src/sim/systems.js';
import { compareOrders } from '../../src/sim/orders.js';
import { previewWorld } from '../../src/sim/session.js';
import { createInitialState } from '../../src/sim/world.js';

function world(startEra = 'ancient', seed = 4242) {
  const settings = { difficulty: 'Classic', aiDensity: 'Low', naturalDisasters: false, people: 'Plains People', seed, startEra };
  const pv = previewWorld(settings);
  const st = createInitialState({ seed: pv.seed, settings, playerName: 'Test Realm', people: settings.people, homelandId: pv.eligible[0], world: pv.world });
  st.turn = 6; st.meta.lastCommittedTurn = 6; // past the opening-turn guard
  return st;
}
async function step(st) {
  const core = new GameCore({ initialState: st, systems: createSystems(), compareOrders });
  const r = await core.advanceTurn();
  assert.equal(r.advanced, true, `turn should advance: ${r.reason ?? ''}`);
  return { core, s: core.getSnapshot().state };
}
const rival = (st) => Object.values(st.civilizations).find(c => c.alive && !c.isTribe && !c.isPlayer);
const owned = (st, id) => Object.values(st.territories).filter(t => t.owner === id);

// 1. Player domination: 40% of held land.
{
  const st = world(); const pid = st.playerCivilizationId;
  // settle open land until the player holds 45% of all held territory
  const open = Object.values(st.territories).filter(t => !t.owner);
  while (owned(st, pid).length / Object.values(st.territories).filter(t => t.owner).length < 0.45) open.shift().owner = pid;
  const { s } = await step(st);
  assert.equal(s.victoryStatus.outcome, 'victory'); assert.equal(s.victoryStatus.path, 'domination');
}
// 2. A rival's Galactic Hegemony ends the player's campaign.
{
  const st = world(); const ai = rival(st);
  st.space = { [ai.id]: { colonies: ['orbit', 'moon', 'mars'].map(body => ({ body, level: 1, launchTurn: 0, arriveTurn: 1 })), project: null, done: ['orbital_ring'] } };
  const { core, s } = await step(st);
  assert.equal(s.victoryStatus.outcome, 'rival_victory'); assert.equal(s.victoryStatus.civId, ai.id); assert.equal(s.victoryStatus.path, 'exodus');
  // recorded once: the next turn still advances and the record does not change
  const r2 = await core.advanceTurn(); assert.equal(r2.advanced, true);
  assert.deepEqual(core.getSnapshot().state.victoryRecord, s.victoryRecord);
}
// 3. Wonder & Legacy needs the Industrial era.
for (const [era, expectWin] of [['bronze', false], ['industrial', true]]) {
  const st = world(); const pid = st.playerCivilizationId;
  st.civilizations[pid].eraId = era;
  st.wonders = { ...(st.wonders || {}), built: Object.fromEntries(['w1', 'w2', 'w3', 'w4', 'w5'].map(id => [id, { owner: pid, territoryId: st.civilizations[pid].capitalId }])) };
  st.historicBattles = Array.from({ length: 10 }, (_, i) => ({ id: `hb-${i}`, winnerId: pid }));
  const { s } = await step(st);
  if (expectWin) { assert.equal(s.victoryStatus.outcome, 'victory'); assert.equal(s.victoryStatus.path, 'cultural'); }
  else assert.equal(s.victoryStatus.outcome, 'undetermined', 'Wonder & Legacy must not be won in the Bronze Age');
}
// 4. Ascension: surviving the Extinction Event through a colony beyond Earth.
{
  const st = world('future', 5); const pid = st.playerCivilizationId;
  const DOOMT = ['fusion_warheads', 'engineered_pathogens', 'climate_engineering', 'artificial_consciousness', 'self_replicating_nanites', 'vacuum_energy'];
  const CTR = ['planetary_shield', 'universal_immunisation', 'climate_restoration', 'alignment_protocols', 'nanite_immune_lattice', 'containment_fields'];
  for (const c of Object.values(st.civilizations)) st.research[c.id].known = [...new Set([...st.research[c.id].known.filter(t => !CTR.includes(t)), ...DOOMT])];
  st.doomsday = { clock: 100, treaties: {}, holders: {}, warned: 3, events: [], lastStrike: {}, unprot: {} };
  for (const k of ['wmd', 'plague', 'ai', 'nanites', 'climate', 'vacuum']) { st.doomsday.holders[k] = 99; st.doomsday.unprot[k] = 99; }
  st.space = { [pid]: { colonies: [{ body: 'mars', level: 1, launchTurn: 0, arriveTurn: 1 }], project: null, done: [] } };
  let core = new GameCore({ initialState: st, systems: createSystems(), compareOrders }), s = st;
  for (let i = 0; i < 12 && !s.doomsday?.extinct; i++) { const r = await core.advanceTurn(); assert.equal(r.advanced, true, r.reason); s = core.getSnapshot().state; }
  assert.ok(s.doomsday?.extinct, 'midnight should arrive');
  assert.equal(s.victoryStatus.outcome, 'victory'); assert.equal(s.victoryStatus.path, 'ascension');
}
console.log('Victory smoke tests: player domination, rival victory ends the campaign once, Legacy era gate, Ascension OK');
