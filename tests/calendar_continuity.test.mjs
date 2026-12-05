import test from 'node:test';
import assert from 'node:assert/strict';

import { ERAS, TECHS } from '../honor-of-empires/web/src/data/rules.js';
import { createSystems, calendarStep, eraStartYear, EXPECTED_TURNS_PER_TECH } from '../honor-of-empires/web/src/sim/systems.js';
import { eraTechCount } from '../honor-of-empires/web/src/sim/research.js';
import { fromSigned, toSigned } from '../honor-of-empires/web/src/sim/util.js';

// CEO directive 5 Dec 2026 (amends decision 15): one continuous date that never resets or jumps, but each era
// begins near its historic date; a race through the era arrives a little early.
function campaign(eraId = 'ancient', pace = 'Standard', known = []) {
  return {
    turn: 0,
    playerCivilizationId: 'player',
    civilizations: { player: { id: 'player', alive: true, eraId } },
    research: { player: { known: [...known] } },
    calendar: { ...fromSigned(eraStartYear(eraId)), eraId, part: 0 },
    settings: { pace },
    territories: {},
    armies: {},
    cities: {},
    historyLog: [],
  };
}
const now = (st) => toSigned(st.calendar) + (st.calendar.part || 0);
const techsOf = (eraId) => TECHS.filter(t => t.era === eraId && !t.repeatable).map(t => t.id);

test('every turn moves the date forward by the reported step, never backward', () => {
  for (const era of ERAS) {
    const state = campaign(era.id);
    const systems = createSystems();
    for (let i = 0; i < 25; i++) {
      const before = now(state);
      systems.calendarAdvances(state);
      assert.ok(state.calendar.step > 0, era.id + ' step is positive');
      assert.ok(Math.abs(now(state) - before - state.calendar.step) < 0.01, era.id + ' date moves by the step');
    }
  }
});

test('an era change alters the next step without snapping the continuous date', () => {
  const state = campaign('ancient');
  const systems = createSystems();
  systems.calendarAdvances(state);
  const afterAncient = now(state);
  state.civilizations.player.eraId = 'bronze';
  systems.calendarAdvances(state);
  assert.ok(now(state) > afterAncient, 'date keeps moving forward');
  assert.ok(now(state) < -4400, 'Bronze reference start (3300 BC) must not reset campaign time');
});

test('world pace scales the step with research speed', () => {
  const step = (pace) => calendarStep(campaign('iron', pace), 'iron', null);
  assert.ok(step('Quick') > step('Standard'));
  assert.ok(step('Standard') > step('Slow'));
});

test('an era researched at the expected pace ends near its historic date', () => {
  for (const era of ERAS.filter(e => e.index < 7)) {
    const next = ERAS.find(e => e.index === era.index + 1);
    const state = campaign(era.id);
    const systems = createSystems();
    const ids = techsOf(era.id), turns = Math.round(eraTechCount(era.id) * EXPECTED_TURNS_PER_TECH);
    for (let t = 0; t < turns; t++) {
      const want = Math.floor((t + 1) / turns * ids.length);
      state.research.player.known = ids.slice(0, want);
      systems.calendarAdvances(state);
    }
    const span = eraStartYear(next.id) - eraStartYear(era.id);
    const gap = eraStartYear(next.id) - now(state);
    assert.ok(gap >= -2 && gap < span * 0.12, `${era.id}: ends ${Math.round(gap)} years before ${next.id} begins (span ${span})`);
  }
});

test('racing through an era arrives a little early, never after the historic date', () => {
  const era = ERAS.find(e => e.id === 'medieval'), next = ERAS.find(e => e.id === 'renaissance');
  const state = campaign(era.id);
  const systems = createSystems();
  const ids = techsOf(era.id), share = 0.62, turns = Math.round(ids.length * share * 3);
  for (let t = 0; t < turns; t++) {
    state.research.player.known = ids.slice(0, Math.floor((t + 1) / turns * ids.length * share));
    systems.calendarAdvances(state);
  }
  const span = eraStartYear(next.id) - eraStartYear(era.id);
  const early = eraStartYear(next.id) - now(state);
  assert.ok(early > 0 && early < span * 0.45, `arrives ${Math.round(early)} years early (span ${span})`);
});
