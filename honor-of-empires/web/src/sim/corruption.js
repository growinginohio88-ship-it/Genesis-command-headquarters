import { CORRUPTION_GOVERNMENTS,CORRUPTION_CULTURES,CORRUPTION_FAITHS,CORRUPTION_TECHS,CORRUPTION_LAW_MODS,CORRUPTION_EVENTS } from '../data/corruption.js';
import { FAITH_BY_ID } from '../data/faiths.js';
import { hashString } from './util.js';
const clamp=(x,a=0,b=100)=>Math.max(a,Math.min(b,x));
const round=x=>Math.round(x*10)/10;
export const corruptionOf=(s,id)=>clamp(Number(s.civilizations?.[id]?.corruption?.level)||0);
export const corruptionScandal=(s,id)=>{const x=s.civilizations?.[id]?.corruption?.scandal;return x&&x.until>(s.turn||0)?x:null;};
export function corruptionRisk(stability,level,mode='Standard'){
 if(mode==='Off')return 0;
 const st=clamp(stability??60),lv=clamp(level);
 return Math.min(.22,(.002+Math.max(0,75-st)*.0012+Math.max(0,lv-12)*.0013)*(mode==='Rich'?1.35:1));
}
/** Distinct institutions change sources and counters, not a blanket ethnic or faith penalty. */
/** Corruption grows with the size of a realm and with instability (CEO, 22 Dec 2026). Only technology, laws and
 *  decisions bring it down; governors, roads, clergy and culture do not. `admin` is kept for older callers. */
export const CORRUPTION_RULES=Object.freeze({baseline:4,freeLands:8,perDoubling:13,sizeCap:45,calmStability:65,techCap:20,threshold:10,full:70});
export const corruptionFromSize=n=>Math.min(CORRUPTION_RULES.sizeCap,CORRUPTION_RULES.perDoubling*Math.log2(Math.max(1,n/CORRUPTION_RULES.freeLands)));
export function corruptionPressure(s,id,admin={over:0,capacity:8},mods={},owned=null){
 const c=s.civilizations?.[id]||{},known=new Set(s.research?.[id]?.known||[]),laws=s.lawsAndDecisions?.[id]?.laws||[];
 const land=owned||Object.values(s.territories||{}).filter(t=>t.owner===id);
 const n=Math.max(1,land.length),rows=[];
 const push=(label,value)=>{if(value)rows.push({label,value:round(value)});};
 const gov=CORRUPTION_GOVERNMENTS[c.government]||[6,'patronage','administrative oversight'];
 push('Found in every state',CORRUPTION_RULES.baseline);
 push('Weakness of this government',gov[0]);
 push(`Size of the realm (${land.length} province${land.length===1?'':'s'})`,corruptionFromSize(n));
 push('Instability',Math.max(0,CORRUPTION_RULES.calmStability-(c.stability??CORRUPTION_RULES.calmStability)));
 push('Unintegrated lands',Math.min(14,land.reduce((x,t)=>x+Math.max(0,100-(t.integration??100)),0)/n*.18));
 push('Tax pressure',Math.max(0,(c.taxRate??50)-65)*.35);
 push('War exhaustion',Math.min(12,(c.warExhaustion||0)*.12));
 push('Inflation',Math.min(6,(c.inflation||0)*.15));
 push('Debt and unpaid bills',c.financialPressure?.corruption||0);
 const g=s.governance?.[id];
 const meter={dynasty:'legitimacy',clan:'unity',democracy:'approval',regime:'blocLoyalty',galactic:'blocLoyalty'}[g?.system];
 const loyalty=g?.[meter];
 if(Number.isFinite(loyalty))push('Institutional confidence',Math.max(0,55-loyalty)*.15);
 push('Technology',-Math.min(CORRUPTION_RULES.techCap,Object.entries(CORRUPTION_TECHS).reduce((v,[k,x])=>v+(known.has(k)?x:0),0)));
 push('Laws and decisions',-(mods.corruptionResistance||0)-laws.reduce((v,k)=>v+(CORRUPTION_LAW_MODS[k]||0),0));
 return {target:round(clamp(rows.reduce((a,r)=>a+r.value,0))),rows,domains:[gov[1],CORRUPTION_CULTURES[c.people]?.[0],CORRUPTION_FAITHS[FAITH_BY_ID[c.faith]?.family]?.[1]].filter(Boolean)};
}
const effectCache=new WeakMap();
export function corruptionEffects(s,id){
 const c=s.civilizations?.[id]?.corruption;
 // Mutable turn state is cached against the actual level and active scandal,
 // never just against the state object; decisions and expiry take effect immediately.
 const sc=corruptionScandal(s,id),lv=corruptionOf(s,id);
 const cache=c&&effectCache.get(c);
 if(cache&&cache.level===lv&&cache.scandal===sc)return cache.effects;
 const excess=Math.max(0,Math.min(1,(lv-CORRUPTION_RULES.threshold)/(CORRUPTION_RULES.full-CORRUPTION_RULES.threshold)));
 const loss=(base,kind,extra)=>Math.min(base+extra,base*excess+(sc?.sector===kind?extra:0));
 const effects=Object.freeze({gold:loss(.35,'gold',.035),trade:loss(.20,'gold',.02),research:loss(.15,'research',.025),influence:loss(.20,'influence',.025),construction:loss(.20,'gold',.02),military:loss(.15,'military',.025),occupation:loss(.20,'occupation',.025),faith:loss(.10,'faith',.02),espionage:Math.min(.20,excess*.20),stability:round(Math.min(8,excess*7+(sc?1:0)))});
 if(c)effectCache.set(c,{level:lv,scandal:sc,effects});return effects;
}
// Seeded avalanche avoids clustering neighboring turn/id strings.
export function integrityRoll(s,id,turn,salt){
 let h=hashString([s.meta?.seed??0,turn,id,'integrity',salt].join('|'))>>>0;
 h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);
 return ((h^(h>>>16))>>>0)/4294967296;
}
export function advanceCorruption(s,id,admin,mods,owned,news){
 const c=s.civilizations?.[id];if(!c?.alive||c.isTribe)return;
 const now=s.turn||0,prev=c.corruption||{};
 if(prev.lastTurn===now)return;
 const p=corruptionPressure(s,id,admin,mods,owned);
 // Slow accumulation and faster recovery; no automatic transfer to conquered states.
 const before=corruptionOf(s,id),level=round(clamp(before+clamp((p.target-before)*.16,-3,2)));
 c.corruption={...prev,level,target:p.target,lastTurn:now};
 // The full cause breakdown is derived on demand rather than bloating every save.
 delete c.corruption.rows;
 if(c.corruption.scandal?.until<=now)delete c.corruption.scandal;
 const mode=s.settings?.eventsMode??s.meta?.settings?.eventsMode??'Standard';
 if(c.corruption.scandal||now-(prev.lastScandal??-100)<12)return;
 const roll=integrityRoll(s,id,now,'event');
 if(roll>=corruptionRisk(c.stability,level,mode))return;
 const domains=[...Object.keys(CORRUPTION_EVENTS),...p.domains,...p.domains].filter(k=>CORRUPTION_EVENTS[k]);
 const eligible=domains.filter(k=>k!=='faith'||c.faith);
 const k=eligible[Math.floor(integrityRoll(s,id,now,'sector')*eligible.length)], [title,sector]=CORRUPTION_EVENTS[k];
 c.corruption.scandal={id:k,title,sector,since:now,until:now+6};
 c.corruption.lastScandal=now;c.corruption.level=round(clamp(level+2));
 news?.({kind:'politics',text:title+' in '+(c.displayName||'the realm')+'. Temporary inefficiency for 6 turns; investigate, reform or allow it to expire.',civIds:[id],importance:c.isPlayer?2:0});
}
export const CORRUPTION_ACTIONS=Object.freeze({corruption_inquiry:8,corruption_reform:12,corruption_pay:5,corruption_purge:18,corruption_faith:7});
export function corruptionDecisionReady(s,id,d){
 if(!Object.hasOwn(CORRUPTION_ACTIONS,d.special))return null;
 if(corruptionOf(s,id)<8&&!corruptionScandal(s,id))return 'No significant corruption or active scandal';
 return true;
}
export function applyCorruptionDecision(s,id,d,news){
 if(!Object.hasOwn(CORRUPTION_ACTIONS,d.special))return false;
 const c=s.civilizations[id],before=corruptionOf(s,id);
 c.corruption={...(c.corruption||{}),level:round(Math.max(0,before-CORRUPTION_ACTIONS[d.special]))};
 if(['corruption_inquiry','corruption_reform','corruption_purge'].includes(d.special))delete c.corruption.scandal;
 news?.({kind:'politics',text:d.name+': corruption '+before+'% → '+c.corruption.level+'%.',civIds:[id],importance:c.isPlayer?2:0});
 return true;
}
export function corruptionDecisionValue(s,id,d){
 if(!Object.hasOwn(CORRUPTION_ACTIONS,d.special))return null;
 const c=s.civilizations[id],lv=corruptionOf(s,id),sc=corruptionScandal(s,id);
 const target=c.corruption?.target??lv;
 if(lv<18&&!sc)return 0;
 if(d.special==='corruption_purge'&&(c.stability??60)<50)return 0;
 // Avoid buying reform with the funds needed to feed and pay the army.
 const era=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'].indexOf(c.eraId);
 const scale=d.scaleByEra?1+.5*Math.max(0,era):1;
 const stock=s.resources?.[id]||{};
 const gold=(d.cost?.gold||0)*scale,inf=(d.cost?.influence||0)*scale;
 if(gold>0&&(stock.gold||0)-gold<(sc?20:45)*scale)return 0;
 if(inf>0&&(stock.influence||0)-inf<10)return 0;
 const urgency=Math.max(0,lv-15)*.6+(sc?12:0);
 return urgency+CORRUPTION_ACTIONS[d.special]*.4+(d.effects?.corruptionResistance||0)*(.35+Math.min(.4,Math.max(0,target-20)/100));
}
