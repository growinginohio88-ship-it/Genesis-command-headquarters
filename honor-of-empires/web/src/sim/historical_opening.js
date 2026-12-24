/** Applies data/historical_opening.js to a new campaign that opens on a historical date. */
import { UNDATED_SHARE, OPENING_KNOWLEDGE_CAP, LEARNING, LEARNING_RANK, REAL_POPULATION, SMALLER_POPULATION, POPULATION_RULES, WORLD_POPULATION, COUNTRY_FAITH, STATE_FAITH, REGION_FIX, OPENING_LAWS, WONDER_SITES } from '../data/historical_opening.js';
import { PRESENT_DAY, PRESENT_POPULATION } from '../data/real_powers.js';
import { ERAS, ERA_BY_ID, TECHS, START_YEAR, BALANCE } from '../data/rules.js';
import { TECH_YEAR } from '../data/tech_dates.js';
import { FAITH_BY_ID, REGION_FOLK } from '../data/faiths.js';
import { WONDER_BY_ID } from '../data/wonders.js';
import { breakthroughNeed } from './research.js';
import { terr } from './world.js';
import { canEnactLaw, lawCapacity, lawsReplacedBy } from './laws.js';
import { ensureWonders } from './wonders.js';
import { realmYield, manpowerFactorForCiv, civMods, peopleOf } from './effects.js';

/* ---------- knowledge ---------- */
/** The year a technology is taken to be in use: its own, or a place in its age by tier. */
function yearInUse(t) {
  const i = ERA_BY_ID[t.era].index, start = ERAS[i].startYear ?? START_YEAR, length = (ERAS[i + 1]?.startYear ?? start + 250) - start;
  const own = TECH_YEAR[t.id]; if (own != null) return own;
  const tier = Number(/_([23])$/.exec(t.id)?.[1] || 1), first = TECH_YEAR[t.id.replace(/_[23]$/, '')];
  return first != null ? first + length * 0.12 * (tier - 1) : start + length * UNDATED_SHARE[tier];
}
const cache = new Map();
/** Technologies of the opening age that were in use by `year`, oldest first. `base` is what earlier ages already gave. */
export function openingTechs(eraId, year, base) {
  const key = `${eraId}|${year}`; if (cache.has(key)) return cache.get(key);
  const known = new Set(base), out = [];
  const list = TECHS.filter(t => t.era === eraId && !t.repeatable && !t.breakthrough && !t.locked && !t.endgame && !t.doctrine).map(t => [t, yearInUse(t)]).filter(([, y]) => y <= year).sort((a, b) => a[1] - b[1] || (a[0].id < b[0].id ? -1 : 1));
  const most = Math.max(0, Math.floor((year === PRESENT_DAY.year && eraId === PRESENT_DAY.era ? PRESENT_DAY.knowledge : OPENING_KNOWLEDGE_CAP) * breakthroughNeed(eraId)));
  for (let grew = true; grew && out.length < most;) {
    grew = false;
    for (const [t] of list) if (!known.has(t.id) && (t.requires || []).every(r => known.has(r))) { known.add(t.id); out.push(t.id); grew = true; if (out.length >= most) break; }
  }
  cache.set(key, out); return out;
}
const RANK = Object.fromEntries(Object.entries(LEARNING_RANK).map(([era, r]) => [era, new Map(Object.entries(r).flatMap(([k, names]) => names.split('|').map(n => [n, k])))]));
/** Share of that learning a nation has: leaders of the age all of it, clans and far kingdoms part of it. */
export const learningShare = (civ, era) => { const rank = RANK[era]?.get(civ?.displayName) || (era === 'future' ? 'ahead' : 'ordinary'); return rank === 'ahead' ? LEARNING.ahead : LEARNING[civ?.government] ?? LEARNING[rank]; };

/* ---------- people ---------- */
/** Corrects each realm's population weight toward its real one, keeping the world's total as it was. */
export function weighPopulations(era, realms) {
  const real = REAL_POPULATION[era]; if (!real) return;
  const units = (r) => r.territories.reduce((n, id) => n + (terr(id)?.pop || 0), 0) * (r.popMult || 1);
  const list = realms.filter(r => !r.otherCentury && real[r.name]); let R = 0, U = 0;
  for (const r of list) { R += real[r.name]; U += units(r); }
  for (const r of list) {
    const k = Math.pow((real[r.name] / R) / (units(r) / U), POPULATION_RULES.exponent);
    r.popMult = Math.round(r.popMult * Math.max(r.power >= 5 ? POPULATION_RULES.greatPowerMin : POPULATION_RULES.min, Math.min(POPULATION_RULES.max, k)) * 100) / 100;
  }
}

const SMALLER = Object.fromEntries(Object.entries(SMALLER_POPULATION).map(([era, rows]) => [era, new Map(rows.split('|').map(r => { const cut = r.lastIndexOf(' '); return [r.slice(0, cut), Number(r.slice(cut + 1))]; }))]));
/** Millions of people a nation really had on the opening date, or null where no estimate is given. */
export const realPopulation = (era, name, year = null) => { const then = REAL_POPULATION[era]?.[name] ?? SMALLER[era]?.get(name) ?? null; return year === PRESENT_DAY.year && era === PRESENT_DAY.era ? PRESENT_POPULATION[name] ?? (then && then * PRESENT_POPULATION.usual) : then; };
/** How densely peopled a land is belongs to the land (`folk`): it changes the number of people shown, not the
 *  land's yields or soldiers, and it stays when the land changes hands. */
function settlePeople(state, era, year) {
  const lands = new Map();
  for (const t of Object.values(state.territories)) if (t.owner) (lands.get(t.owner) ?? lands.set(t.owner, []).get(t.owner)).push(t);
  for (const [id, mine] of lands) {
    const real = realPopulation(era, state.civilizations[id]?.displayName, year), shown = peopleOf(state, id);
    if (real && shown > 0) for (const t of mine) t.folk = Number((real * 1000 / shown).toPrecision(3));
  }
  const world = WORLD_POPULATION[era]; if (!world) return;
  const shown = [...lands.keys()].reduce((n, id) => n + peopleOf(state, id), 0), folk = Number((world * 1000 / shown).toPrecision(3));
  if (shown > 0) for (const mine of lands.values()) for (const t of mine) t.folk = folk;
}

/* ---------- faith ---------- */
const EUROPE_AND_AFRICA = new Set(['american', 'arctic', 'mesoamerican', 'andean', 'bantu', 'oceanian']);
const FOLK_OF = (t) => REGION_FOLK[REGION_FIX[t.country] || t.cultureId] ?? 'REL_ANIMISM';
/** What the people of a territory believed in this age. */
export function landFaith(era, tid) {
  const t = terr(tid), i = ERA_BY_ID[era].index;
  if (t.country === 'China' && i >= 3) { // the west and the high plateau were never Confucian
    if (t.lon < 96 && t.lat > 36) return 'REL_SUNNI';
    if (t.lon < 100 && t.lat <= 36) return 'REL_BUDDHISM';
    if (t.lat > 41 && t.lon < 122) return i >= 4 ? 'REL_BUDDHISM' : 'REL_SKY_FATHER';
  }
  if (t.country === 'Russia' && i >= 3 && i <= 4) return t.lon < (i === 3 ? 45 : 60) ? 'REL_ORTHODOX' : t.lon < 100 ? 'REL_SKY_FATHER' : 'REL_ANIMISM';
  // lands a European country holds overseas today followed their own ways before it came
  if (i <= 4 && ['France', 'Spain', 'Portugal', 'Netherlands', 'United States of America'].includes(t.country) && EUROPE_AND_AFRICA.has(t.cultureId)) return FOLK_OF(t);
  const f = COUNTRY_FAITH[era]?.[t.country];
  return f && FAITH_BY_ID[f] && FAITH_BY_ID[f].eraIndex <= Math.max(i, 2) ? f : FOLK_OF(t);
}
const GENERAL = { REL_ABRAHAMIC_CHR: ['REL_CATHOLIC', 'REL_ORTHODOX', 'REL_PROTESTANT'], REL_ABRAHAMIC_ISL: ['REL_SUNNI', 'REL_SHIA'] };
function applyFaiths(state, era) {
  const table = STATE_FAITH[era] || {}, i = ERA_BY_ID[era].index;
  const lands = new Map();
  for (const t of Object.values(state.territories)) { t.faith = landFaith(era, t.id); if (t.owner) (lands.get(t.owner) ?? lands.set(t.owner, []).get(t.owner)).push(t); }
  for (const civ of Object.values(state.civilizations)) {
    const mine = lands.get(civ.id) || []; let own = table[civ.displayName] || table[civ.historicalName];
    if (own?.startsWith('*')) { own = own.slice(1); for (const t of mine) t.faith = own; }
    const people = {}; for (const t of mine) people[t.faith] = (people[t.faith] || 0) + t.pop;
    const ranked = Object.entries(people).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(x => x[0]);
    // a roster faith too broad for the age (Christianity, Islam) becomes the branch the people hold
    const branch = GENERAL[civ.faith] && (ranked.find(f => GENERAL[civ.faith].includes(f)) || (i >= 3 ? GENERAL[civ.faith][0] : civ.faith));
    civ.faith = own || (ranked[0] && !FAITH_BY_ID[ranked[0]].folk ? ranked[0] : null) || branch || civ.faith || ranked[0] || null;
  }
  for (const f of new Set(Object.values(state.territories).map(t => t.faith))) (state.faithsFounded ??= {})[f] = 0;
}

/* ---------- laws ---------- */
function applyLaws(state, era, civ) {
  const sets = OPENING_LAWS[era]; if (!sets) return;
  const LD = state.lawsAndDecisions[civ.id] ??= { laws: [] }; LD.laws ??= [];
  const room = Math.max(1, lawCapacity(state, civ.id).total - 1);
  for (const id of sets[civ.government] || sets.default) {
    if (LD.laws.length >= room) break;
    if (canEnactLaw(state, civ.id, id) === true && !lawsReplacedBy(state, civ.id, id).length) LD.laws.push(id);
  }
}

/* ---------- wonders ---------- */
function applyWonders(state, year) {
  if (state.settings?.wondersEnabled === false) return;
  const W = ensureWonders(state);
  for (const [id, w] of Object.entries(WONDER_SITES)) {
    if (!WONDER_BY_ID[id] || year < w.from) continue;
    if (w.to != null && year >= w.to) { (W.lost ??= {})[id] = w.to; continue; }
    const t = state.territories[w.tid], city = state.cities[w.tid];
    if (t?.owner && city && !city.ruins) W.built[id] = { id, owner: t.owner, territoryId: w.tid, turn: 0, year: w.from };
  }
}

/** Everything that needs the finished map: faiths, laws, wonders and the men already under arms. */
export function applyHistoricalOpening(state, era, year) {
  applyFaiths(state, era);
  settlePeople(state, era, year);
  applyWonders(state, year);
  for (const civ of Object.values(state.civilizations)) { applyLaws(state, era, civ); civ.governmentEra = era; }
  fillManpower(state);
}
/** Nations of a later start open with half of the men they can call up. */
export function fillManpower(state) {
  for (const civ of Object.values(state.civilizations)) {
    const st = state.resources[civ.id]; if (!st) continue;
    const full = realmYield(state, civ.id).manpowerPop * BALANCE.manpowerCapShare * manpowerFactorForCiv(state, civ.id) * Math.max(0, 1 + (civMods(state, civ.id).manpowerPct || 0) / 100);
    st.manpower = Math.round(Math.max(st.manpower || 0, full / 2) * 10) / 10;
  }
}
