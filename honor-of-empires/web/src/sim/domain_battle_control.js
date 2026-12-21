/** Persistent manual command ownership for air and orbital operations.
 * Entries are optional for legacy saves, and kept separate from bounded historical reports.
 * Air scope is a pair of current base locations. Orbital scope is a pair of nations.
 */
export function operationSides(domain,report){
  if(!['air','orbital'].includes(domain)||!report?.attackerId||!report?.defenderId)return [];
  if(domain==='air'&&(!report.territoryId||!report.opposingBaseId))return [];
  return [[report.attackerId,domain==='air'?report.territoryId:null],[report.defenderId,domain==='air'?report.opposingBaseId:null]];
}
export function domainOperationKey(domain,report){
  const sides=operationSides(domain,report);
  return sides.length===2?domain+':'+JSON.stringify(sides.map(side=>JSON.stringify(side)).sort()):null;
}
export function domainReports(s,domain){return (domain==='air'?s.airBattleReports:s.orbitalBattleReports)||[];}
export function manualDomainOperation(s,domain,report){return s.manualCombatOperations?.[domainOperationKey(domain,report)]||null;}
export function latestDomainReport(s,domain,report){
  const key=domainOperationKey(domain,report);
  if(!key)return null;
  return manualDomainOperation(s,domain,report)?.lastReport||domainReports(s,domain).findLast(r=>domainOperationKey(domain,r)===key)||null;
}
export function sameDomainReport(a,b){return !!a&&!!b&&JSON.stringify(a)===JSON.stringify(b);}
export function domainSideHeld(s,domain,civ,base=null,exceptKey=null){
  return Object.entries(s.manualCombatOperations||{}).some(([key,op])=>key!==exceptKey&&op.domain===domain&&
    operationSides(domain,op.lastReport).some(([id,where])=>id===civ&&where===(domain==='air'?base:null)));
}
export function domainConflict(s,domain,report){
  const key=domainOperationKey(domain,report);
  return operationSides(domain,report).some(([civ,base])=>domainSideHeld(s,domain,civ,base,key));
}
export function holdDomainOperation(s,domain,report){
  const key=domainOperationKey(domain,report);
  if(!key)return false;
  s.manualCombatOperations??={};
  s.manualCombatOperations[key]={domain,lastReport:structuredClone(report)};
  return true;
}
export function releaseDomainOperation(s,civ,domain,expectedReport){
  const key=domainOperationKey(domain,expectedReport),op=s.manualCombatOperations?.[key];
  if(civ!==s.playerCivilizationId||!operationSides(domain,expectedReport).some(([id])=>id===civ)||!op||
     !sameDomainReport(op.lastReport,expectedReport))return {ok:false,reason:'This operation is no longer under your manual command.'};
  delete s.manualCombatOperations[key];
  return {ok:true,summary:'Automatic campaign resolution restored. No turn advanced.'};
}
export function pruneDomainOperations(s,domain,eligible){
  for(const [key,op] of Object.entries(s.manualCombatOperations||{})){
    if(op.domain===domain&&!eligible(op.lastReport))delete s.manualCombatOperations[key];
  }
}
/** Keep held operations accessible even if their reports age out of the recent report list. */
export function visibleDomainReports(s,domain,civ){
  const mine=r=>r.attackerId===civ||r.defenderId===civ;
  const held=Object.values(s.manualCombatOperations||{}).filter(op=>op.domain===domain&&mine(op.lastReport)).map(op=>op.lastReport);
  const heldKeys=new Set(held.map(r=>domainOperationKey(domain,r)));
  return [...held.reverse(),...domainReports(s,domain).filter(r=>mine(r)&&!heldKeys.has(domainOperationKey(domain,r))).slice(-5).reverse()];
}
