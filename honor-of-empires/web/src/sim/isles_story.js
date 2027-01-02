/**
 * The guided story of the War for the Isles: where it stands, what counts as done, and what a decision does.
 * The story lives in the campaign itself (state.story), so a save resumes it and the rivals feel its effects.
 */
import { STORIES, TASKS } from '../data/isles_story.js';
import { pairKey } from './util.js';
import { terr, pushNews } from './world.js';
import { zonesOf } from './sea.js';
import { orderContext, makePeace, initializeBattleLabEngagement } from './systems.js';
import { assignGreatPerson } from './orders.js';
import { addOpinion } from './opinion.js';
import { addClaim } from './claims.js';
import { ensureGovernance, addMod } from './governance.js';
import { seatRuler } from './succession.js';
import { isFleet, isAirGroup, unitCount } from './effects.js';
import { campaignOf } from '../data/active_map.js';
import { UNIT_BY_ID } from '../data/rules.js';
import { TRACK_OF_TRAIT } from '../data/great_people.js';
import { absorb, cede } from './war_road.js';

const PID = s => s.playerCivilizationId, lands = s => Object.values(s.territories).filter(t => t.owner === PID(s)).length;
const byName = (s, name) => Object.values(s.civilizations).find(c => c.displayName === name && c.alive) || null, rel = (s, a, b) => s.diplomacy?.[pairKey(a, b)];
export const storyFor = s => { const c = s?.civilizations?.[PID(s)]; return campaignOf(s) === 'isles' ? STORIES[c?.historicalRealmId] || STORIES[c?.nationId] || null : null; };
const base = s => ({ turn: s.turn, lands: lands(s), wars: warsOf(s).length, friends: friendsOf(s) });
const warsOf = s => Object.entries(s.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(PID(s))).map(([k]) => k.split('|').find(x => x !== PID(s)));
const friendsOf = s => Object.entries(s.diplomacy || {}).filter(([k, r]) => k.split('|').includes(PID(s)) && (r.status === 'alliance' || r.overlord === PID(s) || r.trade)).length;

export function beginStory(d) {
  const st = storyFor(d); if (!st || d.story) return false;
  d.story = { at: 0, flags: {}, path: [], seen: [], told: 0, base: base(d), learnTo: st.beats.findIndex(b => b.task === 'next'), goal: st.goal }; settle(d); return true;
}
/** Whether an entry of the story belongs to the road the player took: `when` names a flag, or any one of several. */
const onRoad = (s, b) => !b.when || [b.when].flat().some(f => s.story.flags[f] != null);
/** A battle needs somebody to fight: a rival who is gone, or who kneels to the player, sends nobody. */
const fieldable = (s, b) => { if (!b.battle) return true; const foe = byName(s, b.foe); return !!foe && foe.id !== PID(s) && !friend(s, foe.id); };
/** Step over entries of the guided thread that do not belong to this road. */
function settle(s) { const st = storyFor(s), q = s.story; while (st.beats[q.at] && (!onRoad(s, st.beats[q.at]) || !fieldable(s, st.beats[q.at]))) q.at++; }
/** The chronicle: the first entry whose year has come. One a turn, and nothing while a battle is being fought. */
function due(s) {
  const q = s.story, st = storyFor(s), year = s.calendar?.year ?? 0; if (q.battle || q.last === s.turn) return null;
  return st.years.find(b => b.year <= year && !(q.seen || []).includes(b.scene || b.battle) && onRoad(s, b) && fieldable(s, b)) || null;
}
const entry = s => { const q = s.story, st = storyFor(s); if (!st || !q || q.closed) return null; if (q.battle) return [...st.beats, ...st.years].find(b => b.battle === q.battle.id) || null; return due(s) || st.beats[q.at] || null; };
/** The land the story points at now. A prize already ours gives way to the next one, then to the weakest neighbour. */
export function prizeOf(s, n = 0) {
  const st = storyFor(s), pid = PID(s); if (!st) return null; const free = id => s.territories[id] && s.territories[id].owner && s.territories[id].owner !== pid && !friend(s, s.territories[id].owner);
  const mine = n => s.territories[n]?.owner === pid, near = id => terr(id).adj.some(mine) || (terr(id).sea || []).some(mine);
  const fought = id => free(id) && near(id) && rel(s, pid, s.territories[id].owner)?.status === 'war', wars = warsOf(s).length > 0; // finish one war before the next
  const id = (wars && (st.prizes.slice(n).find(fought) || st.prizes.find(fought) || nearestFoe(s))) || st.prizes.slice(n).find(id => free(id) && near(id)) || st.prizes.find(id => free(id) && near(id)) || st.prizes.slice(n).find(free) || st.prizes.find(free) || nearest(s); return id ? { id, owner: s.territories[id].owner } : null;
}
const friend = (s, id) => { const r = rel(s, PID(s), id); return r?.status === 'alliance' || r?.overlord === PID(s); };
/** Nobody left to fight over land: the closest shore that is not a friend's. */
function across(s, foe) { const home = terr(s.civilizations[PID(s)].capitalId); if (!home) return null; return Object.values(s.territories).filter(t => t.owner && t.owner !== PID(s) && !friend(s, t.owner)).map(t => ({ id: t.id, d: Math.hypot(terr(t.id).lx - home.lx, terr(t.id).ly - home.ly) })).sort((a, b) => foe(a.id) - foe(b.id) || a.d - b.d)[0]?.id || null; }
const nearestFoe = s => { const id = nearest(s); return id && rel(s, PID(s), s.territories[id].owner)?.status === 'war' ? id : null; };
function nearest(s) {
  const pid = PID(s), power = id => Object.values(s.armies).filter(a => a.owner === id).reduce((n, a) => n + unitCount(a.units), 0), out = [];
  for (const t of Object.values(s.territories)) if (t.owner === pid) for (const n of terr(t.id).adj) { const o = s.territories[n]?.owner; if (o && o !== pid && !friend(s, o)) out.push(n); }
  const foe = id => rel(s, pid, s.territories[id].owner)?.status === 'war' ? 0 : 1; // finish one war before the next
  const wet = id => terr(id).adj.some(n => s.territories[n]?.owner === pid && !(terr(id).sea || []).includes(n)) ? 0 : 1; // land that can be walked to comes before land that needs a fleet
  return out.sort((a, b) => wet(a) - wet(b) || foe(a) - foe(b) || power(s.territories[a].owner) - power(s.territories[b].owner) || a.localeCompare(b))[0] || across(s, foe);
}
const unitName = id => UNIT_BY_ID[id]?.name || id;
/** The beat on show, with its words filled in. */
export function storyBeat(s) {
  const st = storyFor(s), q = s.story, b = st && q ? entry(s) : null; if (!b) return null;
  const p = prizeOf(s, b.prize || 0), fill = x => String(x || '').replaceAll('{prize}', p ? s.cities[p.id]?.name || terr(p.id).name : 'the next province').replaceAll('{goal}', st.goal).replaceAll('{foe}', p ? s.civilizations[p.owner]?.displayName : 'a rival').replaceAll('{unit}', unitName(b.unit)).replaceAll('{n}', b.n || 1);
  const tasks = st.beats.filter(x => x.task).length, nth = st.beats.slice(0, q.at + 1).filter(x => x.task).length;
  if (b.scene) return { kind: 'scene', id: b.scene, art: b.art || b.scene, story: st, year: b.year, title: b.title, text: b.text, was: b.was, choices: b.choices.map((c, i) => ({ ...c, i })).filter(c => !c.if || q.flags[c.if] != null) };
  if (b.battle) return { kind: 'battle', id: b.battle, art: b.art || b.battle, story: st, year: b.year, title: b.title, text: b.text, was: b.was, lesson: b.lesson, foe: b.foe, mine: b.mine, theirs: b.theirs, naval: !!b.naval, win: b.win, lose: b.lose, stage: !q.battle ? 'ready' : s.activeEngagements?.[q.battle.key] ? 'fighting' : 'over', key: q.battle?.key || null };
  const t = TASKS[b.task]; return { kind: 'task', id: b.task, story: st, title: fill(b.title), text: fill(b.text), goal: fill(t.goal), also: fill(t.also), prize: p, task: t, nth, tasks, done: taskDone(s, b, t, p) };
}
const d_cool = s => s.governance?.[PID(s)]?.cooldowns || {};
const queued = s => Object.values(s.production || {}).some(p => (p.queue || []).length);
/** Whether the realm already shows what the task asks for. */
function taskDone(s, b, t, p) {
  const pid = PID(s), q = s.story, B = q.base; if (q.gave === q.at) return true;
  switch (b.task) {
    case 'trade': return Object.entries(s.diplomacy).some(([k, r]) => r.trade && k.split('|').includes(pid));
    case 'muster': return Object.values(s.armies).filter(a => a.owner === pid).reduce((n, a) => n + (a.units[b.unit] || 0), 0) + Object.values(s.cities).reduce((n, c) => n + (s.territories[c.id || c.territoryId]?.owner === pid ? c.garrison?.[b.unit] || 0 : 0), 0) + Object.entries(s.production || {}).reduce((n, [tid, x]) => n + (s.territories[tid]?.owner === pid ? (x.queue || []).filter(k => k.kind === 'unit' && k.id === b.unit).reduce((m, k) => m + (k.count || 1), 0) : 0), 0) >= b.n;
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
  const st = storyFor(d), b = st?.beats[d.story?.at]; if (!b?.task || entry(d) !== b) return false; const t = TASKS[b.task];
  if (!t.orders?.includes(o.type) || o.type === 'assign_council' && !o.gpId) return false; d.story.gave = d.story.at; return true;
}
/** Something other than an order answered it: a look at the map, an act of rule. */
export function storyDeed(d, kind) { const b = storyFor(d)?.beats[d.story?.at]; if (b?.task !== kind) return false; d.story.gave = d.story.at; return true; }
/** What a finished task pays: work should. */
export const taskPay = q => 45 + q.told * 6;
/** Go on to the next beat. An entry of the chronicle is only ticked off; the guided thread moves one step. */
export function storyNext(d, skipped = false) {
  const st = storyFor(d), q = d.story; if (!st || !q) return { ok: false }; const b = entry(d); let paid = 0;
  if (b && st.years.includes(b)) { (q.seen ??= []).push(b.scene || b.battle); q.last = d.turn; settle(d); return { ok: true, paid }; }
  if (b?.task && !skipped) { paid = taskPay(q); d.resources[PID(d)].gold += paid; q.told++; }
  q.at++; settle(d); q.base = base(d); delete q.gave; lend(d, st.beats[q.at]); if (q.at >= st.beats.length) q.closed = true; return { ok: true, paid };
}
const ports = d => [d.civilizations[PID(d)].capitalId, ...Object.values(d.territories).filter(t => t.owner === PID(d)).map(t => t.id)].filter(id => d.territories[id].owner === PID(d) && zonesOf(id).length);
/** A ruler without ships is lent two, or the lesson of the sea could not be given. */
function lend(d, b) {
  const pid = PID(d); if (b?.task !== 'sea' || Object.values(d.armies).some(a => a.owner === pid && isFleet(a))) return; const port = ports(d)[0]; if (!port) return;
  const id = `army-${String(d.meta.nextIds.army++).padStart(4, '0')}`; d.armies[id] = { id, owner: pid, territoryId: port, units: { cog: 4 }, generalId: null, order: null, name: 'The Merchants’ Ships' };
  pushNews(d, { kind: 'navy', text: `The merchants of ${d.cities[port]?.name || terr(port).name} lend you four ships.`, civIds: [pid], territoryId: port, importance: 2 });
}
export function storyChoose(d, i) {
  const beat = storyBeat(d), c = beat?.kind === 'scene' && beat.choices?.find(x => x.i === i); if (!c) return { ok: false, reason: 'Choose one of these.' };
  const q = d.story; q.path.push({ id: beat.id, title: beat.title, choice: c.label, history: !!c.history, year: beat.year }); if (c.flag) q.flags[c.flag] = d.turn;
  const held = lands(d); applyFx(d, c.fx || {}, beat); if (q.base) q.base.lands += lands(d) - held; storyNext(d, true); // land that came as a gift is not a conquest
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
  for (const tid of f.lands || []) cede(d, tid, pid);
  for (const name of f.unite || []) { const c = byName(d, name); if (!c || c.id === pid) continue; const held = Object.values(d.territories).filter(t => t.owner === c.id).map(t => t.id); absorb(d, civ, c, x => pushNews(d, x)); for (const id of held) { const t = d.territories[id]; t.integration = Math.max(t.integration ?? 0, 85); t.unrest = Math.min(t.unrest || 0, 5); } }
  const muster = (units, name) => { d.meta.nextIds.army ??= 1; const id = `army-${String(d.meta.nextIds.army++).padStart(4, '0')}`; d.armies[id] = { id, owner: pid, territoryId: civ.capitalId, units: { ...units }, generalId: null, order: null, name }; return id; };
  if (f.army) muster(f.army.units, f.army.name); if (f.fleet) { const port = ports(d)[0]; if (port) d.armies[muster({ [f.fleet === true ? 'birlinn' : f.fleet]: 2 }, 'The Galleys of the Isles')].territoryId = port; }
  const person = name => Object.values(d.greatPeople).find(p => p.civId === pid && p.alive !== false && p.name === name);
  if (f.lose) { const p = person(f.lose); if (p) { assignGreatPerson(d, { gpId: p.id, role: 'none' }); p.alive = false; p.diedTurn = d.turn; } }
  if (f.gp) { const had = new Set(Object.keys(d.greatPeople)); ctx.spawnGreatPerson(pid, null); const id = Object.keys(d.greatPeople).find(x => !had.has(x)), p = d.greatPeople[id]; if (p) Object.assign(p, { name: f.gp.name, portraitName: f.gp.name, trait: f.gp.trait, track: TRACK_OF_TRAIT[f.gp.trait] || 'military', historical: true, tier: 4 }); }
  if (f.ruler) { const p = f.ruler.gp && person(f.ruler.gp); seatRuler(d, pid, p ? { id: 'gp:' + p.id, gpId: p.id, name: p.name, age: 32, traitId: f.ruler.trait, from: 'great' } : { id: 'story_' + beat.id, name: f.ruler.name || f.ruler.gp, age: f.ruler.age || 32, traitId: f.ruler.trait, from: 'story' }); }
}
/**
 * A battle of the story is a real one: both hosts stand on the map for as long as it lasts, and it is fought on the
 * ordinary battle screen by the ordinary rules. Only what the enemy forms is laid down beforehand (army.drill).
 */
export function storyFight(d) {
  const b = entry(d), q = d.story, pid = PID(d); if (!b?.battle || q.battle) return { ok: false, reason: 'There is no battle to fight.' };
  const foe = byName(d, b.foe), civ = d.civilizations[pid]; if (!foe) return { ok: false, reason: 'The enemy has gone home.' };
  const quiet = id => !Object.values(d.armies).some(a => a.territoryId === id), mine = Object.values(d.territories).filter(t => t.owner === pid).map(t => t.id);
  const at = b.naval ? zonesOf(ports(d).find(id => zonesOf(id).some(quiet)) || ports(d)[0]).find(quiet) : (b.at || []).filter(id => d.territories[id]?.owner === pid).concat(mine).find(quiet) || civ.capitalId;
  if (!at) return { ok: false, reason: 'There is no field to meet on.' };
  const R = (d.diplomacy[pairKey(pid, foe.id)] ??= { status: 'peace' }); if (R.status !== 'war') { delete R.truceUntil; if (R.status === 'alliance') R.status = 'peace'; orderContext(d).diplomacy({ civId: pid, targetCivId: foe.id, action: 'declare_war' }); }
  if (rel(d, pid, foe.id)?.status !== 'war') return { ok: false, reason: 'The two armies will not fight.' };
  const host = (owner, units, name) => { const id = `army-${String(d.meta.nextIds.army++).padStart(4, '0')}`; return d.armies[id] = { id, owner, territoryId: at, units: { ...units }, generalId: null, order: null, name, morale: 80 }; };
  const ours = host(pid, b.mine, `The Host of ${b.title.replace(/^(The|Broadsides in the) /, '')}`), theirs = host(foe.id, b.theirs, `The Army of ${foe.displayName.replace(/^(Kingdom|House|Lordship|Earldom) of /, '')}`);
  theirs.drill = b.drill; theirs.tactic = b.drill[0]; ours.battleControl = 'command';
  const captain = Object.values(d.greatPeople).find(p => p.civId === pid && p.alive !== false && p.name === b.captain), was = captain?.role === 'general' ? captain.assignment : null;
  if (captain && (was || !captain.role || captain.role === 'none')) assignGreatPerson(d, { civId: pid, gpId: captain.id, role: 'general', targetId: ours.id });
  const key = (b.attack ? initializeBattleLabEngagement(d, ours, theirs, false) : initializeBattleLabEngagement(d, theirs, ours, !!b.naval)); Object.assign(d.activeEngagements[key], { title: b.title, lesson: b.lesson, field: b.battle });
  q.battle = { id: b.battle, key, ours: ours.id, theirs: theirs.id, captain: captain?.id || null, was, reports: (d.battleReports || []).length, turn: d.turn, at };
  return { ok: true, key };
}
/** The field is empty again: the enemy goes home, the survivors stay with the player, and the story takes its turn. */
export function storyBattleEnd(d) {
  const q = d.story, k = q?.battle, b = entry(d), pid = PID(d); if (!k || d.activeEngagements?.[k.key]) return { ok: false };
  const report = (d.battleReports || []).filter(r => r.turn >= k.turn && (b.attack ? r.attackerId : r.defenderId) === pid && (b.attack ? r.defenderId : r.attackerId) === byName(d, b.foe)?.id).at(-1), ours = d.armies[k.ours], left = ours ? unitCount(ours.units) : 0, won = report ? !!report.attackerWins === !!b.attack : left > 0 && ours.territoryId === k.at; // who leaves the field has lost it
  delete d.armies[k.theirs];
  if (ours && left) { ours.order = null; delete ours.battleControl; if (!b.naval && d.territories[ours.territoryId]?.owner !== pid) ours.territoryId = d.civilizations[pid].capitalId; }
  const captain = d.greatPeople[k.captain]; if (captain?.alive !== false && k.was && d.armies[k.was]?.owner === pid && !d.armies[k.was].generalId) assignGreatPerson(d, { civId: pid, gpId: captain.id, role: 'general', targetId: k.was });
  q.path.push({ id: b.battle, title: b.title, choice: won ? 'You won the field' : 'You lost the field', history: false, battle: true, won, year: b.year });
  applyFx(d, (won ? b.win : b.lose) || {}, { id: b.battle }); delete q.battle;
  if (storyFor(d).years.includes(b)) { (q.seen ??= []).push(b.battle); q.last = d.turn; settle(d); } else storyNext(d, true);
  return { ok: true, won, title: b.title, was: b.was, left, fx: won ? b.win : b.lose };
}
export { queued, isAirGroup };
