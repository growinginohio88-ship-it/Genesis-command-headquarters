import test from 'node:test';
import assert from 'node:assert/strict';
import { historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { evaluateVictoryProgress } from '../honor-of-empires/web/src/sim/victory.js';
import { validateWonderOrder, wonderCrews } from '../honor-of-empires/web/src/sim/wonders.js';
import { legacyScoreForCiv } from '../honor-of-empires/web/src/sim/legacy_score.js';
import { nationNamesFor, NATION_NAMES } from '../honor-of-empires/web/src/data/nation_names.js';
import { generatedPersonIdentity } from '../honor-of-empires/web/src/data/person_identity.js';
import { WONDERS } from '../honor-of-empires/web/src/data/wonders.js';

const begin = (era, id) => {
  const n = historicalRealms(era).find(x => x.id === id);
  const settings = { seed: 7, aiDensity: 'Medium', nationSize: 'Single', placement: 'Realistic', startEra: era, selectedNationId: n.id, people: n.people, difficulty: 'Classic' };
  const p = previewWorld(settings);
  return Session.newGame({ settings, people: n.people, playerName: n.name, homelandId: p.eligible[0], seed: p.seed, world: p.world });
};
const usa = begin('modern', 'nat_modern_191');

test('no nation of a later-era start is already on its way to victory', () => {
  for (const s of [usa, begin('industrial', 'nat_industrial_162')]) for (const c of Object.values(s.state.civilizations)) {
    const { paths, achieved } = evaluateVictoryProgress(s.state, c.id);
    assert.equal(achieved, null);
    for (const p of paths) assert.ok(p.pct <= 12, `${c.displayName} starts at ${p.pct}% of ${p.name}`);
  }
});

test('great powers and small states must gain the same ground', () => {
  const goal = c => Number(/(\d+)% needed/.exec(evaluateVictoryProgress(usa.state, c.id).paths.find(p => p.id === 'domination').detail)[1]) - c.victoryStart.land;
  for (const c of Object.values(usa.state.civilizations)) assert.ok(goal(c) >= 34.5 && goal(c) <= 40.5, c.displayName);
});

test('starting size never counts as Legacy progress, and wonders alone do not win', () => {
  const st = structuredClone(usa.state), me = st.playerCivilizationId;
  st.wonders = { built: Object.fromEntries(WONDERS.filter(w => !usa.state.wonders?.built?.[w.id] && usa.state.wonders?.lost?.[w.id] == null).slice(0, 8).map(w => [w.id, { owner: me, territoryId: st.civilizations[me].capitalId, turn: 1 }])), inProgress: {}, completedThisTurn: [] };
  const p = evaluateVictoryProgress(st, me).paths.find(x => x.id === 'cultural');
  assert.equal(p.won, false); assert.ok(p.pct >= 40 && p.pct < 65, `${p.pct}%`);
});

test('a nation raises one World Wonder at a time, two from the Industrial Era', () => {
  assert.equal(wonderCrews({ eraId: 'medieval' }), 1); assert.equal(wonderCrews({ eraId: 'modern' }), 2);
  const me = usa.state.playerCivilizationId, cities = Object.values(usa.state.cities).filter(c => usa.state.territories[c.territoryId].owner === me);
  let accepted = 0;
  for (const w of WONDERS) for (const c of cities) if (usa.order({ type: 'build_wonder', territoryId: c.territoryId, wonderId: w.id }).accepted) { accepted++; break; }
  assert.equal(accepted, 2);
  const pending = [{ civId: me, type: 'build_wonder', wonderId: 'x', territoryId: 'y' }, { civId: me, type: 'build_wonder', wonderId: 'z', territoryId: 'q' }];
  assert.ok(cities.every(c => WONDERS.every(w => validateWonderOrder(usa.state, me, c.territoryId, w.id, pending) !== true)));
});

test('the Realm page shows real Legacy from the first turn', () => {
  for (const c of Object.values(usa.state.civilizations)) assert.equal(c.score, legacyScoreForCiv(usa.state, c.id).score);
});

test('real nations have people with names of their own country and age', () => {
  const pool = (eraId, displayName, country, cultureId = 'celtic') => nationNamesFor({ eraId, displayName, historicalRealmId: 'x' }, country, cultureId)?.pool;
  assert.equal(pool('modern', 'United States', 'United States of America', 'american'), NATION_NAMES.american_us);
  assert.equal(pool('industrial', 'German Empire', 'Germany'), NATION_NAMES.german);
  assert.equal(pool('medieval', 'Mongol Empire', 'Mongolia', 'oceanian'), NATION_NAMES.mongol);
  assert.equal(pool('modern', 'Bulgaria', 'Bulgaria'), NATION_NAMES.south_slavic);
  assert.equal(pool('renaissance', 'Iroquois Confederacy', 'United States of America', 'american'), undefined);
  assert.deepEqual(nationNamesFor({ eraId: 'ancient', displayName: 'Any' }, 'Germany', 'celtic'), { people: 'celtic' }, 'no modern names in the first age, but the people are known');
  for (const [id, P] of Object.entries(NATION_NAMES)) if (P) assert.ok(P.male.length >= 5 && P.female.length >= 3 && P.family.length >= 4, id);
  const a = generatedPersonIdentity('celtic', 41, null, { civ: { eraId: 'modern', historicalRealmId: 'x', displayName: 'Japan' }, country: 'Japan' });
  assert.ok(NATION_NAMES.japanese.family.includes(a.name.split(' ')[0]), 'family name first');
});

test('a nation that ends the world with its own weapons wins nothing by surviving', () => {
  const st = structuredClone(usa.state), me = st.playerCivilizationId;
  const path = (s, id) => evaluateVictoryProgress(s, me).paths.find(p => p.id === id);
  st.space = { [me]: { colonies: [{ body: 'moon', arriveTurn: 0, level: 1 }], done: [], project: null } };
  st.doomsday = { clock: 40, treaties: {}, holders: {}, warned: 0, events: [], lastStrike: {}, extinct: 1 };
  assert.equal(path(st, 'ascension').won, true, 'a survivor of someone else\'s war ascends');
  st.doomsday.culprits = [me];
  for (const c of Object.values(st.civilizations)) if (c.id !== me) c.alive = false;
  for (const t of Object.values(st.territories)) if (t.owner !== me) t.owner = null;
  assert.equal(path(st, 'ascension').won, false); assert.equal(path(st, 'domination').won, false, 'the last nation on a dead Earth has not conquered it');
});
