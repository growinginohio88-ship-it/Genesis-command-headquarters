// Phase 8 approved sprite sizing manifest, 2026-12-09.
// Register verified transparent WebP files only; keys city|town|improvement / era / culture / subject.
// City subjects: actual levels 1–5, plus "capital" (independent of city growth).
// Town subjects: actual levels 1–3; preserve existing simulation and site positions.
export const PHASE8_SPRITES = Object.freeze({});
export const SPRITE_STANDARDS = Object.freeze({
  anchorX: .50, anchorY: .90, master: 512,
  town: Object.freeze({ canvas:128, scale:Object.freeze([.50,.55,.60]), maxKB:22 }),
  city: Object.freeze({ canvas:256, scale:Object.freeze([1,1,1.15,1.30,1.50]), maxKB:Object.freeze([45,45,52,58,70]) }),
  capital: Object.freeze({ canvas:256, scale:1.40, maxKB:65 }),
  mine: Object.freeze({ canvas:128, scale:.35, maxKB:14 }),
  farm: Object.freeze({ canvas:128, scale:.45, maxKB:18 }),
  wonder: Object.freeze({ canvas:256, scale:1.625, maxKB:75 })
});
export function phase8SpritePath(kind, era, culture, subject) {
  const key = [kind, era === 'world_wars' ? 'industrial' : era || 'ancient', culture, subject].join('/');
  const name = Object.hasOwn(PHASE8_SPRITES,key) ? PHASE8_SPRITES[key] : null;
  return typeof name === 'string' && /^[a-z0-9][a-z0-9_/-]*\.(webp|png)$/.test(name)
    ? './src/assets/map_sprites/phase8/' + name : null;
}
export const isPhase8Sprite = img => typeof img?.spriteKey === 'string' && img.spriteKey.startsWith('./src/assets/map_sprites/phase8/');
export function cityFootprint(level,capital=false) {
  return capital ? SPRITE_STANDARDS.capital.scale : SPRITE_STANDARDS.city.scale[Math.max(0,Math.min(4,(Math.trunc(Number(level))||1)-1))];
}
export function townFootprint(level) {
  return SPRITE_STANDARDS.town.scale[Math.max(0,Math.min(2,(Math.trunc(Number(level))||1)-1))];
}
export function improvementFootprint(type) {
  if (type==='great_wonder') return SPRITE_STANDARDS.wonder.scale;
  if (['mine','quarry_early','quarry_late','raw_resource_node'].includes(type)) return .35;
  if (['farm_early','farm_late','lumber_early','lumber_late','trade_post','port_early','watchtower'].includes(type)) return (type==='trade_post'||type==='port_early') ? .35 : .45;
  if (['airfield_starport'].includes(type)) return .60;
  if (['heavy_defense','border_fort','port_late','transport_hub','research_future'].includes(type)) return .55;
  return .50;
}
