/* Core Build 0.32: Map Asset Package — era × culture sprites for cities, armies, fleets and improvements,
 * zoom LOD (emblems far out, sprites close in) and tiered roads.
 * Sprites (17 sheets × 6 cultures × 4 types, re-sliced from the package's raw sheets) are packed one atlas per sheet
 * in src/assets/map_sprites/<sheet>.webp; map_atlas.js holds where each sits. */
import { getMapEmblemImage } from './map_emblems.js';
import { MAP } from '../sim/world.js';
import { peopleOfLand } from '../sim/transform.js';
import { ATLAS } from './map_atlas.js';

const DIR = './src/assets/map_sprites/';

/** Game era → era sheet. */
export const ERA_SHEET = {
  ancient: 'era_01_ancient', bronze: 'era_02_bronze', iron: 'era_03_iron', medieval: 'era_04_medieval',
  renaissance: 'era_05_renaissance', industrial: 'era_06_industrial_ww2', world_wars: 'era_06_industrial_ww2',
  modern: 'era_07_modern', future: 'era_08_future',
};
export const ERA_INDEX = { ancient: 0, bronze: 1, iron: 2, medieval: 3, renaissance: 4, industrial: 5, world_wars: 5, modern: 6, future: 7 };

/** Game culture → one of the six art cultures. */
const ART_CULTURE = {
  celtic: 'european', iberian: 'european', germanic: 'nordic', arctic: 'nordic',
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
/** City identity is the six approved foundational peoples; regional/subculture art is not a parallel city system. */
const PEOPLE_ART = {
  'Woodland People': 'woodland', 'Mountain People': 'mountain', 'Plains People': 'plains',
  'Coastal People': 'coastal', 'Desert People': 'desert', 'Arctic People': 'arctic',
};
const PEOPLE_ART_CULTURES = new Set(Object.values(PEOPLE_ART));
/** Renderer sprite type → [batch sheet, subject] (null sheet = the era sheet). Types with no new equivalent fall back to OLD_LOOK. */
const NEW_TYPE = {
  city: [null, 'city'], army_small: [null, 'army_stack'], army_large: [null, 'army_stack'], mine: ['mine', null],
  farm_early: ['exp_01_improvements_early', 'farm_pasture'], lumber_early: ['exp_01_improvements_early', 'lumber_camp'],
  port_early: ['exp_01_improvements_early', 'fishing_wharf'], quarry_early: ['exp_01_improvements_early', 'mine_quarry'],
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
};
/** For the few types the new art lacks (battle clash, airfield): the look these cultures used before. */
const OLD_LOOK = { sub_saharan: 'middle_eastern', south_asian: 'middle_eastern', slavic: 'east_asian', steppe: 'east_asian',
  austronesian_pacific: 'east_asian', first_nations: 'mesoamerican', circumpolar: 'nordic', andean: 'mesoamerican' };
/** Art culture of a nation: its own culture, or (the player, tribes) the land of its capital. */
export function artCulture(civ, territoryId) {
  let c = civ?.cultureId;
  if (!c || c === 'player' || !ART_CULTURE[c]) c = MAP.byId.get(civ?.capitalId ?? territoryId)?.cultureId ?? MAP.byId.get(territoryId)?.cultureId;
  const geo = MAP.byId.get(civ?.capitalId ?? territoryId) || MAP.byId.get(territoryId);
  if (geo && SLAVIC.has(geo.country)) return geo.terrain === 'arctic' ? 'circumpolar' : 'slavic';
  // 'oceanian' is the catch-all culture box (it also covers Arabia, Brazil, Mongolia…): resolve its art by country
  if (c === 'oceanian' && geo) return OCEANIAN_BY_COUNTRY[geo.country] || (Math.abs(geo.lon ?? 0) > 110 || (geo.lat ?? 0) < -10 ? 'austronesian_pacific' : 'middle_eastern');
  return ART_CULTURE[c] || 'european';
}

/* ---------- loading ---------- */
/* One atlas per sheet (17 files); each sprite is cut out once into its own canvas and cached. */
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
function fileSprite(path) {
  let rec = FILES.get(path);
  if (!rec) {
    const img = new Image(); rec = { img, ready: false }; img.spriteKey = path;
    img.onload = () => { rec.ready = true; notifySpriteLoad(); };
    img.onerror = () => { rec.failed = true; };
    img.src = path; FILES.set(path, rec);
  }
  return rec.ready ? rec.img : null;
}
/** One of the eight new cultures' sprites; opts.level picks the city tier (1–2 village, 3 town, 4–5 great city). */
function newCultureSprite(sheet, culture, type, opts) {
  const m = NEW_TYPE[type]; if (!m) return sprite(sheet, OLD_LOOK[culture], type);
  let [file, subject] = m;
  const eraFile = /^era_/.test(sheet) ? sheet : null;
  if (type === 'mine') { const late = ['era_06_industrial_ww2', 'era_07_modern', 'era_08_future'].includes(sheet); file = late ? 'exp_02_improvements_late' : 'exp_01_improvements_early'; subject = late ? 'deep_mine' : 'mine_quarry'; }
  if (subject === 'city') { const lv = opts?.level || 2; subject = lv >= 4 ? 'city_tier3' : lv >= 3 ? 'city_tier2' : 'city_tier1'; }
  if (!file) file = eraFile || 'era_01_ancient';
  return fileSprite(`${DIR}cultures/${culture}/${file}_${subject}.webp`) || null;
}
export function sprite(sheet, culture, type, opts) {
  if (NEW_CULTURES.has(culture) || PEOPLE_ART_CULTURES.has(culture)) return newCultureSprite(sheet, culture, type, opts);
  const key = `${sheet}|${culture}_${type}`;
  const hit = CUTS.get(key); if (hit) return hit;
  const r = ATLAS[sheet]?.[`${culture}_${type}`]; if (!r) return null;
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

/** Army formation: small (1–3), medium (4–7, support sheet), large (8+). */
/* ART-WO-014 v2: RTK13 army formations. Missing/unloaded files retain the atlas fallback. */
const RTK13_ARMY_CACHE = new Map();
const RTK13_ERAS = new Set(['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'world_wars', 'modern', 'future']);
function rtk13ArmySprite(civ, tier, relation) {
  const era = civ?.eraId === 'world_wars' ? 'industrial' : (RTK13_ERAS.has(civ?.eraId) ? civ.eraId : 'ancient');
  const side = relation === 'enemy' ? 'enemy' : 'friendly';
  const size = tier === 2 ? 'large' : tier === 1 ? 'medium' : 'small';
  const path = `./src/assets/map_armies/${side}_${era}_${size}.png`;
  let rec = RTK13_ARMY_CACHE.get(path);
  if (!rec) {
    const img = new Image();
    rec = { img, ready: false, failed: false };
    img.spriteKey = path;
    img.isRTK13Army = true;
    img.onload = () => { rec.ready = true; notifySpriteLoad(); };
    img.onerror = () => { rec.failed = true; };
    img.src = path;
    RTK13_ARMY_CACHE.set(path, rec);
  }
  return rec.ready ? rec.img : null;
}

/** Army formation: small (1–3), medium (4–7), large (8+). RTK13 art takes priority when staged. */
export function armySprite(civ, territoryId, tier, relation = 'friendly') {
  const rtk13 = rtk13ArmySprite(civ, tier, relation);
  if (rtk13) return rtk13;
  const cul = artCulture(civ, territoryId);
  if (tier === 1) return NEW_CULTURES.has(cul) ? sprite(eraSheet(civ.eraId), cul, 'army_medium') : sprite('exp_09_nodes_support', cul, 'army_medium');
  return sprite(eraSheet(civ.eraId), cul, tier === 2 ? 'army_large' : 'army_small');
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
  return sprite('exp_04_naval', cul, type);
}
/** A city uses its owner's foundational people, never a separate regional/subculture city-art route.
 *  The six-people package supplies normal city tiers. Until those binaries are staged (or if one is missing),
 *  fall back to the shared atlas city rather than returning no sprite or selecting regional art.
 *  Siege/ruin states use one shared fallback damage atlas because the 144-image package contains normal cities only.
 */
export function citySprite(civ, territoryId, city) {
  const home = MAP.byId.get(civ?.capitalId ?? territoryId) || MAP.byId.get(territoryId);
  const peopleName = civ?.people || (home ? peopleOfLand(home) : 'Plains People');
  const peopleArt = PEOPLE_ART[peopleName] || PEOPLE_ART[home ? peopleOfLand(home) : 'Plains People'] || 'plains';
  if (city?.ruins) return sprite('exp_06_damage_siege', 'european', 'city_ruins');
  if (city?.siege) return sprite('exp_06_damage_siege', 'european', 'city_damaged');
  const sheet = eraSheet(civ?.eraId);
  return sprite(sheet, peopleArt, 'city', { level: city?.level })
    || sprite(sheet, 'european', 'city', { level: city?.level });
}
export function siegeCampSprite(civ, territoryId) { return sprite('exp_06_damage_siege', 'european', 'siege_camp'); }

/** Improvement sprites for a city: its defences, wonders, works and hubs, most telling first, at most `max`.
 *  ctx: { hasDeposit, railway, airbase, wonder } */
export function improvementSprites(civ, territoryId, city, ctx = {}, max = 4) {
  const cul = artCulture(civ, territoryId), e = eraIdx(civ?.eraId), b = new Set(city?.buildings || []);
  const late = e >= 5, out = [], walls = city?.walls || 0;
  const has = (...ids) => ids.filter(id => b.has(id));
  const add = (sheet, type, ids = []) => { if (out.length < max) out.push({ sheet, type, ids, img: sprite(sheet, cul, type) }); };
  const WALLS = ['palisade', 'stone_walls', 'fortress_walls', 'castle', 'star_fort', 'fortified_line', 'shield_generator'];
  // defences: palisade → watchtower; stone walls to castle → border fort; star fort and beyond → heavy defences
  if (walls >= 5) add('exp_07_strategic_hubs', 'heavy_defense', has(...WALLS, 'radar_station'));
  else if (walls >= 2) add('exp_03_forts_infra', 'border_fort', has(...WALLS, 'radar_station'));
  else if (walls >= 1 || b.has('radar_station')) add('exp_03_forts_infra', 'watchtower', has(...WALLS, 'radar_station'));
  if (ctx.wonder) add('exp_07_strategic_hubs', 'great_wonder');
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
  if (b.has('lumber_camp')) add(late ? 'exp_02_improvements_late' : 'exp_01_improvements_early', late ? 'lumber_late' : 'lumber_early', ['lumber_camp']);
  if (b.has('quarry')) add('exp_01_improvements_early', 'quarry_early', ['quarry']);
  if (b.has('cathedral') || b.has('monastery') || b.has('university')) add('exp_08_era_civic_econ', 'civic_medieval', has('cathedral', 'monastery', 'university', 'library'));
  else if (b.has('temple') || b.has('library') || b.has('shrine')) add('exp_08_era_civic_econ', 'civic_ancient', has('temple', 'shrine', 'library'));
  return out.filter(o => o.img);
}
/** Aircraft over an army or garrison: the most advanced wing it holds, or null. */
export function aircraftSprite(civ, territoryId, units, UNIT_BY_ID) {
  let best = null, rank = -1;
  for (const [u, n] of Object.entries(units || {})) {
    const d = UNIT_BY_ID[u]; if (!d?.air || !(n > 0)) continue;
    const r = /starfighter|orbital|battlestation/.test(u) ? 3 : /jet|drone/.test(u) ? 2 : d.bomber ? 1 : 0;
    if (r > rank) { rank = r; best = d; }
  }
  if (!best) return null;
  const type = rank === 3 ? 'air_future_orbital' : rank === 2 ? 'air_modern_jet' : rank === 1 ? 'air_ww2_bomber' : 'air_ww2_fighter';
  return sprite('exp_05_air_orbital', artCulture(civ, territoryId), type);
}
/** Supply train behind an army that carries support companies (engineers, surgeons, machine-guns…). */
export function supplySprite(civ, territoryId) { return sprite('exp_09_nodes_support', artCulture(civ, territoryId), 'supply_engineers'); }
/** Battle fought here this turn. */
export function battleSprite(civ, territoryId) { return sprite('exp_06_damage_siege', artCulture(civ, territoryId), 'battle_clash'); }
/** A bridge where a road crosses a river; an undeveloped deposit. */
export function bridgeSprite(civ, territoryId) { return sprite('exp_03_forts_infra', artCulture(civ, territoryId), 'bridge'); }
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
/** A round, framed icon cut from the sprite art: what the thing looks like, readable from a distance. */
export function medallion(img, r, ring = '#e6c26e', capital = false) {
  const R = Math.max(4, Math.round(r)), dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const key = `${img.spriteKey}|${ring}|${R}|${capital ? 1 : 0}|${dpr}`;
  let c = MEDALS.get(key); if (c) return c;
  if (MEDALS.size > 1500) MEDALS.clear();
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
  MEDALS.set(key, c);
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
