/** Forecast completion using the authoritative city work budget and shared military work rules.
 *  The forecast holds today's work modifiers constant; war, governors, research and
 *  other future changes can alter it. Never mutates the committed queue or city. */
import { BUILDING_BY_ID, UNIT_BY_ID, ROAD, RAIL, completedBuildingList } from '../data/rules.js';
import { cityProductionWork } from './effects.js';
import { militaryProductionWork, militaryProductionSpeed } from './military_industry.js';

function itemFromOrder(o) {
  switch (o?.type) {
    case 'build': return {kind:'building',id:o.buildingId,yearsLeft:BUILDING_BY_ID[o.buildingId]?.years};
    case 'recruit': return {kind:'unit',id:o.unitId,yearsLeft:militaryProductionWork(UNIT_BY_ID[o.unitId],o.count||1)};
    case 'build_road': return {kind:'road',id:'road',yearsLeft:ROAD.years};
    case 'build_rail': return {kind:'rail',id:'rail',yearsLeft:RAIL.years};
    case 'upgrade_city': return {kind:'upgrade',id:'city_level',yearsLeft:20};
    default: return null;
  }
}

/** target: a committed queue item (qid) or an order to add after pending work. */
export function productionTurns(state, tid, target, pending = []) {
  const city = state.cities?.[tid], cap = cityProductionWork(state,tid);
  if (!city || !Number.isFinite(cap) || cap <= 0) return null;
  const queue=(state.production?.[tid]?.queue||[]).map(q=>({...q}));
  const projectedCity={...city,buildings:[...(city.buildings||[])]};
  // A zero-work recruit is applied on the next End Turn without joining the queue.
  if(target?.type==='recruit' && UNIT_BY_ID[target.unitId]?.years===0)return 1;
  const committed=target?.qid!=null;
  const marker=committed?target.qid:Symbol('eta');
  let appended=false;
  for(const o of pending){
    if(o.territoryId!==tid || (o.civId && o.civId!==state.territories[tid]?.owner))continue;
    if(o.type==='cancel_queue'){const i=queue.findIndex(q=>q.qid===o.qid);if(i>=0)queue.splice(i,1);continue;}
    if(o.type==='rush_work'){if(queue[0]?.qid===o.qid)queue[0].yearsLeft=0;continue;}
    const item=itemFromOrder(o);if(!item || !Number.isFinite(item.yearsLeft) || (o.type==='recruit'&&!item.yearsLeft))continue;
    const match=!committed&&(target===o || (target?.orderId!=null&&target.orderId===o.orderId));
    queue.push({...item,qid:match?marker:o.orderId});if(match)appended=true;
  }
  if(!committed&&!appended){const item=itemFromOrder(target);if(!item||!Number.isFinite(item.yearsLeft))return null;queue.push({...item,qid:marker});}
  let turns=0,budget=0;
  for(const item of queue){
    const speed=item.kind==='unit'?militaryProductionSpeed(projectedCity,UNIT_BY_ID[item.id]):1;
    const work=Math.max(0,item.yearsLeft||0)/speed;
    if(budget<=0){turns++;budget=cap;}
    if(work>budget){const additional=Math.ceil((work-budget)/cap);turns+=additional;budget+=additional*cap;}
    budget=Math.max(0,budget-work);
    if(item.qid===marker)return Math.max(1,turns);
    if(item.kind==='building')projectedCity.buildings=completedBuildingList(projectedCity.buildings,item.id);
  }
  return null; // a cancelled or missing job does not have a finish date
}
