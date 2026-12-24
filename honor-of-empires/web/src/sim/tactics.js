import { ERA_BY_ID, TACTICS, TECH_BY_ID, UNIT_BY_ID } from '../data/rules.js';
import { isFleet, isAirGroup, knows } from './effects.js';
import { navalRole } from './military_industry.js';

/** An era's signature tactic stays in the drill book for the following era too (or through `lastEra`),
 *  so each era offers its own tactic plus the one carried over from the age before. */
function eraTacticOpen(tactic, index) {
  if (!tactic.era) return true;
  const first = ERA_BY_ID[tactic.era]?.index ?? 0;
  const last = tactic.lastEra ? (ERA_BY_ID[tactic.lastEra]?.index ?? first) : first + 1;
  return index >= first && index <= last;
}
export function tacticsFor(state, army) {
  if(!army||isAirGroup(army))return [];
  const era = state.civilizations[army.owner]?.eraId || 'ancient';
  const index = ERA_BY_ID[era]?.index ?? 0;
  return Object.entries(TACTICS).filter(([, tactic]) =>
    Boolean(tactic.naval) === isFleet(army)
    && eraTacticOpen(tactic, index)
    && index >= (tactic.from ?? 0)
    && index <= (tactic.through ?? Infinity));
}

export function builtTrenchLevel(state,territoryId,defenderId){
  const tile=state.territories?.[territoryId];
  return tile?.owner===defenderId?Math.max(0,Math.min(3,Number(tile.fieldWorks?.trenches)||0)):0;
}
/** Does this siege weapon or gun serve the tactic? */
const servesTactic=(u,tactic)=>!!u&&(u.role==='siege'||u.role==='art')&&(!tactic.ownAge||ERA_BY_ID[u.era]?.index<=ERA_BY_ID[tactic.era]?.index);
/** 0..1: a quarter of the army as siege weapons gives the tactic its full effect. */
export function engineShare(units,tactic){let all=0,k=0;for(const [id,n] of Object.entries(units||{})){all+=n;if(servesTactic(UNIT_BY_ID[id],tactic))k+=n;}return all?Math.min(1,4*k/all):0;}
/** Share of the enemy's defence bonus this army breaks with the tactic. */
export const breachShare=(tactic,units)=>tactic?.breach?tactic.breach/100*engineShare(units,tactic):0;
export function tacticEligibility(state, army, id, context={}) {
  const tactic = tacticsFor(state, army).find(([key]) => key === id)?.[1];
  if (!tactic) return 'That tactic is unavailable for this force or era.';
  // A doctrine is not a constructed defensive position. Recheck on every combat round.
  if (id === 'trench_defense') {
    if (!knows(state, army.owner, 'trench_warfare')) return 'Requires Trench Warfare.';
    const tile = state.territories?.[army.territoryId];
    if (tile?.owner !== army.owner || !(tile.fieldWorks?.trenches > 0)) {
      return 'Requires a constructed trench line in this army’s territory.';
    }
  }
  if (tactic.requires && !knows(state, army.owner, tactic.requires)) {
    return `Requires ${TECH_BY_ID[tactic.requires]?.name || tactic.requires}.`;
  }
  const units=Object.entries(army.units||{}).filter(([uid,n])=>n>0&&UNIT_BY_ID[uid]&&(!UNIT_BY_ID[uid].requires||knows(state,army.owner,UNIT_BY_ID[uid].requires))).map(([uid])=>UNIT_BY_ID[uid]);
  if(id==='trench_defense'){
    const engagement=Object.values(state.activeEngagements||{}).find(e=>e.status==='active'&&e.territoryId===army.territoryId&&[...(e.attackerArmyIds||[]),...(e.defenderArmyIds||[])].includes(army.id));
    if(!knows(state,army.owner,'trench_warfare'))return 'Requires Trench Warfare.';
    if(context.defending===false||engagement?.attackerId===army.owner)return 'Trench Defense is a defending tactic.';
    if(!builtTrenchLevel(state,army.territoryId,army.owner))return 'Build a trench line in this territory first.';
  }
  const role={wolfpack:'submarine',asw_hunt:'screen',carrier_strike:'carrier'}[id];
  if(role&&!units.some(u=>navalRole(u)===role&&(id!=='carrier_strike'||(u.carrierAir?.requiresTech||[]).every(t=>knows(state,army.owner,t)))))return 'Requires operational '+role+' ships in this fleet.';
  if(id==='missile_salvo'&&!units.some(u=>u.naval&&/missile|railgun|laser|antimatter|plasma/.test(u.id)))return 'Requires missile-capable or advanced ranged warships.';
  if(tactic.enginePct){
    if(!units.some(u=>servesTactic(u,tactic)))return tactic.ownAge?`Requires siege weapons of the ${ERA_BY_ID[tactic.era].name} Age or older in this army.`:'Requires siege weapons or artillery in this army.';
    if(context.defending)return `${tactic.name} is an attacking tactic.`;
  }
  if(id==='armored_breakthrough'&&!units.some(u=>u.role==='armor'))return 'Requires armored units.';
  return true;
}
