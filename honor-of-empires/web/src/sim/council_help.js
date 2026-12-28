/**
 * "Council, handle the rest" (27 Dec 2026). One tap lets the player's own council do the everyday work of a turn with the
 * ordinary rules and prices: study something, give every idle city a project, fill empty posts, rest worn-out armies. It
 * never declares war, signs treaties, changes laws or spends the treasury below its reserve.
 */
import { TECHS, TECH_BY_ID } from '../data/rules.js';
import { techEraAvailable, breakthroughShortfall } from './research.js';
import { techCost } from './future.js';
import { governorChoose } from './systems.js';
import { autoAppoint } from './great_people.js';
import { applyNow } from './instant_orders.js';
import { atWar } from './orders.js';

/** The study a sensible council would choose: cheap for its age, and what the nation lacks first. */
export function studyChoice(s, id) {
  const R = s.research?.[id]; if (!R || R.current) return null;
  const known = new Set(R.known || []), war = Object.entries(s.diplomacy || {}).some(([k, r]) => r.status === 'war' && k.split('|').includes(id)), per = {};
  for (const k of known) { const b = TECH_BY_ID[k]?.branch; if (b) per[b] = (per[b] || 0) + 1; }
  const open = TECHS.filter(t => !t.repeatable && !t.locked && !t.doomsday && !known.has(t.id) && t.requires.every(r => known.has(r)) && techEraAvailable(s, id, t.id) && !breakthroughShortfall(s, id, t.id));
  const score = t => techCost(s, id, t) * (t.breakthrough ? .5 : 1) * (1 + (per[t.branch] || 0) / Math.max(12, known.size) * .8) * (war && t.branch === 'military' ? .7 : 1);
  return open.sort((a, b) => score(a) - score(b) || a.id.localeCompare(b.id))[0] || null;
}
export function councilHandles(s, id) {
  const done = [], study = studyChoice(s, id);
  if (study && applyNow(s, { type: 'research', techId: study.id, civId: id, orderId: `council-${s.turn}-study`, expectedTurn: s.turn }).ok) done.push(`studies ${study.name}`);
  let built = 0; for (const t of Object.values(s.territories)) { const c = s.cities?.[t.id]; if (t.owner !== id || !c || c.ruins || c.siege || s.production?.[t.id]?.queue?.length) continue; s.production[t.id] ??= { queue: [] }; governorChoose(s, t); if (s.production[t.id].queue.length) built++; }
  if (built) done.push(`${built} ${built === 1 ? 'city has' : 'cities have'} new work`);
  const posts = autoAppoint(s, id); if (posts) done.push(`${posts} ${posts === 1 ? 'post' : 'posts'} filled`);
  let rested = 0; for (const a of Object.values(s.armies || {})) if (a.owner === id && !a.order && (a.opStance || 'normal') === 'normal' && ((a.morale ?? 70) < 45 || (a.fatigue || 0) > 60) && !Object.values(s.armies).some(x => x.territoryId === a.territoryId && x.owner !== id && atWar(s, id, x.owner))) { a.opStance = 'rest'; rested++; }
  if (rested) done.push(`${rested} tired ${rested === 1 ? 'army rests' : 'armies rest'}`);
  return { ok: true, done };
}
