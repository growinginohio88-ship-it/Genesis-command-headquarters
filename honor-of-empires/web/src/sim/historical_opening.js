/** Applies data/historical_opening.js to a new campaign that opens on a historical date. */
import { UNDATED_SHARE, OPENING_KNOWLEDGE_CAP, LEARNING, LEARNING_RANK, REAL_POPULATION, SMALLER_POPULATION, POPULATION_RULES, WORLD_POPULATION, COUNTRY_FAITH, STATE_FAITH, REGION_FIX, OPENING_LAWS, WONDER_SITES } from '../data/historical_opening.js';
import { PRESENT_DAY, PRESENT_POPULATION } from '../data/real_powers.js';
import { ERAS, ERA_BY_ID, TECHS, START_YEAR, BALANCE } from '../data/rules.js';
import { TECH_YEAR } from '../data/tech_dates.js';
import { INTERWAR, INTERWAR_IDEAS } from '../data/interwar.js';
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
export const learningShare = (civ, era) => { const rank = RANK[era]?.get(civ?.homeName ?? civ?.displayName) || (era === 'future' ? 'ahead' : 'ordinary'); return rank === 'ahead' ? LEARNING.ahead : LEARNING[civ?.government] ?? LEARNING[rank]; };

/* ---------- people ---------- */
/** Corrects each realm's population weight toward its real one, keeping the world's total as it was. */
export function weighPopulations(era, realms) {
  const real = era === PRESENT_DAY.era ? PRESENT_POPULATION : REAL_POPULATION[era]; if (!real) return;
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
export const realPopulation = (era, name, year = null) => {
  // Keep the modern display-name correction compatible with older saved names.
  const canonical = era === PRESENT_DAY.era && name === 'Commonwealth of Australia' ? 'Australia' : name;
  const historicalName = canonical === 'Australia' && era === PRESENT_DAY.era ? 'Commonwealth of Australia' : canonical;
  const then = REAL_POPULATION[era]?.[canonical] ?? REAL_POPULATION[era]?.[historicalName] ?? SMALLER[era]?.get(canonical) ?? null;
  return era === PRESENT_DAY.era && (year == null || year === PRESENT_DAY.year)
    ? PRESENT_POPULATION[canonical] ?? (then && then * PRESENT_POPULATION.usual) : then;
};
/** Where a nation's people live: few in the ice, the desert and the high mountains, many round the capital. */
const LIVABLE = { arctic: .04, desert: .3, mountains: .5, jungle: .5, woodland: .9, plains: 1 };
/** Real people of the American states, in millions (estimates for 2025), for the ages in which the Union fills the continent. */
const STATES = Object.fromEntries('California 39.4|Texas 31.3|Florida 23.4|New York 19.9|Pennsylvania 13.1|Illinois 12.7|Ohio 11.9|Georgia 11.2|North Carolina 11|Michigan 10.1|New Jersey 9.5|Virginia 8.8|Washington 8|Washington, D.C. 7|Arizona 7.6|Tennessee 7.2|Massachusetts 7.1|Indiana 6.9|Missouri 6.2|Wisconsin 6|Colorado 6|Minnesota 5.8|South Carolina 5.5|Alabama 5.2|Louisiana 4.6|Kentucky 4.6|Oregon 4.3|Oklahoma 4.1|Connecticut 3.7|Utah 3.5|Nevada 3.3|Iowa 3.2|Puerto Rico 3.2|Arkansas 3.1|Kansas 3|Mississippi 2.9|New Mexico 2.1|Idaho 2|Nebraska 2|West Virginia 1.8|Hawaii 1.4|New Hampshire 1.4|Maine 1.4|Montana 1.1|Rhode Island 1.1|Delaware 1.05|South Dakota .92|North Dakota .8|Alaska .74|Vermont .65|Wyoming .59|Guam .17|Kodiak .01|St. Lawrence Island .002|Nunivak .001|Unalaska .004'.split('|').map(r => { const cut = r.lastIndexOf(' '); return [r.slice(0, cut), Number(r.slice(cut + 1))]; }));
const census = text => Object.fromEntries(text.split('|').map(r => { const cut = r.lastIndexOf(' '); return [r.slice(0, cut), Number(r.slice(cut + 1))]; }));
/** The same states in the census of 1930, in thousands: New York, Pennsylvania and Illinois led, Florida was small. */
const STATES_1930 = census('New York 12588|Pennsylvania 9631|Illinois 7631|Ohio 6647|Texas 5825|California 5677|Michigan 4842|Massachusetts 4250|New Jersey 4041|Missouri 3629|Indiana 3239|North Carolina 3170|Wisconsin 2939|Georgia 2908|Washington, D.C. 2119|Alabama 2646|Tennessee 2617|Kentucky 2615|Minnesota 2564|Iowa 2471|Virginia 2422|Oklahoma 2396|Louisiana 2102|Mississippi 2010|Kansas 1881|Arkansas 1854|South Carolina 1739|West Virginia 1729|Connecticut 1607|Washington 1563|Puerto Rico 1544|Florida 1468|Nebraska 1378|Colorado 1036|Oregon 954|Maine 797|South Dakota 693|Rhode Island 687|North Dakota 681|Montana 538|Utah 508|New Hampshire 465|Idaho 445|Arizona 436|New Mexico 423|Hawaii 368|Vermont 360|Delaware 238|Wyoming 226|Nevada 91|Alaska 55|Guam 19|Kodiak 2|St. Lawrence Island .5|Nunivak .3|Unalaska .3');
/** And in the census of 1880, for the Industrial start. */
const STATES_1880 = census('New York 5083|Pennsylvania 4283|Ohio 3198|Illinois 3078|Missouri 2168|Indiana 1978|Massachusetts 1783|Kentucky 1649|Michigan 1637|Iowa 1625|Texas 1592|Tennessee 1542|Georgia 1542|Virginia 1513|North Carolina 1400|Wisconsin 1315|Alabama 1263|Mississippi 1132|New Jersey 1131|Washington, D.C. 1113|Kansas 996|South Carolina 996|Louisiana 940|California 865|Arkansas 803|Minnesota 781|Maine 649|Connecticut 623|West Virginia 618|Nebraska 452|New Hampshire 347|Vermont 332|Rhode Island 277|Florida 269|Colorado 194|Oregon 175|Delaware 147|Utah 144|New Mexico 120|South Dakota 98|Washington 75|Nevada 62|Oklahoma 80|Arizona 40|North Dakota 37|Montana 39|Idaho 33|Wyoming 21|Alaska 33|Hawaii 81|Puerto Rico 732|Guam 9|Kodiak 2|St. Lawrence Island 1|Nunivak .5|Unalaska .5');
/** The German lands, in millions, by the city that rules each part of the map: the Rhine and the Ruhr are as crowded as Berlin and its country. */
const GERMANY = census('Berlin 8|Cologne 11.5|Munich 8|Magdeburg 8.5|Breslau 7.5|Hamburg 5|Frankfurt 5.5|Stuttgart 5.5|Bremen 3.5|Trier 2|Rostock 2|Königsberg 2.4|Danzig .4');
/** Spreads a nation's people over its lands. The nation's total stays what it was. */
function spreadPeople(state, civId, mine, table = STATES) {
  const union = state.civilizations[civId]?.displayName === 'United States' && !['ancient', 'bronze', 'iron', 'medieval', 'renaissance'].includes(state.settings?.startEra ?? state.civilizations[civId].eraId);
  const german = /^(German (Reich|Empire)|Federal Republic of Germany)$/.test(state.civilizations[civId]?.displayName || '');
  const weight = (t) => german && GERMANY[state.cities[t.id]?.name] || union && table[state.cities[t.id]?.name] || Math.pow(t.pop, .7) * (LIVABLE[t.terrain ?? terr(t.id)?.terrain] ?? 1) * (state.civilizations[civId]?.capitalId === t.id ? 2.5 : 1);
  const w = mine.map(weight), all = w.reduce((a, b) => a + b, 0), people = mine.reduce((n, t) => n + t.pop * (t.folk ?? 1), 0); if (!(all > 0) || mine.length < 2) return;
  mine.forEach((t, i) => { if (t.pop > 0) t.folk = Number((people * w[i] / all / t.pop).toPrecision(3)); });
}
/** How densely peopled a land is belongs to the land (`folk`): it changes the number of people shown, not the
 *  land's yields or soldiers, and it stays when the land changes hands. */
function settlePeople(state, era, year) {
  const lands = new Map(), table = era === 'industrial' ? STATES_1880 : year && year < 1950 ? STATES_1930 : STATES;
  for (const t of Object.values(state.territories)) if (t.owner) (lands.get(t.owner) ?? lands.set(t.owner, []).get(t.owner)).push(t);
  for (const [id, mine] of lands) {
    const real = realPopulation(era, state.civilizations[id]?.displayName, year), shown = peopleOf(state, id);
    if (real && shown > 0) for (const t of mine) t.folk = Number((real * 1000 / shown).toPrecision(3));
  }
  const world = WORLD_POPULATION[era];
  if (!world) { for (const [id, mine] of lands) spreadPeople(state, id, mine, table); return; }
  const shown = [...lands.keys()].reduce((n, id) => n + peopleOf(state, id), 0), folk = Number((world * 1000 / shown).toPrecision(3));
  if (shown > 0) for (const mine of lands.values()) for (const t of mine) t.folk = folk;
  for (const [id, mine] of lands) spreadPeople(state, id, mine, table);
}

/* ---------- faith ---------- */
const EUROPE_AND_AFRICA = new Set(['american', 'arctic', 'mesoamerican', 'andean', 'bantu', 'oceanian']);
const FOLK_OF = (t) => REGION_FOLK[REGION_FIX[t.country] || t.cultureId] ?? 'REL_ANIMISM';
/** What the people of a territory believed in this age. */
export function landFaith(era, tid) {
  const t = terr(tid), i = ERA_BY_ID[eraOf(era)].index;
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
const eraOf = key => key === INTERWAR ? 'modern' : key;
function applyFaiths(state, era) {
  const table = STATE_FAITH[era] || {}, i = ERA_BY_ID[eraOf(era)].index;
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

/** Governing ideas at the opening date where the roster's own would be out of place. */
const IDEAS = { interwar: INTERWAR_IDEAS, modern: { "People's Republic of China": 'IDEO_SOCIALISM', 'Federal Republic of Germany': 'IDEO_LIBERALISM', Japan: 'IDEO_LIBERALISM', 'Republic of Korea': 'IDEO_LIBERALISM', 'Republic of India': 'IDEO_LIBERALISM', 'Republic of Finland': 'IDEO_LIBERALISM', 'Swiss Confederation': 'IDEO_LIBERALISM', 'Republic of Poland': 'IDEO_LIBERALISM', Ukraine: 'IDEO_LIBERALISM' } };
function settleIdeas(state, era) { for (const c of Object.values(state.civilizations)) { const idea = IDEAS[era]?.[c.displayName]; if (idea) c.ideology = idea; } }
/** Everything that needs the finished map: faiths, laws, wonders and the men already under arms. */
export function applyHistoricalOpening(state, era, year) { // `era` is the key of the tables: an age, or one opening of it
  applyFaiths(state, era);
  settleIdeas(state, era); settlePeople(state, era, year);
  applyWonders(state, year);
  for (const civ of Object.values(state.civilizations)) { applyLaws(state, eraOf(era), civ); civ.governmentEra = eraOf(era); }
  fillManpower(state);
}
/** Nations of a later start open with half of the men they can call up. */
export function fillManpower(state) {
  for (const civ of Object.values(state.civilizations)) {
    const st = state.resources[civ.id]; if (!st) continue;
    const full = realmYield(state, civ.id).manpowerPop * BALANCE.manpowerCapShare * manpowerFactorForCiv(state, civ.id) * Math.max(0, 1 + (civMods(state, civ.id).manpowerPct || 0) / 100);
    // nobody calls up more than one in twenty of the people who really live there (Iceland has no army of millions)
    const people = peopleOf(state, civ.id) * 0.05;
    st.manpower = Math.round(Math.min(Math.max(st.manpower || 0, full / 2), Math.max(0.5, people)) * 10) / 10;
  }
}
