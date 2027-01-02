/**
 * What a nation calls its armies and regiments (CEO, 2 January 2027): by its culture, its government and its age, so the
 * names change as the nation does. A war band becomes a host, a legion, a royal army; a revolution turns the Royal Army
 * into the People's Army. Names a player typed are never touched, and no rule reads any of this.
 */
import { UNIT_BY_ID } from '../data/rules.js';
import { resolveCultureId } from '../data/cultural_uniques.js';
import { uniqueUnitFor } from './transform.js';
import { isDroneUnit } from './warfare_24.js';

const AGE = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const ageOf = civ => civ?.eraId === 'world_wars' ? 5 : Math.max(0, AGE.indexOf(civ?.eraId));
/** [an army or fleet is called, a regiment is called] */
const WORD = {
  tribal_council: ['Clan', 'Clan'], chiefdom: ['Tribal', 'Chief’s'], tribal_despotism: ['War', 'Warlord’s'], tribal_horde: ['Great', 'Horde'],
  monarchy: ['Royal', 'Royal'], feudal_monarchy: ['Feudal', 'Household'], absolute_monarchy: ['Royal', 'Royal'], constitutional_monarchy: ['Royal', 'Royal'], despotic_empire: ['Imperial', 'Imperial'],
  theocracy: ['Holy', 'Temple'], republic: ['Republican', 'Citizen'], city_state: ['City', 'City'], democratic_republic: ['', 'National'],
  vanguard_state: ['People’s', 'People’s'], military_junta: ['Guards', 'Guards'], corporate_directorate: ['Security', 'Security'], planetary_hegemony: ['Hegemony', 'Hegemony'], synth_collective: ['Synthetic', 'Synthetic'],
};
/* What one field army is called in an age, and where a people has its own word for it. */
const ARMY = ['Warband', 'Host', 'Host', 'Host', 'Army', 'Army', 'Army', 'Strike Corps'];
const OWN = {
  italic: { 2: 'Legion' }, aegean: { 2: 'Phalanx' }, nile: { 1: 'Division' }, steppe: { 2: 'Horde', 3: 'Tumen' }, iberian: { 4: 'Tercio' }, sinitic: { 2: 'Banner', 3: 'Banner', 4: 'Banner' },
  east_asian: { 3: 'Banner' }, germanic: { 2: 'Warband' }, celtic: { 2: 'Warband' }, american: { 1: 'Warband', 2: 'Warband' }, arctic: { 1: 'Warband', 2: 'Warband' }, oceanian: { 1: 'Warband', 2: 'Warband' },
};
const nth = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
const AUTO = /^(?:(\d+)(?:st|nd|rd|th) (?:Army|Fleet|Air Wing|Air Group)|(?:Army|Fleet|Air Group|Drone Group|Air Wing) (\d+)|New (?:Army|Fleet|Air Force)|.* Det\. \d+)$/;

const kindOf = army => { const ids = Object.keys(army.units || {}).filter(u => army.units[u] > 0); return !ids.length ? 'land' : ids.every(u => UNIT_BY_ID[u]?.naval) ? 'sea' : ids.every(isDroneUnit) ? 'drones' : ids.every(u => UNIT_BY_ID[u]?.air) ? 'air' : 'land'; };
export function forceTitle(state, civId, kind, n) {
  const civ = state.civilizations[civId], age = ageOf(civ), culture = resolveCultureId(state, civId);
  let word = WORD[civ?.government]?.[0] ?? '', noun = ARMY[age];
  if (kind === 'land') {
    noun = civ?.historicalRealmId && age >= 5 ? 'Army' : OWN[culture]?.[age] || noun;
    if (noun === 'Legion' && word === 'Republican' || noun === 'Warband' && word === 'War' || noun === 'Horde' && word === 'Great') word = '';
  } else noun = kind === 'sea' ? 'Fleet' : kind === 'drones' ? 'Drone Group' : age >= 7 ? 'Orbital Wing' : 'Air Wing';
  return [nth(n), word, noun].filter(Boolean).join(' ');
}
/** Give every army that never got a name of its own the one its nation would use today. */
export function nameForces(state) {
  const taken = new Map(), waiting = [], seat = (a, kind) => { const k = a.owner + kind; if (!taken.has(k)) taken.set(k, new Set()); return taken.get(k); };
  for (const a of Object.values(state.armies || {})) {
    if (!state.civilizations?.[a.owner] || a.levyUntil) continue;
    const own = a.autoName != null ? a.name === a.autoName : AUTO.test(a.name || '');
    if (!own) { delete a.autoName; delete a.autoNo; continue; }
    const kind = kindOf(a), set = seat(a, kind), m = AUTO.exec(a.name || ''), n = a.autoNo ?? (Number(m?.[1] || m?.[2]) || 0);
    if (n && !set.has(n)) { set.add(n); a.autoNo = n; waiting.push([a, kind]); } else waiting.push([a, kind, true]);
  }
  for (const [a, kind, seek] of waiting) {
    if (seek) { const set = seat(a, kind); let n = 1; while (set.has(n)) n++; set.add(n); a.autoNo = n; }
    a.name = a.autoName = forceTitle(state, a.owner, kind, a.autoNo);
  }
}

/* Plain names that take the nation's word. Regiments with a history of their own (Landsknechts, Hussars, Cataphracts) keep it. */
const PLAIN = new Set('Warriors|Spearmen|Swordsmen|Archers|Horsemen|Chariots|Cavalry|Pikemen|Men-at-Arms|Crossbowmen|Musketeers|Dragoons|Cuirassiers|Grenadiers|Cannon|Artillery Corps|Field Artillery|Rifle Division|Cavalry Division|Motorized Infantry|Mechanized Infantry|Armored Division|Main Battle Tank Division|Special Forces|Self-Propelled Artillery|Powered Armor Infantry|Hover Tank Division|Assault Walker Division|Galley|Trireme|Galleon|Fighter Wing|Jet Fighter Wing|Strategic Bomber Wing|Starfighter Wing|Horse Archers|Scouts'.split('|'));
/** The name a nation uses for one of its units: its own culture's regiment, else the plain one with its government's word. */
export function unitTitle(civ, unit, unique = null) {
  const u = typeof unit === 'string' ? UNIT_BY_ID[unit] : unit; if (unique?.name) return unique.name; if (!u) return String(unit ?? '');
  const word = PLAIN.has(u.name) ? WORD[civ?.government]?.[1] : ''; return word ? word + ' ' + u.name : u.name;
}
export const nationUnitName = (state, civId, id) => unitTitle(state.civilizations?.[civId], id, uniqueUnitFor(state, civId, id));

/** The whole force as its people speak of it: "The Legions", "The Royal Army", "The People’s Army". */
const FORCES = ['Warbands', 'Hosts', 'Hosts', 'Banners', 'Army', 'Army', 'Armed Forces', 'Orbital Command'];
export function armedForces(state, civId) {
  const civ = state.civilizations[civId], age = ageOf(civ), own = OWN[resolveCultureId(state, civId)]?.[age], word = WORD[civ?.government]?.[0] || (age >= 4 ? 'National' : '');
  const noun = age < 4 && own ? own.replace(/x$/, 'xe') + 's' : FORCES[age]; return ['The', own === 'Legion' && word === 'Republican' || own === 'Horde' && word === 'Great' ? '' : word, noun].filter(Boolean).join(' ');
}
