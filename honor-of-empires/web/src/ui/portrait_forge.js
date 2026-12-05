/**
 * Honor of Empires — Build 3.0 Cultural Portrait Forge & Unique Plate Compositor
 *  - 6 Culture Groups × 16 Painted Faces (96 new portraits) × 8 visual/era lighting & mirror variants
 *    = 128 presentation variants per culture group; not 768 distinct people.
 *  - Deterministic per-entity unique plate styling so no two units, techs, or buildings render identically.
 */

const CULTURE_GROUPS = ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic'];

// ART-WO-025: painterly historical reconstructions. Names match the live roster
// or its cultural name pools, not generated names or dynamic Great Person IDs.
const NAMED_PORTRAITS = new Map([
  ["Wu Ding", "gp01_wu_ding_512x683.webp"],
  ["Fu Hao", "gp02_fu_hao_512x683.webp"],
  ["Chandragupta", "gp03_chandragupta_maurya_512x683.webp"],
  ["Ashoka", "gp04_ashoka_512x683.webp"],
  ["Pericles", "gp05_pericles_512x683.webp"],
  ["Songtsen Gampo", "gp06_songtsen_gampo_512x683.webp"],
  ["Lalibela", "gp07_lalibela_512x683.webp"],
  ["Ulugh Beg", "gp08_ulugh_beg_512x683.webp"],
  ["Al-Khwarizmi", "gp09_al_khwarizmi_512x683.webp"],
  ["Ibn Khaldun", "gp10_ibn_khaldun_512x683.webp"],
  ["Justinian I", "gp11_justinian_i_512x683.webp"],
  ["Nicolaus Copernicus", "gp12_nicolaus_copernicus_512x683.webp"],
  ["Cardinal Richelieu", "gp13_cardinal_richelieu_512x683.webp"],
  ["Marie Curie", "gp14_marie_curie_512x683.webp"],
  ["Maryam Mirzakhani", "gp15_maryam_mirzakhani_512x683.webp"],
  ["Yang Liwei", "gp16_yang_liwei_512x683.webp"],
  ["Chandragupta Maurya", "gp03_chandragupta_maurya_512x683.webp"],
]);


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
 * 17 generic faces per culture, plus distinct named historical portraits. Lighting variants do not create new identities.
 */
export const NAMED_WO025_PORTRAITS=Object.freeze({
  "wu_ding": "gp01_wu_ding_512x683.webp",
  "fu_hao": "gp02_fu_hao_512x683.webp",
  "chandragupta_maurya": "gp03_chandragupta_maurya_512x683.webp",
  "ashoka": "gp04_ashoka_512x683.webp",
  "pericles": "gp05_pericles_512x683.webp",
  "songtsen_gampo": "gp06_songtsen_gampo_512x683.webp",
  "lalibela": "gp07_lalibela_512x683.webp",
  "ulugh_beg": "gp08_ulugh_beg_512x683.webp",
  "al_khwarizmi": "gp09_al_khwarizmi_512x683.webp",
  "ibn_khaldun": "gp10_ibn_khaldun_512x683.webp",
  "justinian_i": "gp11_justinian_i_512x683.webp",
  "nicolaus_copernicus": "gp12_nicolaus_copernicus_512x683.webp",
  "cardinal_richelieu": "gp13_cardinal_richelieu_512x683.webp",
  "marie_curie": "gp14_marie_curie_512x683.webp",
  "maryam_mirzakhani": "gp15_maryam_mirzakhani_512x683.webp",
  "yang_liwei": "gp16_yang_liwei_512x683.webp"
});
export function namedPortraitFor(gp){
  const key=String(gp?.name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
  const aliases={al_khwarizmi:'al_khwarizmi',al_khwarismi:'al_khwarizmi',copernicus:'nicolaus_copernicus',richelieu:'cardinal_richelieu',justinian:'justinian_i',songtsen_gampo:'songtsen_gampo'};
  const file=NAMED_WO025_PORTRAITS[aliases[key]||key];
  return file?'./src/assets/portraits/'+file:null;
}
export function forgedPortraitFor(gp, civ) {
  const group = cultureGroupFor(gp, civ);
  const named = gp?.historical === true && (NAMED_PORTRAITS.get(gp.name) || namedPortraitFor(gp)?.split('/').pop());
  if (named) return { src: `./src/assets/portraits/${named}`, group, faceIdx: 0, variant: 0, uniqueIndex: 137 + Number(named.slice(2,4)), style: '', named: true };

  const key = `${gp?.id || ''}|${gp?.name || ''}|${gp?.role || ''}|${group}`;
  const h = hash32(key);
  const faceIdx = (h % 17) + 1;
  const variant = (h >>> 4) % 8;
  const pad = String(faceIdx).padStart(2, '0');
  const src = faceIdx === 17
    ? `./src/assets/portraits/wo002_${group}.webp`
    : `./src/assets/portraits/${group}_${pad}.webp`;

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
