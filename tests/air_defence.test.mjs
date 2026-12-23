import test from 'node:test';
import assert from 'node:assert/strict';
import { airDefenceAt, flakLossShare, flakCanReach, orbitalGuns, AIR_DEFENCE } from '../honor-of-empires/web/src/sim/air_defence.js';
import { fieldWorkTier } from '../honor-of-empires/web/src/sim/field_works.js';
import { upkeepFactor, unitsStrength } from '../honor-of-empires/web/src/sim/effects.js';
import { resolveOrbitalEngagements, orbitalFleetPower } from '../honor-of-empires/web/src/sim/galactic_war.js';
import { createBattleLab, stepBattleLab } from '../honor-of-empires/web/src/lab/battle_lab_model.js';
import { UNIT_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { terr } from '../honor-of-empires/web/src/sim/world.js';
import { targetFor, aimOf } from '../honor-of-empires/web/src/ui/air_defence_fx.js';

const lab = (era = 'modern') => {
  const l = createBattleLab({ era, domain: 'land', seed: 3 }), s = l.state;
  s.cities[l.home].garrison = { jet_fighter: 6 }; s.cities[l.target].garrison = {};
  if (era === 'modern') for (const id of ['lab-blue', 'lab-red']) s.armies[id].units = { mech_infantry: 24 };   // no anti-aircraft troops of their own
  return l;
};
const jets = l => l.state.cities[l.home].garrison.jet_fighter || 0;
const setStatus = (s, a, b, status) => { const k = [a, b].sort().join('|'); s.diplomacy[k] = { ...(s.diplomacy[k] || {}), status }; };

test('anti-aircraft guns destroy enemy aircraft over a battle, and none without guns', () => {
  const bare = lab(), armed = lab();
  for (const l of [bare, armed]) for (const k of Object.keys(l.state)) if (l.state[k]?.[l.enemyId]?.stone > 0) l.state[k][l.enemyId].stone = 0;   // the enemy commander would build guns of its own
  armed.state.territories[armed.target].fieldWorks = { aa_nest: 1 };
  for (let i = 0; i < 6; i++) { if (!bare.outcome) stepBattleLab(bare); if (!armed.outcome) stepBattleLab(armed); }
  assert.equal(jets(bare), 6);
  assert.ok(jets(armed) < 6, `jets left ${jets(armed)}`);
});

test('guns never fire at their owner, an ally or a nation at peace', () => {
  const l = lab(), s = l.state, me = l.playerId, foe = l.enemyId;
  s.territories[l.target].fieldWorks = { aa_nest: 1 };
  setStatus(s, me, foe, 'war'); assert.ok(airDefenceAt(s, foe, me, l.target).power > 0);
  assert.equal(airDefenceAt(s, foe, foe, l.target).power, 0);
  for (const status of ['peace', 'alliance']) { setStatus(s, me, foe, status); assert.equal(airDefenceAt(s, foe, me, l.target).power, 0, status); }
});

test('the site is re-armed with its owner’s technology and missiles reach the next territory in full', () => {
  const l = lab(), s = l.state, foe = l.enemyId, known = s.research[foe].known;
  s.territories[l.target].fieldWorks = { aa_nest: 1 };
  const next = terr(l.target).adj.find(id => s.territories[id]);
  s.research[foe].known = known.filter(t => !['guided_missiles', 'laser_weapons'].includes(t));
  assert.equal(fieldWorkTier(s, foe, 'aa_nest').level, 0);
  const gun = airDefenceAt(s, foe, l.playerId, next, [l.target]).sites.find(x => x.tid === l.target).power;
  assert.equal(gun, 60 * AIR_DEFENCE.neighbour);
  s.research[foe].known.push('guided_missiles');
  assert.equal(airDefenceAt(s, foe, l.playerId, next, [l.target]).sites.find(x => x.tid === l.target).power, 95);
  assert.match(fieldWorkTier(s, foe, 'aa_nest').name, /Missile/);
});

test('anti-aircraft troops in the field shoot too', () => {
  const l = lab(); l.state.armies['lab-red'].units = { mech_infantry: 24, sam_battery: 6 };
  assert.ok(airDefenceAt(l.state, l.enemyId, l.playerId, l.state.armies['lab-red'].territoryId).power > 0);
});

test('losses to guns are bounded and craft in orbit are out of their reach', () => {
  assert.equal(flakLossShare(0, 50), 0); assert.equal(flakLossShare(50, 0), 0);
  assert.ok(flakLossShare(1e6, 1) <= AIR_DEFENCE.maxLoss);
  assert.equal(flakCanReach(UNIT_BY_ID.orbital_battlestation), false); assert.equal(flakCanReach(UNIT_BY_ID.jet_fighter), true);
});

test('an orbital cannon hits enemy craft in orbit, spares friends, and an ion strike silences it', () => {
  const run = (gun, status = 'war', silenced = 0) => {
    const l = createBattleLab({ era: 'future', domain: 'orbital', seed: 3 }), s = l.state;
    delete s.armies['lab-red']; s.cities[l.target].garrison = {};
    setStatus(s, l.playerId, l.enemyId, status);
    if (gun) s.territories[l.target].fieldWorks = { orbital_gun: 1 };
    if (silenced) s.territories[l.target].gunsSilencedUntil = s.turn + silenced;
    const before = orbitalFleetPower(s, l.playerId); delete s.lastOrbitalCombatTurn; resolveOrbitalEngagements(s);
    return orbitalFleetPower(s, l.playerId) / before;
  };
  assert.equal(run(false), 1); assert.ok(run(true) < 1); assert.equal(run(true, 'peace'), 1); assert.equal(run(true, 'war', 3), 1);
  const l = createBattleLab({ era: 'future', domain: 'orbital', seed: 3 }); assert.equal(orbitalGuns(l.state, l.enemyId).power, 0);
});

test('army pay: discounts add up to half, then shrink the rest, and never pay the army', () => {
  assert.equal(upkeepFactor(0), 1); assert.equal(upkeepFactor(20), 1.2); assert.equal(upkeepFactor(-40), .6); assert.equal(upkeepFactor(-50), .5);
  let last = .5; for (const p of [-60, -80, -100, -130, -200]) { const f = upkeepFactor(p); assert.ok(f > 0 && f < last, `${p}: ${f}`); last = f; }
});

test('at sea a fleet is as strong attacking as defending', () => {
  const l = createBattleLab({ era: 'medieval', domain: 'naval', seed: 3 }), units = l.state.armies['lab-blue'].units;
  assert.equal(unitsStrength(l.state, l.playerId, units, { attacking: true, naval: true }), unitsStrength(l.state, l.playerId, units, { attacking: false, naval: true }));
});

test('on the map a gun follows only aircraft of its owner’s enemies, and never points into the ground', () => {
  const site = { x: 0, y: 0, k: 1, tier: 0, kind: 'air', reach: 100, enemies: new Set(['foe']), phase: 0 };
  const own = { x: 5, y: -20, owner: 'me', alpha: 1 }, foe = { x: 40, y: -40, owner: 'foe', alpha: 1 };
  assert.equal(targetFor(site, [own]), null); assert.equal(targetFor(site, [own, foe]), foe);
  for (const y of [-50, 0, 50]) for (const x of [-50, 50]) { const a = aimOf(site, { x, y }, 0); assert.ok(a < 0 && a > -Math.PI); }
});
