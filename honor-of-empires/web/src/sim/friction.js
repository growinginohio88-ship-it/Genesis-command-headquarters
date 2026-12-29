/**
 * Friction (27 Dec 2026): who quarrels with whom, and what follows (data/friction_events.js). The quarrel reaches the
 * player as an ordinary event card. A computer ruler answers at once, after his temperament, his strength and his purse.
 * State: state.friction = { last: { civId: turn }, used: { civId: { eventId: turn } } }.
 */
import { FRICTION_EVENTS, FRICTION_ANSWER } from '../data/friction_events.js';
import { EVENT_BY_ID } from '../data/events.js';
import { ERA_BY_ID, difficultyOf } from '../data/rules.js';
import { terr } from './world.js';
import { pairKey, hashString, civPace } from './util.js';
import { addOpinion, mutualOpinion, opinionOf } from './opinion.js';
import { addClaim } from './claims.js';
import { temperOf } from './temperament.js';
import { realmYield, unitsStrength, availableUnits, isFleet, isAirGroup } from './effects.js';

var API; // var without a value: it may be filled before this line is reached // declareWar and marry live in systems.js, which imports this module
export const registerFriction = api => { API = api; };
const knownPower = (...a) => API?.knownPower ? API.knownPower(...a) : 1;
const grossGold = (s, id) => Math.max(0, realmYield(s, id).gold * civPace(s, id));
/** How often a nation meets a quarrel, in turns, by age: young nations quarrel most. */
const EVERY = [16, 15, 16, 20, 26, 30, 32, 28];
const REST = 45; // turns before the same quarrel can come back to the same nation
const book = s => { const f = s.friction ??= {}; f.last ??= {}; f.used ??= {}; return f; };
const roll = (s, ...k) => (hashString(`friction:${s.meta?.seed ?? s.rngSeed ?? 0}:${s.turn}:${k.join(':')}`) % 10000) / 10000;
const relOf = (s, a, b) => s.diplomacy?.[pairKey(a, b)];
export const quarrelGold = (s, civId, turns) => Math.round(Math.max(12, grossGold(s, civId)) * Math.abs(turns));

function neighborsOf(s, civId, byOwner) {
  const near = new Set(), sea = new Set();
  for (const t of byOwner.get(civId) || []) { for (const n of terr(t.id)?.adj || []) { const o = s.territories[n]?.owner; if (o && o !== civId) near.add(o); } for (const n of terr(t.id)?.sea || []) { const o = s.territories[n]?.owner; if (o && o !== civId) sea.add(o); } }
  return { near, sea };
}
/** The nations next to us, or, where the land around is empty, the first ones a few days' march away. */
function nearestNations(s, civId, byOwner) {
  const seen = new Set((byOwner.get(civId) || []).map(t => t.id)); let edge = [...seen];
  for (let step = 0; step < 4 && edge.length; step++) { const found = new Set(), next = []; for (const id of edge) for (const n of terr(id)?.adj || []) { if (seen.has(n)) continue; seen.add(n); const o = s.territories[n]?.owner; if (o && o !== civId) found.add(o); else next.push(n); } const live = [...found].filter(o => s.civilizations[o]?.alive && !s.civilizations[o].isTribe); if (live.length) return live; edge = next; }
  return [];
}
/** With whom this quarrel can happen: a living neighbour at peace with us, and preferably one we already dislike. */
function partnerFor(s, civId, ev, hood) {
  const pool = [...(ev.need === 'sea' ? new Set([...hood.sea, ...hood.near].filter(o => hood.sea.has(o))) : hood.near)].filter(o => {
    const c = s.civilizations[o], r = relOf(s, civId, o); if (!c?.alive || c.isTribe || (r && r.status !== 'peace') || r?.overlord || (r?.truceUntil || 0) > s.turn) return false;
    return ev.need !== 'faith' || (s.civilizations[civId].faith && c.faith && c.faith !== s.civilizations[civId].faith);
  });
  return pool.sort((a, b) => (opinionOf(s, civId, a) + 40 * roll(s, civId, a)) - (opinionOf(s, civId, b) + 40 * roll(s, civId, b)) || a.localeCompare(b))[0] || null;
}
export function frictionLock(s, civId, choice, targetId) {
  const f = choice?.friction; if (!f) return null;
  const rel = relOf(s, civId, targetId), them = s.civilizations?.[targetId];
  if (!them?.alive) return 'The other nation is gone';
  if (f.war && rel && rel.status !== 'peace') return rel.status === 'war' ? 'You are already at war' : 'Break your alliance first';
  if (f.war && (rel?.truceUntil || 0) > s.turn) return `A truce holds until turn ${rel.truceUntil}`;
  if (f.income < 0 && (s.resources?.[civId]?.gold || 0) < quarrelGold(s, civId, f.income)) return `Needs ${quarrelGold(s, civId, f.income)} gold`;
  if (f.peace && rel?.status !== 'war') return 'The war is already over';
  if (f.peace && (rel.warScore?.[targetId] || 0) - (rel.warScore?.[civId] || 0) > 15) return 'They are winning and will not talk';
  if (f.wed && (rel?.marriage || rel?.status === 'war')) return rel.marriage ? 'Your houses are already joined' : 'Not while at war';
  return null;
}
/** The choice as the card shows it: real sums instead of "turns of income". */
export function frictionNote(s, civId, choice) {
  const f = choice?.friction; let n = choice?.note || ''; if (!f) return n;
  for (const [k, word] of [['income', 'gold'], ['take', 'gold']]) if (f[k]) n = n.replace(/([+−]?)(?:\d*[½]?|\d+)\s?turns? of income/, (_, sign) => `${sign}${quarrelGold(s, civId, f[k])} ${word}`);
  // the card lists these as coloured facts of their own
  return n.replace(/(^|, |\. )?[+−]\d+(%| stability| influence| Legacy)[^,.]*/g, (all, lead) => / Legacy/.test(all) ? all : lead === '. ' ? '.' : '').replace(/^[,. ]+|[, ]+$/g, '').replace(/\.\.+/g, '.').replace(/^./, x => x.toUpperCase());
}
const borderLand = (s, civId, other) => { const all = []; for (const t of Object.values(s.territories)) if (t.owner === other && terr(t.id).adj.some(n => s.territories[n]?.owner === civId)) all.push(t.id); const cap = s.civilizations[other]?.capitalId; return all.filter(x => x !== cap).sort((a, b) => (s.territories[b].pop || 0) - (s.territories[a].pop || 0) || a.localeCompare(b))[0] || all[0] || null; };

/** What a choice does between the two nations. Called by applyEventChoice after gold, food and modifiers are booked. */
export function applyFriction(s, civId, targetId, ev, choice, say) {
  const f = choice.friction; if (!f || !s.civilizations?.[targetId]?.alive) return;
  const me = s.civilizations[civId], them = s.civilizations[targetId], mine = s.resources[civId], theirs = s.resources[targetId], tell = (text, importance = 2) => say?.({ kind: 'diplomacy', text, civIds: [civId, targetId], importance: me.isPlayer || them.isPlayer ? importance : 0, public: true });
  if (f.peace) { if (them.isPlayer) { API?.offerPeace?.(s, civId, targetId); return; } API?.makePeace?.(s, civId, targetId); } // the player decides for himself whether to accept
  if (f.mediate && roll(s, 'mediate', civId, targetId) < f.mediate) { const foe = Object.keys(s.civilizations).filter(x => x !== civId && relOf(s, x, targetId)?.status === 'war' && s.histEvents?.pending?.[civId]?.otherId === x)[0]; if (foe) { API?.makePeace?.(s, foe, targetId); me.renown = (me.renown || 0) + 25; tell(`${me.displayName} brings ${s.civilizations[foe].displayName} and ${them.displayName} to the table.`, 3); } } else if (f.mediate) tell('Both sides thank you for your efforts, and go on fighting.', 2);
  if (f.income && mine) { const g = quarrelGold(s, civId, f.income); if (f.income < 0) { const paid = Math.min(mine.gold || 0, g); mine.gold -= paid; if (f.gives && theirs) theirs.gold = (theirs.gold || 0) + paid; } else mine.gold = (mine.gold || 0) + g; }
  if (f.take && mine && theirs) { const g = Math.min(Math.max(0, theirs.gold || 0) * .5, quarrelGold(s, civId, f.take)); theirs.gold -= g; mine.gold = (mine.gold || 0) + g; }
  if (f.opinion) mutualOpinion(s, civId, targetId, f.opinion > 0 ? 'agreement' : 'quarrel', f.opinion);
  if (f.soothe) { const v = relOf(s, civId, targetId)?.views?.[targetId]; if (v?.insult) addOpinion(s, targetId, civId, 'insult', -v.insult); }
  if (f.insult) addOpinion(s, targetId, civId, 'insult', -f.insult);
  if (f.wronged) addOpinion(s, civId, targetId, 'insult', -f.wronged);
  if (f.claim) { const tid = borderLand(s, civId, targetId); if (tid) { addClaim(s, civId, tid, 'forged', 50); if (me.isPlayer) tell(`You now hold a claim on ${s.cities[tid]?.name || terr(tid).name}.`, 1); } }
  if (f.renown) me.renown = (me.renown || 0) + f.renown;
  if (f.levy) levy(s, civId, targetId, say);
  if (f.wed) API?.marry?.(s, civId, targetId);
  if (f.war) { API?.declareWar?.(s, civId, targetId, say); if (ev?.conflictId && (ev.role === 'a' || ev.role === 'p')) API?.spread?.(s, ev.conflictId, civId, targetId, say); return; }
  if (f.demand) { answer(s, targetId, civId, ev, say); return; }
  if (f.provoke && willFight(s, targetId, civId, ev?.dated ? Math.min(.95, f.provoke * 3) : f.provoke)) API?.declareWar?.(s, targetId, civId, say);
}
/** Volunteers join the strongest army until it can win a fair fight against this neighbour. */
function levy(s, civId, targetId, say) {
  const mine = Object.values(s.armies).filter(a => a.owner === civId && !isFleet(a) && !isAirGroup(a)), str = a => unitsStrength(s, civId, a.units, { attacking: true });
  const a = mine.sort((x, y) => str(y) - str(x))[0]; if (!a) return;
  const foot = availableUnits(s, civId).filter(u => !u.naval && !u.air && !u.levy && !u.siege && ['inf', 'spear'].includes(u.role)).sort((x, y) => (y.attack + y.defense) - (x.attack + x.defense))[0]; if (!foot) return;
  const need = knownPower(s, targetId, civId) * 1.9; let n = 0; while (n < 10 && (n < 2 || str(a) < need)) { a.units[foot.id] = (a.units[foot.id] || 0) + 1; n++; }
  a.morale = 100; say?.({ kind: 'recruited', text: `${n} ${n === 1 ? 'regiment' : 'regiments'} of volunteers ${n === 1 ? 'joins' : 'join'} ${a.name}.`, civIds: [civId], importance: 2 });
}
/** Would they go to war over it? Their temper, their chances, and whether they can afford a war at all. */
function willFight(s, id, foe, base) {
  const c = s.civilizations[id], rel = relOf(s, id, foe); if (c.isPlayer || rel?.status !== 'peace' || (rel.truceUntil || 0) > s.turn) return false;
  const D = difficultyOf(s); if (s.civilizations[foe]?.isPlayer && s.turn < D.grace / 2) return false;
  const T = temperOf(s, id), odds = knownPower(s, id, id) / Math.max(1, knownPower(s, foe, id)), busy = Object.values(s.diplomacy).length && Object.entries(s.diplomacy).some(([k, r]) => r.status === 'war' && k.split('|').includes(id));
  const nerve = Math.max(0, Math.min(1.6, odds * Math.sqrt(T.odds))) * (1 + T.war * 1.4) * (busy ? .4 : 1) * ((c.warExhaustion || 0) > T.tired ? .2 : 1);
  return roll(s, 'fight', id, foe) < base * nerve;
}
/** A demand is put to them: the player gets a card, a computer ruler answers by himself. */
function answer(s, id, from, ev, say) {
  const c = s.civilizations[id];
  if (c.isPlayer) {
    const E = s.histEvents; if (E.pending[id]) return;
    API?.present?.(s, id, FRICTION_ANSWER, from, { matter: MATTER[ev.id] || 'He speaks of an insult.' });
    say?.({ kind: 'event', text: `An envoy of ${s.civilizations[from].displayName} brings a demand.`, civIds: [id], importance: 3 }); return;
  }
  const reply = EVENT_BY_ID[FRICTION_ANSWER], i = choose(s, id, from, reply), ch = reply.choices[i], asker = s.civilizations[from];
  if (asker.isPlayer) say?.({ kind: 'diplomacy', text: `${c.displayName} answer your demand: ${['they give you what you asked for', 'fine words and no gold', 'your envoy is thrown out'][i]}.`, civIds: [from, id], importance: 3 });
  const inst = ch.instant || {}, R = s.resources[id]; if (inst.influence && R) R.influence = Math.max(0, (R.influence || 0) + inst.influence);
  const f = { ...ch.friction }; if (asker.isPlayer) delete f.provoke; // the player decides for himself what to do about it
  applyFriction(s, id, from, reply, { ...ch, friction: f }, say);
  if (asker.isPlayer && i > 0) addOpinion(s, from, id, 'insult', -10); // a just cause, if he wants one
}
const MATTER = { fr_stolen_bride: 'He speaks of a queen who sits at your table.', fr_cattle_raid: 'He speaks of four hundred stolen cattle.', fr_golden_idol: 'He speaks of a golden god that was seen in your market.', fr_murdered_envoy: 'He speaks of an envoy who never came home.', fr_hunting_accident: 'He speaks of a dead heir and an arrow.', fr_pirate_haven: 'He speaks of stolen ships sold in your harbor.', fr_killed_preacher: 'He speaks of a preacher killed on your road.', fr_window: 'He speaks of three envoys and a window.', fr_telegram: 'He lays a telegram on the table. It is yours.', fr_shots_parade: 'He speaks of a dead heir and a pistol from your army.', fr_wire: 'He speaks of twelve minutes of shooting at the border.', fr_cut_cable: 'He speaks of a cable, an anchor and one of your ships.', fr_blind_satellite: 'He speaks of six minutes of darkness in orbit.', fr_helium_convoy: 'He speaks of nine tankers with fresh paint.' };
/** The answer a computer ruler gives. */
export function choose(s, id, other, ev) {
  const T = temperOf(s, id), odds = knownPower(s, id, id) / Math.max(1, knownPower(s, other, id)), poor = (s.resources?.[id]?.gold || 0) < quarrelGold(s, id, 1.5), shaky = (s.civilizations[id].stability ?? 60) < 40;
  const busy = Object.entries(s.diplomacy).some(([k, r]) => r.status === 'war' && k.split('|').includes(id));
  const taste = { cautious: { peace: 1.6, sly: 1, firm: .7, greedy: .8, war: .15 }, steady: { peace: 1.1, sly: .9, firm: 1.1, greedy: .8, war: .45 }, opportunist: { peace: .6, sly: 1.3, firm: 1.1, greedy: 1.7, war: .8 }, bold: { peace: .4, sly: .5, firm: 1.3, greedy: .6, war: 1.5 }, warmonger: { peace: .05, sly: .3, firm: .6, greedy: .8, war: 3.2 }, proud: { peace: .25, sly: .4, firm: 1.6, greedy: .3, war: 1.3 }, schemer: { peace: .7, sly: 2.2, firm: .7, greedy: 1.4, war: .2 } }[T.id];
  const open = ev.choices.map((ch, i) => ({ ch, i })).filter(({ ch }) => !frictionLock(s, id, ch, other) && !((ch.requires?.minInfluence || 0) > (s.resources?.[id]?.influence || 0)));
  if (!open.length) return ev.choices.length - 1;
  const score = ({ ch, i }) => {
    let v = taste[ch.mood] || .5; const risk = ch.friction?.war ? 1 : ch.friction?.provoke || 0;
    if (risk) { const nerve = Math.max(.02, Math.min(1.8, odds * T.odds)); v *= (1 - risk) + risk * nerve * nerve; if (busy) v *= 1 - risk * .7; }
    if (ch.friction?.income > 0 && poor) v *= 1.6; if ((ch.instant?.stability || 0) < 0 && shaky) v *= .5;
    return v * (.6 + .8 * roll(s, 'pick', id, i));
  };
  return open.sort((a, b) => score(b) - score(a) || a.i - b.i)[0].i;
}

/** Once a turn: some nations quarrel. */
export function advanceFriction(s, say) {
  const mode = s.settings?.eventsMode || 'Standard'; if (mode === 'Off' || !s.territories || !s.civilizations || !s.resources) return;
  const F = book(s), pid = s.playerCivilizationId, byOwner = new Map();
  for (const t of Object.values(s.territories)) if (t.owner) { if (!byOwner.has(t.owner)) byOwner.set(t.owner, []); byOwner.get(t.owner).push(t); }
  // The player's story opens with a choice: the weakest neighbour has burned a village.
  if (F.opening == null && s.turn <= 6 && s.civilizations[pid]?.alive && !s.histEvents?.pending?.[pid]) {
    const ev = FRICTION_EVENTS.find(e => e.opening && e.eras.includes(s.civilizations[pid].eraId)), other = ev && nearestNations(s, pid, byOwner).filter(o => { const r = relOf(s, pid, o); return s.civilizations[o]?.alive && !s.civilizations[o].isTribe && (!r || r.status === 'peace') && !r?.overlord; }).sort((a, b) => knownPower(s, a, pid) - knownPower(s, b, pid) || a.localeCompare(b))[0];
    if (other) { F.opening = s.turn; F.last[pid] = s.turn; relOf(s, pid, other) || mutualOpinion(s, pid, other, 'quarrel', -1); API?.present?.(s, pid, ev.id, other); say?.({ kind: 'event', text: `${ev.title}: ${ev.subtitle}.`, civIds: [pid], importance: 2 }); }
  }
  for (const civ of Object.values(s.civilizations)) {
    if (!civ.alive || civ.isTribe || !byOwner.has(civ.id)) continue;
    const player = civ.id === pid, era = ERA_BY_ID[civ.eraId]?.index ?? 0; if (player && (s.turn < 5 || s.histEvents?.pending?.[pid])) continue;
    const every = EVERY[era] * (mode === 'Rich' ? .7 : 1) * (player ? .8 : 1.6), since = s.turn - (F.last[civ.id] ?? 0);
    if (since < every * .5 || roll(s, 'when', civ.id) > 1 / (every * .6)) continue;
    const hood = neighborsOf(s, civ.id, byOwner), used = F.used[civ.id] || {};
    const pool = FRICTION_EVENTS.filter(e => !e.reply && !e.opening && e.eras.includes(civ.eraId) && !(e.id === 'fr_spy_plane' && s.calendar?.year < 1950) && s.turn - (used[e.id] ?? -999) > REST).map(e => [e, partnerFor(s, civ.id, e, hood)]).filter(x => x[1]);
    if (!pool.length) continue;
    let at = roll(s, 'which', civ.id) * pool.reduce((n, [e]) => n + (e.weight || 1), 0), pick = pool.at(-1); for (const x of pool) { at -= x[0].weight || 1; if (at < 0) { pick = x; break; } }
    const [ev, other] = pick; F.last[civ.id] = s.turn; (F.used[civ.id] ??= {})[ev.id] = s.turn;
    if (player) { API?.present?.(s, pid, ev.id, other); say?.({ kind: 'event', text: `${ev.title}: ${ev.subtitle}.`, civIds: [pid], importance: 2 }); continue; }
    // A computer nation: book the choice's own effects through the event engine, so everything is paid and remembered alike.
    API?.present?.(s, civ.id, ev.id, other); const i = choose(s, civ.id, other, ev); API?.resolve?.(s, civ.id, ev.id, i, null);
    if (s.histEvents?.pending?.[civ.id]?.id === ev.id) delete s.histEvents.pending[civ.id];
    if (other === pid) { const ch = ev.choices[i]; if (ch.friction.claim || ch.friction.take || ch.friction.insult) say?.({ kind: 'diplomacy', text: `${civ.displayName}: ${ev.title.toLowerCase()}. They chose to ${ch.label.charAt(0).toLowerCase() + ch.label.slice(1)}.`, civIds: [pid, civ.id], importance: 2 }); }
  }
}
