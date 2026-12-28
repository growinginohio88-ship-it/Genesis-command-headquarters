import test from 'node:test';
import assert from 'node:assert/strict';

import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { evaluateVictoryProgress, medianEraOf, WORLD_MIN_ERA } from '../honor-of-empires/web/src/sim/victory.js';
import { ERA_BY_ID } from '../honor-of-empires/web/src/data/rules.js';

function session(startEra = 'industrial') {
  const settings = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: false, wondersEnabled: true, pace: 'Standard', eventsMode: 'Off', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra, selectedNationId: null, people: 'Woodland People', seed: 11 };
  const p = previewWorld(settings);
  return Session.newGame({ settings, people: settings.people, playerName: 'Test', homelandId: p.eligible[0], seed: p.seed, world: p.world });
}

test('Wonder & Legacy and World Hegemony wait for the world to reach the Modern era', () => {
  const s = session('industrial');
  const st = structuredClone(s.state);
  assert.ok(medianEraOf(st) < WORLD_MIN_ERA);
  const pid = st.playerCivilizationId;
  for (const c of Object.values(st.civilizations)) if (c.id === pid) c.eraId = 'modern';
  st.wonders = { built: Object.fromEntries([1, 2, 3, 4, 5].map(i => [`w${i}`, { owner: pid }])) };
  const v = evaluateVictoryProgress(st, pid);
  assert.equal(v.paths.find(p => p.id === 'cultural').won, false);
  assert.match(v.paths.find(p => p.id === 'cultural').detail, /opens when most of the world is Modern/);
});

test('era index lookup is consistent for the median', () => {
  assert.equal(ERA_BY_ID.modern.index, WORLD_MIN_ERA);
});


test('Galactic Hegemony needs Future era, distinct arrived colonies, mature settlements, interstellar reach and real megaprojects for later starts', () => {
  const st = structuredClone(session('modern').state), id = st.playerCivilizationId;
  st.turn = 200;
  st.space = {[id]: {colonies: ['orbit','moon','mars','asteroids'].map(body => ({body, arriveTurn:1})), done:['orbital_ring']}};
  const path = () => evaluateVictoryProgress(st,id).paths.find(p=>p.id==='exodus');
  assert.equal(path().won,false);
  st.civilizations[id].eraId='future';
  st.turn=120; assert.equal(path().won,false);
  st.turn=150; assert.equal(path().won,false,'waiting alone never grants victory');
  st.space[id].colonies.push({body:'venus',arriveTurn:1},{body:'outer_moons',arriveTurn:1},{body:'proxima',arriveTurn:1});
  st.space[id].done.push('space_elevator','generation_ark');
  assert.equal(path().won,false,'outposts alone are not a mature off-world civilization');
  for(const col of st.space[id].colonies)col.level=3;
  st.turn=20; assert.equal(path().won,true,'real accomplishments, not turn number');
  const star=st.space[id].colonies.at(-1);star.arriveTurn=21;
  assert.equal(path().won,false,'in-transit outposts do not qualify');
  star.arriveTurn=1;
  st.settings.startEra='future';
  assert.equal(path().won,false,'Future starts must accomplish more than Modern starts');
  st.space[id].colonies.push({body:'barnard',level:3,arriveTurn:1},{body:'tau_ceti',level:3,arriveTurn:1});
  st.space[id].done.push('global_mind');
  assert.equal(path().won,true);
  st.space[id].colonies.pop(); assert.equal(path().won,false);
});
