import { militaryRankTitle, rankTrackFor } from '../data/military_ranks.js';
/**
 * Rank badges (CEO art, 24 December 2026): ranks 1-5 are one to five in silver, 6-10 one to five in gold. Troops wear
 * chevrons; whoever leads men wears stars. The era and the people still speak through the title beside the badge.
 */
const BADGE='./src/assets/ranks/';
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(n)=>Math.max(1,Math.min(10,Math.floor(Number(n)||1)));
const civOf=(era,culture)=>typeof era==='object'&&era?era:{eraId:era||'ancient',cultureId:culture||''};
export function commanderRankFromGp(gp){return clamp(gp?.commanderRank||1+Math.floor((gp?.xp||0)/2));}
export function unitRankTitle(rank=0,era='ancient',culture='',branch='army'){return militaryRankTitle('troop',clamp(Number(rank)+1),civOf(era,culture),branch);}
export function commanderRankTitle(rank=1,civ={},branch='army'){return militaryRankTitle('commander',clamp(rank),civ,branch);}
export function officerRankTitle(rank=1,civ={},branch='army'){return militaryRankTitle('officer',clamp(rank),civ,branch);}
export const rankBadgeSrc=(track,level)=>BADGE+(track==='troop'?'unit':'commander')+'_'+String(clamp(level)).padStart(2,'0')+'.webp';
function badge(track,level,civ,branch){
 const n=clamp(level),label=militaryRankTitle(track,n,civ,branch);
 return '<img class="rank-badge" src="'+rankBadgeSrc(track,n)+'" alt="'+esc(label)+'" draggable="false" data-rank-track="'+track+'" data-rank-level="'+n+'">';
}
export function rankDisplay(track,level,civ={},branch='army'){const n=clamp(level),title=militaryRankTitle(track,n,civ,branch);return '<span class="military-rank military-rank-'+track+'" title="'+esc(title)+' · Rank '+n+'/10">'+badge(track,n,civ,branch)+'<span class="military-rank-title">'+esc(title)+'</span></span>';}
const heads=n=>typeof n!=='number'?String(n):n>=1e6?(n/1e6).toFixed(1)+'M':n>=9950?Math.round(n/1000)+'k':n>=1000?(n/1000).toFixed(1).replace('.0','')+'k':String(Math.round(n));
/** The foot of every unit card: a health bar thick enough to carry the head count on its left and the rank on its right. */
export function forceBar(count,health,level,civ={},branch='army'){
 const hp=Math.max(0,Math.min(100,Math.round(health)));
 return '<span class="force-bar '+(hp>=75?'good':hp>=40?'mid':'low')+'" style="--hp:'+hp+'%" title="'+hp+'% strength · '+esc(militaryRankTitle('troop',clamp(level),civ,branch))+', rank '+clamp(level)+' of 10"><i></i><b>'+esc(heads(count))+'</b>'+badge('troop',level,civ,branch)+'</span>';
}
export function personRankDisplay(gp,civ={},branch='army',track=rankTrackFor(gp)){return gp?rankDisplay(track,commanderRankFromGp(gp),civ,branch):'';}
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
