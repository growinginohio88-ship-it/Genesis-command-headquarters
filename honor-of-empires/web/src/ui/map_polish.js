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
