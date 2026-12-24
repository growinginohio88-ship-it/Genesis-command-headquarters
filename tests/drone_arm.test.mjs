import test from 'node:test';
import assert from 'node:assert/strict';
const B = '../honor-of-empires/web/src/';
const { UNITS, UNIT_BY_ID } = await import(B + 'data/rules.js');
const { Session } = await import(B + 'sim/session.js');
const { validateOrder } = await import(B + 'sim/orders.js');
const { airBases, airAt } = await import(B + 'sim/systems.js');
const { armySight } = await import(B + 'sim/intelligence.js');
const A = await import(B + 'sim/air_command.js');
const { historicalRealms, generateHistoricalWorld, terr } = await import(B + 'sim/world.js');

const nation = historicalRealms('modern').find(n => /United States/.test(n.name));
const settings = { startEra: 'modern', placement: 'Realistic', selectedNationId: nation.id, difficulty: 'Classic', aiDensity: 'Sparse', nationSize: 'Historical', aiMix: 'Historical', startingResources: 'Standard' };
const base = Session.newGame({ settings, people: nation.people, playerName: nation.name, homelandId: nation.capitalId, seed: 3, world: generateHistoricalWorld({ seed: 3, ...settings }) });
const pid = base.playerId, home = base.state.civilizations[pid].capitalId;
const game = () => {
  const s = structuredClone(base.state), known = new Set(s.research[pid].known); for (const u of UNITS) if (u.air && u.requires) known.add(u.requires); known.add('aviation'); known.add('total_war'); s.research[pid].known = [...known];
  for (const a of Object.values(s.armies)) if (a.owner === pid) delete s.armies[a.id];
  Object.assign(s.cities[home], { siege: null, ruins: false, garrison: { stealth_fighter: 4, loitering_drones: 3, combat_ucav: 2, mech_infantry: 5 } }); return s;
};
const ask = (s, o) => validateOrder({ civId: pid, orderId: 'x', expectedTurn: s.turn, ...o }, s, []);
const group = (s, id, units) => s.armies[id] = { id, owner: pid, territoryId: home, units, hp: Object.fromEntries(Object.keys(units).map(k => [k, 1])), generalId: null, order: null, name: id };

test('soldiers, aircraft and drones never share a formation', () => {
  const s = game(), form = units => ask(s, { type: 'form_army', territoryId: home, units });
  assert.equal(form({ stealth_fighter: 1, mech_infantry: 1 }), A.ARM_RULE);
  assert.equal(form({ loitering_drones: 1, mech_infantry: 1 }), A.ARM_RULE);
  assert.equal(form({ loitering_drones: 1, stealth_fighter: 1 }), A.ARM_RULE);
  assert.equal(form({ stealth_fighter: 2 }), true); assert.equal(form({ loitering_drones: 2, combat_ucav: 1 }), true); assert.equal(form({ mech_infantry: 2 }), true);
  group(s, 'men', { mech_infantry: 1 }); group(s, 'jets', { stealth_fighter: 1 }); group(s, 'uav', { loitering_drones: 1 });
  for (const [to, unit, ok] of [['men', 'stealth_fighter', false], ['men', 'combat_ucav', false], ['jets', 'combat_ucav', false], ['uav', 'stealth_fighter', false], ['jets', 'stealth_fighter', true], ['uav', 'combat_ucav', true]]) assert.equal(ask(s, { type: 'reinforce_army', armyId: to, unitId: unit, count: 1 }) === true, ok, `${unit} to ${to}`);
  assert.equal(ask(s, { type: 'merge_armies', armyId: 'jets', intoArmyId: 'uav' }), A.ARM_RULE); assert.equal(ask(s, { type: 'merge_armies', armyId: 'jets', intoArmyId: 'men' }), A.ARM_RULE);
});

test('no unit is modernised into another arm', () => {
  for (const u of UNITS) if (u.upgradesTo) assert.equal(A.armOfUnit(UNIT_BY_ID[u.upgradesTo]), A.armOfUnit(u), `${u.name} becomes ${UNIT_BY_ID[u.upgradesTo].name}`);
});

test('an older mixed group is parted into aircraft and drones, and nothing is lost', () => {
  const s = game(); group(s, 'old', { stealth_fighter: 2, combat_ucav: 3 }); group(s, 'corps', { mech_infantry: 4, stealth_fighter: 1 });
  A.separateArms(s);
  const mine = Object.values(s.armies).filter(a => a.owner === pid); assert.ok(mine.every(a => A.armsIn(a.units).length === 1));
  const n = {}; for (const a of mine) for (const [u, k] of Object.entries(a.units)) n[u] = (n[u] || 0) + k;
  assert.deepEqual(n, { stealth_fighter: 3, combat_ucav: 3, mech_infantry: 4 });
});

test('each group may fly its own mission: guards are strong over their place and thin elsewhere, scouts do not fight', () => {
  const s = game(); s.cities[home].garrison = {}; group(s, 'jets', { stealth_fighter: 4 });
  const near = home, far = Object.keys(s.territories).find(id => { const d = Math.hypot(terr(id).lx - terr(home).lx, terr(id).ly - terr(home).ly); return d > 60 && d < 110; });
  const sky = tid => airAt(s, pid, tid, airBases(s)); s.civilizations[pid].airMission = 'cas'; const flat = [sky(near), sky(far)]; assert.ok(flat[1] > 0);
  assert.ok(A.setGroupMission(s, pid, 'jets', 'guard', near).ok); const guard = [sky(near), sky(far)];
  assert.ok(guard[0] > flat[0] * 1.5 && guard[1] < flat[1] && guard[1] > 0);
  assert.ok(A.setGroupMission(s, pid, 'jets', 'superiority').ok); assert.ok(sky(far) > flat[1]);
  assert.equal(A.setGroupMission(s, pid, 'jets', 'bombing').ok, false, 'fighters carry no bombs'); assert.equal(A.setGroupMission(s, pid, 'jets', 'scout').ok, false);
  assert.ok(A.setGroupMission(s, pid, 'jets', null).ok); assert.deepEqual([sky(near), sky(far)], flat);
  delete s.armies.jets; const uav = group(s, 'uav', { combat_ucav: 4 }); const see = armySight(uav);
  assert.ok(A.setGroupMission(s, pid, 'uav', 'scout').ok); assert.equal(sky(near), 0); assert.ok(armySight(uav) > see); assert.equal(A.setGroupMission(s, pid, 'uav', 'bombing').ok, false);
});

test('drones have a standing order of their own; until it is given they follow the air force', () => {
  const s = game(), civ = s.civilizations[pid]; civ.airMission = 'cas'; assert.equal(A.missionOf(s, pid, 'combat_ucav'), 'cas');
  assert.ok(A.setDroneMission(s, pid, 'superiority').ok); assert.equal(A.missionOf(s, pid, 'combat_ucav'), 'superiority'); assert.equal(A.missionOf(s, pid, 'stealth_fighter'), 'cas');
});
