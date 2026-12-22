/** Era calendar (amended decision 15). Technology moves the era; the date follows research toward the era's
 *  core (breakthrough) tech, so a nation reaches the next era on its historical date, however long that takes. */
import { ERAS, TECHS, START_YEAR } from '../data/rules.js';
import { techCost } from './future.js';
import { breakthroughNeed } from './research.js';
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
  // Count actual completed breadth, regardless of which branches the nation chooses.
  // Old calendar only counted the shortest prerequisite path and reached a plateau
  // before the other mandatory technologies were researched.
  const known=new Set(R.known||[]);
  const fraction=t=>known.has(t.id)?1:clamp((R.current===t.id?R.progress||0:R.partial?.[t.id]||0)/Math.max(1,techCost(s,civId,t)),0,1);
  const need=Math.max(1,breakthroughNeed(era));
  const breadth=TECHS.filter(t=>t.era===era&&!t.repeatable&&!t.breakthrough).map(fraction).sort((a,b)=>b-a).slice(0,need).reduce((sum,n)=>sum+n,0)/need;
  return clamp(.85*breadth+.15*fraction(core),0,1);
}

/** Years the shared calendar moves this turn. The date never goes backward. */
export function eraCalendarStep(s, civId, eraId, mult = 1) {
  const i = Math.max(0, ERAS.findIndex(e => e.id === eraId));
  // a campaign that opened inside this era counts from its own opening date and the knowledge it opened with
  const origin = s.calendarOrigin?.eraId === ERAS[i].id ? s.calendarOrigin : null;
  const start = origin?.year ?? ERAS[i].startYear ?? START_YEAR;
  const next = ERAS[i + 1];
  let p = next ? coreTechProgress(s, civId) : null;
  if (origin && p != null) {
    if (origin.progress == null) origin.progress = p;
    p = clamp((p - origin.progress) / Math.max(0.05, 1 - origin.progress), 0, 1);
  }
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
