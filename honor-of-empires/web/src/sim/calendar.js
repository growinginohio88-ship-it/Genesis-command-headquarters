/** Era calendar (amended decision 15; world-wide since 22 Dec 2026). Technology moves the era; the date follows the
 *  research of the world's typical nations and of the player, so ages arrive on their historical dates. */
import { ERAS, TECHS, START_YEAR } from '../data/rules.js';
import { campaignOf } from '../data/active_map.js';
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

/** Where a nation stands in history: 2.5 is half way through the Iron Age. */
function historyPosition(s, civId, exact) {
  const i = Math.max(0, ERAS.findIndex(e => e.id === s.civilizations[civId]?.eraId));
  if (i >= ERAS.length - 1) return ERAS.length - 1;
  if (exact) return i + (coreTechProgress(s, civId) ?? 0);
  let n = 0; for (const id of s.research?.[civId]?.known || []) if (ERA_NODE.get(id) === ERAS[i].id) n++;
  return i + 0.85 * clamp(n / Math.max(1, breakthroughNeed(ERAS[i].id)), 0, 1);
}
const ERA_NODE = new Map(TECHS.filter(t => !t.repeatable && !t.breakthrough).map(t => [t.id, t.era]));
/** The date belongs to the world, not to one nation: it follows the typical nations (the middle half of the table),
 *  leaning toward the player's own progress. A leader is then ahead of its time and a laggard behind it. */
export const PLAYER_DATE_WEIGHT = 0.3;
export function worldPosition(s, civId) {
  const own = historyPosition(s, civId, true);
  const all = Object.values(s.civilizations || {}).filter(c => c.alive && !c.isTribe).map(c => c.id === civId ? own : historyPosition(s, c.id, false)).sort((a, b) => a - b);
  if (all.length < 2) return own;
  const mid = all.slice(Math.floor(all.length / 4), Math.ceil(all.length * 3 / 4));
  return PLAYER_DATE_WEIGHT * own + (1 - PLAYER_DATE_WEIGHT) * mid.reduce((a, b) => a + b, 0) / mid.length;
}
/** Years the shared calendar moves this turn. The date never goes backward. */
export function eraCalendarStep(s, civId, eraId, mult = 1) {
  if (campaignOf(s) === 'isles') return 1; // the tutorial campaign counts plain years
  const pos = worldPosition(s, civId), last = ERAS.length - 1;
  let i = Math.min(last, Math.floor(pos));
  // a campaign that opened inside an era counts from its own opening date and the knowledge it opened with
  const origin = s.calendarOrigin, oi = origin ? ERAS.findIndex(e => e.id === origin.eraId) : -1;
  if (origin && origin.progress == null) origin.progress = pos - oi;
  const now = toSigned(s.calendar) + (s.calendar.part || 0);
  let target, end;
  if (i >= last) target = ERAS[last].startYear;
  else {
    const fromOrigin = oi >= 0 && i <= oi; if (fromOrigin) i = oi;
    end = ERAS[i + 1].startYear;
    const start = fromOrigin ? origin.year : ERAS[i].startYear ?? START_YEAR;
    const p = fromOrigin ? clamp((pos - oi - origin.progress) / Math.max(0.05, 1 - origin.progress), 0, 1) : pos - i;
    target = start + (end - start) * p;
  }
  // in the Future the years run on by themselves
  const future = ERAS.findIndex(e => e.id === eraId) >= last ? Math.max(CREEP, (FUTURE_END_YEAR - ERAS[last].startYear) / FUTURE_TURNS * mult) : 0;
  let step = target - now;
  if (now < 0 && target >= 0) step -= 1; // there is no year 0
  // idle creep stops short of the next era: only research gets the world there
  const creep = end == null ? 0 : Math.max(0, Math.min(CREEP, end - CREEP - now));
  return Math.max(creep, step, step > 0 ? 0 : future);
}
