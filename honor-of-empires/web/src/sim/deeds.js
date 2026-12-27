/**
 * Deeds and earned traits (27 Dec 2026): what people do in office is counted, and at set counts they become known for
 * it (data/deed_traits.js). The same rules hold for every nation. State, all optional so older saves load:
 *   gp.deeds = { win_night: 2, ... }          counts
 *   gp.earned = { night_fighter: 2, ... }     trait -> grade 1..3
 *   gp.deedLog = [{ turn, id, grade }]        when it was earned (the last ten)
 *   gp.post = { ... }                         last turn's numbers of a governor's province
 *   state.deedMarks[civId] = { ... }          last turn's numbers of the nation
 */
import { DEED_TRAIT_BY_ID, TRAITS_OF_DEED, GRADE, traitText } from '../data/deed_traits.js';
import { UNIT_BY_ID, ERA_BY_ID } from '../data/rules.js';
import { terr } from './world.js';
import { RIVER_OF } from '../data/river_lands.js';
import { IS_ISLES } from '../data/active_map.js';

const men = units => Object.values(units || {}).reduce((a, n) => a + (n > 0 ? n : 0), 0);
const share = (units, test) => { let all = 0, k = 0; for (const [id, n] of Object.entries(units || {})) { const u = UNIT_BY_ID[id]; if (!u || !(n > 0)) continue; all += n; if (test(u)) k += n; } return all ? k / all : 0; };
const merged = armies => { const m = {}; for (const a of armies || []) for (const [u, n] of Object.entries(a?.units || {})) m[u] = (m[u] || 0) + n; return m; };
const mounted = u => u.mounted || u.role === 'cav' || u.role === 'lightcav';
const guns = u => u.role === 'art' || u.role === 'siege';
const machines = u => /drone|unmanned|robot|automat|walker|swarm|android/.test(u.id);
const subs = u => /submarine|u_boat|uboat|wolfpack/.test(u.id);

/* ---------- counting ---------- */
/** Count a deed. Returns the traits it earned, as [{ trait, grade }]. */
export function deed(state, gp, id, n = 1, say = null) {
  if (!gp?.alive || !(n > 0) || !TRAITS_OF_DEED[id]) return [];
  gp.deeds ??= {}; gp.deeds[id] = Math.round(((gp.deeds[id] || 0) + n) * 100) / 100;
  const won = [];
  for (const trait of TRAITS_OF_DEED[id]) {
    const grade = trait.at.filter(x => gp.deeds[id] >= x).length;
    if (grade <= (gp.earned?.[trait.id] || 0)) continue;
    (gp.earned ??= {})[trait.id] = grade;
    gp.deedLog = [...(gp.deedLog || []), { turn: state.turn || 0, id: trait.id, grade }].slice(-10);
    // The nation keeps the fame of its people after they are gone.
    { const civ = state.civilizations?.[gp.civId], worth = { ruler: 12, general: 8, council: 3, governor: 3 }[trait.who] || 3; if (civ) civ.renown = Math.max(0, (civ.renown || 0) + (trait.flaw ? -worth : worth) * grade); }
    if (!trait.flaw) { // a name made in office moves a career on
      gp.careerXp = (gp.careerXp || 0) + 8 * grade;
      if (state.resources?.[gp.civId] && gp.role === 'leader') state.resources[gp.civId].influence = (state.resources[gp.civId].influence || 0) + 3 * grade;
    }
    won.push({ trait, grade });
    if (say && state.civilizations?.[gp.civId]?.isPlayer) say({ kind: 'greatperson', text: `${gp.name} becomes known as ${trait.name}${grade > 1 ? ' ' + GRADE[grade] : ''} (${Math.floor(gp.deeds[id])} ${trait.because}): ${traitText(trait, grade)}.`, civIds: [gp.civId], importance: grade > 1 ? 1 : 2 });
  }
  return won;
}
export const rulerOf = (state, civId) => { const g = state.greatPeople?.[state.civilizations?.[civId]?.leaderGpId]; return g?.alive ? g : null; };
const rulerDeed = (state, civId, id, n, say) => deed(state, rulerOf(state, civId), id, n, say);
export { rulerDeed };
/** The traits a person has earned: [{ trait, grade, count, next }], strongest first. */
export function earnedTraits(gp) {
  return Object.entries(gp?.earned || {}).map(([id, grade]) => { const trait = DEED_TRAIT_BY_ID[id]; return trait ? { trait, grade, count: Math.floor(gp.deeds?.[trait.deed] || 0), next: trait.at[grade] ?? null } : null; }).filter(Boolean)
    .sort((a, b) => (a.trait.flaw ? 1 : 0) - (b.trait.flaw ? 1 : 0) || b.grade - a.grade || a.trait.name.localeCompare(b.trait.name));
}
/** What someone in this post is closest to earning next, so there is something to aim for. */
export function nextTraits(gp, limit = 3) {
  const who = { leader: 'ruler', general: 'general', junior_commander: 'general', front_commander: 'general', governor: 'governor', council: 'council' }[gp?.role];
  if (!who) return [];
  return Object.values(DEED_TRAIT_BY_ID).filter(t => t.who === who && !t.flaw).map(trait => { const grade = gp.earned?.[trait.id] || 0, at = trait.at[grade], have = Math.floor(gp.deeds?.[trait.deed] || 0); return at ? { trait, grade: grade + 1, have, at } : null; })
    .filter(x => x && x.have > 0).sort((a, b) => b.have / b.at - a.have / a.at).slice(0, limit);
}
/** Points earned traits and command rank add to the four abilities. */
export function deedAttributes(gp) {
  const out = { statecraft: 0, military: 0, education: 0, faith: 0 };
  const rank = Math.max(1, Math.min(10, gp?.commanderRank || 1 + Math.floor((gp?.xp || 0) / 2)));
  out.military += (rank - 1) * 2;
  for (const [id, grade] of Object.entries(gp?.earned || {})) for (const [k, v] of Object.entries(DEED_TRAIT_BY_ID[id]?.attrs || {})) out[k] += v * grade;
  return out;
}

/* ---------- the ground a battle is fought on ---------- */
export const CIRCUMSTANCES = {
  bridge: { id: 'bridge', name: 'River crossing', attackPct: -10, text: 'The attackers must cross the river: 10% weaker.' },
  night: { id: 'night', name: 'Night battle', rangedPct: -30, text: 'Ranged troops count 30% less in the dark.' },
  fog: { id: 'fog', name: 'Fog', rangedPct: -15, text: 'Ranged troops count 15% less in the fog.' },
};
function h32(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return (h >>> 0) % 1000 / 1000; }
export const riverOf = tid => IS_ISLES ? null : RIVER_OF[tid] || null;
/** Where and when this battle is fought: decided once, as the armies meet. A night attack is always at night. */
export function battleCircumstance(state, tid, naval, attackers) {
  if (naval) return null;
  if ((attackers || []).some(a => a.opStance === 'night_attack')) return 'night';
  const seed = `${state.rngSeed ?? state.meta?.seed ?? 0}:${state.turn}:${tid}`;
  if (riverOf(tid) && h32('river:' + seed) < 0.4) return 'bridge';
  const roll = h32('hour:' + seed);
  return roll < 0.1 ? 'night' : roll < 0.18 ? 'fog' : null;
}
export function circumstanceMult(id, units, attacking) {
  const c = CIRCUMSTANCES[id]; if (!c) return 1;
  return 1 + ((attacking ? c.attackPct || 0 : 0) + (c.rangedPct || 0) * share(units, u => u.ranged || guns(u))) / 100;
}

/* ---------- what earned traits do in battle ---------- */
const engagementAt = (state, army) => { for (const e of Object.values(state.activeEngagements || {})) if ((e.attackerArmyIds || []).includes(army.id) || (e.defenderArmyIds || []).includes(army.id)) return e; return null; };
/** Everything a condition can ask about one army in one fight. */
export function fightFacts(state, army, { attacking = true, siege = false, naval = false, tid = army?.territoryId, foes = [], vs = null, tactic = null, friends = null, circumstance = undefined } = {}) {
  const mt = terr(tid), land = state.territories?.[tid], mine = army.units || {}, theirs = vs || merged(foes), e = engagementAt(state, army);
  const here = circumstance === undefined ? e?.circumstance : circumstance, cap = terr(state.civilizations?.[army.owner]?.capitalId);
  const works = Number(land?.fieldWorks?.trenches || 0) + Number(land?.fieldWorks?.earthworks || 0) > 0;
  const far = !naval && land?.owner !== army.owner && cap && mt ? Math.hypot((mt.lx - cap.lx), (mt.ly - cap.ly)) > 260 : false;
  const own = men(mine) + (friends || []).filter(a => a.id !== army.id).reduce((n, a) => n + men(a.units), 0), other = men(theirs);
  const foeCiv = state.civilizations?.[foes[0]?.owner], me = state.civilizations?.[army.owner];
  const f = {
    night: here === 'night', fog: here === 'fog', bridge: here === 'bridge', bridge_def: here === 'bridge' && !attacking, bridge_att: here === 'bridge' && attacking,
    ambush: army.opStance === 'ambush' && !siege && !naval, landing: attacking && !naval && !!army.lastTransportFleetId && (state.turn || 0) - (army.lastTransportTurn ?? -99) <= 2,
    attack: attacking, defend: !attacking, siege, works: !attacking && works, against_works: attacking && works && !siege,
    home: !naval && land?.owner === army.owner, abroad: far, outnumbered: other > own * 1.15, outnumbering: own > other * 1.3 && other > 0, cut_off: !!army.lowSupply,
    long: (e?.rounds || 0) >= 5, opening: !e || (e.rounds || 0) < 2, sea: naval, subs: naval && share(mine, subs) >= .25, carriers: naval && share(mine, u => /carrier/.test(u.id)) >= .15,
    horse: !naval && share(mine, mounted) >= .35, armor: !naval && share(mine, u => u.role === 'armor') >= .25, foot: !naval && share(mine, u => u.role === 'inf' || u.role === 'spear') >= .6,
    ranged: !naval && share(mine, u => u.ranged) >= .35, guns: !naval && share(mine, guns) >= .2, drones: share(mine, machines) >= .2,
    vs_horse: !naval && share(theirs, mounted) >= .35, vs_armor: !naval && share(theirs, u => u.role === 'armor') >= .25, vs_guns: !naval && share(theirs, guns) >= .2,
    allied: (friends || []).some(a => a.owner !== army.owner), faith_war: !!(me?.faith && foeCiv?.faith && me.faith !== foeCiv.faith),
    charge: tactic === 'charge', hold: ['hold', 'spear_wall', 'shield_wall', 'trench_defense', 'defense_in_depth'].includes(tactic), flank: ['flank', 'feigned_retreat', 'armored_breakthrough'].includes(tactic), skirmish: ['skirmish', 'loose_formation', 'volley_fire', 'dispersed_cells'].includes(tactic),
  };
  if (!naval && mt?.terrain) f[mt.terrain] = true;
  return f;
}
const leadersOf = (state, army) => { const g = state.greatPeople?.[army?.generalId]; return g?.alive && g.earned ? [g] : []; };
/** % strength the general's name is worth in this fight. Past 40% every further point counts half. */
export function deedStrengthPct(state, army, options) {
  let pct = 0, facts = null;
  for (const gp of leadersOf(state, army)) for (const [id, grade] of Object.entries(gp.earned)) {
    const trait = DEED_TRAIT_BY_ID[id]; if (!trait?.str) continue;
    if (trait.when) { facts ??= fightFacts(state, army, options); if (!facts[trait.when]) continue; }
    pct += trait.str * grade;
  }
  return pct > 40 ? 40 + (pct - 40) / 2 : Math.max(-20, pct);
}
const sumOf = (state, army, key) => leadersOf(state, army).reduce((n, gp) => n + Object.entries(gp.earned).reduce((m, [id, g]) => m + (DEED_TRAIT_BY_ID[id]?.[key] || 0) * g, 0), 0);
export const deedLossMult = (state, army) => Math.max(.7, 1 + sumOf(state, army, 'loss') / 100);
export const deedMorale = (state, army) => sumOf(state, army, 'morale');
export const deedRest = (state, army) => sumOf(state, army, 'fatigue');
export const deedLootMult = (state, armies) => 1 + Math.max(0, ...(armies || []).map(a => sumOf(state, a, 'loot'))) / 100;
export const deedSiegeMult = (state, army) => 1 + sumOf(state, army, 'siegePace') / 100;
export const deedSettle = (state, army) => sumOf(state, army, 'settle');

/** National modifiers from the ruler's name, and half of a councillor's. */
export function deedNationEffects(state, civId) {
  const out = {}, civ = state.civilizations?.[civId]; if (!civ) return out;
  const add = (gp, k) => { for (const [id, g] of Object.entries(gp?.earned || {})) for (const [key, v] of Object.entries(DEED_TRAIT_BY_ID[id]?.nation || {})) out[key] = Math.round(((out[key] || 0) + v * g * k) * 100) / 100; };
  const ruler = rulerOf(state, civId); if (ruler?.earned) add(ruler, 1);
  for (const id of Object.values(state.councils?.[civId] || {})) { const g = id && state.greatPeople?.[id]; if (g?.alive && g.earned && g !== ruler) add(g, .5); }
  return out;
}
export function deedLandEffects(gp) {
  if (!gp?.earned || gp.alive === false) return null;
  const out = {}; for (const [id, g] of Object.entries(gp.earned)) for (const [k, v] of Object.entries(DEED_TRAIT_BY_ID[id]?.land || {})) out[k] = Math.round(((out[k] || 0) + v * g) * 100) / 100;
  return out;
}

/* ---------- battles ---------- */
/** After a battle at sea or in the field: both sides' commanders are remembered for how it went. */
export function battleDeeds(state, { attackers, defenders, attackerWins, naval, tid, report, attUnits, defUnits, attackerTactics = [], defenderTactics = [], circumstance = null, rounds = 1, decidedBy = null }, say) {
  const rankOf = armies => Math.max(0, ...armies.map(a => { const g = state.greatPeople?.[a.generalId]; return g ? g.commanderRank || 1 : 0; }));
  for (const [side, foes, attacking, units, other, tactics] of [[attackers, defenders, true, attUnits, defUnits, attackerTactics], [defenders, attackers, false, defUnits, attUnits, defenderTactics]]) {
    const won = attacking === attackerWins, seen = new Set();
    for (const army of side) {
      const gp = state.greatPeople?.[army.generalId]; if (!gp?.alive || seen.has(gp.id)) continue; seen.add(gp.id);
      if (!won) { deed(state, gp, decidedBy === 'withdrawal' ? 'withdrew' : 'defeats', 1, say); continue; }
      // the armies as they were when they met: the beaten side may have nothing left
      const f = fightFacts(state, { ...army, units }, { attacking, naval, tid, foes, vs: other, friends: side, circumstance });
      const count = id => deed(state, gp, 'win_' + id, 1, say);
      for (const id of ['night', 'fog', 'bridge_def', 'bridge_att', 'ambush', 'woodland', 'jungle', 'mountains', 'desert', 'arctic', 'plains', 'landing', 'attack', 'defend', 'works', 'against_works', 'home', 'abroad', 'outnumbered', 'outnumbering', 'cut_off', 'horse', 'armor', 'foot', 'ranged', 'guns', 'drones', 'vs_horse', 'vs_armor', 'vs_guns', 'allied', 'faith_war']) if (f[id] && !(naval && ['attack', 'defend'].includes(id))) count(id);
      if (naval) { count('sea'); if (f.subs) count('subs'); if (f.carriers) count('carriers'); }
      if (rounds >= 6) count('long'); else if (rounds <= 2) count('quick');
      const used = new Set(tactics), has = (...ids) => ids.some(x => used.has(x));
      if (!naval) { if (has('charge')) count('charge'); if (has('hold', 'spear_wall', 'shield_wall', 'trench_defense', 'defense_in_depth')) count('hold'); if (has('flank', 'feigned_retreat', 'armored_breakthrough')) count('flank'); if (has('skirmish', 'loose_formation', 'volley_fire', 'dispersed_cells')) count('skirmish'); }
      afterVictory(state, gp, report, rankOf(foes) > (gp.commanderRank || 1), say);
    }
    if (won) for (const id of new Set(side.map(a => a.owner))) for (const g of councillors(state, id)) if (officeFor(g, 'council_battles')) deed(state, g, 'council_battles', 1, say);
  }
}
function afterVictory(state, gp, report, bigger, say) {
  if (report) {
    const mine = report.winnerId === report.attackerId ? report.att : report.def, cost = (mine?.lost || 0) / Math.max(1, mine?.deployed || 1);
    if (cost <= .08) deed(state, gp, 'win_cheap', 1, say); else if (cost >= .4) deed(state, gp, 'win_costly', 1, say);
    if (report.isLegendary) deed(state, gp, 'legendary', 1, say);
  }
  if (bigger) deed(state, gp, 'beat_ranker', 1, say);
}
const councillors = (state, civId) => Object.values(state.councils?.[civId] || {}).map(id => id && state.greatPeople?.[id]).filter(g => g?.alive);
/** A councillor is credited with what the office is for. */
const DUTY = { council_techs: /science|research|space|education|scholar|culture|learn/, council_battles: /war|milit|defen|logistic|command|admiral|navy|air|strateg|orbital|marshal|general/, council_treaties: /diplom|foreign|envoy|chancell|trade|court/, council_rich: /steward|treas|econom|trade|finance|commerce|merchant|coin/, council_built: /works|build|steward|engineer|infrastructure|industry|culture/ };
const officeFor = (gp, key) => !DUTY[key] || DUTY[key].test(String(gp.assignment || '').toLowerCase());
/** After a city falls or holds. `how` is 'stormed', 'starved' or 'thrown_back'. */
export function siegeDeeds(state, { besiegers, tid, how, report = null }, say) {
  const seen = new Set();
  for (const a of besiegers) { const gp = state.greatPeople?.[a.generalId]; if (!gp?.alive || seen.has(gp.id)) continue; seen.add(gp.id);
    if (how === 'thrown_back') { deed(state, gp, 'defeats', 1, say); continue; }
    deed(state, gp, how === 'stormed' ? 'city_stormed' : 'city_starved', 1, say); deed(state, gp, 'cities_taken', 1, say); if (report) afterVictory(state, gp, report, false, say);
  }
  if (how === 'thrown_back') deed(state, state.greatPeople?.[state.territories?.[tid]?.governorId], 'gov_held', 1, say);
}

/* ---------- a turn in office ---------- */
const SCHOOL = /library|university|academy|school|college|laborator|institute|observatory/, SHRINE = /temple|monastery|cathedral|shrine|mosque|church|abbey|pagoda|sanctuary|ziggurat/, FARM = /farm|granary|irrigation|mill|storehouse|greenhouse/;
export function deedsTurn(state, say) {
  const marks = state.deedMarks ??= {}, now = {};
  const blank = () => ({ land: 0, cities: 0, temples: 0, trade: 0, ally: 0, war: 0 });
  for (const id of Object.keys(state.civilizations || {})) if (state.civilizations[id].alive && !state.civilizations[id].isTribe) now[id] = blank();
  for (const t of Object.values(state.territories || {})) { const n = now[t.owner]; if (!n) continue; n.land++; const c = state.cities?.[t.id]; if (c && !c.ruins) { n.cities += c.level || 1; for (const b of c.buildings || []) if (SHRINE.test(b)) n.temples++; } }
  for (const [k, r] of Object.entries(state.diplomacy || {})) { const [a, b] = k.split('|'); for (const id of [a, b]) { const n = now[id]; if (!n) continue; if (r.trade) n.trade++; if (r.status === 'alliance') n.ally++; if (r.status === 'war') n.war++; } }
  for (const w of Object.values(state.wonders?.built || {})) if (now[w.owner]) now[w.owner].wonders = (now[w.owner].wonders || 0) + 1;
  for (const [id, n] of Object.entries(now)) {
    const civ = state.civilizations[id], R = state.resources?.[id] || {}, m = marks[id], ruler = rulerOf(state, id), court = councillors(state, id);
    n.techs = state.research?.[id]?.known?.length || 0; n.laws = state.lawsAndDecisions?.[id]?.laws?.length || 0; n.wonders ??= 0;
    n.colonies = (state.space?.[id]?.colonies || []).filter(c => c.arriveTurn <= state.turn).length; n.strikes = state.doomsday?.lastStrike?.[id] ?? -1;
    marks[id] = n;
    const era = ERA_BY_ID[civ.eraId]?.index ?? 0, rich = (R.gold || 0) >= 150 * (1 + era) * Math.sqrt(n.land || 1), up = k => m ? Math.max(0, n[k] - m[k]) : 0;
    if (ruler) {
      const d = (key, x = 1) => deed(state, ruler, key, x, say);
      d('reign_turns'); d(n.war ? 'war_turns' : 'peace_turns'); if (rich) d('rich_turns'); else if ((R.gold || 0) < 5) d('broke_turns'); if ((civ.stability ?? 50) >= 65) d('calm_turns');
      d('land_gained', up('land')); d('land_lost', m ? Math.max(0, m.land - n.land) : 0); d('techs', up('techs')); d('wonders', up('wonders')); d('laws', up('laws')); d('cities_grown', up('cities')); d('temples', up('temples')); d('trade_deals', up('trade')); d('alliances', up('ally')); d('colonies', up('colonies'));
      if (m && n.strikes >= 0 && n.strikes !== m.strikes) d('strikes');
    }
    for (const g of court) { const d = (key, x = 1) => officeFor(g, key) && deed(state, g, key, x, say); d('council_turns'); if (rich) d('council_rich'); d('council_techs', up('techs')); d('council_treaties', up('trade') + up('ally')); d('council_built', up('wonders')); }
  }
  for (const id of Object.keys(marks)) if (!now[id]) delete marks[id];
  for (const t of Object.values(state.territories || {})) {
    const gp = t.governorId && state.greatPeople?.[t.governorId]; if (!gp?.alive) continue;
    const c = state.cities?.[t.id], b = c?.buildings || [], p = { tid: t.id, n: b.length, s: b.filter(x => SCHOOL.test(x)).length, f: b.filter(x => FARM.test(x)).length, pop: Math.round((t.pop || 0) * 10) / 10, u: (t.integration ?? 100) < 80 || !!t.revolt ? 1 : 0 }, q = gp.post?.tid === t.id ? gp.post : null;
    gp.post = p; deed(state, gp, 'gov_turns', 1, say); if (!q) continue;
    const built = Math.max(0, p.n - q.n), d = (key, x) => deed(state, gp, key, x, say);
    d('gov_built', built); d('gov_schools', Math.max(0, p.s - q.s)); d('gov_farms', Math.max(0, p.f - q.f)); if (p.pop > q.pop) d('gov_grown', 1); if (q.u && !p.u) d('gov_calmed', 1);
    if (built) gp.deeds.gov_idle = 0; else d('gov_idle', 1);
  }
  for (const a of Object.values(state.armies || {})) {
    const gp = a.generalId && state.greatPeople?.[a.generalId]; if (!gp?.alive) continue;
    deed(state, gp, 'command_turns', 1, say);
    if (gp.at && gp.at !== a.territoryId) deed(state, gp, 'moved', 1, say); gp.at = a.territoryId;
  }
}
