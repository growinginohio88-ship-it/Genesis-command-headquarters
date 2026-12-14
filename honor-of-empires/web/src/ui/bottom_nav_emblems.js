// CEO-approved M8 bottom tab art. Keep this separate from page/action artwork.
const ERAS = new Set(['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']);
const TABS = new Map([['realm','realm'],['military','military'],['cities','cities'],['research','tech'],['diplomacy','diplomacy']]);
export function bottomNavEmblem(tab, era) {
  const key = TABS.get(tab);
  if (!key) return null;
  const safeEra = ERAS.has(era) ? era : 'ancient';
  return new URL(`../assets/nav-emblems/nav_${safeEra}_${key}.webp`, import.meta.url).href;
}
