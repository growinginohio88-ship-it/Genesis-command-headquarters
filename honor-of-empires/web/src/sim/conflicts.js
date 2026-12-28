/**
 * The named conflicts of a historical start (data/conflict_events.js): when each one comes up, who plays the two sides,
 * and who else is asked. The cards and their effects are those of the quarrels (sim/friction.js).
 * State: state.conflicts = { last: turn, done: { conflictId: turn }, watched: turn }.
 */
import { CONFLICTS } from '../data/conflict_events.js';
import { EVENT_BY_ID } from '../data/events.js';
import { pairKey, hashString } from './util.js';
import { choose } from './friction.js';
import { INTERWAR, openingOf } from '../data/interwar.js';
import { registerWarRoad, onWarRoad, advanceWarRoad, spreadWar, roadBook, dateOf, roadDue } from './war_road.js';
import { WAR_CRIES } from '../data/war_road.js';

var API; // filled by sim/events.js; no value here, as it may be filled before this line runs
export const registerConflicts = api => { API = api; registerWarRoad(api); };
const GAP = 4; // turns between two conflicts, so that a crisis has the stage to itself
const book = s => { const c = s.conflicts ??= {}; c.done ??= {}; return c; };
const roll = (s, ...k) => (hashString(`conflict:${s.meta?.seed ?? s.rngSeed ?? 0}:${k.join(':')}`) % 10000) / 10000;
const relOf = (s, a, b) => s.diplomacy?.[pairKey(a, b)];
const free = (s, a, b) => { const r = relOf(s, a, b); return !r || r.status === 'peace' && !r.overlord && !((r.truceUntil || 0) > s.turn); };

/** Each conflict has its own turn inside its window, fixed by the seed: two campaigns do not get the same calendar. */
export const conflictDueTurn = (s, x) => x.years ? (dateOf(s) + 1e-6 >= roadDue(s, x) ? s.turn : Infinity) : x.from + Math.floor(roll(s, 'when', x.id) * (x.to - x.from + 1));

/** Who stands on the two sides today, or null when the world has moved on. */
export function castConflict(s, x) {
  const alive = Object.values(s.civilizations).filter(c => c.alive && !c.isTribe), named = n => alive.find(c => c.homeName === n && c.historicalRealmId);
  const power = c => API?.knownPower?.(s, c.id, c.id) || 0;
  const start = s.settings?.startEra ?? s.meta?.settings?.startEra ?? 'ancient', wild = x.a.startsWith('*');
  if (!wild && start !== x.era) return null; // these nations belong to the start of that age
  if (!wild && (x.opening || x.era) !== openingOf(s)) return null; // 1930 and 2026 are two openings of one age
  if (x.after && dateOf(s) < x.after) return null;
  const pick = (spec, not) => {
    for (const n of spec.split('|')) {
      if (!n.startsWith('*')) { const c = named(n); if (c && c.id !== not?.id && (!not || free(s, not.id, c.id))) return c; continue; }
      const pool = alive.filter(c => c.id !== not?.id && c.eraId === x.era).map(c => [c, power(c)]).sort((p, q) => q[1] - p[1] || p[0].id.localeCompare(q[0].id));
      if (n === '*strong') { const top = pool.slice(0, 6), mine = top.find(p => p[0].isPlayer); return (mine && roll(s, 'mine', x.id) < .6 ? mine : top[Math.floor(roll(s, 'strong', x.id) * top.length)])?.[0] || null; }
      const strength = power(not), weak = pool.filter(p => p[1] < strength * .45 && free(s, not.id, p[0].id)).map(p => [p[0], (relOf(s, not.id, p[0].id)?.opinion || 0) + 30 * roll(s, 'weak', x.id, p[0].id)]).sort((p, q) => p[1] - q[1] || p[0].id.localeCompare(q[0].id));
      if (weak.length) return weak[0][0];
    }
    return null;
  };
  const a = pick(x.a), b = a && pick(x.b, a);
  return a && b && a.id !== b.id && free(s, a.id, b.id) ? { a: a.id, b: b.id } : null;
}
/** A later card only comes while it still makes sense: the war is still on, or the peace still holds. */
export function conflictCardFits(s, civId, ev, targetId) {
  if (!s.civilizations?.[targetId]?.alive) return false;
  const st = relOf(s, civId, targetId)?.status || 'peace';
  return ev.role === 'w' ? st === 'war' : ev.role === 'p' ? st === 'peace' : true;
}
const resolveAi = (s, id, ev, other, fate = null) => { const i = fate != null && !(s.histEvents?.pending?.[id]?.choices?.[0]?.locked) && roll(s, 'fate', ev.id) < fate ? 0 : choose(s, id, other, ev); API?.resolve?.(s, id, ev.id, i, null); if (s.histEvents?.pending?.[id]?.id === ev.id) delete s.histEvents.pending[id]; return ev.choices[i]; };
/** A computer ruler answers the later cards of his own conflict at once. */
export function answerConflictCard(s, id) { const p = s.histEvents?.pending?.[id], ev = p && EVENT_BY_ID[p.id]; if (ev?.conflict) resolveAi(s, id, ev, p.targetId); }

/** A dated war strikes everybody it struck: Denmark with Norway, the Low Countries together (`also`), and calls the pact (`call`). */
export function spreadConflict(s, id, a, b, say) { const x = CONFLICTS.find(q => q.id === id); if (x?.years) spreadWar(s, x, a, b, say); }
export function advanceConflicts(s, say) {
  if ((s.settings?.eventsMode || 'Standard') === 'Off' || !s.territories || !s.civilizations || !s.resources || s.settings?.campaign) return;
  const K = book(s), pid = s.playerCivilizationId, me = s.civilizations[pid], pending = s.histEvents?.pending;
  if (advanceWarRoad(s, say)) return;
  const road = onWarRoad(s) && dateOf(s) < 1947;
  if (!road && s.turn - (K.last ?? -99) < GAP) return;
  // Conflicts of the player's own nation go first.
  const due = CONFLICTS.filter(x => K.done[x.id] == null && conflictDueTurn(s, x) <= s.turn && s.civilizations && (s.calendar?.eraId === x.era) && (!x.opening || x.opening === openingOf(s)) && (!x.after || dateOf(s) >= x.after) && (!x.needs || !road || roadBook(s).flags[x.needs] != null)).sort((p, q) => Number([q.a, q.b].includes(me?.homeName)) - Number([p.a, p.b].includes(me?.homeName)) || conflictDueTurn(s, p) - conflictDueTurn(s, q) || p.id.localeCompare(q.id));
  for (const x of due) {
    const cast = castConflict(s, x);
    if (!cast) { if (x.years ? dateOf(s) > x.years[1] + 1 : s.turn > x.to + 12) K.done[x.id] = -1; continue; } // the moment has passed
    const role = cast.a === pid ? 'a' : cast.b === pid ? 'b' : null;
    if (role && pending?.[pid]) return; // wait for a free moment rather than lose the player's own story
    K.done[x.id] = K.last = s.turn;
    const ev = EVENT_BY_ID[`cf_${x.id}_${role || 'a'}`], A = s.civilizations[cast.a], B = s.civilizations[cast.b];
    relOf(s, cast.a, cast.b) || API?.meet?.(s, cast.a, cast.b);
    if (role) { API?.present?.(s, pid, ev.id, role === 'a' ? cast.b : cast.a); say?.({ kind: 'event', text: `${ev.title}: ${ev.subtitle}.`, civIds: [pid], importance: 3 }); return; }
    API?.present?.(s, cast.a, ev.id, cast.b); const ch = resolveAi(s, cast.a, ev, cast.b, x.fate); if (x.years && ch.friction.war) spreadWar(s, x, cast.a, cast.b, say);
    say?.({ kind: 'event', text: `${x.title}: ${A.displayName} and ${B.displayName}. ${ch.label.replaceAll('{partner}', B.displayName)}.`, civIds: [cast.a, cast.b], importance: 2, public: true });
    if (x.years) { // on the road to the Second World War the player may go in on the victim's side
      if (ch.friction.war && me?.alive && !pending?.[pid] && ![cast.a, cast.b].includes(pid) && s.turn - (K.watched ?? -99) >= 3 && relOf(s, cast.a, cast.b)?.status === 'war' && !['war', 'alliance'].includes(relOf(s, pid, cast.a)?.status) && relOf(s, pid, cast.b)?.status !== 'war') {
        K.watched = s.turn; for (const id of [cast.a, cast.b]) relOf(s, pid, id) || API?.meet?.(s, pid, id); API?.present?.(s, pid, 'wr_watch', cast.b, { other: A.displayName, otherId: cast.a, title: x.title, text: WAR_CRIES[`cf_${x.id}`] });
      }
      if (pending?.[pid]) return; continue;
    }
    if (ch.friction.war && me?.alive && !pending?.[pid] && s.turn - (K.watched ?? -99) >= 8 && free(s, pid, cast.a) && free(s, pid, cast.b) && relOf(s, cast.a, cast.b)?.status === 'war') {
      K.watched = s.turn; API?.present?.(s, pid, 'cf_watch', cast.b, { other: A.displayName, otherId: cast.a, title: x.title });
    }
    return;
  }
}
