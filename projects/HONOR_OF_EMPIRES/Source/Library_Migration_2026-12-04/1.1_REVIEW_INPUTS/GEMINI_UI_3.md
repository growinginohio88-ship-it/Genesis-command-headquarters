# Gemini Source Review — UI 3

Contains the remaining `src/ui/` JavaScript and CSS files, split into smaller documents to avoid truncation.

**Source snapshot:** Honor of Empires 1.1 readable source export.

**Important:** Files are reproduced verbatim inside fenced code blocks. Review the code as supplied; do not infer omitted files.

---

## FILE 01/12 — `src/ui/art.js`

```js
import { unitRankBadgeSvg, weaponArmorBadgesSvg } from './rank_badges.js';
import { forgedPortraitFor, uniquePlateStyle } from './portrait_forge.js';
import { CULTURAL_PILLARS } from '../data/cultural_pillars.js';
export { forgedPortraitFor, uniquePlateStyle };
import { rankInfo, EQUIP_TIERS } from '../sim/military_xp.js';
/**
 * Honor of Empires — Visual Asset Resolver & Procedural Historical Flag Engine (Core Build 0.23).
 * Provides:
 *   - Procedural cloth-textured historical SVG flags for all 255 ROSTER nations + dynamic AI/player civs
 *   - Great People oil portraits mapped by trait, culture, and historical identity
 *   - Cultural unit & naval recruitment card art (RTW-style)
 *   - Strategic map 3D miniature ship sprites (cached HTMLImageElement for MapView canvas)
 *   - Technology square icons across all 6 tech lanes & eras (HOI-style)
 *   - Province building & wonder card illustrations
 *   - Nation/People selection cultural collage dossiers
 */
import { ROSTER } from '../data/roster.js';
import { TRANSFORMATION_BY_ID } from '../data/transformations.js';

const A = './src/assets/';

/* ── Roster lookup by id or lowercase name ── */
const ROSTER_BY_ID = new Map();
const ROSTER_BY_NAME = new Map();
for (const r of ROSTER) {
  if (r.id) ROSTER_BY_ID.set(r.id, r);
  if (r.rosterId) ROSTER_BY_ID.set(r.rosterId, r);
  if (r.name) ROSTER_BY_NAME.set(r.name.toLowerCase(), r);
}

function hashStr(s) {
  let h = 2166136261;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function colorToCss(c, fallback = '#7a2222') {
  if (!c) return fallback;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return `hsl(${c[0]} ${c[1]}% ${Math.max(18, Math.min(62, c[2]))}%)`;
  return fallback;
}

function pickPalette(flagText, baseCss, seed) {
  const f = (flagText || '').toLowerCase();
  let bg = baseCss;
  let fg = '#f2d06b';
  let acc = '#ffffff';

  if (/\bcrimson\b|\bscarlet\b|\bred\b|\bmaroon\b/.test(f)) {
    bg = /\bdark\b|\bdeep\b|\bmaroon\b/.test(f) ? '#6e161d' : '#9c1c22';
    fg = /\bwhite\b|\bsilver\b/.test(f) ? '#f4f1e6' : '#ecc65c';
  } else if (/\bnavy\b|\broyal blue\b|\bblue\b|\bazure\b|\bslate\b/.test(f)) {
    bg = /\bslate\b/.test(f) ? '#2f4b63' : /\broyal\b|\bazure\b/.test(f) ? '#183c78' : '#162d54';
    fg = /\bgold\b|\byellow\b/.test(f) ? '#f0c854' : '#f4f1e6';
  } else if (/\bgreen\b|\bemerald\b|\bolive\b/.test(f)) {
    bg = /\bolive\b/.test(f) ? '#4b5a2a' : '#1b5838';
    fg = /\bgold\b|\byellow\b/.test(f) ? '#f0c854' : '#f4f1e6';
  } else if (/\bgold\b|\byellow\b|\bochre\b|\bsaffron\b/.test(f)) {
    bg = '#cfa028';
    fg = /\bblack\b/.test(f) ? '#171717' : /\bred\b|\bcrimson\b/.test(f) ? '#981b1e' : '#1b3c73';
  } else if (/\bwhite\b|\bivory\b|\bcream\b/.test(f)) {
    bg = '#eae3d2';
    fg = /\bred\b|\bcrimson\b/.test(f) ? '#a61c22' : /\bblue\b/.test(f) ? '#183d7a' : '#1a1a1a';
  } else if (/\bblack\b|\bsable\b|\bcharcoal\b/.test(f)) {
    bg = '#1c1d22';
    fg = /\bgold\b|\byellow\b/.test(f) ? '#ebb946' : '#e8e2d5';
  } else if (/\bpurple\b|\btyrian\b|\bviolet\b/.test(f)) {
    bg = '#4f1e59';
    fg = '#f2ca58';
  }
  if (/\bwhite\b|\bsilver\b/.test(f) && fg !== '#f4f1e6') acc = '#f4f1e6';
  else if (/\bgold\b|\byellow\b/.test(f)) acc = '#f0c854';
  else if (/\bred\b|\bcrimson\b/.test(f)) acc = '#a81e24';
  else acc = seed % 2 ? '#f0c854' : '#efe9da';
  return { bg, fg, acc };
}

/**
 * Generates an inline historical cloth-textured SVG flag for a civ, roster entry, or transformation node.
 */
export function flagSvg(entity, size = 'sm') {
  if (!entity) return '';
  const node = entity.nodeId ? TRANSFORMATION_BY_ID[entity.nodeId] : null;
  const roster =
    ROSTER_BY_ID.get(entity.rosterId) ||
    ROSTER_BY_ID.get(entity.id) ||
    ROSTER_BY_NAME.get((entity.displayName || entity.name || '').toLowerCase()) ||
    (node && ROSTER_BY_NAME.get((node.name || '').toLowerCase())) ||
    null;

  const flagText = entity.flag || entity.flagDescription || node?.flag || roster?.flag || '';
  const name = entity.displayName || entity.name || roster?.name || 'Realm';
  const seed = hashStr(name + '|' + flagText);
  const baseCss = colorToCss(entity.color || node?.color || roster?.color, '#7d2024');
  const { bg, fg, acc } = pickPalette(flagText, baseCss, seed);
  const f = (flagText + ' ' + name).toLowerCase();

  let field = `<rect width="36" height="24" fill="${bg}"/>`;
  // Background divisions (tricolours, bicolours, bands, cantons)
  if (/tricolou?r|three stripes|three bands/.test(f)) {
    const c1 = /black/.test(f) ? '#1b1c20' : /blue/.test(f) ? '#183d7a' : /green/.test(f) ? '#1c633b' : bg;
    const c2 = /white/.test(f) ? '#efeae0' : /gold|yellow/.test(f) ? '#e5b93d' : acc;
    const c3 = /red|crimson/.test(f) ? '#a61c22' : /orange/.test(f) ? '#c9621d' : fg;
    if (/horizontal|black-white-red|german|russia|austria|hungary|netherlands|iran|egypt/.test(f)) {
      field = `<rect width="36" height="8" fill="${c1}"/><rect y="8" width="36" height="8" fill="${c2}"/><rect y="16" width="36" height="8" fill="${c3}"/>`;
    } else {
      field = `<rect width="12" height="24" fill="${c1}"/><rect x="12" width="12" height="24" fill="${c2}"/><rect x="24" width="12" height="24" fill="${c3}"/>`;
    }
  } else if (/stripes|bars|united states|american/.test(f)) {
    field = `<rect width="36" height="24" fill="#a81e24"/>` +
      [3, 9, 15, 21].map(y => `<rect y="${y}" width="36" height="3" fill="#efeae0"/>`).join('') +
      `<rect width="15" height="12" fill="#183668"/><circle cx="7.5" cy="6" r="2.2" fill="#efeae0"/>`;
  } else if (/saltire|burgundy|x-cross|diagonal cross|scotland/.test(f)) {
    field = `<rect width="36" height="24" fill="${bg}"/><path d="M0,0 L36,24 M36,0 L0,24" stroke="${fg}" stroke-width="4.2"/>`;
  } else if (/nordic|scandinav|swed|denmark|norway|finland/.test(f)) {
    field = `<rect width="36" height="24" fill="${bg}"/><rect x="11" width="4.5" height="24" fill="${fg}"/><rect y="9.8" width="36" height="4.5" fill="${fg}"/>`;
  } else if (/cross|england|crusad|templar|st\. george|swiss|greek|byzant/.test(f) && !/double-headed/.test(f)) {
    field = `<rect width="36" height="24" fill="${bg}"/><rect x="15.5" width="5" height="24" fill="${fg}"/><rect y="9.5" width="36" height="5" fill="${fg}"/>`;
  } else if (/quarter|halved|bicolou?r|two-tone/.test(f)) {
    field = `<rect width="18" height="24" fill="${bg}"/><rect x="18" width="18" height="24" fill="${acc}"/>`;
  } else if (/border|frame/.test(f)) {
    field = `<rect width="36" height="24" fill="${bg}"/><rect x="2.5" y="2.5" width="31" height="19" fill="none" stroke="${fg}" stroke-width="1.4"/>`;
  }

  // Central heraldic charge
  let charge = '';
  if (/double-headed|byzant|habsburg|holy roman|russia|serbia|albania/.test(f)) {
    charge = `<g fill="${fg}" stroke="rgba(0,0,0,.35)" stroke-width=".4"><path d="M18 5 L20.5 7 L19.5 10 L26 8.5 L24.5 13 L21 13.5 L23.5 18 L18 16.5 L12.5 18 L15 13.5 L11.5 13 L10 8.5 L16.5 10 L15.5 7 Z"/><circle cx="15.5" cy="7.2" r="1.5"/><circle cx="20.5" cy="7.2" r="1.5"/></g>`;
  } else if (/eagle|aquila|roman|spqr|poland|prussia|mexic|aztec|condor|falcon|hawk/.test(f)) {
    charge = `<g fill="${fg}" stroke="rgba(0,0,0,.3)" stroke-width=".4"><path d="M18 5.2 L19.8 7.5 L27.5 8.5 L24 12.2 L20.4 12.4 L22.2 18.2 L18 16.2 L13.8 18.2 L15.6 12.4 L12 12.2 L8.5 8.5 L16.2 7.5 Z"/></g>`;
  } else if (/crescent|ottoman|islam|caliph|mamluk|tunis|alger|pakistan|turk/.test(f)) {
    charge = `<g fill="${fg}"><path d="M19.5 6.5 A5.8 5.8 0 1 0 19.5 17.5 A4.4 4.4 0 1 1 19.5 6.5 Z"/><polygon points="23,9.5 23.8,11.3 25.8,11.3 24.2,12.4 24.8,14.2 23,13.1 21.2,14.2 21.8,12.4 20.2,11.3 22.2,11.3"/></g>`;
  } else if (/dragon|qing|ming|china|chinese|han|tang|song|wales|welsh/.test(f)) {
    charge = `<g fill="none" stroke="${fg}" stroke-width="2.1" stroke-linecap="round"><path d="M10 15 C12 8, 17 8, 18 12 C19 16, 24 15, 26 9"/><circle cx="25.5" cy="8.5" r="1.6" fill="${fg}" stroke="none"/><circle cx="13" cy="9" r="1.1" fill="${acc}" stroke="none"/></g>`;
  } else if (/fleur|france|french|bourbon|frank/.test(f)) {
    charge = `<g fill="${fg}"><path d="M18 5 C19.5 8,19.5 11,18 14 C16.5 11,16.5 8,18 5 Z M14 11 C12 9,11 11,13 13.5 L16 14 L15.5 11.5 Z M22 11 C24 9,25 11,23 13.5 L20 14 L20.5 11.5 Z"/><rect x="13.5" y="14" width="9" height="1.6" rx=".7"/><path d="M18 15.6 L19.6 18.8 L18 18 L16.4 18.8 Z"/></g>`;
  } else if (/lion|venice|venetian|persia|iran|ethiopia|babylon|assyria|england|british/.test(f)) {
    charge = `<g fill="${fg}"><path d="M11 15.5 C12 11,15 9.5,19 10 L23 9 L25 11.5 L23 14 L24.5 17.5 L22 17.5 L20.5 15 L15.5 15 L14 17.5 L11.5 17.5 Z"/><circle cx="22.8" cy="10.2" r="1.8"/></g>`;
  } else if (/sun|chrysanthemum|japan|inca|egypt|pharaoh|solar|disc|ray/.test(f)) {
    charge = `<g fill="${fg}"><circle cx="18" cy="12" r="4.6"/>` +
      [0,45,90,135,180,225,270,315].map(a => `<rect x="17.3" y="4.5" width="1.4" height="2.4" rx=".5" transform="rotate(${a} 18 12)"/>`).join('') + `</g>`;
  } else if (/crown|royal|kingdom|empire|monarch/.test(f)) {
    charge = `<path d="M11 16 L12.5 9 L16 12.5 L18 8 L20 12.5 L23.5 9 L25 16 Z" fill="${fg}" stroke="rgba(0,0,0,.28)" stroke-width=".4"/>`;
  } else if (/star|compass|wheel|chakra|dharma|india|maratha|maurya|gupta/.test(f)) {
    charge = `<polygon points="18,5.5 19.8,10.2 24.8,10.2 20.8,13.2 22.3,18 18,15.1 13.7,18 15.2,13.2 11.2,10.2 16.2,10.2" fill="${fg}"/>`;
  } else if (/ship|galley|anchor|trident|harbor|carthage|phoenic|viking|norse|sea|coastal/.test(f)) {
    charge = `<g fill="${fg}"><path d="M11 14.5 Q18 18.5 25 14.5 L23.5 17 Q18 19.5 12.5 17 Z"/><path d="M18 6 L18 15 M13 13 Q18 8 23 13 Z"/></g>`;
  } else if (/tree|cedar|leaf|oak|woodland|forest|laurel/.test(f)) {
    charge = `<g fill="${fg}"><polygon points="18,5.5 12.5,14.5 23.5,14.5"/><rect x="16.8" y="14.5" width="2.4" height="3.8"/></g>`;
  } else if (/mountain|peak|hill|fort|tower|castle/.test(f)) {
    charge = `<path d="M9.5 17.5 L15.5 8 L19 13 L21.5 9.5 L26.5 17.5 Z" fill="${fg}"/>`;
  } else if (!/tricolou?r|stripes|saltire|cross|nordic/.test(f)) {
    // Deterministic clean geometric heraldry fallback (chevron, lozenge, roundel, or shield)
    const m = seed % 4;
    if (m === 0) charge = `<polygon points="18,6 24,12 18,18 12,12" fill="${fg}" stroke="rgba(0,0,0,.25)" stroke-width=".4"/>`;
    else if (m === 1) charge = `<path d="M13 7 H23 V13 C23 16 20.8 18 18 19 C15.2 18 13 16 13 13 Z" fill="${fg}" stroke="rgba(0,0,0,.28)" stroke-width=".4"/>`;
    else if (m === 2) charge = `<path d="M8 16 L18 7.5 L28 16 L25 16 L18 10.2 L11 16 Z" fill="${fg}"/>`;
    else charge = `<circle cx="18" cy="12" r="4.5" fill="none" stroke="${fg}" stroke-width="2"/><circle cx="18" cy="12" r="1.7" fill="${fg}"/>`;
  }

  const border = `<rect x=".5" y=".5" width="35" height="23" fill="none" stroke="rgba(246,227,161,.42)" stroke-width=".9"/>`;
  return `<span class="hoe-flag ${size}" title="${name.replace(/"/g, '&quot;')}"><svg viewBox="0 0 36 24" aria-hidden="true">${field}${charge}${border}</svg></span>`;
}

/* ── Great People Portraits (18 oil portraits across eras & cultures) ── */
const PORTRAIT_BY_TRAIT = {
  administrator: 'senator',
  scholar: 'scholar',
  tactician: 'strategist',
  unifier: 'queen',
  builder: 'architect',
  horselord: 'khan',
  defender: 'samurai',
  merchant: 'merchant_prince',
  agrarian: 'ruler',
  zealot: 'philosopher',
};
const ALL_PORTRAITS = [
  'senator', 'scholar', 'strategist', 'queen', 'architect', 'khan', 'samurai', 'admiral', 'ruler',
  'pharaoh', 'jarl', 'philosopher', 'maharaja', 'merchant_prince', 'field_marshal', 'scientist', 'statesman', 'space_commander'
];

const CULTURE_POOLS = {
  nile: ['pharaoh', 'desert_queen', 'african_queen', 'scholar', 'african_general'],
  african: ['african_king', 'african_queen', 'african_general', 'pharaoh', 'desert_queen'],
  mesoamerican: ['meso_emperor', 'aztec_priestess', 'andean_noble'],
  andean: ['andean_noble', 'meso_emperor', 'aztec_priestess'],
  sinitic: ['chinese_emperor', 'chinese_scholar', 'east_asian_empress', 'strategist'],
  east_asian: ['samurai', 'east_asian_empress', 'chinese_scholar', 'chinese_emperor'],
  indic: ['maharaja', 'indian_rani', 'indian_sage'],
  middle_east: ['persian_shah', 'arab_general', 'desert_queen', 'scholar'],
  steppe: ['khan', 'arab_general', 'strategist'],
  nordic: ['jarl', 'shieldmaiden', 'ruler', 'admiral'],
  mediterranean: ['senator', 'philosopher', 'strategist', 'merchant_prince', 'architect', 'queen'],
  european: ['ruler', 'queen', 'merchant_prince', 'architect', 'admiral', 'statesman', 'field_marshal'],
  modern: ['statesman', 'field_marshal', 'scientist', 'admiral', 'queen'],
  future: ['space_commander', 'scientist', 'statesman', 'admiral'],
};

function culturePoolKey(civ) {
  const c = (civ?.cultureId || '').toLowerCase();
  const nm = `${civ?.displayName || ''} ${civ?.people || ''} ${civ?.cultureGroup || ''}`.toLowerCase();
  if (c === 'nile' || /egypt|nubia|kush|nile/.test(nm)) return 'nile';
  if (/mali|songhai|ethiop|aksum|kongo|yoruba|benin|zulu|ghana|african|sahara/.test(nm)) return 'african';
  if (c === 'mesoamerican' || /maya|aztec|mexica|olmec|mesoamerican/.test(nm)) return 'mesoamerican';
  if (c === 'andean' || /inca|andean|quechua|tawantinsuyu|chavin/.test(nm)) return 'andean';
  if (c === 'sinitic' || /china|chinese|han|tang|ming|qing|zhou|sino/.test(nm)) return 'sinitic';
  if (c === 'east_asian' || /japan|yamato|edo|korea|joseon|viet/.test(nm)) return 'east_asian';
  if (c === 'indic' || /india|maurya|gupta|mughal|vedic|bharat|bengal|hindu/.test(nm)) return 'indic';
  if (['mesopotamian', 'levantine', 'iranian', 'berber'].includes(c) || /persia|iran|arab|ottoman|babylon|sumer|assyria|islam|caliph/.test(nm)) return 'middle_east';
  if (c === 'steppe' || /mongol|steppe|turk|scyth|horde|kazakh/.test(nm)) return 'steppe';
  if (c === 'germanic' || /norse|viking|nordic|swed|norway|denmark|arctic|inuit/.test(nm)) return 'nordic';
  if (c === 'italic' || c === 'aegean' || /rome|roman|greece|athen|sparta|carthage|phoenic/.test(nm)) return 'mediterranean';
  return 'european';
}

export function portraitArt(gp, civ) {
  if (!gp) return `${A}portraits/woodland_01.webp`;
  return forgedPortraitFor(gp, civ).src;
}

/* ── Cultural Unit & Ship Recruitment Card Art ── */
/* ── Core Build 0.36 (merge): dedicated illustrated cards for 47 units and 7 ships (Gemini round 3). An exact unit id
 *    gets its own card; every other unit keeps the archetype art chosen below. ── */
const UNIT_CARDS = new Set(["aa_battery", "anti_tank_battalion", "artillery_corps", "assault_walker", "atgm_team", "attack_helicopter", "catapult", "cavalry_division", "chariots", "composite_archers", "crossbowmen", "cuirassiers", "dragoons", "drone_swarm", "engineer_battalion", "field_surgeons", "fighter_wing", "horsemen", "hover_tank", "levy", "longbowmen", "machine_gun_company", "mech_infantry", "medical_corps", "men_at_arms", "militia", "motorised_infantry", "nanite_medics", "orbital_battlestation", "pike_and_shot", "pikemen", "plasma_artillery", "point_defense", "railgun_at", "recon_battalion", "rifle_division", "sam_battery", "shield_projector", "siege_engineers", "sp_artillery", "spearmen", "special_forces", "starfighter_wing", "strategic_bomber", "swordsmen", "trebuchet", "warriors"]);
const SHIP_CARDS = new Set(["battleship", "cog", "laser_frigate", "missile_cruiser", "railgun_cruiser", "submarine", "void_dreadnought"]);
export function shipCardArt(unit) {
  if (SHIP_CARDS.has(unit?.id)) return `${A}cards/ships/${unit.id}.webp`;
  const id = (unit?.id || '').toLowerCase();
  const era = (unit?.era || '').toLowerCase();
  if (/void|orbital|plasma|star|grav|aether|antimatter|battlecruiser_f|solar/.test(id) || era === 'future') return `${A}ships/void_cruiser.webp`;
  if (/carrier|amphib|supercarrier/.test(id)) return `${A}ships/carrier.webp`;
  if (/sub|u_boat|boomer|undersea/.test(id)) return `${A}ships/submarine.webp`;
  if (/stealth|aegis|missile|modern|corvette|littoral|destroyer_m/.test(id) || era === 'modern') return `${A}ships/destroyer.webp`;
  if (/dreadnought|battleship|battlecruiser|cruiser|destroyer/.test(id)) return `${A}ships/dreadnought.webp`;
  if (/ironclad|monitor|steam|gunboat/.test(id) || era === 'industrial') return `${A}ships/ironclad.webp`;
  if (/galleon|frigate|ship_of_the_line|man_of_war|line|sloop/.test(id)) return `${A}ships/man_of_war.webp`;
  if (/caravel|carrack|explorer|xebec|junk/.test(id) || era === 'renaissance') return `${A}ships/caravel.webp`;
  if (/cog|dhow|longship|hulk|dromon|fuste/.test(id) || era === 'medieval') return `${A}ships/cog.webp`;
  return `${A}ships/trireme.webp`;
}

export function unitCardArt(unit, civ, uniqueUnit) {
  if (!unit) return `${A}units/legionary.webp`;
  if (UNIT_CARDS.has(unit.id)) return `${A}cards/units/${unit.id}.webp`;
  if (SHIP_CARDS.has(unit.id)) return `${A}cards/ships/${unit.id}.webp`;
  if (unit.naval) return shipCardArt(unit);
  const id = (unit.id || '').toLowerCase();
  const era = (unit.era || '').toLowerCase();
  const role = unit.role || 'inf';
  const cult = (civ?.cultureId || '').toLowerCase();
  const people = (civ?.people || '').toLowerCase();
  const name = ((uniqueUnit?.name || '') + ' ' + (civ?.displayName || '')).toLowerCase();

  // Support & specialized unit overrides (all eras)
  if (/hospital|medic|surgeon|ambulance|healer/.test(id)) return `${A}units/field_hospital.webp`;
  if (/nanite_medic|med_pod|repair_drone/.test(id)) return `${A}units/repair_drone.webp`;
  if (/supply|logistics|quartermaster|ox_supply|baggage|tether/.test(id)) return `${A}units/supply_train.webp`;
  if (/engineer|sapper|pioneer|bridg/.test(id)) return `${A}units/engineers.webp`;
  if (/command|hq|ew_|cyber|psyops|signals|sat_uplink|awacs|neural_command/.test(id)) return `${A}units/command_hq.webp`;
  if (/sam|anti_air|flak|counter_battery|shield_proj/.test(id)) return `${A}units/sam_battery.webp`;
  if (/sniper|commando|special_forces|recon|ranger|scout_m/.test(id)) return `${A}units/sniper.webp`;
  if (/mlrs|rocket|missile_art/.test(id)) return `${A}units/mlrs.webp`;
  if (/ifv|apc|mechanized|motorised|armored_car|halftrack/.test(id)) return `${A}units/ifv.webp`;

  // Future / orbital / strider / drone overrides
  if (/drone|ucav/.test(id)) return `${A}units/drone.webp`;
  if (/drop|orbital_troop|orbital_drop/.test(id)) return `${A}units/drop_pod.webp`;
  if (/walker|strider|mech|titan/.test(id)) return `${A}units/siege_strider.webp`;
  if (/hover|grav/.test(id)) return `${A}units/grav_tank.webp`;
  if (unit.air && (era === 'future' || /starfighter|orbital|plasma|exo/.test(id))) return `${A}units/exo_fighter.webp`;
  if (era === 'future' || /exo|powered|cyber|orbital|void|plasma|aether/.test(id + ' ' + name)) return `${A}units/exo_trooper.webp`;

  // Air overrides across eras
  if (/heli|gunship|chopper/.test(id)) return `${A}units/helicopter.webp`;
  if (unit.bomber || /bomber/.test(id)) return `${A}units/bomber.webp`;
  if (unit.air && (era === 'industrial' || /biplane|triplane|zeppelin|balloon/.test(id))) return `${A}units/biplane.webp`;
  if (unit.air || /plane|fighter|jet|air|stealth/.test(id)) return `${A}units/jet_fighter.webp`;

  // Ground archetypes across eras (Build 2.9: zero bloated catch-all fallbacks)
  if (/plasma_art|antimatter_siege|mass_driver/.test(id)) return `${A}units/plasma_arty.webp`;
  if (/railgun|laser_ciws/.test(id)) return `${A}units/railgun_team.webp`;
  if (/cyber|neural_commando|stealth_inf/.test(id)) return `${A}units/cyber_ops.webp`;
  if (/paratroop|airborne/.test(id)) return `${A}units/paratroopers.webp`;
  if (/marine|amphib/.test(id)) return `${A}units/marines.webp`;
  if (/atgm|anti_tank|bazooka|manpads/.test(id)) return `${A}units/atgm.webp`;
  if (/machine_gun|mortar_comp|flamethrower/.test(id)) return `${A}units/mg_team.webp`;
  if (/banner|standard|drum_fife|war_horn|shaman|priest/.test(id)) return `${A}units/bannermen.webp`;
  if (/chariot/.test(id)) return `${A}units/chariot.webp`;
  if (/trebuchet|catapult|onager|ballista|ram|bombard/.test(id)) return `${A}units/trebuchet.webp`;
  if (/howitzer|field_gun|artillery_m|sp_howitzer|railway_siege|horse_art/.test(id)) return `${A}units/howitzer.webp`;
  if (/trench|doughboy|rifle_inf|shock_troop|stormtroop|breech/.test(id) || (era === 'industrial' && role === 'inf')) return `${A}units/trench_inf.webp`;
  if (era === 'modern' && role === 'inf') return `${A}units/modern_inf.webp`;
  if (/cuirassier|dragoon|lancer|hussar|carabinier/.test(id)) return `${A}units/cuirassiers.webp`;
  if (/horsemen|light_cav|scout_cav|outrider|raider_cav/.test(id) || (['ancient', 'bronze'].includes(era) && unit.mounted)) return `${A}units/horsemen.webp`;
  if (/grenadier|line_inf|fusilier|redcoat|musket|voltigeur/.test(id)) return `${A}units/grenadiers.webp`;
  if (/pike_and_shot|tercio|arquebus|matchlock/.test(id)) return `${A}units/pike_and_shot.webp`;
  if (/crossbow|arbalest|pavise/.test(id)) return `${A}units/crossbowmen.webp`;
  if (/men_at_arms|halberd|billmen|foot_knight|dismounted/.test(id) || (era === 'medieval' && role === 'inf')) return `${A}units/men_at_arms.webp`;
  if (/clubmen|militia|levy|tribal|warriors|skirmish/.test(id) || (era === 'ancient' && role === 'inf')) return `${A}units/clubmen.webp`;
  if (/swordsmen|gladiator|falcata|khopesh/.test(id) || (era === 'bronze' && role === 'inf')) return `${A}units/swordsmen.webp`;
  if (/spear|phalanx|pikeman/.test(id)) return `${A}units/spearmen.webp`;
  if (/archer|bow|sling/.test(id) && !/horse|mounted/.test(id)) return `${A}units/archer.webp`;
  if (role === 'armor' || role === 'at' || /tank|panzer|armour|armor|anti_tank/.test(id)) {
    return `${A}units/tank.webp`;
  }
  // War elephants
  if (role === 'elephant' || /elephant|mahout|carthag|indic/.test(id + ' ' + name) || (cult === 'indic' && role === 'cav')) {
    return `${A}units/war_elephant.webp`;
  }
  // Siege & artillery
  if (role === 'siege' || role === 'art' || /catapult|trebuchet|cannon|artillery|ram|howitzer|mortar/.test(id)) {
    return `${A}units/siege_cannon.webp`;
  }
  // Early gunpowder / Napoleonic line infantry
  if (/musket|rifle|arquebus|line_inf|grenadier|fusilier|redcoat|carolean/.test(id + ' ' + name) ||
      (['industrial', 'world_wars'].includes(era) && (role === 'inf' || role === 'spear' || role === 'ranged'))) {
    return `${A}units/line_infantry.webp`;
  }

  // Cultural & unique unit matching (12 distinct warrior styles)
  if (/hussar|winged|poland|polish|lithuan|cossack|dragoon/.test(name)) {
    return `${A}units/winged_hussar.webp`;
  }
  if (/samurai|japan|edo|ashigaru|shogun/.test(name) || cult === 'east_asian') {
    return `${A}units/samurai.webp`;
  }
  if (/ming|qing|han|tang|song|china|chinese|halberd|cho_ko_nu|palace_guard/.test(name) || cult === 'sinitic') {
    return `${A}units/ming_guard.webp`;
  }
  if (/hoplite|sparta|phalanx|greek|athen|macedon|mycenae/.test(name) || cult === 'aegean' || (cult === 'anatolian' && role === 'spear')) {
    return `${A}units/hoplite.webp`;
  }
  if (/viking|norse|huscarl|berserk|varangian|dane|swed|norway/.test(name) || cult === 'germanic' || people.includes('arctic')) {
    return `${A}units/viking.webp`;
  }
  if (/celt|gaul|highland|pict|boudica|woad|claymore|scot|irish/.test(name) || cult === 'celtic' || (people.includes('woodland') && role === 'inf')) {
    return `${A}units/celt.webp`;
  }
  if (/nubia|kush|egypt|medjay|pharaoh|nile|ethiop|aksum/.test(name) || cult === 'nile' || (role === 'ranged' && ['nile', 'mesopotamian', 'levantine', 'berber'].includes(cult))) {
    return `${A}units/nubian_archer.webp`;
  }
  if (/mamluk|arab|ottoman|persia|saracen|janissary|desert|babylon|sumer|carthage/.test(name) ||
      ['mesopotamian', 'levantine', 'iranian', 'berber'].includes(cult) || people.includes('desert')) {
    return `${A}units/mamluk.webp`;
  }
  if (/mongol|hun|scyth|turk|steppe|nomad|horse_archer/.test(name) || role === 'lightcav' || cult === 'steppe') {
    return `${A}units/horse_archer.webp`;
  }
  if (/aztec|maya|inca|jaguar|eagle_warrior|meso|andean|american|woodland/.test(name) ||
      ['mesoamerican', 'andean', 'american', 'bantu', 'austronesian', 'oceanian'].includes(cult)) {
    return `${A}units/jaguar.webp`;
  }
  if (role === 'cav' || /knight|cavalry|lancer|cataphract|paladin|chivalry/.test(id + ' ' + name)) {
    return `${A}units/knight.webp`;
  }
  if (['italic', 'anatolian', 'iberian', 'balkan'].includes(cult) || /roman|legion|byzant/.test(name)) {
    return `${A}units/legionary.webp`;
  }
  if (role === 'ranged') return `${A}units/nubian_archer.webp`;
  return `${A}units/legionary.webp`;
}

/* ── Strategic Map 3D Ship Models (cached for Canvas2D MapView) ── */
const MAP_SHIP_CACHE = new Map();

export function mapShipSrc(army, eraId) {
  const keys = Object.keys(army?.units || {}).join(' ').toLowerCase();
  if (/ironclad|destroyer|battleship|cruiser|dreadnought|carrier|sub|nuclear/.test(keys) || ['industrial', 'world_wars', 'modern', 'future'].includes(eraId)) {
    return `${A}map_ships/ironclad.png`;
  }
  if (/frigate|man_of_war|ship_of_the_line|galleon/.test(keys)) return `${A}map_ships/frigate.png`;
  if (/caravel|carrack|explorer/.test(keys) || eraId === 'renaissance') return `${A}map_ships/caravel.png`;
  if (/cog|longship|dhow/.test(keys) || eraId === 'medieval') return `${A}map_ships/cog.png`;
  if (/trade|merchant|transport/.test(keys)) return `${A}map_ships/merchant.png`;
  return `${A}map_ships/galley.png`;
}

export function getMapShipImage(src, onLoad) {
  let rec = MAP_SHIP_CACHE.get(src);
  if (!rec) {
    const img = new Image();
    rec = { img, ready: false };
    img.onload = () => { rec.ready = true; onLoad?.(); };
    img.src = src;
    MAP_SHIP_CACHE.set(src, rec);
  }
  return rec.ready ? rec.img : null;
}

/* ── Technology Square Icons ── */
export function techSquareArt(tech) {
  if (!tech) return `${A}tech/aqueduct.webp`;
  const s = ((tech.id || '') + ' ' + (tech.name || '')).toLowerCase();
  if (/dyson|antimatter|vacuum|singularity|post_scarc/.test(s)) return `${A}tech/dyson.webp`;
  if (/station|lunar|mars|terraform|ark|colony_f|cosmic|hyperspace/.test(s)) return `${A}tech/station_tech.webp`;
  if (/shield|containment|nanite|immune|cloak|stealth/.test(s)) return `${A}tech/shield_tech.webp`;
  if (/orbit|space|rocket|satellite|starfighter|void|fusion_drive/.test(s)) return `${A}tech/orbital.webp`;
  if (/nuclear|atomic|fission|fusion|uranium|plasma|laser|railgun/.test(s)) return `${A}tech/nuclear.webp`;
  if (/radar|sonar|sensor|missile|guided|ew_/.test(s)) return `${A}tech/radar.webp`;
  if (/aviat|flight|aircraft|jet|aero|heli|drone|bombing/.test(s)) return `${A}tech/aviation.webp`;
  if (/computer|internet|digital|neural|quantum|ai|cyber|electron|radio|media|telev/.test(s)) return `${A}tech/electricity.webp`;
  if (/telegraph|signal|communic/.test(s)) return `${A}tech/telegraph.webp`;
  if (/industr|factory|mass_prod|assembl|automat|machin/.test(s)) return `${A}tech/industry.webp`;
  if (/rail|steam|locomot|combustion|motor|tank|mechan/.test(s)) return `${A}tech/railways.webp`;
  if (/steel|bessemer|smelt|blast|coal|metallurg/.test(s)) return `${A}tech/steel.webp`;
  if (/gunpowder|musket|cannon|rifle|artiller|explos|firearm|machine_gun/.test(s)) return `${A}tech/gunpowder.webp`;
  if (/galleon|ocean_nav|caravel|shipbuild|dreadnought|submar|carrier/.test(s)) return `${A}tech/galleon_tech.webp`;
  if (/compass|cartograph|map/.test(s)) return `${A}tech/compass.webp`;
  if (/print|press|free_press|pamphlet/.test(s)) return `${A}tech/printing.webp`;
  if (/astronom|optic|telescop|scien|mathem|calen|physics|chemist|logic|empiric|algebr/.test(s)) return `${A}tech/astronomy.webp`;
  if (/siege|catapult|trebuchet|ballist|sapp/.test(s)) return `${A}tech/siege.webp`;
  if (/castle|fortif|bastion|wall|citadel|trench|bunker/.test(s)) return `${A}tech/fortification.webp`;
  if (/horse|stirrup|chariot|cavalr|saddle|feudal|chivalr|mounted|knight/.test(s)) return `${A}tech/stirrups.webp`;
  if (/potter|kiln|ceramic/.test(s)) return `${A}tech/pottery.webp`;
  if (/mason|quarry|stone|brick|timber|gothic|architect|construct/.test(s)) return `${A}tech/masonry.webp`;
  if (/agricult|plough|crop|irrigat|seed|forag|farm|fertil|enclos|mill|food|husband|fishing/.test(s)) return `${A}tech/agriculture.webp`;
  if (/archer|bow|sling|crossbow/.test(s)) return `${A}tech/archery.webp`;
  if (/bronze|copper|tin|mining|forge|smith|anvil/.test(s)) return `${A}tech/bronze.webp`;
  if (/wheel|road|wagon|cart/.test(s)) return `${A}tech/wheel.webp`;
  if (/sail|navig|ship|naval|harbor|maritim|reed_boat|raft/.test(s)) return `${A}tech/navigation.webp`;
  if (/bank|currenc|coin|trade|guild|mercanti|market|econom|tax|credit|account|stock|finance|global/.test(s)) return `${A}tech/banking.webp`;
  if (/polythe|mystic|relig|temple|canon|church|pilgrim|totem|burial|theolog|monast/.test(s)) return `${A}tech/religion.webp`;
  if (/writing|scribe|cuneiform|record|scroll|law|code|statecraft|philosoph|bureau|democrac|diplom|envoy|rhetoric|census|education|school|welfare|social/.test(s)) return `${A}tech/writing.webp`;
  if (/iron|sword|weapon|armor|spear|warfare|tactic|military|drill|legion|phalanx|conscript|special_op/.test(s)) return `${A}tech/metallurgy.webp`;
  if (/aqueduct|sanit|medicin|antibiot|hospit|water_power|engineer/.test(s)) return `${A}tech/aqueduct.webp`;

  // Era- & branch-aware fallback across all 32 painted plates
  switch (tech.branch) {
    case 'economy': return ['ancient', 'bronze'].includes(tech.era) ? `${A}tech/agriculture.webp` : `${A}tech/banking.webp`;
    case 'industry': return ['future'].includes(tech.era) ? `${A}tech/station_tech.webp` : ['industrial', 'modern'].includes(tech.era) ? `${A}tech/industry.webp` : `${A}tech/masonry.webp`;
    case 'science': return ['future'].includes(tech.era) ? `${A}tech/dyson.webp` : ['modern'].includes(tech.era) ? `${A}tech/electricity.webp` : ['ancient', 'bronze'].includes(tech.era) ? `${A}tech/writing.webp` : `${A}tech/astronomy.webp`;
    case 'military': return ['future'].includes(tech.era) ? `${A}tech/shield_tech.webp` : ['modern'].includes(tech.era) ? `${A}tech/radar.webp` : ['renaissance', 'industrial'].includes(tech.era) ? `${A}tech/gunpowder.webp` : `${A}tech/metallurgy.webp`;
    case 'naval': return ['future'].includes(tech.era) ? `${A}tech/orbital.webp` : ['modern', 'industrial'].includes(tech.era) ? `${A}tech/aviation.webp` : ['renaissance'].includes(tech.era) ? `${A}tech/galleon_tech.webp` : `${A}tech/navigation.webp`;
    case 'culture': return ['ancient', 'bronze', 'medieval'].includes(tech.era) ? `${A}tech/religion.webp` : `${A}tech/printing.webp`;
    default: return `${A}tech/aqueduct.webp`;
  }
}

/* ── Province Building Cards ── */
export function buildingCardArt(b) {
  const s = ((b?.id || '') + ' ' + (b?.name || '')).toLowerCase();
  if (/arcology|dome|biosphere|vertical_farm/.test(s)) return `${A}buildings/arcology.webp`;
  if (/shield|orbital_def/.test(s)) return `${A}buildings/shield_gen.webp`;
  if (/launch|spaceport|orbital/.test(s)) return `${A}buildings/launch_pad.webp`;
  if (/nuclear|reactor|fusion|antimatter/.test(s)) return `${A}buildings/nuclear_plant.webp`;
  if (/power|grid|electric/.test(s)) return `${A}buildings/power_grid.webp`;
  if (/radar|intel|listen/.test(s)) return `${A}buildings/radar_station.webp`;
  if (/airfield|airport|hangar/.test(s)) return `${A}buildings/airfield.webp`;
  if (/oil|derrick|refinery|pump/.test(s)) return `${A}buildings/oil_derrick.webp`;
  if (/rail|depot|station/.test(s)) return `${A}buildings/rail_depot.webp`;
  if (/hospital|sanit|clinic|sewer/.test(s)) return `${A}buildings/hospital.webp`;
  if (/war_college|military_acad/.test(s)) return `${A}buildings/war_college.webp`;
  if (/embassy|senate|forum|court|palace|chancer|monument|amphitheatr/.test(s)) return `${A}buildings/embassy.webp`;
  if (/universit|academ|observat|lab/.test(s)) return `${A}buildings/university.webp`;
  if (/librar|school|scriptorium|printing/.test(s)) return `${A}buildings/library.webp`;
  if (/quantum/.test(s)) return `${A}buildings/power_grid.webp`;
  if (/media|broadcast|press/.test(s)) return `${A}buildings/media_network.webp`;
  if (/stock|exchange/.test(s)) return `${A}buildings/stock_exchange.webp`;
  if (/war_foundry|arsenal/.test(s)) return `${A}buildings/war_foundry.webp`;
  if (/proving|training/.test(s)) return `${A}buildings/proving_grounds.webp`;
  if (/armory|smithy|forge|nanoforge/.test(s)) return `${A}buildings/armory.webp`;
  if (/barracks|garrison/.test(s)) return `${A}buildings/barracks.webp`;
  if (/stud_farm|stable/.test(s)) return `${A}buildings/stud_farm.webp`;
  if (/palisade/.test(s)) return `${A}buildings/palisade.webp`;
  if (/stone_wall|fortress_wall|wall/.test(s)) return `${A}buildings/stone_walls.webp`;
  if (/fort|citadel|castle|bunker/.test(s)) return `${A}buildings/citadel.webp`;
  if (/shipyard|drydock|^harbor$|harbor/.test(s) && !/fishing/.test(s)) return `${A}buildings/shipyard.webp`;
  if (/port|dock|lighthouse|fishing/.test(s)) return `${A}buildings/harbor.webp`;
  if (/lumber|sawmill|timber/.test(s)) return `${A}buildings/lumber_camp.webp`;
  if (/quarry|masonry/.test(s)) return `${A}buildings/quarry.webp`;
  if (/mine|shaft|coal|iron/.test(s)) return `${A}buildings/mine.webp`;
  if (/aqueduct/.test(s)) return `${A}buildings/aqueduct.webp`;
  if (/irrigat|canal/.test(s)) return `${A}buildings/irrigation.webp`;
  if (/mill|watermill/.test(s)) return `${A}buildings/watermill.webp`;
  if (/temple|cathedral|mosque|shrine|monast|sanctuary/.test(s)) return `${A}buildings/cathedral.webp`;
  if (/factory|plant|steel|foundry|workshop/.test(s)) return `${A}buildings/factory.webp`;
  if (/market|bazaar|caravan|trade|guild/.test(s)) return `${A}buildings/bazaar.webp`;
  if (/mint|bank|treasur/.test(s)) return `${A}buildings/mint.webp`;
  return `${A}buildings/granary.webp`;
}

/* ── Nation / People Selection Cultural Dossier Collage (RTW / HOI style) ── */
const PEOPLE_DOSSIERS = {
  'Woodland People': {
    subtitle: 'Masters of Forest, Timber & Ambush',
    imgs: [`${A}units/celt.webp`, `${A}units/jaguar.webp`, `${A}buildings/granary.webp`],
    paths: ['Celts', 'Gauls', 'Franks', 'England', 'Maya', 'Iroquois', 'Japan'],
    badges: ['Woodland Home', 'Fast Timber', 'Ambush Tactics'],
  },
  'Mountain People': {
    subtitle: 'Fortress Builders & Highland Warriors',
    imgs: [`${A}units/hoplite.webp`, `${A}buildings/citadel.webp`, `${A}units/legionary.webp`],
    paths: ['Rome', 'Sparta', 'Hittites', 'Persia', 'Inca', 'Ethiopia', 'Scotland'],
    badges: ['Highland Defense', 'Stone & Iron', 'Citadel Lore'],
  },
  'Plains People': {
    subtitle: 'Horse Lords, Breadbaskets & Continental Empires',
    imgs: [`${A}units/horse_archer.webp`, `${A}units/winged_hussar.webp`, `${A}portraits/khan.webp`],
    paths: ['Mongols', 'Scythians', 'Poland', 'Russia', 'China', 'France', 'United States'],
    badges: ['Rapid Growth', 'Cavalry Traditions', 'Open Fronts'],
  },
  'Coastal People': {
    subtitle: 'Navigators, Sea-Traders & Maritime Republics',
    imgs: [`${A}ships/trireme.webp`, `${A}buildings/harbor.webp`, `${A}keyart/citadel.webp`],
    paths: ['Athens', 'Phoenicia', 'Carthage', 'Venice', 'Portugal', 'Britain', 'Netherlands'],
    badges: ['Naval Supremacy', 'Harbor Wealth', 'Overseas Trade'],
  },
  'Desert People': {
    subtitle: 'Oasis Kingdoms, Caravan Routes & Scholars',
    imgs: [`${A}units/nubian_archer.webp`, `${A}units/mamluk.webp`, `${A}portraits/pharaoh.webp`],
    paths: ['Egypt', 'Kush', 'Sumer', 'Babylon', 'Arabia', 'Ottomans', 'Mali'],
    badges: ['Caravan Gold', 'Desert Endurance', 'Ancient Wisdom'],
  },
  'Arctic People': {
    subtitle: 'Hardy Seafarers & Iron-Willed Northerners',
    imgs: [`${A}units/viking.webp`, `${A}portraits/jarl.webp`, `${A}ships/caravel.webp`],
    paths: ['Norse', 'Sweden', 'Norway', 'Novgorod', 'Inuit', 'Finland', 'Canada'],
    badges: ['Winter Attrition', 'Coastal Raiders', 'Unbroken Will'],
  },
};

export function peopleCollageHtml(peopleName) {
  const d = PEOPLE_DOSSIERS[peopleName];
  if (!d) return '';
  return `<div class="cult-collage">
    <div class="cc-strip">
      <div class="cc-frame main"><img src="${d.imgs[0]}" alt=""></div>
      <div class="cc-frame"><img src="${d.imgs[1]}" alt=""></div>
      <div class="cc-frame"><img src="${d.imgs[2]}" alt=""></div>
    </div>
    <div class="cc-meta">
      <div class="cc-sub">${d.subtitle}</div>${(() => { const pil = CULTURAL_PILLARS[peopleName]; return pil ? `<div style="font-size:11px;line-height:1.35;margin:6px 0;padding:6px 8px;background:rgba(0,0,0,0.22);border-radius:6px;border-left:2px solid #d4af37"><div><b>Strength:</b> ${pil.strength}</div><div><b>Unique Build:</b> ${pil.uniqueBuild}</div><div><b>Cultural Uniques:</b> ${pil.uniqueUnits}</div></div>` : ''; })()}
      <div class="cc-badges">${d.badges.map(b => `<span>${b}</span>`).join('')}</div>
      <div class="cc-paths"><b>HISTORIC PATHS:</b> ${d.paths.join(' · ')}</div>
    </div>
  </div>`;
}

/* ── Core Build 0.24: Era, City & Army Visual Helpers ── */
export function eraBannerArt(eraId) {
  switch (eraId) {
    case 'ancient':     return `${A}eras/ancient_bronze.webp`;
    case 'bronze':      return `${A}eras/bronze_age.webp`;
    case 'iron':        return `${A}eras/iron_age.webp`;
    case 'medieval':    return `${A}eras/medieval_renaissance.webp`;
    case 'renaissance': return `${A}eras/renaissance_era.webp`;
    case 'industrial':
    case 'world_wars':  return `${A}eras/industrial_ww2.webp`;
    case 'modern':      return `${A}eras/modern_era.webp`;
    case 'future':      return `${A}eras/future_space.webp`;
    default:
      return `${A}eras/ancient_bronze.webp`;
  }
}

export function cityBannerArt(city, territory) {
  if (city?.buildings?.includes('harbor') || city?.buildings?.includes('shipyard') || territory?.coastal) {
    return `${A}buildings/harbor.webp`;
  }
  if (city?.walls || city?.buildings?.includes('fortress') || city?.buildings?.includes('castle')) {
    return `${A}buildings/citadel.webp`;
  }
  if (city?.buildings?.includes('cathedral') || city?.buildings?.includes('university')) {
    return `${A}buildings/cathedral.webp`;
  }
  if (city?.buildings?.includes('market') || city?.buildings?.includes('bazaar')) {
    return `${A}buildings/bazaar.webp`;
  }
  return `${A}buildings/granary.webp`;
}

export function armyUnitStripHtml(units, civ, unitById, uniqueFn, army = null, menPerUnitFn = null) {
  const entries = Object.entries(units || {}).filter(([, n]) => n > 0);
  if (!entries.length) return '';
  const eqW = army?.equip?.w || 0, eqA = army?.equip?.a || 0;
  const wMeta = EQUIP_TIERS[eqW], aMeta = EQUIP_TIERS[eqA];
  return `<div class="army-strip">` + entries.map(([uid, cnt]) => {
    const u = unitById[uid];
    if (!u) return '';
    const uu = uniqueFn ? uniqueFn(uid) : null;
    const art = unitCardArt(u, civ, uu);
    const label = (uu ? uu.name : u.name).replace(/</g, '&lt;');
    const hp = Math.max(0.05, Math.min(1, army?.hp?.[uid] ?? 1));
    const hpPct = Math.round(hp * 100);
    const rk = rankInfo(army?.xp?.[uid] || 0);
    const eqHtml = (eqW > 0 || eqA > 0)
      ? `<span class="au-eq">${weaponArmorBadgesSvg(eqW, eqA)}</span>`
      : '';
    const xpHtml = `<span class="au-xp">${unitRankBadgeSvg(rk.rank, civ?.eraId || 'ancient', civ?.cultureId || '')}</span>`;
    const maxMen = menPerUnitFn && !u.naval ? cnt * menPerUnitFn(uid) : null;
    const curMen = maxMen != null ? Math.round(maxMen * hp) : null;
    const menTxt = curMen != null ? `${curMen >= 1000 ? (curMen / 1000).toFixed(1) + 'k' : curMen}` : `×${cnt}`;
    const hpCol = hpPct >= 75 ? '#3ec47c' : hpPct >= 40 ? '#e6b44c' : '#e05252';
    return `<div class="au-card" title="${label} (×${cnt}${curMen != null ? `, ${curMen.toLocaleString()}/${maxMen.toLocaleString()} men, ${hpPct}% HP` : ''}${rk.rank ? `, ${rk.label}` : ''}${eqW ? `, ${wMeta.name} Gear` : ''})"><img src="${art}" style="${uniquePlateStyle(uid + (uu?.name || ''))}" alt="" loading="lazy">${eqHtml}${xpHtml}<span class="au-cnt">${menTxt}</span><span class="au-nm">${label}</span><span class="au-hp"><i style="width:${hpPct}%;background:${hpCol}"></i></span></div>`;
  }).join('') + `</div>`;
}

/* ── Core Build 0.27: Era-Specific 3D Miniature Map Army Sprites ── */
const MAP_ARMY_CACHE = new Map();

export function mapArmyEraTier(eraId) {
  switch (eraId) {
    case 'ancient':
    case 'bronze':
      return 'ancient';
    case 'iron':
      return 'classical';
    case 'medieval':
      return 'medieval';
    case 'renaissance':
      return 'renaissance';
    case 'industrial':
    case 'world_wars':
      return 'industrial';
    case 'modern':
    case 'future':
      return 'future';
    default:
      return 'ancient';
  }
}

export function mapArmySrc(eraId, relation) {
  const tier = mapArmyEraTier(eraId);
  const side = relation === 'enemy' ? 'enemy' : 'friendly';
  return `${A}map_armies/${side}_${tier}.png`;
}

export function getMapArmyImage(src, onLoad) {
  let rec = MAP_ARMY_CACHE.get(src);
  if (!rec) {
    const img = new Image();
    rec = { img, ready: false };
    img.onload = () => { rec.ready = true; onLoad?.(); };
    img.src = src;
    MAP_ARMY_CACHE.set(src, rec);
  }
  return rec.ready ? rec.img : null;
}

export function wonderArt(wonder) {
  return wonder ? `${A}wonders/${wonder.id}.webp` : `${A}wonders/great_pyramid.webp`;
}

```

---

## FILE 02/12 — `src/ui/game.css`

```css
/* Honor of Empires — game screen. Muse palette (navy velvet, gold trim). Works in portrait and landscape. */
#game{ position:fixed; inset:0; z-index:30; background:#0b1a2a; color:var(--ink); font-family:"Cormorant Garamond", "HOE Serif", Georgia, serif; overflow:hidden; user-select:none; -webkit-user-select:none; }
#game[hidden]{ display:none; }
.map-host{ position:absolute; inset:0; overflow:hidden; }
.map-wrap{ position:absolute; inset:0; transform-origin:50% 90%; will-change:transform; }
.map-canvas{ position:absolute; left:0; top:0; display:block; }
.map-fog{ position:absolute; left:0; right:0; top:0; height:42%; pointer-events:none; opacity:0; background:linear-gradient(#0f2438 0%, rgba(15,36,56,.85) 35%, rgba(15,36,56,0) 100%); }

/* ---------- top bar ---------- */
.hud-top{ position:absolute; left:0; right:0; top:0; z-index:5; display:flex; align-items:center; gap:6px;
  padding:calc(4px + env(safe-area-inset-top)) calc(8px + env(safe-area-inset-right)) 4px calc(8px + env(safe-area-inset-left));
  background:linear-gradient(180deg, rgba(4,9,26,.96), rgba(6,15,40,.88)); border-bottom:1px solid var(--gold-500); box-shadow:0 2px 12px rgba(0,0,0,.5); }
.res{ display:flex; gap:4px; flex:1; min-width:0; overflow-x:auto; scrollbar-width:none; }
.res::-webkit-scrollbar{ display:none; }
.chip{ display:flex; align-items:center; gap:3px; padding:2px 6px; border:1px solid rgba(220,184,79,.35); background:rgba(3,7,20,.55); border-radius:3px; font-family:system-ui, sans-serif; font-size:12px; color:var(--ink); white-space:nowrap; }
.chip .ic{ font-size:12px; }
.chip .d{ font-size:10px; color:var(--ink-faint); }
.chip .d.pos{ color:#9fd38a; } .chip .d.neg{ color:#ef8a72; }
.date{ text-align:center; font-family:Cinzel, "HOE Caps", Georgia, serif; line-height:1.05; padding:0 6px; white-space:nowrap; }
.date b{ display:block; color:var(--gold-200); font-size:14px; letter-spacing:.08em; }
.date span{ font-size:9.5px; letter-spacing:.18em; color:var(--ink-faint); }
.time{ display:flex; gap:4px; align-items:center; }
.tbtn{ min-width:34px; height:30px; border:1px solid var(--gold-400); background:linear-gradient(180deg,#142c5e,#060f28); color:var(--gold-200); font:700 13px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.06em; padding:0 8px; }
.tbtn[aria-pressed="true"]{ background:linear-gradient(180deg,#3a2c08,#6e5410); color:#fff3c4; }
.endturn{ height:30px; padding:0 12px; border:1px solid var(--gold-300); background:linear-gradient(180deg, var(--gold-200), var(--gold-500)); color:#1b1303; font:800 12px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.12em; }
.endturn:disabled{ opacity:.6; }
.pending-pill{ font:600 10px system-ui, sans-serif; color:var(--gold-100); background:rgba(163,127,20,.35); border:1px solid var(--gold-500); padding:1px 5px; border-radius:8px; }

/* ---------- bottom nav ---------- */
.hud-nav{ position:absolute; left:0; right:0; bottom:0; z-index:5; display:flex; justify-content:space-around;
  padding:4px calc(6px + env(safe-area-inset-right)) calc(4px + env(safe-area-inset-bottom)) calc(6px + env(safe-area-inset-left));
  background:linear-gradient(0deg, rgba(4,9,26,.97), rgba(6,15,40,.9)); border-top:1px solid var(--gold-500); }
.nav{ flex:1; max-width:110px; display:flex; flex-direction:column; align-items:center; gap:1px; background:none; border:0; color:var(--ink-dim); padding:3px 0; font:700 9.5px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.1em; }
.nav .ic{ font-size:18px; line-height:1; filter:saturate(.8); }
.nav[aria-pressed="true"]{ color:var(--gold-200); }
.nav[aria-pressed="true"] .ic{ filter:none; text-shadow:0 0 10px rgba(246,227,161,.6); }

/* ---------- floating map controls ---------- */
.map-ctl{ position:absolute; right:calc(8px + env(safe-area-inset-right)); z-index:4; display:flex; flex-direction:column; gap:6px; }
.fab{ width:40px; height:40px; border-radius:50%; border:1px solid var(--gold-400); background:radial-gradient(circle at 40% 35%, #1b3770, #060f28); color:var(--gold-200); font-size:17px; box-shadow:0 2px 8px rgba(0,0,0,.6); }
.modes{ position:absolute; z-index:6; right:calc(56px + env(safe-area-inset-right)); display:grid; grid-template-columns:repeat(2, auto); gap:4px; padding:6px; background:rgba(4,9,26,.95); border:1px solid var(--gold-400); }
.modes button{ font:700 10px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.1em; color:var(--ink-dim); background:rgba(3,7,20,.6); border:1px solid var(--gold-dim); padding:7px 9px; }
.modes button[aria-pressed="true"]{ color:#1b1303; background:linear-gradient(180deg,var(--gold-200),var(--gold-400)); }

/* ---------- sheet (bottom in portrait, side in landscape) ---------- */
.sheet{ position:absolute; z-index:7; left:0; right:0; bottom:calc(50px + env(safe-area-inset-bottom)); max-height:62%; display:flex; flex-direction:column;
  background:repeating-linear-gradient(94deg, rgba(18,40,92,.16) 0 90px, rgba(4,9,26,.18) 90px 150px), linear-gradient(180deg, #0b1c44, #050d24 70%);
  border-top:2px solid var(--gold-400); box-shadow:0 -8px 30px rgba(0,0,0,.6); transform:translateY(105%); transition:transform .22s ease; }
.sheet.open{ transform:none; }
.sheet-h{ display:flex; align-items:center; gap:8px; padding:10px 14px 6px; border-bottom:1px solid rgba(220,184,79,.25); }
.sheet-h h3{ flex:1; margin:0; font:800 15px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.14em; color:var(--gold-200); text-transform:uppercase; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sheet-h .x{ width:34px; height:34px; border:1px solid var(--gold-dim); background:rgba(3,7,20,.6); color:var(--gold-200); font-size:16px; }
.sheet-b{ overflow-y:auto; padding:8px 14px calc(14px + env(safe-area-inset-bottom)); -webkit-overflow-scrolling:touch; }
.tabs{ display:flex; gap:4px; padding:6px 14px 0; overflow-x:auto; }
.tabs button{ flex:none; font:700 10.5px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.1em; color:var(--ink-dim); background:none; border:0; border-bottom:2px solid transparent; padding:6px 8px; }
.tabs button[aria-pressed="true"]{ color:var(--gold-200); border-bottom-color:var(--gold-300); }

/* landscape: panel on the right, map stays visible */
@media (orientation: landscape){
  .sheet{ left:auto; top:calc(44px + env(safe-area-inset-top)); bottom:calc(50px + env(safe-area-inset-bottom)); width:min(420px, 46vw); max-height:none; border-top:0; border-left:2px solid var(--gold-400); transform:translateX(105%); box-shadow:-8px 0 30px rgba(0,0,0,.6); }
  .sheet.open{ transform:none; }
  .sheet-b{ padding-bottom:14px; }
  .nav{ flex-direction:row; gap:6px; font-size:10.5px; }
  .nav .ic{ font-size:16px; }
}
html.force-portrait #game .sheet{ left:0; right:0; top:auto; bottom:calc(50px + env(safe-area-inset-bottom)); width:auto; max-height:66%; border-left:0; border-top:2px solid var(--gold-400); transform:translateY(105%); }
html.force-portrait #game .sheet.open{ transform:none; }

/* ---------- content blocks ---------- */
.kv{ display:grid; grid-template-columns:auto 1fr; gap:3px 12px; margin:4px 0 10px; font-size:15px; }
.kv dt{ font:700 10px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.14em; color:var(--ink-faint); align-self:center; }
.kv dd{ margin:0; color:var(--ink); }
.sec{ margin:12px 0 6px; font:800 11px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.2em; color:var(--gold-300); display:flex; align-items:center; gap:8px; }
.sec::after{ content:""; flex:1; height:1px; background:linear-gradient(90deg, rgba(220,184,79,.5), transparent); }
.row{ display:flex; align-items:center; gap:8px; padding:8px 2px; border-bottom:1px solid rgba(220,184,79,.14); }
.row .main{ flex:1; min-width:0; }
.row .main b{ display:block; font:700 12.5px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.06em; color:var(--ink); }
.row .main span{ display:block; font-size:14px; color:var(--ink-dim); line-height:1.25; }
.row.locked .main b{ color:var(--ink-faint); }
.act{ flex:none; min-height:36px; padding:6px 10px; border:1px solid var(--gold-400); background:linear-gradient(180deg,#142c5e,#060f28); color:var(--gold-200); font:700 11px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.1em; }
.act.primary{ background:linear-gradient(180deg, var(--gold-200), var(--gold-500)); color:#1b1303; }
.act.danger{ border-color:#c8553d; color:#ffd1c4; background:linear-gradient(180deg,#5c1d12,#2a0b06); }
.act:disabled{ opacity:.45; }
.acts{ display:flex; flex-wrap:wrap; gap:6px; margin:6px 0; }
.cost{ font:600 11px system-ui, sans-serif; color:var(--ink-faint); }
.why{ font-size:13px; color:#e7b48a; }
.bar{ height:6px; background:rgba(255,255,255,.08); border:1px solid rgba(220,184,79,.3); margin-top:3px; }
.bar i{ display:block; height:100%; background:linear-gradient(90deg,var(--gold-500),var(--gold-200)); }
.note{ font-size:14px; color:var(--ink-dim); margin:6px 0; }
.slider{ display:flex; align-items:center; gap:8px; margin:4px 0; }
.slider label{ width:96px; font:700 10px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.1em; color:var(--ink-dim); }
.slider input{ flex:1; accent-color:#dcb84f; }
.pill{ display:inline-block; font:700 9.5px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.1em; padding:1px 6px; border:1px solid var(--gold-dim); color:var(--gold-200); margin-left:4px; }
.pill.war{ border-color:#c8553d; color:#ffb4a3; } .pill.ally{ border-color:#5aa0e0; color:#bfe0ff; } .pill.queued{ border-color:#9fd38a; color:#cfeec4; }
.row .main span.pill{ display:inline-block; font-size:9.5px; line-height:1.5; color:var(--gold-200); }
.row .main span.pill.war{ color:#ffb4a3; } .row .main span.pill.ally{ color:#bfe0ff; } .row .main span.pill.queued{ color:#cfeec4; }
.row .main span.swatch{ display:inline-block; }
.swatch{ display:inline-block; width:12px; height:12px; border:1px solid rgba(0,0,0,.5); vertical-align:-1px; margin-right:6px; }
.tree{ display:flex; flex-direction:column; gap:6px; }
.tier{ font:800 10px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.2em; color:var(--ink-faint); margin-top:8px; }
.node{ border:1px solid rgba(220,184,79,.35); padding:8px 10px; background:rgba(3,7,20,.45); }
.node.current{ border-color:var(--gold-200); box-shadow:0 0 0 1px var(--gold-300) inset; background:rgba(163,127,20,.18); }
.node.open{ border-color:#9fd38a; }
.node b{ font:800 12.5px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.08em; color:var(--gold-100); }
.node .why{ display:block; }

/* ---------- toasts, chooser, modal ---------- */
.toasts{ position:absolute; z-index:9; left:50%; transform:translateX(-50%); top:calc(48px + env(safe-area-inset-top)); display:flex; flex-direction:column; gap:6px; width:min(92vw, 460px); pointer-events:none; }
.toast{ padding:8px 12px; background:rgba(4,9,26,.95); border:1px solid var(--gold-400); color:var(--ink); font-size:15px; box-shadow:0 4px 18px rgba(0,0,0,.6); animation:tin .2s ease; }
.toast.bad{ border-color:#c8553d; }
@keyframes tin{ from{ opacity:0; transform:translateY(-6px); } }
.chooser{ position:absolute; z-index:8; background:rgba(4,9,26,.97); border:1px solid var(--gold-400); padding:4px; display:flex; flex-direction:column; min-width:170px; box-shadow:0 6px 22px rgba(0,0,0,.7); }
.chooser button{ text-align:left; padding:9px 10px; background:none; border:0; border-bottom:1px solid rgba(220,184,79,.15); color:var(--ink); font:600 15px "Cormorant Garamond", "HOE Serif", Georgia, serif; }
.chooser .hdr{ font:800 10px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.18em; color:var(--gold-300); padding:6px 10px 2px; }
.modal{ position:absolute; inset:0; z-index:12; display:flex; align-items:center; justify-content:center; background:rgba(2,5,14,.72); padding:16px; }
.modal .card{ width:min(520px, 100%); max-height:88%; overflow-y:auto; background:linear-gradient(180deg,#0b1c44,#050d24 70%); border:2px solid var(--gold-400); padding:16px 18px; box-shadow:0 10px 40px rgba(0,0,0,.8); }
.modal h2{ margin:0 0 6px; text-align:center; font:800 18px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.18em; color:var(--gold-200); }
.modal .yr{ text-align:center; font:700 11px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.3em; color:var(--ink-faint); margin-bottom:8px; }
.modal ul{ margin:6px 0 12px; padding-left:18px; } .modal li{ margin:4px 0; font-size:16px; }
.banner{ position:absolute; z-index:6; left:50%; transform:translateX(-50%); top:calc(46px + env(safe-area-inset-top)); padding:8px 14px; max-width:92vw; text-align:center; background:rgba(4,9,26,.95); border:1px solid var(--gold-300); font:700 12px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.12em; color:var(--gold-100); }
.banner .act{ margin-left:8px; }

/* newspaper (World News) — style evolves with the era */
.paper{ background:#efe4c6; color:#2a2115; padding:14px 14px 18px; border:1px solid #8a6d2f; font-family:Georgia, serif; }
.paper.ancient{ background:linear-gradient(180deg,#e9dcb8,#d9c79a); font-family:"Cormorant Garamond", "HOE Serif", Georgia, serif; }
.paper.bronze{ background:linear-gradient(180deg,#e3cfa3,#cdb27c); }
.paper.iron{ background:linear-gradient(180deg,#ddd3bd,#c4b79a); }
.paper .mast{ text-align:center; font:800 22px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.14em; border-bottom:3px double #6b5321; padding-bottom:4px; }
.paper .sub{ text-align:center; font:700 10px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.3em; margin:4px 0 10px; color:#5c4a24; }
.paper h4{ margin:10px 0 2px; font:800 15px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.06em; }
.paper p{ margin:2px 0; font-size:15.5px; line-height:1.3; }
.paper .item{ padding:5px 0; border-bottom:1px solid rgba(107,83,33,.3); }
.paper .t{ font:700 10px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.14em; color:#6b5321; }
.modes[hidden]{ display:none; }
@media (orientation: portrait){
  .hud-top{ flex-wrap:wrap; row-gap:4px; }
  .resbar{ order:3; flex-basis:100%; }
  #res-strat{ max-width:none; }
  .date{ flex:1; text-align:left; }
  /* map buttons follow the HUD height (set from game_ui.mjs) */
  .toasts{ top:calc(var(--hud-b, 90px) + 4px); }
  .banner{ top:var(--hud-b, 88px); }
}
.sheet:not(.open){ pointer-events:none; visibility:hidden; transition:transform .22s ease, visibility 0s linear .22s; }
.map-host{ background:#0f2438; }
@media (orientation: portrait) and (max-width: 480px){
  .nav{ font-size:7.5px; letter-spacing:0; }
  .nav .ic{ font-size:17px; }
}

/* Future Era: the Doomsday Clock */
.doom-pill{ font:700 10px system-ui, sans-serif; letter-spacing:.04em; color:#e8e2d0; background:rgba(60,60,70,.55); border:1px solid #8a8a96; padding:1px 6px; border-radius:8px; margin-left:6px; cursor:pointer; }
.doom-pill.warm{ color:#ffd9a0; border-color:#c9822e; background:rgba(120,60,10,.5); }
.doom-pill.hot{ color:#fff; border-color:#e0443a; background:rgba(150,20,15,.7); animation:doompulse 1.6s ease-in-out infinite; }
@keyframes doompulse{ 50%{ box-shadow:0 0 0 3px rgba(224,68,58,.35); } }
.doom-clock{ text-align:center; padding:10px 0 6px; }
.doom-clock b{ display:block; font:700 42px/1 Georgia, serif; color:var(--gold-100, #f3e3a6); }
.doom-clock span{ font:600 11px system-ui, sans-serif; letter-spacing:.14em; opacity:.8; }
.doom-clock .bar{ height:6px; margin:8px 12px 0; border-radius:3px; background:rgba(255,255,255,.12); overflow:hidden; }
.doom-clock .bar i{ display:block; height:100%; background:linear-gradient(90deg,#6c8a5a,#c9822e 55%,#e0443a); }
.doom-clock.warm b{ color:#ffc27a; } .doom-clock.hot b{ color:#ff6b5e; }

/* map legend (faith mode) */
#map-legend{ position:fixed; left:8px; z-index:6; background:rgba(20,16,10,.82); border:1px solid rgba(201,170,100,.45); border-radius:8px; padding:6px 8px; font:11px/1.35 system-ui, sans-serif; color:#eadfc6; max-width:220px; pointer-events:none; }
#map-legend b{ display:block; font-size:10px; letter-spacing:.12em; margin-bottom:3px; color:#d9b968; }
#map-legend i{ opacity:.6; font-style:normal; }
#map-legend .dim{ opacity:.6; font-size:10px; margin-top:3px; }
#map-legend .swatch{ display:inline-block; width:10px; height:10px; border-radius:2px; margin-right:5px; vertical-align:-1px; }

/* City screen (Rome: Total War inspiration): building tiles, queue strip, build and recruit cards */
.city-head{ display:flex; justify-content:space-between; align-items:center; padding:6px 2px 8px; border-bottom:1px solid rgba(201,170,100,.25); }
.city-head b{ display:block; font:700 18px Georgia, serif; color:#f3e3a6; }
.city-head span{ font-size:11px; opacity:.8; letter-spacing:.04em; }
.ch-stats{ display:flex; gap:8px; font-size:12px; } .ch-stats span{ background:rgba(0,0,0,.25); padding:3px 7px; border-radius:6px; opacity:1; }
.tiles{ display:grid; grid-template-columns:repeat(auto-fill, minmax(78px, 1fr)); gap:6px; margin:4px 0 8px; }
.tile{ background:linear-gradient(#3a2f22, #2a2219); border:1px solid rgba(201,170,100,.45); border-radius:8px; padding:6px 4px; text-align:center; min-height:64px; display:flex; flex-direction:column; align-items:center; gap:2px; }
.tile i{ font-style:normal; font-size:20px; line-height:1.1; } .tile b{ font-size:10px; line-height:1.15; color:#eadfc6; font-weight:600; }
.tile em{ font-style:normal; font-size:9px; color:#8fd27a; } .tile.empty{ border-style:dashed; opacity:.55; background:transparent; } .tile.building{ border-color:#d9b968; box-shadow:inset 0 0 0 1px rgba(217,185,104,.35); } .tile.building em{ color:#d9b968; }
.qstrip{ display:flex; gap:6px; overflow-x:auto; padding-bottom:4px; margin-bottom:6px; }
.qi{ flex:0 0 96px; background:rgba(0,0,0,.25); border:1px solid rgba(201,170,100,.35); border-radius:8px; padding:5px; text-align:center; font-size:10px; }
.qi i{ font-style:normal; font-size:18px; display:block; } .qi b{ display:block; font-weight:600; line-height:1.15; min-height:23px; } .qi em{ font-style:normal; font-size:8px; color:#d9b968; }
.qi .bar{ height:4px; background:rgba(255,255,255,.12); border-radius:2px; margin-top:3px; overflow:hidden; } .qi .bar i{ display:block; height:100%; background:#d9b968; font-size:0; }
.qi.pend{ border-style:dashed; } .qi .mini{ margin-top:3px; font-size:9px; padding:2px 6px; border-radius:5px; border:1px solid rgba(201,170,100,.5); background:transparent; color:#eadfc6; }
.cards{ display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); gap:6px; margin:4px 0 10px; }
.card{ text-align:left; background:linear-gradient(#3b3024, #2b231a); border:1px solid rgba(201,170,100,.5); border-radius:9px; padding:7px 8px; color:#eadfc6; display:flex; flex-direction:column; gap:2px; font:inherit; cursor:pointer; }
.card:active:not([disabled]){ transform:scale(.98); border-color:#f3e3a6; }
.card i{ font-style:normal; font-size:20px; line-height:1; } .card b{ font-size:12px; color:#f3e3a6; } .card b em{ font-style:normal; color:#8fd27a; font-size:10px; }
.card span{ font-size:10.5px; line-height:1.3; opacity:.85; } .card small{ font-size:10px; opacity:.75; } .card small.why{ color:#e69a7a; opacity:1; }
.card span.good{ color:#9fd48a; opacity:1; } .card span.bad{ color:#e69a7a; opacity:1; } .card .stats{ font-weight:600; opacity:1; }
.card.off{ opacity:.5; cursor:default; }
.row.grow{ border:1px solid rgba(217,185,104,.4); border-radius:8px; padding:6px; margin-bottom:6px; }
details.auto{ margin:6px 0; border-top:1px solid rgba(201,170,100,.25); padding-top:6px; } details.auto summary{ font:700 11px system-ui; letter-spacing:.12em; color:#d9b968; cursor:pointer; padding:4px 0; }
.ctabs{ display:grid; grid-template-columns:1fr 1fr; gap:6px; margin:2px 0 6px; }
.ctabs button{ font:700 12px system-ui; letter-spacing:.1em; padding:8px; border-radius:8px; border:1px solid rgba(201,170,100,.5); background:rgba(0,0,0,.2); color:#eadfc6; }
.ctabs button.on{ background:linear-gradient(#d9b968,#b8913f); color:#1b1712; border-color:#f3e3a6; }
.kv .good, .note .good{ color:#9fd48a; } .kv .bad, .note .bad{ color:#e69a7a; }
/* strategic resource chips (0.11) */
/* strategic resources: one slim row under the resource bar */
#res-strat{ display:flex; gap:6px; min-width:0; flex:0 1 auto; max-width:26%; align-self:center; overflow-x:auto; padding:4px 0 2px; scrollbar-width:none; }
#res-strat::-webkit-scrollbar{ display:none; }
#res-strat .schip{ flex:0 0 auto; font:600 12px system-ui, sans-serif; color:#eadfc6; background:rgba(40,32,22,.75); border:1px solid rgba(201,170,100,.35); border-radius:12px; padding:2px 8px; white-space:nowrap; }
#res-strat .schip b{ font-weight:700; } #res-strat .schip i{ font-style:normal; font-size:10px; margin-left:3px; } #res-strat .schip i.up{ color:#8fd27a; } #res-strat .schip i.down{ color:#e69a7a; }
#res-strat .schip.short{ background:rgba(150,30,20,.75); border-color:#e0443a; animation:doompulse 1.6s ease-in-out infinite; }

@media (orientation: landscape){
  .hud-top .res{ min-width:34%; }
  .hud-top #res-strat{ flex:0 0 auto; max-width:30%; }
  .hud-top .date{ min-width:0; flex:1 1 0; overflow:hidden; }
  .hud-top .date > span{ display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
}


/* ---------- slimmer HUD (Core Build 0.13): one thin bar, one line of resources, smaller controls ---------- */
.hud-top{ gap:5px; padding-top:calc(3px + env(safe-area-inset-top)); padding-bottom:3px; row-gap:3px; }
.resbar{ display:flex; align-items:center; gap:5px; flex:1; min-width:0; overflow-x:auto; scrollbar-width:none; }
.resbar::-webkit-scrollbar{ display:none; }
.resbar .res{ flex:0 0 auto; overflow:visible; gap:3px; }
.hud-top .chip{ min-height:0; padding:1px 5px; font-size:11.5px; line-height:1.25; border-radius:9px; background:rgba(3,7,20,.45); border-color:rgba(220,184,79,.22); }
.hud-top .chip .ic{ font-size:11px; } .hud-top .chip .d{ font-size:9.5px; }
#res-strat{ padding:0; }
#res-strat .schip{ font-size:11px; padding:1px 6px; }
.date b{ font-size:13px; } .date span{ font-size:8.5px; letter-spacing:.14em; }
.tbtn{ height:26px; min-width:30px; font-size:12px; padding:0 6px; }
.endturn{ height:26px; padding:0 10px; font-size:11px; }
.fab{ width:34px; height:34px; font-size:15px; } .map-ctl{ gap:5px; }
.hud-nav{ padding-top:2px; padding-bottom:calc(2px + env(safe-area-inset-bottom)); }
.nav{ padding:2px 0; } .nav .ic{ font-size:16px; }
.sheet{ max-height:58%; }
.sheet-h{ padding:7px 12px 4px; } .sheet-h h3{ font-size:13px; } .sheet-h .x{ width:30px; height:30px; font-size:14px; }
.sheet-b{ padding:6px 12px calc(10px + env(safe-area-inset-bottom)); }
@media (orientation: portrait){ .hud-top{ flex-wrap:wrap; } .resbar{ order:3; flex:0 0 100%; } }
.kv{ font-size:14px; gap:2px 10px; margin:3px 0 8px; } .kv dt{ font-size:9.5px; }
.row{ padding:6px 2px; } .row .main span{ font-size:13px; } .row .main b{ font-size:12px; }
.paper p{ font-size:15px; }

/* icon system (Core Build 0.14) */
.gi{ display:block; overflow:visible; }
.gi .ink{ fill:var(--ink,#f7efd8); } .gi .acc{ fill:#e8c35a; stroke:none; } .gi .cut{ fill:none; stroke:rgba(10,8,4,.7); stroke-width:1.4; stroke-linejoin:round; }
.gi .line{ fill:none; stroke:var(--ink,#f7efd8); stroke-width:2.2; stroke-linecap:round; stroke-linejoin:round; } .gi .line.thin{ stroke-width:1.2; }
.gi .sh *{ fill:#000; stroke:#000; opacity:.5; } .gi .sh .cut{ stroke:#000; fill:none; } .gi .sh .acc{ fill:#000; }
.gi .fg .acc{ fill:#f0cd68; }
.gi-unit,.gi-bld{ filter:drop-shadow(0 1.5px 1.5px rgba(0,0,0,.55)); }
.tile i .gi, .card i .gi, .qi i .gi{ margin:0 auto; }
.tile i .gi-unit,.tile i .gi-bld{ width:44px; height:50px; } .card i .gi-unit,.card i .gi-bld{ width:46px; height:52px; } .qi i .gi-unit,.qi i .gi-bld{ width:38px; height:43px; }
.card i,.tile i,.qi i{ font-size:0; }
.gi-res{ display:inline-block; width:1.25em; height:1.25em; vertical-align:-.28em; margin-right:2px; }
.hud-top .chip .gi-res{ width:17px; height:17px; vertical-align:middle; }

/* tech tree (Core Build 0.15) */
.rs-status{ background:linear-gradient(#2a2219,#211a13); border:1px solid rgba(201,170,100,.45); border-radius:10px; padding:8px 10px; margin:2px 0 8px; }
.rs-now{ display:flex; align-items:baseline; gap:8px; } .rs-now b{ font-size:15px; color:#f3e3a6; flex:1; } .rs-k{ font-size:9px; letter-spacing:.12em; opacity:.7; } .rs-t{ font-size:12px; color:#d9b968; white-space:nowrap; }
.rs-bar{ height:5px; background:rgba(255,255,255,.1); border-radius:3px; margin:6px 0 4px; overflow:hidden; } .rs-bar i{ display:block; height:100%; background:linear-gradient(90deg,#b8902e,#f0d27a); }
.rs-q{ font-size:10.5px; opacity:.85; margin-top:2px; line-height:1.35; }
.rs-meta{ display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-top:6px; font-size:11.5px; }
.rs-plan{ margin-left:auto; font:inherit; font-size:10px; letter-spacing:.06em; font-weight:700; color:#1b1303; background:linear-gradient(#f3dc8c,#c99a32); border:0; border-radius:6px; padding:6px 9px; }
.tt{ display:flex; border:1px solid rgba(201,170,100,.3); border-radius:10px; overflow:hidden; background:rgba(0,0,0,.22); margin-bottom:8px; }
.tt-g{ position:relative; flex:0 0 26px; background:rgba(0,0,0,.3); border-right:1px solid rgba(201,170,100,.25); }
.tt-g div{ position:absolute; left:0; right:0; border-left:3px solid hsl(var(--lh) 55% 55%); display:flex; align-items:center; justify-content:center; }
.tt-g span{ writing-mode:vertical-rl; transform:rotate(180deg); font-size:9px; letter-spacing:.14em; font-weight:700; color:hsl(var(--lh) 60% 72%); }
.tt-s{ overflow-x:auto; overflow-y:hidden; flex:1; -webkit-overflow-scrolling:touch; scrollbar-width:thin; }
.tt-c{ position:relative; }
.tt-band{ position:absolute; left:0; right:0; background:hsl(var(--lh) 40% 50% / .06); border-top:1px solid hsl(var(--lh) 40% 60% / .12); }
.tt-l{ position:absolute; left:0; top:0; pointer-events:none; }
.tt-l path{ fill:none; stroke:rgba(201,170,100,.22); stroke-width:1.5; } .tt-l path.ready{ stroke:rgba(240,210,120,.7); stroke-width:2; } .tt-l path.done{ stroke:rgba(143,210,122,.45); }
.tn{ position:absolute; width:108px; height:44px; box-sizing:border-box; text-align:left; font:inherit; color:#eadfc6; padding:5px 7px 5px 9px; border-radius:8px; cursor:pointer;
  background:linear-gradient(#3b3024,#2a2219); border:1px solid rgba(201,170,100,.45); border-left:4px solid hsl(var(--lh) 55% 52%); overflow:hidden; display:flex; flex-direction:column; justify-content:center; gap:2px; }
.tn b{ font-size:10.5px; line-height:1.1; font-weight:700; color:#f3e3a6; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.tn span{ font-size:9.5px; opacity:.78; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.tn.known{ background:linear-gradient(#26301f,#1d2418); border-color:rgba(143,210,122,.4); } .tn.known b{ color:#cfe6bf; } .tn.known span{ color:#8fd27a; opacity:1; }
.tn.locked{ opacity:.5; filter:saturate(.4); }
.tn.open{ box-shadow:0 0 0 1px rgba(240,210,120,.25); }
.tn.current{ border-color:#f3e3a6; box-shadow:0 0 0 2px rgba(243,227,166,.55), 0 0 12px rgba(240,200,90,.35); }
.tn.queued{ border-style:dashed; border-color:#d9b968; }
.tn.sel{ outline:2px solid #fff3c4; outline-offset:1px; }
.tn.bt{ background:linear-gradient(#5a4419,#3a2b10); border-color:#e2bd58; } .tn.bt b{ color:#ffe9a3; }
.tn u{ position:absolute; left:0; bottom:0; height:3px; background:#f0d27a; }
.tn .qn{ position:absolute; right:4px; top:3px; font-style:normal; font-size:9px; font-weight:800; color:#1b1303; background:#d9b968; border-radius:7px; padding:0 4px; line-height:13px; }
.tn .tg{ position:absolute; right:4px; bottom:3px; font-style:normal; font-size:8px; font-weight:800; letter-spacing:.08em; padding:0 4px; border-radius:4px; line-height:12px; }
.tn .tg.era{ background:#e2bd58; color:#1b1303; } .tn .tg.doom{ background:#a33; color:#fff; } .tn .tg.ctr{ background:#2f7a5a; color:#fff; }
.td{ border:1px solid hsl(var(--lh) 45% 55% / .6); border-left:4px solid hsl(var(--lh) 55% 52%); border-radius:10px; padding:8px 10px; background:rgba(0,0,0,.25); margin-bottom:10px; }
.td-h{ display:flex; flex-direction:column; gap:1px; } .td-h b{ font-size:14px; letter-spacing:.06em; color:#f3e3a6; } .td-h span{ font-size:10px; letter-spacing:.08em; color:hsl(var(--lh) 55% 72%); text-transform:uppercase; }
.td p{ margin:6px 0 0; font-size:12px; line-height:1.4; } .td .td-u{ font-size:11px; color:#d9c98f; } .td .td-c{ font-size:11px; opacity:.85; } .td .ok{ color:#8fd27a; }
.td-b{ display:flex; gap:6px; flex-wrap:wrap; margin-top:8px; }
.sheet .tabs{ flex:none; } /* the tab row was squeezed by long panels (fix 0.15) */

/* research panel: one-line header on short (landscape) screens so the tree stays visible */
@media (max-height:480px){
  .sheet{ max-height:76%; }
  .rs-status{ display:flex; flex-wrap:wrap; align-items:center; gap:2px 12px; padding:4px 8px; margin:0 0 4px; }
  .rs-status .rs-now{ flex:1 1 auto; min-width:0; }
  .rs-status .rs-bar{ flex:1 0 100%; order:5; margin:2px 0 0; }
  .rs-status .rs-q{ flex:1 0 100%; order:6; margin:0; }
  .rs-status .rs-meta{ margin:0; flex:1 1 100%; min-width:0; }
  .rs-status .rs-plan{ font-size:9.5px; white-space:nowrap; max-width:100%; overflow:hidden; text-overflow:ellipsis; }
  .rs-status .rs-plan{ padding:4px 8px; }
}

.tn .tg.gate{ background:#6b5a2a; color:#f3e3a6; }

/* 0.15 review fixes: drawn nav icons, readable labels, all six resources visible, scroll cue on the era tabs */
.nav .ic{ display:flex; } .nav .navi{ width:22px; height:22px; }
@media (max-width:480px){ .nav{ font-size:11px; letter-spacing:.02em; } }
.sheet .tabs{ -webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 22px),transparent); mask-image:linear-gradient(90deg,#000 calc(100% - 22px),transparent); }
@media (max-width:480px), (max-height:480px){
  .hud-top .chip{ display:grid; grid-template-columns:auto auto; column-gap:3px; row-gap:0; align-items:center; padding:1px 5px; border-radius:8px; }
  .hud-top .chip .ic{ grid-row:1 / 3; } .hud-top .chip .v{ grid-column:2; font-size:11.5px; line-height:1.1; } .hud-top .chip .d{ grid-column:2; font-size:9.5px; line-height:1; }
  .resbar{ gap:3px; } .resbar .res{ gap:3px; }
}

@media (max-height:480px){ .hud-top .chip .v{ font-size:10.5px !important; } .hud-top .chip .d{ font-size:9px !important; } .hud-top .chip{ padding:1px 4px; column-gap:2px; } .hud-top .chip .ic svg, .hud-top .chip .ic img{ width:15px; height:15px; } }

/* ---------- 0.20 bottom sheet: three heights for map panels, so the world stays visible ---------- */
.grab{ flex:none; display:flex; justify-content:center; padding:7px 0 2px; touch-action:none; cursor:grab; }
.grab i{ width:42px; height:4px; border-radius:2px; background:rgba(220,184,79,.55); }
.sheet:not([data-snap]) .grab{ display:none; }
@media (orientation: portrait){
  .sheet[data-snap] { max-height:none; }
  .sheet[data-snap] .sheet-b{ transition:max-height .2s ease; }
  .sheet[data-snap="peek"] .sheet-b{ max-height:88px; overflow:hidden; }
  .sheet[data-snap="half"] .sheet-b{ max-height:30vh; }
  .sheet[data-snap="full"] .sheet-b{ max-height:56vh; }
}
@media (orientation: landscape){ .grab{ display:none; } }
html.force-portrait #game .sheet[data-snap] .grab{ display:flex; }

/* ---------- 0.20 help, ambitions, handbook, coach marks, accessibility ---------- */
.sheet-h .x.help{ font:800 15px Cinzel, "HOE Caps", Georgia, serif; }
.bar{ height:6px; margin:6px 0 2px; background:rgba(3,7,20,.7); border:1px solid rgba(220,184,79,.35); border-radius:3px; overflow:hidden; }
.bar i{ display:block; height:100%; background:linear-gradient(90deg,var(--gold-400),var(--gold-200)); }
.res .chip{ cursor:pointer; }.hb .card{ max-height:86vh; display:flex; flex-direction:column; }
.hb-q{ width:100%; box-sizing:border-box; margin:8px 0; padding:10px; font:600 16px "HOE Serif","Cormorant Garamond",Georgia,serif; background:rgba(3,7,20,.7); color:var(--ink,#f1e7c8); border:1px solid var(--gold-dim); }
.hb-list{ overflow-y:auto; flex:1 1 auto; margin-bottom:8px; }
.hb-list details{ border-bottom:1px solid rgba(220,184,79,.2); padding:8px 2px; }
.hb-list summary{ font:700 13px Cinzel,"HOE Caps",Georgia,serif; letter-spacing:.08em; color:var(--gold-200); cursor:pointer; }
.hb-list p{ margin:6px 0 2px; font-size:15px; line-height:1.4; }
.coach{ position:absolute; inset:0; z-index:30; background:transparent; }
.coach .ring{ position:absolute; border:2px solid var(--gold-200); border-radius:10px; box-shadow:0 0 0 9999px rgba(2,5,14,.62), 0 0 18px rgba(255,225,140,.9); pointer-events:none; }
.coach .tip{ position:absolute; left:12px; right:12px; max-width:420px; margin:0 auto; padding:12px 14px; background:linear-gradient(180deg,#0b1c44,#050d24); border:2px solid var(--gold-400); box-shadow:0 8px 30px rgba(0,0,0,.7); }
.coach .tip.down{ top:calc(var(--hud-b,90px) + 70px); } .coach .tip.up{ bottom:calc(120px + env(safe-area-inset-bottom)); }
.coach .tip h4{ margin:0 0 4px; font:800 14px Cinzel,"HOE Caps",Georgia,serif; letter-spacing:.12em; color:var(--gold-200); }
.coach .tip p{ margin:0 0 8px; font-size:15px; line-height:1.4; }
html.text-lg .sheet-b, html.text-lg .modal .card, html.text-lg .banner, html.text-lg .coach .tip{ zoom:1.15; }
html.text-xl .sheet-b, html.text-xl .modal .card, html.text-xl .banner, html.text-xl .coach .tip{ zoom:1.3; }

/* ---------- 0.21 tech screen: grouped by branch, popup for details ---------- */
.tkey{ display:flex; flex-wrap:wrap; gap:4px 12px; font-size:11px; opacity:.85; margin:0 0 8px; align-items:center; }
.tkey span{ display:inline-flex; align-items:center; gap:4px; }
.tkey i{ width:10px; height:10px; border-radius:3px; display:inline-block; } .k-open{ background:#3b3024; box-shadow:0 0 0 1px #f0d27a; } .k-lock{ background:#2a2219; opacity:.5; box-shadow:0 0 0 1px #6b5a3a; } .k-known{ background:#26301f; box-shadow:0 0 0 1px #8fd27a; }
.tgrid{ display:grid; grid-template-columns:1fr 1fr; gap:6px; margin:6px 0 10px; } .tgrid.one{ grid-template-columns:1fr; }
.tb{ margin:10px 0 0; font:800 12px Cinzel,"HOE Caps",Georgia,serif; letter-spacing:.14em; color:var(--gold-200); } .tb small{ opacity:.7; margin-left:6px; }
.tbr{ margin:6px 0; border-left:3px solid hsl(var(--lh) 55% 55%); padding-left:8px; background:hsl(var(--lh) 40% 50% / .05); }
.tbr summary{ display:flex; align-items:center; gap:8px; padding:8px 4px; cursor:pointer; list-style:none; min-height:36px; }
.tbr summary::-webkit-details-marker{ display:none; } .tbr summary::after{ content:'▾'; margin-left:auto; color:var(--gold-200); } .tbr[open] summary::after{ content:'▴'; }
.tbr summary b{ font:800 12px Cinzel,"HOE Caps",Georgia,serif; letter-spacing:.12em; color:hsl(var(--lh) 60% 75%); } .tbr summary small{ opacity:.7; }
.tc{ position:relative; min-height:52px; box-sizing:border-box; text-align:left; font:inherit; color:#eadfc6; padding:7px 9px; border-radius:8px; cursor:pointer; background:linear-gradient(#3b3024,#2a2219); border:1px solid rgba(201,170,100,.45); border-left:4px solid hsl(var(--lh,40) 55% 52%); overflow:hidden; display:flex; flex-direction:column; justify-content:center; gap:2px; }
.tc b{ font-size:13px; line-height:1.15; font-weight:700; color:#f3e3a6; padding-right:30px; } .tc span{ font-size:11.5px; opacity:.8; }
.tc.known{ background:linear-gradient(#26301f,#1d2418); border-color:rgba(143,210,122,.4); } .tc.known b{ color:#cfe6bf; } .tc.known span{ color:#8fd27a; opacity:1; }
.tc.locked{ opacity:.55; filter:saturate(.45); } .tc.open{ box-shadow:0 0 0 1px rgba(240,210,120,.45); }
.tc.current{ border-color:#f3e3a6; box-shadow:0 0 0 2px rgba(243,227,166,.55), 0 0 12px rgba(240,200,90,.35); } .tc.queued{ border-style:dashed; border-color:#d9b968; }
.tc.sel{ outline:2px solid #fff3c4; outline-offset:1px; } .tc.bt{ background:linear-gradient(#5a4419,#3a2b10); border-color:#e2bd58; } .tc.bt b{ color:#ffe9a3; }
.tc u{ position:absolute; left:0; bottom:0; height:3px; background:#f0d27a; }
.tc .qn{ position:absolute; right:5px; top:4px; font-style:normal; font-size:10px; font-weight:800; color:#1b1303; background:#d9b968; border-radius:8px; padding:0 5px; line-height:15px; }
.tc .tg{ position:absolute; right:5px; bottom:4px; font-style:normal; font-size:9px; font-weight:800; letter-spacing:.08em; padding:0 5px; border-radius:4px; line-height:14px; }
.tc .tg.era{ background:#e2bd58; color:#1b1303; } .tc .tg.doom{ background:#a33; color:#fff; } .tc .tg.ctr{ background:#2f7a5a; color:#fff; } .tc .tg.gate, .tkey .tg.gate{ background:#6b5a2a; color:#f3e3a6; }
.tkey .tg{ font-style:normal; font-size:9px; font-weight:800; padding:0 5px; border-radius:4px; line-height:14px; }
.tpop-bg{ position:absolute; inset:0; z-index:25; background:rgba(2,5,14,.55); display:flex; align-items:center; justify-content:center; padding:14px; }
.tpop{ width:100%; max-width:380px; max-height:74%; overflow-y:auto; box-sizing:border-box; padding:12px 14px 14px; background:linear-gradient(180deg,#0b1c44,#050d24); border:2px solid var(--gold-400); border-top:4px solid hsl(var(--lh,40) 55% 52%); box-shadow:0 10px 36px rgba(0,0,0,.75); }
.tp-h{ display:flex; align-items:center; gap:8px; } .tp-h b{ flex:1; font:800 15px Cinzel,"HOE Caps",Georgia,serif; letter-spacing:.1em; color:var(--gold-200); }
.tp-h .x{ width:34px; height:34px; border:1px solid var(--gold-dim); background:rgba(3,7,20,.6); color:var(--gold-200); font-size:15px; }
.tp-s{ font-size:11px; letter-spacing:.06em; opacity:.8; margin:2px 0 6px; text-transform:uppercase; } .tp-t{ margin:6px 0; font-size:15px; line-height:1.4; }
.tp-k{ font:700 10px Cinzel,"HOE Caps",Georgia,serif; letter-spacing:.14em; color:var(--gold-300,#d9b968); margin:8px 0 3px; } .tp-u{ margin:0; font-size:14px; line-height:1.35; }
.tp-l{ display:flex; flex-wrap:wrap; gap:5px; } .tl{ font:inherit; font-size:12.5px; color:#eadfc6; background:rgba(3,7,20,.6); border:1px solid var(--gold-dim); border-radius:12px; padding:5px 10px; min-height:30px; } .tl.ok{ color:#8fd27a; border-color:rgba(143,210,122,.5); } .tl.why{ color:#f0b8a8; }
.tp-c{ margin:10px 0 6px; font-size:13px; opacity:.9; } .tp-b{ display:flex; flex-wrap:wrap; gap:6px; } .tp-b .act{ flex:1 1 auto; }

/* ---------- 0.22 automation tick box and leader choice ---------- */
.chk{ flex:none; width:30px; height:30px; margin-right:10px; align-self:center; border:2px solid var(--gold-400); background:rgba(3,7,20,.7); color:#1b1303; font:800 18px/1 Georgia,serif; border-radius:6px; padding:0; }
.chk.on{ background:linear-gradient(180deg,var(--gold-200),var(--gold-400)); }
.chk.pend{ border-style:dashed; }
.pick{ display:flex; flex-direction:column; gap:4px; padding:10px 12px; margin:2px 0 10px; border:1px solid var(--gold-400); background:rgba(220,184,79,.1); }
.pick b{ font:800 12px Cinzel,"HOE Caps",Georgia,serif; letter-spacing:.1em; color:var(--gold-200); } .pick span{ font-size:14px; } .pick .act{ align-self:flex-start; margin-top:4px; }

/* ═══════════════════════════════════════════════════════════════════════════
 * Core Build 0.23 — RTW / HOI3-4 Visual Polish (Flags, Portraits, Cards, Tech)
 * ═══════════════════════════════════════════════════════════════════════════ */

.flag-inline { display: inline-flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.hoe-flag { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
  border-radius: 2px; overflow: hidden; box-shadow: 0 1px 4px rgba(0,0,0,.65), inset 0 0 0 1px rgba(246,227,161,.35); }
.hoe-flag svg { display: block; width: 100%; height: 100%; }
.hoe-flag.sm { width: 26px; height: 17px; }
.hoe-flag.md { width: 32px; height: 21px; }
.hoe-flag.lg { width: 58px; height: 39px; border-radius: 3px; box-shadow: 0 2px 10px rgba(0,0,0,.7), 0 0 0 1px rgba(212,175,95,.55); }

.nation-dossier { display: flex; align-items: center; gap: 12px; padding: 10px 12px; margin-bottom: 10px;
  border-radius: 6px; background: linear-gradient(135deg, rgba(36,28,20,.92), rgba(16,14,12,.96));
  border: 1px solid rgba(212,175,95,.42); box-shadow: inset 0 1px 0 rgba(255,235,175,.16); }
.nation-dossier .nd-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.nation-dossier .nd-info b { font: 700 15px/1.2 'Cardo', Georgia, serif; letter-spacing: .06em; color: #f6e3a1; }
.nation-dossier .nd-info span { font: 500 12px/1.3 'Crimson Text', Georgia, serif; color: #c7bba4; }

.gp-row { align-items: center; gap: 11px; }
.gp-frame { width: 54px; height: 54px; flex-shrink: 0; border-radius: 5px; overflow: hidden;
  border: 1.5px solid rgba(212,175,95,.55); background: #141210;
  box-shadow: 0 3px 10px rgba(0,0,0,.6), inset 0 0 8px rgba(0,0,0,.5); }
.gp-frame.leg { border-color: #f6d56a; box-shadow: 0 0 10px rgba(246,213,106,.35), 0 3px 10px rgba(0,0,0,.65); }
.gp-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }

.cards .card.art-card { padding: 0; overflow: hidden; display: flex; flex-direction: column; text-align: left;
  border: 1px solid rgba(212,175,95,.38); background: linear-gradient(180deg, rgba(28,23,18,.95), rgba(16,14,12,.98));
  transition: transform .15s ease, border-color .15s ease, box-shadow .15s ease; }
.cards .card.art-card:not(:disabled):hover { transform: translateY(-1px); border-color: rgba(246,213,106,.78);
  box-shadow: 0 6px 16px rgba(0,0,0,.55); }
.cards .card.art-card.unique-u { border-color: rgba(246,213,106,.72); }
.card-art { position: relative; width: 100%; height: 92px; overflow: hidden; background: #100e0c;
  border-bottom: 1px solid rgba(212,175,95,.34); }
.bldg-card .card-art { height: 76px; }
.card-art img { width: 100%; height: 100%; object-fit: cover; object-position: center 22%; display: block; }
.card-art::after { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(14,12,10,.78) 100%); }
.card-art .art-ic { position: absolute; right: 6px; bottom: 5px; z-index: 2; width: 24px; height: 24px;
  display: inline-flex; align-items: center; justify-content: center; border-radius: 4px;
  background: rgba(15,13,11,.82); border: 1px solid rgba(212,175,95,.5); color: #f6e3a1; font-size: 13px; }
.card-art .art-badge { position: absolute; left: 6px; top: 6px; z-index: 2; padding: 2px 6px; border-radius: 3px;
  font: 700 9px/1 system-ui, sans-serif; letter-spacing: .08em; background: rgba(148,28,28,.9);
  border: 1px solid rgba(246,213,106,.65); color: #fff3c4; }
.card-body { padding: 8px 9px 9px; display: flex; flex-direction: column; gap: 3px; flex: 1; }
.card.art-card.off .card-art img { filter: grayscale(.65) brightness(.65); }

.tc.tc-has-art { display: flex; align-items: center; gap: 8px; padding: 6px 8px; text-align: left; }
.tc-sq { width: 38px; height: 38px; flex-shrink: 0; border-radius: 4px; overflow: hidden;
  border: 1px solid rgba(212,175,95,.55); background: #141210; box-shadow: 0 2px 6px rgba(0,0,0,.55); }
.tc-sq img { width: 100%; height: 100%; object-fit: cover; display: block; }
.tc.locked .tc-sq img { filter: grayscale(.75) brightness(.65); }
.tc.known .tc-sq { border-color: #79c97a; }
.tc.current .tc-sq { border-color: #f6d56a; box-shadow: 0 0 8px rgba(246,213,106,.45); }
.tc-tx { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.tp-h { display: flex; align-items: center; gap: 10px; }
.tp-sq { width: 42px; height: 42px; flex-shrink: 0; border-radius: 5px; overflow: hidden;
  border: 1.5px solid rgba(212,175,95,.65); background: #141210; box-shadow: 0 2px 8px rgba(0,0,0,.6); }
.tp-sq img { width: 100%; height: 100%; object-fit: cover; display: block; }

/* ═══════════════════════════════════════════════════════════════════════════
 * Core Build 0.24 — HOI4 Command Headers, RTW Unit Strip, City & Era Banners
 * ═══════════════════════════════════════════════════════════════════════════ */

/* Top HUD clickable Nation Flag button */
.hud-flag-btn { background: none; border: none; padding: 0 4px 0 0; cursor: pointer; display: inline-flex;
  align-items: center; flex-shrink: 0; transition: transform .15s ease, filter .15s ease; }
.hud-flag-btn:hover { transform: scale(1.06); filter: brightness(1.12); }

/* RTW-style City Header Banner */
.city-banner { position: relative; height: 96px; border-radius: 6px; overflow: hidden; margin-bottom: 10px;
  border: 1px solid rgba(212,175,95,.48); background: #12100e; box-shadow: 0 4px 14px rgba(0,0,0,.55); }
.city-banner > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.city-banner .cb-ov { position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(12,10,8,.28) 0%, rgba(12,10,8,.86) 100%); }
.city-banner .cb-content { position: relative; z-index: 2; height: 100%; padding: 10px 12px;
  display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; }
.city-banner .cb-left { display: flex; align-items: center; gap: 9px; }
.city-banner .cb-left b { display: block; font: 700 16px/1.15 'Cardo', Georgia, serif; color: #f6e3a1;
  text-shadow: 0 2px 6px rgba(0,0,0,.9); letter-spacing: .04em; }
.city-banner .cb-left span { display: block; font: 500 12px/1.2 'Crimson Text', Georgia, serif; color: #ded2bc; }
.city-banner .cb-gov { position: absolute; top: 7px; right: 8px; z-index: 3; display: inline-flex; align-items: center; gap: 5px;
  padding: 2px 7px 2px 2px; border-radius: 14px; background: rgba(16,14,12,.86); border: 1px solid rgba(212,175,95,.55); }
.city-banner .cb-gov img { width: 22px; height: 22px; border-radius: 50%; object-fit: cover; }
.city-banner .cb-gov span { font: 600 10px/1 system-ui, sans-serif; color: #f4d88c; letter-spacing: .03em; }

/* HOI4-style Army Command Header + RTW Unit Card Strip */
.army-cmd { display: flex; align-items: center; gap: 11px; padding: 9px 11px; margin-bottom: 8px; border-radius: 6px;
  background: linear-gradient(135deg, rgba(32,26,20,.94), rgba(16,14,12,.98));
  border: 1px solid rgba(212,175,95,.42); box-shadow: inset 0 1px 0 rgba(255,235,175,.14); }
.gp-frame.empty-cmd { display: flex; align-items: center; justify-content: center; font-size: 22px; color: rgba(212,175,95,.55);
  background: radial-gradient(circle, rgba(44,36,26,.9), rgba(16,14,12,.98)); }
.ac-info { display: flex; flex-direction: column; gap: 3px; min-width: 0; flex: 1; }
.ac-info b { font: 700 14px/1.15 'Cardo', Georgia, serif; color: #f6e3a1; letter-spacing: .04em; }
.ac-sub { font: 500 12px/1.2 'Crimson Text', Georgia, serif; color: #c7bba4; }
.ac-stats { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 2px; font: 700 11px/1 system-ui, sans-serif; color: #e8d9b5; }

.army-strip { display: flex; gap: 6px; overflow-x: auto; padding: 2px 0 8px; margin-bottom: 6px; }
.au-card { position: relative; width: 66px; height: 74px; flex-shrink: 0; border-radius: 4px; overflow: hidden;
  border: 1px solid rgba(212,175,95,.48); background: #12100e; box-shadow: 0 2px 8px rgba(0,0,0,.55); }
.au-card img { width: 100%; height: 100%; object-fit: cover; object-position: center 20%; display: block; }
.au-card::after { content: ''; position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(0,0,0,0) 40%, rgba(10,9,8,.88) 100%); }
.au-cnt { position: absolute; top: 3px; right: 3px; z-index: 2; padding: 1px 4px; border-radius: 3px;
  font: 800 10px/1.1 system-ui, sans-serif; background: rgba(16,14,12,.88); border: 1px solid rgba(212,175,95,.55); color: #f6e3a1; }
.au-nm { position: absolute; left: 3px; right: 3px; bottom: 3px; z-index: 2; font: 600 9px/1.1 system-ui, sans-serif;
  color: #efe5cf; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 3px #000; }

/* Modal, Panel & Age Banners */
.modal-banner, .panel-banner, .age-banner { position: relative; width: 100%; border-radius: 5px; overflow: hidden;
  border: 1px solid rgba(212,175,95,.45); margin: 6px 0 10px; background: #12100e; }
.modal-banner { height: 112px; }
.panel-banner { height: 84px; }
.age-banner { height: 64px; margin: 4px 0 8px; }
.age-banner.dim img { filter: grayscale(.6) brightness(.65); }
.modal-banner img, .panel-banner img, .age-banner img { width: 100%; height: 100%; object-fit: cover; display: block; }
.panel-banner span { position: absolute; left: 10px; bottom: 7px; z-index: 2; font: 700 11px/1 system-ui, sans-serif;
  letter-spacing: .09em; color: #f6e3a1; text-shadow: 0 2px 6px #000; }
.panel-banner::after { content: ''; position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(0,0,0,.1) 30%, rgba(10,12,16,.84) 100%); }

/* ═══════════════════════════════════════════════════════════════════════════
 * Core Build 0.26 — City Thumbnails, Siege Banner & Army Ledger Portraits
 * ═══════════════════════════════════════════════════════════════════════════ */
.city-row, .army-row-art { align-items: center; gap: 9px; }
.city-thumb { position: relative; width: 46px; height: 42px; flex-shrink: 0; border-radius: 4px; overflow: hidden;
  border: 1px solid rgba(212,175,95,.48); background: #12100e; box-shadow: 0 2px 6px rgba(0,0,0,.55); }
.city-thumb > img:first-child { width: 100%; height: 100%; object-fit: cover; display: block; }
.city-thumb .gp-mini { position: absolute; right: 2px; bottom: 2px; width: 18px; height: 18px; border-radius: 50%;
  object-fit: cover; border: 1px solid #f6d56a; box-shadow: 0 1px 4px rgba(0,0,0,.8); }
.gp-frame.sm { width: 38px; height: 38px; border-radius: 4px; }

.siege-banner { position: relative; height: 74px; border-radius: 5px; overflow: hidden; margin: 4px 0 8px;
  border: 1px solid rgba(224,72,60,.55); background: #140e0d; box-shadow: 0 3px 10px rgba(0,0,0,.6); }
.siege-emblem { position: absolute; inset: 0; display: grid; place-items: center;
  color: rgba(222,177,91,.78); font: 700 42px/1 "HOE Caps", serif;
  text-shadow: 0 3px 8px #000, 0 0 20px rgba(164,45,35,.55); }
.siege-banner::after { content: ''; position: absolute; inset: 0;
  background: linear-gradient(180deg, rgba(0,0,0,.1) 25%, rgba(24,8,8,.88) 100%); }
.siege-banner span { position: absolute; left: 9px; bottom: 6px; z-index: 2; font: 700 11px/1 system-ui, sans-serif;
  letter-spacing: .09em; color: #ffb3a7; text-shadow: 0 1px 4px #000; }

/* ═══════════════════════════════════════════════════════════════════════════
 * Core Build 0.27 — Era-Reactive UI Chrome Themes & 8-Era World News Styling
 * ═══════════════════════════════════════════════════════════════════════════ */
#game[data-era="ancient"] .hud-top, #game[data-era="bronze"] .hud-top { border-bottom-color: rgba(212,158,76,.48); }
#game[data-era="iron"] .hud-top { border-bottom-color: rgba(196,64,54,.55); box-shadow: 0 2px 12px rgba(120,24,20,.28); }
#game[data-era="medieval"] .hud-top { border-bottom-color: rgba(186,154,88,.55); }
#game[data-era="renaissance"] .hud-top { border-bottom-color: rgba(112,164,218,.48); }
#game[data-era="industrial"] .hud-top { background: linear-gradient(180deg, rgba(32,36,34,.96), rgba(20,23,22,.98)); border-bottom-color: rgba(154,166,138,.5); }
#game[data-era="industrial"] .sheet { border-top-color: rgba(154,166,138,.48); }
#game[data-era="modern"] .hud-top { background: linear-gradient(180deg, rgba(20,28,38,.96), rgba(14,19,27,.98)); border-bottom-color: rgba(98,162,226,.52); }
#game[data-era="modern"] .sheet { border-top-color: rgba(98,162,226,.52); }
#game[data-era="future"] .hud-top { background: linear-gradient(180deg, rgba(10,18,30,.96), rgba(8,13,22,.98)); border-bottom-color: rgba(74,216,255,.58); box-shadow: 0 2px 16px rgba(48,195,245,.2); }
#game[data-era="future"] .sheet { border-top-color: rgba(74,216,255,.58); box-shadow: 0 -6px 24px rgba(48,195,245,.16); }

/* World News paper themes for Medieval through Future */
.paper.medieval { background: linear-gradient(180deg, #e0d3b6, #cbb892); border-color: #6b4e26; }
.paper.renaissance { background: linear-gradient(180deg, #e8dfc8, #d5c7a7); border-color: #2f4b6e; }
.paper.industrial { background: linear-gradient(180deg, #dcd9cf, #c7c3b6); font-family: Georgia, "Times New Roman", serif; border-color: #4b5248; }
.paper.modern { background: linear-gradient(180deg, #e4e8ed, #cfd6df); color: #151b24; font-family: system-ui, -apple-system, sans-serif; border-color: #3a608a; }
.paper.future { background: linear-gradient(180deg, #0e1a2a, #0a121f); color: #d8f3ff; border: 1px solid rgba(74,216,255,.55); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.paper.future .mast { color: #5ce1ff; border-bottom-color: rgba(74,216,255,.4); }
.paper.future .sub, .paper.future h4 { color: #8ec5dc; }
.paper.future .item { border-bottom-color: rgba(74,216,255,.22); }

/* ═══════════════════════════════════════════════════════════════════════════
 * Core Build 0.28 — Review Fixes (Tech Chip Row Layout, Flag Sheen, SVG Sizing, Mobile)
 * ═══════════════════════════════════════════════════════════════════════════ */

/* Pure-CSS cloth weave sheen on .hoe-flag (replaces duplicate SVG gradient IDs) */
.hoe-flag { position: relative; }
.hoe-flag::after { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(125deg, rgba(255,255,255,.22) 0%, rgba(0,0,0,.04) 45%, rgba(255,255,255,.11) 68%, rgba(0,0,0,.3) 100%); }

/* Fix .tc flex-direction:column override & .tc span opacity bleed */
.tc.tc-has-art { flex-direction: row; align-items: center; justify-content: flex-start; gap: 9px; padding: 6px 8px; }
.tc.tc-has-art > .tc-sq, .tc.tc-has-art > .tc-tx { opacity: 1; }
.tc.tc-has-art .tc-tx b { padding-right: 26px; display: block; }
.tc.tc-has-art .tc-tx span { display: block; font-size: 11px; opacity: .82; }
.tc.known.tc-has-art .tc-tx span { color: #8fd27a; opacity: 1; }

/* Fix .card-art corner icon SVG sizing & opacity bleed */
.card.art-card .card-art .art-ic, .card.art-card .card-art .art-badge { opacity: 1; }
.card-art .art-ic svg { width: 16px; height: 16px; display: block; }

/* Mobile portrait responsiveness */
@media (max-width: 520px) {
  .hoe-flag.md { width: 28px; height: 19px; }
  .card-art { height: 78px; }
  .bldg-card .card-art { height: 66px; }
  .city-banner { height: 84px; }
  .gp-frame { width: 46px; height: 46px; }
  .tc-sq { width: 34px; height: 34px; }
}

/* 0.32 reliability polish: self-contained defeat banner (no absent key-art dependency). */
.defeat-banner { display: grid; place-items: center;
  background: radial-gradient(ellipse at 50% 35%, rgba(151,43,36,.34), transparent 60%),
              linear-gradient(145deg, #1b1a1a, #090b12 70%); }
.defeat-banner span { color: rgba(220,177,96,.78); font: 700 58px/1 "HOE Caps", serif;
  text-shadow: 0 3px 12px #000, 0 0 24px rgba(139,36,29,.55); }

/* ---------- forced landscape / portrait layout overrides (Core Build 0.35 polish) ---------- */
html.force-landscape #game .sheet{ left:auto; right:0; top:calc(44px + env(safe-area-inset-top)); bottom:calc(50px + env(safe-area-inset-bottom)); width:min(420px, 46vw); max-height:none; border-top:0; border-left:2px solid var(--gold-400); transform:translateX(105%); box-shadow:-8px 0 30px rgba(0,0,0,.6); }
html.force-landscape #game .sheet.open{ transform:none; }
html.force-landscape #game .sheet[data-snap] .grab{ display:none; }
html.force-landscape #game .hud-top{ flex-wrap:nowrap; }
html.force-landscape #game .resbar{ order:0; flex:1; }
html.force-landscape #game .nav{ flex-direction:row; gap:6px; font-size:10.5px; }
html.force-portrait #game .hud-top{ flex-wrap:wrap; }
html.force-portrait #game .resbar{ order:3; flex:0 0 100%; }
html.force-portrait #game .nav{ flex-direction:column; gap:1px; font-size:9px; }
.nation-selected-mark{ display:flex; align-items:center; gap:10px; padding:8px 12px; border-radius:8px; background:rgba(14,18,28,.75); border:1px solid rgba(220,184,79,.38); }
.nation-selected-mark span{ font-size:13px; color:var(--ink); }

/* Build 1.0: Cinematics, Historical Events & Banner Customizer */
.cine-card { max-width: 520px; text-align: center; }
.cine-stage { position: relative; width: 100%; aspect-ratio: 16 / 9; border-radius: 8px; overflow: hidden; margin-bottom: 12px; border: 1px solid rgba(232,197,116,.45); background: #10141c; }
.cine-vid { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .72; }
.cine-art { position: relative; z-index: 1; width: 100%; height: 100%; object-fit: cover; opacity: .88; animation: kenBurns 14s ease-in-out infinite alternate; }
@keyframes kenBurns { from { transform: scale(1.0); } to { transform: scale(1.08); } }
.cine-vignette { position: absolute; inset: 0; z-index: 2; background: radial-gradient(circle, rgba(0,0,0,0) 45%, rgba(8,10,14,.78) 100%); pointer-events: none; }
.cine-kicker { position: absolute; bottom: 8px; left: 0; right: 0; z-index: 3; font-size: 11px; letter-spacing: .16em; color: #f6df9b; text-shadow: 0 1px 4px #000; font-weight: 700; }
.cine-quote { margin: 8px 0; padding: 8px 12px; border-left: 2px solid #d4af5a; background: rgba(212,175,90,.08); font-style: italic; color: #efe3c2; text-align: left; }
.event-choices { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.event-choice { width: 100%; text-align: left; cursor: pointer; background: rgba(255,255,255,.04); border: 1px solid rgba(232,197,116,.28); border-radius: 6px; padding: 8px 10px; }
.event-choice:hover { border-color: #e8c574; background: rgba(232,197,116,.1); }
.swatch-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 6px 0 10px; }
.color-swatch { width: 28px; height: 28px; border-radius: 50%; border: 2px solid rgba(255,255,255,.35); cursor: pointer; }
.color-swatch.on { border-color: #fff; box-shadow: 0 0 0 2px #d4af5a; }
.text-in { width: 100%; box-sizing: border-box; padding: 8px 10px; border-radius: 6px; border: 1px solid rgba(232,197,116,.35); background: rgba(12,15,22,.85); color: #f5efe0; font-size: 14px; }

/* Build 1.1: Rome Total War-style Equipment Badges, Experience Chevrons & Soldier Health Bars */
.au-eq { position: absolute; top: 3px; left: 3px; display: flex; gap: 2px; z-index: 3; }
.eq-b { display: inline-flex; align-items: center; justify-content: center; width: 15px; height: 15px; border-radius: 3px; font-style: normal; font-size: 10px; font-weight: 700; box-shadow: 0 1px 3px rgba(0,0,0,.75); }
.eq-bronze { background: #9c6234; color: #ffe6c8; border: 1px solid #d99b66; }
.eq-silver { background: #8f9aa8; color: #f6fbff; border: 1px solid #dce5f0; }
.eq-gold { background: #c89624; color: #fff8d6; border: 1px solid #ffe484; }
.au-xp { position: absolute; top: 3px; right: 3px; padding: 1px 4px; border-radius: 3px; font-size: 10px; font-weight: 800; letter-spacing: -.5px; z-index: 3; box-shadow: 0 1px 3px rgba(0,0,0,.75); }
.xp-bronze { background: rgba(138,82,38,.92); color: #ffd9b0; border: 1px solid #d99b66; }
.xp-silver { background: rgba(108,120,136,.94); color: #ffffff; border: 1px solid #e2eaf2; }
.xp-gold { background: rgba(186,136,24,.95); color: #fff9d6; border: 1px solid #ffe484; }
.au-hp { position: absolute; left: 2px; right: 2px; bottom: 2px; height: 3px; background: rgba(0,0,0,.65); border-radius: 2px; overflow: hidden; z-index: 3; }
.au-hp i { display: block; height: 100%; }

/* Build 1.6: Vast Unit Organizer & Rome: Total War Battle Reports */
.rec-tpls { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 6px 0 8px; padding: 7px 8px; background: rgba(255,255,255,.04); border: 1px solid rgba(240,199,90,.22); border-radius: 8px; }
.rec-lbl { font-size: 10px; font-weight: 800; letter-spacing: .08em; color: #f0c75a; margin-right: 4px; }
.rec-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 6px 0; }
.rec-tools .mini.on { background: #f0c75a; color: #191307; font-weight: 800; }
.rec-search { flex: 1; min-width: 120px; padding: 5px 9px; border-radius: 6px; border: 1px solid rgba(255,255,255,.16); background: rgba(0,0,0,.35); color: #f4efe6; font-size: 12px; }
.rec-pills { display: flex; gap: 5px; overflow-x: auto; padding: 4px 0 8px; scrollbar-width: thin; }
.rpill { flex: 0 0 auto; padding: 5px 9px; border-radius: 999px; border: 1px solid rgba(255,255,255,.15); background: rgba(255,255,255,.06); color: #e7dfd1; font-size: 11px; font-weight: 700; cursor: pointer; white-space: nowrap; }
.rpill em { font-style: normal; opacity: .72; margin-left: 3px; font-size: 10px; }
.rpill.on { background: #f0c75a; color: #1a1204; border-color: #f6e3a1; }

.battle-modal { max-width: 540px; }
.battle-banner { text-align: center; padding: 10px 12px; margin: 8px 0 10px; border: 1.5px solid #f0c75a; border-radius: 8px; background: linear-gradient(180deg, rgba(240,199,90,.12), rgba(15,12,8,.55)); }
.bb-rank { font-size: 17px; font-weight: 900; letter-spacing: .08em; }
.bb-meta { font-size: 11px; color: #d8ccb4; margin-top: 3px; }
.bb-mon { margin-top: 5px; font-size: 10px; font-weight: 800; letter-spacing: .07em; color: #fff1a8; }
.battle-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 8px 0 10px; }
@media (max-width: 460px) { .battle-grid { grid-template-columns: 1fr; } }
.battle-side { padding: 8px 10px; border-radius: 8px; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.12); }
.battle-side.win { border-color: rgba(126,231,135,.45); }
.battle-side.lose { border-color: rgba(248,81,73,.38); }
.bs-hdr { margin-bottom: 6px; padding-bottom: 5px; border-bottom: 1px solid rgba(255,255,255,.1); }
.bs-hdr span { display: block; font-size: 9px; letter-spacing: .1em; opacity: .68; }
.bs-hdr b { display: block; font-size: 13px; color: #f6e3a1; }
.bs-hdr em { display: block; font-size: 10px; opacity: .82; font-style: normal; }
.bs-row { display: flex; justify-content: space-between; font-size: 12px; padding: 2px 0; }
.bs-row.bad b { color: #ff7b72; }
.bs-row.warn b { color: #f2cc60; }
.bs-row.good b { color: #7ee787; }
.bs-rec { margin-top: 5px; font-size: 10px; color: #7ee787; opacity: .9; }
.captive-box { margin: 8px 0 10px; padding: 9px 10px; border-radius: 8px; background: rgba(240,199,90,.08); border: 1px solid rgba(240,199,90,.35); }
.cb-title { font-size: 11px; font-weight: 800; letter-spacing: .08em; color: #f6e3a1; margin-bottom: 7px; text-align: center; }
.captive-acts { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.captive-acts .act.bad { border-color: rgba(248,81,73,.55); color: #ff948d; }

/* Build 1.7: Peace Conference, Custom Corps Designer & World History Timelapse */
.peace-modal, .tpl-modal, .tl-modal { max-width: 560px; }
.peace-bar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px; padding: 8px 10px; margin: 6px 0 10px; border-radius: 8px; background: rgba(240,199,90,.09); border: 1px solid rgba(240,199,90,.35); font-size: 12px; }
.peace-bar .good { color: #7ee787; }
.peace-bar .bad { color: #ff7b72; }
.peace-clauses, .peace-lands { display: flex; flex-direction: column; gap: 5px; max-height: 170px; overflow-y: auto; padding: 4px 2px; }
.pc-row { display: flex; align-items: flex-start; gap: 8px; padding: 6px 8px; border-radius: 6px; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.1); font-size: 12px; cursor: pointer; }
.ctpl-chip { display: inline-flex; align-items: center; gap: 2px; }
.ctpl-del { padding: 3px 5px !important; opacity: .75; }
.ctpl-picked { display: flex; flex-wrap: wrap; gap: 5px; min-height: 30px; padding: 6px; margin-bottom: 6px; border-radius: 6px; background: rgba(255,255,255,.04); border: 1px dashed rgba(240,199,90,.35); }
.ctpl-pool { display: flex; flex-wrap: wrap; gap: 5px; max-height: 180px; overflow-y: auto; padding: 4px 0; }
.tl-leaders { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 4px; }
.tl-tag { font-size: 11px; padding: 3px 8px; border-radius: 999px; background: rgba(255,255,255,.06); border: 1.5px solid #888; }

/* Build 1.9: Tactile Button Weight & Screen-Shake VFX */
.act, .mini, .rpill { transition: transform 90ms ease, filter 120ms ease, box-shadow 120ms ease; }
.act:active:not(:disabled), .mini:active:not(:disabled), .rpill:active { transform: scale(0.95); filter: brightness(1.12); }
.act.primary { box-shadow: 0 2px 10px rgba(240, 199, 90, 0.24); }
.act.danger { box-shadow: 0 2px 10px rgba(240, 82, 74, 0.26); }
@keyframes hoeShake {
  0%, 100% { transform: translate3d(0, 0, 0); }
  20% { transform: translate3d(-5px, 3px, 0); }
  40% { transform: translate3d(5px, -3px, 0); }
  60% { transform: translate3d(-4px, -2px, 0); }
  80% { transform: translate3d(4px, 2px, 0); }
}
.map-shake { animation: hoeShake 420ms cubic-bezier(.36,.07,.19,.97) both; }

/* Build 2.0: Government-Driven Leadership, Victory Paths & Pre-Battle Odds */
.gov-card { padding: 10px 12px; margin: 6px 0 12px; border-radius: 10px; background: linear-gradient(180deg, rgba(240,199,90,.09), rgba(16,18,24,.6)); border: 1px solid rgba(240,199,90,.32); }
.gc-kicker { font-size: 10px; font-weight: 800; letter-spacing: .1em; color: #f0c75a; margin-bottom: 4px; }
.gc-ruler { font-size: 14px; margin-bottom: 4px; }
.gc-ruler span { font-size: 12px; color: #d5c9b0; margin-left: 6px; }
.gc-meta { font-size: 12px; color: #c9bfb0; margin-bottom: 8px; }
.gc-heirs { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; }
.vic-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 6px 0 12px; }
@media (max-width: 480px) { .vic-grid { grid-template-columns: 1fr; } }
.vic-card { padding: 8px 10px; border-radius: 8px; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.12); }
.vic-card.won { border-color: #f0c75a; background: rgba(240,199,90,.12); }
.vc-top { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px; }
.vic-card small { display: block; font-size: 10.5px; color: #b8ae9c; margin-top: 4px; }
.pre-battle { padding: 9px 11px; margin: 8px 0; border-radius: 8px; background: rgba(255,255,255,.04); border: 1px solid rgba(240,199,90,.3); }
.pb-hdr { display: flex; justify-content: space-between; font-size: 11px; font-weight: 800; letter-spacing: .06em; margin-bottom: 5px; }
.pb-hdr .good { color: #7ee787; } .pb-hdr .warn { color: #f2cc60; } .pb-hdr .bad { color: #ff7b72; }
.pb-nums { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 5px; }
.pb-tags { display: flex; flex-wrap: wrap; gap: 4px; }

/* ---------- Build 3.9: Evolving Army Organization & Order of Battle UI ---------- */
.org-bar{ display:flex; flex-wrap:wrap; gap:5px; margin:6px 0 8px; }
.oob-grid{ display:grid; grid-template-columns:repeat(auto-fit, minmax(145px, 1fr)); gap:6px; margin:6px 0 8px; }
.oob-card{ padding:6px 8px; border:1px solid rgba(220,184,79,.28); background:rgba(3,7,20,.55); border-radius:3px; }
.oob-card.sup{ border-color:rgba(95,194,74,.45); background:rgba(12,34,24,.45); }
.oob-card b{ display:block; font:700 9.5px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.12em; color:var(--gold-300); margin-bottom:2px; }
.oob-card.sup b{ color:#9fd38a; }
.oob-card span{ display:block; font-size:12.5px; color:var(--ink-dim); line-height:1.25; }
.split-row{ display:flex; align-items:center; gap:6px; padding:6px 2px; border-bottom:1px solid rgba(220,184,79,.14); }
.split-row .main{ flex:1; min-width:0; }
.split-row .main b{ display:block; font:700 12px Cinzel, "HOE Caps", Georgia, serif; color:var(--ink); }
.split-row .main span{ display:block; font-size:13px; color:var(--ink-dim); }

/* ---------- Build 4.0: Compact Zero-Scroll UI, Strategic Sliders, Zoom Rail & Living Cinematics ---------- */
.act.sm{ min-height:28px; padding:4px 8px; font-size:10px; letter-spacing:.08em; border-radius:3px; }
.acts.compact-bar{ gap:4px; margin:4px 0 6px; }
.sub-pills{ display:flex; flex-wrap:wrap; gap:4px; margin:0 0 8px; padding-bottom:6px; border-bottom:1px solid rgba(220,184,79,.2); }
.stat-strip, .yield-strip{ display:flex; flex-wrap:wrap; gap:6px; align-items:center; padding:4px 7px; margin:3px 0 6px; border:1px solid rgba(220,184,79,.25); background:rgba(3,7,20,.58); border-radius:3px; font:600 11.5px system-ui, sans-serif; color:var(--ink); }
.yield-strip{ justify-content:space-between; color:var(--gold-200); }
.slider-card{ padding:6px 8px; margin:5px 0; border:1px solid rgba(220,184,79,.28); background:rgba(4,10,28,.65); border-radius:4px; }
.slider-card.compact{ padding:4px 7px; margin:4px 0; }
.slider-card .sl-h{ display:flex; justify-content:space-between; align-items:center; font:700 9.5px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.12em; color:var(--gold-300); margin-bottom:3px; }
.slider-card .sl-h b{ color:var(--gold-100); font-family:system-ui, sans-serif; font-size:11px; letter-spacing:0; }
.slider-card input[type="range"]{ width:100%; accent-color:var(--gold-300); cursor:pointer; }
.slider-card .sl-row{ display:flex; align-items:center; gap:8px; }
.slider-card .sl-row input[type="range"]{ flex:1; }
.slider.compact{ gap:6px; margin:5px 0; flex-wrap:wrap; }

.zoom-rail{ display:flex; flex-direction:column; align-items:center; gap:3px; padding:6px 4px; border:1px solid var(--gold-400); border-radius:20px; background:rgba(4,9,26,.88); box-shadow:0 2px 8px rgba(0,0,0,.55); }
.zoom-rail input[type="range"]{ writing-mode:vertical-lr; direction:rtl; width:18px; height:76px; accent-color:var(--gold-300); cursor:pointer; margin:0; }
.zoom-rail span{ font:800 8.5px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.08em; color:var(--gold-200); }

.cine-art.kenburns{ animation:hoe-kenburns 9s ease-in-out infinite alternate; }
@keyframes hoe-kenburns{ 0%{ transform:scale(1.0) translate3d(0,0,0); } 100%{ transform:scale(1.11) translate3d(-1.5%,-1.2%,0); } }
.ev-stage{ height:124px; margin-bottom:8px; border-radius:6px; }
.cine-motes{ position:absolute; inset:0; pointer-events:none; overflow:hidden; }
.cine-motes i{ position:absolute; bottom:-8px; width:4px; height:4px; border-radius:50%; opacity:0; animation:hoe-mote 4.6s linear infinite; }
.cine-motes.tone-war i{ background:#ff9248; box-shadow:0 0 6px #ff5a2a; }
.cine-motes.tone-gold i{ background:#ffe58a; box-shadow:0 0 6px #f0c248; }
.cine-motes.tone-silver i{ background:#d8ebff; box-shadow:0 0 6px #82c6ff; }
.cine-motes i:nth-child(1){ left:8%; animation-delay:0s; }
.cine-motes i:nth-child(2){ left:18%; animation-delay:.7s; }
.cine-motes i:nth-child(3){ left:29%; animation-delay:1.4s; }
.cine-motes i:nth-child(4){ left:38%; animation-delay:2.1s; }
.cine-motes i:nth-child(5){ left:49%; animation-delay:.4s; }
.cine-motes i:nth-child(6){ left:58%; animation-delay:1.8s; }
.cine-motes i:nth-child(7){ left:67%; animation-delay:2.6s; }
.cine-motes i:nth-child(8){ left:76%; animation-delay:1.1s; }
.cine-motes i:nth-child(9){ left:85%; animation-delay:2.9s; }
.cine-motes i:nth-child(10){ left:93%; animation-delay:.9s; }
@keyframes hoe-mote{ 0%{ transform:translateY(0) scale(.8); opacity:0; } 20%{ opacity:.85; } 100%{ transform:translateY(-170px) translateX(14px) scale(1.25); opacity:0; } }

.vignette-host{ position:absolute; top:calc(var(--hud-b, 56px) + 8px); left:50%; transform:translateX(-50%); z-index:9; display:flex; flex-direction:column; gap:6px; pointer-events:none; width:min(340px, 86vw); }
.mini-vig{ pointer-events:auto; display:flex; align-items:center; gap:9px; padding:6px 10px; border:1px solid var(--gold-400); background:linear-gradient(180deg, rgba(11,28,68,.95), rgba(4,10,28,.95)); box-shadow:0 6px 22px rgba(0,0,0,.65); border-radius:6px; cursor:pointer; animation:hoe-vig-in .26s ease-out; transition:opacity .25s ease, transform .25s ease; }
.mini-vig.tone-war{ border-color:#d85a44; }
.mini-vig.tone-ally{ border-color:#62c478; }
.mini-vig.out{ opacity:0; transform:translateY(-10px); }
.mv-art{ width:46px; height:34px; object-fit:cover; border-radius:4px; border:1px solid rgba(246,227,161,.45); flex:none; }
.mv-ic{ width:32px; height:32px; display:flex; align-items:center; justify-content:center; font-size:18px; border-radius:50%; background:rgba(246,227,161,.12); border:1px solid var(--gold-400); flex:none; }
.mv-body{ min-width:0; flex:1; }
.mv-body em{ display:block; font:800 8.5px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.14em; color:var(--gold-300); font-style:normal; }
.mv-body b{ display:block; font:700 12.5px Cinzel, "HOE Caps", Georgia, serif; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.mv-body span{ display:block; font-size:12px; color:var(--ink-dim); line-height:1.2; }
@keyframes hoe-vig-in{ from{ opacity:0; transform:translateY(-12px) scale(.97); } to{ opacity:1; transform:none; } }
body.no-motion .cine-art.kenburns, body.no-motion .cine-motes i{ animation:none !important; }

/* ---------- Build 4.0.1: Video Stage Clarity ---------- */
.cine-stage.has-vid .cine-vid{ opacity:1; z-index:1; }
.cine-stage.has-vid .cine-motes{ z-index:2; }

/* ═══ Merged from Core Build 0.35 (map pop-ups 0.32, era event frames 0.35) ═══ */
/* Core Build 0.32: map pop-ups — the art of a tapped city or work and what it does */
.map-pop{ position:absolute; z-index:40; width:min(300px, calc(100% - 16px)); max-height:min(70vh, 520px); overflow:auto; padding:10px 12px 12px;
  background:linear-gradient(180deg, rgba(10,18,40,.97), rgba(4,9,26,.97)); border:1px solid var(--gold-400, #c9a227); border-radius:6px;
  box-shadow:0 8px 28px rgba(0,0,0,.6), inset 0 0 0 1px rgba(255,236,170,.06); color:var(--ink, #ece4cf); font-family:system-ui, sans-serif; font-size:12.5px; line-height:1.35; }
.map-pop[hidden]{ display:none; }
.map-pop .mp-x{ position:absolute; top:6px; right:6px; width:28px; height:28px; border:1px solid rgba(220,184,79,.4); border-radius:50%; background:rgba(3,7,20,.7); color:var(--gold-200, #f3dc93); font-size:13px; }
.map-pop .mp-art{ display:flex; justify-content:center; align-items:flex-end; min-height:60px; margin:2px 22px 6px; padding:6px;
  background:radial-gradient(ellipse at 50% 70%, rgba(120,140,80,.35), rgba(0,0,0,0) 70%); }
.map-pop .mp-art canvas{ max-width:100%; max-height:150px; height:auto; image-rendering:auto; filter:drop-shadow(0 4px 6px rgba(0,0,0,.5)); }
.map-pop .mp-h{ border-bottom:1px solid rgba(220,184,79,.3); padding-bottom:6px; margin-bottom:6px; }
.map-pop .mp-h b{ display:block; font:700 15px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.06em; color:var(--gold-200, #f3dc93); }
.map-pop .mp-h span{ font-size:11px; color:var(--ink-faint, #a9a293); letter-spacing:.04em; }
.map-pop .mp-rows{ display:grid; grid-template-columns:auto 1fr; gap:3px 10px; margin:0; }
.map-pop .mp-rows dt{ color:var(--gold-200, #f3dc93); font-weight:600; white-space:nowrap; }
.map-pop .mp-rows dd{ margin:0; }
.map-pop .mp-rows dd.wide{ grid-column:1 / -1; }
.map-pop .mp-note{ margin:8px 0 0; color:var(--ink-faint, #a9a293); font-style:italic; }
.map-pop .mp-go{ margin-top:10px; width:100%; height:30px; border:1px solid var(--gold-400, #c9a227); background:linear-gradient(180deg,#142c5e,#060f28); color:var(--gold-200, #f3dc93); font:700 11px Cinzel, "HOE Caps", Georgia, serif; letter-spacing:.1em; }

/* ── Core Build 0.35: era event frames (VFX & Polish package, eraEventFrames.css), worn by every event and decree card.
   Only the frame changes with the era; the card keeps its size and layout. ── */
.modal .card.hoe-event-modal {
  --frame-bg: #261e16; --frame-surface: #32271d; --frame-border: #b68a44;
  --frame-border-inner: rgba(255, 224, 150, 0.28); --frame-accent: #d9a84e;
  --frame-text: #f3e8d2; --frame-muted: #c2b092; --frame-glow: rgba(0, 0, 0, 0.65);
  background: linear-gradient(180deg, var(--frame-surface) 0%, var(--frame-bg) 100%);
  color: var(--frame-text); border: 2px solid var(--frame-border); border-radius: 6px;
  box-shadow: inset 0 1px 0 var(--frame-border-inner), inset 0 0 18px rgba(0, 0, 0, 0.55), 0 10px 28px var(--frame-glow);
}
.modal .card.hoe-event-modal h2 { color: var(--frame-accent); border-bottom: 1px solid var(--frame-border-inner); padding-bottom: 6px; }
.modal .card.hoe-event-modal .yr { color: var(--frame-muted); }
.modal .card.hoe-event-modal .act { border-color: var(--frame-border); box-shadow: inset 0 1px 0 var(--frame-border-inner); }
.modal .card.hoe-event-modal .act.primary { background: linear-gradient(180deg, rgba(255,255,255,0.12), rgba(0,0,0,0.22)), var(--frame-surface); color: var(--frame-accent); }
.modal .card.hoe-event-modal[data-era="ancient"] { --frame-bg: #2a2016; --frame-surface: #3b2d1e; --frame-border: #c49746; --frame-accent: #e8be66; }
.modal .card.hoe-event-modal[data-era="bronze"] { --frame-bg: #241b15; --frame-surface: #34251c; --frame-border: #b87333; --frame-accent: #df9a52; }
.modal .card.hoe-event-modal[data-era="iron"] { --frame-bg: #1e1817; --frame-surface: #2d2220; --frame-border: #a88746; --frame-accent: #e0b85c; border-top: 3px solid #9e2a24; }
.modal .card.hoe-event-modal[data-era="medieval"] { --frame-bg: #1c1a18; --frame-surface: #2b2723; --frame-border: #9a8866; --frame-accent: #e2be64; border-radius: 4px; }
.modal .card.hoe-event-modal[data-era="renaissance"] { --frame-bg: #221a14; --frame-surface: #31251b; --frame-border: #cca352; --frame-accent: #f0ca72; outline: 1px solid rgba(204, 163, 82, 0.35); outline-offset: -5px; }
.modal .card.hoe-event-modal[data-era="industrial"] { --frame-bg: #1b1f1b; --frame-surface: #262c25; --frame-border: #7d8672; --frame-border-inner: rgba(210, 220, 195, 0.2); --frame-accent: #d4b96a; --frame-text: #e6eadf; border-radius: 2px; }
.modal .card.hoe-event-modal[data-era="modern"] { --frame-bg: #111820; --frame-surface: #19232f; --frame-border: #4a6b82; --frame-border-inner: rgba(120, 195, 235, 0.22); --frame-accent: #52d6a0; --frame-text: #e4eef5; border-radius: 3px; }
.modal .card.hoe-event-modal[data-era="future"] {
  --frame-bg: rgba(8, 16, 28, 0.94); --frame-surface: rgba(14, 28, 48, 0.94);
  --frame-border: #32d2f2; --frame-border-inner: rgba(80, 235, 255, 0.38);
  --frame-accent: #5ce8ff; --frame-text: #e4f8ff; --frame-glow: rgba(34, 200, 255, 0.25);
  border-radius: 2px; clip-path: polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px);
}

```

---

## FILE 03/12 — `src/ui/icons.js`

```js
/**
 * Icon system (Core Build 0.14): every unit, building and resource gets a drawn emblem instead of an emoji.
 *  - Units: a heater-shield badge. The silhouette follows the unit's role (and kind: oared ship, tank, jet...). The enamel colour
 *    and a row of pips on the chief band show the era that unlocks it, so a Hoplite and a Starfighter read differently at a glance.
 *  - Buildings: an arched doorway tablet, with a glyph per building and the same era enamel.
 *  - Resources: round coin medallions.
 * All art is SVG built in code (no files), so Muse's painted art can later replace any single icon by id.
 */
import { UNIT_BY_ID, BUILDING_BY_ID, TECH_BY_ID, ERAS } from '../data/rules.js';

const ERA_ORDER = ERAS.map(e => e.id);
// [centre, edge, band] per era: earth, bronze, iron-grey, crimson, royal blue, soot, teal, violet
const ERA_COL = {
  ancient: ['#7f8f4e', '#2f3a1a', '#9fb15f'], bronze: ['#a9733a', '#41270f', '#d29a52'], iron: ['#7a8593', '#262d38', '#a9b4c2'],
  medieval: ['#a64444', '#3b1212', '#d46a6a'], renaissance: ['#4a74b8', '#13254a', '#78a2e0'], industrial: ['#76767f', '#1d1d24', '#a8a8b3'],
  modern: ['#2f9a85', '#0c3029', '#5fcdb7'], future: ['#9a62d8', '#2a1250', '#c394f2'],
};
const eraOfReq = (req) => { const t = TECH_BY_ID[Array.isArray(req) ? req[0] : req]; return t?.era || 'ancient'; };

let defsDone = false;
function defs() {
  if (defsDone || typeof document === 'undefined') return; defsDone = true;
  const grads = Object.entries(ERA_COL).map(([id, [c, e]]) => `<radialGradient id="gi-en-${id}" cx=".5" cy=".38" r=".8"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${e}"/></radialGradient>`).join('');
  const el = document.createElement('div'); el.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<svg width="0" height="0"><defs>
    <linearGradient id="gi-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".35" stop-color="#e2bd58"/><stop offset=".7" stop-color="#a9801f"/><stop offset="1" stop-color="#f0d27a"/></linearGradient>
    <linearGradient id="gi-parch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf3da"/><stop offset="1" stop-color="#d9c690"/></linearGradient>
    <radialGradient id="gi-navy" cx=".5" cy=".35" r=".85"><stop offset="0" stop-color="#27427f"/><stop offset="1" stop-color="#0a1330"/></radialGradient>${grads}
  </defs></svg>`;
  document.body.appendChild(el);
}

/* ---------- glyph helpers (drawn in a 0..40 box) ---------- */
const g = (inner) => inner;
const horse = (rider) => `<ellipse class="ink" cx="17" cy="24" rx="11" ry="6.5"/><path class="ink" d="M24 21 L28 9 L35 11 L36 15 L31 17 L28 27Z"/><path class="line" d="M9 29V38M14 30V38M21 30V38M26 29V38M6 22Q2 26 4 32"/>${rider}`;
const WALL = (extra = '') => `<path class="ink" d="M2 18H38V36H2z"/><path class="ink" d="M2 10h6v8H2zM12 10h6v8h-6zM22 10h6v8h-6zM32 10h6v8h-6z"/><path class="cut" d="M2 27H38M12 18V27M24 27V36M30 18V27"/>${extra}`;
const ANVIL = `<path class="ink" d="M3 14H31Q39 14 39 19Q33 20 28 22V28H33V34H9V28H15V22Q9 21 3 14z"/>`;
const CROSS = `<circle class="ink" cx="20" cy="20" r="15"/><path class="cut" d="M17 9H23V17H31V23H23V31H17V23H9V17H17z"/>`;

const UNIT_GLYPH = {
  inf: () => `<circle class="ink" cx="17" cy="7" r="4.6"/><path class="ink" d="M9 16Q17 12 25 16L27 36H7z"/><circle class="acc" cx="9" cy="25" r="8.5"/><circle class="cut" cx="9" cy="25" r="3"/><path class="line" d="M29 8V34M26 14H32"/>`,
  spear: () => `<path class="ink" d="M9 11a5 5 0 0 1 10 0v3H9z"/><path class="line thin" d="M14 5Q19 1 22 6"/><path class="ink" d="M10 17H24L25 36H9z"/><circle class="acc" cx="13" cy="26" r="10"/><circle class="cut" cx="13" cy="26" r="3.4"/><path class="line" d="M31 6V39"/><path class="ink" d="M31 0L28 8H34z"/>`,
  ranged: () => `<circle class="ink" cx="13" cy="8" r="4.2"/><path class="ink" d="M6 16Q13 13 20 16L21 36H5z"/><path class="line" d="M28 3Q39 20 28 37M18 20H37M34 17L38 20L34 23"/><path class="line thin" d="M28 3V37"/>`,
  cav: () => g(horse(`<circle class="ink" cx="15" cy="9" r="3.6"/><path class="ink" d="M11 13H19L18 21H12z"/><path class="line" d="M18 14L38 2"/>`)),
  lightcav: () => g(horse(`<circle class="ink" cx="15" cy="9" r="3.6"/><path class="ink" d="M11 13H19L18 21H12z"/><path class="line" d="M22 5Q31 14 22 23"/><path class="line thin" d="M22 5V23"/>`)),
  elephant: () => `<ellipse class="ink" cx="17" cy="22" rx="13" ry="9"/><circle class="ink" cx="31" cy="20" r="6"/><path class="line" d="M35 24Q40 30 35 37"/><path class="acc" d="M30 25Q36 26 38 21 L36 20Q34 23 30 23z"/><path class="ink" d="M7 28h5v10H7zM15 29h5v9h-5zM23 28h5v10h-5z"/><path class="acc" d="M9 5h14v8H9z"/><path class="line thin" d="M8 5H24"/>`,
  siege: () => `<circle class="ink" cx="9" cy="34" r="4"/><circle class="ink" cx="27" cy="34" r="4"/><path class="line" d="M4 30H32M8 30L18 14L28 30M6 8L24 26"/><circle class="acc" cx="6" cy="7" r="3.6"/>`,
  art: () => `<rect class="ink" x="3" y="11" width="27" height="8" rx="2.5" transform="rotate(16 16 15)"/><circle class="ink" cx="24" cy="30" r="8"/><circle class="cut" cx="24" cy="30" r="2.4"/><path class="line thin" d="M24 22V38M16 30H32"/><path class="line" d="M24 30L4 37"/><circle class="acc" cx="35" cy="14" r="2.4"/>`,
  sp_artillery: () => `<path class="ink" d="M3 28H35Q39 28 39 32Q39 36 35 36H5Q1 36 1 32Q1 28 3 28z"/><path class="ink" d="M8 19H24L26 28H6z"/><path class="line" d="M24 22L40 15"/><path class="line thin" d="M6 32H34"/>`,
  plasma_artillery: () => `<path class="ink" d="M3 28H33L35 36H5z"/><path class="ink" d="M8 19H22L24 28H6z"/><path class="line" d="M22 22L36 14"/><circle class="acc" cx="37" cy="13" r="3.4"/><path class="line thin" d="M6 32H34"/>`,
  armor: () => `<path class="ink" d="M3 28H37Q39 28 39 31V32Q39 36 35 36H5Q1 36 1 32V31Q1 28 3 28z"/><path class="ink" d="M6 22H34L37 28H3z"/><path class="ink" d="M12 14H26L29 22H10z"/><path class="line" d="M28 18H40"/><path class="line thin" d="M6 32H34"/>`,
  hover_tank: () => `<path class="ink" d="M3 22H34L38 29H2z"/><path class="ink" d="M12 14H26L29 22H10z"/><path class="line" d="M28 18H40"/><path class="acc" d="M5 33H35L33 36H7z"/><path class="line thin" d="M9 38H31"/>`,
  assault_walker: () => `<path class="ink" d="M10 8H30V20H10z"/><rect class="acc" x="15" y="11" width="10" height="4" rx="1"/><path class="line" d="M14 20L9 37M26 20L31 37M30 13H40"/><path class="line" d="M5 38H14M26 38H35"/>`,
  gunship: () => `<ellipse class="ink" cx="17" cy="22" rx="11" ry="5.5"/><ellipse class="acc" cx="24" cy="21" rx="4" ry="3"/><path class="ink" d="M1 20H9V23H1z"/><path class="line" d="M3 12H33M17 12V17M8 31H26M10 28V31M24 28V31"/><path class="ink" d="M12 26h6v3h-6z"/>`,
  support: () => CROSS,
  at: () => `<path class="ink" d="M13 11L22 9L25 28L12 31z"/><path class="line" d="M23 18H40"/><circle class="ink" cx="11" cy="32" r="7"/><circle class="cut" cx="11" cy="32" r="2.2"/><path class="line" d="M8 35L1 39"/>`,
  aa: () => `<path class="ink" d="M8 36H28L25 28H11z"/><path class="line" d="M14 27L8 6M18 27L15 3M22 27L22 3M26 27L31 6"/>`,
};
const UNIT_BY_KIND = {
  galley: () => `<path class="ink" d="M2 26Q20 34 38 24L36 30Q20 38 4 31z"/><path class="line thin" d="M10 30L6 37M16 31L13 38M22 31L20 38M28 30L27 37"/><path class="line" d="M20 25V8"/><path class="ink" d="M20 8L32 22H20z"/>`,
  cog: () => `<path class="ink" d="M3 28H37L32 36H8z"/><path class="line" d="M13 28V6M27 28V9"/><path class="ink" d="M7 8H19V20H7zM21 11H33V22H21z"/><path class="acc" d="M13 6L19 4V8z"/>`,
  steel: () => `<path class="ink" d="M1 26H39L35 33H6z"/><path class="ink" d="M14 18H26V26H14zM18 11H22V18H18z"/><path class="ink" d="M5 22H12V26H5zM28 22H35V26H28z"/><path class="line" d="M5 23H0M35 23H40"/>`,
  submarine: () => `<ellipse class="ink" cx="20" cy="26" rx="18" ry="6"/><path class="ink" d="M16 16H24V22H16z"/><path class="line" d="M21 16V10H27M0 34Q10 31 20 34T40 34"/>`,
  scifi: () => `<path class="ink" d="M1 26L12 20H30L39 26L30 33H10z"/><path class="ink" d="M15 14H25L27 20H13z"/><path class="acc" d="M9 27H31"/><circle class="acc" cx="37" cy="26" r="1.8"/>`,
  void: () => `<path class="ink" d="M0 27L11 21H31L40 27L31 35H9z"/><path class="ink" d="M14 13H26L29 21H11z"/><path class="line" d="M11 21L7 8M29 21L33 8"/><path class="acc" d="M8 28H32"/><circle class="acc" cx="20" cy="17" r="2.2"/>`,
  fighter: () => `<ellipse class="ink" cx="20" cy="20" rx="17" ry="3.4"/><path class="ink" d="M15 20L7 5H12L25 20L12 35H7z"/><path class="ink" d="M5 20L1 13H5L10 20L5 27H1z"/><path class="line" d="M36 14V26"/>`,
  jet: () => `<path class="ink" d="M20 1L24 13L38 25V29L24 25L23 33L28 37V39L20 37L12 39V37L17 33L16 25L2 29V25L16 13z"/><ellipse class="acc" cx="20" cy="12" rx="2" ry="4"/>`,
  bomber: () => `<path class="ink" d="M20 2L23 11L39 21V26L23 23L22 32L28 36V38L20 36L12 38V36L18 32L17 23L1 26V21L17 11z"/><circle class="cut" cx="9" cy="23" r="1.6"/><circle class="cut" cx="31" cy="23" r="1.6"/>`,
  drone: () => [[11, 12], [29, 14], [20, 29]].map(([x, y]) => `<circle class="ink" cx="${x}" cy="${y}" r="2.8"/><path class="line thin" d="M${x - 5} ${y - 5}L${x + 5} ${y + 5}M${x + 5} ${y - 5}L${x - 5} ${y + 5}"/><circle class="line thin" cx="${x - 5}" cy="${y - 5}" r="2.2"/><circle class="line thin" cx="${x + 5}" cy="${y - 5}" r="2.2"/><circle class="line thin" cx="${x - 5}" cy="${y + 5}" r="2.2"/><circle class="line thin" cx="${x + 5}" cy="${y + 5}" r="2.2"/>`).join(''),
  star: () => `<path class="ink" d="M20 0L26 17L39 30H30L26 26L24 37L20 32L16 37L14 26L10 30H1L14 17z"/><path class="acc" d="M17 36V40M23 36V40"/>`,
  station: () => `<ellipse class="line" cx="20" cy="20" rx="18" ry="7" transform="rotate(-22 20 20)"/><circle class="ink" cx="20" cy="20" r="7"/><circle class="acc" cx="20" cy="20" r="3"/><path class="ink" d="M2 8h8v5H2zM30 27h8v5h-8z"/>`,
  at_tube: () => `<path class="ink" d="M3 24L30 10L34 17L7 30z"/><path class="acc" d="M30 10L38 6L36 14z"/><path class="line thin" d="M8 33H24"/>`,
  at_rail: () => `<path class="ink" d="M4 24H30V30H4z"/><path class="acc" d="M4 22H38M4 32H38"/><circle class="ink" cx="10" cy="34" r="4"/>`,
  sam: () => `<path class="ink" d="M8 36H32V30H8z"/><rect class="ink" x="15" y="9" width="7" height="22" rx="2" transform="rotate(-18 18 20)"/><path class="acc" d="M24 5L27 -1L29 6z"/>`,
  dome: () => `<path class="ink" d="M4 30Q4 6 20 6Q36 6 36 30z"/><path class="acc" d="M10 28Q10 14 20 12M30 28Q30 14 20 12" /><path class="line thin" d="M4 34H36"/>`,
  gear: () => `<circle class="ink" cx="20" cy="20" r="11"/>${[0, 45, 90, 135].map(a => `<rect class="ink" x="17" y="3" width="6" height="34" rx="1.5" transform="rotate(${a} 20 20)"/>`).join('')}<circle class="cut" cx="20" cy="20" r="4.5"/>`,
  mg: () => `<path class="line" d="M4 17H31"/><path class="ink" d="M12 13H23V22H12z"/><path class="line" d="M17 22L10 36M17 22L24 36M17 22V37"/><path class="acc" d="M24 22H31V28H24z"/>`,
  nanite: () => `${CROSS}<circle class="acc" cx="3" cy="6" r="2"/><circle class="acc" cx="37" cy="9" r="2"/><circle class="acc" cx="35" cy="34" r="2"/>`,
  compass: () => `<path class="ink" d="M20 1L25 15L39 20L25 25L20 39L15 25L1 20L15 15z"/><circle class="cut" cx="20" cy="20" r="3"/>`,
};
function unitGlyph(u) {
  const id = u.id, r = u.role;
  if (u.naval) return id === 'galley' || id === 'trireme' ? UNIT_BY_KIND.galley() : id === 'cog' || id === 'galleon' ? UNIT_BY_KIND.cog() : id === 'submarine' ? UNIT_BY_KIND.submarine() : id === 'void_dreadnought' ? UNIT_BY_KIND.void() : id === 'railgun_cruiser' || id === 'laser_frigate' ? UNIT_BY_KIND.scifi() : UNIT_BY_KIND.steel();
  if (u.air) return id === 'jet_fighter' ? UNIT_BY_KIND.jet() : id === 'strategic_bomber' ? UNIT_BY_KIND.bomber() : id === 'drone_swarm' ? UNIT_BY_KIND.drone() : id === 'starfighter_wing' ? UNIT_BY_KIND.star() : id === 'orbital_battlestation' ? UNIT_BY_KIND.station() : UNIT_BY_KIND.fighter();
  if (r === 'armor') return id === 'hover_tank' ? UNIT_GLYPH.hover_tank() : id === 'assault_walker' ? UNIT_GLYPH.assault_walker() : UNIT_GLYPH.armor();
  if (r === 'art') return id === 'sp_artillery' ? UNIT_GLYPH.sp_artillery() : id === 'plasma_artillery' ? UNIT_GLYPH.plasma_artillery() : UNIT_GLYPH.art();
  if (r === 'at') return id === 'atgm_team' ? UNIT_BY_KIND.at_tube() : id === 'railgun_at' ? UNIT_BY_KIND.at_rail() : UNIT_GLYPH.at();
  if (r === 'aa') return id === 'sam_battery' ? UNIT_BY_KIND.sam() : id === 'point_defense' ? UNIT_BY_KIND.dome() : UNIT_GLYPH.aa();
  if (r === 'support') return /engineer/.test(id) ? UNIT_BY_KIND.gear() : /machine_gun/.test(id) ? UNIT_BY_KIND.mg() : /nanite/.test(id) ? UNIT_BY_KIND.nanite() : /shield/.test(id) ? UNIT_BY_KIND.dome() : /recon/.test(id) ? UNIT_BY_KIND.compass() : UNIT_GLYPH.support();
  return (UNIT_GLYPH[r] || UNIT_GLYPH.inf)();
}

const BUILD_GLYPH = {
  granary: `<path class="ink" d="M5 36V18Q20 -2 35 18V36z"/><path class="cut" d="M16 36V26H24V36z"/><path class="acc" d="M20 7V14"/>`,
  lumber_camp: [[10, 30], [20, 30], [30, 30], [15, 21], [25, 21], [20, 12]].map(([x, y]) => `<circle class="ink" cx="${x}" cy="${y}" r="5"/><circle class="cut" cx="${x}" cy="${y}" r="2.2"/>`).join(''),
  quarry: `<path class="ink" d="M4 26h16v9H4zM22 26h14v9H22zM10 16h16v9H10z"/><path class="acc" d="M24 12Q32 4 38 10M30 6L36 14"/>`,
  palisade: [3, 10, 17, 24, 31].map(x => `<path class="ink" d="M${x} 36V14L${x + 3} 8L${x + 6} 14V36z"/>`).join('') + `<path class="cut" d="M2 24H38"/>`,
  fishing_huts: `<ellipse class="ink" cx="18" cy="20" rx="13" ry="7"/><path class="ink" d="M31 20L38 12V28z"/><circle class="cut" cx="10" cy="18" r="1.6"/><path class="line" d="M2 35Q8 31 14 35T26 35T38 35"/>`,
  barracks: `<path class="line" d="M6 6L32 34M34 6L8 34"/><path class="acc" d="M3 29L11 37M37 29L29 37"/><circle class="acc" cx="6" cy="6" r="2.4"/><circle class="acc" cx="34" cy="6" r="2.4"/>`,
  shrine: `<path class="ink" d="M10 36V24H30V36z"/><path class="acc" d="M20 3Q28 13 20 22Q12 13 20 3z"/>`,
  temple: `<path class="ink" d="M1 14L20 3L39 14z"/><path class="ink" d="M5 17h5v17H5zM13 17h5v17h-5zM22 17h5v17h-5zM30 17h5v17h-5zM2 35h36v4H2z"/>`,
  stone_walls: WALL(),
  fortress_walls: `${WALL()}<path class="ink" d="M0 6h9v30H0zM31 6h9v30h-9z"/><path class="cut" d="M3 20h3v6H3zM34 20h3v6h-3z"/>`,
  fortified_line: `${WALL()}<path class="acc" d="M0 6Q5 2 10 6T20 6T30 6T40 6"/>`,
  workshop: `${ANVIL}<path class="line" d="M10 3L22 14"/><rect class="acc" x="6" y="2" width="9" height="5" rx="1" transform="rotate(42 10 4)"/>`,
  smithy: `${ANVIL}<path class="acc" d="M30 3L32 9L38 8L33 12L36 18L30 14L26 18L27 11L22 8L28 8z"/>`,
  library: `<path class="ink" d="M3 12Q12 8 20 13Q28 8 37 12V32Q28 28 20 33Q12 28 3 32z"/><path class="cut" d="M20 13V33M7 17Q13 15 17 18M7 22Q13 20 17 23M23 18Q27 15 33 17M23 23Q27 20 33 22"/>`,
  university: `<path class="ink" d="M20 6L38 14L20 22L2 14z"/><path class="ink" d="M9 19V27Q20 33 31 27V19L20 25z"/><path class="acc" d="M36 15V27"/><circle class="acc" cx="36" cy="28" r="1.8"/>`,
  market: `<path class="ink" d="M3 14H37L34 22H6z"/><path class="acc" d="M9 14L8 22M16 14L15 22M24 14L25 22M31 14L32 22"/><path class="line" d="M6 22V36M34 22V36"/><circle class="acc" cx="20" cy="30" r="5"/>`,
  guild_hall: `<path class="ink" d="M3 18L20 5L37 18z"/><path class="ink" d="M7 18H33V36H7z"/><circle class="acc" cx="20" cy="25" r="4.2"/><path class="cut" d="M10 36V28H15V36zM25 36V28H30V36z"/>`,
  harbor: `<path class="line" d="M20 9V35M12 15H28M6 26Q8 34 20 35Q32 34 34 26"/><circle class="line" cx="20" cy="6" r="3"/>`,
  irrigation_works: `<circle class="line" cx="20" cy="17" r="11"/><path class="line thin" d="M20 6V28M9 17H31M12 9L28 25M28 9L12 25"/><circle class="ink" cx="20" cy="17" r="3"/><path class="acc" d="M2 34Q8 30 14 34T26 34T38 34"/>`,
  aqueduct: `<path class="ink" d="M2 8H38V15H2z"/><path class="ink" d="M2 15H38V37H2z"/><path class="cut" d="M6 37V28Q10 21 14 28V37zM16 37V28Q20 21 24 28V37zM26 37V28Q30 21 34 28V37z"/><path class="acc" d="M2 11.5H38"/>`,
  mill: `<path class="ink" d="M15 37L17 18H23L25 37z"/><path class="line" d="M20 14L8 2M20 14L32 2M20 14L8 26M20 14L32 26"/><circle class="acc" cx="20" cy="14" r="2.8"/>`,
  castle: `<path class="ink" d="M4 37V12h7v6h4v-6h10v6h4v-6h7v25z"/><path class="cut" d="M16 37V27Q20 20 24 27V37z"/><path class="acc" d="M20 12V3L27 6L20 8"/>`,
  star_fort: `<path class="ink" d="M20 1L26 12L39 14L30 22L33 36L20 29L7 36L10 22L1 14L14 12z"/><circle class="cut" cx="20" cy="21" r="5"/><circle class="acc" cx="20" cy="21" r="2"/>`,
  monastery: `<path class="ink" d="M3 37V23H17V37z"/><path class="ink" d="M19 37V13H29V37z"/><path class="ink" d="M17 13L24 4L31 13z"/><path class="acc" d="M24 4V-1M22 1H26"/><path class="cut" d="M7 37V30Q10 26 13 30V37z"/>`,
  cathedral: `<path class="ink" d="M3 37V21L7 9L11 21V37zM13 37V17L20 2L27 17V37zM29 37V21L33 9L37 21V37z"/><circle class="acc" cx="20" cy="21" r="4"/><path class="cut" d="M17 37V30Q20 26 23 30V37z"/>`,
  observatory: `<path class="ink" d="M5 37V25Q5 10 20 10Q35 10 35 25V37z"/><path class="cut" d="M17 10L23 10L25 25H15z"/><path class="acc" d="M22 20L38 6"/>`,
  factory: `<path class="ink" d="M3 36V20L13 26V20L23 26V20L33 26V36z"/><path class="ink" d="M7 8H13V22H7zM20 3H26V22H20z"/><circle class="acc" cx="10" cy="4" r="2.4"/><circle class="acc" cx="23" cy="0" r="2.4"/>`,
  refinery: `<path class="ink" d="M3 22h12v14H3zM17 16h10v20H17z"/><path class="line" d="M27 30H36V8"/><path class="acc" d="M34 10Q36 2 38 10Q36 12 34 10z"/>`,
  radar_station: `<path class="line" d="M20 37V22"/><path class="ink" d="M5 16Q20 34 35 16Q20 24 5 16z"/><path class="line thin" d="M20 24L28 7"/><circle class="acc" cx="28" cy="6" r="2.6"/><path class="acc" d="M31 1Q39 7 37 15"/>`,
  research_lab: `<path class="ink" d="M16 3H24V14L34 33Q35.5 38 31 38H9Q4.5 38 6 33L16 14z"/><path class="acc" d="M9 29H31L33 34Q34 37 31 37H9Q6 37 7 34z"/><circle class="cut" cx="17" cy="22" r="1.6"/><circle class="cut" cx="22" cy="18" r="1.1"/>`,
  nuclear_plant: `<path class="ink" d="M10 37Q14 22 12 6H28Q26 22 30 37z"/><path class="acc" d="M13 15H27"/><path class="line thin" d="M16 3Q18 -1 20 3T24 3"/>`,
  launch_complex: `<path class="ink" d="M20 1Q27 9 27 22V30H13V22Q13 9 20 1z"/><path class="ink" d="M13 24L6 34V36L13 32zM27 24L34 34V36L27 32z"/><circle class="cut" cx="20" cy="14" r="3"/><path class="acc" d="M16 32L20 40L24 32z"/>`,
  fusion_reactor: `<ellipse class="line" cx="20" cy="20" rx="16" ry="9"/><ellipse class="line thin" cx="20" cy="20" rx="10" ry="5"/><circle class="acc" cx="20" cy="20" r="4.4"/><path class="line thin" d="M4 20V30M36 20V30M20 29V38"/>`,
  quantum_vault: `<path class="ink" d="M6 6H34V37H6z"/><path class="cut" d="M6 15H34M6 24H34M6 33H34"/><circle class="acc" cx="11" cy="10" r="1.6"/><circle class="acc" cx="11" cy="19" r="1.6"/><circle class="acc" cx="11" cy="28" r="1.6"/><path class="acc" d="M17 10H29M17 19H25M17 28H29"/>`,
  gene_clinic: `<path class="line" d="M10 2C30 10 10 18 30 26S10 34 30 38M30 2C10 10 30 18 10 26S30 34 10 38"/><path class="acc" d="M14 6H26M13 14H27M14 22H26M13 30H27"/>`,
  arcology: `<path class="ink" d="M20 1L38 37H2z"/><path class="cut" d="M12 24H28M8 31H32"/><path class="acc" d="M17 14h2v3h-2zM21 14h2v3h-2zM13 27h2v2h-2zM19 27h2v2h-2zM25 27h2v2h-2z"/>`,
  shield_generator: `<path class="ink" d="M14 36H26L24 29H16z"/><path class="line" d="M4 30Q4 6 20 6Q36 6 36 30"/><path class="acc" d="M10 28Q10 14 20 12Q30 14 30 28"/>`,
  nanoforge: `<path class="ink" d="M20 3L34 11V29L20 37L6 29V11z"/><path class="cut" d="M20 11L27 15V25L20 29L13 25V15z"/><circle class="acc" cx="3" cy="6" r="2"/><circle class="acc" cx="38" cy="10" r="2"/><circle class="acc" cx="36" cy="35" r="2"/><circle class="acc" cx="20" cy="20" r="2.4"/>`,
  antimatter_reactor: `<ellipse class="line" cx="20" cy="20" rx="17" ry="6.5"/><ellipse class="line" cx="20" cy="20" rx="17" ry="6.5" transform="rotate(60 20 20)"/><ellipse class="line" cx="20" cy="20" rx="17" ry="6.5" transform="rotate(120 20 20)"/><circle class="acc" cx="20" cy="20" r="4"/>`,
  mine: `<path class="ink" d="M2 37L12 11H28L38 37z"/><path class="cut" d="M14 37V27Q20 18 26 27V37z"/><path class="acc" d="M12 37V27M28 37V27M12 27H28"/>`,
  stud_farm: `<path class="ink" d="M10 37L12 21Q9 11 18 7L20 2L24 7Q32 9 34 17L30 19L26 17L24 23L22 37z"/><circle class="cut" cx="24" cy="12" r="1.6"/><path class="acc" d="M14 14Q10 22 14 30"/>`,
};
Object.assign(BUILD_GLYPH, {
  monument: `<path class="ink" d="M16 37L18 8L20 3L22 8L24 37z"/><path class="ink" d="M10 34H30V38H10z"/><path class="acc" d="M19 14H21V30H19z"/>`,
  caravanserai: `<path class="ink" d="M3 37V18H37V37z"/><path class="ink" d="M8 18Q20 2 32 18z"/><path class="cut" d="M15 37V28Q20 21 25 28V37z"/><path class="acc" d="M3 22H37"/>`,
  amphitheatre: `<path class="ink" d="M2 30Q20 2 38 30z"/><path class="cut" d="M8 27Q20 9 32 27M13 28Q20 16 27 28"/><path class="ink" d="M2 31H38V36H2z"/><circle class="acc" cx="20" cy="28" r="2.4"/>`,
  printing_house: BUILD_GLYPH.library.replace('<path class="cut"', '<path class="acc" d="M28 4L36 4L36 10L28 10z"/><path class="cut"'),
  bank: `${BUILD_GLYPH.temple}<circle class="acc" cx="20" cy="10" r="3.6"/>`,
  hospital: `<path class="ink" d="M4 37V12H36V37z"/><path class="acc" d="M17 15H23V21H29V27H23V33H17V27H11V21H17z"/>`,
});
const bGlyphFor = (b) => BUILD_GLYPH[b.id] || `<path class="ink" d="M5 36V16L20 4L35 16V36z"/><path class="cut" d="M16 36V26H24V36z"/>`;

const RES_GLYPH = { // 0..20 box
  food: [`<path class="line" d="M10 19V4"/>` + [[6, 7, -35], [14, 7, 35], [6, 11, -35], [14, 11, 35], [6, 15, -35], [14, 15, 35]].map(([x, y, a]) => `<ellipse class="ink" cx="${x}" cy="${y}" rx="1.8" ry="3.2" transform="rotate(${a} ${x} ${y})"/>`).join('') + `<ellipse class="ink" cx="10" cy="3" rx="1.6" ry="3"/>`, '#f2d77a'],
  wood: [`<circle class="ink" cx="10" cy="10" r="8"/><circle class="line thin" cx="10" cy="10" r="5"/><circle class="cut" cx="10" cy="10" r="1.8"/>`, '#d9a066'],
  stone: [`<path class="ink" d="M1 16L4 6L11 2L18 8L17 17z"/><path class="cut" d="M4 6L11 9L18 8M11 9L9 17"/>`, '#c6ccd4'],
  gold: [`<circle class="ink" cx="10" cy="10" r="8"/><circle class="cut" cx="10" cy="10" r="5.2"/><path class="ink" d="M10 6.4L11.2 9L14 9.2L11.9 11L12.6 13.8L10 12.3L7.4 13.8L8.1 11L6 9.2L8.8 9z"/>`, '#f5cf5a'],
  influence: [`<path class="ink" d="M10 0.5L12.6 7.4L19.8 7.8L14.2 12.4L16 19.4L10 15.4L4 19.4L5.8 12.4L0.2 7.8L7.4 7.4z"/>`, '#cfe0ff'],
  manpower: [`<path class="ink" d="M2 12Q2 2 10 2Q18 2 18 12V15H2z"/><path class="cut" d="M2 12H18M10 12V15"/><path class="acc" d="M10 2Q14 -1 17 1"/>`, '#e8e2d2'],
  bronze: [`<path class="ink" d="M1 16L4 7H16L19 16z"/><path class="cut" d="M4 7L6 11H14L16 7"/>`, '#d38a4a'],
  iron: [`<ellipse class="line" cx="7" cy="10" rx="6" ry="3.4" transform="rotate(-35 7 10)"/><ellipse class="line" cx="13" cy="10" rx="6" ry="3.4" transform="rotate(35 13 10)"/>`, '#b7c2cf'],
  horses: [`<path class="ink" d="M4 19L5 10Q3 5 8 3L9 0L11 3Q16 4 17 8L15 9L13 8L12 11L11 19z"/><circle class="cut" cx="12" cy="6" r=".9"/>`, '#e6c9a0'],
  saltpetre: [`<path class="ink" d="M2 18L6 6L10 18zM8 18L13 3L18 18z"/><path class="cut" d="M6 6V18M13 3V18"/>`, '#dff0ff'],
  coal: [`<path class="ink" d="M2 16L4 8L9 5L12 9L11 17zM10 17L12 10L17 8L19 14L17 18z"/><path class="cut" d="M4 8L9 11M12 10L15 14"/>`, '#a3a9b4'],
  oil: [`<path class="ink" d="M10 1Q18 10 16 14Q14 19 10 19Q6 19 4 14Q2 10 10 1z"/><path class="cut" d="M7 13Q7 16 10 16"/>`, '#f0b24a'],
  uranium: [[0, 120, 240].map(a => `<path class="ink" d="M10 10L3 6A8 8 0 0 1 17 6z" transform="rotate(${a} 10 10)"/>`).join('') + `<circle class="cut" cx="10" cy="10" r="2.2"/>`, '#c9e64a'],
  helium3: [`<ellipse class="line" cx="10" cy="10" rx="9" ry="3.4"/><ellipse class="line" cx="10" cy="10" rx="9" ry="3.4" transform="rotate(60 10 10)"/><ellipse class="line" cx="10" cy="10" rx="9" ry="3.4" transform="rotate(120 10 10)"/><circle class="ink" cx="10" cy="10" r="2.4"/>`, '#9fd8ff'],
};

/* ---------- renderers ---------- */
const NS = (cls, vb, body, label) => `<svg class="gi ${cls}" viewBox="${vb}" role="img" aria-label="${label}" focusable="false">${body}</svg>`;
const SHIELD = 'M6 6H58V40C58 58 44 66 32 70C20 66 6 58 6 40z';
const SHIELD_IN = 'M10 10H54V39C54 55 42 62 32 66C22 62 10 55 10 39z';
const ARCH = 'M6 70V30C6 14 18 4 32 4C46 4 58 14 58 30V70z';
const ARCH_IN = 'M10 66V30C10 16 20 8 32 8C44 8 54 16 54 30V66z';
const pips = (n, cx, y, col) => Array.from({ length: n }, (_, i) => `<circle cx="${(cx + (i - (n - 1) / 2) * 4.2).toFixed(1)}" cy="${y}" r="1.35" fill="${col}"/>`).join('');
const glyphBox = (glyph, x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="sh" transform="translate(.7 1.2)">${glyph}</g><g class="fg">${glyph}</g></g>`;

export function unitIcon(uOrId) {
  defs();
  const u = typeof uOrId === 'string' ? UNIT_BY_ID[uOrId] : uOrId; if (!u) return '';
  const era = eraOfReq(u.requires), ei = Math.max(0, ERA_ORDER.indexOf(era)), band = ERA_COL[era][2];
  return NS('gi-unit', '0 0 64 72', `<path d="${SHIELD}" fill="url(#gi-gold)"/><path d="${SHIELD_IN}" fill="url(#gi-en-${era})"/><clipPath id="gic-${u.id}"><path d="${SHIELD_IN}"/></clipPath><g clip-path="url(#gic-${u.id})"><path d="M10 10H54V20H10z" fill="${band}" opacity=".92"/><path d="M10 20H54" stroke="url(#gi-gold)" stroke-width="1.2"/>${pips(ei + 1, 32, 15, '#1b1303')}</g><path d="${SHIELD_IN}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="1"/>${glyphBox(unitGlyph(u), 9.5, 22.5, 1.1)}`, esc(u.name));
}
export function buildingIcon(bOrId) {
  defs();
  const b = typeof bOrId === 'string' ? BUILDING_BY_ID[bOrId] : bOrId; if (!b) return '';
  const era = eraOfReq(b.requires), ei = Math.max(0, ERA_ORDER.indexOf(era)), band = ERA_COL[era][2];
  return NS('gi-bld', '0 0 64 72', `<path d="${ARCH}" fill="url(#gi-gold)"/><path d="${ARCH_IN}" fill="url(#gi-en-${era})"/><clipPath id="gib-${b.id}"><path d="${ARCH_IN}"/></clipPath><g clip-path="url(#gib-${b.id})"><path d="M10 56H54V66H10z" fill="${band}" opacity=".92"/><path d="M10 56H54" stroke="url(#gi-gold)" stroke-width="1.2"/>${pips(ei + 1, 32, 61, '#1b1303')}</g><path d="${ARCH_IN}" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="1"/>${glyphBox(bGlyphFor(b), 9, 11, 1.1)}`, esc(b.name));
}
export function resIcon(id) {
  defs();
  const r = RES_GLYPH[id]; if (!r) return '';
  return NS('gi-res', '0 0 32 32', `<circle cx="16" cy="16" r="15" fill="url(#gi-gold)"/><circle cx="16" cy="16" r="12.4" fill="url(#gi-navy)"/><circle cx="16" cy="16" r="12.4" fill="none" stroke="rgba(0,0,0,.5)"/><g style="--ink:${r[1]}">${glyphBox(r[0], 6, 6, 1)}</g>`, id);
}
export const ROLE_PROBE = { inf: 'militia', spear: 'spearmen', ranged: 'archers', cav: 'horsemen', lightcav: 'horse_archers', elephant: 'war_elephants', siege: 'catapult', art: 'artillery_corps', armor: 'armored_division', gunship: 'attack_helicopter', support: 'medical_corps', at: 'anti_tank_battalion', aa: 'aa_battery', air: 'fighter_wing', naval: 'battleship' };
export const roleIcon = (role) => { const id = ROLE_PROBE[role]; const u = UNIT_BY_ID[id] || (role === 'art' ? UNIT_BY_ID.field_artillery : null); return u ? unitIcon(u) : ''; };
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const RES_IDS = Object.keys(RES_GLYPH);


/* ---------- diplomacy action glyphs (ART-WO-011): 40px SVG paths, rendered inline at 16px ---------- */
const DIPLOMACY_GLYPH = {
  peace: `<path class="ink" d="M5 22 Q9 12 19 13 Q29 14 32 21 Q28 28 18 28 Q9 28 5 22 Z"/><circle class="ink" cx="31" cy="13" r="4.4"/><path class="acc" d="M35 11 L39.5 13.5 L35 16 Z"/><circle cx="32" cy="12" r="1" fill="#1b1303"/><path class="cut" d="M12 20 Q18 15 24 20 Q18 25 12 20 Z"/><path class="line thin" d="M4 33 Q12 30 20 33 Q28 36 36 33"/><ellipse class="acc" cx="10" cy="31" rx="2.6" ry="1.4" transform="rotate(-30 10 31)"/><ellipse class="acc" cx="16" cy="33" rx="2.6" ry="1.4" transform="rotate(-20 16 33)"/>`,
  war: `<path class="ink" d="M9 3 L13 3 L31 21 L27 25 L5 7 Z"/><path class="ink" d="M31 3 L35 7 L13 25 L9 21 L27 3 Z"/><path class="acc" d="M3 25 L9 31 L6 34 L0 28 Z"/><path class="acc" d="M37 25 L31 31 L34 34 L40 28 Z"/><path class="line" d="M4 29 L8 33 M36 29 L32 33"/>`,
  denounce: `<path class="ink" d="M20 3 L34 8 V22 Q34 32 20 37 Q6 32 6 22 V8 Z"/><path class="cut" d="M20 9 Q27 12 27 20 Q27 28 20 31 Q13 28 13 20 Q13 12 20 9 Z"/><path class="cut" d="M20 6 L16 14 L21 18 L17 25 L20 33"/><circle class="acc" cx="20" cy="20" r="2.2"/>`,
  trade: `<circle class="acc" cx="20" cy="5" r="2.6"/><path class="line" d="M20 8 V31 M7 11 H33"/><path class="line thin" d="M8 11 L4 20 M8 11 L12 20 M32 11 L28 20 M32 11 L36 20"/><path class="ink" d="M2 20 Q8 28 14 20 Z"/><path class="ink" d="M26 20 Q32 28 38 20 Z"/><path class="acc" d="M14 33 H26 L28 37 H12 Z"/>`,
  maps: `<path class="ink" d="M5 10 L15 6 L25 10 L35 6 V30 L25 34 L15 30 L5 34 Z"/><path class="cut" d="M15 6 V30 M25 10 V34"/><path class="acc" d="M20 13 L22 19 L28 21 L22 23 L20 29 L18 23 L12 21 L18 19 Z"/><path class="line thin" d="M8 27 Q14 23 18 24"/>`,
  intel: `<path class="ink" d="M3 20 Q12 8 20 8 Q28 8 37 20 Q28 32 20 32 Q12 32 3 20 Z"/><circle class="acc" cx="20" cy="20" r="7.5"/><circle cx="20" cy="20" r="3.4" fill="none" stroke="#1b1303" stroke-width="2"/><path class="line thin" d="M20 2 V6 M20 34 V38 M2 20 H6 M34 20 H38"/>`,
  alliance: `<path class="ink" d="M3 9 H17 V19 Q17 27 10 30 Q3 27 3 19 Z"/><path class="ink" d="M23 9 H37 V19 Q37 27 30 30 Q23 27 23 19 Z"/><circle class="acc" cx="20" cy="19" r="5.5"/><circle class="cut" cx="20" cy="19" r="2.4"/><path class="cut" d="M10 13 V22 M30 13 V22"/>`,
  gift: `<path class="acc" d="M20 12 Q14 3 8 7 Q11 13 20 12 Z"/><path class="acc" d="M20 12 Q26 3 32 7 Q29 13 20 12 Z"/><path class="ink" d="M5 12 H35 V18 H5 Z"/><path class="ink" d="M8 18 H32 V36 H8 Z"/><path class="cut" d="M5 18 H35"/><path class="acc" d="M18 12 H22 V36 H18 Z"/><circle class="acc" cx="20" cy="9" r="2"/>`,
  marriage: `<circle class="ink" cx="14" cy="20" r="9"/><circle class="ink" cx="26" cy="20" r="9"/><path class="acc" d="M18 16 Q20 12 22 16 Q24 20 20 24 Q16 20 18 16 Z"/>`,
};
const DIPLOMACY_LABEL = { peace: 'Peace', war: 'War', denounce: 'Denounce', trade: 'Trade', maps: 'Map exchange', intel: 'Intelligence', alliance: 'Alliance', gift: 'Gold gift', marriage: 'Royal marriage' };
export const dipIcon = (key) => {
  const glyph = DIPLOMACY_GLYPH[key];
  if (!glyph) return '';
  const label = DIPLOMACY_LABEL[key] || 'Diplomacy';
  return `<svg class="gi gi-dip" viewBox="0 0 40 40" role="img" aria-label="${label}" focusable="false" style="display:inline-block;width:16px;height:16px;vertical-align:-3px;flex:0 0 auto"><g class="sh" transform="translate(.7 1.2)">${glyph}</g><g class="fg">${glyph}</g></svg>`;
};


/* Government symbols use a compact archetype vocabulary; exact government IDs map to stable silhouettes. */
const GOV_GLYPH = {
  council: `<circle class="ink" cx="20" cy="8" r="4"/><circle class="ink" cx="9" cy="15" r="3.5"/><circle class="ink" cx="31" cy="15" r="3.5"/><path class="ink" d="M12 34 Q12 23 20 23 Q28 23 28 34 Z"/><path class="ink" d="M2 34 Q2 24 9 24 Q13 24 15 28 L15 34 Z M25 28 Q27 24 31 24 Q38 24 38 34 L25 34 Z"/><path class="acc" d="M7 37 H33 V39 H7 Z"/>`,
  crown: `<path class="ink" d="M4 12 L12 19 L20 7 L28 19 L36 12 L32 33 H8 Z"/><circle class="acc" cx="4" cy="10" r="3"/><circle class="acc" cx="20" cy="5" r="3"/><circle class="acc" cx="36" cy="10" r="3"/><path class="cut" d="M10 27 H30"/>`,
  horse: `<path class="ink" d="M8 34 L9 17 L17 9 L26 10 L34 18 L31 25 L26 24 L24 34 L20 34 L19 24 L14 25 L13 34 Z"/><path class="cut" d="M17 12 L13 4 L22 9 M27 13 L35 8"/><circle class="acc" cx="27" cy="17" r="2"/><path class="acc" d="M6 7 L11 3 L14 8 L11 13 Z"/>`,
  temple: `<path class="ink" d="M3 14 L20 4 L37 14 Z"/><path class="ink" d="M6 17 H34 V21 H6 Z M8 22 H12 V33 H8 Z M18 22 H22 V33 H18 Z M28 22 H32 V33 H28 Z M4 34 H36 V38 H4 Z"/><path class="cut" d="M20 9 V13"/>`,
  forum: `<path class="ink" d="M3 13 L20 4 L37 13 Z"/><path class="ink" d="M5 16 H35 V19 H5 Z M7 21 H11 V33 H7 Z M18 21 H22 V33 H18 Z M29 21 H33 V33 H29 Z M3 35 H37 V38 H3 Z"/><path class="acc" d="M15 8 H25 V10 H15 Z"/>`,
  gear: `<circle class="ink" cx="20" cy="20" r="11"/><circle class="cut" cx="20" cy="20" r="5"/><path class="ink" d="M17 2 H23 L24 8 L16 8 Z M17 32 H23 L24 38 L16 38 Z M2 17 H8 L8 24 L2 23 Z M32 17 H38 L38 23 L32 24 Z M7 6 L12 11 L8 15 L3 10 Z M29 25 L34 30 L30 35 L25 30 Z M30 5 L35 10 L30 15 L25 10 Z M8 25 L13 30 L8 35 L3 30 Z"/><circle class="acc" cx="20" cy="20" r="2"/>`,
  network: `<circle class="acc" cx="20" cy="8" r="4"/><circle class="ink" cx="8" cy="30" r="4"/><circle class="ink" cx="32" cy="30" r="4"/><circle class="ink" cx="20" cy="23" r="4"/><path class="line" d="M18 12 L10 26 M22 12 L30 26 M12 30 H16 M24 30 H28 M20 12 V19"/>`,
  globe: `<circle class="ink" cx="20" cy="20" r="16"/><path class="cut" d="M4 20 H36 M20 4 Q9 20 20 36 M20 4 Q31 20 20 36 M7 11 H33 M7 29 H33"/><path class="acc" d="M20 2 L22 6 L27 7 L23 10 L24 15 L20 12 L16 15 L17 10 L13 7 L18 6 Z"/>`,
};
const GOV_ARCHETYPE = {
  tribal_council: 'council', tribal_despotism: 'crown', tribal_horde: 'horse', chiefdom: 'crown',
  theocracy: 'temple', city_state: 'forum', despotic_empire: 'crown', monarchy: 'crown',
  republic: 'forum', absolute_monarchy: 'crown', constitutional_monarchy: 'crown',
  democratic_republic: 'forum', vanguard_state: 'gear', military_junta: 'gear',
  corporate_directorate: 'network', planetary_hegemony: 'globe', synth_collective: 'network',
  feudal_monarchy: 'crown',
};
export const govIcon = (governmentId) => {
  const glyph = GOV_GLYPH[GOV_ARCHETYPE[governmentId]];
  if (!glyph) return '';
  const label = String(governmentId || 'government').replaceAll('_', ' ');
  return `<svg class="gi gi-gov" viewBox="0 0 40 40" role="img" aria-label="${label}" focusable="false" style="display:inline-block;width:17px;height:17px;vertical-align:-3px;flex:0 0 auto"><g class="sh" transform="translate(.7 1.2)">${glyph}</g><g class="fg">${glyph}</g></svg>`;
};

/* ---------- navigation icons (Core Build 0.15): one drawn set for the bottom bar, replacing the emoji ---------- */
const NAV_GLYPH = {
  realm: '<path d="M4 17 L7 7 L12 13 L16 5 L20 13 L25 7 L28 17Z"/><path d="M5 20H27V24H5z"/>',
  cities: '<path d="M4 25V13L10 9V25M12 25V6L20 6V25M22 25V12L28 15V25"/><path d="M2 25H30" />',
  military: '<path d="M6 5 L22 21 M26 5 L10 21"/><path d="M4 23 L9 18 M28 23 L23 18"/><path d="M13 26 L19 26"/>',
  research: '<path d="M7 5H22V25H7z"/><path d="M11 10H18M11 14H18M11 18H16"/><path d="M22 8Q27 8 27 12V22Q27 25 24 25H7"/>',
  diplomacy: '<path d="M3 15 L10 9 L16 12 L22 9 L29 15"/><path d="M10 9 L7 21 L12 26 L16 22 L20 26 L25 21 L22 9"/>',
  news: '<path d="M5 6H25V26H8Q5 26 5 23z"/><path d="M25 11H28V23Q28 26 25 26"/><path d="M9 11H21M9 15H21M9 19H16"/>',
  menu: '<path d="M5 9H27M5 16H27M5 23H27"/>',
};
export const navIcon = (k) => `<svg class="navi" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${NAV_GLYPH[k] || ''}</svg>`;

```

---

## FILE 04/12 — `src/ui/map_info.js`

```js
/* Core Build 0.32: map pop-ups — tap a city, a work, a camp or a battle on the map to see its art and what it does.
 * Numbers come from the economy itself: a building's share is the territory's yield with it minus without it. */
import { territoryYield, cityLevelInfo } from '../sim/effects.js';
import { yearsPerTurn } from '../sim/util.js';
import { BUILDING_BY_ID, UNIT_BY_ID, RAIL, ROAD } from '../data/rules.js';
import { STRATEGIC_BY_ID, depositsOf } from '../data/resources.js';
import { MEGAPROJECT_BY_ID } from '../data/future.js';
import { MAP } from '../sim/world.js';
import { LANDMARK_TYPES } from '../data/landmarks.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RES = [['food', 'food'], ['wood', 'wood'], ['stone', 'stone'], ['gold', 'gold'], ['research', 'research'], ['influence', 'influence'], ['manpower', 'manpower']];
const fmt = (v) => { const a = Math.abs(v); return (v >= 0 ? '+' : '−') + (a >= 10 ? Math.round(a) : Math.round(a * 10) / 10); };
const turnYears = (st, civ) => yearsPerTurn(civ?.eraId ?? 'ancient');

/** Per-turn yield of a territory, with optional buildings taken away (to measure what they add). */
function yieldPerTurn(st, tid, without = []) {
  let s = st;
  if (without.length) {
    const c = st.cities[tid];
    s = { ...st, cities: { ...st.cities, [tid]: { ...c, buildings: c.buildings.filter(b => !without.includes(b)) } } };
  }
  const y = territoryYield(s, tid), k = turnYears(st, st.civilizations[st.territories[tid].owner]);
  const o = {}; for (const [key] of RES) o[key] = (y[key] || 0) * k;
  o.foodNet = ((y.food || 0) - (y.foodUse || 0)) * k;
  return o;
}
/** What some buildings add to a territory each turn, as "+12 food · +3 gold". */
function shareOf(st, tid, ids) {
  try {
    const full = yieldPerTurn(st, tid), less = yieldPerTurn(st, tid, ids);
    const parts = RES.map(([k, n]) => [n, full[k] - less[k]]).filter(([, d]) => Math.abs(d) >= 0.05).map(([n, d]) => `${fmt(d)} ${n}`);
    return parts.join(' · ');
  } catch { return ''; }
}
const effectLine = (b) => {
  const e = b.effects || {}, out = [];
  if (e.walls) out.push(`walls level ${e.walls}`);
  if (e.stability) out.push(`${fmt(e.stability)} stability`);
  if (e.airDefence) out.push(`${fmt(e.airDefence)}% air defence`);
  if (e.harbor) out.push('builds and shelters ships');
  return out.join(' · ');
};
const ownerOf = (st, tid) => { const o = st.territories[tid]?.owner; return o ? st.civilizations[o] : null; };
const nameOf = (st, tid) => st.cities[tid]?.name ?? MAP.byId.get(tid)?.name ?? tid;
const units = (u) => Object.entries(u || {}).filter(([, n]) => n > 0).map(([id, n]) => `${n}× ${UNIT_BY_ID[id]?.name ?? id}`).join(', ');

const TITLES = {
  watchtower: 'Watchtower', border_fort: 'Fortress', heavy_defense: 'Heavy Defences', great_wonder: 'Great Wonder',
  airfield_starport: 'Airfield', transport_hub: 'Transport Hub', rail_logistics: 'Rail Depot', port_early: 'Harbour', port_late: 'Port',
  factory_industrial: 'Factory', power_refinery: 'Power & Refinery', research_future: 'Research Lab', trade_post: 'Trade Post',
  mine: 'Mine', farm_early: 'Farms', farm_late: 'Farms', lumber_early: 'Lumber Camp', lumber_late: 'Lumber Mill', quarry_early: 'Quarry',
  civic_ancient: 'Temple Quarter', civic_medieval: 'Cathedral Quarter',
};

/** Build the pop-up for a tapped map object. Returns { title, sub, rows: [[label, value]], note, tid }. */
export function mapInfo(st, hit) {
  const tid = hit.tid, civ = ownerOf(st, tid), city = st.cities[tid];
  const where = `${esc(nameOf(st, tid))}${civ ? ' · ' + esc(civ.displayName) : ''}`;
  const rows = [];
  switch (hit.kind) {
    case 'city': {
      if (city.ruins) return { title: `Ruins of ${esc(city.name)}`, sub: where, rows: [['State', 'Burned to the ground']], note: 'Nothing is produced here until the city is rebuilt.', tid };
      const lv = cityLevelInfo(city.level);
      const t = st.territories[tid];
      rows.push(['Population', `${Math.round(t.pop * 10) / 10}k`]);
      try {
        const y = yieldPerTurn(st, tid);
        rows.push(['Food / turn', `${fmt(y.food)} grown, ${fmt(y.foodNet)} spare`]);
        for (const [k, n] of RES.slice(1)) if (Math.abs(y[k]) >= 0.05) rows.push([`${n[0].toUpperCase() + n.slice(1)} / turn`, fmt(y[k])]);
      } catch { /* a foreign city we cannot compute */ }
      if (city.walls) rows.push(['Walls', `level ${city.walls}`]);
      if (city.siege) rows.push(['Siege', `under siege by ${esc(st.civilizations[city.siege.by]?.displayName ?? 'an enemy')}`]);
      if (city.buildings?.length) rows.push(['Buildings', city.buildings.map(b => esc(BUILDING_BY_ID[b]?.name ?? b)).join(', ')]);
      const g = units(city.garrison); if (g) rows.push(['Garrison', esc(g)]);
      return { title: esc(city.name), sub: `${esc(lv.name)} · ${civ ? esc(civ.displayName) : ''}${civ?.capitalId === tid ? ' · Capital' : ''}`, rows, tid };
    }
    case 'works': {
      const ids = hit.ids || [];
      for (const id of ids) {
        const b = BUILDING_BY_ID[id]; if (!b) continue;
        const share = shareOf(st, tid, [id]);
        rows.push([esc(b.name), esc([share && `${share} per turn`, effectLine(b), b.text].filter(Boolean).join(' — '))]);
      }
      if (['watchtower', 'border_fort', 'heavy_defense'].includes(hit.type) && city?.walls) rows.unshift(['Walls', `level ${city.walls} — a walled city cannot be taken in one assault; besiegers must starve it or breach the walls`]);
      if (hit.type === 'mine') for (const r of depositsOf(MAP.byId.get(tid))) { const d = STRATEGIC_BY_ID[r.id ?? r]; if (d) rows.push([`${d.icon} ${esc(d.name)}`, esc(d.text)]); }
      if (hit.type === 'rail_logistics' || hit.type === 'transport_hub') rows.push(['Railway', `${fmt(RAIL.gold * turnYears(st, civ))} gold per turn; armies ride five territories a turn through friendly land`]);
      if (hit.type === 'airfield_starport') { const g = units(Object.fromEntries(Object.entries(city?.garrison || {}).filter(([u]) => UNIT_BY_ID[u]?.air))); if (g) rows.push(['Air wings based here', esc(g)]); }
      if (hit.type === 'great_wonder') for (const p of st.space?.[civ?.id]?.done || []) { const m = MEGAPROJECT_BY_ID[p]; if (m) rows.push([esc(m.name), esc(m.text)]); }
      if (!rows.length) rows.push(['', 'Part of the city\'s works.']);
      return { title: TITLES[hit.type] ?? 'Works', sub: where, rows, tid };
    }
    case 'siege': {
      const by = st.civilizations[city?.siege?.by];
      rows.push(['Besiegers', esc(by?.displayName ?? 'Enemy army')]);
      if (city?.walls) rows.push(['Walls holding', `level ${city.walls}`]);
      if (city?.foodStore != null) rows.push(['Food store', `${Math.round(city.foodStore)} — the city starves when it runs out`]);
      return { title: 'Siege Camp', sub: where, rows, tid };
    }
    case 'battle': {
      const news = (st.newsLog || []).filter(n => n.kind === 'battle' && n.turn === st.turn && n.territoryId === tid);
      for (const n of news) rows.push(['', esc(n.text)]);
      return { title: 'Battle', sub: where, rows, tid };
    }
    case 'air': rows.push(['Wings', esc(units(Object.fromEntries(Object.entries(city?.garrison || {}).filter(([u]) => UNIT_BY_ID[u]?.air))))]);
      rows.push(['', 'Fighters win the skies within their range; bombers strike cities and armies.']);
      return { title: 'Air Wing', sub: where, rows, tid };
    case 'bridge': {
      const paved = (st.territories[tid]?.roads || 0) >= 2 ? 'Railway bridge' : 'Road bridge';
      rows.push(['', `Carries the road over the river. Armies march on without stopping to ford; roads earn ${fmt(ROAD.gold * turnYears(st, civ))} gold per turn.`]);
      return { title: paved, sub: where, rows, tid };
    }
    case 'landmark': {   // 0.35: a natural landmark and what it gives its owner
      const L = hit.landmark, T = LANDMARK_TYPES[L.type];
      rows.push(['Gives', esc(T.text)]);
      rows.push(['Held by', civ ? esc(civ.displayName) : 'No one yet — settle this land to claim it']);
      return { title: esc(L.name), sub: `${esc(T.name)} · ${esc(MAP.byId.get(tid)?.name ?? '')}`, rows, note: esc(L.text), tid };
    }
    case 'status': {     // 0.35: a status badge on a city or an army
      rows.push(['', esc(hit.status.text)]);
      return { title: esc(hit.status.title), sub: where, rows, tid };
    }
    case 'megaproject': {
      for (const p of hit.ids || []) { const m = MEGAPROJECT_BY_ID[p]; if (m) rows.push([esc(m.name), esc(m.text)]); }
      return { title: hit.title, sub: where, rows, tid };
    }
    case 'node': {
      for (const r of depositsOf(MAP.byId.get(tid))) { const d = STRATEGIC_BY_ID[r.id ?? r]; if (d) rows.push([`${d.icon} ${esc(d.name)}`, esc(d.text)]); }
      return { title: 'Untapped Deposit', sub: where, rows, note: 'Hold this land with a city to work it.', tid };
    }
  }
  return { title: '', sub: where, rows, tid };
}

```

---

## FILE 05/12 — `src/ui/map_polish.js`

```js
/**
 * map_polish.js — Honor of Empires (Core Build 0.35, from the VFX & Polish package's mapStaticPolish.js)
 * Zero-cost cached static map polish:
 * 1. Era-evolving Fog of War (cached 128x128 CanvasPatterns)
 * 2. HOI4-style diagonal occupation hatching (cached 16x16 CanvasPatterns)
 * 3. Era-evolving unit/city selection rings (respects Full / Minimal perfMode)
 * 4. Subtle era edge vignette (cached per viewport resize + era)
 */

export const ERA_ORDER = [
  'ancient', 'bronze', 'iron', 'medieval',
  'renaissance', 'industrial', 'modern', 'future',
];

const ERA_THEMES = {
  ancient:     { fogBg: 'rgba(206, 186, 148, 0.88)', fogInk: 'rgba(92, 68, 40, 0.16)',  ring: '#d4a24c', enemy: '#c83e32', style: 'classical',  vignette: 'rgba(66, 44, 18, 0.22)' },
  bronze:      { fogBg: 'rgba(194, 168, 128, 0.88)', fogInk: 'rgba(84, 56, 28, 0.18)',  ring: '#cd8c3c', enemy: '#c83e32', style: 'classical',  vignette: 'rgba(64, 38, 16, 0.24)' },
  iron:        { fogBg: 'rgba(176, 158, 130, 0.88)', fogInk: 'rgba(64, 48, 36, 0.18)',  ring: '#d8b464', enemy: '#d1342f', style: 'classical',  vignette: 'rgba(46, 30, 22, 0.26)' },
  medieval:    { fogBg: 'rgba(164, 146, 118, 0.90)', fogInk: 'rgba(54, 40, 26, 0.20)',  ring: '#e2bd5a', enemy: '#cc2b2b', style: 'heraldic',   vignette: 'rgba(34, 24, 16, 0.28)' },
  renaissance: { fogBg: 'rgba(182, 166, 138, 0.88)', fogInk: 'rgba(58, 48, 34, 0.22)',  ring: '#e5c165', enemy: '#cc2b2b', style: 'compass',    vignette: 'rgba(38, 30, 20, 0.24)' },
  industrial:  { fogBg: 'rgba(116, 120, 108, 0.88)', fogInk: 'rgba(30, 36, 28, 0.24)',  ring: '#c8b26a', enemy: '#d93829', style: 'tactical',   vignette: 'rgba(18, 22, 18, 0.30)' },
  modern:      { fogBg: 'rgba(26, 34, 42, 0.86)',    fogInk: 'rgba(110, 175, 210, 0.14)', ring: '#4ee0a0', enemy: '#ff4b4b', style: 'nato',     vignette: 'rgba(8, 14, 22, 0.32)' },
  future:      { fogBg: 'rgba(10, 18, 32, 0.88)',    fogInk: 'rgba(64, 212, 255, 0.16)',  ring: '#3ce6ff', enemy: '#ff385c', style: 'holotable', vignette: 'rgba(4, 10, 24, 0.38)' },
};

const fogPatternCache = new Map();
const hatchPatternCache = new Map();
let cachedVignette = { key: '', canvas: null };

export function normalizeEra(era) {
  const key = String(era || 'ancient').toLowerCase().replace(/[^a-z]/g, '');
  if (key.includes('ww2') || key.includes('indust') || key.includes('worldwar')) return 'industrial';
  return ERA_THEMES[key] ? key : 'ancient';
}

export function getFogPattern(ctx, era) {
  const key = normalizeEra(era);
  if (fogPatternCache.has(key)) return fogPatternCache.get(key);
  const theme = ERA_THEMES[key];
  const tile = document.createElement('canvas');
  tile.width = 128; tile.height = 128;
  const g = tile.getContext('2d');
  g.fillStyle = theme.fogBg;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = theme.fogInk;
  for (let i = 0; i < 90; i++) g.fillRect((i * 37) % 128, (i * 73) % 128, 2, 2);
  g.strokeStyle = theme.fogInk;
  g.lineWidth = 1;
  if (theme.style === 'classical' || theme.style === 'heraldic') {
    g.beginPath(); g.moveTo(0, 64); g.lineTo(128, 64); g.moveTo(64, 0); g.lineTo(64, 128); g.stroke();
  } else if (theme.style === 'compass') {
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(128, 128); g.moveTo(128, 0); g.lineTo(0, 128);
    g.moveTo(0, 64); g.lineTo(128, 64); g.moveTo(64, 0); g.lineTo(64, 128);
    g.stroke();
  } else if (theme.style === 'tactical') {
    g.beginPath();
    for (let p = 0; p < 128; p += 32) { g.moveTo(p, 0); g.lineTo(p, 128); g.moveTo(0, p); g.lineTo(128, p); }
    g.stroke();
  } else if (theme.style === 'nato') {
    g.beginPath();
    for (const cx of [32, 96]) for (const cy of [32, 96]) {
      g.moveTo(cx - 5, cy); g.lineTo(cx + 5, cy); g.moveTo(cx, cy - 5); g.lineTo(cx, cy + 5);
    }
    g.stroke();
  } else {
    g.beginPath();
    for (let y = 0; y < 128; y += 8) { g.moveTo(0, y); g.lineTo(128, y); }
    g.stroke();
    g.strokeStyle = 'rgba(64, 212, 255, 0.24)';
    g.strokeRect(0.5, 0.5, 127, 127);
  }
  const pattern = ctx.createPattern(tile, 'repeat');
  fogPatternCache.set(key, pattern);
  return pattern;
}

export function getOccupationPattern(ctx, occupierColor, alpha = 0.58) {
  const key = `${occupierColor}_${alpha}`;
  if (hatchPatternCache.has(key)) return hatchPatternCache.get(key);
  const tile = document.createElement('canvas');
  tile.width = 16; tile.height = 16;
  const g = tile.getContext('2d');
  g.globalAlpha = alpha;
  g.strokeStyle = occupierColor;
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-4, 16); g.lineTo(16, -4);
  g.moveTo(4, 20);  g.lineTo(20, 4);
  g.stroke();
  const pattern = ctx.createPattern(tile, 'repeat');
  hatchPatternCache.set(key, pattern);
  return pattern;
}
export function drawSelectionRing(ctx, x, y, radius, era, { isEnemy = false, timeSec = 0, perfMode = 'full' } = {}) {
  const theme = ERA_THEMES[normalizeEra(era)];
  const color = isEnemy ? theme.enemy : theme.ring;
  const angle = perfMode === 'full' ? timeSec * 0.45 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  if (theme.style === 'classical' || theme.style === 'heraldic') {
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.arc(0, 0, radius - 4, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (theme.style === 'compass') {
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const len = i % 2 === 0 ? 6 : 3.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (radius - len), Math.sin(a) * (radius - len));
      ctx.lineTo(Math.cos(a) * (radius + 2), Math.sin(a) * (radius + 2));
      ctx.stroke();
    }
  } else if (theme.style === 'tactical' || theme.style === 'nato') {
    ctx.lineWidth = 2.4;
    const span = Math.PI / 5;
    for (let i = 0; i < 4; i++) {
      const start = i * (Math.PI / 2) - span / 2;
      ctx.beginPath(); ctx.arc(0, 0, radius, start, start + span); ctx.stroke();
    }
  } else {
    ctx.lineWidth = 2.2;
    ctx.shadowColor = color;
    ctx.shadowBlur = perfMode === 'full' ? 8 : 0;
    for (let i = 0; i < 6; i++) {
      const start = i * (Math.PI / 3) + 0.12;
      const end = (i + 1) * (Math.PI / 3) - 0.12;
      ctx.beginPath(); ctx.arc(0, 0, radius, start, end); ctx.stroke();
    }
    ctx.lineWidth = 1; ctx.globalAlpha = 0.65;
    ctx.beginPath(); ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

export function drawEraVignette(ctx, width, height, era) {
  const eraKey = normalizeEra(era);
  const cacheKey = `${eraKey}_${width}x${height}`;
  if (cachedVignette.key !== cacheKey) {
    const off = document.createElement('canvas');
    off.width = width; off.height = height;
    const g = off.getContext('2d');
    const r = Math.max(width, height) * 0.72;
    const grad = g.createRadialGradient(width / 2, height / 2, r * 0.55, width / 2, height / 2, r);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, ERA_THEMES[eraKey].vignette);
    g.fillStyle = grad;
    g.fillRect(0, 0, width, height);
    cachedVignette = { key: cacheKey, canvas: off };
  }
  ctx.drawImage(cachedVignette.canvas, 0, 0);
}

```

---

## FILE 06/12 — `src/ui/map_status.js`

```js
/* Core Build 0.35: map status badges (VFX & Polish package). Each badge marks something the simulation is really
 * doing to a city or an army, and its pop-up says what. Most telling first; `major` ones also show zoomed out. */
import { UNIT_BY_ID, BUILDING_BY_ID } from '../data/rules.js';
import { RES } from '../data/resources.js';
import { doomOf } from '../sim/future.js';

export const STATUS = {
  under_siege:           { title: 'Under Siege', major: true },
  plague_attrition:      { title: 'Plague', major: true },
  rebellion_unrest:      { title: 'Unrest', major: true },
  resource_shortage:     { title: 'Shortage', major: true },
  diplomatic_crisis:     { title: 'War Declared', major: true },
  golden_age:            { title: 'Golden Age', major: true },
  future_orbital_shield: { title: 'Orbital Shield' },
  trade_hub:             { title: 'Trade Hub' },
  reinforcing:           { title: 'Training Troops' },
  under_construction:    { title: 'Under Construction' },
  fortified:             { title: 'Dug In', major: true },
  low_supply:            { title: 'Low Supply', major: true },
};

const name = (st, civId) => st.civilizations[civId]?.displayName ?? 'an enemy';
const yrs = (n) => `${Math.max(1, Math.round(n))} year${Math.round(n) === 1 ? '' : 's'}`;

/** Statuses of the city in a territory. `mine`: the player's own city (its works in progress are known). */
export function cityStatuses(st, tid, { mine = false } = {}) {
  const t = st.territories[tid], city = st.cities[tid]; if (!t?.owner || !city || city.ruins) return [];
  const civ = st.civilizations[t.owner]; if (!civ) return [];
  const out = [], put = (id, text) => out.push({ id, title: STATUS[id].title, text });
  const turnNews = (st.newsLog || []).filter(n => n.turn === st.turn);
  if (city.siege) put('under_siege', `Besieged by ${name(st, city.siege.by)}. Food store ${Math.round(city.foodStore ?? 0)}: the city starves when it runs out, and the population grows at half speed.`);
  const plague = turnNews.some(n => n.kind === 'disaster' && n.territoryId === tid && /^Plague/.test(n.text)) || doomOf(st).plague?.tids?.includes(tid);
  if (plague) put('plague_attrition', 'Plague strikes: the population falls this turn and the sickness can spread to neighbouring lands.');
  if ((t.integration ?? 100) < 60) put('rebellion_unrest', `Only ${Math.round(t.integration ?? 0)}% integrated. Newly won land yields less and lowers the nation's stability until it settles; garrisons and roads speed it up.`);
  const short = civ.shortages ? Object.keys(civ.shortages) : [];
  const idle = short.length ? (city.buildings || []).filter(b => BUILDING_BY_ID[b]?.fuel && Object.keys(BUILDING_BY_ID[b].fuel).some(k => civ.shortages[k])) : [];
  if (idle.length) put('resource_shortage', `Out of ${short.join(' and ')}: ${idle.map(b => BUILDING_BY_ID[b].name).join(', ')} stand${idle.length === 1 ? 's' : ''} idle until supply returns.`);
  else if (civ.capitalId === tid && (st.resources?.[civ.id]?.food ?? 1) <= 0) put('resource_shortage', 'The granaries are empty: every territory of the nation is starving and shrinking.');
  if (civ.capitalId === tid) {
    const war = turnNews.find(n => n.kind === 'war' && (n.civIds || []).includes(civ.id));
    if (war) put('diplomatic_crisis', war.text);
    if ((civ.stability ?? 0) >= 80) put('golden_age', `Stability ${civ.stability}: a realm at peace with itself. Keep it above 80 with temples, landmarks and peace.`);
  }
  if ((city.buildings || []).includes('shield_generator')) put('future_orbital_shield', 'A shield generator guards the city: double air defence and the strongest walls there are.');
  const routes = Object.values(st.trade?.routes || {}).filter(r => !r.cut && r.path?.length && (r.path[0] === tid || r.path[r.path.length - 1] === tid));
  const market = (city.buildings || []).some(b => b === 'market' || b === 'guild_hall');
  if (routes.length >= 2 || (routes.length && market)) put('trade_hub', `${routes.length} trade route${routes.length === 1 ? '' : 's'} begin or end here (worth ${Math.round(routes.reduce((a, r) => a + (r.value || 0), 0) * 10) / 10} gold a year).`);
  if (mine) {
    const q = st.production?.[tid]?.queue || [];
    const u = q.find(i => i.kind === 'unit'), b = q.find(i => i.kind !== 'unit');
    if (u) put('reinforcing', `Training ${u.count ?? 1}× ${UNIT_BY_ID[u.id]?.name ?? 'troops'}, ready in ${yrs(u.yearsLeft)}.`);
    if (b) put('under_construction', `Building ${b.kind === 'building' ? BUILDING_BY_ID[b.id]?.name ?? b.id : b.kind === 'upgrade' ? 'a larger city' : b.kind === 'rail' ? 'a railway' : 'a road'}, done in ${yrs(b.yearsLeft)}.`);
  }
  return out;
}

/** Statuses of an army (its own, or an army in sight). */
export function armyStatuses(st, a) {
  const out = [], civ = st.civilizations[a.owner]; if (!civ) return out;
  if (a.order?.stance === 'defend') out.push({ id: 'fortified', title: STATUS.fortified.title, text: 'Holding its ground: +15% strength when attacked here.' });
  const short = civ.shortages || {};
  const needy = Object.entries(a.units || {}).filter(([u, n]) => n > 0 && UNIT_BY_ID[u]?.fuel && Object.keys(UNIT_BY_ID[u].fuel).some(k => short[k]));
  if (needy.length) out.push({ id: 'low_supply', title: STATUS.low_supply.title, text: `Out of ${Object.keys(short).join(' and ')}: ${needy.map(([u]) => UNIT_BY_ID[u].name).join(', ')} fight at ${Math.round(RES.shortageMult * 100)}% strength.` });
  return out;
}

```

---

## FILE 07/12 — `src/ui/music.js`

```js
/** Music (Build 4.1): the title theme on the menu, and peace/war playlists for each era in the campaign.
 *  Two players crossfade through one WebAudio gain each, so volume also holds on iOS/Android WebView.
 *  Build 4.1 fixes:
 *   - Reliable mobile/Android WebView unlock (pointerdown/touchend/click/keydown) with retry if blocked
 *   - Explicit AudioContext.resume() before playback on background resume (visibilitychange / Capacitor appStateChange)
 *   - Monotonic playToken to prevent crossfade collisions on rapid mood/era changes
 *   - Automatic error recovery so a failed decode never leaves the game silent
 *   - Extended era-compatible pools + 3-track history memory + gentle quiet breath so long eras stay rich and varied */
const DIR = 'src/audio/';
export const MENU_TRACK = { file: 'menu_valkyries.webm', title: 'Ride of the Valkyries', by: 'Wagner · Ulm Philharmonic', level: 0.7 };

const T = (file, title, by = 'Kevin MacLeod') => ({ file: 'music/' + file + '.webm', title, by }) // Opus 40 kbps in WebM (Android WebView, Chrome, Firefox, Edge, Safari 15+);

/** Signature peace and war playlists by era. */
export const PLAYLISTS = {
  ancient: {
    peace: [T('ancient_peace_that_zen_moment', 'That Zen Moment'), T('ancient_peace_gymnopedie_no_1', 'Gymnopédie No. 1', 'Kevin MacLeod (Satie)'), T('ancient_peace_morning', 'Morning'), T('ancient_peace_ancient_rite', 'Ancient Rite'), T('ancient_peace_temple_of_the_manes', 'Temple of the Manes')],
    war: [T('ancient_war_rites', 'Rites'), T('ancient_war_stormfront', 'Stormfront'), T('ancient_war_drums_of_the_deep', 'Drums of the Deep'), T('ancient_war_firesong', 'Firesong')],
  },
  bronze: {
    peace: [T('bronze_peace_meditation_impromptu_01', 'Meditation Impromptu 01'), T('bronze_peace_sovereign', 'Sovereign'), T('bronze_peace_evening', 'Evening'), T('bronze_peace_desert_city', 'Desert City'), T('bronze_peace_ishikari_lore', 'Ishikari Lore')],
    war: [T('bronze_war_celtic_impulse', 'Celtic Impulse'), T('bronze_war_interloper', 'Interloper'), T('bronze_war_curse_of_the_scarab', 'Curse of the Scarab'), T('bronze_war_achaidh_cheide', 'Achaidh Cheide')],
  },
  iron: {
    peace: [T('iron_peace_moorland', 'Moorland'), T('iron_peace_meditation_impromptu_02', 'Meditation Impromptu 02'), T('iron_peace_sovereign_quarter', 'Sovereign Quarter'), T('iron_peace_eastern_thought', 'Eastern Thought'), T('iron_peace_arcadia', 'Arcadia')],
    war: [T('iron_war_five_armies', 'Five Armies'), T('iron_war_grave_blow', 'Grave Blow'), T('iron_war_clash_defiant', 'Clash Defiant'), T('iron_war_movement_proposition', 'Movement Proposition')],
  },
  medieval: {
    peace: [T('medieval_peace_the_britons', 'The Britons'), T('medieval_peace_dreamy_flashback', 'Dreamy Flashback'), T('medieval_peace_pippin_the_hunchback', 'Pippin the Hunchback'), T('medieval_peace_folk_round', 'Folk Round')],
    war: [T('medieval_war_the_pyre', 'The Pyre'), T('alternate_alt_the_descent', 'The Descent'), T('medieval_war_crusade', 'Crusade'), T('medieval_war_darkest_child', 'Darkest Child')],
  },
  renaissance: {
    peace: [T('renaissance_peace_angevin', 'Angevin'), T('renaissance_peace_the_forest_and_the_trees', 'The Forest and the Trees'), T('renaissance_peace_suonatore_di_liuto', 'Suonatore di Liuto'), T('renaissance_peace_master_of_the_feast', 'Master of the Feast')],
    war: [T('renaissance_war_angevin_b', 'Angevin B'), T('renaissance_war_volatile_reaction', 'Volatile Reaction'), T('renaissance_war_prelude_and_action', 'Prelude and Action'), T('renaissance_war_machinations', 'Machinations')],
  },
  industrial: {
    peace: [T('industrial_peace_meditation_impromptu_03', 'Meditation Impromptu 03'), T('alternate_alt_at_rest', 'At Rest'), T('industrial_peace_frost_waltz', 'Frost Waltz'), T('industrial_peace_danse_morialta', 'Danse Morialta')],
    war: [T('industrial_war_1812_overture', '1812 Overture', 'Tchaikovsky · Skidmore College Orchestra'), T('alternate_alt_black_vortex', 'Black Vortex'), T('industrial_war_the_escalation', 'The Escalation'), T('industrial_war_industrial_revolution', 'Industrial Revolution')],
  },
  modern: {
    peace: [T('modern_peace_vibing_over_venus', 'Vibing Over Venus'), T('modern_peace_dreams_become_real', 'Dreams Become Real'), T('modern_peace_space_1990', 'Space 1990'), T('modern_peace_comfortable_mystery', 'Comfortable Mystery'), T('modern_peace_impact_prelude', 'Impact Prelude')],
    war: [T('modern_war_controlled_chaos', 'Controlled Chaos'), T('modern_war_night_of_chaos', 'Night of Chaos'), T('modern_war_constance', 'Constance'), T('modern_war_nerves', 'Nerves')],
  },
  future: {
    peace: [T('futuristic_peace_mesmerizing_galaxy_loop', 'Mesmerizing Galaxy Loop'), T('futuristic_peace_equatorial_complex', 'Equatorial Complex'), T('futuristic_peace_space_1990_b', 'Space 1990-B'), T('futuristic_peace_lightless_dawn', 'Lightless Dawn'), T('futuristic_peace_floating_cities', 'Floating Cities')],
    war: [T('futuristic_war_brain_dance', 'Brain Dance'), T('futuristic_war_oppressive_gloom', 'Oppressive Gloom'), T('futuristic_war_the_complex', 'The Complex'), T('futuristic_war_future_gladiator', 'Future Gladiator')],
  },
};

/** Historically compatible neighboring-era secondary tracks woven into long eras (~35% weight after signature tracks)
 *  so 2-track eras never rigidly ping-pong A -> B -> A -> B during 120-250 turn campaigns. */
const ERA_NEIGHBORS = {
  ancient:     { peace: ['bronze'], war: ['bronze'] },
  bronze:      { peace: ['ancient', 'iron'], war: ['ancient', 'iron'] },
  iron:        { peace: ['bronze', 'medieval'], war: ['bronze', 'medieval'] },
  medieval:    { peace: ['iron', 'renaissance'], war: ['iron', 'renaissance'] },
  renaissance: { peace: ['medieval', 'industrial'], war: ['medieval', 'industrial'] },
  industrial:  { peace: ['renaissance', 'iron'], war: ['renaissance', 'modern'] },
  modern:      { peace: ['industrial', 'future'], war: ['industrial', 'future'] },
  future:      { peace: ['modern'], war: ['modern'] },
};

function extendedPoolFor(eraId, mood) {
  const seen = new Set((PLAYLISTS[eraId]?.[mood] || []).map(t => t.file));
  const out = [];
  for (const nb of (ERA_NEIGHBORS[eraId]?.[mood] || [])) {
    for (const t of (PLAYLISTS[nb]?.[mood] || [])) {
      if (!seen.has(t.file)) { seen.add(t.file); out.push(t); }
    }
  }
  return out;
}

/** The slider's top stays well under full level: music sits beneath the game, it does not lead it. */
const CEIL = 0.55, FADE = 2.2, QUIET_BREATH_MS = 3200;
let ctx = null, prefs = { music: true, musicVol: 25 };
const decks = [];         // two { el, gain } players for crossfades
let live = -1;            // index of the deck now sounding
let want = null;          // { key, list, extra?, loop? } the scene we should be playing
let current = null;       // track now playing
const recent = new Map(); // key -> array of last 3 played track files
let unlocked = false;
let playToken = 0;        // monotonic counter guarding async play() & fade timers
let breathTimer = null;
let bgPaused = false;

const level = () => !prefs.music ? 0 : Math.max(0, Math.min(100, prefs.musicVol ?? 25)) / 100 * CEIL;

function ensureCtx() {
  if (!ctx && typeof window !== 'undefined') {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function deck(i) {
  if (decks[i]) return decks[i];
  const el = new Audio();
  el.preload = 'auto';
  el.playsInline = true;
  let gain = null;
  try {
    const ac = ensureCtx();
    if (ac) {
      gain = ac.createGain();
      gain.gain.value = 0;
      ac.createMediaElementSource(el).connect(gain);
      gain.connect(ac.destination);
    } else {
      el.volume = 0;
    }
  } catch { el.volume = 0; }
  el.addEventListener('ended', () => {
    if (live !== i || !want || want.loop) return;
    clearTimeout(breathTimer);
    const tok = playToken;
    breathTimer = setTimeout(() => { if (tok === playToken && want && !bgPaused) next(); }, QUIET_BREATH_MS);
  });
  el.addEventListener('error', () => {
    if (live !== i || !want) return;
    clearTimeout(breathTimer);
    const tok = playToken;
    breathTimer = setTimeout(() => { if (tok === playToken && want && !bgPaused) next(); }, 1500);
  });
  return decks[i] = { el, gain };
}

function ramp(d, to, secs) {
  if (!d) return;
  if (d.gain && ctx) {
    const g = d.gain.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(to, t + Math.max(0.05, secs));
    return;
  }
  const from = d.el.volume, t0 = performance.now(), dur = Math.max(50, secs * 1000);
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / dur);
    d.el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) requestAnimationFrame(step);
  };
  step();
}

function pick(scene) {
  const primary = scene.list || [];
  if (primary.length === 1 && !(scene.extra?.length)) return primary[0];
  const hist = recent.get(scene.key) || [];
  const lastFile = hist[hist.length - 1];
  // First track in a new era/mood always comes from that era's signature playlist
  const useExtra = hist.length >= 2 && scene.extra?.length && Math.random() < 0.35;
  const source = useExtra ? scene.extra : primary;
  let pool = source.filter(t => !hist.includes(t.file));
  if (!pool.length) pool = source.filter(t => t.file !== lastFile);
  if (!pool.length) pool = [...primary, ...(scene.extra || [])].filter(t => t.file !== lastFile);
  if (!pool.length) pool = primary;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Start a track on the idle deck and crossfade to it. */
function play(track) {
  if (!track || !level() || document.hidden || bgPaused || !unlocked) return;
  clearTimeout(breathTimer);
  ensureCtx();
  const tok = ++playToken;
  const fromIdx = live;
  const from = fromIdx >= 0 ? decks[fromIdx] : null;
  const toIdx = fromIdx === 0 ? 1 : 0;
  const to = deck(toIdx);

  current = track;
  if (want) {
    const hist = recent.get(want.key) || [];
    hist.push(track.file);
    while (hist.length > 3) hist.shift();
    recent.set(want.key, hist);
  }

  to.el.loop = !!want?.loop;
  to.el.src = DIR + track.file;
  try { to.el.currentTime = 0; } catch {}
  const target = level() * (track.level ?? 1);
  if (to.gain && ctx) { to.gain.gain.cancelScheduledValues(ctx.currentTime); to.gain.gain.setValueAtTime(0, ctx.currentTime); }
  else to.el.volume = 0;

  to.el.play().then(() => {
    if (tok !== playToken) { to.el.pause(); return; }
    live = toIdx;
    ramp(to, target, from ? FADE : 2.2);
    if (from && from !== to) {
      ramp(from, 0, FADE);
      const oldEl = from.el;
      setTimeout(() => { if (live !== fromIdx) oldEl.pause(); }, FADE * 1000 + 120);
    }
  }).catch(() => {
    // Still blocked by browser autoplay policy: keep unlock listeners armed for next tap
    if (tok === playToken) { unlocked = false; armUnlock(); }
  });
}

function next() { if (want) play(pick(want)); }

/** Scene changes: the menu theme, or an era's peace or war playlist. Re-asking for the same scene does nothing. */
export function menuMusic() { setScene({ key: 'menu', list: [MENU_TRACK], extra: [], loop: true }); }
export function eraMusic(eraId, atWar) {
  const e = PLAYLISTS[eraId] ? eraId : 'ancient';
  const mood = atWar ? 'war' : 'peace';
  setScene({ key: `${e}:${mood}`, list: PLAYLISTS[e][mood], extra: extendedPoolFor(e, mood), loop: false });
}
function setScene(scene) {
  if (want?.key === scene.key && live >= 0 && !decks[live].el.paused) return;
  want = scene;
  next();
}
export function stopMusic(secs = 1.5) {
  clearTimeout(breathTimer);
  want = null; ++playToken;
  if (live < 0) return;
  const d = decks[live]; ramp(d, 0, secs);
  setTimeout(() => { if (!want) d.el.pause(); }, secs * 1000 + 120);
}
/** Settings changed: follow the switch and the slider at once. */
export function applyMusicPrefs(p) {
  prefs = p;
  if (!level()) {
    clearTimeout(breathTimer);
    if (live >= 0) { const d = decks[live]; ramp(d, 0, 0.3); setTimeout(() => { if (!level()) d.el.pause(); }, 380); }
    return;
  }
  if (live >= 0 && !decks[live].el.paused) { ensureCtx(); ramp(decks[live], level() * (current?.level ?? 1), 0.25); }
  else if (want) next();
}
export const nowPlaying = () => current;

/** Pause/resume helper used by visibilitychange, pagehide/pageshow, and Capacitor App.appStateChange. */
export function setMusicBackgrounded(hidden) {
  bgPaused = !!hidden;
  if (bgPaused) {
    clearTimeout(breathTimer);
    if (live >= 0) {
      const d = decks[live], el = d.el;
      ramp(d, 0, 0.25);
      setTimeout(() => { if (bgPaused || document.hidden) el.pause(); }, 300);
    }
  } else if (want && level() > 0 && unlocked) {
    ensureCtx();
    if (live >= 0 && decks[live]?.el?.src) {
      const d = decks[live];
      d.el.play().then(() => ramp(d, level() * (current?.level ?? 1), 0.9)).catch(() => next());
    } else {
      next();
    }
  }
}

const UNLOCK_EVENTS = ['pointerdown', 'touchend', 'click', 'keydown'];
const unlock = () => {
  unlocked = true;
  ensureCtx();
  UNLOCK_EVENTS.forEach(k => document.removeEventListener(k, unlock, true));
  if (want && (live < 0 || decks[live].el.paused)) next();
};
function armUnlock() {
  if (typeof document === 'undefined') return;
  UNLOCK_EVENTS.forEach(k => document.addEventListener(k, unlock, { capture: true, passive: true }));
}

if (typeof document !== 'undefined') {
  armUnlock();
  document.addEventListener('visibilitychange', () => setMusicBackgrounded(document.hidden));
  window.addEventListener('pagehide', () => setMusicBackgrounded(true));
  window.addEventListener('pageshow', () => { if (!document.hidden) setMusicBackgrounded(false); });
}

```

---

## FILE 08/12 — `src/ui/newspaper.js`

```js
/**
 * Honor of Empires — Build 3.3 The Living Era Newspaper
 * Turns turn-by-turn events, battles, treaties, wonders, science, and Great Power standings
 * into an engaging, era-evolving broadsheet with Front Page leads, War Dispatches,
 * Turn-by-Turn Issue Flipper, and 1-tap Map/Report jump buttons.
 */
import { ERA_BY_ID } from '../data/rules.js';
import { yearLabel } from '../sim/util.js';
import { eraBannerArt } from './art.js';

const MASTHEADS = {
  ancient:     { title: 'THE HERALD’S PROCLAMATION', price: 'CARVED IN CLAY',    kicker: 'SPOKEN AT THE ELDERS’ FIRE' },
  bronze:      { title: 'THE TABLET OF DEEDS',       price: '1 BRONZE SHEKEL',   kicker: 'INSCRIBED BY ROYAL SCRIBES' },
  iron:        { title: 'ACTA DIURNA · THE CHRONICLE', price: '1 DENARIUS',      kicker: 'POSTED IN THE IMPERIAL FORUM' },
  medieval:    { title: 'THE ROYAL CHRONICLE',       price: '1 SILVER PENNY',    kicker: 'ILLUMINATED BY COURT CHRONICLERS' },
  renaissance: { title: 'THE IMPERIAL BROADSHEET',   price: '2 FLORINS',         kicker: 'FRESH FROM THE PRINTING PRESS' },
  industrial:  { title: 'THE DAILY TELEGRAPH GAZETTE', price: '1 SHILLING',      kicker: 'BY RAIL & TELEGRAPH WIRE' },
  modern:      { title: 'GLOBAL WIRE DISPATCH',      price: 'DIGITAL EDITION',   kicker: 'LIVE SATELLITE NEWSROOM' },
  future:      { title: 'ORBITAL TELEMETRY FEED',    price: '0.1 CREDITS',       kicker: 'PLANETARY & OFF-WORLD RELAY' },
};

const KIND_ICON = {
  war: '⚔',
  battle: '💥',
  peace: '🕊',
  wonder: '★',
  research: '📜',
  diplomacy: '🤝',
  economy: '🪙',
  air: '✈',
  orbital: '🛰',
  religion: '✦',
  event: '⚡',
  founding: '🏛',
  victory: '👑',
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

function pickLeadStory(turnNews, turnBattles, st) {
  if (turnBattles.length) {
    const big = turnBattles.slice().sort((a, b) => ((b.attKia || 0) + (b.defKia || 0)) - ((a.attKia || 0) + (a.defKia || 0)))[0];
    const totalKia = (big.attKia || 0) + (big.defKia || 0);
    const headline = big.isLegendary
      ? `IMMORTAL CLASH: ${big.name.toUpperCase()}!`
      : totalKia >= 20000
        ? `CARNAGE AT ${big.name.toUpperCase()}: ${totalKia.toLocaleString()} FALLEN`
        : `${big.name.toUpperCase()}: ${(big.winRankLabel || 'DECISIVE BATTLE').toUpperCase()}`;
    return {
      kicker: 'FRONTLINE EXTRA',
      headline,
      deck: `${st.civilizations[big.winnerId]?.displayName || 'Victor'} prevail in ${big.year || yearLabel(st.calendar)} — ${totalKia.toLocaleString()} total casualties${big.captives ? ` and ${big.captives.toLocaleString()} captives taken` : ''}.`,
      battle: big,
      battleId: big.id,
      territoryId: big.territoryId,
    };
  }
  const ranked = turnNews.slice().sort((a, b) => (b.importance || 0) - (a.importance || 0));
  if (ranked.length) {
    const top = ranked[0];
    const kicker = (top.kind || 'dispatch').toUpperCase() + ' BULLETIN';
    const headline = top.text.length > 74 ? top.text.slice(0, 72) + '…' : top.text;
    return { kicker, headline: headline.toUpperCase(), deck: top.text, territoryId: top.territoryId || null };
  }
  return {
    kicker: 'QUIET ACROSS THE REALM',
    headline: 'A SEASON OF CALM & STEADY GROWTH',
    deck: 'No major battles or crises were reported this turn. Merchants ply their routes and scholars continue their work.',
  };
}

/** Render the full Living Era Newspaper HTML for the active tab & turn issue. */
export function renderNewspaperHtml(st, pid, tab = 'front', issueTurn = null, intel = null) {
  const era = st.calendar?.eraId || 'ancient';
  const mast = MASTHEADS[era] || MASTHEADS.ancient;
  const maxTurn = st.turn || 0;
  const curTurn = issueTurn == null ? maxTurn : Math.max(0, Math.min(maxTurn, issueTurn));

  // Intelligence is deliberately fail-closed. An explored map, remembered army, or
  // missing visibility array must never be treated as current sight.
  const visible = Array.isArray(intel?.visible) ? new Set(intel.visible) : null;
  const explored = Array.isArray(intel?.explored) ? new Set(intel.explored) : null;
  const isOwned = (tid) => !!tid && st.territories?.[tid]?.owner === pid;
  const isVisible = (tid) => !!tid && (isOwned(tid) || !!visible?.has(tid));
  const isExplored = (tid) => !!tid && (isVisible(tid) || !!explored?.has(tid));
  const isPlayerInvolved = (b) => !!b && (b.attackerId === pid || b.defenderId === pid || b.winnerId === pid);

  // Player-involved news is known to the player. Foreign territorial events require
  // current sight on the current turn, or prior exploration for a historical event.
  // Location-free foreign news is shown only when the producer explicitly marks it public.
  const canShowNewsItem = (n) => {
    if (!n) return false;
    if ((n.civIds || []).includes(pid)) return true;
    if (!n.territoryId) {
      // Older saves predate the explicit public flag. Preserve legacy peace and
      // diplomatic announcements, while excluding known covert/secret operation text.
      const legacyPublic = n.public == null && (n.kind === 'peace' ||
        (n.kind === 'diplomacy' && !/(covert|proxy arms|secret|cyber|espionage)/i.test(n.text || '')));
      return n.public === true || legacyPublic;
    }
    const isHistorical = Number.isInteger(n.turn) && n.turn < maxTurn;
    return isHistorical ? isExplored(n.territoryId) : isVisible(n.territoryId);
  };

  // Current foreign battle details require current sight. Historical reports remain
  // available only where the player has explored; missing locations fail closed.
  const canShowBattleDetails = (b) => {
    if (isPlayerInvolved(b)) return true;
    const historical = Number.isInteger(b?.turn) && b.turn < maxTurn;
    return historical ? isExplored(b?.territoryId) : isVisible(b?.territoryId);
  };
  const canJump = (tid, turn = curTurn) => {
    if (!tid) return false;
    const isHistorical = Number.isInteger(turn) && turn < maxTurn;
    return isHistorical ? isExplored(tid) : isVisible(tid);
  };

  const allNews = (st.newsLog || []).slice().reverse().filter(canShowNewsItem);
  const allBattles = (st.battleReports || []).slice().filter(canShowBattleDetails);
  const turnNews = allNews.filter(n => n.turn === curTurn);
  const turnBattles = allBattles.filter(b => b.turn === curTurn);

  // Issue Flipper bar
  const flipper = `<div class="acts" style="justify-content:space-between;align-items:center;margin:6px 0 8px;padding:4px 6px;background:rgba(0,0,0,0.18);border-radius:6px">
    <button class="act" data-a="news-turn" data-nt="${Math.max(0, curTurn - 1)}" ${curTurn <= 0 ? 'disabled' : ''}>◀ PREV ISSUE</button>
    <span style="font-size:11px;font-weight:700;letter-spacing:.06em">ISSUE NO. ${curTurn + 1} · TURN ${curTurn}</span>
    <span>
      <button class="act" data-a="news-turn" data-nt="${Math.min(maxTurn, curTurn + 1)}" ${curTurn >= maxTurn ? 'disabled' : ''}>NEXT ▶</button>
      ${curTurn < maxTurn ? `<button class="act primary" data-a="news-turn" data-nt="${maxTurn}">LATEST</button>` : ''}
    </span>
  </div>`;

  let body = '';
  if (tab === 'front') {
    const lead = pickLeadStory(turnNews, turnBattles, st);
    const leadBtns = `${lead.territoryId && canJump(lead.territoryId, curTurn) ? `<button class="act" data-a="goto" data-t="${lead.territoryId}">MAP</button>` : ''}${lead.battle && canShowBattleDetails(lead.battle) ? `<button class="act primary" data-a="battle-report" data-id="${lead.battleId}">FULL REPORT</button>` : ''}`;
    body += `<div style="border:1px solid rgba(212,175,55,0.45);border-radius:8px;padding:10px;margin-bottom:10px;background:rgba(0,0,0,0.22)">
      <div style="font-size:10px;letter-spacing:.12em;opacity:.8;margin-bottom:4px">${esc(lead.kicker)}</div>
      <div style="display:flex;gap:10px;align-items:center">
        <img onerror="this.style.display='none'" src="${eraBannerArt(era)}" alt="" style="width:88px;height:56px;object-fit:cover;border-radius:6px;border:1px solid rgba(255,255,255,0.18);flex-shrink:0">
        <div>
          <div style="font-size:15px;font-weight:800;line-height:1.2;margin-bottom:4px">${esc(lead.headline)}</div>
          <p style="margin:0;font-size:12px;opacity:.9">${esc(lead.deck)}</p>
        </div>
      </div>
      ${leadBtns ? `<div class="acts" style="margin-top:8px">${leadBtns}</div>` : ''}
    </div>`;

    // Frontline Battle Dispatches
    if (turnBattles.length) {
      body += `<h4>⚔ WAR CORRESPONDENT · THIS TURN’S BATTLES (${turnBattles.length})</h4>`;
      body += turnBattles.slice(0, 6).map(b => {
        const kia = (b.attKia || 0) + (b.defKia || 0);
        return `<div class="item"><span class="t">⚔ BATTLE</span><p><b>${esc(b.name)}</b> — ${esc(st.civilizations[b.winnerId]?.displayName || '')} (${esc(b.winRankLabel || 'Victory')}) · ${kia.toLocaleString()} KIA ${canJump(b.territoryId, b.turn) ? `<button class="act" data-a="goto" data-t="${b.territoryId}">MAP</button> ` : ''}${canShowBattleDetails(b) ? `<button class="act" data-a="battle-report" data-id="${b.id}">REPORT</button>` : ''}</p></div>`;
      }).join('');
    }

    // Domestic & Foreign Briefs for this turn
    const myBriefs = turnNews.filter(n => (n.civIds || []).includes(pid));
    const worldBriefs = turnNews.filter(n => !(n.civIds || []).includes(pid) && (n.importance || 0) >= 1);
    body += `<h4>🏛 DOMESTIC DISPATCHES (${myBriefs.length})</h4>` + (myBriefs.length
      ? myBriefs.slice(0, 10).map(n => `<div class="item"><span class="t">${KIND_ICON[n.kind] || '•'} ${esc((n.kind || 'news').toUpperCase())}</span><p>${esc(n.text)}${n.territoryId && canJump(n.territoryId, n.turn) ? ` <button class="act" data-a="goto" data-t="${n.territoryId}">MAP</button>` : ''}</p></div>`).join('')
      : `<p class="note">Quiet on the home front during Turn ${curTurn}.</p>`);

    if (worldBriefs.length) {
      body += `<h4>🌍 FOREIGN WIRE (${worldBriefs.length})</h4>` + worldBriefs.slice(0, 8).map(n => `<div class="item"><span class="t">${KIND_ICON[n.kind] || '•'} ${esc((n.kind || 'world').toUpperCase())}</span><p>${esc(n.text)}</p></div>`).join('');
    }

    // Great Powers Ticker
    const powers = Object.values(st.civilizations || {}).filter(c => c.alive && !c.isTribe).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 5);
    if (powers.length) {
      body += `<h4>👑 GREAT POWERS STANDING</h4><p style="font-size:11.5px;opacity:.9;margin:4px 0">` + powers.map((c, i) => `<b>#${i + 1} ${esc(c.displayName)}</b> (${c.score || 0})`).join(' · ') + `</p>`;
    }
    if (st.doomsday?.clock > 0) {
      body += `<h4>☢ DOOMSDAY WATCH</h4><p style="font-size:12px;color:#f87171">Global Doomsday Clock stands at <b>${Math.round(st.doomsday.clock)}%</b> toward midnight.</p>`;
    }
  } else if (tab === 'battles') {
    body = allBattles.length
      ? allBattles.slice(0, 30).map(b => {
          const kia = (b.attKia || 0) + (b.defKia || 0);
          return `<div class="item"><span class="t">T${b.turn ?? '?'} · ${b.isLegendary ? '★ LEGEND' : '⚔ CLASH'}</span><p><b>${esc(b.name)}</b> (${esc(b.year || '')}) · Winner: <b>${esc(st.civilizations[b.winnerId]?.displayName || '')}</b> (${esc(b.winRankLabel || 'Victory')}) · ${kia.toLocaleString()} KIA${b.captives ? ` · ${b.captives.toLocaleString()} POW` : ''} ${canJump(b.territoryId, b.turn) ? `<button class="act" data-a="goto" data-t="${b.territoryId}">MAP</button> ` : ''}${canShowBattleDetails(b) ? `<button class="act primary" data-a="battle-report" data-id="${b.id}">REPORT</button>` : ''}</p></div>`;
        }).join('')
      : '<p class="note">No battles fought yet in this campaign.</p>';
  } else {
    const items = allNews.filter(n => tab === 'mine' ? (n.civIds || []).includes(pid) : (n.importance || 0) >= 1).slice(0, 70);
    let lastT = null;
    body = items.map(n => {
      const hdr = n.turn !== lastT ? `<h4>Turn ${n.turn}</h4>` : '';
      lastT = n.turn;
      return `${hdr}<div class="item"><span class="t">${KIND_ICON[n.kind] || '•'} ${esc((n.kind || 'news').toUpperCase())}</span><p>${esc(n.text)}${n.territoryId && canJump(n.territoryId, n.turn) ? ` <button class="act" data-a="goto" data-t="${n.territoryId}">MAP</button>` : ''}</p></div>`;
    }).join('') || '<p class="note">No news yet.</p>';
  }

  return `<div class="paper ${era}">
    <div class="mast">${mast.title}</div>
    <div class="sub">${yearLabel(st.calendar).toUpperCase()} · ${ERA_BY_ID[era].name.toUpperCase()} · ${mast.price}</div>
    <div style="text-align:center;font-size:10px;letter-spacing:.12em;opacity:.7;margin-bottom:6px">${mast.kicker}</div>
    ${tab === 'front' ? flipper : ''}
    ${body}
  </div>`;
}

```

---

## FILE 09/12 — `src/ui/portrait_forge.js`

```js
/**
 * Honor of Empires — Build 3.0 Cultural Portrait Forge & Unique Plate Compositor
 *  - 6 Culture Groups × 16 Painted Faces (96 new portraits) × 8 visual/era lighting & mirror variants
 *    = 128 unique face presentations per culture group (768+ unique Great Person portraits total!).
 *  - Deterministic per-entity unique plate styling so no two units, techs, or buildings render identically.
 */

const CULTURE_GROUPS = ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic'];

function hash32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** Resolve one of the 6 primary culture groups for a Great Person / Civilization. */
export function cultureGroupFor(gp, civ) {
  const people = String(civ?.people || '').toLowerCase();
  const cid = String(gp?.cultureId || civ?.cultureId || '').toLowerCase();
  if (people.includes('woodland') || /celt|german|frank|english|british|japan|maya|iroquois/.test(cid)) return 'woodland';
  if (people.includes('mountain') || /italic|roman|persian|iran|andean|inca|ethiop|anatol|scot|balk/.test(cid)) return 'mountain';
  if (people.includes('plains') || /steppe|mongol|slav|rus|pol|sinic|chin|french|amer/.test(cid)) return 'plains';
  if (people.includes('coastal') || /aegean|greek|phoenic|venet|iber|portug|ocean|polyn|se_asia/.test(cid)) return 'coastal';
  if (people.includes('desert') || /nile|egypt|mesopot|arab|ottoman|maghreb|west_afric|mali|nubia|indic/.test(cid)) return 'desert';
  if (people.includes('arctic') || /norse|viking|nordic|inuit|finn|arctic|siberia/.test(cid)) return 'arctic';
  const idx = hash32(cid || gp?.name || 'default') % CULTURE_GROUPS.length;
  return CULTURE_GROUPS[idx];
}

/**
 * Deterministic portrait descriptor for any Great Person:
 * 16 distinct oil-painted faces per culture × 8 lighting/framing/mirror variants = 128 unique faces per culture (768 total).
 */
export function forgedPortraitFor(gp, civ) {
  const group = cultureGroupFor(gp, civ);
  const key = `${gp?.id || ''}|${gp?.name || ''}|${gp?.role || ''}|${group}`;
  const h = hash32(key);
  const faceIdx = (h % 16) + 1;
  const variant = (h >>> 4) % 8;
  const pad = String(faceIdx).padStart(2, '0');
  const src = `./src/assets/portraits/${group}_${pad}.webp`;

  // 8 subtle painterly lighting/mirror variants so 16 base faces yield 128 distinct visual identities per culture
  const filters = [
    'none',
    'contrast(1.06) saturate(1.08)',
    'sepia(0.14) contrast(1.04)',
    'hue-rotate(-8deg) saturate(1.06)',
    'hue-rotate(8deg) brightness(1.03)',
    'contrast(1.08) brightness(0.96)',
    'saturate(0.92) contrast(1.05)',
    'sepia(0.10) hue-rotate(-5deg) contrast(1.06)',
  ];
  const mirror = variant >= 4 ? 'scaleX(-1)' : '';
  const scale = variant % 2 === 1 ? ' scale(1.05)' : '';
  const style = `filter:${filters[variant]};${(mirror || scale) ? `transform:${(mirror + scale).trim()};` : ''}`;
  return { src, group, faceIdx, variant, uniqueIndex: (faceIdx - 1) * 8 + variant + 1, style };
}

/** Deterministic unique framing & subtle color-grade signature per unit / tech / building ID. */
export function uniquePlateStyle(entityId) {
  const h = hash32(String(entityId || 'x'));
  const v = h % 6;
  const posX = 46 + (h % 9); // 46%..54%
  const posY = 46 + ((h >>> 4) % 9);
  const filt = [
    'none',
    'contrast(1.05) saturate(1.07)',
    'brightness(1.03) contrast(1.03)',
    'hue-rotate(-5deg) saturate(1.05)',
    'hue-rotate(5deg) contrast(1.04)',
    'sepia(0.08) contrast(1.06)',
  ][v];
  return `object-position:${posX}% ${posY}%;filter:${filt};`;
}

```

---

## FILE 10/12 — `src/ui/review-mode.css`

```css
html.hoe-review-mode,
html.hoe-review-mode body {
  background: #151a21 !important;
  color: #e7e4dc !important;
}
html.hoe-review-mode * {
  background-image: none !important;
  box-shadow: none !important;
  filter: none !important;
}
html.hoe-review-mode .hoe-review-placeholder {
  display: inline-flex !important;
  box-sizing: border-box !important;
  align-items: center !important;
  justify-content: center !important;
  max-width: 100% !important;
  min-width: 64px !important;
  min-height: 34px !important;
  margin: 3px 0 !important;
  padding: 6px 8px !important;
  overflow: hidden !important;
  border: 1px dashed #b99a5a !important;
  border-radius: 4px !important;
  background: #242c35 !important;
  color: #e8d6a8 !important;
  font: 600 10px/1.25 system-ui, sans-serif !important;
  letter-spacing: .035em !important;
  text-align: center !important;
  white-space: normal !important;
  vertical-align: middle !important;
}
html.hoe-review-mode .hoe-review-placeholder[data-asset-kind="vector art"] {
  min-width: 22px !important;
  min-height: 22px !important;
  padding: 2px !important;
  font-size: 7px !important;
  line-height: 1 !important;
}
#hoe-review-mode-banner {
  position: fixed;
  z-index: 2147483647;
  top: calc(28px + env(safe-area-inset-top));
  right: 5px;
  left: auto;
  bottom: auto;
  transform: none;
  max-width: 52vw;
  padding: 3px 5px;
  border: 1px solid #9b824e;
  border-radius: 4px;
  background: #151a21;
  color: #e8d6a8;
  font: 700 8px/1.2 system-ui, sans-serif;
  letter-spacing: .05em;
  text-align: center;
  pointer-events: none;
}

```

---

## FILE 11/12 — `src/ui/terrain_gl.js`

```js
/**
 * Painted terrain (Core Build 0.16). A WebGL fragment shader paints the world from two baked textures
 * (tools/build_terrain.py) and adds procedural detail whose finest octave always matches the screen's pixel size:
 * the closer you zoom, the more ridges, valleys, tree clumps and fields appear. Zoomed out it is a soft painted map.
 *
 * Passes (one shader, three outputs, each copied straight onto the 2-D map canvas):
 *   SEA   — the sea: deep to shallow water by distance from the coast, faint swell when zoomed in.
 *   LAND  — painted land everywhere (the map clips it to the territory outlines, so coasts stay crisp).
 *   SHADE — relief only, grey (0.5 = flat), laid over political or other map-mode colours with 'soft-light'.
 * No WebGL → `ready` stays false and the map falls back to flat colours.
 */
const VS = `attribute vec2 a; varying vec2 vPix; uniform vec2 uRes;
void main(){ vPix = (a * 0.5 + 0.5) * uRes; vPix.y = uRes.y - vPix.y; gl_Position = vec4(a, 0.0, 1.0); }`;

const FS = `precision highp float;
varying vec2 vPix;
uniform sampler2D uShade, uData;
uniform vec2 uOrigin;      // world position of the top-left pixel
uniform float uUpp;        // world units per pixel
uniform float uPass;       // 0 sea, 1 land, 2 shade
uniform float uDetail;     // 0..1, how much close-up detail to show
uniform float uRise;       // world units a full-height peak is lifted toward the eye (tilted view)

float hash(vec2 i){ i = mod(i, 1024.0); vec3 q = fract(vec3(i.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// gradient noise (no square cells showing), 0..1
vec2 grd(vec2 i){ float h = hash(i) * 6.2831853; return vec2(cos(h), sin(h)); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n = mix(mix(dot(grd(i), f), dot(grd(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
                mix(dot(grd(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(grd(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y);
  return clamp(0.5 + n * 0.85, 0.0, 1.0); }
const mat2 ROT = mat2(0.80, 0.60, -0.60, 0.80);
// gradient noise with its exact derivative (value in .x, d/dp in .yz), for lighting the close-up relief per pixel
vec3 noised(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = grd(i), gb = grd(i + vec2(1.0, 0.0)), gc = grd(i + vec2(0.0, 1.0)), gd = grd(i + vec2(1.0, 1.0));
  float va = dot(ga, f), vb = dot(gb, f - vec2(1.0, 0.0)), vc = dot(gc, f - vec2(0.0, 1.0)), vd = dot(gd, f - vec2(1.0, 1.0));
  float k = va - vb - vc + vd;
  return vec3(va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k,
              ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * k + vec2(vb, vc) - va));
}
vec3 fbmD(vec2 p, float f0, float gain, float ridged){
  float s = 0.0, a = 0.5, t = 0.0, f = f0, fmax = 0.45 / uUpp; vec2 g = vec2(0.0); mat2 M = mat2(1.0);
  for (int k = 0; k < 7; k++){
    float w = clamp(2.0 - f / fmax * 2.0, 0.0, 1.0);
    if (w <= 0.0) break;
    vec3 nd = noised(p * f + float(k) * 17.13);
    float n = 0.5 + 0.85 * nd.x; vec2 dn = 0.85 * nd.yz * f;
    if (ridged > 0.5){ float q = 2.0 * n - 1.0; float r = 1.0 - abs(q); dn = 2.0 * r * (-2.0 * sign(q)) * dn; n = r * r; }
    s += a * w * n; g += a * w * vec2(dot(M[0], dn), dot(M[1], dn)); t += a;
    a *= gain; f *= 2.03; p = ROT * p; M = ROT * M;
  }
  return t > 0.0 ? vec3(s, g) / t : vec3(0.5, 0.0, 0.0);
}
// fractal noise whose octaves stop at the pixel size (no shimmer), so detail grows as you zoom in
float fbm(vec2 p, float f0, float gain, float ridged){
  float s = 0.0, a = 0.5, t = 0.0, f = f0, fmax = 0.45 / uUpp;
  for (int k = 0; k < 7; k++){
    float w = clamp(2.0 - f / fmax * 2.0, 0.0, 1.0);
    if (w <= 0.0) break;
    float n = vnoise(p * f + float(k) * 17.13); p = ROT * p;
    if (ridged > 0.5){ n = 1.0 - abs(2.0 * n - 1.0); n *= n; }
    s += a * w * n; t += a; a *= gain; f *= 2.03;
  }
  return t > 0.0 ? s / t : 0.5;
}
float fbm3(vec2 p, float f){ return (vnoise(p * f) * 0.57 + vnoise(p * f * 2.03 + 5.2) * 0.29 + vnoise(p * f * 4.1 + 9.7) * 0.14); }
vec4 data(vec2 p){ return texture2D(uData, clamp(p / vec2(1800.0, 760.0), vec2(0.0), vec2(1.0))); }
vec4 shadeTex(vec2 p){ return texture2D(uShade, clamp(p / vec2(1800.0, 760.0), vec2(0.0), vec2(1.0))); }
// close-up height: gentle rolls everywhere, sharp ridges in the mountains
vec3 detailH(vec2 p, float mount){
  vec3 g = fbmD(p, 0.8, 0.45, 0.0);
  if (mount < 0.01) return g * 0.05;
  vec3 r = fbmD(p + 31.7, 0.32, 0.47, 1.0);
  return mix(g * 0.05, r * 0.75 + g * 0.06, mount);
}
void main(){
  vec2 p = uOrigin + vPix * uUpp;
  vec4 D = data(p);
  vec4 S = shadeTex(p);
  float sd = (S.a * 255.0 - 128.0) / 16.0;
  // tilted view: high ground is lifted toward the eye, so mountains stand up from the plain (the coast stays where it is)
  if (uRise > 0.001 && uPass > 0.5){
    float lift = uRise * smoothstep(0.3, 2.5, sd); vec2 q = p;
    for (int i = 0; i < 3; i++){ float hq = data(q).r; q = p + vec2(0.0, lift * hq * hq); }
    D = data(q); vec4 S2 = shadeTex(q); S = vec4(S2.rgb, S.a); p = q;
  }
  float h = D.r * D.r, arid = D.g, forest = D.b;
  float lat = 90.0 - p.y / 5.0;
  if (uPass < 0.5){                                     // ── SEA
    float depth = smoothstep(0.0, -9.0, sd);
    vec3 shallow = vec3(0.20, 0.38, 0.47), mid = vec3(0.10, 0.23, 0.34), deep = vec3(0.05, 0.13, 0.22);
    vec3 c = mix(shallow, mid, smoothstep(0.0, 0.35, depth)); c = mix(c, deep, smoothstep(0.35, 1.0, depth));
    float sw = fbm(p * vec2(1.0, 2.2), 1.6, 0.55, 0.0);
    c *= 0.94 + 0.12 * fbm3(p, 0.08) + uDetail * 0.10 * (sw - 0.5);
    c = mix(c, vec3(0.90, 0.95, 1.0), smoothstep(64.0, 80.0, abs(lat)) * 0.55 * (0.7 + 0.3 * fbm3(p, 0.4)));   // pack ice
    gl_FragColor = vec4(c, 1.0); return;
  }
  float mount = smoothstep(0.09, 0.34, h);
  vec3 dh = detailH(p, mount); float d0 = dh.x;
  vec2 grad = dh.yz * (1.1 + 0.55 * mount);   // slope of the close-up relief per world unit, scaled so ridges read strongly and plains stay calm

  vec3 n = normalize(vec3(-grad, 1.0)); vec3 L = normalize(vec3(-0.62, -0.62, 0.48));
  float detailLight = (dot(n, L) - L.z) * uDetail;
  float light = (S.r * 2.0 - 1.0) * 1.15 * (1.0 + 0.4 * mount) + detailLight * 0.85 * (1.0 + 0.3 * mount);
  float canopy = fbm3(p + 7.7, 0.9);
  float fcov = smoothstep(0.46, 0.70, forest + (canopy - 0.5) * 0.5 - mount * 0.3 * d0);
  if (uPass > 1.5){                                     // ── SHADE (relief for the political and other map modes)
    float land = smoothstep(-0.2, 0.2, sd);
    float g = 0.5 + light * 0.42 - fcov * 0.07 * uDetail;
    gl_FragColor = vec4(vec3(mix(0.5, g, land)), 1.0); return;
  }
  // ── LAND: painted colours
  vec2 wq = p + (vec2(fbm3(p, 0.35), fbm3(p + 9.1, 0.35)) - 0.5) * 3.0;   // organic biome edges
  float a2 = clamp(data(wq).g + (fbm3(p, 0.6) - 0.5) * 0.16, 0.0, 1.0);
  float temp = 1.0 - abs(lat) / 72.0 - h * 0.8 + (fbm3(p, 0.3) - 0.5) * 0.08;
  vec3 lush = vec3(0.36, 0.50, 0.21), grass = vec3(0.49, 0.58, 0.28), steppe = vec3(0.72, 0.67, 0.42);
  vec3 sand = vec3(0.87, 0.76, 0.54), redsand = vec3(0.80, 0.60, 0.40), tundra = vec3(0.57, 0.56, 0.45);
  vec3 forestC = vec3(0.23, 0.37, 0.17), taiga = vec3(0.20, 0.31, 0.22), jungle = vec3(0.15, 0.34, 0.13);
  vec3 rock = vec3(0.50, 0.47, 0.43), snow = vec3(0.95, 0.96, 0.98);
  vec3 c = mix(lush, grass, smoothstep(0.10, 0.32, a2));
  c = mix(c, steppe, smoothstep(0.32, 0.58, a2));
  c = mix(c, mix(sand, redsand, fbm3(p, 0.15)), smoothstep(0.6, 0.82, a2));
  // dunes and wind ripples in the deserts, close up
  float dune = sin((p.x * 0.8 + p.y * 2.6) * 2.2 + fbm3(p, 0.5) * 9.0);
  c *= 1.0 + smoothstep(0.7, 0.9, a2) * uDetail * 0.06 * dune;
  c = mix(c, tundra, smoothstep(0.30, 0.12, temp));
  // farmland patchwork on fertile, flat, temperate ground (only close up)
  float fieldMask = smoothstep(0.42, 0.25, a2) * smoothstep(0.5, 0.3, forest) * smoothstep(0.12, 0.04, h) * smoothstep(0.25, 0.4, temp)
                    * smoothstep(0.35, 0.75, fbm3(p, 0.25)) * uDetail;
  if (fieldMask > 0.01){
    float ang = fbm3(p, 0.05) * 6.28; mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
    vec2 q = rot * p * 2.4; vec2 cell = floor(q); float hv = hash(cell);
    vec3 crop = hv < 0.33 ? vec3(0.66, 0.62, 0.33) : hv < 0.66 ? vec3(0.42, 0.52, 0.24) : vec3(0.55, 0.47, 0.30);
    float edge = smoothstep(0.0, 0.08, min(min(fract(q.x), 1.0 - fract(q.x)), min(fract(q.y), 1.0 - fract(q.y))));
    c = mix(c, mix(c * 0.85, crop, 0.55), fieldMask * mix(0.6, 1.0, edge));
  }
  // forest: canopy clumps, darker in the north, jungle in the wet tropics
  vec3 fc = mix(mix(forestC, jungle, smoothstep(18.0, 6.0, abs(lat))), taiga, smoothstep(0.42, 0.22, temp));
  // tree crowns: clumps of darker and lighter canopy once zoomed in
  float tree = fbm(p + 3.3, 1.6, 0.62, 0.0);
  fc *= mix(1.0, 0.72 + 0.56 * tree, uDetail);
  c = mix(c, fc, fcov * 0.92);
  // rock and snow on the heights; the snow line falls toward the poles
  float ridge = d0 / 0.8;
  c = mix(c, rock, smoothstep(0.22, 0.5, h * 0.8 + ridge * 0.35 * mount + length(grad) * 0.08) * 0.9);
  float snowline = 0.75 * pow(cos(radians(clamp(abs(lat), 0.0, 88.0))), 1.5) + 0.10;
  float sn = smoothstep(snowline - 0.02, snowline + 0.05, h * 0.92 + (ridge - 0.3) * 0.3 * mount + max(0.0, light) * 0.03);
  sn = max(sn, smoothstep(0.08, -0.06, temp));                       // ice caps and polar snow
  c = mix(c, snow, sn);
  // beaches: a thin band of pale sand along warm coasts
  c = mix(c, vec3(0.86, 0.80, 0.62), smoothstep(0.55, 0.0, sd) * smoothstep(0.2, 0.45, temp) * 0.55 * (1.0 - sn));
  // light: warm sun, cool shadow, a painterly variation in tone
  c *= 0.93 + 0.14 * fbm3(p, 0.12);
  vec3 lit = c * (1.0 + light * 0.95);
  lit = mix(lit, lit * vec3(0.72, 0.80, 1.05), clamp(-light, 0.0, 1.0) * 0.6);
  lit += vec3(0.10, 0.08, 0.03) * clamp(light, 0.0, 1.0) * 0.5;
  gl_FragColor = vec4(clamp(lit, 0.0, 1.0), 1.0);
}`;

export class TerrainGL {
  constructor(onReady) {
    this.ready = false; this.canvas = document.createElement('canvas');
    const gl = this.gl = this.canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: false })
      || this.canvas.getContext('experimental-webgl');
    if (!gl) return;
    try {
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr); this.pr = pr;
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this.u = Object.fromEntries(['uShade', 'uData', 'uOrigin', 'uUpp', 'uPass', 'uDetail', 'uRes', 'uRise'].map(n => [n, gl.getUniformLocation(pr, n)]));
      gl.uniform1i(this.u.uShade, 0); gl.uniform1i(this.u.uData, 1);
    } catch (e) { console.warn('terrain shader unavailable', e); this.gl = null; return; }
    let left = 2;
    const load = (unit, file) => {
      const img = new Image();
      img.onload = () => {
        const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (--left === 0) { this.ready = !gl.isContextLost(); onReady?.(); }
      };
      img.src = new URL('../data/' + file, import.meta.url).href;
    };
    load(0, 'terrain_shade.webp'); load(1, 'terrain_data.png');
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ready = false; });
  }
  /** Render one pass for a view: w×h pixels, top-left at world (x0, y0), `upp` world units per pixel. */
  render(pass, w, h, x0, y0, upp, detail, rise = 0) {
    const gl = this.gl; if (!this.ready || !gl) return null;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(this.u.uRes, w, h); gl.uniform2f(this.u.uOrigin, x0, y0); gl.uniform1f(this.u.uUpp, upp);
    gl.uniform1f(this.u.uPass, pass); gl.uniform1f(this.u.uDetail, detail); gl.uniform1f(this.u.uRise, rise);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return this.canvas;
  }}
export const PASS = { SEA: 0, LAND: 1, SHADE: 2 };

```

---

## FILE 12/12 — `src/ui/unit_silhouettes.js`

```js
/**
 * Honor of Empires — Build 2.2 Cultural & Era-Unique Map Unit Silhouettes.
 * Draws crisp, unmistakable miniature silhouettes on map counters & flying air patrols
 * tailored to both unit makeup (Tank, Infantry, Cavalry, Artillery, Mech, Fighter, Bomber, Ship)
 * and nation/culture identity (German Panzer/Stuka, Japanese Samurai/Zero, British Redcoat/Spitfire,
 * Roman Legionary, Mongol Horse-Archer, Soviet T-34, US Abrams/Stealth, Future Walker/Starfighter).
 */
import { UNIT_BY_ID } from '../data/rules.js';

export function nationStyleOf(civ) {
  const n = ((civ?.displayName || '') + ' ' + (civ?.nationId || '') + ' ' + (civ?.cultureId || '')).toLowerCase();
  if (/german|pruss|teuton|reich|austria|bavaria/.test(n)) return 'german';
  if (/japan|shogun|yamato|edo|nippon/.test(n)) return 'japanese';
  if (/brit|engla|scot|united kingdom|commonwealth/.test(n)) return 'british';
  if (/rome|roman|latin|byzant|ital/.test(n)) return 'roman';
  if (/russia|soviet|muscov|tsar|slav/.test(n)) return 'russian';
  if (/america|united states|usa|union/.test(n)) return 'american';
  if (/france|french|frank|gaul|napoleon/.test(n)) return 'french';
  if (/mongol|steppe|hun|turk|ottoman|tatar|khagan/.test(n)) return 'steppe';
  if (/china|ming|qing|han|tang|sinitic|korea/.test(n)) return 'east_asian';
  if (/arab|egypt|persia|iran|mamluk|caliph|morocco/.test(n)) return 'mena';
  if (/zulu|ethiop|mali|bantu|africa|aztec|maya|inca/.test(n)) return 'tribal_shield';
  return 'generic';
}

/** Determine the dominant visual archetype of an army from its live unit makeup. */
export function dominantArchetype(army) {
  const units = army?.units || {};
  let bestId = null, bestScore = -1;
  for (const [uid, cnt] of Object.entries(units)) {
    if (cnt <= 0) continue;
    const d = UNIT_BY_ID[uid]; if (!d) continue;
    const weight = cnt * (d.role === 'support' ? 0.4 : 1) * ((d.attack || 1) + (d.defense || 1));
    if (weight > bestScore) { bestScore = weight; bestId = uid; }
  }
  const d = bestId ? UNIT_BY_ID[bestId] : null;
  if (!d) return { kind: 'inf', era: 'ancient', id: '' };
  if (/walker|mech|titan/.test(d.id)) return { kind: 'walker', era: d.era, id: d.id };
  if (/hover_tank|grav/.test(d.id)) return { kind: 'hover_tank', era: d.era, id: d.id };
  if (/powered_armour|exo|odst|cyber_shock/.test(d.id)) return { kind: 'exo', era: d.era, id: d.id };
  if (d.role === 'armor' || /tank|landship/.test(d.id)) return { kind: 'tank', era: d.era, id: d.id };
  if (d.role === 'elephant') return { kind: 'elephant', era: d.era, id: d.id };
  if (d.role === 'art' || d.role === 'siege') return { kind: 'artillery', era: d.era, id: d.id };
  if (d.role === 'cav' || d.role === 'lightcav' || d.mounted) return { kind: 'cavalry', era: d.era, id: d.id };
  if (d.role === 'ranged' || d.role === 'at') return { kind: 'ranged', era: d.era, id: d.id };
  if (d.role === 'aa') return { kind: 'aa', era: d.era, id: d.id };
  if (d.role === 'gunship') return { kind: 'gunship', era: d.era, id: d.id };
  if (d.role === 'spear') return { kind: 'spear', era: d.era, id: d.id };
  return { kind: 'inf', era: d.era, id: d.id };
}

/**
 * Draw a crisp cultural/era unit silhouette inside a small box centered at (cx, cy) of radius `r`.
 */
export function drawUnitSilhouette(ctx, army, civ, cx, cy, r) {
  const style = nationStyleOf(civ);
  const arch = dominantArchetype(army);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#18140d';
  ctx.fillStyle = '#18140d';
  ctx.lineWidth = 1.2;

  if (arch.kind === 'tank' || arch.kind === 'hover_tank') {
    // Distinct tank silhouettes: German angular Panzer/Tiger, Soviet sloped T-34, British rhomboid, Hover-Tank
    if (arch.kind === 'hover_tank') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, r * 0.15); ctx.lineTo(-r * 0.5, -r * 0.35); ctx.lineTo(r * 0.65, -r * 0.35);
      ctx.lineTo(r * 0.95, r * 0.15); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#65e0ff'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-r * 0.75, r * 0.42); ctx.lineTo(r * 0.75, r * 0.42); ctx.stroke();
    } else if (style === 'german') {
      // Boxy Panzer/Tiger hull + long 88mm barrel
      ctx.fillRect(-r * 0.85, 0, r * 1.65, r * 0.52);
      ctx.fillRect(-r * 0.48, -r * 0.42, r * 0.92, r * 0.44);
      ctx.beginPath(); ctx.moveTo(r * 0.44, -r * 0.22); ctx.lineTo(r * 1.05, -r * 0.22); ctx.stroke();
    } else if (style === 'russian') {
      // Sloped T-34 glacis & rounded forward turret
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.48); ctx.lineTo(-r * 0.72, 0); ctx.lineTo(r * 0.52, 0);
      ctx.lineTo(r * 0.88, r * 0.48); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -r * 0.2, r * 0.34, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.28, -r * 0.24); ctx.lineTo(r * 1.0, -r * 0.3); ctx.stroke();
    } else {
      // Classic MBT / Sherman / Abrams silhouette
      ctx.fillRect(-r * 0.82, r * 0.05, r * 1.64, r * 0.45);
      ctx.beginPath(); ctx.moveTo(-r * 0.4, 0.05); ctx.lineTo(-r * 0.25, -r * 0.38); ctx.lineTo(r * 0.35, -r * 0.38); ctx.lineTo(r * 0.5, 0.05); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.38, -r * 0.22); ctx.lineTo(r * 1.02, -r * 0.22); ctx.stroke();
    }
  } else if (arch.kind === 'walker') {
    // Original Armored Siege Strider silhouette (hex-dome hull + shoulder rail-pod + bipedal legs)
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.52); ctx.lineTo(r * 0.22, -r * 0.62);
    ctx.lineTo(r * 0.52, -r * 0.32); ctx.lineTo(r * 0.40, -r * 0.02);
    ctx.lineTo(-r * 0.38, -r * 0.02); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.15, -r * 0.42); ctx.lineTo(r * 0.82, -r * 0.46);
    ctx.moveTo(-r * 0.22, -r * 0.02); ctx.lineTo(-r * 0.40, r * 0.34); ctx.lineTo(-r * 0.26, r * 0.72);
    ctx.moveTo(r * 0.20, -r * 0.02); ctx.lineTo(r * 0.08, r * 0.36); ctx.lineTo(r * 0.28, r * 0.72);
    ctx.stroke();
  } else if (arch.kind === 'exo') {
    // Sci-fi Exo-Trooper helmet visor
    ctx.beginPath(); ctx.arc(0, -r * 0.05, r * 0.58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#65e0ff';
    ctx.fillRect(-r * 0.38, -r * 0.18, r * 0.76, r * 0.22);
  } else if (arch.kind === 'artillery') {
    // Wheeled cannon / howitzer barrel
    ctx.beginPath(); ctx.arc(-r * 0.2, r * 0.22, r * 0.34, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(-r * 0.45, r * 0.15); ctx.lineTo(r * 0.85, -r * 0.45); ctx.stroke();
  } else if (arch.kind === 'cavalry') {
    // Cultural horse / lance / steppe bow crest
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, r * 0.45); ctx.lineTo(-r * 0.35, -r * 0.15);
    ctx.lineTo(r * 0.35, -r * 0.15); ctx.lineTo(r * 0.65, -r * 0.55);
    ctx.lineTo(r * 0.78, -r * 0.3); ctx.lineTo(r * 0.45, r * 0.45);
    ctx.stroke();
    // Lance diagonal
    ctx.beginPath(); ctx.moveTo(-r * 0.7, r * 0.5); ctx.lineTo(r * 0.8, -r * 0.6); ctx.stroke();
  } else if (arch.kind === 'elephant') {
    ctx.beginPath(); ctx.arc(-r * 0.1, 0, r * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.3, -r * 0.1); ctx.quadraticCurveTo(r * 0.85, 0, r * 0.65, r * 0.55); ctx.stroke();
  } else if (style === 'japanese' && (arch.era === 'medieval' || arch.era === 'renaissance' || arch.era === 'iron')) {
    // Samurai Kabuto helmet with crescent kuwagata horns!
    ctx.beginPath(); ctx.arc(0, r * 0.15, r * 0.52, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#f6e3a1'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, -r * 0.35, r * 0.45, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  } else if (style === 'british' && (arch.era === 'renaissance' || arch.era === 'industrial')) {
    // British Redcoat tall shako / bearskin + crossed bayonets
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(-r * 0.38, -r * 0.1, r * 0.76, r * 0.65);
    ctx.fillStyle = '#18140d';
    ctx.fillRect(-r * 0.32, -r * 0.68, r * 0.64, r * 0.58);
  } else if (style === 'roman' && (arch.era === 'iron' || arch.era === 'bronze' || arch.era === 'ancient')) {
    // Roman Scutum rectangular shield with boss
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-r * 0.45, -r * 0.62, r * 0.9, r * 1.24);
    ctx.strokeStyle = '#f6e3a1'; ctx.strokeRect(-r * 0.45, -r * 0.62, r * 0.9, r * 1.24);
    ctx.fillStyle = '#f6e3a1'; ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.fill();
  } else if (arch.kind === 'ranged') {
    // Bow / rifle crosshairs
    ctx.beginPath(); ctx.arc(-r * 0.15, 0, r * 0.55, -1.1, 1.1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.55, 0); ctx.lineTo(r * 0.75, 0); ctx.stroke();
  } else {
    // Standard infantry crossed swords / bayonet X
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.55); ctx.lineTo(r * 0.6, r * 0.55);
    ctx.moveTo(r * 0.6, -r * 0.55); ctx.lineTo(-r * 0.6, r * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw an animated flying aircraft silhouette (Spitfire, Zero, Stuka, Stealth Jet, Starfighter)
 * rotated along its flight heading `ang`.
 */
export function drawAircraftSprite(ctx, x, y, ang, eraId, civ, scale = 1) {
  const style = nationStyleOf(civ);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(scale, scale);

  // Subtle drop shadow offset below plane
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(2, 6, 5, 2, 0, 0, Math.PI * 2); ctx.fill();

  const future = eraId === 'future';
  const modern = eraId === 'modern';
  if (future) {
    // Original Forward-Swept Delta Exo-Interceptor silhouette
    ctx.fillStyle = '#e6f2ff';
    ctx.strokeStyle = '#141a24'; ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(9.5, 0); ctx.lineTo(2.2, -2.4); ctx.lineTo(4.0, -7.8); ctx.lineTo(-4.2, -3.2);
    ctx.lineTo(-7.2, -1.2); ctx.lineTo(-5.6, 0); ctx.lineTo(-7.2, 1.2);
    ctx.lineTo(-4.2, 3.2); ctx.lineTo(4.0, 7.8); ctx.lineTo(2.2, 2.4); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Twin cyan ion thrusters
    ctx.fillStyle = '#5ce1ff';
    ctx.beginPath(); ctx.arc(-6.8, -1.3, 1.3, 0, Math.PI * 2); ctx.arc(-6.8, 1.3, 1.3, 0, Math.PI * 2); ctx.fill();
  } else if (modern) {
    // Swept-wing Jet / Stealth Fighter
    ctx.fillStyle = style === 'russian' ? '#9aa9b8' : style === 'japanese' ? '#e2e8f0' : '#cbd5e1';
    ctx.strokeStyle = '#11161f'; ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(8.5, 0); ctx.lineTo(-2, -6.5); ctx.lineTo(-6.5, -5); ctx.lineTo(-4, -1.2);
    ctx.lineTo(-7, -2.5); ctx.lineTo(-7, 2.5); ctx.lineTo(-4, 1.2);
    ctx.lineTo(-6.5, 5); ctx.lineTo(-2, 6.5); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else {
    // WWII / Industrial Prop Fighter (Spitfire / Zero / Bf-109 / Stuka)
    ctx.fillStyle = style === 'german' ? '#6c757d' : style === 'japanese' ? '#d8decb' : style === 'british' ? '#7c8b68' : '#b8c0c8';
    ctx.strokeStyle = '#151515'; ctx.lineWidth = 0.8;
    // Fuselage
    ctx.beginPath(); ctx.moveTo(7.5, 0); ctx.lineTo(-6.5, -1.3); ctx.lineTo(-6.5, 1.3); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Wings
    ctx.beginPath(); ctx.ellipse(0.5, 0, 2.2, 6.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Tailplane
    ctx.fillRect(-6.5, -2.8, 1.8, 5.6);
    // Cultural wing roundel!
    if (style === 'japanese') {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.arc(0.5, -4, 1.3, 0, Math.PI * 2); ctx.arc(0.5, 4, 1.3, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'british') {
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath(); ctx.arc(0.5, -4, 1.3, 0, Math.PI * 2); ctx.arc(0.5, 4, 1.3, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'german') {
      ctx.fillStyle = '#111';
      ctx.fillRect(-0.3, -4.7, 1.6, 1.6); ctx.fillRect(-0.3, 3.1, 1.6, 1.6);
    }
  }
  ctx.restore();
}

```

---
