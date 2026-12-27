// Shared voluntary peace policy. Planner and order resolver use the same rule;
 // the observer supplies lawful strength estimates, not hidden opponent units.
import { warGoalOf, goalHeld } from './war_goals.js';
import { temperOf } from './temperament.js';
/** Is either side of a war joined for an ally still fighting a war of its own against the other's friends? */
function principalsAtWar(s,a,b){
 for(const [k,r] of Object.entries(s.diplomacy||{})){
  if(r.status!=='war'||r.warGoal?.joined)continue;
  const p=k.split('|');if(p.includes(a)||p.includes(b))return true;
 }
 return false;
}
export function willingToSettle(s,civId,otherId,myStr,theirStr){
 for(const x of [civId,otherId]){const m=s.civilizations[x];if(m?.isMachine&&s.turn<(m.machineUntil||0))return false;}
 const rel=s.diplomacy?.[[civId,otherId].sort().join('|')];
 if(rel?.status!=='war')return false;
 const margin=(rel.warScore?.[civId]||0)-(rel.warScore?.[otherId]||0);
 const turns=Math.max(0,s.turn-(rel.since||0)),we=s.civilizations[civId]?.warExhaustion||0;
 const g=warGoalOf(rel);
 if(g?.id==='independence'&&g.by===civId)return true;
 // An ally's war ends for its helpers when the nations it began between have settled.
 if(g?.joined&&turns>=4&&!principalsAtWar(s,civId,otherId))return true;
 // the stronger side does not sign away land after one lost battle: it brings up its armies first
 if(margin<0&&myStr>theirStr*1.4&&turns<24&&we<45)return false;
 const goalBias=g&&!g.joined&&goalHeld(s,rel)?(g.by===civId?6:3):0;
 const mood=s.civilizations[civId]?.isPlayer||!s.civilizations[civId]?.temper?1:temperOf(s,civId).peace; // a warmonger fights on, a cautious leader settles
 const pressure=mood*(turns/4)+mood*we/5+(myStr<theirStr*.6?10:0)-(myStr>theirStr*1.5?5:0)+goalBias;
 return pressure>margin+6;
}
