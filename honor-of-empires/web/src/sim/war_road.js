/**
 * The road to the Second World War (data/war_road.js): when each matter comes up, who decides it, and what follows.
 * State: state.warRoad = { done: { id: turn }, flags: { name: civId }, watched: turn }.
 */
import { WAR_ROAD } from '../data/war_road.js';
import { UNIT_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { openingOf, INTERWAR } from '../data/interwar.js';
import { pairKey, hashString, toSigned } from './util.js';
import { maxArmyUnits } from './command_structure.js';
import { terr } from './world.js';
import { addOpinion, mutualOpinion } from './opinion.js';
import { isFleet, isAirGroup, invalidateMods } from './effects.js';

var API; // filled by sim/events.js; no value here, as it may be filled before this line runs
export const registerWarRoad = api => { API = api; };
export const onWarRoad = s => openingOf(s) === INTERWAR;
export const roadBook = s => { const w = s.warRoad ??= {}; w.done ??= {}; w.flags ??= {}; return w; };
/** The date as a number: 1939.75 is October 1939. */
export const dateOf = s => toSigned(s.calendar) + (s.calendar?.part || 0);
const roll = (s, ...k) => (hashString(`road:${s.meta?.seed ?? s.rngSeed ?? 0}:${k.join(':')}`) % 10000) / 10000;
export const roadDue = (s, x) => x.years[0] + roll(s, 'when', x.id) * (x.years[1] - x.years[0]);
const relOf = (s, a, b) => s.diplomacy?.[pairKey(a, b)];
const living = s => Object.values(s.civilizations).filter(c => c.alive && !c.isTribe);
export const nationOf = (s, name) => living(s).find(c => c.homeName === name && c.historicalRealmId) || null;
const atWar = (s, id) => Object.entries(s.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(id)).map(([k]) => k.split('|').find(x => x !== id));
const landsOf = (s, id) => Object.values(s.territories).filter(t => t.owner === id);

/** Everybody who has to decide this matter today. */
function deciders(s, x) {
  const me = s.civilizations[s.playerCivilizationId];
  if (x.by === '*player') return me?.alive ? [me] : [];
  if (x.by.startsWith('*flag:')) return living(s).filter(c => roadBook(s).flags[`${x.by.slice(6)}:${c.id}`] != null);
  if (x.by === '*strong') { const top = living(s).map(c => [c, API?.knownPower?.(s, c.id, c.id) || 0]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(p => p[0]); return [top.find(c => c.isPlayer) || top[0]].filter(Boolean); }
  const all = x.by.split('|').map(n => nationOf(s, n)).filter(Boolean);
  if (x.playerOnly) return all.filter(c => c.isPlayer);
  return x.id === 'wr_uranium' ? all.filter((c, i) => c.isPlayer || i === 0) : all.slice(0, 1);
}
/** The road goes on without the player: what has been decided once is not asked again. */
export function advanceWarRoad(s, say) {
  if (!onWarRoad(s)) return false;
  runArsenals(s);
  const B = roadBook(s), now = dateOf(s), pid = s.playerCivilizationId, pending = s.histEvents?.pending;
  for (const x of WAR_ROAD) {
    if (B.done[x.id] != null || now + 1e-6 < roadDue(s, x)) continue;
    if (now > x.years[1] + 1.5) { B.done[x.id] = -1; continue; }
    if (x.needs && B.flags[x.needs] == null) { if (now > x.years[1]) B.done[x.id] = -1; continue; }
    const list = deciders(s, x); if (!list.length) { B.done[x.id] = -1; continue; }
    if (list.some(c => c.isPlayer) && pending?.[pid]) return true; // wait for a free moment
    const other = x.with ? nationOf(s, x.with) : null; if (x.with && !other) { B.done[x.id] = -1; continue; }
    const fits = c => { const st = other && relOf(s, c.id, other.id)?.status; if (!other) return true; if (c.id === other.id) return false; if (x.ally) return st === 'alliance' && atWar(s, other.id).length > 0; if (x.withAtWar) return st !== 'war' && atWar(s, other.id).length > 0; return st !== 'war'; };
    const ask = list.filter(fits); if (!ask.length) { if (now > x.years[1]) B.done[x.id] = -1; continue; }
    B.done[x.id] = s.turn; if (x.id === 'wr_crash') slump(s, say);
    for (const c of ask) {
      if (other) relOf(s, c.id, other.id) || API?.meet?.(s, c.id, other.id);
      API?.present?.(s, c.id, x.id, other?.id ?? null);
      if (c.isPlayer) { say?.({ kind: 'event', text: `${x.title}: ${x.subtitle}.`, civIds: [pid], importance: 3 }); continue; }
      const view = s.histEvents?.pending?.[c.id]; let at = roll(s, 'fate', x.id), i = x.fate.findIndex(p => (at -= p) < 0); if (i < 0) i = 0;
      // against a friend of a great power even the boldest hesitate
      if (x.id === 'wr_prague' && i === 0 && other && Object.entries(s.diplomacy).some(([k, r]) => r.status === 'alliance' && k.split('|').includes(other.id) && k.split('|').includes(pid))) i = roll(s, 'dare') < .5 ? 1 : 2;
      if (view?.choices?.[i]?.locked) i = view.choices.findIndex(q => !q.locked);
      const ch = x.choices[Math.max(0, i)]; API?.resolve?.(s, c.id, x.id, Math.max(0, i), say); if (s.histEvents?.pending?.[c.id]?.id === x.id) delete s.histEvents.pending[c.id];
      say?.({ kind: 'event', text: `${x.title}. ${c.displayName}: ${ch.label.replaceAll('{partner}', other?.displayName || '').toLowerCase()}.`, civIds: [c.id, ...(other ? [other.id] : [])], importance: 2, public: true });
    }
    if (ask.some(c => c.isPlayer)) return true;
  }
  return false;
}
/** Between the wars nobody but the powers of this road starts a big war lightly, and the lasting neutrals are left in peace. */
const NEUTRALS = new Set(['Swiss Confederation', 'Kingdom of Sweden', 'Portuguese Republic', 'Irish Free State', 'Republic of Turkey', 'Kingdom of Spain', 'Kingdom of Iceland', 'Luxembourg', 'Kingdom of Denmark', 'Kingdom of Norway', 'Kingdom of Belgium', 'Kingdom of the Netherlands']);
const FREE = new Set(['democratic_republic', 'constitutional_monarchy']);
/** May this computer ruler start a war of his own today? The dated wars and an attack on the player's allies do not ask here. */
export function restless(s, id, targetId) {
  if (!onWarRoad(s) || dateOf(s) >= 1946) return true;
  const me = s.civilizations[id], them = s.civilizations[targetId]; if (!me || !them || me.isTribe || them.isTribe) return true;
  if (me.homeName !== them.homeName && (NEUTRALS.has(me.homeName) || NEUTRALS.has(them.homeName) && !them.isPlayer)) return false;
  if (FREE.has(me.government) && FREE.has(them.government) && !them.isPlayer) return false; // elected governments do not march on each other
  return roll(s, 'restless', id, targetId, s.turn) < (FREE.has(me.government) ? .04 : .3) * (them.isPlayer ? 2 : 1);
}
/** Four lean years for everybody whose bread hangs on world trade. The planned economies hardly notice. */
function slump(s, say) {
  const M = s.histEvents.activeMods ??= {};
  for (const c of living(s)) { if (c.ideology === 'IDEO_SOCIALISM') continue; (M[c.id] ??= []).push({ id: 'wr_slump', name: 'The Great Depression', until: s.turn + 12, effects: { goldPct: -15, tradePct: -20 } }); invalidateMods(c.id); }
  say?.({ kind: 'event', text: 'The Great Depression begins. Income falls everywhere for twelve turns.', civIds: [], importance: 3, public: true });
}

function raise(s, civ, units, say) {
  const box = { land: {}, air: {}, sea: {} }; for (const [u, n] of Object.entries(units)) { const d = UNIT_BY_ID[u]; if (d) box[d.air ? 'air' : d.naval ? 'sea' : 'land'][u] = n; }
  const port = landsOf(s, civ.id).filter(t => s.cities[t.id]?.buildings.includes('harbor')).sort((a, b) => b.pop - a.pop)[0]?.id;
  for (const [kind, list] of Object.entries(box)) if (Object.keys(list).length) {
    const at = kind === 'sea' ? port : civ.capitalId; if (!at) continue;
    station(s, civ, at, list, { land: 'New Army', air: 'New Air Force', sea: 'New Fleet' }[kind]);
  }
  say?.({ kind: 'recruited', text: `${civ.displayName}: new divisions, aircraft and submarines enter service.`, civIds: [civ.id], importance: civ.isPlayer ? 3 : 1, public: true });
}
/**
 * The war industries: peacetime rulers let their gold pile up, so the powers of this road turn it into divisions, as they
 * did. They pay the ordinary price and a third more for the hurry; the Reich builds on credit it never means to repay.
 * [from, full by, land units, wings, foes to face, only with this flag, price]
 */
const ARSENALS = {
  'German Reich': [1934.5, 1939.6, 140, 26, 'Republic of Poland|French Third Republic|Soviet Union', 'reich', .5], 'Empire of Japan': [1935, 1941.5, 70, 14, 'Republic of China|Chinese Communists'],
  'Kingdom of Italy': [1935, 1940, 40, 8, 'Ethiopian Empire|Hellenic Republic|French Third Republic'], 'Soviet Union': [1937, 1942.5, 150, 24, 'Republic of Poland|German Reich'],
  'French Third Republic': [1938, 1941, 60, 8, 'German Reich'], 'British Empire': [1938.5, 1942.5, 60, 26, 'German Reich'],
  'United States': [1941, 1944, 110, 40, 'Empire of Japan'], 'Republic of China': [1937.5, 1942, 60, 2, 'Empire of Japan'],
};
const CORPS = ['rifle_division', 'rifle_division', 'armored_division', 'motorised_infantry', 'artillery_corps', 'rifle_division', 'light_tank_reg', 'rifle_division', 'armored_division', 'artillery_corps', 'motorised_infantry', 'rifle_division'];
export function runArsenals(s) {
  if (!onWarRoad(s) || dateOf(s) >= 1946) return;
  const now = dateOf(s), book = roadBook(s).built ??= {};
  for (const [name, [from, full, land, wings, foes, flag, price = 1.33]] of Object.entries(ARSENALS)) {
    const c = nationOf(s, name), r = c && s.resources[c.id]; if (!c || c.isPlayer || now < from || (flag && roadBook(s).flags[flag] == null)) continue;
    // who is losing ground can equip fewer; who is at war builds beyond the plan
    const share = Math.min(1, (now - from) / (full - from)), fighting = atWar(s, c.id).length > 0, B = book[c.id] ??= { land: 0, air: 0 };
    const armies = Object.values(s.armies).filter(a => a.owner === c.id), count = (test, of) => armies.filter(test).reduce((n, a) => n + Object.values(of(a)).reduce((x, y) => x + y, 0), 0);
    const have = count(a => !isFleet(a) && !isAirGroup(a), a => a.units), havAir = count(isAirGroup, a => a.units), cap = Math.min(12, maxArmyUnits(s, c.id).cap);
    let purse = r.gold * .6 - 100;
    const buy = (list, units) => { let gold = 0, men = 0; for (const u of list) { const d = UNIT_BY_ID[u]; if (!d) return null; gold += (d.cost.gold || 0) * price; men += d.manpower || 1; } if (gold > purse || men > r.manpower * .5) return null; purse -= gold; r.gold -= gold; r.manpower -= men; for (const u of list) units[u] = (units[u] || 0) + 1; return units; };
    const rivals = foes.split('|').map(n => nationOf(s, n)?.id).filter(Boolean), mine = landsOf(s, c.id).filter(t => s.cities[t.id] && !s.cities[t.id].siege && !s.cities[t.id].ruins);
    if (!mine.length) continue;
    const front = rivals.map(o => mine.filter(t => (terr(t.id).adj || []).some(n => s.territories[n]?.owner === o))).find(l => l.length) || [], home = s.cities[c.capitalId] && s.territories[c.capitalId]?.owner === c.id ? c.capitalId : mine[0].id;
    for (let k = 0; k < 3 && have + k * cap < land * share * (fighting ? 1.15 : 1); k++) {
      let units = null; for (let n = cap; n >= 4 && !units; n -= 2) units = buy(CORPS.slice(0, n), {}); if (!units) break;
      B.land++; station(s, c, front.length ? front[B.land % front.length].id : home, units, `${B.land + 1}${['th', 'st', 'nd', 'rd'][(B.land + 1) % 10 < 4 && Math.floor((B.land + 1) / 10) !== 1 ? (B.land + 1) % 10 : 0]} Army`);
    }
    if (havAir < wings * share) { const units = buy(['fighter_wing', 'fighter_wing', 'fighter_wing'], {}); if (units) { B.air++; station(s, c, front.length ? front[B.air % front.length].id : home, units, `Air Group ${B.air}`); } }
  }
}
function station(s, civ, at, units, name) {
  s.meta.nextIds ??= {}; s.meta.nextIds.army ??= Object.keys(s.armies).length + 1; const id = `army-${String(s.meta.nextIds.army++).padStart(4, '0')}`;
  s.armies[id] = { id, owner: civ.id, territoryId: at, units, generalId: null, order: null, name };
}
/** A whole country joins another without a battle. Against a player's nation that is a war. */
export function absorb(s, by, from, say) {
  if (!from?.alive || from.id === by.id) return;
  if (from.isPlayer) { API?.declareWar?.(s, by.id, from.id, say); return; }
  for (const a of Object.values(s.armies)) if (a.owner === from.id) { if (isFleet(a) || isAirGroup(a)) delete s.armies[a.id]; else { a.owner = by.id; a.order = null; a.generalId = null; } }
  for (const t of landsOf(s, from.id)) { API?.capture?.(s, t.id, by.id); t.unrest = Math.min(t.unrest || 0, 20); }
  for (const [k, r] of Object.entries(s.diplomacy)) if (r.status === 'alliance' && k.split('|').includes(from.id)) r.status = 'peace';
  from.alive = landsOf(s, from.id).length > 0;
  say?.({ kind: 'diplomacy', text: `${from.displayName} becomes part of ${by.displayName}.`, civIds: [by.id, from.id], importance: 3, public: true });
}
/** One province that changes hands by agreement. */
export function cede(s, tid, to) { const t = s.territories[tid]; if (!t || t.owner === to) return false; API?.capture?.(s, tid, to); t.unrest = Math.min(t.unrest || 0, 5); t.integration = Math.max(t.integration ?? 0, 85); return true; }
/** Small states that throw in their lot with a great one: old promises to others lapse. The player is never signed up for anything. */
function rally(s, me, names, say) {
  for (const n of names.split('|')) {
    const c = nationOf(s, n); if (!c || c.id === me.id || c.isPlayer) continue;
    const r = relOf(s, me.id, c.id) || (API?.meet?.(s, me.id, c.id), relOf(s, me.id, c.id)); if (!r || r.status === 'war' || r.status === 'alliance' || r.overlord) continue;
    for (const [k, q] of Object.entries(s.diplomacy)) if (q.status === 'alliance' && k.split('|').includes(c.id)) q.status = 'peace';
    for (const g of Object.values(s.organisations || {})) if (g.kind === 'defence' && g.founder !== c.id && !g.members.includes(me.id)) g.members = g.members.filter(x => x !== c.id);
    r.status = 'alliance'; r.since = s.turn; mutualOpinion(s, me.id, c.id, 'agreement', 40);
    say?.({ kind: 'diplomacy', text: `${c.displayName} joins the camp of ${me.displayName}.`, civIds: [me.id, c.id], importance: 2, public: true });
  }
}
/** What a choice on this road does. Called by applyEventChoice after gold, food and modifiers are booked. */
export function applyRoad(s, civId, targetId, f, say) {
  const me = s.civilizations[civId], them = s.civilizations[targetId], B = roadBook(s); if (!me) return;
  if (f.government) { me.government = f.government; me.governmentEra = me.eraId; }
  if (f.ideology) { me.ideology = f.ideology; me.ideologyTurn = s.turn; }
  if (f.name && !me.isPlayer) me.displayName = f.name;
  if (f.temper) { me.ai ??= {}; me.ai.aggression = f.temper; if (!me.isPlayer && f.temper > .8) me.aiArchetype = 'militaristic'; }
  if (f.flag) { B.flags[f.flag] = civId; B.flags[`${f.flag}:${civId}`] = s.turn; }
  if (f.renown) me.renown = (me.renown || 0) + f.renown;
  if (f.grudge && them) addOpinion(s, targetId, civId, 'insult', f.grudge);
  if (f.dread) for (const c of living(s)) if (c.id !== civId && relOf(s, civId, c.id)?.status !== 'alliance' && relOf(s, civId, c.id)) addOpinion(s, c.id, civId, f.dread < 0 ? 'insult' : 'agreement', f.dread);
  if (f.raise) raise(s, me, f.raise, say);
  if (f.ally && them) { const r = relOf(s, civId, targetId) || (API?.meet?.(s, civId, targetId), relOf(s, civId, targetId)); if (r && r.status === 'peace' && !r.overlord) { if (them.isPlayer) API?.offerAlliance?.(s, civId, targetId); else { r.status = 'alliance'; r.since = s.turn; mutualOpinion(s, civId, targetId, 'agreement', 40); say?.({ kind: 'diplomacy', text: `${me.displayName} and ${them.displayName} form an alliance.`, civIds: [civId, targetId], importance: 3, public: true }); } } }
  if (f.friends) rally(s, me, f.friends, say);
  if (f.truce && them) { const r = relOf(s, civId, targetId); if (r) { r.truceUntil = s.turn + f.truce; mutualOpinion(s, civId, targetId, 'agreement', 25); } }
  if (f.annex) absorb(s, me, them, say);
  if (f.annexAll) for (const n of f.annexAll.split('|')) absorb(s, me, nationOf(s, n), say);
  if (f.cede && them) {
    if (them.isPlayer) API?.declareWar?.(s, civId, targetId, say);
    else { for (const id of f.cede) if (s.territories[id]?.owner === targetId) API?.capture?.(s, id, civId); say?.({ kind: 'diplomacy', text: `${them.displayName} is cut apart at a conference table. ${me.displayName} takes Prague.`, civIds: [civId, targetId], importance: 3, public: true }); }
  }
  if (f.joinWar && them) for (const foe of atWar(s, targetId).filter(x => relOf(s, civId, x)?.status !== 'war' && relOf(s, civId, x)?.status !== 'alliance').sort((a, b) => landsOf(s, b).length - landsOf(s, a).length).slice(0, f.joinWar)) { relOf(s, civId, foe) || API?.meet?.(s, civId, foe); API?.declareWar?.(s, civId, foe, say); }
  if (f.learn) { const K = s.research[civId].known, add = id => { const t = TECH_BY_ID[id]; if (!t || K.includes(id) || t.breakthrough) return; for (const r of t.requires || []) add(r); K.push(id); }; add(f.learn); say?.({ kind: 'tech', text: `${me.displayName} has split the atom.`, civIds: [civId], importance: 3, public: true }); }
  if (f.unitedNations) {
    const all = living(s).map(c => c.id); let org = Object.values(s.organisations || {}).find(g => g.kind === 'world');
    if (!org) { s.organisations ??= {}; const n = s.meta.nextIds.org = (s.meta.nextIds.org || 0) + 1; org = s.organisations[`org-${n}`] = { id: `org-${n}`, kind: 'world', founder: civId, founded: s.turn }; }
    org.name = 'United Nations'; org.members = all; delete org.excluded; say?.({ kind: 'diplomacy', text: 'The United Nations are founded.', civIds: [civId], importance: 3, public: true });
  }
  if (f.pact) { const [name, members] = f.pact, ids = [civId, ...members.split('|').map(n => nationOf(s, n)?.id).filter(x => x && x !== civId && relOf(s, civId, x)?.status !== 'war')]; if (ids.length > 1) { s.organisations ??= {}; const n = s.meta.nextIds.org = (s.meta.nextIds.org || 0) + 1; s.organisations[`org-${n}`] = { id: `org-${n}`, kind: 'defence', name, founder: civId, members: ids, founded: s.turn }; say?.({ kind: 'diplomacy', text: `The ${name} is founded.`, civIds: ids, importance: 3, public: true }); } }
  if (f.free && them) { const r = relOf(s, civId, targetId); if (r) delete r.overlord; if (!them.isPlayer) them.displayName = f.free; them.government = 'democratic_republic'; mutualOpinion(s, civId, targetId, 'agreement', 40); say?.({ kind: 'diplomacy', text: `${them.displayName} is free.`, civIds: [civId, targetId], importance: 3, public: true }); }
  invalidateMods(civId);
}
/** From September 1939 to May 1940 the western armies sat behind their forts and waited. */
export const sittingWar = (s, id, foe) => onWarRoad(s) && dateOf(s) < 1940.33 && s.civilizations[foe]?.homeName === 'German Reich' && ['French Third Republic', 'British Empire', 'Kingdom of Belgium'].includes(s.civilizations[id]?.homeName);
/** The first strike of a dated conflict: whoever else is attacked in the same hour, and the player's own choice. */
export function spreadWar(s, x, a, b, say) {
  if (x.rush) { const M = (s.histEvents ??= {}).activeMods ??= {}; (M[a] ??= []).push({ id: `rush_${x.id}`, name: 'Lightning War', until: s.turn + x.rush[0], effects: { attackPct: x.rush[1] } }); invalidateMods(a); }
  const war = relOf(s, a, b); if (x.grim && war?.status === 'war') { war.grimUntil = s.turn + x.grim; war.grimLand = { [a]: landsOf(s, a).length, [b]: landsOf(s, b).length }; }
  if (x.camp) rally(s, s.civilizations[a], x.camp, say);
  for (const n of (x.also || '').split('|').filter(Boolean)) { const c = nationOf(s, n), r = c && relOf(s, a, c.id); if (c && c.id !== a && r?.status !== 'war' && r?.status !== 'alliance') { r || API?.meet?.(s, a, c.id); API?.declareWar?.(s, a, c.id, say); } }
  for (const n of (x.call || '').split('|').filter(Boolean)) { const c = nationOf(s, n), r = c && relOf(s, c.id, b); if (c && !c.isPlayer && relOf(s, a, c.id)?.status === 'alliance' && r?.status !== 'war' && r?.status !== 'alliance') { r || API?.meet?.(s, c.id, b); API?.declareWar?.(s, c.id, b, say); } }
}
