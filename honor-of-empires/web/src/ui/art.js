import { foundingFlagMarkup, isFoundingBanner } from './founding_flags.js';
import { isEarlyModern, lookOf } from './era_look.js';
import { stateFlag, cultureFlag, namedFlag } from './state_flags.js';
import { detailedCharge, clothFinish } from './phase101_art.js';
import { NATIONAL_CARD_PATHS } from './national_card_manifest.js';
import { forceBar, weaponArmorBadgesSvg } from './rank_badges.js';
import { forgedPortraitFor, uniquePlateStyle } from './portrait_forge.js';
export { forgedPortraitFor, uniquePlateStyle };
import { isDroneUnit } from '../sim/warfare_24.js';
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
import { TECH_BY_ID } from '../data/rules.js';
import { TRANSFORMATION_BY_ID } from '../data/transformations.js';
import { WO020_UNIT_CARD_IDS, WO020_SHIP_CARD_IDS } from './unit_card_manifest.js';
import { TECH_ICON_PATH_BY_ID, ANCIENT_FLAG_PATH_BY_ROSTER_ID, ANCIENT_EMBLEM_PATH_BY_ROSTER_ID } from '../data/art_asset_paths.js';
import { LATER_FLAG_PATH_BY_NATION_ID, LATER_EMBLEM_PATH_BY_NATION_ID } from '../data/later_heraldry.js';

const A = './src/assets/';

// ART-WO-002/004/005/006 runtime routes. These are archetype-level assignments,
// not historical-person identity claims. Existing card routes remain the fallback.
const WO_RUNTIME_UNIT_ART = Object.freeze({
  cavalry: 'cards/units/cavalry.webp',
  horsemen: 'cards/units/horsemen.webp',
  spearmen: 'cards/units/spearmen.webp',
  swordsmen: 'cards/units/hoe_iron_swordsman.webp',
  crossbowmen: 'cards/units/hoe_medieval_crossbowman.webp',
  men_at_arms: 'cards/units/hoe_medieval_man_at_arms.webp',
  trebuchet: 'cards/units/hoe_medieval_trebuchet.webp',
  cuirassiers: 'cards/units/hoe_renaissance_cuirassier.webp',
  pike_and_shot: 'cards/units/hoe_renaissance_pike_and_shot.webp',
  artillery_corps: 'cards/units/hoe_industrial_artillery.webp',
  fighter_wing: 'cards/units/hoe_industrial_interceptor.webp',
  jet_fighter: 'cards/units/jet_fighter.webp',
  rifle_division: 'cards/units/hoe_industrial_rifle_division.webp',
  drone_swarm: 'cards/units/hoe_modern_drone_swarm.webp',
  mech_infantry: 'cards/units/hoe_modern_mech_infantry.webp',
  hover_tank: 'cards/units/hoe_future_hover_tank.webp',
  assault_walker: 'cards/units/hoe_future_mech_walker.webp',
  cog: 'cards/ships/hoe_medieval_cog.webp',
  battleship: 'cards/ships/hoe_industrial_battleship.webp',
  missile_cruiser: 'cards/ships/hoe_modern_missile_cruiser.webp',
  void_dreadnought: 'cards/ships/hoe_future_void_dreadnought.webp',
  longship: 'cards/ships/longship.webp'
});
const WO_RUNTIME_BUILDING_ART = Object.freeze({
  brick_kiln: 'buildings/brick_kiln.webp',
  timber_yard: 'buildings/timber_yard.webp',
  sawmill: 'buildings/sawmill.webp',
  stonemasons_yard: 'buildings/stonemasons_yard.webp',
  warehouse: 'buildings/warehouse.webp',
  lumber_mill: 'buildings/lumber_mill.webp',
  steel_mill: 'buildings/steel_mill.webp',
  concrete_plant: 'buildings/concrete_plant.webp',
  recruitment_office: 'buildings/recruitment_office.webp',
  military_hospital: 'buildings/military_hospital.webp',
  reserve_depot: 'buildings/reserve_depot.webp',
  bio_vat_barracks: 'buildings/bio_vat_barracks.webp',
  fuel_depot: 'buildings/fuel_depot.webp',
  synthetic_fuel_plant: 'buildings/synthetic_fuel_plant.webp',
  synthetic_oil_refinery: 'buildings/synthetic_oil_refinery.webp',
  air_fuel_refinery: 'buildings/air_fuel_refinery.webp',
  strategic_reserve: 'buildings/strategic_reserve.webp',
  breeder_reactor: 'buildings/breeder_reactor.webp',
  helium_refinery: 'buildings/helium_refinery.webp',
  flood_levees: 'buildings/flood_levees.webp',
  emergency_services: 'buildings/emergency_services.webp',
  armory: 'buildings/armory.webp',
  war_foundry: 'buildings/war_foundry.webp',
  proving_grounds: 'buildings/proving_grounds.webp',
  war_college: 'buildings/war_college.webp',
  power_grid: 'buildings/power_grid.webp',
  stock_exchange: 'buildings/stock_exchange.webp',
  media_network: 'buildings/media_network.webp',
  fortress_walls: 'buildings/wo025_fortress_walls.webp',
  printing_house: 'buildings/wo025_printing_house.webp',
  smithy: 'buildings/wo025_smithy.webp',
  star_fort: 'buildings/wo025_star_fort.webp',
  fortified_line: 'buildings/wo025_fortified_line.webp',
  monastery: 'buildings/wo025_monastery.webp',
  observatory: 'buildings/wo025_observatory.webp',
  amphitheatre: 'buildings/wo025_amphitheatre.webp',
  monument: 'buildings/wo025_monument.webp',
  farmstead: 'buildings/hoe_ancient_farmstead.webp',
  storehouse: 'buildings/hoe_ancient_storehouse.webp',
  barracks: 'buildings/hoe_ancient_barracks.webp',
  fishing_huts: 'buildings/fishing_huts.webp',
  harbor: 'buildings/harbor.webp',
  refinery: 'buildings/refinery.webp',
  guild_hall: 'buildings/guild_hall.webp',
  fusion_reactor: 'buildings/fusion_reactor.webp',
  antimatter_reactor: 'buildings/antimatter_reactor.webp',
  quantum_vault: 'buildings/quantum_vault.webp',
  research_lab: 'buildings/research_lab.webp',
  gene_clinic: 'buildings/gene_clinic.webp',
  nanoforge: 'buildings/nanoforge.webp',
  market: 'buildings/hoe_ancient_marketplace.webp',
  shrine: 'buildings/hoe_ancient_shrine.webp',
  temple: 'buildings/hoe_ancient_temple.webp',
  workshop: 'buildings/hoe_ancient_workshop.webp'
});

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
  if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) return c;
  const v=Array.isArray(c)?c:[c.h,c.s,c.l];
  if(v.every(Number.isFinite)) return `hsl(${((v[0]%360)+360)%360} ${Math.max(0,Math.min(100,v[1]))}% ${Math.max(0,Math.min(100,v[2]))}%)`;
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
// Original scalable textile finish; preserve the exact heraldic field and charges.
const p7FlagFinish = '<path d="M0 0H4L8 24H0ZM12 0H15L20 24H17ZM28 0H32L36 24H33Z" fill="#000" opacity=".12"/><path d="M5 0H8L12 24H9ZM19 0H21L26 24H23Z" fill="#fff" opacity=".10"/><path d="M0 0H36V24H0Z M1 1V23H35V1Z" fill="#21180e" fill-rule="evenodd" opacity=".25"/><path d="M1 1h34M1 1v22" stroke="#fff5c8" stroke-width=".65" opacity=".55"/><path d="M1 23h34M35 1v22" stroke="#382b1c" stroke-width=".7" opacity=".55"/><path d="M4 1v22M12 1v22M22 1v22M32 1v22" stroke="#fff" stroke-width=".6" opacity=".08"/><path d="M5 1v22M13 1v22M23 1v22M33 1v22" stroke="#000" stroke-width=".65" opacity=".09"/>';
export function flagSvg(entity, size = 'sm') {
  if (!entity) return '';
  if (isFoundingBanner(entity)) return foundingFlagMarkup(entity.people,size,entity.displayName||entity.name||entity.people);
  const node = entity.nodeId ? TRANSFORMATION_BY_ID[entity.nodeId] : null;
  const evolvedRoster=node&&(ROSTER_BY_NAME.get(node.name.toLowerCase())||ROSTER_BY_ID.get(node.id));
  const ancientRosterId = node ? (evolvedRoster?.rosterId||'') : entity.rosterId || (entity.id ? String(entity.id).toUpperCase() : '');
  const ancientFlagPath = !entity.customBanner && ANCIENT_FLAG_PATH_BY_ROSTER_ID[ancientRosterId];
  if (ancientFlagPath) {
    const name = entity.displayName || entity.name || 'Ancient Realm';
    return `<span class="hoe-flag ${size}" title="${name.replace(/"/g, '&quot;')}"><svg viewBox="0 0 36 24" aria-hidden="true"><image href="${A}${ancientFlagPath}" x="0" y="0" width="36" height="24" preserveAspectRatio="xMidYMid meet"/>${clothFinish(hashStr(ancientRosterId))}<rect x=".5" y=".5" width="35" height="23" fill="none" stroke="rgba(246,227,161,.42)" stroke-width=".9"/></svg></span>`;
  }
  const roster = node ? evolvedRoster : (
    ROSTER_BY_ID.get(entity.rosterId) ||
    ROSTER_BY_ID.get(entity.id) ||
    ROSTER_BY_NAME.get((entity.displayName || entity.name || '').toLowerCase()) ||
    (node && ROSTER_BY_NAME.get((node.name || '').toLowerCase())) ||
    null);

  const flagText = entity.customBanner ? (entity.flagDescription||'') : node?.flag || evolvedRoster?.flag || entity.flag || entity.flagDescription || roster?.flag || '';
  const name = entity.displayName || entity.name || roster?.name || 'Realm';
  // The fictional 2050 continuation keeps the existing blue-and-white national flag.
  // This also works after a national transformation, without overriding a custom banner.
  const futureIsrael = !entity.customBanner && String(roster?.id || node?.id || entity.rosterId || entity.id).toLowerCase()==='nat_add_081';
  const named = futureIsrael ? '<rect width="36" height="24" fill="#fff"/><path d="M0 4H36M0 20H36" stroke="#0038B8" stroke-width="3"/><path d="M18 7L23 15.7H13Z M18 17L13 8.3H23Z" fill="none" stroke="#0038B8" stroke-width="1.1"/>' : !entity.customBanner && !node && namedFlag(entity);
  const paintedFlag = !named && !entity.customBanner && LATER_FLAG_PATH_BY_NATION_ID[String(roster?.id || (!node && entity.rosterId) || '').toLowerCase()];
  if (paintedFlag) return `<span class="hoe-flag ${size}" title="${name.replace(/"/g, '&quot;')}"><svg viewBox="0 0 36 24" aria-hidden="true"><image href="${A}${paintedFlag}" x="0" y="0" width="36" height="24" preserveAspectRatio="xMidYMid slice"/><rect x=".4" y=".4" width="35.2" height="23.2" fill="none" stroke="#c4a76e" stroke-width=".55"/></svg></span>`;
  const real = named || !entity.customBanner && !node && (stateFlag(entity.historicalRealmId || entity.id) || stateFlag(roster?.id || entity.rosterId) || (!roster && !entity.flagDescription && !entity.flag && (entity.proceduralRealm || entity.historicalRealmId || /^realm_/.test(entity.id)) ? cultureFlag(entity, hashStr(name)) : ''));
  if (real) return `<span class="hoe-flag ${size}" title="${name.replace(/"/g, '&quot;')}"><svg viewBox="0 0 36 24" aria-hidden="true">${real}${clothFinish(hashStr(name))}<rect x=".4" y=".4" width="35.2" height="23.2" fill="none" stroke="#cbb78b" stroke-width=".8"/></svg></span>`;
  const historical = !entity.customBanner && phase6Flag(String(roster?.id || (!node&&entity.rosterId) || '').toLowerCase());
  if(historical) return '<span class="hoe-flag '+size+'" title="'+name.replace(/"/g,'&quot;')+'"><svg viewBox="0 0 36 24" aria-hidden="true">'+historical+clothFinish(hashStr(roster?.id||name))+'<rect x=".4" y=".4" width="35.2" height="23.2" fill="none" stroke="#cbb78b" stroke-width=".8"/></svg></span>';
  const seed = hashStr(name + '|' + flagText);
  const baseCss = colorToCss(entity.color || node?.color || roster?.color, '#7d2024');
  const { bg, fg, acc } = pickPalette(flagText, baseCss, seed);
  const f = (entity.customBanner ? flagText : flagText + ' ' + name).toLowerCase();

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
  } else if (/dragon|\bqing\b|\bming\b|china|chinese|\bhan\b|\btang\b|\bsong\b|wales|welsh/.test(f)) {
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

  if(!entity.customBanner && !/tricolou?r|stripes|saltire|cross|nordic|bicolou?r/.test(flagText.toLowerCase())) charge=detailedCharge(flagText,fg,acc)||charge;
  const border = `<rect x=".5" y=".5" width="35" height="23" fill="none" stroke="rgba(246,227,161,.42)" stroke-width=".9"/>`;
  return `<span class="hoe-flag ${size}" title="${name.replace(/"/g, '&quot;')}"><svg viewBox="0 0 36 24" aria-hidden="true">${field}${charge}${clothFinish(seed)}${border}</svg></span>`;
}

/** Exact Ancient shield-emblem asset path; empty string keeps non-Ancient fallback behavior. */
export function ancientEmblemArt(entity) {
  if (!entity) return '';
  const rosterId = entity.rosterId || (entity.id ? String(entity.id).toUpperCase() : '');
  const path = ANCIENT_EMBLEM_PATH_BY_ROSTER_ID[rosterId];
  return path ? `${A}${path}` : '';
}

/** Painted shield of any nation that has one, of its own age. */
export function nationEmblemArt(entity) {
  if (!entity || entity.customBanner) return '';
  const ancient = !entity.nodeId && ancientEmblemArt(entity); if (ancient) return ancient;
  const node = entity.nodeId ? TRANSFORMATION_BY_ID[entity.nodeId] : null;
  const roster = node ? ROSTER_BY_NAME.get(node.name.toLowerCase()) || ROSTER_BY_ID.get(node.id) : ROSTER_BY_ID.get(entity.rosterId) || ROSTER_BY_ID.get(entity.id) || ROSTER_BY_NAME.get((entity.displayName || entity.name || '').toLowerCase());
  const id = String(roster?.id || (!node && entity.rosterId) || '').toLowerCase();
  const path = LATER_EMBLEM_PATH_BY_NATION_ID[id] || (roster && ANCIENT_EMBLEM_PATH_BY_ROSTER_ID[roster.rosterId]);
  return path ? `${A}${path}` : '';
}

/** Shield emblem artwork; nations without a painted shield keep their procedural identity treatment. */
export function emblemSvg(entity, size = 'sm') {
  if (!entity) return '';
  const fullPath = nationEmblemArt(entity);
  if (!fullPath) return '';
  const path = fullPath.replace(A, '');
  const dimensions = size === 'lg' ? 34 : size === 'md' ? 28 : 22;
  const name = entity.displayName || entity.name || 'Ancient Realm';
  return `<span class="hoe-emblem ${size}" title="${name.replace(/"/g, '&quot;')}" style="display:inline-flex;align-items:center;justify-content:center;width:${dimensions}px;height:${dimensions}px;vertical-align:middle;margin-left:3px"><img src="${A}${path}" alt="" width="${dimensions}" height="${dimensions}" style="display:block;width:100%;height:100%;object-fit:contain"/></span>`;
}

export function portraitArt(gp, civ) {
  if (!gp) return `${A}great_people/vacant.svg`;
  return forgedPortraitFor(gp, civ).src;
}

/* ── Cultural Unit & Ship Recruitment Card Art ── */
/* ── Core Build 0.36 (merge): dedicated illustrated cards for 47 units and 7 ships (Gemini round 3). An exact unit id
 *    gets its own card; every other unit keeps the archetype art chosen below. ── */
const UNIT_CARDS = new Set(["aa_battery", "anti_tank_battalion", "artillery_corps", "assault_walker", "atgm_team", "attack_helicopter", "catapult", "cavalry_division", "chariots", "composite_archers", "crossbowmen", "cuirassiers", "dragoons", "drone_swarm", "engineer_battalion", "field_surgeons", "fighter_wing", "horsemen", "hover_tank", "levy", "longbowmen", "machine_gun_company", "mech_infantry", "medical_corps", "men_at_arms", "militia", "motorised_infantry", "nanite_medics", "orbital_battlestation", "pike_and_shot", "pikemen", "plasma_artillery", "point_defense", "railgun_at", "recon_battalion", "rifle_division", "sam_battery", "shield_projector", "siege_engineers", "sp_artillery", "spearmen", "special_forces", "starfighter_wing", "strategic_bomber", "swordsmen", "trebuchet", "warriors"]);
const SHIP_CARDS = new Set(["battleship", "cog", "laser_frigate", "missile_cruiser", "railgun_cruiser", "submarine", "void_dreadnought"]);
export function shipCardArt(unit) {
  if (unit?.id==='troopship_convoy') return `${A}cards/ships/troopship_convoy.webp`;
  // WO-020 is the later dedicated card delivery. Both naval and recruitment
  // routes must select the same card, before any earlier archetype override.
  if (WO020_SHIP_CARD_IDS.has(unit?.id)) return `${A}cards/ships/${unit.id}.webp`;
  const direct = WO_RUNTIME_UNIT_ART[unit?.id];
  if (direct) return `${A}${direct}`;
  if (SHIP_CARDS.has(unit?.id)) return `${A}cards/ships/${unit.id}.webp`;
  const id = (unit?.id || '').toLowerCase();
  const era = (unit?.era || '').toLowerCase();
  if (/void|orbital|plasma|star|grav|aether|antimatter|battlecruiser_f|solar/.test(id) || era === 'future') return `${A}ships/void_cruiser.webp`;
  if (/carrier|amphib|supercarrier/.test(id)) return `${A}ships/carrier.webp`;
  if (/sub|u_boat|boomer|undersea/.test(id)) return `${A}cards/ships/nuclear_sub.webp`;
  if (/stealth|aegis|missile|modern|corvette|littoral|destroyer_m/.test(id) || era === 'modern') return `${A}ships/destroyer.webp`;
  if (/dreadnought|battleship|battlecruiser|cruiser|destroyer/.test(id)) return `${A}ships/dreadnought.webp`;
  if (/ironclad|monitor|steam|gunboat/.test(id) || era === 'industrial') return `${A}ships/ironclad.webp`;
  if (/galleon|frigate|ship_of_the_line|man_of_war|line|sloop/.test(id)) return `${A}ships/man_of_war.webp`;
  if (/caravel|carrack|explorer|xebec|junk/.test(id) || era === 'renaissance') return `${A}ships/caravel.webp`;
  if (/cog|dhow|longship|hulk|dromon|fuste/.test(id) || era === 'medieval') return `${A}ships/cog.webp`;
  return `${A}ships/trireme.webp`;
}

export function unitCardArt(unit, civ, uniqueUnit) {
  if (unit && uniqueUnit?.national === true) {
    for (const nationId of [civ?.nationId, String(civ?.rosterId || '').toLowerCase()]) {
      const path = `cards/national/${nationId}/${unit.id}.webp`;
      if (NATIONAL_CARD_PATHS.has(path)) return `${A}${path}`;
    }
  }
  if(unit?.id==='med_pod_dropship')return `${A}cards/units/med_pod_dropship.webp`;
  if(unit?.id==='troopship_convoy')return `${A}cards/ships/troopship_convoy.webp`;
  if (!unit) return `${A}units/legionary.webp`;
  // National cards above remain first. Prefer later dedicated WO-020 art
  // over the earlier WO-002/004/005/006 assignments for the same unit.
  if (WO020_UNIT_CARD_IDS.has(unit.id)) return `${A}cards/units/${unit.id}.webp`;
  if (WO020_SHIP_CARD_IDS.has(unit.id)) return `${A}cards/ships/${unit.id}.webp`;
  if (WO_RUNTIME_UNIT_ART[unit.id]) return `${A}${WO_RUNTIME_UNIT_ART[unit.id]}`;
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
  if (/drop|orbital_troop|orbital_drop/.test(id)) return `${A}cards/units/orbital_drop_support.webp`;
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
  // The delivered icon library contains dedicated artwork for every active
  // technology, including Tier II/III and doctrines. The earlier shared-icon
  // rule bypassed 368 delivered images. Only unknown/compatibility nodes use
  // their parent icon or the generic fallback.
  const id = String(tech.id || '').toLowerCase();
  const exact = TECH_ICON_PATH_BY_ID[id];
  if (exact) return `${A}${exact}`;
  const canonical = TECH_BY_ID[id];
  const parent = TECH_ICON_PATH_BY_ID[String(canonical?.tierOf || canonical?.iconOf || tech.tierOf || tech.iconOf || '').toLowerCase()];
  if (canonical && parent) return `${A}${parent.slice(0,parent.lastIndexOf('/')+1)}HOE_ICON_TECH_${id.toUpperCase()}_01.webp`;
  if (parent) return `${A}${parent}`;
  return techSquareArtFallback(tech);
}

export function techSquareArtFallback(tech) {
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
  if(b?.id==='naval_dockyard')return `${A}buildings/shipyard.webp`;
  const direct = WO_RUNTIME_BUILDING_ART[b?.id];
  if (direct) return `${A}${direct}`;
  const s = ((b?.id || '') + ' ' + (b?.name || '')).toLowerCase();
  if (/arcology|dome|biosphere|vertical_farm/.test(s)) return `${A}buildings/arcology.webp`;
  if (/shield|orbital_def/.test(s)) return `${A}buildings/shield_gen.webp`;
  if (/launch|spaceport|orbital/.test(s)) return `${A}buildings/launch_pad.webp`;
  if (/nuclear|reactor|fusion|antimatter/.test(s)) return `${A}buildings/nuclear_plant.webp`;
  // Batch 3 (Phase 10.2, 2026-12-19): the former flat glyph placeholder illustrations for these
  // buildings are replaced by painted cards delivered as buildings/{id}.webp.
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
  if (/quantum/.test(s)) return `${A}buildings/quantum_vault.webp`;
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
    paths: ['Gauls', 'Franks', 'England', 'Germany', 'Russia', 'Maya', 'Iroquois'],
    badges: ['Woodland Home', 'Fast Timber', 'Ambush Tactics'],
  },
  'Mountain People': {
    subtitle: 'Fortress Builders & Highland Warriors',
    imgs: [`${A}units/hoplite.webp`, `${A}buildings/citadel.webp`, `${A}units/legionary.webp`],
    paths: ['Scotland', 'Hittites', 'Persia', 'Tibet', 'Korea', 'Inca', 'Ethiopia'],
    badges: ['Highland Defense', 'Stone & Iron', 'Citadel Lore'],
  },
  'Plains People': {
    subtitle: 'Horse Lords, Breadbaskets & Continental Empires',
    imgs: [`${A}units/horse_archer.webp`, `${A}units/winged_hussar.webp`, `${A}great_people/gp_medieval_plains_m01.webp`],
    paths: ['Rome', 'Italy', 'China', 'Scythians', 'Mongols', 'Kazakhstan'],
    badges: ['Rapid Growth', 'Cavalry Traditions', 'Open Fronts'],
  },
  'Coastal People': {
    subtitle: 'Navigators, Sea-Traders & Maritime Republics',
    imgs: [`${A}ships/trireme.webp`, `${A}buildings/harbor.webp`, `${A}keyart/citadel.webp`],
    paths: ['Greece', 'Byzantium', 'Phoenicia', 'Carthage', 'Spain', 'Japan', 'Hawaii'],
    badges: ['Naval Supremacy', 'Harbor Wealth', 'Overseas Trade'],
  },
  'Desert People': {
    subtitle: 'Oasis Kingdoms, Caravan Routes & Scholars',
    imgs: [`${A}units/nubian_archer.webp`, `${A}units/mamluk.webp`, `${A}great_people/gp_ancient_desert_m01.webp`],
    paths: ['Egypt', 'Kush', 'Babylon', 'Arabia', 'Morocco', 'Mali', 'India'],
    badges: ['Caravan Gold', 'Desert Endurance', 'Ancient Wisdom'],
  },
  'Arctic People': {
    subtitle: 'Hardy Seafarers & Iron-Willed Northerners',
    imgs: [`${A}units/viking.webp`, `${A}great_people/gp_medieval_arctic_m01.webp`, `${A}ships/caravel.webp`],
    paths: ['Vikings', 'Sweden', 'Norway', 'Finland', 'Inuit', 'Siberia'],
    badges: ['Winter Attrition', 'Coastal Raiders', 'Unbroken Will'],
  },
};

export function peoplePreviewImages(peopleName) { return [...(PEOPLE_DOSSIERS[peopleName]?.imgs||[])]; }
/** What is told about a founding people: { subtitle, imgs, paths, badges }. */
export const peopleDossier = name => PEOPLE_DOSSIERS[name] || null;

/* ── Core Build 0.24: Era, City & Army Visual Helpers ── */
export function eraBannerArt(eraId) {
  if (eraId === 'modern' && isEarlyModern()) return `${A}eras/world_wars.webp`;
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

const CITY_BANNER_CULTURES = new Set(['andean','arctic','austronesian_pacific','circumpolar','coastal','desert','east_asian','european','first_nations','greco_roman','mesoamerican','middle_eastern','mountain','nordic','plains','slavic','south_asian','steppe','sub_saharan','woodland']);
const CITY_BANNER_ERAS = new Set(['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']);
export function cityBannerArt(city, territory, eraId = null, culture = null) {
  // The Alpha 1.1 panorama library contains all 8 x 20 x 2 combinations.
  // Older callers without an art culture retain their established fallback.
  const era = eraId === 'world_wars' ? 'industrial' : lookOf(eraId);
  if (CITY_BANNER_ERAS.has(era) && CITY_BANNER_CULTURES.has(culture)) return `${A}city_banners/${era}_${culture}_${territory?.coastal?'coastal':'inland'}.webp`;
  // A modern or space-age city must not show an ancient granary or timber harbor.
  if (eraId && ['medieval','renaissance','industrial','world_wars','modern','future'].includes(eraId)) return eraBannerArt(eraId);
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
    const maxMen = menPerUnitFn && !u.naval ? cnt * menPerUnitFn(uid) : null;
    const curMen = maxMen != null ? Math.round(maxMen * hp) : null;
    const foot = forceBar(curMen ?? `×${cnt}`, hpPct, rk.rank + 1, civ || {}, u.naval ? 'navy' : u.air ? isDroneUnit(u.id) ? 'drones' : 'air' : 'army');
    return `<div class="au-card" title="${label} (×${cnt}${curMen != null ? `, ${curMen.toLocaleString()}/${maxMen.toLocaleString()} men, ${hpPct}% HP` : ''}${rk.rank ? `, ${rk.label}` : ''}${eqW ? `, ${wMeta.name} Gear` : ''})"><img src="${art}" style="${uniquePlateStyle(uid + (uu?.name || ''))}" alt="" loading="lazy">${eqHtml}<span class="au-nm" style="--w:${Math.max(6, ...label.split(/[\s-]+/).map(w => w.length + (w.match(/[mwMW]/g)?.length || 0) * .5))}">${label}</span>${foot}</div>`;
  }).join('') + `</div>`;
}

/* ── Core Build 0.27: Era-Specific 3D Miniature Map Army Sprites ── */
const MAP_ARMY_CACHE = new Map();

export function mapArmyEraTier(eraId) {
  switch (lookOf(eraId)) {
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

// Recognizable period-specific vector flag designs; roster identities, not display-name guesses.
// Uncertain/fictional identities retain the existing heraldic generator.
function phase6Flag(id){
 const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
 const field=c=>rect(0,0,36,24,c);
 const h=(a,b,c)=>rect(0,0,36,8,a)+rect(0,8,36,8,b)+rect(0,16,36,8,c);
 const v=(a,b,c)=>rect(0,0,12,24,a)+rect(12,0,12,24,b)+rect(24,0,12,24,c);
 const cross=(a,b)=>field(a)+rect(10,0,4,24,b)+rect(0,10,36,4,b);
 const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const star=(x,y,r,c)=>'<polygon fill="'+c+'" points="'+Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,k=i%2?r*.382:r;return (x+Math.cos(a)*k).toFixed(2)+','+(y+Math.sin(a)*k).toFixed(2)}).join(' ')+'"/>';
 const jack=field('#17346b')+'<path d="M0 0L36 24M36 0L0 24" stroke="#fff" stroke-width="5"/><path d="M0 0L36 24M36 0L0 24" stroke="#c8102e" stroke-width="1.8"/><path d="M18 0V24M0 12H36" stroke="#fff" stroke-width="8"/><path d="M18 0V24M0 12H36" stroke="#c8102e" stroke-width="4.8"/>';
 switch(id){
 // Added distinct, roster-specific vector designs for previously generic flags.
 case 'nat_industrial_151':return h('#fff','#1d4588','#c72b36'); // imperial tricolor, not a Soviet-era flag by default
 case 'nat_industrial_153':return cross('#006aa7','#fecc00')+'<g transform="scale(.28)">'+field('#c8102e')+'<path d="M0 0L36 24M36 0L0 24" stroke="#ffcc00" stroke-width="9"/><path d="M0 0L36 24M36 0L0 24" stroke="#006aa7" stroke-width="4"/></g>';
 case 'nat_industrial_154':return field('#b22234')+'<g transform="scale(.5)">'+jack+'</g>'+'<path d="M23 10h8v6q-4 6-8 0Z" fill="#fff" stroke="#e5c158"/>'+rect(24,11,6,2,'#b22234')+rect(26.5,13,1,4,'#237346');
 case 'nat_industrial_163':return h('#d42b2b','#efc64a','#17498a')+rect(0,14.4,36,4.8,'#fff')+rect(0,19.2,36,4.8,'#171717')+rect(0,0,36,4.8,'#d42b2b')+rect(0,4.8,36,4.8,'#efc64a')+rect(0,9.6,36,4.8,'#17498a');
 case 'nat_add_007':return field('#ba1832')+rect(10,0,6,24,'#fff')+rect(0,9,36,6,'#fff')+rect(11.5,0,3,24,'#20366e')+rect(0,10.5,36,3,'#20366e');
 case 'nat_add_008':return field('#02529c')+rect(10,0,6,24,'#fff')+rect(0,9,36,6,'#fff')+rect(11.5,0,3,24,'#dc1e35')+rect(0,10.5,36,3,'#dc1e35');
 case 'nat_add_020':return rect(0,0,36,12,'#fff')+rect(0,12,36,12,'#d52b1e')+rect(0,0,12,12,'#0039a6')+star(6,6,4,'#fff');
 case 'nat_add_035':return v('#111','#fdda24','#ef3340');
 case 'nat_add_037':return v('#009246','#fff','#ce2b37');
 case 'nat_add_038':return field('#a51931')+rect(0,4,36,16,'#fff')+rect(0,8,36,8,'#2d2a4a');
 case 'nat_add_039':return rect(0,0,36,12,'#0057b7')+rect(0,12,36,12,'#ffd700');
 case 'nat_add_049':return field('#fff')+rect(0,3,36,2,'#0038b8')+rect(0,19,36,2,'#0038b8')+'<path d="M18 7L22.33 14.5H13.67ZM18 17L13.67 9.5H22.33Z" stroke="#0038b8" stroke-width="1.1" fill="none"/>';
 case 'nat_add_050':return field('#01411c')+rect(0,0,9,24,'#fff')+circle(22,12,6.7,'#fff')+circle(24,10,5.5,'#01411c')+star(27,7.5,2.4,'#fff');
 case 'nat_add_064':return rect(0,0,36,12,'#ce1126')+rect(0,12,36,12,'#fff');
 case 'nat_add_078':return field('#da251d')+star(18,12,7,'#ffff00');
 case 'nat_add_079':return v('#008753','#fff','#008753');
 case 'nat_add_080':return v('#169b62','#fff','#ff883e');
 case 'nat_modern_210':return h('#216c45','#fff','#276491')+'<path d="M18 4L13 11H16L11 16H17V20H19V16H25L20 11H23Z" fill="#216c45" stroke="#fff" stroke-width=".4"/>';
 case 'nat_modern_181':return h('#fff','#174794','#c72b36');
 case 'nat_modern_182':return jack;
 case 'nat_industrial_152':return jack;
 case 'nat_modern_184':return field('#ba1832')+rect(10,0,6,24,'#fff')+rect(0,9,36,6,'#fff')+rect(11.5,0,3,24,'#20366e')+rect(0,10.5,36,3,'#20366e');
 case 'nat_modern_185':case 'nat_industrial_155':return cross('#fff','#17468b');
 case 'nat_modern_186':return v('#c8102e','#fff','#c8102e');
 case 'nat_modern_187':case 'nat_industrial_157':return field('#d52b1e')+rect(15,5,6,14,'#fff')+rect(11,9,14,6,'#fff');
 case 'nat_modern_192':return h('#161616','#d4212d','#f4c329');
 case 'nat_modern_193':case 'nat_industrial_177':return field('#de2910')+star(7,6,4,'#ffde00')+[[13,2],[15,5],[15,9],[13,12]].map(([x,y])=>star(x,y,1.35,'#ffde00')).join('');
 case 'nat_modern_195':case 'nat_industrial_165':return h('#74acdf','#fff','#74acdf')+circle(18,12,2.1,'#e8b52e');
 case 'nat_modern_196':return h('#ff9933','#fff','#138808')+circle(18,12,3.2,'#152b72')+circle(18,12,2.6,'#fff')+Array.from({length:24},(_,i)=>{const a=i*Math.PI/12;return '<path d="M18 12L'+(18+2.6*Math.cos(a))+' '+(12+2.6*Math.sin(a))+'" stroke="#152b72" stroke-width=".22"/>'}).join('');
 case 'nat_modern_199':return h('#007a3d','#fff','#111')+rect(0,0,9,24,'#ce1126');
 case 'nat_modern_201':case 'nat_industrial_171':return field('#fff')+circle(18,12,6.5,'#bc002d');
 case 'nat_modern_204':case 'nat_industrial_174':return h('#ae1c28','#fff','#21468b');
 case 'nat_modern_206':case 'nat_industrial_176':return v('#183b80','#fff','#ce2434');
 case 'nat_modern_208':case 'nat_industrial_179':return cross('#006aa7','#fecc00');
 case 'nat_modern_209':case 'nat_industrial_164':return rect(0,0,36,12,'#fff')+rect(0,12,36,12,'#dc143c');
 case 'nat_modern_191':case 'nat_industrial_161':{const stripes=Array.from({length:13},(_,i)=>rect(0,i*24/13,36,24/13,i%2?'#fff':'#b22234')).join('');const rows=id==='nat_modern_191'?9:8;return stripes+rect(0,0,15,24*7/13,'#3c3b6e')+Array.from({length:rows},(_,r)=>Array.from({length:rows===8?6:r%2?5:6},(_,c)=>star(1.25+c*2.5+(rows===9&&r%2?1.25:0),.8+r*(11.6/(rows-1)),.48,'#fff')).join('')).join('');}
 case 'nat_industrial_162':return h('#141414','#fff','#c52230');
 case 'nat_industrial_166':return field('#e30a17')+circle(14,12,6.2,'#fff')+circle(16,12,4.9,'#e30a17')+star(23,12,3,'#fff');

 case 'nat_modern_183':return field('#fff')+rect(0,0,9,24,'#d80621')+rect(27,0,9,24,'#d80621')+'<path fill="#d80621" d="M18 3l2 5 2-1-1 5 4-2 1 3 2 1-6 4 1 2-4-1v3h-2v-3l-4 1 1-2-6-4 2-1 1-3 4 2-1-5 2 1z"/>';
 case 'nat_industrial_158':return v('#c8102e','#fff','#c8102e');
 case 'nat_industrial_156':return v('#008c45','#fff','#cd212a')+rect(15,8,6,8,'#d21f35')+rect(17,8,2,8,'#fff')+rect(15,11,6,2,'#fff');
 case 'nat_industrial_159':case 'nat_modern_188':return h('#239f40','#fff','#da0000')+circle(18,12,2.1,id==='nat_modern_188'?'#da0000':'#d4a32c');
 case 'nat_industrial_160':case 'nat_modern_189':return field('#182e53')+'<path d="M3 2L29 12H13L32 22H3Z" fill="#dc143c" stroke="#003893" stroke-width="1.6"/>'+circle(9,9,2.4,'#fff')+circle(10,7.8,2,'#dc143c')+star(10,18,3,'#fff');
 case 'nat_modern_190':return h('#078930','#fcdd09','#da121a')+circle(18,12,6,'#0f47af')+star(18,12,4.5,'#fcdd09');
 case 'nat_modern_194':return field('#00afca')+circle(20,10,4,'#fec50c')+'<path d="M11 15Q20 20 29 15L20 19Z" fill="#fec50c"/>'+rect(3,2,1.8,20,'#fec50c');
 case 'nat_industrial_167':return field('#176b42')+circle(18,12,8,'#fff')+circle(20,12,6.2,'#176b42')+[[19,8],[23,12],[19,16]].map(([x,y])=>star(x,y,1.5,'#fff')).join('');
 case 'nat_modern_198':return h('#ce1126','#fff','#111')+'<path d="M12 10L18 12L24 10L22 16H14Z" fill="#c6a34f"/>';
 case 'nat_modern_200':return field('#c1272d')+'<path d="M18 5L22 17L12 9H24L14 17Z" fill="none" stroke="#006233" stroke-width="1.3"/>';
 case 'nat_modern_202':return field('#fff')+circle(18,12,5,'#cd2e3a')+'<path d="M13 12a5 5 0 0 0 10 0a2.5 2.5 0 0 0-5 0a2.5 2.5 0 0 1-5 0Z" fill="#0047a0"/>'+[[7,5,-45],[29,5,45],[7,19,45],[29,19,-45]].map(([x,y,a],i)=>'<g transform="translate('+x+' '+y+') rotate('+a+')">'+[-2,0,2].map((v,j)=>j===1&&i!==0?rect(-3,v,2.5,1,'#111')+rect(.5,v,2.5,1,'#111'):rect(-3,v,6,1,'#111')).join('')+'</g>').join('');
 case 'nat_industrial_172':case 'nat_modern_203':return field('#aa151b')+rect(0,6,36,12,'#f1bf00')+rect(9,9,3,6,'#aa151b');
 case 'nat_industrial_173':return field('#da291c')+rect(0,0,14.4,24,'#006600')+circle(14.4,12,4,'#ffdf00')+rect(13,9,3,6,'#fff');
 case 'nat_industrial_175':case 'nat_modern_205':return field('#012169')+'<g transform="scale(.5)">'+jack+'</g>'+[[9,18,3],[26,5,2],[22,12,1.8],[30,11,2],[26,19,2],[29,15,1]].map(([x,y,r])=>star(x,y,r,'#fff')).join('');
 case 'nat_industrial_178':case 'nat_modern_207':return field('#009739')+'<path d="M18 3L33 12L18 21L3 12Z" fill="#ffdf00"/>'+circle(18,12,5.5,id==='nat_modern_207'?'#002776':'#176b42')+(id==='nat_modern_207'?'<path d="M13 10Q19 9 23 14" fill="none" stroke="#fff" stroke-width="1.5"/>':'<path d="M14 10L15 13H21L22 10L19 11L18 8L17 11Z" fill="#ffdf00"/>');
 case 'nat_industrial_180':return field('#563c78')+rect(0,11,36,2,'#fff')+[5,12,24,31].map(x=>rect(x-2,8,4,8,'#fff')).join('')+'<path d="M18 4L23 13H20L23 17H13L16 13H13Z" fill="#fff"/>';
 case 'offshoot_009':return h('#111','#fff','#ce2028');
 case 'offshoot_014':return field('#fcd116')+rect(0,12,36,6,'#003893')+rect(0,18,36,6,'#ce1126');
 default:return '';
 }
}

/** A picture path that also holds inside a style variable: those are read from the stylesheet's folder, not the page's. */
export const artUrl = p => { try { return new URL(p, document.baseURI).href; } catch { return p; } };
