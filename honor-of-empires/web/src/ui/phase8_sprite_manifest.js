// Phase 8 semi-3D art intake. Only register individually verified transparent runtime assets.
// Keys:
// city/<era>/<culture>/<level> (use the actual city.level)
// town/<era>/<culture>/<level> (use the actual town.level)
// improvement/<era>/<culture>/<renderer-type> (use map_sprites.js renderer type)
// Values: relative WebP/PNG filenames under src/assets/map_sprites/phase8/.
// The 512x288 approval/contact sheet is NOT a runtime atlas: no entries until the masters arrive.
// Missing/unloaded entries retain the existing runtime art.
export const PHASE8_SPRITES = Object.freeze({});
export function phase8SpritePath(kind, era, culture, subject) {
  const key = [kind, era === 'world_wars' ? 'industrial' : era || 'ancient', culture, subject].join('/');
  const name = Object.hasOwn(PHASE8_SPRITES,key) ? PHASE8_SPRITES[key] : null;
  return typeof name === 'string' && /^[a-z0-9][a-z0-9_/-]*\.(webp|png)$/.test(name)
    ? './src/assets/map_sprites/phase8/' + name : null;
}
