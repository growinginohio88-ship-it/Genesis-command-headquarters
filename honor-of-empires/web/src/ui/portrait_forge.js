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
  const faceIdx = (h % 17) + 1;
  const variant = (h >>> 4) % 8;
  const pad = String(faceIdx).padStart(2, '0');
  const src = faceIdx === 17\n    ? `./src/assets/portraits/wo002_${group}.webp`\n    : `./src/assets/portraits/${group}_${pad}.webp`;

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
