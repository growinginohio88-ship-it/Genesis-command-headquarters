import test from 'node:test';
import assert from 'node:assert/strict';
import { shadeSprite, castShadow, heightField, normalMap, alphaRows, setSpriteDepthMode, spriteDepthMode, spriteDepthKey, setSpriteSun, resetSpriteSun, spriteSun } from '../../honor-of-empires/web/src/ui/sprite_depth.js';

// a 32×32 grey "tower" (opaque block) on a transparent background
function tower() {
  const w = 32, h = 32, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 6; y < 28; y++) for (let x = 10; x < 22; x++) { const i = (y * w + x) * 4; data[i] = data[i + 1] = data[i + 2] = 128; data[i + 3] = 255; }
  return { data, width: w, height: h };
}
const px = (img, x, y) => img.data[(y * img.width + x) * 4];

test('mode switch is limited to off, depth and lit and changes the cache key', () => {
  assert.equal(spriteDepthMode(), 'lit', 'depth + sun light is the default look');
  const k0 = spriteDepthKey();
  assert.equal(setSpriteDepthMode('bogus'), false);
  assert.equal(setSpriteDepthMode('off'), true); assert.notEqual(spriteDepthKey(), k0);
  setSpriteDepthMode('lit');
});

test('fake depth: roofs lighter than the base, sun-facing edge lighter than the far edge, transparency untouched', () => {
  const img = shadeSprite(tower(), { lit: false });
  assert.ok(px(img, 16, 8) > px(img, 16, 26), 'roof lighter than base');
  assert.ok(px(img, 10, 16) > px(img, 21, 16), 'north-west rim lighter than south-east rim');
  assert.equal(img.data[3], 0); assert.equal(img.data[(16 * 32 + 16) * 4 + 3], 255);
});

test('normal map faces the sun on the sun side and away on the far side', () => {
  const img = tower(), H = heightField(img), N = normalMap(H, 32, 32);
  const n = (x, y) => N.subarray((y * 32 + x) * 3, (y * 32 + x) * 3 + 3);
  assert.ok(n(11, 16)[0] < 0 && n(20, 16)[0] > 0, 'left edge leans left, right edge leans right');
  const lit = shadeSprite(tower(), { lit: true }), flat = shadeSprite(tower(), { lit: false });
  assert.ok(px(lit, 11, 16) - px(lit, 20, 16) > px(flat, 11, 16) - px(flat, 20, 16), 'sun light widens the lit/shaded contrast');
});

test('cast shadow falls away from the sun and follows it when the sun moves', () => {
  const centroid = s => { let sx = 0, sy = 0, n = 0; for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) { const a = s.data[y * s.width + x]; sx += a * (x - s.ox); sy += a * (y - s.oy); n += a; } return [sx / n, sy / n]; };
  const [x0, y0] = centroid(castShadow(tower(), 28));
  assert.ok(x0 > 16 && y0 > 17, 'north-west sun → shadow toward the south-east');
  setSpriteSun(0, 30);   // sun from screen right
  const [x1] = centroid(castShadow(tower(), 28, { sun: spriteSun() }));
  assert.ok(x1 < 16, 'sun from the east → shadow toward the west');
  resetSpriteSun();
  assert.deepEqual(alphaRows(tower()), [6, 27]);
});

test('every object sprite on the map is drawn through the semi-3D path', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../honor-of-empires/web/src/ui/map_view.js', import.meta.url), 'utf8');
  for (const call of ['resourceNodeSprite', 'improvementSprites', "sprite('vfx_landmarks'", 'battleSprite', 'aircraftSprite', 'bridgeSprite', 'fleetSprite', 'armySprite', 'citySprite', 'townArtImages']) assert.ok(src.includes(call), call);
  assert.equal((src.match(/drawDepthSprite\(ctx/g) || []).length, 5, 'nodes, works, landmarks, aircraft, towns');
  assert.ok(src.includes('completed result, never a new clash effect'), 'completed battles use the U10 result marker, not a live sprite');
  assert.ok(src.includes('drawImage(depthSprite(img)'), 'cities shaded');
  // nothing hangs in the air: every ground object gets a contact shadow measured from its own picture just before it is drawn
  for (const line of src.split('\n').filter(l => l.includes('drawDepthSprite(ctx') && !l.includes('sa > 0'))) assert.ok(line.includes('drawFooting(ctx'), line.trim().slice(0, 120));
  assert.ok(/drawArmyMarker[\s\S]*?drawFooting\(ctx, sp/.test(src), 'armies stand on the ground too');
  // what stays flat on purpose: army figures (too small to shade), flags, portraits, town focus badges and fire/construction overlays
  const plain = [...new Set(src.match(/ctx\.drawImage\((sp|air|art\.overlay|art\.badge),/g) || [])].sort();
  assert.deepEqual(plain, ['ctx.drawImage(air,', 'ctx.drawImage(art.badge,', 'ctx.drawImage(art.overlay,', 'ctx.drawImage(sp,']);
});
