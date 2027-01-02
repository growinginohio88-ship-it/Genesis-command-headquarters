/** Shared helpers: deterministic RNG, calendar, keys. */
import { ERA_BY_ID } from '../data/rules.js';

/** Mulberry32 PRNG. All randomness in the simulation flows through one stream
 *  whose state is stored in CampaignState.rngState, so turns are reproducible. */
export function createRng(seedState) {
  let s = (typeof seedState === 'number' ? seedState : hashString(String(seedState))) >>> 0;
  const rng = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.state = () => s;
  rng.int = (n) => Math.floor(rng() * n);
  rng.pick = (arr) => arr[Math.floor(rng() * arr.length)];
  rng.range = (a, b) => a + (b - a) * rng();
  rng.chance = (p) => rng() < p;
  return rng;
}

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Calendar: state stores { year, yearEra, eraId }; internally we use signed years (BC negative). */
export const toSigned = (cal) => (cal.yearEra === 'BC' ? -cal.year : cal.year);
export function fromSigned(signed) {
  // There is no year 0: 1 BC is followed by AD 1.
  if (signed <= 0) return { year: Math.max(1, -signed || 1), yearEra: 'BC' };
  return { year: signed, yearEra: 'AD' };
}
export function advanceYears(cal, years) {
  let s = toSigned(cal) + years;
  if (toSigned(cal) < 0 && s >= 0) s += 1; // skip year 0
  return { ...cal, ...fromSigned(s) };
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Months show only when turns are shorter than a year; otherwise a fraction of a year is just carried along. */
export const yearLabel = (cal) => (cal.part && (cal.step ?? 99) < 1 ? MONTHS[Math.floor(cal.part * 12) % 12] + ' ' : '') + (cal.yearEra === 'BC' ? `${cal.year} BC` : `AD ${cal.year}`);
/** Calendar years per turn (display and history only; the economy keeps its own pace). */
export const calendarYears = (eraId) => ERA_BY_ID[eraId]?.calendarYears ?? ERA_BY_ID[eraId]?.yearsPerTurn ?? 10;
/** Advance by a possibly fractional number of years (half-years in the Modern Era). */
export function advanceCalendar(cal, years) {
  const total = (cal.part || 0) + years; const whole = Math.floor(total + 1e-9);
  return { ...advanceYears(cal, whole), part: Math.round((total - whole) * 1000) / 1000 };
}
export const yearsPerTurn = (eraId) => ERA_BY_ID[eraId]?.yearsPerTurn ?? 10;

export const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const sumCost = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = (o[k] || 0) + v; return o; };
export const scaleCost = (c, f) => Object.fromEntries(Object.entries(c || {}).map(([k, v]) => [k, v * f]));
export const round1 = (x) => Math.round(x * 10) / 10;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Gameplay pace per turn. Population and the calendar use real years; economy, research and
 *  construction use sqrt(10 x years) so later, shorter turns still feel productive:
 *  Ancient 10y -> 10, Bronze 5y -> 7.1, Iron 2y -> 4.5. */
export const paceOf = (eraId) => Math.sqrt(10 * yearsPerTurn(eraId));

/* ---------- World Pace (campaign setting) and per-nation clocks ----------
 * Every nation advances at the speed of ITS OWN era, so a nation that has not yet left the Bronze Age keeps
 * Bronze Age turns while a Medieval neighbour runs Medieval ones. Calibrated with tools/pace_check.mjs (typical nation:
 * Quick ≈ 90, Standard ≈ 135, Slow ≈ 250 turns per era). The player only ever sees one shared date:
 * the calendar follows the player's era without artificial date snapping. World Pace scales every nation's clock together. */
export const WORLD_PACES = {
  Quick: { mult: 1.6, label: 'QUICK', note: 'Roughly 50–100 turns per era. A full campaign in an evening or two.' },
  Standard: { mult: 1, label: 'STANDARD', note: 'Roughly 70–100 turns for each of the first ages, 100–150 later.' },
  Slow: { mult: 0.45, label: 'SLOW', note: 'Roughly 250 turns per era. Long, deliberate campaigns.' },
};
export function paceSetting(s) {
  const p = s?.settings?.pace ?? s?.meta?.settings?.pace;
  if (p === 'Fast') return 'Quick';
  if (p === 'Epic') return 'Slow';
  return WORLD_PACES[p] ? p : 'Standard';
}
export const isShortGame = s => (s?.settings?.gameLength ?? s?.meta?.settings?.gameLength) === 'short';
export const SHORT_ERA_TURNS = 25;
// Short has its own calibrated clock. World Pace remains available only in Long.
export const paceMult = (s) => isShortGame(s) ? 1 : WORLD_PACES[paceSetting(s)].mult;
// Moderate throughput acceleration, rather than multiplying every system by the research factor.
export const shortEconomyMultiplier = s => isShortGame(s) ? 2 : 1;
export const shortGrowthMultiplier = s => isShortGame(s) ? 1.5 : 1;
export const shortDuration = (s, turns) => isShortGame(s) && turns > 0 ? Math.max(1, Math.ceil(turns / 2)) : turns;
export const campaignMovementBudget = (s, speed) => isShortGame(s) ? Math.max(1, Math.round(speed * 1.5)) : speed;
export const worldEraOf = (s) => s?.civilizations?.[s?.playerCivilizationId]?.eraId ?? s?.calendar?.eraId ?? s?.calendar?.worldEra ?? 'ancient';
const eraOfCiv = (s, civId) => (civId && s?.civilizations?.[civId]?.eraId) || worldEraOf(s);
/** Gameplay pace for one nation this turn (economy, research, construction). No nation → the world's leading age. */
export const civPace = (s, civId) => paceOf(eraOfCiv(s, civId)) * paceMult(s) * shortEconomyMultiplier(s);
/** Simulated years for one nation this turn (population growth, recovery, siege stores). */
export const civYears = (s, civId) => yearsPerTurn(eraOfCiv(s, civId)) * paceMult(s);
/** What the HUD shows as the length of a turn: the calendar's last step. */
export function turnSpanLabel(cal) {
  const y = cal?.step; if (y == null) return '';
  if (y >= 1) return `${Math.round(y * 10) / 10}Y`;
  const m = Math.max(1, Math.round(y * 12)); return `${m} MO`;
}

/** An army that is gone frees everybody who led it: its general and its junior officers return to the reserve. */
export function releaseGeneral(state, army) {
  for (const id of [army?.generalId, ...(army?.juniorIds || [])]) { const gp = id && state.greatPeople?.[id]; if (gp && gp.assignment === army.id) { gp.role = 'none'; gp.assignment = null; } }
}

/** "the Kingdom of England" but "Ukraine": the article a nation's name takes inside a sentence. */
export const withArticle = name => /^the /i.test(name) ? name.replace(/^The /, 'the ') : /^(Chinese Communists|Kingdom|Republic|Islamic|People's|United|Empire|Duchy|Grand|Principality|Dutch|State|Crown|Emirate|Sultanate|Khanate|Commonwealth|Dominion|Federal|Federative|Arab|Papal|Holy|High|Banate|Regency|Viceroyalty|Orange Free|Democratic|Swiss|Socialist|Khedivate|Beylik|Philippine)\b/.test(name) || /\b(Empire|Republic|Dynasty|Confederacy|Confederation|Federation|Sultanate|Caliphate|Shogunate|Kingdom|Kingdoms|Khanate|Commonwealth|Union|Jurchens|Mongols|Clans|Tribes|Herders|Hunters|Fishers|Foresters|Highlanders|Congo|Colonies|Raj|Bahamas|Lords|Cossacks|Horde|States)$/.test(name) ? `the ${name}` : name;
/** Fill {partner} and the like in a text, with a capital where a sentence begins. */
export const fillNation = (text, key, name) => text.replace(new RegExp(`([.!?] )?\\{${key}\\}`, 'g'), (all, stop, at) => { const n = withArticle(name); return stop || at === 0 ? (stop || '') + n.charAt(0).toUpperCase() + n.slice(1) : n; });
