import test from 'node:test';
import assert from 'node:assert/strict';

import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { trackHolders } from '../honor-of-empires/web/src/sim/future.js';
import { DOOM_START_TECHS } from '../honor-of-empires/web/src/data/future.js';

function session(startEra) {
  const settings = { difficulty: 'Classic', aiDensity: 'Low', aiMix: 'Balanced Mix', naturalDisasters: false, wondersEnabled: true, pace: 'Standard', eventsMode: 'Off', startingResources: 'Standard', customCapitalName: '', customColorHex: '', customFlagMotif: '', customTraits: [], startEra, selectedNationId: null, people: 'Woodland People', seed: 3 };
  const p = previewWorld(settings);
  return Session.newGame({ settings, people: settings.people, playerName: 'Test', homelandId: p.eligible[0], seed: p.seed, world: p.world });
}

test('the Doomsday Clock starts when any nation researches an endgame technology, Modern or Future', async () => {
  assert.ok(DOOM_START_TECHS.includes('nuclear_fission'));
  const early = session('industrial');
  await early.endTurn();
  assert.equal(early.state.doomsday, undefined, 'no endgame technology, no Clock');
  const s = session('modern');
  const holder = Object.values(s.state.civilizations).some(c => s.state.research[c.id]?.known.includes('nuclear_fission'));
  if (!holder) s.commitImmediate(d => { d.research[d.playerCivilizationId].known.push('nuclear_fission'); return { ok: true }; });
  await s.endTurn();
  assert.ok(s.state.doomsday, 'the Clock is running');
  assert.ok((s.state.newsLog || []).some(n => /DOOMSDAY CLOCK STARTS/.test(n.text)));
});

test('a nuclear-armed nation counts as a weapons-of-mass-destruction threat', () => {
  const st = structuredClone(session('modern').state);
  const c = Object.values(st.civilizations).find(x => x.alive && !x.isTribe);
  c.nuclear = true; c.nuclearDisarmed = false;
  assert.ok(trackHolders(st, 'wmd').holders.includes(c.id));
  c.nuclearDisarmed = true;
  assert.ok(!trackHolders(st, 'wmd').holders.includes(c.id), 'disarmament removes the threat');
});
