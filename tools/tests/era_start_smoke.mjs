import assert from 'node:assert/strict';
import { ERAS, TECH_BY_ID, UNIT_BY_ID } from '../../src/data/rules.js';
import { previewWorld, Session, saveToSlot, readSlot } from '../../src/sim/session.js';

const packages = {
  bronze: ['composite_archers', 'hoplites', 'chariots'],
  iron: ['legionaries', 'horse_archers', 'catapult'],
  medieval: ['men_at_arms', 'longbowmen', 'knights', 'trebuchet'],
  renaissance: ['musketeers', 'cuirassiers', 'field_artillery'],
  industrial: ['rifle_division', 'armored_division', 'artillery_corps'],
  modern: ['motorised_infantry', 'main_battle_tank', 'fighter_wing', 'artillery_corps'],
  future: ['powered_armour', 'hover_tank', 'assault_walker', 'starfighter_wing', 'plasma_artillery']
};
const eraIndex = Object.fromEntries(ERAS.map(e => [e.id, e.index]));
let ancientGold = null;
for (const era of ERAS) {
  const settings = { difficulty: 'Classic', aiDensity: 'Low', naturalDisasters: false, people: 'Woodland People', seed: 20261126, startEra: era.id };
  const preview = previewWorld(settings);
  assert.ok(preview.eligible.length, `${era.id}: eligible homeland`);
  const session = Session.newGame({ settings, people: settings.people, playerName: 'Era Test', homelandId: preview.eligible[0], seed: preview.seed, world: preview.world });
  assert.equal(session.state.calendar.eraId, era.id, `${era.id}: calendar era`);
  assert.equal(session.state.meta.settings.startEra, era.id, `${era.id}: settings saved`);
  const startYear = era.startYear ?? -4500;
  const expectedEra = startYear <= 0 ? 'BC' : 'AD';
  assert.equal(session.state.calendar.yearEra, expectedEra, `${era.id}: calendar year era`);
  assert.equal(session.state.calendar.year, startYear <= 0 ? Math.max(1, -startYear) : startYear, `${era.id}: exact start year`);
  const known = new Set(session.state.research[session.playerId].known);
  for (const tech of Object.values(TECH_BY_ID)) {
    const prior = eraIndex[tech.era] < era.index;
    if (prior) assert.ok(known.has(tech.id), `${era.id}: prior-era tech ${tech.id} should be known`);
  }
  const saveStore = new Map();
  const adapter = { setItem(k, v) { saveStore.set(k, v); }, getItem(k) { return saveStore.get(k) ?? null; }, removeItem(k) { saveStore.delete(k); } };
  saveToSlot(adapter, '1', session);
  const restored = Session.fromEnvelope(readSlot(adapter, '1')).session;
  assert.ok(restored, `${era.id}: save should load`);
  assert.equal(restored.state.meta.settings.startEra, era.id, `${era.id}: selected era survives save/load`);
  assert.equal(restored.state.calendar.eraId, era.id, `${era.id}: calendar era survives save/load`);
  const army = Object.values(session.state.armies).find(a => a.owner === session.playerId);
  const playerResources = session.state.resources[session.playerId];
  if (era.index === 0) ancientGold = playerResources.gold;
  else assert.ok(playerResources.gold > ancientGold, `${era.id}: starting gold should scale above Ancient`);
  const aiArmy = Object.values(session.state.armies).find(a => a.owner !== session.playerId);
  if (era.index > 0 && aiArmy) for (const unitId of packages[era.id] ?? []) {
    assert.ok(aiArmy.units[unitId] > 0, `${era.id}: AI starter unit ${unitId} included`);
  }
  for (const unitId of packages[era.id] ?? []) {
    assert.ok(UNIT_BY_ID[unitId], `${era.id}: unit ${unitId} exists`);
    assert.ok(army.units[unitId] > 0, `${era.id}: starter unit ${unitId} included`);
    assert.ok(known.has(UNIT_BY_ID[unitId].requires), `${era.id}: starter unit tech ${UNIT_BY_ID[unitId].requires} granted`);
  }
}
console.log('Later-era start tests: all 8 era dates, save/load metadata, prior techs, and starter forces OK');
