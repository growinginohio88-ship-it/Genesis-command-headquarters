import test from 'node:test';
import assert from 'node:assert/strict';

import { ERAS, TECHS, TECH_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { createSystems } from '../honor-of-empires/web/src/sim/systems.js';
import { researchPath } from '../honor-of-empires/web/src/sim/research.js';
import { fromSigned, toSigned } from '../honor-of-empires/web/src/sim/util.js';

const startOf = (i) => ERAS[i].startYear ?? -4500;
const coreOf = (era) => TECHS.find(t => t.era === era && t.breakthrough && t.advancesTo);
const pathOf = (era) => researchPath({ research: { x: { known: [] } } }, 'x', coreOf(era).id).filter(id => TECH_BY_ID[id].era === era);

function campaign(i) {
  return {
    turn: 0, playerCivilizationId: 'player',
    civilizations: { player: { id: 'player', alive: true, eraId: ERAS[i].id } },
    research: { player: { known: [], current: null, progress: 0 } },
    calendar: { ...fromSigned(startOf(i)), eraId: ERAS[i].id, part: 0 },
    settings: { pace: 'Standard' }, territories: {}, armies: {}, cities: {}, historyLog: [],
  };
}
const tick = (s) => createSystems().calendarAdvances(s);

test('reaching the next era lands on its historical date, fast or slow', () => {
  ERAS.slice(0, -1).forEach((era, i) => {
    for (const idle of [0, 20]) {
      const s = campaign(i);
      let last = startOf(i);
      for (const id of pathOf(era.id).slice(0, -1)) {
        for (let t = 0; t <= idle; t++) tick(s);
        s.research.player.known.push(id); tick(s);
        assert.ok(toSigned(s.calendar) >= last && toSigned(s.calendar) < ERAS[i + 1].startYear, era.id);
        last = toSigned(s.calendar);
      }
      s.civilizations.player.eraId = ERAS[i + 1].id;
      s.research.player.known.push(coreOf(era.id).id);
      tick(s);
      assert.equal(toSigned(s.calendar), ERAS[i + 1].startYear, era.id);
    }
  });
});

test('time alone never reaches the next era date', () => {
  const s = campaign(2);
  for (let t = 0; t < 3000; t++) tick(s);
  assert.ok(toSigned(s.calendar) < ERAS[3].startYear);
  assert.equal(s.civilizations.player.eraId, 'iron');
});

test('calendar counts progress from a branch outside the core prerequisites',async()=>{
 const {coreTechProgress}=await import('../honor-of-empires/web/src/sim/calendar.js');
 const s=campaign(0), core=coreOf('ancient'), direct=new Set(pathOf('ancient'));
 const extra=TECHS.find(t=>t.era==='ancient'&&!t.breakthrough&&!t.repeatable&&!direct.has(t.id));
 assert.ok(extra);
 const before=coreTechProgress(s,'player');
 s.research.player.known.push(extra.id);
 assert.ok(coreTechProgress(s,'player')>before);
});
