import { militaryRankTitle, rankCulture, rankTrackFor } from '../data/military_ranks.js';
/** Original scalable heraldic plates. Cultural motifs are stylized game art, not official historical insignia. */
const crest={
 nile:'<path d="M10 9 Q15 2 20 9 Q25 2 30 9 L24 13 20 11 16 13Z"/><circle cx="20" cy="5" r="2"/>',
 mesopotamian:'<path d="M20 2 23 7 30 7 25 11 26 16 20 13 14 16 15 11 10 7 17 7Z"/>',
 levantine:'<path d="M20 2V14 M10 8Q12 15 20 15Q28 15 30 8 M15 5H25" fill="none" stroke-width="2"/>',
 anatolian:'<path d="M13 3 Q8 12 20 15 Q32 12 27 3 L24 9 20 11 16 9Z"/>',
 aegean:'<path d="M11 13Q11 3 20 3Q29 3 29 13L24 11V7H16V11Z"/><path d="M15 3Q20 0 25 3" fill="none" stroke-width="2"/>',
 italic:'<path d="M20 5 8 2 11 8 17 10 15 13 20 15 25 13 23 10 29 8 32 2Z"/><path d="M20 4V1" stroke-width="2"/>',
 iberian:'<path d="M20 2 30 7 27 13 20 16 13 13 10 7Z"/><path d="M15 9H25 M20 4V14" fill="none" stroke="#18202a" stroke-width="1.5"/>',
 berber:'<path d="M20 2 24 8 30 8 24 12 20 16 16 12 10 8 16 8Z"/><circle cx="20" cy="9" r="2" fill="#18202a"/>',
 celtic:'<path d="M20 8Q9 -1 10 8Q10 13 20 8Q20 -1 26 4Q32 12 20 8Q20 17 14 14Q10 10 20 8" fill="none" stroke-width="2.5"/>',
 germanic:'<path d="M9 4 16 7 20 2 24 7 31 4 27 13 20 10 13 13Z"/>',
 balkan:'<path d="M12 13 12 5 20 2 28 5 28 13 20 10Z"/><path d="M20 3V14" stroke="#18202a" stroke-width="1.5"/>',
 steppe:'<path d="M10 13 13 7 20 5 23 2 29 5 30 9 25 9 23 13 18 10 15 13Z"/>',
 iranian:'<circle cx="20" cy="8" r="4"/><path d="M20 1V3 M20 13V15 M11 8H14 M26 8H29 M13 2 16 5 M24 11 27 14 M27 2 24 5 M16 11 13 14" fill="none" stroke-width="2"/>',
 indic:'<circle cx="20" cy="8" r="6" fill="none" stroke-width="2"/><path d="M20 2V14 M14 8H26 M16 4 24 12 M24 4 16 12" fill="none" stroke-width="1.4"/>',
 sinitic:'<path d="M10 10Q10 3 19 5L25 2 30 5 25 8 27 12 20 15 18 11 12 13Z"/><circle cx="25" cy="5" r="1" fill="#18202a"/>',
 east_asian:'<circle cx="20" cy="8" r="6" fill="none" stroke-width="1.8"/><path d="M20 3Q27 8 20 13Q13 8 20 3Z M15 8H25" fill="none" stroke-width="1.8"/>',
 austronesian:'<path d="M10 11Q20 17 30 11L25 14H15Z M20 2V12 M20 2 28 10H20Z"/>',
 bantu:'<path d="M20 2 25 5 27 10 20 16 13 10 15 5Z"/><path d="M11 3 29 15 M29 3 11 15" fill="none" stroke-width="1.5"/>',
 mesoamerican:'<path d="M10 12 11 5 16 5 16 2 24 2 24 5 29 5 30 12 25 14 20 10 15 14Z"/><circle cx="20" cy="6" r="2" fill="#18202a"/>',
 andean:'<path d="M10 2H15V6H18V2H22V6H25V2H30V9H25V13H15V9H10Z"/>',
 american:'<path d="M20 1 24 5 22 12 18 16 16 10 18 4Z M16 13 24 3" stroke-width="1"/>',
 arctic:'<path d="M20 1V15 M13 4 27 12 M27 4 13 12 M16 2 20 5 24 2 M16 14 20 11 24 14" fill="none" stroke-width="1.7"/>',
 oceanian:'<path d="M9 13Q15 2 20 10Q25 2 31 13Q25 9 20 15Q15 9 9 13Z"/>',
 woodland:'<path d="M20 1 12 11H17L14 15H26L23 11H28Z"/>',
 mountain:'<path d="M8 14 17 2 22 9 26 5 32 14Z"/>',
 plains:'<path d="M10 12Q20 2 30 12L23 11 20 15 17 11Z"/>',
 coastal:'<path d="M8 10Q14 3 20 10Q26 17 32 10 M10 14Q15 9 20 14Q25 18 30 14" fill="none" stroke-width="2"/>',
 desert:'<path d="M20 2A6 6 0 1 0 26 11A7 7 0 0 1 20 2Z"/>'
};
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(n)=>Math.max(1,Math.min(10,Math.floor(Number(n)||1)));
const civOf=(era,culture)=>typeof era==='object'&&era?era:{eraId:era||'ancient',cultureId:culture||''};
export function commanderRankFromGp(gp){return clamp(gp?.commanderRank||1+Math.floor((gp?.xp||0)/2));}
export function unitRankTitle(rank=0,era='ancient',culture='',branch='army'){return militaryRankTitle('troop',clamp(Number(rank)+1),civOf(era,culture),branch);}
export function commanderRankTitle(rank=1,civ={},branch='army'){return militaryRankTitle('commander',clamp(rank),civ,branch);}
export function officerRankTitle(rank=1,civ={},branch='army'){return militaryRankTitle('officer',clamp(rank),civ,branch);}
function star(x,y,r){return '<polygon points="'+Array.from({length:10},(_,i)=>{const a=i*Math.PI/5-Math.PI/2,k=i%2?r*.43:r;return (x+Math.cos(a)*k).toFixed(2)+','+(y+Math.sin(a)*k).toFixed(2)}).join(' ')+'"/>';}
function plate(track,level,civ,branch){
 const n=clamp(level),family=rankCulture(civ.cultureId),era=civ.eraId||'ancient',late=['industrial','world_wars','modern','future'].includes(era);
 const gold=track==='troop'?n>=8:n>=6,silver=track==='troop'?n>=5:!gold;
 const metal=gold?'#f1c45e':silver?'#d5e1ef':'#d59a64',hi=gold?'#fff0aa':silver?'#fff':'#ffd3a5',dark=gold?'#75501d':silver?'#627184':'#784322';
 const bg=branch==='navy'?'#102c48':['air','drones'].includes(branch)?'#253b4c':track==='commander'?'#502329':track==='officer'?'#26354a':'#29332d';
 const shape=era==='future'?'M3 5 10 1H30L37 5V32L30 39H10L3 32Z':late?'M3 2H37V34L20 39 3 34Z':era==='medieval'||era==='renaissance'?'M3 2H37V23Q37 34 20 39Q3 34 3 23Z':'M20 1Q37 1 37 17V28Q37 36 20 39Q3 36 3 28V17Q3 1 20 1Z';
 const count=track==='troop'?(n<=4?n:n<=7?n-4:n-7):(n-1)%5+1;
 let grades='';
 for(let i=0;i<count;i++){
  const x=20+(i-(count-1)/2)*6;
  if(track==='commander')grades+=star(x,25,3.2);
  else if(track==='officer')grades+='<path d="M'+x+' 21 l2.8 4 -2.8 4 -2.8 -4Z"/>';
  else grades+='<path d="M'+(x-2.3)+' 26 l2.3 -3 2.3 3 -2.3 -1Z"/>';
 }
 const cultural=crest[family]||crest.woodland;
 const branchMark=branch==='navy'?'<path d="M20 2V15 M14 7H26 M10 10Q12 16 20 16Q28 16 30 10" stroke-width="2" fill="none"/>':['air','drones'].includes(branch)?'<path d="M7 7 17 9 20 4 23 9 33 7 27 14 20 12 13 14Z"/>':'';
 const mark=branch==='army'?cultural:'<g transform="translate(0 0) scale(.95)">'+cultural+'</g><g transform="translate(25 27) scale(.30)">'+branchMark+'</g>';
 const label=militaryRankTitle(track,n,civ,branch);
 const trim=era==='bronze'?'<path d="M8 17H32M10 19H30" fill="none" stroke-width=".9"/>':era==='iron'?'<path d="M8 17L12 19 16 17 20 19 24 17 28 19 32 17" fill="none" stroke-width=".9"/>':era==='future'?'<path d="M7 6H12M28 6H33M7 31H12M28 31H33" stroke-width="2"/>':era==='renaissance'?'<path d="M7 17Q3 25 12 32M33 17Q37 25 28 32" stroke-width="1.2" fill="none"/>':late?'<path d="M6 5H34M6 7H34" stroke-width=".8"/>':'<path d="M7 18H33" stroke-width=".8"/>';
 return '<svg class="rank-svg '+(track==='troop'?'unit-rank':track==='officer'?'officer-rank':'cmd-rank')+'" viewBox="0 0 40 40" width="34" height="34" role="img" aria-label="'+esc(label)+'" data-rank-track="'+track+'" data-rank-level="'+n+'" data-rank-culture="'+esc(family)+'" data-rank-era="'+esc(era)+'"><title>'+esc(label)+' · '+n+'/10</title><path d="'+shape+'" fill="'+bg+'" stroke="'+dark+'" stroke-width="2.5"/><path d="'+shape+'" transform="translate(2 2) scale(.9)" fill="none" stroke="'+metal+'" stroke-width="1.2"/><g fill="'+metal+'" stroke="'+hi+'" stroke-width=".55">'+mark+trim+'</g><path d="M8 20H32" stroke="'+dark+'" stroke-width="1.5"/><path d="M5 22V29L10 33M35 22V29L30 33" stroke="'+metal+'" stroke-width=".65" fill="none" opacity=".8"/><g fill="'+metal+'" stroke="'+hi+'" stroke-width=".5">'+grades+'</g><text x="20" y="35" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7" font-weight="800" fill="'+hi+'">'+n+'</text></svg>';
}
export function unitRankBadgeSvg(rank=0,era='ancient',culture='',branch='army'){return plate('troop',clamp(Number(rank)+1),civOf(era,culture),branch);}
export function commanderRankBadgeSvg(rank=1,civ={},branch='army'){return plate('commander',rank,civ,branch);}
export function officerRankBadgeSvg(rank=1,civ={},branch='army'){return plate('officer',rank,civ,branch);}
export function rankDisplay(track,level,civ={},branch='army'){const n=clamp(level),title=militaryRankTitle(track,n,civ,branch);return '<span class="military-rank military-rank-'+track+'" title="'+esc(title)+' · Rank '+n+'/10">'+plate(track,n,civ,branch)+'<span class="military-rank-title">'+esc(title)+'</span></span>';}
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
