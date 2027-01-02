/** Manpower is a national reserve (thousands), not a fresh allotment for each city.
 * Population already includes serving citizens; reserve them instead of deducting
 * them a second time from the population economy. Training is already paid. */
import { peopleOf, unitManpower } from './effects.js';
const force=(units,hp=null)=>Object.entries(units||{}).reduce((n,[u,count])=>n+Math.max(0,count||0)*unitManpower(u)*Math.max(0,Math.min(1,hp?.[u]??1)),0);
const cache=new WeakMap();
function basePopulation(state,id) {
  if(Object.isFrozen(state)&&cache.get(state)?.has(id))return cache.get(state).get(id);
  const population=Math.max(0,peopleOf(state,id));
  let serving=0,training=0;
  for(const a of Object.values(state.armies||{}))if(a.owner===id)serving+=force(a.units,a.hp);
  for(const [tid,c] of Object.entries(state.cities||{}))if(state.territories[tid]?.owner===id)serving+=force(c.garrison,c.garrisonHp);
  for(const c of state.space?.[id]?.colonies||[]){serving+=force(c.units,c.hp)+force(c.returnGround,c.returnHp);}
  const exile=state.civilizations?.[id]?.exile;if(exile)serving+=force(exile.units,exile.hp);
  for(const [tid,p] of Object.entries(state.production||{}))if(state.territories[tid]?.owner===id)for(const q of p.queue||[])if(q.kind==='unit')training+=unitManpower(q.id)*(q.count||1);
  const result={population,serving,training};
  if(Object.isFrozen(state)){if(!cache.has(state))cache.set(state,new Map());cache.get(state).set(id,result);}return result;
}
export function recruitmentPopulation(state,id,pending=[]) {
  const {population,serving,training}=basePopulation(state,id);let reserved=0;
  for(const o of pending)if(o.civId===id&&o.type==='recruit')reserved+=unitManpower(o.unitId)*(o.count||1);
  // Physical ceiling, not an extra per-turn quota. The era's existing mobilization
  // and resource costs determine the available pool; leave at least one civilian.
  return {population,serving,training,reserved,available:Math.max(0,population-serving-training-reserved-.001)};
}
export function recruitmentPopulationReason(state,o,pending=[]){
  const need=unitManpower(o.unitId)*(o.count||1), p=recruitmentPopulation(state,o.civId,pending);
  return need<=p.available+1e-9?true:`Population too low: ${Math.floor(p.available*1000).toLocaleString('en-US')} people available after serving troops and reserved training`;
}
