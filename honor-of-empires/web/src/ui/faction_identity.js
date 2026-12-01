/**
 * faction_identity.js — Honor of Empires (Core Build 0.35, from the VFX & Polish package's factionIdentity.js)
 * Guarantees every nation has a distinct, non-duplicate visual
 * identity on units, shields, and banners without bloating the APK with 19,000+ PNGs.
 *
 * Uses a fast cached offscreen Canvas compositor:
 *   culture_era_unit_sprite + nation primary/secondary heraldry + unique nation emblem
 */

const spriteCache = new Map();

/**
 * Generates or retrieves a cached faction-branded unit/army composite sprite.
 * @param {HTMLImageElement|HTMLCanvasElement} baseSprite - Unique culture x era x unitClass sprite
 * @param {Object} nation - { id, primaryColor, secondaryColor, emblemCanvasOrImg }
 * @param {string} unitKey - e.g. "iron_grecoroman_army_large"
 * @param {number} size - crest radius as a share of the sprite's smaller side
 */
export function getFactionBrandedSprite(baseSprite, nation, unitKey, size = 0.16) {
  const cacheKey = `${nation.id}_${unitKey}_${size}`;
  if (spriteCache.has(cacheKey)) return spriteCache.get(cacheKey);

  const w = baseSprite.width || 128;
  const h = baseSprite.height || 128;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const g = off.getContext('2d');

  // 1. Draw the unique culture x era x unitClass base sprite
  g.drawImage(baseSprite, 0, 0, w, h);

  // 2. Subtle nation-colored heraldic rim/badge at bottom-right of the counter
  const r = Math.max(10, Math.round(Math.min(w, h) * size));   // size: share of the sprite (0.35: the map draws sprites small, so it asks for a larger crest)
  const cx = w - r - 4;
  const cy = h - r - 4;

  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fillStyle = nation.primaryColor || '#8c2d25';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = nation.secondaryColor || '#e0b85c';
  g.stroke();

  // 3. Stamp the nation's unique crest/emblem inside the shield
  if (nation.emblemImg) {
    const pad = Math.round(r * 0.35);
    g.drawImage(nation.emblemImg, cx - r + pad, cy - r + pad, (r - pad) * 2, (r - pad) * 2);
  }
  g.restore();

  // Cap cache size to 400 entries to protect mobile GPU memory
  if (spriteCache.size > 400) {
    const firstKey = spriteCache.keys().next().value;
    spriteCache.delete(firstKey);
  }
  spriteCache.set(cacheKey, off);
  return off;
}

export function clearFactionSpriteCache() {
  spriteCache.clear();
}

/* ---------- the nation's own emblem (0.35): its colour, a gold rim and the initials of its name ---------- */
const emblemCache = new Map();
const initials = (name) => {
  const words = String(name || '?').replace(/\(.*?\)/g, '').split(/[\s/-]+/).filter(w => w && !/^(of|the|and|de|du|la|le|el|al|von|van|&)$/i.test(w));
  const pick = words.filter(w => /^[A-ZÀ-ÞĀ-Ž]/.test(w));
  return ((pick.length ? pick : words).slice(0, 2).map(w => w[0]).join('') || '?').toUpperCase();
};
/** A small round crest for a nation: { id, primaryColor, secondaryColor, emblemImg } ready for getFactionBrandedSprite. */
export function nationHeraldry(civ, primaryCss) {
  const key = `${civ.id}|${civ.displayName}|${primaryCss}`;
  let n = emblemCache.get(key);
  if (n) return n;
  const c = document.createElement('canvas'); c.width = c.height = 48;
  const g = c.getContext('2d'), txt = initials(civ.displayName);
  g.font = `700 ${txt.length > 1 ? 22 : 28}px Cinzel, "HOE Caps", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText(txt, 24, 26); g.fillStyle = '#f6e3a1'; g.fillText(txt, 24, 26);
  n = { id: `${civ.id}|${civ.displayName}`, primaryColor: primaryCss, secondaryColor: '#e0b85c', emblemImg: c };
  if (emblemCache.size > 300) emblemCache.clear();
  emblemCache.set(key, n);
  return n;
}
