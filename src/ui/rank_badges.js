/**
 * Honor of Empires — Build 2.9 Military Rank Insignia & Rome: Total War Upgrade Badges
 *  - Commanders: 10 Ranks (1–5 Silver Stars -> 1–5 Gold Stars)
 *  - Units: 10 Advancements by Era & Culture (US Military Ranks starting from Private in Modern/Industrial/Future)
 *  - Weapon & Armor Upgrades: Rome: Total War–style Bronze / Silver / Gold Sword & Shield icons
 */

const UNIT_RANK_LADDERS = {
  us_modern: [
    'Private',
    'Private First Class',
    'Corporal',
    'Sergeant',
    'Staff Sergeant',
    'Sergeant First Class',
    'Master Sergeant',
    'First Sergeant',
    'Sergeant Major',
    'Command Sergeant Major',
  ],
  roman: [
    'Tiro',
    'Miles',
    'Immunis',
    'Tesserarius',
    'Optio',
    'Signifer',
    'Aquilifer',
    'Centurio',
    'Primus Pilus',
    'Praefectus Castrorum',
  ],
  greek: [
    'Neos',
    'Hoplites',
    'Enomotarches',
    'Pentekonter',
    'Lochagos',
    'Taxiarchos',
    'Chiliarchos',
    'Polemarchos',
    'Strategos',
    'Hegemon',
  ],
  east_asian: [
    'Ashigaru',
    'Kogashira',
    'Kumigashira',
    'Monogashira',
    'Samurai',
    'Hatamoto',
    'Bugyō',
    'Karō',
    'Taishō',
    "Shōgun's Guard",
  ],
  medieval: [
    'Levy',
    'Footman',
    'Yeoman',
    'Man-at-Arms',
    'Serjeant',
    'Squire',
    'Banneret',
    'Knight',
    'Paladin',
    "Marshal's Guard",
  ],
  renaissance: [
    'Recruit',
    'Fusilier',
    'Corporal',
    'Sergeant',
    'Colour Sergeant',
    'Grenadier',
    'Ensign',
    'Lieutenant',
    'Captain',
    'Old Guard',
  ],
  ancient: [
    'Tribesman',
    'Spearman',
    'Skirmisher',
    'Shieldbearer',
    'Raider',
    'Veteran',
    'Champion',
    "Chief's Guard",
    'Hero',
    'Immortal',
  ],
};

export function unitRankTitle(rank = 0, eraId = 'ancient', cultureId = '') {
  const r = Math.max(0, Math.min(9, Math.floor(rank || 0)));
  if (['industrial', 'modern', 'future'].includes(eraId)) return UNIT_RANK_LADDERS.us_modern[r];
  const c = String(cultureId || '').toLowerCase();
  if (eraId === 'iron' && (c.includes('italic') || c.includes('roman'))) return UNIT_RANK_LADDERS.roman[r];
  if ((eraId === 'bronze' || eraId === 'iron') && (c.includes('aegean') || c.includes('greek'))) return UNIT_RANK_LADDERS.greek[r];
  if (c.includes('japan') || c.includes('sinic') || c.includes('east_asia')) return UNIT_RANK_LADDERS.east_asian[r];
  if (eraId === 'renaissance') return UNIT_RANK_LADDERS.renaissance[r];
  if (eraId === 'medieval') return UNIT_RANK_LADDERS.medieval[r];
  return UNIT_RANK_LADDERS.ancient[r];
}

export function commanderRankFromGp(gp) {
  if (!gp) return 1;
  if (gp.commanderRank) return Math.max(1, Math.min(10, Math.floor(gp.commanderRank)));
  const xp = gp.xp || 0;
  return Math.max(1, Math.min(10, 1 + Math.floor(xp / 2)));
}

export function commanderRankTitle(rank = 1) {
  const r = Math.max(1, Math.min(10, Math.floor(rank || 1)));
  if (r <= 5) return `${r}-Star Silver General`;
  return `${r - 5}-Star Gold General`;
}

/** 10-Rank Commander Badge: 1–5 Silver Stars, then 1–5 Gold Stars */
export function commanderRankBadgeSvg(rank = 1) {
  const r = Math.max(1, Math.min(10, Math.floor(rank || 1)));
  const isGold = r > 5;
  const count = isGold ? r - 5 : r;
  const fill = isGold ? '#ffd447' : '#dde6f0';
  const stroke = isGold ? '#7a4d00' : '#4a5568';
  const bg = isGold ? '#5a1418' : '#1e293b';
  const border = isGold ? '#e5b842' : '#94a3b8';
  const w = 10 + count * 11;
  let stars = '';
  for (let i = 0; i < count; i++) {
    const cx = 10 + i * 11;
    stars += `<polygon points="${cx},3 ${cx + 1.5},6.5 ${cx + 5},6.8 ${cx + 2.3},9.1 ${cx + 3.1},12.6 ${cx},10.7 ${cx - 3.1},12.6 ${cx - 2.3},9.1 ${cx - 5},6.8 ${cx - 1.5},6.5" fill="${fill}" stroke="${stroke}" stroke-width="0.6"/>`;
  }
  return `<svg class="rank-svg cmd-rank" width="${w}" height="16" viewBox="0 0 ${w} 16" title="${commanderRankTitle(r)}" aria-label="${commanderRankTitle(r)}"><rect x="0.6" y="0.6" width="${w - 1.2}" height="14.8" rx="3" fill="${bg}" stroke="${border}" stroke-width="1"/>${stars}</svg>`;
}

/** 10-Rank Unit Chevron Insignia SVG (Private E-1 through Command Sergeant Major E-10) */
export function unitRankBadgeSvg(rank = 0, eraId = 'ancient', cultureId = '') {
  const r = Math.max(0, Math.min(9, Math.floor(rank || 0)));
  const title = unitRankTitle(r, eraId, cultureId);
  const chevCount = r === 0 ? 1 : r <= 2 ? r + 1 : 3;
  const rockers = r <= 2 ? 0 : Math.min(3, r - 2);
  const color = r >= 7 ? '#ffd447' : r >= 4 ? '#dbe4ee' : '#cd8b4a';
  const bg = r >= 7 ? '#3d1c12' : '#1b2230';
  let paths = '';
  for (let i = 0; i < chevCount; i++) {
    const y = 7.5 - i * 2.3;
    paths += `<polyline points="3,${y + 2.4} 9,${y} 15,${y + 2.4}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  for (let j = 0; j < rockers; j++) {
    const y = 10.5 + j * 2.0;
    paths += `<path d="M 3.5 ${y} Q 9 ${y + 2.2} 14.5 ${y}" fill="none" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>`;
  }
  if (r === 7) paths += `<polygon points="9,8.3 10.7,9.8 9,11.3 7.3,9.8" fill="${color}"/>`;
  if (r >= 8) paths += `<circle cx="9" cy="9.8" r="${r === 9 ? 1.9 : 1.4}" fill="${color}"/>`;
  return `<svg class="rank-svg unit-rank" width="18" height="18" viewBox="0 0 18 18" title="Rank ${r + 1}/10: ${title}" aria-label="${title}"><rect x="0.7" y="0.7" width="16.6" height="16.6" rx="3" fill="${bg}" stroke="${color}" stroke-width="0.9"/>${paths}</svg>`;
}

const TIER_PAL = {
  1: { name: 'Bronze', fill: '#cd7f32', hi: '#f1b271', stroke: '#59310c' },
  2: { name: 'Silver', fill: '#cfd8e3', hi: '#ffffff', stroke: '#4a5568' },
  3: { name: 'Gold',   fill: '#f5c542', hi: '#fff2a6', stroke: '#7a5200' },
};

/** Rome: Total War–style Bronze / Silver / Gold Sword (Weapon) & Shield (Armor) Upgrade Badges */
export function weaponArmorBadgesSvg(weaponTier = 0, armorTier = 0) {
  const wt = Math.max(0, Math.min(3, Math.floor(weaponTier || 0)));
  const at = Math.max(0, Math.min(3, Math.floor(armorTier || 0)));
  let out = '';
  if (wt > 0) {
    const p = TIER_PAL[wt];
    out += `<svg class="rank-svg eq-sword" width="16" height="16" viewBox="0 0 16 16" title="${p.name} Weapons (+${wt * 5}% Attack)" aria-label="${p.name} Weapons"><rect x="0.5" y="0.5" width="15" height="15" rx="2.5" fill="#181c24" stroke="${p.fill}" stroke-width="0.9"/><path d="M12.8 3.2 L6.2 9.8 L4.6 8.2 L11.2 1.6 Z" fill="${p.hi}" stroke="${p.stroke}" stroke-width="0.6"/><path d="M4.2 9.4 L6.6 11.8 M5.1 10.9 L3.1 12.9" stroke="${p.fill}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  }
  if (at > 0) {
    const p = TIER_PAL[at];
    out += `<svg class="rank-svg eq-shield" width="16" height="16" viewBox="0 0 16 16" title="${p.name} Armour (+${at * 5}% Defence)" aria-label="${p.name} Armour"><rect x="0.5" y="0.5" width="15" height="15" rx="2.5" fill="#181c24" stroke="${p.fill}" stroke-width="0.9"/><path d="M8 2.4 L12.6 4.1 V8.2 C12.6 10.9 10.6 12.8 8 13.8 C5.4 12.8 3.4 10.9 3.4 8.2 V4.1 Z" fill="${p.fill}" stroke="${p.stroke}" stroke-width="0.8"/><path d="M8 3.5 L11.3 4.8 V8.1 C11.3 10.1 9.8 11.6 8 12.5 Z" fill="${p.hi}" opacity="0.45"/></svg>`;
  }
  return out;
}
