import { peopleOfLand } from './transform.js';
import { nameForces } from './force_names.js';
import { seatFirst } from './succession.js';
import { validateStartingTechs } from './starting_research.js';
import { TECH_TIERS_VERSION, DOCTRINE_GROUPS } from '../data/tech_tiers.js';
import { seedStartingPeople, withGreatPeopleIndex } from './great_people.js';
import { townSlots, townLevelCap, aiTownFocus } from './towns.js';
import { pickAiArchetype, AI_ARCHETYPES } from '../data/ai_profiles.js';
/** Static map index, world generation and the initial CampaignState. */
import { REGION_FOLK, FAITH_BY_ID, IDEOLOGY_BY_ID } from '../data/faiths.js';
import { GOVERNMENT_CATALOG, ROSTER_GOVERNMENT_OVERRIDES } from '../data/registry.js';
import { TERRITORIES } from '../data/active_map.js';
import { ROSTER } from '../data/roster.js';
import { resolveUniqueUnit } from '../data/transformations.js';
import { DATED_CROSSWALK } from '../data/dated_crosswalk.js';
import { HISTORICAL_ERAS, PERIOD_NAMES } from '../data/historical_realms.js';
import { openRealPowers, setModernLands } from './real_powers.js';
import { openTies } from './opening_ties.js';
import { techYear } from './future.js';
import { openingKey, isInterwar, INTERWAR_START, INTERWAR, INTERWAR_CITIES, openingOf } from '../data/interwar.js';
import { CONQUERORS } from '../data/opening_powers.js';
import { ancientPeople, ancientPlace } from '../data/ancient_names.js';
import { floorFoundingIncome } from './founding.js';
import { historicalGovernment } from '../data/historical_governments.js';
import { ROSTER_HOMELANDS } from '../data/roster_homelands.js';
import { historicalProfileFor } from '../data/historical_scenarios.js';
import { ERA_START_PROFILES } from '../data/era_start_profiles.js';
import { STRATEGIC } from '../data/resources.js';
import { TERRITORY_ZONES } from '../data/active_map.js';
import { CANALS } from '../data/canals.js';
import { cultureFor, CULTURE_BY_ID } from '../data/cultures.js';
import { AI_DENSITY, STARTING_STOCKS, CITY_LEVELS, PEOPLES, DIFFICULTY, START_YEAR, ERAS, TECH_BY_ID, UNIT_BY_ID, GOVERNMENTS, BUILDING_BY_ID, completedBuildingList, buildingSlotCount } from '../data/rules.js';
import { createRng, fromSigned, hashString, pairKey, round1 } from './util.js';
import { createCampaignState } from '../core/game_core_shell.js';
import { legacyScores } from './legacy_score.js';
import { capacity } from './effects.js';
import { openingTechs, learningShare, weighPopulations, applyHistoricalOpening, fillManpower, realPopulation } from './historical_opening.js';

/* ---------- static map index (never stored in CampaignState) ---------- */
export const MAP = (() => {
  const byId = new Map();
  for (const t of TERRITORIES) {
    const lon = t.lon ?? t.lx / 5 - 180, lat = t.lat ?? 90 - t.ly / 5;
    // coastal = touches a sea zone (Gemini Order 3 zones, links re-derived from map v3 geometry)
    byId.set(t.id, { ...t, coastal: (TERRITORY_ZONES[t.id] || []).length > 0, lon, lat, cultureId: cultureFor(lon, lat).id });
  }
  // reciprocal adjacency (land) and sea links
  for (const t of byId.values()) {
    t.adj = t.adj.filter(id => byId.has(id));
    t.sea = t.sea.filter(id => byId.has(id));
  }
  for (const t of byId.values()) {
    for (const n of t.adj) if (!byId.get(n).adj.includes(t.id)) byId.get(n).adj.push(t.id);
    for (const n of t.sea) if (!byId.get(n).sea.includes(t.id)) byId.get(n).sea.push(t.id);
  }
  // coastal territories with no land or sea link get a sea link to the nearest coastal territory
  const coastal = [...byId.values()].filter(t => t.coastal);
  for (const t of coastal) {
    if (t.adj.length || t.sea.length) continue;
    let best = null, bd = Infinity;
    for (const o of coastal) { if (o === t) continue; const d = (o.lx - t.lx) ** 2 + (o.ly - t.ly) ** 2; if (d < bd) { bd = d; best = o; } }
    if (best) { t.sea.push(best.id); best.sea.push(t.id); }
  }
  // short sea crossings between nearby coastal territories (straits) for seafaring nations
  for (const t of coastal) {
    for (const o of coastal) {
      if (o.id <= t.id || t.adj.includes(o.id) || t.sea.includes(o.id)) continue;
      const d = Math.hypot(o.lx - t.lx, o.ly - t.ly);
      if (d < 14) { t.sea.push(o.id); o.sea.push(t.id); }
    }
  }
  return { byId, ids: [...byId.keys()] };
})();

export const terr = (id) => MAP.byId.get(id);

/* ---------- world generation ---------- */
const HISTORIC_WEIGHT = (t) => {
  const { lon: lo, lat: la, country: c } = t;
  if (c === 'Egypt' && lo >= 29.5) return 4;
  if (lo >= 38 && lo <= 50 && la >= 28 && la <= 38) return 4;
  if (lo >= 66 && lo <= 92 && la >= 18 && la <= 35) return 3;
  if (lo >= 102 && lo <= 123 && la >= 21 && la <= 41) return 3;
  if (lo >= -10 && lo <= 40 && la >= 30 && la <= 46) return 2.5;
  return 1;
};

/** Approximate geographic homeland anchor for a roster nation. Used for AI capitals and player start choices. */
export function geoDistanceDegrees(lon1, lat1, lon2, lat2) {
  let dLon = Math.abs(lon1 - lon2) % 360;
  if (dLon > 180) dLon = 360 - dLon;
  dLon *= Math.cos(((lat1 + lat2) / 2) * Math.PI / 180);
  const dLat = lat1 - lat2;
  return Math.sqrt(dLon * dLon + dLat * dLat);
}

function rgbHexToHsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return null;
  const n = m[1];
  const r = parseInt(n.slice(0, 2), 16) / 255;
  const g = parseInt(n.slice(2, 4), 16) / 255;
  const b = parseInt(n.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0, l = (max + min) / 2, sat = 0;
  if (d) {
    sat = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s: sat * 100, l: l * 100 };
}

export function nationGovernment(nation, eraId) {
  if (nation?.government && GOVERNMENTS.some(g => g.id === nation.government && (!g.eras || g.eras.includes(eraId)))) return nation.government;
  if (!nation?.gov) return null;
  const rosterId = nation.rosterId || nation.id;
  const governmentId = ROSTER_GOVERNMENT_OVERRIDES[rosterId] || nation.gov;
  const catalog = GOVERNMENT_CATALOG.find(g => g.id === governmentId);
  const candidate = catalog?.game;
  if (candidate && GOVERNMENTS.some(g => g.id === candidate && (!g.eras || g.eras.includes(eraId)))) return candidate;
  const fallback = { ancient: 'tribal_council', bronze: 'chiefdom', iron: 'chiefdom', medieval: 'feudal_monarchy', renaissance: 'absolute_monarchy', industrial: 'constitutional_monarchy', modern: 'republic', future: 'synth_collective' };
  return fallback[eraId] || 'tribal_council';
}

function applyRosterIdentity(civ, nation, eraId) {
  if (!nation) return;
  const color = rgbHexToHsl(nation.color);
  if (color) civ.color = color;
  civ.rosterId = nation.rosterId || nation.id;
  civ.nationId = nation.id;
  civ.flagDescription = nation.flag || '';
  civ.uniqueUnit = nation.uniqueUnit ? resolveUniqueUnit(nation.uniqueUnit) : null;
  civ.rosterTrigger = nation.trigger || null;
  civ.government = nationGovernment(nation, eraId);
  if (FAITH_BY_ID[nation.faith]) {
    civ.faith = nation.faith;
    civ.ideology = null;
  } else if (IDEOLOGY_BY_ID[nation.faith]) {
    civ.ideology = nation.faith;
    civ.faith = null;
  }
}

export function historicalNationAnchor(nation) {
  const explicit=ROSTER_HOMELANDS[nation?.id]; if(explicit)return explicit.slice();
  const label = `${nation?.name || ''} ${nation?.cultureGroup || ''}`.toLowerCase();
  const rules = [
    [/canada|canadian/, [-100, 55]], [/egypt|nile|nubia|kush|neo-egypt/, [31, 27]], [/mesopotam|sumer|akkad|babylon|assyria|elam|persia|iran|zagros/, [45, 32]],
    [/greece|aegean|athen|sparta|macedon|hellen/, [23, 38]], [/rome|roman|italia|italy|etrusc/, [12, 42]],
    [/carthage|phoenic|levant|canaan|judea|israel/, [35, 33]], [/china|chinese|han|qin|tang|ming|zhou|sino/, [105, 35]],
    [/japan|japanese|yamato|nippon|edo/, [138, 36]], [/india|vedic|maurya|gupta|mughal|hindustan|bengal|bharat/, [78, 22]],
    [/mongol|steppe|turk|xiongnu|scyth|kazakh|dzungar/, [95, 45]], [/britain|british|england|english|scot|welsh|anglo/, [-2, 54]],
    [/france|frank|gaul|burgund|norman|carolingian/, [2, 47]], [/german|prussia|sax|bavaria|teuton|central european/, [10, 51]],
    [/russia|russian|slav|kievan|moscov|vistula/, [35, 55]], [/spain|\\biberia\\b|castile|aragon|portugal/, [-4, 40]],
    [/norse|scandinav|sweden|denmark|norway|finland|nordic/, [15, 60]], [/ottoman|anatol|turkey|hittite/, [32, 39]],
    [/maya|aztec|mexica|mesoamerican|olmec/, [-98, 20]], [/inca|andean|quechua|tawantinsuyu/, [-75, -12]],
    [/united states|american|usa|confederat|sol concordance/, [-98, 39]],
    [/brazil|brasil|amazonia/, [-52, -10]], [/australia|australian|pacifica oceania/, [135, -25]],
    [/west african|ghana|mali|songhai|yoruba|benin/, [-3, 10]], [/ethiop|aksum|abyssin/, [38, 9]],
    [/polynes|pacific|maori|hawai/, [175, -20]], [/arctic|inuit|eskimo|paleo-arctic|boreal|hyperborean|cry|polar/, [-60, 65]],
    [/korea|joseon/, [127, 37]], [/nepal|himalaya|tibet/, [85, 29]], [/swiss|alpine/, [8, 47]],
    [/argentin|pampas|rioplatense/, [-64, -35]], [/cascadia|woodland|iroquoian|haudenosaunee|adena/, [-85, 43]],
  ];
  for (const [re, point] of rules) if (re.test(label)) return point;
  const groupRules = [
    [/north germanic|scandinav/, [15, 60]], [/finno|uralic|paleo-siberian/, [30, 58]],
    [/mongolic|manchu|steppe|proto-turk/, [100, 45]], [/anatolian|caucasian/, [38, 40]],
    [/indus|dravidian|indo-aryan|vedic/, [78, 22]], [/sinitic|tibeto|east asian/, [105, 35]],
    [/afroasiatic|nilotic|berber/, [25, 20]], [/bantu|west african|niger-congo/, [20, 0]],
    [/andean|amerindian|paleo-amer/, [-75, -12]], [/north american|iroquoian|algonquian/, [-90, 45]],
    [/celtic|western european|romance|germanic/, [5, 48]], [/polynesian|austronesian/, [135, -8]],
    [/japonic|korean/, [133, 36]], [/indo-persian|iranian/, [60, 30]],
  ];
  for (const [re, point] of groupRules) if (re.test(label)) return point;
  const fallback = { 'Arctic People': [-60, 65], 'Mountain People': [35, 40], 'Plains People': [25, 45], 'Coastal People': [5, 35], 'Desert People': [25, 20] };
  return fallback[nation?.people] || [25, 45];
}

/**
 * Generate AI nations for the chosen density. Returns { civilizations, owners } without the player.
 * Deterministic for a given seed and settings.
 */
export function generateWorld({ seed, aiDensity = 'Medium', difficulty = 'Classic', startEra = 'ancient', selectedNationId = null, aiMix = 'Random', nationSize = null, placement = null, people = null, homelandId = null, deferHomeland = false, startYear = null }) {
  if (placement==='Realistic' && HISTORICAL_ERAS[startEra]) return generateHistoricalWorld({seed,difficulty,startEra,startYear,selectedNationId,aiMix});
  if (placement==='Dated') return generateDatedWorld({seed,difficulty,startEra,selectedNationId,aiMix});
  if (nationSize || placement) return generateConfiguredWorld({seed,aiDensity,difficulty,startEra,selectedNationId,aiMix,nationSize:nationSize||(startEra==='ancient'?'Single':'Multiple'),placement:placement||'Historical',people,homelandId,deferHomeland});
  const rng = createRng(hashString(`world:${seed}`));
  const share = AI_DENSITY[aiDensity] ?? AI_DENSITY.Medium;
  const avgSize = aiDensity === 'Low' ? 2.5 : aiDensity === 'Full' ? 8 : 5;
  const targetTerr = Math.round(MAP.ids.length * share);
  let nNations = Math.max(6, Math.round(targetTerr / avgSize));
  const laterEra = startEra !== 'ancient';
  const selectedNation = selectedNationId ? ROSTER.find(n => n.id === selectedNationId) : null;
  if (selectedNationId && !selectedNation) throw new Error(`Unknown selected nation: ${selectedNationId}`);
  if (selectedNation && selectedNation.era !== startEra) {
    throw new Error(`Selected nation ${selectedNation.name} does not belong to the selected start era (${startEra}).`);
  }
  const selectedAnchor = laterEra && selectedNation ? historicalNationAnchor(selectedNation) : null;
  const playerHomelandZone = new Set();
  if (selectedAnchor) { const [plon, plat] = selectedAnchor; for (const id of MAP.ids) { const t = terr(id); if (geoDistanceDegrees(t.lon, t.lat, plon, plat) <= 18) playerHomelandZone.add(id); } }
  const eraRoster = laterEra ? ROSTER.filter(n => n.era === startEra && n.id !== selectedNationId) : [];
  if (laterEra) nNations = Math.min(eraRoster.length, aiDensity === 'Low' ? 8 : aiDensity === 'Full' ? 30 : 18);
  const owners = new Map();
  const habitable = MAP.ids.filter(id => terr(id).terrain !== 'arctic' || aiDensity === 'Full');
  // weighted seeds with spacing
  const weight = (id) => { const t = terr(id); return t.fertility * HISTORIC_WEIGHT(t) * (0.6 + rng() * 0.8); };
  const ranked = habitable.map(id => [id, weight(id)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const seeds = [];
  const seedNation = new Map();
  const blocked = new Set();
  const distWithin = (a, k) => { const seen = new Set([a]); let frontier = [a]; for (let d = 0; d < k; d++) { const next = []; for (const x of frontier) for (const n of terr(x).adj) if (!seen.has(n)) { seen.add(n); next.push(n); } frontier = next; } return seen; };
  const minSep = aiDensity === 'Low' ? 4 : aiDensity === 'Full' ? 2 : 3;
  if (laterEra) {
    // Anchors are geographic starting regions, not hard-coded modern borders. Each nation is
    // placed on the closest available territory to its historical/cultural homeland.
    const anchorForNation = historicalNationAnchor;
    const pool = eraRoster.slice();
    // deterministic shuffle so different campaigns vary, while each selected-era roster identity is unique
    for (let i = pool.length - 1; i > 0; i--) { const j = rng.int(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const used = new Set();
    const nearestUnblocked = (nation) => {
      const [lon, lat] = anchorForNation(nation);
      const candidates = ranked.filter(id => !used.has(id) && !blocked.has(id) && !playerHomelandZone.has(id));
      const score = id => { const t = terr(id); return geoDistanceDegrees(t.lon, t.lat, lon, lat) ** 2 - t.fertility * 0.15; };
      return candidates.sort((a, b) => score(a) - score(b))[0] ?? ranked.find(id => !used.has(id) && !playerHomelandZone.has(id));
    };
    for (let i = 0; i < nNations; i++) {
      const nation = pool[i % pool.length];
      const id = nearestUnblocked(nation);
      if (!id) break;
      seeds.push(id); seedNation.set(id, nation); used.add(id);
      for (const b of distWithin(id, minSep)) blocked.add(b);
    }
  } else {
    for (const id of ranked) {
      if (seeds.length >= nNations) break;
      if (blocked.has(id)) continue;
      seeds.push(id);
      for (const b of distWithin(id, minSep)) blocked.add(b);
    }
  }

  const usedNames = new Set();
  const civs = {};
  const culturesCount = {};
  seeds.forEach((seedId, i) => {
    const t = terr(seedId);
    const culture = CULTURE_BY_ID[t.cultureId];
    const nation = seedNation.get(seedId);
    let name = nation?.name ?? null;
    if (!name) {
      const pool = culture.nations.filter(n => !usedNames.has(n));
      name = pool.length ? pool[rng.int(pool.length)] : null;
      if (!name) { const base = culture.nations[rng.int(culture.nations.length)]; const prefix = ['Northern','Southern','Eastern','Western','Upper','Lower','Greater','Lesser'][rng.int(8)]; name = `${prefix} ${base}`; let k = 2; while (usedNames.has(name)) name = `${prefix} ${base} ${k++}`; }
    }
    usedNames.add(name);
    culturesCount[culture.id] = (culturesCount[culture.id] || 0) + 1;
    const id = `civ-ai-${String(i + 1).padStart(3, '0')}`;
    const hue = nation?.color ? Number.parseInt(nation.color.slice(1, 3), 16) * 360 / 255 : (culture.hue + (culturesCount[culture.id] * 37) + rng.int(20)) % 360;
    civs[id] = makeCiv({ id, displayName: name, cultureId: culture.id, people: nation?.people ?? peopleOfLand(t), hue, sat: nation ? 48 : 38 + rng.int(25), light: nation ? 52 : 46 + rng.int(14), isPlayer: false, rng, difficulty });
    const archId = pickAiArchetype(aiMix, rng, nation);
    civs[id].aiArchetype = archId;
    const wm = AI_ARCHETYPES[archId]?.warMult ?? 1;
    if (civs[id].ai) civs[id].ai.aggression = Math.max(0.12, Math.min(0.98, civs[id].ai.aggression * wm));
    if (nation) applyRosterIdentity(civs[id], nation, startEra);
    owners.set(seedId, id);
    civs[id].capitalId = seedId;
  });
  // Grow later-era roster nations into established starting states. Ancient starts retain the original
  // density behavior: only Full begins with multi-province AI nations.
  const target = {};
  for (const id of Object.keys(civs)) target[id] = laterEra ? Math.max(1, Math.ceil(targetTerr / Math.max(1, Object.keys(civs).length) * (0.75 + rng() * 0.5))) : Math.max(1, Math.round(avgSize * (0.5 + rng() * 1.0)));
  let grew = aiDensity === 'Full' || laterEra;
  while (grew && owners.size < targetTerr) {
    grew = false;
    for (const civId of Object.keys(civs)) {
      const mine = [...owners].filter(([, c]) => c === civId).map(([tid]) => tid);
      if (mine.length >= target[civId]) continue;
      const frontier = [];
      for (const tid of mine) for (const n of terr(tid).adj) if (!owners.has(n) && habitable.includes(n) && !playerHomelandZone.has(n)) frontier.push(n);
      if (!frontier.length) continue;
      frontier.sort((a, b) => terr(b).fertility - terr(a).fertility || a.localeCompare(b));
      const pickId = frontier[Math.min(frontier.length - 1, rng.int(2))];
      owners.set(pickId, civId); grew = true;
      if (owners.size >= targetTerr) break;
    }
  }
  return { civs, owners };
}

// Dated scenarios use the source polity names, not broad-era roster substitutions.
// A match reuses a roster identity only when its name or a small reviewed alias agrees.
const DATED_ALIASES={
  modern:{'United States of America':'nat_modern_191','Kingdom of Great Britain':'nat_modern_182','Canada':'nat_modern_183','Republic of India':'nat_modern_196','Unitary State of Brazil':'nat_modern_207','Argentine Republic':'nat_modern_195'},
  medieval:{'Eastern Roman Empire':'nat_medieval_111'},
  renaissance:{'Ottoman Empire':'nat_renaissance_136','Ming Dynasty':'nat_renaissance_149'},
  industrial:{'Russian Empire':'nat_industrial_151','Kingdom of Great Britain':'nat_industrial_152'}
};
const datedCache=new Map();
export function datedScenarioNations(era){
  if(datedCache.has(era))return datedCache.get(era);
  const snapshot=DATED_CROSSWALK[era];
  if(!snapshot?.assigned)return [];
  const roster=ROSTER.filter(n=>n.era===era);
  const list=Object.entries(snapshot.polities).map(([sourceName,ids],i)=>{
    const name=sourceName.replace(/^\((.*)\)$/,'$1');
    const alias=DATED_ALIASES[era]?.[name];
    const match=roster.find(n=>n.id===alias)||roster.find(n=>n.name.toLowerCase()===name.toLowerCase());
    const land=ids.filter(id=>MAP.byId.has(id));
    if(!land.length)return null;
    const point=match?historicalNationAnchor(match):null;
    const capital=land.slice().sort((a,b)=>point
      ? geoDistanceDegrees(terr(a).lon,terr(a).lat,...point)-geoDistanceDegrees(terr(b).lon,terr(b).lat,...point)||a.localeCompare(b)
      : terr(b).pop-terr(a).pop||a.localeCompare(b))[0];
    const t=terr(capital);
    const color='#'+(hashString('dated:'+era+':'+sourceName)>>>0).toString(16).padStart(8,'0').slice(0,6);
    return {...(match||{}),id:'dated_'+era+'_'+String(i+1).padStart(3,'0'),dated:true,matchedRosterId:match?.id||null,sourceName,name,era,year:snapshot.year,territories:land,capitalId:capital,people:match?.people||peopleOfLand(t),terrain:match?.terrain||'TERRAIN_'+t.terrain.toUpperCase(),cultureGroup:match?.cultureGroup||'Historical source polity',color:match?.color||color,flag:match?.flag||'Illustrative game banner',gov:match?.gov||'GOV_CHIEFDOM',greatPeople:match?.greatPeople||[],uniqueUnit:match?.uniqueUnit||null};
  }).filter(Boolean).sort((a,b)=>b.territories.length-a.territories.length||a.name.localeCompare(b.name));
  datedCache.set(era,list);return list;
}
function applyDatedIdentity(c,n,era){
  const match=n.matchedRosterId&&ROSTER.find(x=>x.id===n.matchedRosterId);
  if(match)applyRosterIdentity(c,match,era);
  else {c.government=nationGovernment(n,era);c.proceduralRealm=true;}
  c.historicalSourceName=n.sourceName;c.historicalSourceYear=n.year;
  c.displayName=n.name;
}
export function generateDatedWorld({seed,difficulty,startEra,selectedNationId,aiMix}){
  const nations=datedScenarioNations(startEra),selected=nations.find(n=>n.id===selectedNationId);
  if(!selected)throw Error('Choose a polity from the dated scenario roster');
  const owners=new Map(),civs={},rng=createRng(hashString('dated-world:'+seed));
  const reserved=new Set(selected.territories);
  for(const n of nations){
    if(n===selected)continue;
    const id='civ-ai-'+String(Object.keys(civs).length+1).padStart(3,'0');
    const t=terr(n.capitalId),c=makeCiv({id,displayName:n.name,cultureId:t.cultureId,people:n.people,hue:rng.int(360),rng,difficulty});
    applyDatedIdentity(c,n,startEra);c.capitalId=n.capitalId;
    c.aiArchetype=pickAiArchetype(aiMix,rng,n);civs[id]=c;
    for(const tid of n.territories)if(!reserved.has(tid))owners.set(tid,id);
  }
  return {civs,owners,playerTerritories:[...reserved],eligible:[selected.capitalId],generation:{placement:'Dated',year:selected.year,actualAiTerritories:owners.size,sourceAssigned:DATED_CROSSWALK[startEra].assigned}};
}

/* ---------- historical realms: true borders for every later-era start ---------- */
const COUNTRY_LAND = (() => { const m = new Map(); for (const id of MAP.ids) { const c = terr(id).country; if (!m.has(c)) m.set(c, []); m.get(c).push(id); } return m; })();
function landOf(expression) {
  const land = new Set();
  for (const token of expression.split('|')) {
    const remove = token[0] === '-', key = remove ? token.slice(1) : token;
    for (const id of MAP.byId.has(key) ? [key] : COUNTRY_LAND.get(key) || []) remove ? land.delete(id) : land.add(id);
  }
  return [...land];
}
const slug = (s) => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
/** The main warship of an age, where the strongest one known is a special vessel (a bomb ketch only shells towns). */
const LINE_SHIPS = { renaissance: ['galleon'], industrial: ['ironclad', 'ship_of_the_line'] };
const PERIOD_GOVERNMENT = { bronze: 'GOV_CHIEFDOM', iron: 'GOV_CHIEFDOM', medieval: 'GOV_FEUDAL', renaissance: 'GOV_ABSOLUTE', industrial: 'GOV_CONST_MONARCHY', modern: 'GOV_DEMO_REPUBLIC', future: 'GOV_DEMO_REPUBLIC' };
const historicalCache = new Map();
/** Every nation that can be played at an era's historical start: the approved roster plus the other states of that date. */
export function historicalRealms(era, year = null) {
  const key = openingKey(era, year); // the Modern Era has two openings: 1930 and 2026 (data/interwar.js)
  if (historicalCache.has(key)) return historicalCache.get(key);
  const source = HISTORICAL_ERAS[key]; if (!source) return [];
  const entries = source.realms.map(r => ({ ...r, territories: landOf(r.land) }));
  if (source.everyCountry) {
    // the modern map leaves nobody out: every country not named in the data is still its own nation
    const taken = new Set(entries.filter(r => !r.alt).flatMap(r => r.territories));
    for (const [country, ids] of COUNTRY_LAND) {
      const land = ids.filter(id => !taken.has(id)); if (!land.length) continue;
      entries.push({ name: country, cap: land.slice().sort((a, b) => terr(b).pop - terr(a).pop || a.localeCompare(b))[0], territories: land, power: 1 });
    }
  }
  const list = entries.map(r => {
    const base = r.roster ? ROSTER.find(n => n.id === r.roster) : null;
    if (r.roster && !base) throw new Error(`Unknown roster nation in historical realms: ${r.roster}`);
    const name = r.as || PERIOD_NAMES[r.roster] || base?.name || r.name, t = terr(r.cap);
    const color = r.color || base?.color || realmColor(era + ':' + name), id = base?.id || `realm_${key}_${slug(name)}`;
    return {
      ...(base || { flag: '', gov: null, greatPeople: [], uniqueUnit: null, cultureGroup: 'State of the period', trigger: '' }),
      id, name, era, historical: true, matchedRosterId: base?.id || null,
      people: r.people || base?.people || peopleOfLand(t), terrain: base?.terrain || 'TERRAIN_' + t.terrain.toUpperCase(), color, gov: base?.gov || r.gov || PERIOD_GOVERNMENT[era], government: r.alt ? null : r.rule || historicalGovernment(key, id, name),
      territories: r.territories, capitalId: r.cap, capitalName: r.city || null, power: r.power, popMult: r.pop || 1,
      overlordId: r.of || null, warWith: r.war || null, otherCentury: !!r.alt, year: source.year, yearLabel: source.label,
    };
  });
  weighPopulations(key, list); // real numbers of people, so far as the land can feed them
  historicalCache.set(key, list); return list;
}
setModernLands(() => historicalRealms('modern').filter(r => !r.otherCentury).map(r => [r.name, r.territories]));
/** Muted, clearly different map colours for states that have no roster colour. */
function realmColor(key) {
  const h = hashString('realm:' + key) >>> 0, hue = h % 360, s = 34 + (h >>> 9) % 26, l = 36 + (h >>> 15) % 20;
  const f = n => { const k = (n + hue / 30) % 12, a = s / 100 * Math.min(l / 100, 1 - l / 100); return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
}
/** The year an age opens on. The Modern Age has two: 1930, which new campaigns ask for by name, and 2026, which is also
 *  what campaigns without a year of their own were begun in. */
export function historicalStartYear(era, year = null) { return HISTORICAL_ERAS[openingKey(era, year)]?.year ?? null; }
function applyHistoricalIdentity(c, n, era) {
  if (n.matchedRosterId) applyRosterIdentity(c, n, era);
  else {
    const color = rgbHexToHsl(n.color); if (color) c.color = color;
    c.government = nationGovernment(n, era); c.proceduralRealm = true;
  }
  c.displayName = n.name; c.homeName = n.name; c.historicalRealmId = n.id;
}
/**
 * The world as it stood. The chosen nation always receives its full historical land; a nation from another century
 * is laid over the map of the age, and any state it covers keeps what is left, or is gone if its heartland is taken.
 */
export function generateHistoricalWorld({ seed, difficulty, startEra, startYear = null, selectedNationId, aiMix }) {
  const key = openingKey(startEra, startYear), all = historicalRealms(startEra, startYear), selected = all.find(n => n.id === selectedNationId);
  if (!selected) throw Error('Choose a nation of this era');
  const owners = new Map(), civs = {}, realms = new Map(), rng = createRng(hashString('historical-world:' + seed));
  const reserved = new Set(selected.territories);
  for (const n of all) {
    if (n === selected || n.otherCentury) continue;
    const land = n.territories.filter(id => !reserved.has(id));
    if (!land.length || (!land.includes(n.capitalId) && land.length < n.territories.length * 0.4)) continue;
    const capitalId = land.includes(n.capitalId) ? n.capitalId : land.slice().sort((a, b) => terr(b).pop - terr(a).pop || a.localeCompare(b))[0];
    const id = 'civ-ai-' + String(Object.keys(civs).length + 1).padStart(3, '0'), t = terr(capitalId);
    const c = makeCiv({ id, displayName: n.name, cultureId: t.cultureId, people: n.people, hue: 0, rng, difficulty });
    applyHistoricalIdentity(c, n, startEra);
    c.capitalId = capitalId; c.aiArchetype = pickAiArchetype(aiMix, rng, n);
    c.ai.aggression = Math.max(.12, Math.min(.98, c.ai.aggression * (AI_ARCHETYPES[c.aiArchetype]?.warMult ?? 1)));
    // history, not chance, made some nations conquerors; a great power is never timid
    if (CONQUERORS[key]?.has(n.name)) { c.ai.aggression = Math.max(c.ai.aggression, 0.8); if (aiMix === 'Balanced Mix' && !['militaristic', 'religious', 'balanced'].includes(c.aiArchetype)) c.aiArchetype = 'militaristic'; }
    else if (n.power >= 4 && key !== 'modern' && startEra !== 'future') c.ai.aggression = Math.max(c.ai.aggression, 0.5);
    civs[id] = c; realms.set(id, capitalId === n.capitalId ? n : { ...n, capitalName: null });
    for (const tid of land) owners.set(tid, id);
  }
  return { civs, owners, realms, playerTerritories: [...reserved], eligible: [selected.capitalId], generation: { placement: 'Realistic', year: selected.year, actualAiTerritories: owners.size } };
}

// Explicit new-game controls. Legacy callers retain the original generator.
export function generateConfiguredWorld({seed,aiDensity,difficulty,startEra,selectedNationId,aiMix,nationSize,placement,people,homelandId=null,deferHomeland=false}){
  if(!['Single','Multiple','Historical'].includes(nationSize))throw Error('Unknown starting nation size');
  if(!['Random','Historical'].includes(placement))throw Error('Unknown nation placement');
  const selected=selectedNationId?ROSTER.find(n=>n.id===selectedNationId):null;
  if(selectedNationId&&(!selected||selected.era!==startEra))throw Error('Selected nation does not belong to the selected start era');
  const rng=createRng(hashString('configured-world:'+seed));
  const ids=MAP.ids.slice(), owners=new Map(),civs={},reserved=new Set(),usedNames=new Set();
  const full=aiDensity==='Full';
  // Explicit coverage counts all canonical land; Arctic homelands remain selectable at any density.
  const pool=ids.slice();
  const poolSet=new Set(pool);
  const desiredPeople=selected?.people||people||'Plains People';
  const p=PEOPLES[desiredPeople]||PEOPLES['Plains People'];
  const candidates=pool.filter(id=>!p.coastal||terr(id).coastal);
  const terrainFor={'Arctic People':['arctic'],'Desert People':['desert'],'Mountain People':['mountains'],'Woodland People':['woodland','jungle'],'Plains People':['plains']};
  const preferred=candidates.filter(id=>desiredPeople==='Coastal People'?terr(id).coastal:(terrainFor[desiredPeople]||[]).includes(terr(id).terrain));
  const geographic=placement==='Historical'&&selected;
  const point=geographic?historicalNationAnchor(selected):null;
  const distance=(id,pt)=>geoDistanceDegrees(terr(id).lon,terr(id).lat,pt[0],pt[1]);
  const startPool=startEra==='ancient'?preferred:(point?candidates:(preferred.length?preferred:candidates));
  const rankedHome=point?startPool.slice().sort((a,b)=>distance(a,point)-distance(b,point)||a.localeCompare(b)):startPool.slice().sort((a,b)=>a.localeCompare(b));
  const home=homelandId|| (point?rankedHome[0]:rankedHome[rng.int(rankedHome.length)]);
  if (homelandId && startEra==='ancient' && !startPool.includes(homelandId)) throw Error('Choose a homeland matching your founding culture.');
  if(!home)throw Error('No valid starting homeland');
  const profile=selected&&historicalProfileFor(startEra,selected.name);
  const want=nationSize==='Single'?1:nationSize==='Historical'?(profile?.territories||Math.min(8,2+(ERAS.find(e=>e.id===startEra)?.index||0))):4;
  if(startEra==='ancient'&&deferHomeland&&!homelandId) return {civs:{},owners:new Map(),eligible:rankedHome,playerTerritories:[],startingCount:want,deferredStart:true};
  reserved.add(home);
  const homeQueue=[home];
  while(homeQueue.length&&reserved.size<want){
    const id=homeQueue.shift();
    for(const a of terr(id).adj){if(!poolSet.has(a)||reserved.has(a))continue;reserved.add(a);homeQueue.push(a);if(reserved.size>=want)break;}
  }
  const available=pool.filter(id=>!reserved.has(id));
  const limit=Math.min(available.length,full?available.length:Math.round(ids.length*(AI_DENSITY[aiDensity]??.5)));
  const shuffled=available.map(id=>[id,rng()]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
  const roster=startEra==='ancient'?[]:ROSTER.filter(n=>n.era===startEra&&n.id!==selectedNationId);
  // Use each named roster identity at most once. Additional single-province states are
  // explicitly procedural local realms, never counterfeit copies of historical nations.
  for(let i=roster.length-1;i>0;i--){const j=rng.int(i+1);[roster[i],roster[j]]=[roster[j],roster[i]];}
  const count=nationSize==='Single'?limit:Math.min(limit,Math.max(1,Math.ceil(limit/(nationSize==='Historical'?8:4))));
  const used=new Set(reserved);
  const nameFor=(t)=>{
    if(startEra==='ancient')return ancientPeople(t.cultureId,t.id,t.terrain,t.coastal,x=>usedNames.has(x));
    const base=t.name+' Realm';let name=base,n=2;
    while(usedNames.has(name)||roster.some(x=>x.name===name)||name===selected?.name)name=base+' '+n++;
    return name;
  };
  const frontier=new Map(), sizes=new Map(), targets=new Map(), capitalPoints=new Map();
  function addCiv(id,nation){
    const t=terr(id),culture=CULTURE_BY_ID[t.cultureId],key='civ-ai-'+String(Object.keys(civs).length+1).padStart(3,'0');
    const name=nation?.name||nameFor(t);usedNames.add(name);
    const c=makeCiv({id:key,displayName:name,cultureId:culture.id,people:nation?.people||peopleOfLand(t),hue:rng.int(360),isPlayer:false,rng,difficulty});
    c.aiArchetype=pickAiArchetype(aiMix,rng,nation);const wm=AI_ARCHETYPES[c.aiArchetype]?.warMult??1;
    c.ai.aggression=Math.max(.12,Math.min(.98,c.ai.aggression*wm));
    if(nation)applyRosterIdentity(c,nation,startEra);
    else {c.proceduralRealm=true;if(startEra!=='ancient')c.government=nationGovernment({gov:'GOV_CHIEFDOM'},startEra);}
    c.capitalId=id;civs[key]=c;owners.set(id,key);used.add(id);sizes.set(key,1);
    targets.set(key,nationSize==='Historical'?(historicalProfileFor(startEra,name)?.territories||4):4);
    capitalPoints.set(key,[t.lon,t.lat]);
    frontier.set(key,new Set(t.adj.filter(a=>poolSet.has(a)&&!reserved.has(a)&&!owners.has(a))));
  }
  function growOne(key,id){
    frontier.get(key).delete(id);owners.set(id,key);used.add(id);sizes.set(key,sizes.get(key)+1);
    for(const a of terr(id).adj)if(poolSet.has(a)&&!reserved.has(a)&&!owners.has(a))frontier.get(key).add(a);
  }
  for(let i=0;i<count&&owners.size<limit;i++){
    const nation=roster[i]||null;
    const anchor=placement==='Historical'&&nation?historicalNationAnchor(nation):null;
    const open=shuffled.filter(x=>!used.has(x));
    const pairOpen=nationSize!=='Single'&&owners.size+2<=limit?open.filter(x=>terr(x).adj.some(a=>poolSet.has(a)&&!used.has(a))):[];
    const candidates=pairOpen.length?pairOpen:open;
    const id=anchor?candidates.slice().sort((a,b)=>distance(a,anchor)-distance(b,anchor)||a.localeCompare(b))[0]:candidates[0];
    if(!id)continue;
    addCiv(id,nation);
    if(nationSize!=='Single'&&owners.size<limit){
      const key=owners.get(id),pt=capitalPoints.get(key);
      const next=[...frontier.get(key)].sort((a,b)=>distance(a,pt)-distance(b,pt)||a.localeCompare(b))[0];
      if(next)growOne(key,next);
    }
  }
  if(nationSize!=='Single'){
    // Grow connected territories, prioritizing the least-filled realm relative to its size.
    // Isolated islands receive a distinct local polity if no existing frontier can reach them.
    while(owners.size<limit){
      const active=[...frontier.keys()].filter(key=>{const f=frontier.get(key);for(const id of f)if(owners.has(id)||reserved.has(id))f.delete(id);return f.size>0;});
      active.sort((a,b)=>sizes.get(a)/targets.get(a)-sizes.get(b)/targets.get(b)||a.localeCompare(b));
      const key=active[0];
      if(!key){const id=shuffled.find(x=>!used.has(x));if(!id)break;addCiv(id,roster.find(n=>!usedNames.has(n.name))||null);continue;}
      const pt=capitalPoints.get(key),f=frontier.get(key);
      const id=[...f].sort((a,b)=>distance(a,pt)-distance(b,pt)||a.localeCompare(b))[0];
      growOne(key,id);
    }
  }
  // A named/cultural homeland is a geographic approximation, not an exact-date boundary.
  const eligible=[...reserved].filter(id=>!p.coastal||terr(id).coastal);
  return {civs,owners,playerTerritories:[...reserved],eligible:eligible.length?eligible:[home],generation:{nationSize,placement,requestedAiTerritories:limit,actualAiTerritories:owners.size,proceduralRealms:Object.values(civs).filter(c=>c.proceduralRealm).length,singleTerritoryRealms:[...sizes.values()].filter(v=>v===1).length}};
}

export function makeCiv({ id, displayName, cultureId, hue, sat = 50, light = 50, isPlayer = false, isTribe = false, people = null, rng, difficulty = 'Classic' }) {
  const aggression = rng ? rng() : 0.5;
  return {
    id, displayName, cultureId, people, isPlayer, isTribe, alive: true,
    color: { h: hue, s: sat, l: light },
    capitalId: null, government: 'tribal_council', eraId: 'ancient', taxRate: 50,
    stability: 60, foundedTurn: 0, leaderGpId: null, score: 0,
    rosterId: null, nationId: null, flagDescription: '', uniqueUnit: null, // identity fields every save expects (no load-time backfill)
    ai: isPlayer ? null : { aggression: Math.round(aggression * 100) / 100, expansion: Math.round((rng ? rng() : 0.5) * 100) / 100, lastWarTurn: -99 },
    automationDefaults: { growth: 3, construction: 3, food: 3, industry: 3, wealth: 3, military: 2 },
    offers: [],
  };
}

/** Territories eligible for the player's first settlement (charter section 3). */
export function eligibleStarts(owners, peopleName, nationId = null) {
  const p = PEOPLES[peopleName] ?? PEOPLES['Plains People'];
  const ok = (t) => {
    if (owners.has(t.id)) return false;
    if (t.terrain === 'arctic' && p.id !== 'arctic') return false;
    if (t.terrain === 'desert' && p.id !== 'desert' && t.fertility < 0.6) return false;
    if (p.coastal && !t.coastal) return false;
    return true;
  };
  let list = MAP.ids.map(terr).filter(t => ok(t) && !t.adj.some(n => owners.has(n)));
  if (list.length < 12) list = MAP.ids.map(terr).filter(ok);
  // favour the people's home terrain
  const pref = list.filter(t => peopleOfLand(t) === peopleName);   // a people's home land (jungle counts as Woodland)
  if (pref.length >= 8) list = pref;
  const nation = nationId ? ROSTER.find(n => n.id === nationId) : null;
  if (nation) {
    const [lon, lat] = historicalNationAnchor(nation);
    // Keep every displayed start within a defensible geographic range. Expand
    // progressively only when terrain/ownership leaves too few local choices.
    const radii = [12, 18, 25, 35];
    let local = [];
    for (const radius of radii) {
      local = list.filter(t => geoDistanceDegrees(t.lon, t.lat, lon, lat) <= radius);
      if (local.length >= 3) break;
    }
    if (!local.length) {
      local = MAP.ids.map(terr).filter(ok)
        .sort((a, b) => geoDistanceDegrees(a.lon, a.lat, lon, lat) - geoDistanceDegrees(b.lon, b.lat, lon, lat))
        .slice(0, 12);
    }
    list = local.slice().sort((a, b) => geoDistanceDegrees(a.lon, a.lat, lon, lat) - geoDistanceDegrees(b.lon, b.lat, lon, lat)).slice(0, 28);
  }
  return list.map(t => t.id);
}

/** Build the initial CampaignState once the player has chosen a homeland. */
const ERA_START_UNITS = {
  bronze: { composite_archers: 1, hoplites: 1, chariots: 1 },
  iron: { legionaries: 1, horse_archers: 1, catapult: 1 },
  medieval: { men_at_arms: 1, longbowmen: 1, knights: 1, trebuchet: 1 },
  renaissance: { musketeers: 1, cuirassiers: 1, field_artillery: 1 },
  industrial: { rifle_division: 1, cavalry_division: 1, artillery_corps: 1 },
  modern: { motorised_infantry: 1, main_battle_tank: 1, jet_fighter: 1, artillery_corps: 1 },
  future: { powered_armour: 1, hover_tank: 1, assault_walker: 1, starfighter_wing: 1, plasma_artillery: 1 },
};
/** What a start in this era begins with. A historical start also knows what its own year knew (`opening`). */
export function eraStartConfig(startEra, { historical = false, startYear = null } = {}) {
  const era = ERAS.find(e => e.id === startEra) ?? ERAS[0];
  const index = era.index ?? 0;
  const known = new Set(['pottery']), interwar = isInterwar(era.id, startYear); // 1930: the industrial age is behind us, jets and atoms are not here yet
  for (const tech of Object.values(TECH_BY_ID)) {
    const techEra = ERAS.find(e => e.id === tech.era);
    if (techEra && techEra.index < index && !tech.locked && !tech.repeatable && !tech.doctrine) known.add(tech.id);
  }
  // Historical starts inherit one representative doctrine per completed age, never rival doctrines wholesale.
  const inherited = { bronze_warfare: 'doctrine_phalanx', iron_warfare: 'doctrine_legions', revolutionary_warfare: 'doctrine_professional_army', great_war: 'doctrine_defence_in_depth', second_world_war: 'doctrine_deep_battle' };
  for (const group of DOCTRINE_GROUPS) if ((ERAS.find(e => e.id === group.era)?.index ?? Infinity) < index) {
    const id = inherited[group.id] || group.options[0].id;
    if (group.requires.every(req => known.has(req))) known.add(id);
  }
  // Starting-era systems are assumed established, except those the age itself brings (trenches, fronts, total war):
  // they open only when researched. The era's breakthrough and repeatable research remain researchable too.
  if (interwar) for (const id of INTERWAR_START.techs) known.add(id); else for (const system of era.systems ?? []) if (system.tech && !system.arrives && TECH_BY_ID[system.tech] && !TECH_BY_ID[system.tech].repeatable && !TECH_BY_ID[system.tech].locked) known.add(system.tech);
  const units = interwar ? INTERWAR_START.units : ERA_START_UNITS[era.id] ?? {};
  for (const id of Object.keys(units)) {
    const unit = UNIT_BY_ID[id];
    if (unit?.requires && TECH_BY_ID[unit.requires]) known.add(unit.requires);
  }
  const profile = interwar ? INTERWAR_START.profile : ERA_START_PROFILES[era.id] ?? null;
  // Established infrastructure is backed by real technology prerequisites, never a later era.
  if (profile) {
    const add = (id, visiting = new Set()) => {
      const tech = TECH_BY_ID[id];
      if (!tech || tech.locked || visiting.has(id)) return;
      const techEra = ERAS.find(e => e.id === tech.era);
      if (!techEra || techEra.index > index || (tech.breakthrough && ERAS.find(e=>e.id===tech.advancesTo)?.index > index) || tech.repeatable) return;
      visiting.add(id);
      for (const req of tech.requires ?? []) add(req, visiting);
      known.add(id);
      visiting.delete(id);
    };
    for (const id of profile.techs ?? []) add(id);
    for (const id of [...profile.capital,...profile.regional]) add(BUILDING_BY_ID[id]?.requires);
    add(UNIT_BY_ID[profile.garrison]?.requires);
    for (const id of [...known]) add(id);
  }
  if (interwar) { // backward nations of 1930 still lack part of what the industrial age had brought
    const late = Object.values(TECH_BY_ID).filter(t => t.era === 'industrial' && known.has(t.id) && !t.breakthrough && !t.doctrine), kept = new Set([...known].filter(id => !late.some(t => t.id === id))), out = [];
    const need = id => { const t = TECH_BY_ID[id]; if (!t || kept.has(id)) return; kept.add(id); for (const r of t.requires ?? []) need(r); };
    for (const id of [...INTERWAR_START.techs, UNIT_BY_ID[profile.garrison].requires, ...[...profile.capital, ...profile.regional].map(b => BUILDING_BY_ID[b]?.requires), 'conscription', 'electronics']) { kept.delete(id); need(id); }
    const have = new Set(kept), list = late.filter(t => !kept.has(t.id)).sort((a, b) => techYear(a) - techYear(b) || a.id.localeCompare(b.id));
    for (let grew = true; grew;) { grew = false; for (const t of list) if (!have.has(t.id) && (t.requires ?? []).every(r => have.has(r))) { have.add(t.id); out.push(t.id); grew = true; break; } }
    return { era, index, known: [...known], base: [...kept], opening: out, units, profile };
  }
  const base = [...known], year = historical ? historicalStartYear(era.id, startYear) : null;
  const opening = year != null && !interwar ? openingTechs(era.id, year, base) : [];
  return { era, index, known: [...base, ...opening.filter(id => !known.has(id))], base, opening, units, profile };
}

export function createInitialState({ seed, settings, playerName, people, homelandId, world }) {
  const state = createCampaignState({ campaignId: `campaign-${seed}`, rngState: String(hashString(`turns:${seed}`)), playerCivilizationId: 'civ-player' });
  const start = eraStartConfig(settings.startEra ?? 'ancient', { historical: settings.placement === 'Realistic', startYear: settings.startYear });
  const custom = settings.customStartingTechs == null ? null : validateStartingTechs(start.era.id,start.known,TECH_BY_ID,settings.customStartingTechs);
  if(custom && !custom.ok) throw Error(custom.reason);
  const learned = new Map();
  const startingKnown = civ => {
    if (custom && civ.isPlayer) return custom.known;
    if (!start.opening.length) return start.known;
    const share = learningShare(civ, openingKey(start.era.id, settings.startYear));
    if (!learned.has(share)) learned.set(share, [...new Set([...start.base, ...start.opening.slice(0, Math.round(start.opening.length * share))])]);
    return learned.get(share);
  };
  const unitUnlocked = (civ,id) => !!UNIT_BY_ID[id] && (!UNIT_BY_ID[id].requires || startingKnown(civ).includes(UNIT_BY_ID[id].requires));
  const startingGarrison = civ => !custom || !civ.isPlayer || unitUnlocked(civ,start.profile?.garrison) ? start.profile?.garrison : Object.entries(UNIT_BY_ID).filter(([id,u])=>!u.naval&&!u.air&&!u.levy&&u.role==='inf'&&unitUnlocked(civ,id)).sort((a,b)=>(b[1].defense||0)-(a[1].defense||0)||a[0].localeCompare(b[0]))[0]?.[0] || 'warriors';
  const historical = settings.placement === 'Realistic' ? historicalRealms(start.era.id, settings.startYear) : [], opening = openingKey(start.era.id, settings.startYear);
  const startYear = (historical.length ? historicalStartYear(start.era.id, settings.startYear) : start.era.id === 'modern' ? settings.startYear ?? 2026 : null) ?? start.era.startYear ?? START_YEAR;
  const cal = fromSigned(startYear);
  state.calendar = { ...cal, eraId: start.era.id };
  // A later start already knows part of its era; the calendar counts from here instead of leaping ahead on turn one.
  if (start.index > 0) state.calendarOrigin = { eraId: start.era.id, year: startYear, progress: null };
  state.meta.createdAt = new Date().toISOString();
  state.meta.settings = { ...settings, startEra: start.era.id };
  state.settings = { ...settings, startEra: start.era.id };
  state.meta.seed = seed;
  state.newsLog = [];
  const rng = createRng(hashString(`init:${seed}`));
  const generated = world && !world.deferredStart ? world : generateWorld({ ...settings, seed, people, homelandId });
  const { civs } = generated; const owners = new Map(generated.owners);
  const pTerr = terr(homelandId);
  if (!pTerr) throw new Error(`Unknown homeland ${homelandId}`);
  if (owners.has(homelandId)) throw new Error('That territory is already settled.');
  const selectedRosterNation = settings.selectedNationId ? (historical.length?historical:settings.placement==='Dated'?datedScenarioNations(start.era.id):ROSTER).find(n => n.id === settings.selectedNationId) : null;
  if (settings.selectedNationId && !selectedRosterNation) throw new Error(`Unknown selected nation: ${settings.selectedNationId}`);
  if (selectedRosterNation && selectedRosterNation.era !== start.era.id) {
    throw new Error(`Selected nation ${selectedRosterNation.name} does not belong to the selected start era (${start.era.id}).`);
  }
  const playerColor = selectedRosterNation ? rgbHexToHsl(selectedRosterNation.color) : null;
  const player = makeCiv({ id: 'civ-player', displayName: (playerName || 'Your Nation').slice(0, 48), cultureId: `player`, hue: playerColor?.h ?? 214, sat: playerColor?.s ?? 70, light: playerColor?.l ?? 48, isPlayer: true, people, rng });
  if (selectedRosterNation?.historical) { applyHistoricalIdentity(player,selectedRosterNation,start.era.id); player.displayName=(playerName||selectedRosterNation.name).slice(0,48); }
  else if (selectedRosterNation?.dated) { applyDatedIdentity(player,selectedRosterNation,start.era.id); player.displayName=(playerName||selectedRosterNation.name).slice(0,48); }
  else if (selectedRosterNation) applyRosterIdentity(player, selectedRosterNation, start.era.id);
  if (settings.customColorHex && /^#[0-9a-fA-F]{6}$/.test(settings.customColorHex)) {
    const cc = rgbHexToHsl(settings.customColorHex);
    if (cc) { player.color = cc; player.customBanner = true; }
  }
  if (settings.customFlagMotif && typeof settings.customFlagMotif === 'string' && settings.customFlagMotif.trim()) {
    player.flagDescription = settings.customFlagMotif.trim().slice(0, 64);
    player.customBanner = true;
  }
  if (Array.isArray(settings.customTraits) && settings.customTraits.length) player.customTraits = settings.customTraits.slice(0, 2);
  player.capitalId = homelandId;
  player.eraId = start.era.id;
  state.civilizations[player.id] = player;
  for (const c of [player, ...Object.values(civs)]) if (c.historicalRealmId) c.homeEra = start.era.id;
  for (const c of Object.values(civs)) { const copy = structuredClone(c); copy.eraId = start.era.id; const rosterNation = copy.nationId ? ROSTER.find(n => n.id === copy.nationId) : ROSTER.find(n => n.era === start.era.id && n.name === copy.displayName); if (rosterNation && !copy.proceduralRealm) { const shown = copy.displayName; applyRosterIdentity(copy, rosterNation, start.era.id); copy.displayName = shown; const own = generated.realms?.get(c.id); if (own?.government) copy.government = nationGovernment(own, start.era.id); } state.civilizations[c.id] = copy; }
  owners.set(homelandId, player.id);
  // Build 2.4 (Bug #2): Grant later-era players up to 8 adjacent starting provinces so they begin as a peer state
  // Full density: AI nations begin with several provinces each, so the player begins as a small peer state too
  // (otherwise you start with one province and no free land at all).
  if (generated.playerTerritories) {
    if(!generated.playerTerritories.includes(homelandId))throw Error('Homeland is outside the reserved starting region');
    for(const id of generated.playerTerritories)if(!owners.has(id))owners.set(id,player.id);
    if(start.index>0)player.foundingLands=generated.playerTerritories.length;
  } else if (start.index > 0) {
    const targetPlayerProvinces = start.index > 0 ? Math.min(8, 2 + start.index) : 4;
    const playerOwned = [homelandId];
    const capitals = new Set(Object.values(state.civilizations).map(c => c.capitalId).filter(Boolean));
    const countByOwner = new Map();
    for (const o of owners.values()) countByOwner.set(o, (countByOwner.get(o) || 0) + 1);
    const expandPass = (allowCarve) => {
      const queue = [];
      const seen = new Set(playerOwned);
      for (const pidTerr of playerOwned) for (const adj of terr(pidTerr)?.adj || []) if (!seen.has(adj)) queue.push(adj);
      while (playerOwned.length < targetPlayerProvinces && queue.length) {
        const nid = queue.shift();
        if (seen.has(nid)) continue;
        seen.add(nid);
        const curOwner = owners.get(nid);
        const canTake = !curOwner || (allowCarve && curOwner !== player.id && !capitals.has(nid) && (countByOwner.get(curOwner) || 0) > 3);
        if (canTake) {
          if (curOwner) countByOwner.set(curOwner, countByOwner.get(curOwner) - 1);
          owners.set(nid, player.id);
          playerOwned.push(nid);
          for (const adj of terr(nid)?.adj || []) if (!seen.has(adj)) queue.push(adj);
        }
      }
    };
    expandPass(false);
    if (playerOwned.length < targetPlayerProvinces) expandPass(true);
  }

  const diff = DIFFICULTY[settings.difficulty] ?? DIFFICULTY.Classic;
  // historical starts: each nation's weight at this date (population, treasury, cities, armies, fleets)
  const realmOf = (civ) => civ.isPlayer ? (selectedRosterNation?.historical ? selectedRosterNation : null) : generated.realms?.get(civ.id) ?? null;
  const landCount = {}; for (const id of owners.values()) landCount[id] = (landCount[id] || 0) + 1;
  const storesFor = civ => Math.min(3, Math.max(.2, ((landCount[civ.id] || 1) / 10) ** .65)); // yards and depots: ten provinces are the measure
  const wealth = (civ) => { const r = realmOf(civ); return r ? 0.55 + 0.35 * (r.power - 1) : 1; };
  for (const civ of Object.values(state.civilizations)) {
    const bonus = 1 + (civ.isPlayer ? diff.playerBonusPct : diff.aiBonusPct) / 100;
    const resMult = settings.startingResources === 'Sandbox' ? 3.5 : settings.startingResources === 'Abundant' ? 1.5 : settings.startingResources === 'Modest' ? 0.75 : 1;
    const eraStockMultiplier = (1 + start.index * 0.55) * (civ.isPlayer ? resMult : 1);
    const hProf = realmOf(civ) ? null : historicalProfileFor(start.era.id, civ.displayName);
    const hGold = hProf?.goldMult || 1;
    const eraGoldBuffer = start.index > 0 ? start.index * 350 : 0;
    const eraStoneBuffer = start.index > 0 ? start.index * 180 : 0;
    state.resources[civ.id] = {
      ...Object.fromEntries(Object.entries(STARTING_STOCKS).map(([k, v]) => [
        k,
        Math.round(v * bonus * eraStockMultiplier * (k === 'gold' ? hGold : 1)) + (k === 'gold' ? eraGoldBuffer : k === 'stone' ? eraStoneBuffer : 0),
      ])),
      manpower: 2.5 * (1 + start.index * 0.35) * (hProf?.popMult || 1),
    };
    if (realmOf(civ)) for (const k of Object.keys(state.resources[civ.id])) state.resources[civ.id][k] = k === 'manpower' ? round1(state.resources[civ.id][k] * wealth(civ)) : Math.round(state.resources[civ.id][k] * wealth(civ));
    // Initial reserves support established industry and equipment, without creating deposits
    // or removing the ongoing need for trade and resource extraction.
    if (start.profile) for (const [id,amount] of Object.entries(start.profile.stocks)) {
      const resource = STRATEGIC.find(r=>r.id===id);
      if (resource && startingKnown(civ).includes(resource.reveal)) state.resources[civ.id][id]=realmOf(civ)?Math.max(1,Math.round(amount*storesFor(civ))):amount; // a great power's yards hold more than a small state's
    }
    state.research[civ.id] = { known: [...new Set(startingKnown(civ))], current: null, progress: 0 };
    state.lawsAndDecisions[civ.id] = { laws: [] };
  }
  if (PEOPLES[people]?.effects?.seafaring && !state.research[player.id].known.includes('sailing_coastal')) state.research[player.id].known.push('sailing_coastal');
  state.techTiers = TECH_TIERS_VERSION; // tech tiers are native to this game: no save migration

  // a leading power has several great cities, not one: its most populous territories open a step further developed
  const greatCities = new Set();
  for (const civ of Object.values(state.civilizations)) {
    const n = [0, 0, 1, 3, 7][(realmOf(civ)?.power ?? 1) - 1]; if (!n) continue;
    MAP.ids.filter(id => owners.get(id) === civ.id && id !== civ.capitalId).sort((a, b) => terr(b).pop * terr(b).fertility - terr(a).pop * terr(a).fertility || a.localeCompare(b)).slice(0, n).forEach(id => greatCities.add(id));
  }
  let armySeq = 1;
  for (const id of MAP.ids) {
    const t = terr(id);
    const owner = owners.get(id) ?? null;
    state.territories[id] = {
      id, owner, pop: owner ? Math.round(t.pop * (realmOf(state.civilizations[owner])?.popMult ?? historicalProfileFor(start.era.id, state.civilizations[owner]?.displayName)?.popMult ?? 1) * 10) / 10 : t.pop, cultureId: owner ? cultureOfCiv(state.civilizations[owner], t) : t.cultureId,
      faith: REGION_FOLK[t.cultureId] ?? 'REL_ANIMISM', // the old ways (Core Build 0.10)
      integration: 100, unsettledYears: owner ? 0 : 0, governorId: null, automation: owner ? !state.civilizations[owner].isPlayer : false,
      priorities: null, devastation: 0, roads: 0,
    };
    if (owner) {
      const isCapital = state.civilizations[owner].capitalId === id;
      const profile = start.profile, ownerCiv=state.civilizations[owner], known=state.research[owner].known;
      let level = t.pop >= 8 && !state.civilizations[owner].isPlayer ? 2 : 1;
      if (profile) {
        if (isCapital) {
          level = custom&&ownerCiv.isPlayer ? (CITY_LEVELS.filter(l=>l.level<=profile.capitalLevel&&(!l.requires||known.includes(l.requires))).at(-1)?.level??1) : profile.capitalLevel;
          const minPop = CITY_LEVELS.find(l=>l.level===level)?.minPop ?? 0;
          state.territories[id].pop = Math.max(state.territories[id].pop,minPop);
        } else {
          if (greatCities.has(id)) state.territories[id].pop = Math.max(state.territories[id].pop, CITY_LEVELS.find(l=>l.level===Math.min(profile.capitalLevel,profile.regionalLevel+1))?.minPop ?? 0);
          level = CITY_LEVELS.filter(l=>l.level<=Math.min(profile.capitalLevel,profile.regionalLevel+(greatCities.has(id)?1:0)) && l.minPop<=state.territories[id].pop && (!l.requires||known.includes(l.requires))).at(-1)?.level ?? 1;
        }
      }
      const cObj = createCity(state, id, level);
      if (profile) {
        const slots = CITY_LEVELS.find(l=>l.level===level)?.slots ?? 2;
        const candidates = isCapital || greatCities.has(id) ? profile.capital : profile.regional;
        // Ports are waterfront infrastructure; build only where the map is coastal.
        for (const buildingId of [...new Set([...candidates,...(t.coastal?['harbor']:[])])]) {
          const building = BUILDING_BY_ID[buildingId];
          if (!building || (building.requires&&!known.includes(building.requires)) || (building.coastal&&!t.coastal)) continue;
          const evolved=completedBuildingList(cObj.buildings,buildingId);
          if(buildingSlotCount(evolved)>slots)continue;
          cObj.buildings=evolved;
          cObj.walls=Math.max(0,...evolved.map(id=>BUILDING_BY_ID[id]?.effects?.walls||0));
        }
        cObj.foodStore = 40 + 10*(level-1);
        state.territories[id].roads = (isCapital || level>=2) ? (custom&&ownerCiv.isPlayer ? Math.min(profile.roads,known.includes('railways')?2:known.includes('the_wheel')?1:0) : profile.roads) : 0;
      }
      if (isCapital && realmOf(ownerCiv)?.capitalName) cObj.name = realmOf(ownerCiv).capitalName;
      if (openingOf(state) === INTERWAR && INTERWAR_CITIES[cObj.name]) cObj.name = INTERWAR_CITIES[cObj.name]; // Königsberg, Danzig, Leningrad
      if (isCapital && start.index === 0 && ownerCiv.proceduralRealm !== false && !realmOf(ownerCiv)) cObj.name = ancientPlace(t.cultureId, id);
      if (id === homelandId && settings.customCapitalName && settings.customCapitalName.trim()) {
        cObj.name = settings.customCapitalName.trim().slice(0, 40);
      }
    }
  }
  // satellite towns: a later start opens with the towns that already stood along the roads (5 Dec 2026)
  state.towns = {};
  if (start.index >= 1) for (const id of MAP.ids) {
    const owner = state.territories[id].owner; if (!owner) continue;
    const n = Math.min(townSlots(state, id), Math.ceil(start.index / 2));
    for (let site = 0; site < n; site++) {
      const focus = aiTownFocus(state, state.civilizations[owner], id, site);
      (state.towns[id] ??= []).push({ site, level: Math.min(townLevelCap(state, id), 1 + Math.floor(start.index / 3)), focus, founded: 0, focusTurn: -99 });
    }
  }
  // no land of a later start opens with more people than it can hold (small, crowded states)
  if (start.index >= 1) for (const id of MAP.ids) { const t = state.territories[id]; if (t.owner) t.pop = Math.round(Math.min(t.pop, capacity(state, id)) * 10) / 10; }
  // the map counts people by the size of a land: in the first age the frozen north opens nearly empty instead
  if (start.index === 0) for (const id of MAP.ids) { const t = state.territories[id]; if (terr(id).terrain === 'arctic' && t.pop > 8) t.pop = Math.round(Math.max(8, t.pop * 0.25) * 10) / 10; }
  // starting forces
  for (const civ of Object.values(state.civilizations)) {
    const mine = MAP.ids.filter(id => state.territories[id].owner === civ.id);
    for (const tid of mine) state.cities[tid].garrison = start.profile
      ? { [startingGarrison(civ)]: 1 }
      : { militia: civ.isPlayer ? 2 : 1, ...(civ.isPlayer ? {} : { warriors: 1 }) };
    const cap = civ.capitalId ?? mine[0];
    if (cap) {
      const armyId = `army-${String(armySeq++).padStart(4, '0')}`;
      const units = start.profile ? {} : { warriors: civ.isPlayer ? 3 : 2 + Math.floor(mine.length / 3) };
      for (const [unitId, count] of Object.entries(start.units)) {
        if (UNIT_BY_ID[unitId] && (!custom || !civ.isPlayer || unitUnlocked(civ,unitId))) units[unitId] = (units[unitId] ?? 0) + count;
      }
      if (start.profile && UNIT_BY_ID[startingGarrison(civ)]) { const g=startingGarrison(civ); units[g]=(units[g]??0)+1; }
      state.armies[armyId] = { id: armyId, owner: civ.id, territoryId: cap, units, generalId: null, order: null, name: `${ordinal(1)} Army` };
      const realm = realmOf(civ);
      if (realm) {
        // historical starts field forces in proportion to the nation's weight, stationed where its borders and people are
        const more = realm.power - 1 + (realm.power >= 3 && mine.length >= 30 ? 1 : 0);
        const exposed = (id) => terr(id).adj.some(n => state.territories[n].owner && state.territories[n].owner !== civ.id) ? 2 : 1;
        const posts = mine.filter(id => id !== cap).sort((a, b) => exposed(b) * state.territories[b].pop - exposed(a) * state.territories[a].pop || a.localeCompare(b));
        for (let k = 0; k < more; k++) { const id = `army-${String(armySeq++).padStart(4, '0')}`; state.armies[id] = { id, owner: civ.id, territoryId: posts[k % Math.max(1, posts.length)] ?? cap, units: { ...units }, generalId: null, order: null, name: `${ordinal(k + 2)} Army` }; }
        const ports = mine.filter(id => state.cities[id].buildings.includes('harbor')).sort((a, b) => (b === cap) - (a === cap) || state.territories[b].pop - state.territories[a].pop || a.localeCompare(b));
        const ship = (LINE_SHIPS[start.era.id] || []).find(id => unitUnlocked(civ, id)) || Object.entries(UNIT_BY_ID).filter(([id, u]) => u.naval && !u.dedicatedTransport && !u.elite && !u.uniqueTo && unitUnlocked(civ, id)).sort((a, b) => b[1].attack + b[1].defense - a[1].attack - a[1].defense || a[0].localeCompare(b[0]))[0]?.[0];
        const fleets = ship && ports.length ? Math.max(0, realm.power - 2) + (realm.people === 'Coastal People' && realm.power >= 2 ? 1 : 0) : 0;
        for (let k = 0; k < fleets; k++) { const id = `army-${String(armySeq++).padStart(4, '0')}`; state.armies[id] = { id, owner: civ.id, territoryId: ports[k % ports.length], units: { [ship]: Math.max(1, realm.power - 1) }, generalId: null, order: null, name: `${ordinal(k + 1)} Fleet` }; }
      }
    }
  }
  // dominions, client states and tributaries begin bound to the power they answered to
  for (const civ of Object.values(state.civilizations)) {
    const master = realmOf(civ)?.overlordId && Object.values(state.civilizations).find(c => realmOf(c)?.id === realmOf(civ).overlordId);
    if (master) state.diplomacy[pairKey(civ.id, master.id)] = { status: 'alliance', opinion: 40, trade: true, since: 0, overlord: master.id };
    const foe = realmOf(civ)?.warWith && Object.values(state.civilizations).find(c => realmOf(c)?.id === realmOf(civ).warWith);
    if (foe) state.diplomacy[pairKey(civ.id, foe.id)] = { status: 'war', opinion: -60, since: 0, warScore: {} }; // a civil war already under way
  }
  for (const c of CANALS) if (startYear >= c.opened) ((state.canals ??= {}).open ??= {})[c.id] = { builderId: null, partnerId: null, turn: 0, year: c.opened, policy: 'open' };
  if (historical.length) applyHistoricalOpening(state, opening, startYear); else if (start.index > 0) fillManpower(state);
  if (historical.length) armySeq = openRealPowers(state, startYear, { names: civ => realmOf(civ)?.name ?? civ.displayName, seq: armySeq, keepTech: custom ? player.id : null, realPopulation: (era, name) => realPopulation(era, name) });
  if (start.index === 0) floorFoundingIncome(state);
  state.meta.nextIds = { army: armySeq, gp: 1, civ: Object.keys(state.civilizations).length + 1, news: 1 };
  if (historical.length) openTies(state, opening, civ => realmOf(civ)?.name ?? civ.displayName);
  state.meta.lastCommittedTurn = 0;
  // R02: every playable nation begins with a useful handful of basic people and a pool of candidates to choose from
  withGreatPeopleIndex(state, () => { for (const id of Object.keys(state.civilizations)) seedStartingPeople(state, id, { assign: !state.civilizations[id].isPlayer }); });
  if (start.index > 0 && historical.length) seatFirst(state, player.id); // an old nation has a head of state on its first day
  pushNews(state, { kind: 'founding', text: start.era.id === 'ancient' ? `${player.displayName} is founded in ${pTerr.name}.` : `${player.displayName} stands among the nations of the world, governed from ${(state.cities[homelandId]?.name || pTerr.name).replace(/\.$/, '')}.`, civIds: [player.id], territoryId: homelandId, importance: 3 });
  // Legacy is shown from the first turn, and victory in a later-era start is measured from where each nation begins.
  const held = {}; let inhabited = 0; for (const t of Object.values(state.territories)) if (t.owner) { inhabited++; held[t.owner] = (held[t.owner] || 0) + 1; }
  for (const [id, r] of legacyScores(state)) {
    const c = state.civilizations[id]; c.score = r.score;
    c.victoryStart = { land: start.index===0?0:Math.round((held[id] || 0) / Math.max(1, inhabited) * 1000) / 10, legacy: start.index===0?0:r.score, influence:state.resources[id]?.influence||0, scale: 2 };
  }
  nameForces(state);
  return state;
}

export function cultureOfCiv(civ, t) { return civ.isPlayer ? 'player' : civ.cultureId ?? t.cultureId; }

export function createCity(state, territoryId, level = 1) {
  const t = terr(territoryId);
  state.cities[territoryId] = {
    id: territoryId, territoryId, name: t.seat ?? t.name, level, buildings: [], walls: 0, damage: 0, ruins: false,
    garrison: {}, foodStore: 40, siege: null,
  };
  state.production[territoryId] = { queue: [] };
  return state.cities[territoryId];
}

export function pushNews(state, item) {
  const id = state.meta.nextIds ? state.meta.nextIds.news++ : (state.newsLog?.length ?? 0) + 1;
  state.newsLog = state.newsLog || [];
  const newsItem = { id, turn: state.turn + (item.nextTurn ? 1 : 0), ...item };
  // Location-free peace and ordinary diplomatic announcements are public by default.
  // Producers can explicitly mark covert/secret operations private, and an explicit
  // public:false is never overridden by this default.
  if (newsItem.public == null && (newsItem.kind === 'peace' || newsItem.kind === 'diplomacy')) {
    newsItem.public = !/(covert|proxy arms|secret|cyber|espionage)/i.test(newsItem.text || '');
  }
  state.newsLog.push(newsItem);
  if (state.newsLog.length > 400) {
    // keep the player's own story (up to 300 items) and only the most recent world news, so the chronicle and the
    // newspaper archive reach back far further than ten turns
    const pid = state.playerCivilizationId; const mine = [], world = [];
    for (const n of state.newsLog) ((n.civIds || []).includes(pid) ? mine : world).push(n);
    const keepMine = new Set(mine.slice(-300)), keepWorld = new Set(world.slice(-100));
    state.newsLog = state.newsLog.filter(n => keepMine.has(n) || keepWorld.has(n));
  }
}

export const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
export { CITY_LEVELS };
