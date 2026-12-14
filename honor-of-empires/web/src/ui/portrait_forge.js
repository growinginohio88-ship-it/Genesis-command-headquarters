/** Painted Great People resolver; unit/tech/building plate styling is retained. */
import { portraitGroup, portraitDescriptor, paintingPresentation } from '../data/portrait_library.js';
export { paintingPresentation };
export const cultureGroupFor = portraitGroup;
export const forgedPortraitFor = portraitDescriptor;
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
