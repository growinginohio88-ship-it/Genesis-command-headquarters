/* Core Build 0.32: Map Asset Package — embossed SVG emblems for the zoomed-out strategic view. */
// Generates crisp, embossed SVG map emblems for Honor of Empires
// Supports dynamic faction colors, diplomatic stances, and bitmap caching for Canvas2D

const EMBLEM_CACHE = new Map();

export const DIPLO_PALETTES = {
  player:  { fill: '#1e4d8c', trim: '#e6c26e', glow: 'rgba(230, 194, 110, 0.45)' },
  ally:    { fill: '#1f6f4a', trim: '#b7e4c7', glow: 'rgba(45, 180, 110, 0.35)' },
  neutral: { fill: '#5c5a54', trim: '#d4cfc2', glow: 'rgba(0, 0, 0, 0.35)' },
  enemy:   { fill: '#8c1d1d', trim: '#f0b86c', glow: 'rgba(220, 40, 40, 0.45)' }
};

function wrapSvg(inner, size = 64) {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="metalGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f7e3a1"/>
          <stop offset="50%" stop-color="#c99b3b"/>
          <stop offset="100%" stop-color="#7a5718"/>
        </linearGradient>
        <linearGradient id="metalSteel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#eef2f5"/>
          <stop offset="50%" stop-color="#9aa4ad"/>
          <stop offset="100%" stop-color="#4d555e"/>
        </linearGradient>
        <filter id="drop" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.65"/>
        </filter>
      </defs>
      <g filter="url(#drop)">${inner}</g>
    </svg>`.trim();
}

const TEMPLATES = {
  city_capital: (c) => `
    <path d="M8 18 L18 18 L18 44 L13 39 L8 44 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="1.5"/>
    <path d="M46 18 L56 18 L56 44 L51 39 L46 44 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="1.5"/>
    <path d="M21 15 L24 7 L29 12 L32 5 L35 12 L40 7 L43 15 Z" fill="url(#metalGold)" stroke="#3d2b07" stroke-width="1.2"/>
    <path d="M16 15 H48 V35 C48 47 32 56 32 56 C32 56 16 47 16 35 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="3"/>
    <path d="M23 41 V27 H26 V30 H29 V25 H35 V30 H38 V27 H41 V41 Z" fill="${c.trim}" stroke="#1a140a" stroke-width="1"/>
    <rect x="30" y="34" width="4" height="7" rx="2" fill="#1a140a"/>
  `,
  city_standard: (c) => `
    <path d="M15 14 H49 V34 C49 46 32 55 32 55 C32 55 15 46 15 34 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="2.5"/>
    <path d="M22 40 V26 H26 V29 H30 V26 H34 V29 H38 V26 H42 V40 Z" fill="${c.trim}" stroke="#1a140a" stroke-width="1"/>
    <rect x="30" y="34" width="4" height="6" rx="1.5" fill="#1a140a"/>
  `,
  city_outpost: (c) => `
    <circle cx="32" cy="32" r="19" fill="${c.fill}" stroke="url(#metalSteel)" stroke-width="2.5"/>
    <path d="M25 41 V26 L32 20 L39 26 V41 Z" fill="${c.trim}" stroke="#1a140a" stroke-width="1.2"/>
    <rect x="30" y="33" width="4" height="8" fill="#1a140a"/>
  `,
  army_small: (c) => `
    <path d="M22 14 H42 V38 L32 48 L22 38 Z" fill="${c.fill}" stroke="url(#metalSteel)" stroke-width="2.2"/>
    <path d="M32 19 L35 25 H33.5 V36 H36 V38.5 H33.5 V42 H30.5 V38.5 H28 V36 H30.5 V25 H29 Z" fill="url(#metalSteel)" stroke="#111" stroke-width="0.8"/>
    <circle cx="32" cy="54" r="3" fill="${c.trim}" stroke="#111" stroke-width="1"/>
  `,
  army_medium: (c) => `
    <path d="M16 12 H48 V32 C48 43 32 51 32 51 C32 51 16 43 16 32 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="2.5"/>
    <g stroke="#111" stroke-width="1" fill="url(#metalSteel)">
      <path d="M22 20 L42 40 L40 42 L20 22 Z"/>
      <path d="M42 20 L22 40 L24 42 L44 22 Z"/>
    </g>
    <circle cx="27" cy="56" r="3" fill="${c.trim}" stroke="#111" stroke-width="1"/>
    <circle cx="37" cy="56" r="3" fill="${c.trim}" stroke="#111" stroke-width="1"/>
  `,
  army_large: (c) => `
    <path d="M7 14 L15 14 L15 41 L11 36 L7 41 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="1.5"/>
    <path d="M49 14 L57 14 L57 41 L53 36 L49 41 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="1.5"/>
    <path d="M15 10 H49 V33 C49 45 32 53 32 53 C32 53 15 45 15 33 Z" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="3.2"/>
    <path d="M19 14 H45 V32 C45 41 32 48 32 48 C32 48 19 41 19 32 Z" fill="none" stroke="${c.trim}" stroke-width="1" opacity="0.6"/>
    <g stroke="#111" stroke-width="1.1" fill="url(#metalSteel)">
      <path d="M21 19 L43 41 L40 44 L18 22 Z"/>
      <path d="M43 19 L21 41 L24 44 L46 22 Z"/>
    </g>
    <polygon points="32,14 34,19 39,19 35,22 36.5,27 32,24 27.5,27 29,22 25,19 30,19" fill="url(#metalGold)" stroke="#2b1d04" stroke-width="0.8"/>
    <circle cx="23" cy="58" r="3" fill="url(#metalGold)" stroke="#111" stroke-width="1"/>
    <circle cx="32" cy="58" r="3.4" fill="url(#metalGold)" stroke="#111" stroke-width="1"/>
    <circle cx="41" cy="58" r="3" fill="url(#metalGold)" stroke="#111" stroke-width="1"/>
  `,
  improvement_mine: () => `
    <circle cx="32" cy="32" r="22" fill="#3a3632" stroke="url(#metalSteel)" stroke-width="2.5"/>
    <path d="M20 44 L40 24" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/>
    <path d="M44 44 L24 24" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/>
    <path d="M33 17 Q43 19 47 29 L43 31 Q39 23 32 21 Z" fill="url(#metalSteel)" stroke="#111" stroke-width="1"/>
    <path d="M31 17 Q21 19 17 29 L21 31 Q25 23 32 21 Z" fill="url(#metalSteel)" stroke="#111" stroke-width="1"/>
  `,
  improvement_farm: () => `
    <circle cx="32" cy="32" r="22" fill="#3b4d23" stroke="url(#metalGold)" stroke-width="2.5"/>
    <path d="M32 48 V18" stroke="#f2c94c" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="26" cy="24" rx="3" ry="5" transform="rotate(-30 26 24)" fill="#f2c94c" stroke="#5c4208" stroke-width="0.8"/>
    <ellipse cx="38" cy="24" rx="3" ry="5" transform="rotate(30 38 24)" fill="#f2c94c" stroke="#5c4208" stroke-width="0.8"/>
    <ellipse cx="25" cy="33" rx="3" ry="5" transform="rotate(-35 25 33)" fill="#f2c94c" stroke="#5c4208" stroke-width="0.8"/>
    <ellipse cx="39" cy="33" rx="3" ry="5" transform="rotate(35 39 33)" fill="#f2c94c" stroke="#5c4208" stroke-width="0.8"/>
    <rect x="27" y="40" width="10" height="3" rx="1" fill="#8a5a2b"/>
  `,
  improvement_lumber: () => `
    <circle cx="32" cy="32" r="22" fill="#2b3d2c" stroke="url(#metalSteel)" stroke-width="2.5"/>
    <path d="M22 45 L42 21" stroke="#8a5a2b" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M34 18 C43 18 47 24 46 32 L36 27 Z" fill="url(#metalSteel)" stroke="#111" stroke-width="1.2"/>
  `,
  improvement_port: (c) => `
    <circle cx="32" cy="32" r="22" fill="${c.fill}" stroke="url(#metalGold)" stroke-width="2.5"/>
    <circle cx="32" cy="19" r="3.5" fill="none" stroke="${c.trim}" stroke-width="2.5"/>
    <path d="M32 23 V44 M25 27 H39 M21 37 C21 44 27 46 32 46 C37 46 43 44 43 37" fill="none" stroke="${c.trim}" stroke-width="3" stroke-linecap="round"/>
  `
};

export function getMapEmblemImage(type, factionStyle = 'neutral', onLoad = null) {
  const palette = typeof factionStyle === 'string'
    ? (DIPLO_PALETTES[factionStyle] || DIPLO_PALETTES.neutral)
    : factionStyle;

  const key = `${type}_${palette.fill}_${palette.trim}`;
  if (EMBLEM_CACHE.has(key)) return EMBLEM_CACHE.get(key);

  const builder = TEMPLATES[type];
  if (!builder) return null;

  const svgStr = wrapSvg(builder(palette), 64);
  const img = new Image();
  if (onLoad) img.onload = onLoad;
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
  EMBLEM_CACHE.set(key, img);
  return img;
}
