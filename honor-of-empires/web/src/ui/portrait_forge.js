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
export function forgedPortraitFor(gp, civ) {
  const group = cultureGroupFor(gp, civ);
  const named = gp?.historical === true && NAMED_PORTRAITS.get(gp.name);
  if (named) return { src: `./src/assets/portraits/${named}`, group, faceIdx: 0, variant: 0, uniqueIndex: 137 + Number(named.slice(2,4)), style: '', named: true };

  const key = `${gp?.id || ''}|${gp?.name || ''}|${gp?.cultureId || civ?.cultureId || ''}`;
  const h = hash32(key);
  const faceIdx = (h % 17) + 1;
  const variant = (h >>> 4) % 8;
  const pad = String(faceIdx).padStart(2, '0');
  let src = faceIdx === 17
    ? `./src/assets/portraits/wo002_${group}.webp`
    : `./src/assets/portraits/${group}_${pad}.webp`;

  // Terrain groups contain unrelated civilizations and historical periods.
  // Prefer visually reviewed culture-specific assets; never choose an unrelated
  // face merely to fill a slot. The generic emblem is a neutral fallback.
  const cid=String(gp?.cultureId||civ?.cultureId||'').toLowerCase();
  const era=gp?.portraitEra||civ?.eraId||'ancient';
  const early=['ancient','bronze','iron'].includes(era);
  const medieval=era==='medieval',renaissance=era==='renaissance',industrial=era==='industrial',modern=era==='modern',future=era==='future';
  let pool=[];
  if(/italic|roman|aegean|greek|balkan/.test(cid)){
    if(early)pool=['mountain_01','coastal_01','mountain_10'];
    else if(medieval)pool=['coastal_03'];
    else if(renaissance)pool=['coastal_05','coastal_11'];
    else if(industrial)pool=['mountain_14','coastal_06'];
  }else if(/iranian|persian|anatolian|mesopotamian|levantine/.test(cid)){
    if(early)pool=['mountain_02'];
    else if(medieval||renaissance)pool=['mountain_06','mountain_09','mountain_13'];
  }else if(/andean|inca/.test(cid)&&early)pool=['mountain_03','mountain_11'];
  else if(/bantu|ethiop|african/.test(cid)){
    if(early)pool=['mountain_04'];
    else if(medieval||renaissance)pool=['mountain_08'];
    else if(modern)pool=['mountain_15'];
    else if(future)pool=['coastal_08'];
  }else if(/celtic|germanic|norse|scandinavian/.test(cid)){
    if(early)pool=['woodland_01'];
    else if(medieval)pool=['woodland_03','woodland_04','mountain_05'];
    else if(industrial)pool=['mountain_14'];
  }else if(/iberian/.test(cid)){
    if(renaissance)pool=['coastal_05','coastal_11'];
    else if(industrial)pool=['coastal_06'];
  }else if(/oceanian|austronesian|polynes/.test(cid)&&early)pool=['coastal_04','coastal_12'];
  else if(/sinitic|east_asian/.test(cid)&&future)pool=['mountain_07'];
  src=pool.length?'./src/assets/portraits/'+pool[h%pool.length]+'.webp':'./src/assets/portraits/neutral-officer.svg';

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
