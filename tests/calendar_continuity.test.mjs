import test from 'node:test';
import assert from 'node:assert/strict';

import { ERAS } from '../honor-of-empires/web/src/data/rules.js';
import { createSystems } from '../honor-of-empires/web/src/sim/systems.js';
import { fromSigned, toSigned, yearsPerTurn, paceMult } from '../honor-of-empires/web/src/sim/util.js';

function campaign(eraId = 'ancient', pace = 'Standard') {
  return {
    turn: 0,
    playerCivilizationId: 'player',
    civilizations: { player: { id: 'player', alive: true, eraId } },
    calendar: { ...fromSigned(-4500), eraId, part: 0 },
    settings: { pace },
    territories: {},
    armies: {},
    cities: {},
    historyLog: [],
  };
}

test('each completed turn advances the authoritative date by the player era yearsPerTurn', () => {
  for (const era of ERAS) {
    const state = campaign(era.id);
    const before = toSigned(state.calendar);
    createSystems().calendarAdvances(state);
    const expected = yearsPerTurn(era.id) * paceMult(state);
    assert.equal(state.calendar.step, Math.round(expected * 1000) / 1000, era.id + ' calendar step');
    assert.equal(toSigned(state.calendar) - before, Math.floor(expected + 1e-9), era.id + ' calendar date');
  }
});

test('era transition changes the next turn length without snapping the continuous date', () => {
  const state = campaign('ancient');
  const systems = createSystems();
  systems.calendarAdvances(state);
  const afterAncientTurn = toSigned(state.calendar);
  assert.equal(afterAncientTurn, -4490);

  state.civilizations.player.eraId = 'bronze';
  systems.calendarAdvances(state);
  assert.equal(state.calendar.step, yearsPerTurn('bronze'));
  assert.equal(toSigned(state.calendar), -4485);
  assert.notEqual(toSigned(state.calendar), -3300, 'Bronze era reference start year must not reset campaign time');
});

test('world pace scales yearsPerTurn consistently without using calendarYears metadata', () => {
  for (const pace of ['Quick', 'Standard', 'Slow']) {
    const state = campaign('bronze', pace);
    const before = toSigned(state.calendar);
    createSystems().calendarAdvances(state);
    const expected = yearsPerTurn('bronze') * paceMult(state);
    assert.equal(state.calendar.step, Math.round(expected * 1000) / 1000);
    assert.equal(toSigned(state.calendar) - before, Math.floor(expected + 1e-9));
  }
});
