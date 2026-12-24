/**
 * The guided story of the War for the Isles: where it stands, what counts as done, and what a decision does.
 * The story lives in the campaign itself (state.story), so a save resumes it and the rivals feel its effects.
 */
import { STORIES, TASKS } from '../data/isles_story.js';
import { pairKey } from './util.js';
import { terr, pushNews } from './world.js';
import { zonesOf } from './sea.js';
import { orderContext, makePeace } from './systems.js';
import { assignGreatPerson } from './orders.js';
import { addOpinion } from './opinion.js';
import { addClaim } from './claims.js';
import { ensureGovernance, addMod } from './governance.js';
import { seatRuler } from './succession.js';
import { isFleet, isAirGroup, unitCount } from './effects.js';
import { campaignOf } from '../data/active_map.js';

const PID = s => s.playerCivilizationId, lands = s => Object.values(s.territories).filter(t => t.owner === PID(s)).length;
const byName = (s, name) => Object.values(s.civilizations).find(c => c.displayName === name && c.alive) || null, rel = (s, a, b) => s.diplomacy?.[pairKey(a, b)];
export const storyFor = s => { const c = s?.civilizations?.[PID(s)]; return campaignOf(s) === 'isles' ? STORIES[c?.historicalRealmId] || STORIES[c?.nationId] || null : null; };
const base = s => ({ turn: s.turn, lands: lands(s), wars: warsOf(s).length, friends: friendsOf(s) });
const warsOf = s => Object.entries(s.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(PID(s))).map(([k]) => k.split('|').find(x => x !== PID(s)));
const friendsOf = s => Object.entries(s.diplomacy || {}).filter(([k, r]) => k.split('|').includes(PID(s)) && (r.status === 'alliance' || r.overlord === PID(s) || r.trade)).length;

export function beginStory(d) { if (!storyFor(d) || d.story) return false; d.story = { at: 0, flags: {}, path: [], told: 0, base: base(d), learnTo: storyFor(d).beats.findIndex(b => b.task === 'next'), goal: storyFor(d).goal }; return true; }
/** The land the story points at now. A prize already ours gives way to the next one, then to the weakest neighbour. */
export function prizeOf(s, n = 0) {
  const st = storyFor(s), pid = PID(s); if (!st) return null; const free = id => s.territories[id] && s.territories[id].owner && s.territories[id].owner !== pid && !friend(s, s.territories[id].owner);
  const id = st.prizes.slice(n).find(free) || st.prizes.find(free) || nearest(s); return id ? { id, owner: s.territories[id].owner } : null;
}
const friend = (s, id) => { const r = rel(s, PID(s), id); return r?.status === 'alliance' || r?.overlord === PID(s); };
/** Nobody left to fight over land: the closest shore that is not a friend's. */
function across(s, foe) { const home = terr(s.civilizations[PID(s)].capitalId); if (!home) return null; return Object.values(s.territories).filter(t => t.owner && t.owner !== PID(s) && !friend(s, t.owner)).map(t => ({ id: t.id, d: Math.hypot(terr(t.id).lx - home.lx, terr(t.id).ly - home.ly) })).sort((a, b) => foe(a.id) - foe(b.id) || a.d - b.d)[0]?.id || null; }
function nearest(s) {
  const pid = PID(s), power = id => Object.values(s.armies).filter(a => a.owner === id).reduce((n, a) => n + unitCount(a.units), 0), out = [];
  for (const t of Object.values(s.territories)) if (t.owner === pid) for (const n of terr(t.id).adj) { const o = s.territories[n]?.owner; if (o && o !== pid && !friend(s, o)) out.push(n); }
  const foe = id => rel(s, pid, s.territories[id].owner)?.status === 'war' ? 0 : 1; // finish one war before the next
  return out.sort((a, b) => foe(a) - foe(b) || power(s.territories[a].owner) - power(s.territories[b].owner) || a.localeCompare(b))[0] || across(s, foe);
}
/** The beat on show, with its words filled in. */
export function storyBeat(s) {
  const st = storyFor(s), q = s.story; if (!st || !q || q.closed) return null; const b = st.beats[q.at]; if (!b) return null;
  const p = prizeOf(s, b.prize || 0), fill = x => String(x || '').replaceAll('{prize}', p ? s.cities[p.id]?.name || terr(p.id).name : 'the next province').replaceAll('{goal}', st.goal).replaceAll('{foe}', p ? s.civilizations[p.owner]?.displayName : 'a rival');
  const tasks = st.beats.filter(x => x.task).length, nth = st.beats.slice(0, q.at + 1).filter(x => x.task).length;
  if (b.scene) return { kind: 'scene', id: b.scene, story: st, year: b.year, title: b.title, text: b.text, was: b.was, choices: b.choices.map((c, i) => ({ ...c, i })).filter(c => !c.if || q.flags[c.if] != null) };
  const t = TASKS[b.task], w = b.alt && q.flags[b.alt.flag] != null ? b.alt : b; return { kind: 'task', id: b.task, story: st, title: fill(w.title), text: fill(w.text), goal: fill(t.goal), also: fill(t.also), prize: p, task: t, nth, tasks, done: taskDone(s, b, t, p) };
}
const d_cool = s => s.governance?.[PID(s)]?.cooldowns || {};
const queued = s => Object.values(s.production || {}).some(p => (p.queue || []).length);
/** Whether the realm already shows what the task asks for. */
function taskDone(s, b, t, p) {
  const pid = PID(s), q = s.story, B = q.base; if (q.gave === q.at) return true;
  switch (b.task) {
    case 'trade': return Object.entries(s.diplomacy).some(([k, r]) => r.trade && k.split('|').includes(pid));
    case 'turn': return s.turn > B.turn;
    case 'commander': return Object.values(s.armies).some(a => a.owner === pid && a.generalId);
    case 'war': return warsOf(s).length > 0;
    case 'attack': return Object.values(s.activeEngagements || {}).some(e => e.attackerId === pid) || Object.values(s.cities).some(c => c.siege?.by === pid) || Object.values(s.armies).some(a => a.owner === pid && a.order?.stance === 'attack') || lands(s) > B.lands;
    case 'capture': case 'next': return lands(s) > B.lands;
    case 'hold': return Object.values(s.territories).some(x => x.owner === pid && x.id !== s.civilizations[pid].capitalId && (x.integration ?? 100) < 100 && (x.governorId || unitCount(s.cities[x.id]?.garrison || {}) > 0));
    case 'sea': return Object.values(s.armies).some(a => a.owner === pid && isFleet(a) && (a.order || String(a.territoryId).startsWith('Z') || /^s/i.test(String(a.territoryId))));
    case 'peace': return warsOf(s).length < B.wars || friendsOf(s) > B.friends;
    case 'crown': return Object.values(d_cool(s)).some(t => t >= B.turn);
    case 'win': return !!s.victoryRecord;
    default: return false;
  }
}
/** The player gave an order: does it answer the task? */
export function storyOrder(d, o) {
  const st = storyFor(d), b = st?.beats[d.story?.at]; if (!b?.task) return false; const t = TASKS[b.task];
  if (!t.orders?.includes(o.type) || o.type === 'assign_council' && !o.gpId) return false; d.story.gave = d.story.at; return true;
}
/** Something other than an order answered it: a look at the map, an act of rule. */
export function storyDeed(d, kind) { const b = storyFor(d)?.beats[d.story?.at]; if (b?.task !== kind) return false; d.story.gave = d.story.at; return true; }
/** Go on to the next beat. A finished task pays a little, because work should. */
export function storyNext(d, skipped = false) {
  const st = storyFor(d), q = d.story; if (!st || !q) return { ok: false }; const b = st.beats[q.at]; let paid = 0;
  if (b?.task && !skipped) { paid = 25 + q.told * 3; d.resources[PID(d)].gold += paid; q.told++; }
  q.at++; q.base = base(d); delete q.gave; lend(d, st.beats[q.at]); if (q.at >= st.beats.length) q.closed = true; return { ok: true, paid };
}
/** A ruler without ships is lent two, or the lesson of the sea could not be given. */
function lend(d, b) {
  const pid = PID(d); if (b?.task !== 'sea' || Object.values(d.armies).some(a => a.owner === pid && isFleet(a))) return; const port = [d.civilizations[pid].capitalId, ...Object.values(d.territories).filter(t => t.owner === pid).map(t => t.id)].find(id => zonesOf(id).length); if (!port) return;
  const id = `army-${String(d.meta.nextIds.army++).padStart(4, '0')}`; d.armies[id] = { id, owner: pid, territoryId: port, units: { cog: 2 }, generalId: null, order: null, name: 'The Merchants’ Ships' };
  pushNews(d, { kind: 'navy', text: `The merchants of ${d.cities[port]?.name || terr(port).name} lend you two ships.`, civIds: [pid], territoryId: port, importance: 2 });
}
export function storyChoose(d, i) {
  const beat = storyBeat(d), c = beat?.choices?.find(x => x.i === i); if (!c) return { ok: false, reason: 'Choose one of these.' };
  const q = d.story; q.path.push({ id: beat.id, title: beat.title, choice: c.label, history: !!c.history, year: beat.year }); if (c.flag) q.flags[c.flag] = d.turn;
  applyFx(d, c.fx || {}, beat); storyNext(d, true);
  pushNews(d, { kind: 'event', text: `${beat.title}: ${c.label.toLowerCase()}. ${c.history ? 'So it was.' : 'History takes another road.'}`, civIds: [PID(d)], importance: 2, eventTitle: beat.title });
  return { ok: true, summary: c.text, label: c.label, history: !!c.history };
}
function applyFx(d, f, beat) {
  const pid = PID(d), civ = d.civilizations[pid], r = d.resources[pid], ctx = orderContext(d), g = ensureGovernance(d, pid);
  for (const k of ['gold', 'food', 'influence', 'manpower']) if (f[k]) r[k] = Math.max(0, (r[k] || 0) + f[k]);
  if (f.mod) addMod(d, g, 'story_' + beat.id, f.mod.turns, f.mod.effects);
  if (f.rival) { const c = byName(d, f.rival.realm); if (c && c.id !== pid) addMod(d, ensureGovernance(d, c.id), 'story_' + beat.id, f.rival.turns, f.rival.effects); }
  for (const [name, n] of Object.entries(f.opinion || {})) { const c = byName(d, name); if (c && c.id !== pid) { addOpinion(d, c.id, pid, 'agreement', n); if (n > 0) addOpinion(d, pid, c.id, 'agreement', n); } }
  const peace = f.peace && byName(d, f.peace); if (peace && rel(d, pid, peace.id)?.status === 'war') makePeace(d, pid, peace.id);
  const ally = f.ally && byName(d, f.ally); if (ally && ally.id !== pid) { if (rel(d, pid, ally.id)?.status === 'war') makePeace(d, pid, ally.id); const R = (d.diplomacy[pairKey(pid, ally.id)] ??= { status: 'peace' }); if (!R.overlord) { R.status = 'alliance'; R.since = d.turn; } addOpinion(d, ally.id, pid, 'agreement', 40); }
  const free = f.free && byName(d, f.free); if (free) { for (const [k, R] of Object.entries(d.diplomacy)) if (k.split('|').includes(free.id) && R.overlord && R.overlord !== free.id && R.overlord !== pid) { delete R.overlord; R.status = 'peace'; } }
  const foe = f.war && byName(d, f.war); if (foe && foe.id !== pid && rel(d, pid, foe.id)?.status !== 'war') { const R = rel(d, pid, foe.id); if (R) { delete R.truceUntil; if (R.status === 'alliance' && !R.overlord) R.status = 'peace'; } if (!R?.overlord) ctx.diplomacy({ civId: pid, targetCivId: foe.id, action: 'declare_war' }); }
  const claim = f.claimAll && byName(d, f.claimAll); if (claim) for (const t of Object.values(d.territories)) if (t.owner === claim.id) addClaim(d, pid, t.id, 'forged', 40);
  const muster = (units, name) => { d.meta.nextIds.army ??= 1; const id = `army-${String(d.meta.nextIds.army++).padStart(4, '0')}`; d.armies[id] = { id, owner: pid, territoryId: civ.capitalId, units: { ...units }, generalId: null, order: null, name }; return id; };
  if (f.army) muster(f.army.units, f.army.name); if (f.fleet) muster({ fireship_dromon: 2 }, 'The Galleys of the Isles');
  const person = name => Object.values(d.greatPeople).find(p => p.civId === pid && p.alive !== false && p.name === name);
  if (f.lose) { const p = person(f.lose); if (p) { assignGreatPerson(d, { gpId: p.id, role: 'none' }); p.alive = false; p.diedTurn = d.turn; } }
  if (f.gp) { const had = new Set(Object.keys(d.greatPeople)); ctx.spawnGreatPerson(pid, null); const id = Object.keys(d.greatPeople).find(x => !had.has(x)), p = d.greatPeople[id]; if (p) Object.assign(p, { name: f.gp.name, portraitName: f.gp.name, trait: f.gp.trait, track: 'military', historical: true, tier: 4 }); }
  if (f.ruler) { const p = f.ruler.gp && person(f.ruler.gp); seatRuler(d, pid, p ? { id: 'gp:' + p.id, gpId: p.id, name: p.name, age: 32, traitId: f.ruler.trait, from: 'great' } : { id: 'story_' + beat.id, name: f.ruler.name || f.ruler.gp, age: f.ruler.age || 32, traitId: f.ruler.trait, from: 'story' }); }
}
export { queued, isAirGroup };
