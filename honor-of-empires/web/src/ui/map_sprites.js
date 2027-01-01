/* Core Build 0.32: Map Asset Package — era × culture sprites for cities, armies, fleets and improvements,
 * zoom LOD (emblems far out, sprites close in) and tiered roads.
 * Sprites (17 sheets × 6 cultures × 4 types, re-sliced from the package's raw sheets) are packed one atlas per sheet
 * in src/assets/map_sprites/<sheet>.webp; map_atlas.js holds where each sits. */
import { onEraLook, lookOf } from './era_look.js';
import { getMapEmblemImage } from './map_emblems.js';
import { MAP } from '../sim/world.js';
import { peopleOfLand } from '../sim/transform.js';
import { TECH_BY_ID } from '../data/rules.js';
import { ATLAS } from './map_atlas.js';
import { ARMY_ATLAS_PATH, composeArmyFormation } from './army_formations.js';
import { clearPaper } from './sprite_ground.js';
import { phase8SpritePath } from './phase8_sprite_manifest.js';
import { isPhase8PackPath, phase8SpriteURL } from './phase8_sprite_pack.js';
import { townCulture, townEra, townTier, townBadgePath, townOverlayPath } from './town_art.js';

const DIR = './src/assets/map_sprites/';
const FOUNDATIONAL_PEOPLE = {
  'Woodland People': 'woodland', 'Mountain People': 'mountain', 'Plains People': 'plains',
  'Coastal People': 'coastal', 'Desert People': 'desert', 'Arctic People': 'arctic',
};
const FOUNDATION_OLD_LOOK = {
  woodland: 'european', mountain: 'greco_roman', plains: 'european',
  coastal: 'east_asian', desert: 'middle_eastern', arctic: 'nordic',
};
const FOUNDATION_WONDERS = {
  great_pyramid: 'wonder_1_great_pyramid', stonehenge: 'wonder_2_stonehenge',
  labyrinth_hawara: 'wonder_3_labyrinth_hawara', hanging_gardens: 'wonder_4_hanging_gardens',
};

/** Game era → era sheet. */
export const ERA_SHEET = {
  ancient: 'era_01_ancient', bronze: 'era_02_bronze', iron: 'era_03_iron', medieval: 'era_04_medieval',
  renaissance: 'era_05_renaissance', industrial: 'era_06_industrial_ww2', world_wars: 'era_06_industrial_ww2',
  modern: 'era_07_modern', future: 'era_08_future',
};
export const ERA_INDEX = { ancient: 0, bronze: 1, iron: 2, medieval: 3, renaissance: 4, industrial: 5, world_wars: 5, modern: 6, future: 7 };
onEraLook(on => { ERA_INDEX.modern = on ? 5 : 6; ERA_SHEET.modern = on ? 'era_06_industrial_ww2' : 'era_07_modern'; });

/** Game culture → one of the six art cultures. */
const ART_CULTURE = {
  celtic: 'european', iberian: 'european', germanic: 'nordic',
  italic: 'greco_roman', aegean: 'greco_roman', anatolian: 'greco_roman', balkan: 'greco_roman',
  nile: 'middle_eastern', mesopotamian: 'middle_eastern', levantine: 'middle_eastern', iranian: 'middle_eastern',
  berber: 'middle_eastern', sinitic: 'east_asian', east_asian: 'east_asian', mesoamerican: 'mesoamerican',
  // Core Build 0.36 (merge): eight cultures with their own map art (Gemini round 3, batches A and B)
  bantu: 'sub_saharan', indic: 'south_asian', steppe: 'steppe', arctic: 'circumpolar',
  austronesian: 'austronesian_pacific', oceanian: 'austronesian_pacific', american: 'first_nations', andean: 'andean',
};
/** Slavic lands sit inside the steppe, germanic and balkan culture boxes: their own art by country (arctic land stays circumpolar). */
const SLAVIC = new Set(['Russia', 'Ukraine', 'Belarus', 'Poland', 'Czech Republic', 'Czechia', 'Slovakia', 'Serbia', 'Croatia', 'Bosnia and Herzegovina',
  'Slovenia', 'Montenegro', 'North Macedonia', 'Macedonia', 'Bulgaria', 'Kosovo']);
const OCEANIAN_BY_COUNTRY = { Brazil: 'first_nations', Mongolia: 'steppe', China: 'east_asian', France: 'european', Portugal: 'european',
  Turkey: 'greco_roman', Yemen: 'middle_eastern', 'Saudi Arabia': 'middle_eastern', Oman: 'middle_eastern', Tajikistan: 'steppe', Pakistan: 'south_asian' };
/** The eight new cultures' sprites are single files (src/assets/map_sprites/cultures/<culture>/<sheet>_<subject>.webp). */
const NEW_CULTURES = new Set(['sub_saharan', 'south_asian', 'slavic', 'steppe', 'austronesian_pacific', 'first_nations', 'circumpolar', 'andean']);
/** Renderer sprite type → [batch sheet, subject] (null sheet = the era sheet). Types with no new equivalent fall back to OLD_LOOK. */
const NEW_TYPE = {
  city: [null, 'city'], army_small: [null, 'army_stack'], army_large: [null, 'army_stack'], mine: ['mine', null],
  farm_early: ['exp_01_improvements_early', 'farm_pasture'], lumber_early: ['exp_01_improvements_early', 'lumber_camp'],
  port_early: ['exp_01_improvements_early', 'fishing_wharf'], quarry_early: ['exp_01_improvements_early', 'quarry'], quarry_late: ['exp_02_improvements_late', 'quarry'],
  farm_late: ['exp_02_improvements_late', 'mechanised_farm'], lumber_late: ['exp_01_improvements_early', 'lumber_camp'],
  port_late: ['exp_04_naval_units', 'port_dock'], power_refinery: ['exp_02_improvements_late', 'power_plant'],
  border_fort: ['exp_03_forts_bridges_trade', 'fortification'], bridge: ['exp_03_forts_bridges_trade', 'bridge'],
  trade_post: ['exp_03_forts_bridges_trade', 'trade_post'], watchtower: ['exp_09_nodes_support', 'outpost'],
  naval_early: ['exp_04_naval_units', 'ship_early'], naval_sail: ['exp_04_naval_units', 'ship_mid'],
  naval_ww2: ['exp_04_naval_units', 'ship_late'], naval_modern_future: ['exp_04_naval_units', 'ship_late'],
  air_ww2_fighter: ['exp_05_air_orbital_units', 'aircraft_early'], air_ww2_bomber: ['exp_05_air_orbital_units', 'aircraft_early'],
  air_modern_jet: ['exp_05_air_orbital_units', 'aircraft_jet'], air_future_orbital: ['exp_05_air_orbital_units', 'orbital_craft'],
  city_damaged: ['exp_06_siege_damage', 'city_damaged_heavy'], city_ruins: ['exp_06_siege_damage', 'city_ruins'],
  siege_camp: ['exp_06_siege_damage', 'siege_camp'], great_wonder: ['exp_07_strategic_wonders', 'wonder_1'],
  heavy_defense: ['exp_03_forts_bridges_trade', 'fortification'], rail_logistics: ['exp_03_forts_bridges_trade', 'road_hub'],
  civic_ancient: ['exp_08_civic_research', 'temple_monument'], civic_medieval: ['exp_08_civic_research', 'library_archive'],
  factory_industrial: ['exp_02_improvements_late', 'factory'], research_future: ['exp_08_civic_research', 'research_hub'],
  army_medium: [null, 'army_stack'], raw_resource_node: ['exp_09_nodes_support', 'resource_node'],
  supply_engineers: ['exp_09_nodes_support', 'supply_depot'], transport_hub: ['exp_03_forts_bridges_trade', 'road_hub'],
  battle_clash: ['improvement', 'battle_clash'], airfield_starport: ['improvement', 'airfield_starport'],
};
/** For the few types the new art lacks (battle clash, airfield): the look these cultures used before. */
const OLD_LOOK = { sub_saharan: 'middle_eastern', south_asian: 'middle_eastern', slavic: 'east_asian', steppe: 'east_asian',
  austronesian_pacific: 'east_asian', first_nations: 'mesoamerican', circumpolar: 'nordic', andean: 'mesoamerican' };
/** Art culture of a nation: its own culture, or (the player, tribes) the land of its capital. */
export function artCulture(civ, territoryId) {
  const peopleName = typeof civ?.people === 'string' ? civ.people : civ?.people?.name;
  if (FOUNDATIONAL_PEOPLE[peopleName]) return FOUNDATIONAL_PEOPLE[peopleName];
  // Explicit canonical expansion art identities must not be swallowed by terrain inference.
  if (NEW_CULTURES.has(civ?.cultureId)) return civ.cultureId;
  // Unowned resource nodes retain the map's coastal-first art treatment.
  if (!civ && territoryId) {
    const nodeLand = MAP.byId.get(territoryId);
    if (nodeLand?.coastal) return 'coastal';
  }
  // Older saves and Ancient AI may have no stored people value. Infer from the capital's
  // land so their map art still uses one of the six foundational identities.
  const land = MAP.byId.get(civ?.capitalId ?? territoryId) || MAP.byId.get(territoryId);
  if (land) {
    const inferredPeople = peopleOfLand(land);
    if (FOUNDATIONAL_PEOPLE[inferredPeople]) return FOUNDATIONAL_PEOPLE[inferredPeople];
  }
  let c = civ?.cultureId;
  if (!c || c === 'player' || !ART_CULTURE[c]) c = MAP.byId.get(civ?.capitalId ?? territoryId)?.cultureId ?? MAP.byId.get(territoryId)?.cultureId;
  const geo = MAP.byId.get(civ?.capitalId ?? territoryId) || MAP.byId.get(territoryId);
  if (geo && SLAVIC.has(geo.country)) return geo.terrain === 'arctic' ? 'circumpolar' : 'slavic';
  // 'oceanian' is the catch-all culture box (it also covers Arabia, Brazil, Mongolia…): resolve its art by country
  if (c === 'oceanian' && geo) return OCEANIAN_BY_COUNTRY[geo.country] || (Math.abs(geo.lon ?? 0) > 110 || (geo.lat ?? 0) < -10 ? 'austronesian_pacific' : 'middle_eastern');
  return ART_CULTURE[c] || 'european';
}

/** Real-world art culture for page banners: like artCulture, but ignores the six founding-people
 *  identities so a nation is matched by its actual culture (or its capital's land). */
const LOOK_OF = new Map([
  // states that settlers from Europe founded build as Europe does, not as the peoples who lived there before them
  ...['offshoot_013', 'offshoot_014', 'offshoot_015', 'nat_industrial_154', 'nat_industrial_161', 'nat_industrial_165', 'nat_industrial_175', 'nat_industrial_178', 'nat_add_020', 'nat_add_036', 'nat_add_061',
    'realm_industrial_uruguay', 'realm_industrial_united_states_of_colombia', 'realm_industrial_venezuela', 'realm_industrial_south_african_republic', 'realm_industrial_orange_free_state',
    'nat_modern_183', 'nat_modern_191', 'nat_modern_195', 'nat_modern_205', 'nat_modern_207', 'nat_modern_210', 'realm_modern_colombia', 'realm_modern_venezuela', 'realm_modern_chile', 'realm_modern_cuba',
    'realm_modern_new_zealand', 'realm_modern_uruguay', 'realm_modern_suriname', 'realm_modern_guyana', 'realm_modern_dominican_republic',
    'nat_future_213', 'nat_future_221', 'nat_future_225', 'nat_future_232', 'nat_future_238'].map(id => [id, 'european']),
  ...['nat_renaissance_121', 'nat_industrial_151', 'nat_modern_181'].map(id => [id, 'slavic']),
]);
export function bannerCulture(civ) {
  const look = LOOK_OF.get(String(civ?.historicalRealmId || '').toLowerCase()); if (look) return look;
  if (NEW_CULTURES.has(civ?.cultureId)) return civ.cultureId;
  const geo = MAP.byId.get(civ?.capitalId);
  let c = civ?.cultureId;
  if (!c || c === 'player' || !ART_CULTURE[c]) c = geo?.cultureId;
  if (geo && SLAVIC.has(geo.country)) return geo.terrain === 'arctic' ? 'circumpolar' : 'slavic';
  if (c === 'oceanian' && geo) return OCEANIAN_BY_COUNTRY[geo.country] || (Math.abs(geo.lon ?? 0) > 110 || (geo.lat ?? 0) < -10 ? 'austronesian_pacific' : 'middle_eastern');
  return ART_CULTURE[c] || '';
}

/** Art culture for city panoramas: a historical nation shows its real culture, a people that began in the Ancient
 *  Era shows its founding people (coast, desert, mountain, plains, woodland or arctic), as on the map. */
export function cityCulture(civ, territoryId) {
  const people = typeof civ?.people === 'string' ? civ.people : civ?.people?.name;
  return (!civ?.historicalRealmId && FOUNDATIONAL_PEOPLE[people] && artCulture(civ, territoryId)) || bannerCulture(civ) || artCulture(civ, territoryId);
}

/* ---------- loading ---------- */
/* D14 route decision: retain the legacy atlas route for legacy art-culture groups while the
 * six foundational peoples and eight expansion cultures use direct per-people files. One master
 * per subject per people remains the approved source rule; any future atlas re-slices must derive
 * from those same masters. Existing legacy atlas sheets are frozen compatibility assets, not a
 * second independently repainted production library. */
/* One legacy atlas per sheet; each compatibility sprite is cut out once into its own canvas and cached. */
const SHEETS = new Map(), CUTS = new Map();
const onAnyLoad = new Set();
/** Subscribe to sprite/emblem completion; returns an unsubscribe function for view teardown. */
export function onSpriteLoad(fn) { onAnyLoad.add(fn); return () => onAnyLoad.delete(fn); }
function notifySpriteLoad() { for (const fn of onAnyLoad) { try { fn(); } catch (e) { console.warn('sprite load listener', e); } } }
function sheetImage(sheet) {
  let rec = SHEETS.get(sheet);
  if (!rec) {
    const img = new Image();
    rec = { img, ready: false };
    img.onload = () => { rec.ready = true; notifySpriteLoad(); };
    img.onerror = () => { rec.failed = true; };
    img.src = `${DIR}${sheet}.webp`;
    SHEETS.set(sheet, rec);
  }
  return rec.ready ? rec.img : null;
}
const FILES = new Map();
const FILE_COUNT_LIMIT=384,FILE_PIXEL_LIMIT=32*1024*1024;let filePixels=0;
// Account decoded image dimensions (an RGBA estimate), not compressed WebP bytes.
// Never discard a pending request; keep the just-decoded image for its next draw.
function trimFiles(keep){for(const [key,rec] of FILES){if(FILES.size<=FILE_COUNT_LIMIT&&filePixels<=FILE_PIXEL_LIMIT)break;if(rec===keep||!(rec.ready||rec.failed))continue;filePixels-=rec.pixels||0;FILES.delete(key);}}
export function mapSpriteCacheStats(){return {files:FILES.size,decodedPixels:filePixels,decodedBytesEstimate:filePixels*4,medals:MEDALS.size,medalPixels};}
function fileSprite(path) {
  if(!path)return null;
  let rec = FILES.get(path);
  if(rec){FILES.delete(path);FILES.set(path,rec);}
  if (!rec) {
    const img = new Image(); rec = { img, ready: false }; img.spriteKey = path;
    img.onload = () => { if(!rec.ready){rec.ready=true;rec.pixels=(img.naturalWidth||img.width)*(img.naturalHeight||img.height);filePixels+=rec.pixels;}trimFiles(rec);notifySpriteLoad(); };
    img.onerror = () => { rec.failed = true; trimFiles(rec);console.warn('Map artwork failed to decode:',path); notifySpriteLoad(); };
    FILES.set(path, rec);
    if (isPhase8PackPath(path)) phase8SpriteURL(path).then(url=>{if(url)img.src=url;else{rec.failed=true;trimFiles(rec);console.warn('Map artwork pack failed to load:',path);notifySpriteLoad();}});
    else img.src = path;
  }
  return rec.ready ? rec.img : null;
}
/** One loaded art file (null until it has arrived; onSpriteLoad tells when). */
export const spriteFile = (path) => path ? fileSprite(path) : null;
/** Resolve a six-people city tier to its canonical per-people runtime file. */
export function foundationalCitySpritePath(culture, eraIdOrSheet, level = 2) {
  if (!FOUNDATION_OLD_LOOK[culture]) return null;
  const sheet = ERA_SHEET[eraIdOrSheet] ||
    (Object.values(ERA_SHEET).includes(eraIdOrSheet) ? eraIdOrSheet : null);
  if (!sheet) return null;
  const tier = level >= 4 ? 3 : level >= 3 ? 2 : 1;
  return `${DIR}cultures/${culture}/${sheet}_city_tier${tier}.webp`;
}

/** Resolve the D14 foundational army-stack fallback to its per-people runtime file. */
export function foundationalArmyStackSpritePath(culture) {
  return FOUNDATION_OLD_LOOK[culture] ? `${DIR}cultures/${culture}/army_stack.webp` : null;
}

/** Resolve a named World Wonder to its canonical six-people runtime file. */
export function foundationalWonderSpritePath(culture, wonderId) {
  if (!FOUNDATION_OLD_LOOK[culture]) return null;
  const file = FOUNDATION_WONDERS[wonderId];
  return file ? `${DIR}cultures/${culture}/${file}.webp` : null;
}

/** Approved 51-art closeout routes. New files supersede old-era placeholders only for their intended subject/era. */
export function closeoutSpritePath(culture,type,eraId) {
  const e=ERA_INDEX[eraId]??0;
  let file=null;
  if (FOUNDATION_OLD_LOOK[culture]) {
    if(type==='naval_modern_future'&&e>=6)file=e>=7?'era_08_future_ship_late':'era_07_modern_ship_late';
    else if(type==='research_future'&&e>=7)file='era_08_future_research_hub';
    else if(type==='lumber_late'&&e>=5)file='era_06_industrial_ww2_lumber_mill';
  } else if(NEW_CULTURES.has(culture)) {
    if(type==='naval_ww2')file='exp_04_naval_units_ship_ww2';
    else if(type==='naval_modern_future'&&e>=7)file='exp_04_naval_units_ship_future';
    else if(type==='lumber_late'&&e>=5)file='exp_02_improvements_late_lumber_mill';
  }
  return file?DIR+'cultures/'+culture+'/'+file+'.webp':null;
}
/** WO-019/D14: six-people direct art routing; D14 army stacks remain culture-specific fallbacks beneath era/size-specific RTK13 formations. */
function foundationalSprite(sheet, culture, type, opts = {}) {
  const sheetEra = Object.keys(ERA_SHEET).find(id => ERA_SHEET[id] === sheet);
  const e = ERA_INDEX[opts.eraId] ?? ERA_INDEX[sheetEra] ?? 0;
  const late = e >= 5, future = e >= 7;
  const replacement=closeoutSpritePath(culture,type,opts.eraId||sheetEra);
  if(replacement)return trimmedSprite(fileSprite(replacement));
  let file = null;
  switch (type) {
    case 'city': return fileSprite(foundationalCitySpritePath(culture, opts?.eraId || sheet, opts?.level));
    case 'army_small': case 'army_medium': case 'army_large': return trimmedSprite(fileSprite(foundationalArmyStackSpritePath(culture)));
    case 'mine': file = late ? 'era_06_industrial_ww2_deep_mine' : `era_01_ancient_mine_${opts.terrain === 'mountains' ? 'mountain' : 'lowland'}`; break;
    case 'quarry_early': file = 'era_01_ancient_quarry'; break;
    case 'quarry_late': case 'quarry': file = late ? 'era_06_industrial_ww2_quarry' : 'era_01_ancient_quarry'; break;
    case 'farm_early': file = 'era_01_ancient_farm_pasture'; break;
    case 'farm_late': file = 'era_06_industrial_ww2_mechanised_farm'; break;
    case 'lumber_early': case 'lumber_late': file = 'improvement_lumber_camp'; break;
    case 'port_early': file = 'era_01_ancient_fishing_wharf'; break;
    case 'port_late': file = 'era_06_industrial_ww2_port_dock'; break;
    case 'border_fort': case 'heavy_defense': file = e >= 5 ? 'era_06_industrial_ww2_fortification' : e >= 3 ? 'era_04_medieval_fortification' : 'era_01_ancient_fortification'; break;
    case 'watchtower': file = e >= 5 ? 'era_06_industrial_ww2_outpost' : 'era_01_ancient_outpost'; break;
    case 'bridge': file = late ? 'era_06_industrial_ww2_bridge' : 'era_01_ancient_bridge'; break;
    case 'trade_post': file = late ? 'era_06_industrial_ww2_trade_post' : 'era_01_ancient_trade_post'; break;
    case 'power_refinery': file = future ? 'era_08_future_power_plant' : 'era_06_industrial_ww2_power_plant'; break;
    case 'factory_industrial': file = 'era_06_industrial_ww2_factory'; break;
    case 'research_future': file = 'era_06_industrial_ww2_research_hub'; break;
    case 'airfield_starport': file = future ? 'era_08_future_airfield_starport' : 'era_06_industrial_ww2_airfield_starport'; break;
    case 'naval_early': file = 'era_01_ancient_ship_early'; break;
    case 'naval_sail': file = 'era_05_renaissance_ship_mid'; break;
    case 'naval_ww2': case 'naval_modern_future': file = 'era_06_industrial_ww2_ship_late'; break;
    case 'air_ww2_fighter': case 'air_ww2_bomber': file = 'era_06_industrial_ww2_aircraft_early'; break;
    case 'air_modern_jet': file = 'era_07_modern_aircraft_jet'; break;
    case 'air_future_orbital': file = 'era_08_future_orbital_craft'; break;
    case 'city_damaged': file = 'improvement_city_damaged_heavy'; break;
    case 'city_ruins': file = 'improvement_city_ruins'; break;
    case 'siege_camp': file = late ? 'era_06_industrial_ww2_siege_camp' : 'era_01_ancient_siege_camp'; break;
    case 'great_wonder': { const path = foundationalWonderSpritePath(culture, opts?.wonderId); return path ? fileSprite(path) : null; }
    case 'raw_resource_node': file = 'improvement_resource_node'; break;
    case 'supply_engineers': file = late ? 'era_06_industrial_ww2_supply_depot' : 'era_01_ancient_supply_depot'; break;
    case 'transport_hub': case 'rail_logistics': file = 'improvement_road_hub'; break;
    case 'civic_ancient': file = 'era_01_ancient_temple_monument'; break;
    case 'civic_medieval': file = 'era_04_medieval_library_archive'; break;
    case 'battle_clash': file = 'improvement_battle_clash'; break;
    default: return null;
  }
  return trimmedSprite(fileSprite(`${DIR}cultures/${culture}/${file}.webp`));
}
/** The six peoples' per-people files leave about half of each 512 px canvas empty, where the eight expansion
 *  cultures and the legacy atlas are cut tight. Every draw sizes a sprite by its image width, so untrimmed files
 *  drew fleets, stacks and works at about half the size of a neighbouring culture's. Crop the empty margin once. */
const TRIMMED = new WeakMap();
export function trimmedSprite(img) {
  if (!img || !(img.width > 0) || typeof document === 'undefined') return img;
  const hit = TRIMMED.get(img); if (hit !== undefined) return hit || img;
  let out = null;
  try {
    const w = img.width, h = img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const id = g.getImageData(0, 0, w, h), d = id.data;
    const cleaned = clearPaper(id) > 0; if (cleaned) g.putImageData(id, 0, 0);   // white paper left around the cut-out
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0, i = y * w * 4 + 3; x < w; x++, i += 4) if (d[i] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 >= 0 && (cleaned || (x1 - x0 + 1) * (y1 - y0 + 1) < 0.8 * w * h)) {
      const pad = 2; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
      out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
      out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
      out.spriteKey = `${img.spriteKey || 'sprite'}|trim`;
    }
  } catch { out = null; }
  TRIMMED.set(img, out);
  return out || img;
}
/** One of the eight new cultures' sprites; opts.level picks the city tier (1–2 village, 3 town, 4–5 great city). */
/** Pure direct-file resolver for the eight expansion culture sprite families. */
export function expansionSpritePath(sheet, culture, type, opts = {}) {
  if (!NEW_CULTURES.has(culture)) return null;
  const replacement=closeoutSpritePath(culture,type,opts.eraId||Object.keys(ERA_SHEET).find(id=>ERA_SHEET[id]===sheet));
  if(replacement)return replacement;
  const m = NEW_TYPE[type]; if (!m) return null;
  let [file, subject] = m;
  const eraFile = /^era_/.test(sheet) ? sheet : null;
  if (type === 'mine') { const late = ['era_06_industrial_ww2', 'era_07_modern', 'era_08_future'].includes(sheet); file = late ? 'exp_02_improvements_late' : 'exp_01_improvements_early'; subject = late ? 'deep_mine' : 'mine_quarry'; }
  if (subject === 'city') { const lv = opts?.level || 2; subject = lv >= 4 ? 'city_tier3' : lv >= 3 ? 'city_tier2' : 'city_tier1'; }
  if (!file) file = eraFile || 'era_01_ancient';
  return `${DIR}cultures/${culture}/${file}_${subject}.webp`;
}
function newCultureSprite(sheet,culture,type,opts) {
  const path=expansionSpritePath(sheet,culture,type,opts);
  return path?fileSprite(path):sprite(sheet,OLD_LOOK[culture],type,opts);
}
export function sprite(sheet, culture, type, opts = {}) {
  const era=opts.eraId||Object.keys(ERA_SHEET).find(id=>ERA_SHEET[id]===sheet)||'ancient';
  if(type==='city')return fileSprite(phase8SpritePath('city',townEra(era),townCulture(culture),Math.max(1,Math.min(5,Math.trunc(Number(opts.level))||1))));
  if(['army_small','army_medium','army_large'].includes(type))return composeArmyFormation(fileSprite(ARMY_ATLAS_PATH),townEra(era),townCulture(culture),['army_small','army_medium','army_large'].indexOf(type));
  if(FOUNDATION_OLD_LOOK[culture]){
    // Unmapped wonder subjects retain one established atlas route, not a loading fallback.
    if(type==='great_wonder'&&!foundationalWonderSpritePath(culture,opts.wonderId))return sprite(sheet,FOUNDATION_OLD_LOOK[culture],type,opts);
    return foundationalSprite(sheet,culture,type,opts);
  }
  // All eight expansion cultures have direct late-quarry cutouts; keep legacy fallback on failure.
  if (NEW_CULTURES.has(culture)) return newCultureSprite(sheet, culture, type, opts);
  // Legacy atlases only contain an early quarry. Both the cache key and lookup must use that sheet.
  const atlasType = type === 'quarry_late' ? 'quarry_early' : type;
  if (type === 'quarry_late') sheet = 'exp_01_improvements_early';
  const key = `${sheet}|${culture}_${atlasType}`;
  const hit = CUTS.get(key); if (hit) return hit;
  const r = ATLAS[sheet]?.[`${culture}_${atlasType}`]; if (!r) return null;
  const img = sheetImage(sheet); if (!img) return null;
  const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3];
  c.getContext('2d').drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
  c.spriteKey = key;
  CUTS.set(key, c);
  return c;
}
export function emblem(type, palette) {
  const img = getMapEmblemImage(type, palette, notifySpriteLoad);
  return img?.complete && img.naturalWidth ? img : null;
}

/* ---------- what to draw ---------- */
const eraSheet = (eraId) => ERA_SHEET[eraId] || 'era_01_ancient';
const eraIdx = (eraId) => ERA_INDEX[eraId] ?? 0;

/** One canonical formation atlas. Strategic symbols remain the normal zoom/loading representation. */
export function armySprite(civ,territoryId,tier,relation='friendly'){
 return composeArmyFormation(fileSprite(ARMY_ATLAS_PATH),townEra(civ?.eraId),townArtCulture(civ,territoryId),tier,relation);
}
/** Fleet: oared ships to the Middle Ages, sail in the Renaissance, steel from the Industrial era. */
export function fleetSprite(civ, territoryId, army) {
  const cul = artCulture(civ, territoryId);
  const keys = Object.keys(army?.units || {}).join(' ').toLowerCase();
  const e = eraIdx(civ.eraId);
  let type = 'naval_early';
  if (e >= 6 || /carrier|nuclear|missile|stealth|orbital/.test(keys)) type = 'naval_modern_future';
  else if (e >= 5 || /ironclad|destroyer|battleship|cruiser|dreadnought|submarine/.test(keys)) type = 'naval_ww2';
  else if (e >= 4 || /caravel|carrack|frigate|galleon|man_of_war|ship_of_the_line/.test(keys)) type = 'naval_sail';
  return sprite('exp_04_naval', cul, type, {eraId:civ?.eraId});
}
/** Phase 8 is the sole normal city artwork. Siege and ruin art is intentionally distinct. */
export function primaryCitySpritePath(civ,territoryId,city){
 const level=Math.max(1,Math.min(5,Math.trunc(Number(city?.level))||1));
 return phase8SpritePath('city',townEra(civ?.eraId),townArtCulture(civ,territoryId),civ?.capitalId===territoryId?'capital':level);
}
export function citySprite(civ,territoryId,city){
 const cul=artCulture(civ,territoryId);
 if(city.ruins)return sprite('exp_06_damage_siege',cul,'city_ruins');
 if(city.siege)return sprite('exp_06_damage_siege',cul,'city_damaged');
 return fileSprite(primaryCitySpritePath(civ,territoryId,city));
}
export function siegeCampSprite(civ, territoryId) { return sprite('exp_06_damage_siege', artCulture(civ, territoryId), 'siege_camp', { eraId: civ?.eraId, territoryId }); }

/** Improvement sprites for a city: its defences, wonders, works and hubs, most telling first, at most `max`.
 *  ctx: { hasDeposit, railway, airbase, wonder } */
export function improvementSprites(civ, territoryId, city, ctx = {}, max = 4) {
  const cul = artCulture(civ, territoryId), e = eraIdx(civ?.eraId), b = new Set(city?.buildings || []);
  const late = e >= 5, out = [], walls = city?.walls || 0;
  const has = (...ids) => ids.filter(id => b.has(id));
  const add = (sheet, type, ids = [], extra = {}) => {
    if (out.length >= max) return;
    const approved = phase8SpritePath('improvement', lookOf(civ?.eraId), townArtCulture(civ, territoryId), type);
    const replacement=closeoutSpritePath(cul,type,civ?.eraId);
    const img=replacement?(FOUNDATION_OLD_LOOK[cul]?trimmedSprite(fileSprite(replacement)):fileSprite(replacement)):approved?fileSprite(approved):sprite(sheet,cul,type,{eraId:civ?.eraId,territoryId,terrain:MAP.byId.get(territoryId)?.terrain,...extra});
    out.push({ sheet, type, ids, img });
  };
  const WALLS = ['palisade', 'stone_walls', 'fortress_walls', 'castle', 'star_fort', 'fortified_line', 'shield_generator'];
  // defences: palisade → watchtower; stone walls to castle → border fort; star fort and beyond → heavy defences
  if (walls >= 5) add('exp_07_strategic_hubs', 'heavy_defense', has(...WALLS, 'radar_station'));
  else if (walls >= 2) add('exp_03_forts_infra', 'border_fort', has(...WALLS, 'radar_station'));
  else if (walls >= 1 || b.has('radar_station')) add('exp_03_forts_infra', 'watchtower', has(...WALLS, 'radar_station'));
  if (ctx.wonder) add('exp_07_strategic_hubs', 'great_wonder', [], { wonderId: ctx.wonder?.wonder?.id || ctx.wonder?.id || ctx.wonderId });
  if (b.has('launch_complex') || ctx.airbase) add('exp_07_strategic_hubs', 'airfield_starport', has('launch_complex'));
  if (ctx.railway && b.has('harbor')) add('exp_09_nodes_support', 'transport_hub', has('harbor', 'fishing_huts'));
  else if (b.has('harbor')) add(late ? 'exp_02_improvements_late' : 'exp_01_improvements_early', late ? 'port_late' : 'port_early', has('harbor', 'fishing_huts'));
  if (ctx.railway && !b.has('harbor')) add('exp_07_strategic_hubs', 'rail_logistics');
  if (b.has('factory')) add('exp_08_era_civic_econ', 'factory_industrial', has('factory', 'workshop', 'smithy'));
  if (b.has('refinery') || b.has('nuclear_plant')) add('exp_02_improvements_late', 'power_refinery', has('refinery', 'nuclear_plant'));
  if (b.has('research_lab')) add('exp_08_era_civic_econ', 'research_future', has('research_lab', 'observatory', 'university'));
  if (b.has('market') || b.has('guild_hall')) add('exp_03_forts_infra', 'trade_post', has('market', 'guild_hall'));
  if (ctx.hasDeposit) add(eraSheet(civ?.eraId), 'mine');
  if (b.has('irrigation_works') || b.has('granary') || b.has('mill')) add(late ? 'exp_02_improvements_late' : 'exp_01_improvements_early', late ? 'farm_late' : 'farm_early', has('irrigation_works', 'granary', 'mill'));
  if (b.has('lumber_camp') || b.has('lumber_mill')) add(late ? 'exp_02_improvements_late' : 'exp_01_improvements_early', late ? 'lumber_late' : 'lumber_early', has('lumber_camp','lumber_mill'));
  if (b.has('quarry')) add(late ? 'exp_02_improvements_late' : 'exp_01_improvements_early', late ? 'quarry_late' : 'quarry_early', ['quarry']);
  if (b.has('cathedral') || b.has('monastery') || b.has('university')) add('exp_08_era_civic_econ', 'civic_medieval', has('cathedral', 'monastery', 'university', 'library'));
  else if (b.has('temple') || b.has('library') || b.has('shrine')) add('exp_08_era_civic_econ', 'civic_ancient', has('temple', 'shrine', 'library'));
  return out.filter(o => o.img);
}
/** Aircraft over an army or garrison: the most advanced wing it holds, or null. */
export function aircraftSprite(civ, territoryId, units, UNIT_BY_ID) {
  let best = null, rank = -1;
  for (const [u, n] of Object.entries(units || {})) {
    const d = UNIT_BY_ID[u]; if (!d?.air || !(n > 0)) continue;
    // the wing's own age decides, and a modern nation flies jets even where the order still says "Fighter Wing"
    const age = Math.max(eraIdx(d.era || TECH_BY_ID[d.requires]?.era), Math.min(6, eraIdx(civ?.eraId)));
    const r = /starfighter|orbital|battlestation/.test(u) ? 3 : age >= 6 || /jet|drone/.test(u) ? 2 : d.bomber ? 1 : 0;
    if (r > rank) { rank = r; best = d; }
  }
  if (!best) return null;
  const type = rank === 3 ? 'air_future_orbital' : rank === 2 ? 'air_modern_jet' : rank === 1 ? 'air_ww2_bomber' : 'air_ww2_fighter';
  return sprite('exp_05_air_orbital', artCulture(civ, territoryId), type);
}
/** Legacy art cultures fly the planes of the people whose old look they share. */
const FLIGHT_CULTURE = { european: 'woodland', greco_roman: 'mountain', east_asian: 'coastal', middle_eastern: 'desert', nordic: 'arctic', mesoamerican: 'plains' };
/** Path of a nation's flying aircraft (nose to the right, no ground), from tools/build_flight_sprites.py. */
export function flightSpritePath(civ, territoryId) {
  const e = eraIdx(civ?.eraId), cul = artCulture(civ, territoryId);
  const kind = e >= 7 ? 'orbital' : e >= 6 ? 'jet' : 'prop';
  return `${DIR}flight/${FLIGHT_CULTURE[cul] || cul}_${kind}.webp`;
}
/** A nation's aircraft in flight, for the animated air cover over fronts (null while loading). */
export function flightSprite(civ, territoryId) { return fileSprite(flightSpritePath(civ, territoryId)); }
/** Supply train behind an army that carries support companies (engineers, surgeons, machine-guns…). */
export function supplySprite(civ, territoryId) { return sprite('exp_09_nodes_support', artCulture(civ, territoryId), 'supply_engineers', { eraId: civ?.eraId, territoryId }); }
/** Battle fought here this turn. */
export function battleSprite(civ, territoryId) { return sprite('exp_06_damage_siege', artCulture(civ, territoryId), 'battle_clash'); }
/** A bridge where a road crosses a river; an undeveloped deposit. */
export function bridgeSprite(civ, territoryId) { return sprite('exp_03_forts_infra', artCulture(civ, territoryId), 'bridge', { eraId: civ?.eraId, territoryId, terrain: MAP.byId.get(territoryId)?.terrain }); }
export function resourceNodeSprite(territoryId) { return sprite('exp_09_nodes_support', artCulture(null, territoryId), 'raw_resource_node'); }

/* ---------- zoom LOD ---------- */
/** Sprites fade in between these camera zooms; emblems fade out over the same band. */
/* Map objects other than armies: borders only far out; detailed icons (medallions of the art) from ICONS_START;
   city sprites from CITY_SPRITE_START, with their works as small icons, then as sprites from IMPROVEMENTS. */
export const LOD = { ARMY_EMBLEM_END: 2.9, ARMY_SPRITE_START: 2.1, ICONS_START: 1.9, ICONS_FULL: 2.3, CITY_SPRITE_START: 3.2, CITY_SPRITE_FULL: 3.9, WORK_ICONS: 3.6, IMPROVEMENTS: 6.5 };
export const sprAlpha = (z, a, b) => Math.max(0, Math.min(1, (z - a) / (b - a)));

/** Emblem palette for a diplomatic relation; neutral nations keep their own colour. */
export function emblemPalette(rel, civColorCss) {
  if (rel === 'player') return 'player';
  if (rel === 'enemy') return 'enemy';
  if (rel === 'ally') return 'ally';
  return civColorCss ? { fill: civColorCss, trim: '#d4cfc2' } : 'neutral';
}

/* ---------- detailed icons ---------- */
const MEDALS = new Map();
let medalPixels=0;const MAX_MEDAL_PIXELS=4*1024*1024;
/** A round, framed icon cut from the sprite art: what the thing looks like, readable from a distance. */
export function medallion(img, r, ring = '#e6c26e', capital = false) {
  const R = Math.max(4, Math.round(r)), dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const key = `${img.spriteKey}|${ring}|${R}|${capital ? 1 : 0}|${dpr}`;
  let c = MEDALS.get(key); if (c){MEDALS.delete(key);MEDALS.set(key,c);return c;}
  const pad = capital ? 3 : 2, S = (R + pad) * 2;
  c = document.createElement('canvas'); c.width = Math.ceil(S * dpr); c.height = Math.ceil(S * dpr);
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const cx = S / 2, cy = S / 2;
  g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(cx + 0.8, cy + 1.4, R + 1, 0, 7); g.fill();
  const bg = g.createRadialGradient(cx, cy - R * 0.4, R * 0.1, cx, cy, R);
  bg.addColorStop(0, '#5c6a3e'); bg.addColorStop(1, '#22281a');
  g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(cx, cy, R - 1, 0, 7); g.clip();
  const k = (R * 2.3) / Math.max(img.width, img.height * 1.35), w = img.width * k, h = img.height * k;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, cx - w / 2, cy - h / 2 + R * 0.08, w, h);
  g.restore();
  const rim = g.createLinearGradient(0, cy - R, 0, cy + R); rim.addColorStop(0, '#f7e3a1'); rim.addColorStop(0.5, '#c99b3b'); rim.addColorStop(1, '#7a5718');
  g.lineWidth = Math.max(1.4, R * 0.14); g.strokeStyle = rim; g.beginPath(); g.arc(cx, cy, R - g.lineWidth / 2, 0, 7); g.stroke();
  g.lineWidth = 1.3; g.strokeStyle = ring; g.beginPath(); g.arc(cx, cy, R + 0.6, 0, 7); g.stroke();
  if (capital) { g.lineWidth = 1.2; g.strokeStyle = '#f7e3a1'; g.beginPath(); g.arc(cx, cy, R + 2.4, 0, 7); g.stroke(); }
  c.css = S;   // its size in CSS pixels (the bitmap is drawn at device resolution)
  MEDALS.set(key,c);medalPixels+=c.width*c.height;
  while((medalPixels>MAX_MEDAL_PIXELS||MEDALS.size>1500)&&MEDALS.size>1){const oldest=MEDALS.keys().next().value,old=MEDALS.get(oldest);medalPixels-=old.width*old.height;MEDALS.delete(oldest);}
  return c;
}
/** Draw a medallion centred on (x, y) at its true size (0.35: high-density phones drew them twice as large). */
export function drawMedallion(ctx, img, r, ring, capital, x, y) {
  const m = medallion(img, r, ring, capital); ctx.drawImage(m, x - m.css / 2, y - m.css / 2, m.css, m.css); return m;
}
export const RING = { player: '#f6d56a', enemy: '#ff6b60', ally: '#7fe3a8', neutral: '#d8ccb4' };

/* ---------- roads ---------- */
/** Draw continuous dirt tracks, era-appropriate roads, or railways. */
export function drawRoadPaths(ctx, paths, tier, k = 1, surface = 'stone') {
  if (!paths.length) return;
  const scale = Math.min(1.15, Math.max(0.8, k));
  const trace = (offset = 0) => {
    ctx.beginPath();
    for (const pts of paths) {
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], prev = pts[i - 1], next = pts[i + 1];
        if (!prev && !next) { ctx.moveTo(p.x, p.y); continue; }
        const dx = (next?.x ?? p.x) - (prev?.x ?? p.x);
        const dy = (next?.y ?? p.y) - (prev?.y ?? p.y);
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        if (!prev) ctx.moveTo(p.x + nx * offset, p.y + ny * offset);
        else ctx.lineTo(p.x + nx * offset, p.y + ny * offset);
      }
    }
    ctx.stroke();
  };
  ctx.save(); ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.setLineDash([]);
  if (tier === 1) {
    ctx.strokeStyle = '#6b5238'; ctx.lineWidth = 2.6 * scale; trace();
    ctx.strokeStyle = '#b59a72'; ctx.lineWidth = 1.7 * scale; trace();
    ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 0.5 * scale; trace(-0.55 * scale); trace(0.55 * scale);
  } else if (tier === 2 && surface === 'paved') {
    ctx.strokeStyle = '#232326'; ctx.lineWidth = 3.8 * scale; trace();
    ctx.strokeStyle = '#3b3b3f'; ctx.lineWidth = 2.6 * scale; trace();
    ctx.strokeStyle = '#e8c832'; ctx.lineWidth = 0.7 * scale; ctx.setLineDash([5 * scale, 5 * scale]); trace();
  } else if (tier === 2) {
    ctx.strokeStyle = 'rgba(52,50,46,.55)'; ctx.lineWidth = 3.8 * scale; trace();
    ctx.strokeStyle = '#a8a294'; ctx.lineWidth = 2.4 * scale; trace();
    ctx.strokeStyle = '#8f897e'; ctx.lineWidth = 0.5 * scale; trace(0);
    // Transverse stone joints, clipped visually to the road by their short cross-strokes.
    for (const pts of paths) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
        if (len < 1) continue;
        const nx = -dy / len, ny = dx / len;
        ctx.strokeStyle = '#6f6a60'; ctx.lineWidth = 0.6 * scale;
        ctx.beginPath();
        for (let d = 5 * scale; d < len; d += 5 * scale) {
          const x = a.x + dx * d / len, y = a.y + dy * d / len;
          ctx.moveTo(x - nx * 1.1 * scale, y - ny * 1.1 * scale);
          ctx.lineTo(x + nx * 1.1 * scale, y + ny * 1.1 * scale);
        }
        ctx.stroke();
      }
    }
  } else if (tier === 3) {
    ctx.strokeStyle = '#6b6258'; ctx.lineWidth = 4.2 * scale; trace();
    ctx.strokeStyle = '#2e2c2a'; ctx.lineWidth = 0.8 * scale; trace(-1.1 * scale); trace(1.1 * scale);
    ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 0.9 * scale;
    for (const pts of paths) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
        if (len < 1) continue;
        const nx = -dy / len, ny = dx / len;
        ctx.beginPath();
        for (let d = 4 * scale; d < len; d += 4 * scale) {
          const x = a.x + dx * d / len, y = a.y + dy * d / len;
          ctx.moveTo(x - nx * 1.8 * scale, y - ny * 1.8 * scale);
          ctx.lineTo(x + nx * 1.8 * scale, y + ny * 1.8 * scale);
        }
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/* ART-WO-027: use the same culture identity as the capital; expansion cultures
 * without their own WO-027 set inherit the six-people homeland classification. */
export function townArtCulture(civ, tid) {
  const art = artCulture(civ, tid);
  const land = MAP.byId.get(civ?.capitalId ?? tid) || MAP.byId.get(tid);
  const inferred = land ? FOUNDATIONAL_PEOPLE[peopleOfLand(land)] : null;
  return townCulture(art, inferred);
}
export function primaryTownSpritePath(civ,tid,town){
 return phase8SpritePath('town',townEra(civ?.eraId),townArtCulture(civ,tid),townTier(town?.level));
}
export function townArtPaths(civ,tid,town,status=null,distant=false){
 const packedPath=primaryTownSpritePath(civ,tid,town),packed=fileSprite(packedPath);
 if(!packed&&typeof document!=='undefined'&&packedPath)phase8SpriteURL(packedPath).then(url=>{
   if(!url)return;
   for(const image of document.querySelectorAll('img[data-packed-town]'))if(image.dataset.packedTown===packedPath)image.src=url;
 });
 return {base:packed?.src||null,packedPath,badge:townBadgePath(town?.focus),overlay:status?townOverlayPath(status,town?.level,distant):null};
}
export function townArtImages(civ,tid,town,status=null,distant=false){
 const badge=townBadgePath(town?.focus),overlay=status?townOverlayPath(status,town?.level,distant):null;
 return {base:fileSprite(primaryTownSpritePath(civ,tid,town)),badge:badge?fileSprite(badge):null,overlay:overlay?fileSprite(overlay):null};
}
export function townFocusBadgePath(focus) { return townBadgePath(focus); }
