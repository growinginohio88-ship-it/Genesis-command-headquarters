import { phase102Resource } from './phase102_art.js';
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
  wood: [`<path class="ink" d="M2 5L13 2Q19 3 19 8L8 17Q2 18 2 12Z"/><ellipse class="cut" cx="6" cy="12" rx="3.8" ry="5"/><ellipse class="line thin" cx="6" cy="12" rx="2" ry="3"/><path class="cut" d="M10 7l7-3M11 10l7-4"/>`, '#d9a066'],
  stone: [`<path class="ink" d="M1 16L4 6L11 2L18 8L17 17z"/><path class="cut" d="M4 6L11 9L18 8M11 9L9 17"/>`, '#c6ccd4'],
  gold: [`<circle class="ink" cx="10" cy="10" r="8"/><circle class="cut" cx="10" cy="10" r="5.2"/><path class="ink" d="M10 6.4L11.2 9L14 9.2L11.9 11L12.6 13.8L10 12.3L7.4 13.8L8.1 11L6 9.2L8.8 9z"/>`, '#f5cf5a'],
  influence: [`<path class="ink" d="M2 5l5 4 3-7 3 7 5-4-2 10H4zM4 16h12v3H4z"/><circle class="cut" cx="10" cy="12" r="1.5"/>`, '#c9b6ff'],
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
  const art=phase102Resource(id);
  if(art)return '<img class="gi gi-res phase104-resource" src="'+art+'" alt="" style="display:inline-block;width:1.35em;height:1.35em;object-fit:contain;vertical-align:middle">';
  defs();
  const r = RES_GLYPH[id]; if (!r) return '';
  return NS('gi-res', '0 0 32 32', `<circle cx="16" cy="16" r="15" fill="url(#gi-gold)"/><circle cx="16" cy="16" r="13.2" fill="url(#gi-navy)"/><circle cx="16" cy="16" r="12.7" fill="none" stroke="${r[1]}" stroke-opacity=".55"/><path d="M5 13A12 12 0 0 1 25 7" fill="none" stroke="#fff" stroke-opacity=".24" stroke-width="1.2"/><g style="--ink:${r[1]}">${glyphBox(r[0], 4.8, 4.8, 1.12)}</g>`, id);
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
const DIPLOMACY_LABEL = {
  peace: 'Peace', war: 'War', denounce: 'Denounce', trade: 'Trade', maps: 'Map exchange',
  intel: 'Intelligence', alliance: 'Alliance', gift: 'Gold gift', marriage: 'Royal marriage',
  recon: 'Spy Network', steal_tech: 'Steal Technology', sabotage: 'Sabotage',
  incite_rebels: 'Fund Insurgents', sponsor_privateers: 'Sponsor Privateers',
  end_trade: 'End Trade', break_alliance: 'Break Alliance', end_intel: 'End Intelligence Sharing',
};
const DIPLOMACY_ASSET = {
  trade: 'dip_trade.svg', alliance: 'dip_alliance.svg', marriage: 'dip_marriage.svg',
  recon: 'dip_recon.svg', steal_tech: 'dip_steal_tech.svg', sabotage: 'dip_sabotage.svg',
  incite_rebels: 'dip_incite_rebels.svg', sponsor_privateers: 'dip_sponsor_privateers.svg',
  end_trade: 'dip_end_trade.svg', break_alliance: 'dip_break_alliance.svg', end_intel: 'dip_end_intel.svg',
};
const GLYPH_DIR = './src/assets/glyphs/';
const assetGlyph = (file, label, className, size) => {
  const href = `${GLYPH_DIR}${file}`;
  return `<svg class="gi ${className}" viewBox="0 0 40 40" role="img" aria-label="${label}" focusable="false" style="display:inline-block;width:${size}px;height:${size}px;vertical-align:-3px;flex:0 0 auto"><image href="${href}" x=".7" y="1.2" width="40" height="40" opacity=".7" style="filter:brightness(0)"/><image href="${href}" x="0" y="0" width="40" height="40"/></svg>`;
};
export const dipIcon = (key) => {
  const label = DIPLOMACY_LABEL[key] || 'Diplomacy';
  if(['gift','war','peace','maps','intel','denounce','fabricate_claim','renounce_claims'].includes(key))return '<img class="gi gi-dip phase104-dip-art" src="./src/assets/phase104/diplomacy_action_'+key+'.webp" alt="" style="width:1.65em;height:1.65em;object-fit:contain;vertical-align:middle">';
  if (DIPLOMACY_ASSET[key]) return assetGlyph(DIPLOMACY_ASSET[key], label, 'gi-dip', 16);
  const glyph = DIPLOMACY_GLYPH[key];
  if (!glyph) return '';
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
const GOVERNMENT_GLYPH_IDS = new Set([
  'tribal_council','tribal_despotism','tribal_horde','chiefdom','theocracy','city_state',
  'despotic_empire','monarchy','republic','absolute_monarchy','constitutional_monarchy',
  'democratic_republic','vanguard_state','military_junta','corporate_directorate',
  'planetary_hegemony','synth_collective','feudal_monarchy',
]);
export const govIcon = (governmentId) => {
  const id = String(governmentId || '').toLowerCase();
  if (!GOVERNMENT_GLYPH_IDS.has(id)) return '';
  const label = id.replaceAll('_', ' ');
  return assetGlyph(`gov_${id}.svg`, label, 'gi-gov', 17);
};

/* ---------- navigation icons (Core Build 0.15): one drawn set for the bottom bar, replacing the emoji ---------- */
const NAV_GLYPH = {
  realm: '<path d="M3 24h26v4H3zM6 20h20l2-13-8 5-4-8-4 8-8-5z"/><circle cx="16" cy="17" r="2"/><path d="M8 24v-4m16 4v-4"/>',
  cities: '<path d="M2 28h28M4 25h24M6 12h20L16 4zM8 15v10m5-10v10m6-10v10m5-10v10M4 15h24"/><circle cx="16" cy="10" r="1"/>',
  military: '<path d="M16 3 27 7v10c0 6-6 10-11 13C11 27 5 23 5 17V7z"/><path d="M9 9 23 23m0-14L9 23M7 12l5-5m8 0 5 5M7 20l5 5m8 0 5-5"/>',
  research: '<path d="M16 8C10 4 5 5 3 7v18c5-2 9-1 13 2 4-3 8-4 13-2V7c-2-2-7-3-13 1zm0 0v19M6 11l6 2m-6 4 6 2m8-6 6-2m-6 8 6-2"/>',
  diplomacy: '<path d="M2 12 8 6l6 3 4-1 6-2 6 6-5 9-7 5-5-2-4-5-4-1zM8 6l-3 12M24 6l3 12M14 9l-4 7 3 2 5-4 7 7M11 21l3-3m0 6 3-3m0 5 3-3"/>',
  news: '<path d="M5 6H25V26H8Q5 26 5 23z"/><path d="M25 11H28V23Q28 26 25 26"/><path d="M9 11H21M9 15H21M9 19H16"/>',
  menu: '<path d="M5 9H27M5 16H27M5 23H27"/>',
};
const ANCIENT_NAV={realm:'<path d="M5 26h22M7 22h18M9 18h14M12 14h8M14 10h4M16 4v6"/>',cities:'<path d="M4 26h24M6 26V16h7v10M15 26V10h11v16M18 14h5m-5 4h5"/>',military:'<path d="M5 26 23 8m-4-5 10 1-1 10-5-6zM8 8l8 18M5 7l6-2"/>',research:'<path d="M5 3h22v26H5zM9 8l7 3-7 3m10-6 4 3-4 3M9 19l7 3-7 3m10-6 4 3-4 3"/>',diplomacy:'<path d="M4 9l7 5-7 5zM28 9l-7 5 7 5zM12 14h8M12 22h8"/>'};
const IRON_NAV={realm:'<path d="M16 8v18M5 13l11 6 11-6M5 13l2-7 9 8 9-8 2 7M12 26h8"/>',military:'<path d="M7 4h18v15L16 25 7 19zM16 4v24M10 10h12M10 15h12"/>'};
const ERA_NAV={
 bronze:{realm:'<path d="M7 6h18v20H7zM12 6v20m8-20v20M7 12h18M7 20h18"/><circle cx="16" cy="16" r="3"/>',cities:'<path d="M3 27h26M6 23h20M9 23V13h14v10M7 13 16 4l9 9M13 15v8m6-8v8"/>',military:'<circle cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="5"/><path d="M16 4v7m0 10v7M4 16h7m10 0h7"/>',research:'<path d="M6 4h20v24H6zM10 9h12m-12 5h12m-12 5h12m-12 5h7"/>',diplomacy:'<path d="M4 12 16 5l12 7-12 7zM4 21l12 7 12-7M16 19v9"/>'},
 medieval:{realm:'<path d="M5 8l5 5 6-9 6 9 5-5-2 16H7zM7 27h18"/><circle cx="16" cy="19" r="2"/>',cities:'<path d="M4 28V8h6v5h3V8h6v5h3V8h6v20H4zM13 28V21q3-6 6 0v7"/>',military:'<path d="M5 4h22v14Q16 30 5 18zM16 4v23M5 13h22"/>',research:'<path d="M4 7q7-5 12 1 5-6 12-1v18q-7-4-12 1-5-5-12-1zM16 8v18M8 12h5m6 0h5m-16 5h5m6 0h5"/>',diplomacy:'<path d="M8 3h16v19l-8 7-8-7zM12 9h8m-8 5h8"/><circle cx="16" cy="22" r="3"/>'},
 renaissance:{realm:'<path d="M5 24h22v4H5zM7 20h18l3-13-8 5-4-8-4 8-8-5z"/><circle cx="16" cy="17" r="2"/>',cities:'<path d="M3 28h26M6 24h20M10 24V13h12v11M8 13q8-15 16 0M16 2v3M13 16v8m6-8v8"/>',military:'<path d="M6 27 25 8m-6-5 10 1-1 10-5-6zM7 8l18 19M3 4l9 2-3 7z"/>',research:'<circle cx="16" cy="16" r="10"/><path d="M3 16h26M16 3v26M7 7l18 18M25 7 7 25"/>',diplomacy:'<path d="M7 4h18v19H7zM11 9h10m-10 5h10"/><circle cx="21" cy="22" r="6"/>'},
 industrial:{realm:'<path d="M3 13h26L16 4zM5 27h22M7 15v10m6-10v10m6-10v10m6-10v10"/>',cities:'<path d="M3 27V14l8 4v-7l8 5V8h5v19zM7 22h3m5 0h3m4 0h3M19 8V3h5v5"/>',military:'<path d="M4 9h24v15H4zM8 13h16M8 20h16M12 9V5h8v4"/>',research:'<path d="M12 4h8M14 4v10L6 27h20l-8-13V4M10 21h12"/><circle cx="16" cy="24" r="1"/>',diplomacy:'<path d="M4 8h24v18H4zM8 12h16M8 17h16M8 22h9"/>'},
 modern:{realm:'<path d="M3 12h26L16 4zM5 28h22M8 15v10m8-10v10m8-10v10"/>',cities:'<path d="M3 28V12h8v16M11 28V4h10v24M21 28V10h8v18M15 9h2m-2 5h2m-2 5h2m-2 5h2"/>',military:'<path d="M3 7h26v18H3zM3 7l26 18M29 7 3 25"/>',research:'<circle cx="16" cy="16" r="3"/><ellipse cx="16" cy="16" rx="13" ry="5"/><ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(60 16 16)"/><ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(120 16 16)"/>',diplomacy:'<circle cx="16" cy="16" r="12"/><path d="M4 16h24M16 4v24M16 4q-12 12 0 24M16 4q12 12 0 24"/>'},
 future:{realm:'<path d="M16 3l12 7v12l-12 7-12-7V10zM16 9l6 7-6 7-6-7z"/>',cities:'<path d="M3 28h26M5 28V15l5-5v18M12 28V6l4-4 4 4v22M22 28V12l5 5v11M16 8v13"/>',military:'<path d="M16 3l12 9-4 13-8 4-8-4-4-13zM8 12l8 9 8-9M16 6v9"/>',research:'<path d="M16 3l12 7v12l-12 7-12-7V10zM4 10l12 6 12-6M16 16v13M16 3v13"/><circle cx="16" cy="16" r="3"/>',diplomacy:'<circle cx="16" cy="16" r="5"/><circle cx="5" cy="6" r="3"/><circle cx="27" cy="6" r="3"/><circle cx="16" cy="28" r="3"/><path d="M8 8l4 5m8 0 4-5m-8 13v4"/>'}
};
export const navIcon = (k,era) => `<svg class="navi" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${(era==='ancient'?ANCIENT_NAV[k]:era==='iron'?IRON_NAV[k]:ERA_NAV[era]?.[k])||NAV_GLYPH[k] || ''}</svg>`;
