import { pairKey } from './util.js';
/** One campaign movement plan per formation. Fronts are order issuers, not parallel movement engines. */
export const movementOrder = (o, source = {}) => ({stance:o.stance,targetId:o.targetId,...(o.fate?{fate:o.fate}:{}),...(o.spearhead?{spearhead:true}:{}),...(o.drop?{drop:true}:{}),...(o.assault?{assault:true}:{}),...source});
export function detachFrontOrder(state, army, frontId = null) {
  for(const f of Object.values(state.fronts||{})) if((!frontId||f.id===frontId)&&f.armies?.includes(army.id)) f.armies=f.armies.filter(id=>id!==army.id);
  if(army.order?.frontId&&(!frontId||army.order.frontId===frontId)&&army.order.stance!=='retreat') army.order=null;
}
export function committedContact(state,army){
  if(!army?.order||army.order.stance!=='attack'||army.order.targetId!==army.territoryId)return false;
  const owner=state.territories[army.territoryId]?.owner;
  return !!owner&&state.diplomacy[pairKey(owner,army.owner)]?.status==='war';
}
export function setFrontOrder(state, front, army, order) {
  if(!front.armies.includes(army.id)||army.owner!==front.owner||army.order?.stance==='retreat')return false;
  // A siege already being conducted is a real obstacle, not a staff suggestion.
  if(committedContact(state,army))return false;
  army.order=order?movementOrder(order,{frontId:front.id}):null;return true;
}
export function releaseFrontMember(state, front, armyId) {
  const army=state.armies[armyId];
  // Old saves have no frontId marker; orders of an assigned army were owned by its front.
  if(army&&army.order?.stance!=='retreat'&&(!army.order?.frontId||army.order.frontId===front.id)){
   const siege=committedContact(state,army);
   if(siege)delete army.order.frontId;else army.order=null;
 }
  front.armies=front.armies.filter(id=>id!==armyId);
}
export const isMovementOrder = o => ['army_move','army_stop'].includes(o.type);
export const assignsFront = (o,id) => (o.type==='create_front'?o.armyIds:o.type==='set_front'?o.addArmyIds:[])?.includes(id);
