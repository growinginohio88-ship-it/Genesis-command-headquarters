/** Era calendar (amended decision 15). Technology moves the era; the date follows research toward the era's
 *  core (breakthrough) tech, so a nation reaches the next era on its historical date, however long that takes. */
import { ERAS, TECHS, TECH_BY_ID, START_YEAR } from '../data/rules.js';
import { techCost } from './future.js';
import { researchPath } from './research.js';
import { toSigned, clamp } from './util.js';

export const FUTURE_END_YEAR = 2300;
const FUTURE_TURNS = 350;      // the Future has no core tech to aim at
const CREEP = 1 / 12;          // while the core path is idle the date still moves, a month a turn

/** Share (0..1) of the research along this era's core-tech path that the nation has done. */
export function coreTechProgress(s, civId) {
  const era = s.civilizations[civId]?.eraId;
  const core = TECHS.find(t => t.era === era && t.breakthrough && t.advancesTo);
  if (!core) return null;
  const R = s.research?.[civId] ?? { known: [] };
  let done = 0, total = 0;
  // the whole path inside this era, whether or not it is already known
  for (const id of researchPath({ research: { x: { known: [] } } }, 'x', core.id)) {
    const tech = TECH_BY_ID[id];
    if (tech.era !== era) continue;
    const cost = techCost(s, civId, tech);
    total += cost;
    if (R.known?.includes(id)) done += cost;
    else done += clamp(R.current === id ? R.progress || 0 : R.partial?.[id] || 0, 0, cost);
  }
  return total ? clamp(done / total, 0, 1) : 0;
}

/** Years the shared calendar moves this turn. The date never goes backward. */
export function eraCalendarStep(s, civId, eraId, mult = 1) {
  const i = Math.max(0, ERAS.findIndex(e => e.id === eraId));
  const start = ERAS[i].startYear ?? START_YEAR;
  const next = ERAS[i + 1];
  const p = next ? coreTechProgress(s, civId) : null;
  const now = toSigned(s.calendar) + (s.calendar.part || 0);
  // arriving in the Future lands on its start date, like every other era
  if (p == null) return now < start ? start - now : Math.max(CREEP, (FUTURE_END_YEAR - start) / FUTURE_TURNS * mult);
  const end = next.startYear;
  const target = start + (end - start) * p;
  // idle creep stops short of the next era: only the core tech gets you there
  const creep = Math.max(0, Math.min(CREEP, end - CREEP - now));
  let step = target - now;
  if (now < 0 && target >= 0) step -= 1; // there is no year 0
  return Math.max(creep, step);
}
