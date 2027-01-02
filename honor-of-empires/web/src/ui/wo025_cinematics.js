// Approved WO-025 cinematic derivatives. Select by actual event and known era;
// never substitute a medieval scene for a modern or unknown-era event.
const ROOT = 'src/assets/cinematics/wo025/';
export const CLIP_IDS = Object.freeze(['ancient','bronze','iron','medieval','renaissance','industrial','modern','city_development','city_capture','naval']);
const LAND = new Set(CLIP_IDS.slice(0,7));
export function eraKey(era) { return era === 'world_wars' ? 'industrial' : era; }
export function battleClipId(report) {
  const era = eraKey(report?.sceneEraId||report?.eraId);
  if (report?.naval||report?.domain==='naval') return era === 'medieval' ? 'naval' : null;
  if (report?.air || report?.orbital || report?.siege || ['air','orbital','siege'].includes(report?.domain)) return null;
  return LAND.has(era) ? era : null;
}
export function cityClipId(event, era, hasCity) {
  if (!hasCity || eraKey(era) !== 'medieval') return null;
  if (['built','settle','upgrade'].includes(event?.kind)) return 'city_development';
  // The approved capture scene shows a city burning. Only use for explicitly destructive outcomes.
  if (event?.kind === 'conquest' && /\b(?:sacks|razes)\b/i.test(event.text || '')) return 'city_capture';
  return null;
}
export function clipMedia(id) {
  return CLIP_IDS.includes(id) ? {video:ROOT+id+'.mp4',poster:ROOT+id+'.webp'} : null;
}
export function videoAllowed(prefs, reducedMotion) {
  return prefs?.cinematics !== false && !prefs?.motion && !reducedMotion;
}
