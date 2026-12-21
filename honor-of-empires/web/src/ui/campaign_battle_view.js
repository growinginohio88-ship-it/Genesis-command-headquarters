import { builtTrenchLevel } from '../sim/tactics.js';
import { trenchDeployment } from '../sim/systems.js';
import { engagementControlOf } from '../sim/battle_command.js';
import { ERA_BY_ID } from '../data/rules.js';
import { battleFormationSnapshot } from '../sim/battle_formation_snapshot.js';
import { renderOverheadField } from '../lab/battle_overhead.js';
/** Adapt a real campaign engagement to the shared BC-06 renderer. No game state is mutated.
 * Blue is always the attacker; Red is always the defender, independent of player allegiance. */
export function campaignBattleView(state,engagement,attackers,defenders,playerId) {
 const a=engagement.attackerId,d=engagement.defenderId;
 const era=[state.civilizations[a]?.eraId,state.civilizations[d]?.eraId].filter(id=>ERA_BY_ID[id]).sort((x,y)=>ERA_BY_ID[y].index-ERA_BY_ID[x].index)[0]||'ancient';
 const current={blue:battleFormationSnapshot(attackers),red:battleFormationSnapshot(defenders)};
 const composite=(armies,side,owner)=>({...armies[0],id:armies[0]?.id,owner,...current[side]});
 const latest=engagement.log?.findLast(x=>x.phase!=='withdrawal'&&x.round===engagement.rounds);
 const record=engagement.lastFormationRound?.round===engagement.rounds?engagement.lastFormationRound:null;
 const same=(a,b)=>JSON.stringify(a.units)===JSON.stringify(b.units)&&Object.keys(a.hp).every(id=>Math.abs(a.hp[id]-(b.hp[id]??1))<1e-8);
 const canReplay=!!latest&&!!record&&same(current.blue,record.after.blue)&&same(current.red,record.after.red);
 const initialFormations=canReplay?record.before:current;
 const roundHistory=latest?[{trace:latest,formations:canReplay?record:{before:current,after:current},losses:{blue:{round:latest.attackerLost||0},red:{round:latest.defenderLost||0}}}]:[];
 const trenches=engagement.naval?0:builtTrenchLevel(state,engagement.territoryId,d);
 const domain=engagement.naval?'naval':trenches?'trench':'land';
 const pressure=Number(engagement.attackerPressure);
 const share=Number.isFinite(pressure)?100*Math.max(0,pressure)/(100+Math.max(0,pressure)):50;
 const prior=engagement.log?.findLast(x=>x.phase!=='withdrawal'&&x.round<engagement.rounds&&Number.isFinite(x.pressure));
 const priorShare=prior?100*Math.max(0,prior.pressure)/(100+Math.max(0,prior.pressure)):null;
 const lab={state:{...state,armies:{...state.armies,'lab-blue':composite(attackers,'blue',a),'lab-red':composite(defenders,'red',d)}},domain,era,target:engagement.territoryId,playerId:a,enemyId:d,viewPlayerId:playerId,roundHistory,initialFormations};
 if(trenches){
   // Keep unrevealed orders private. A recorded round uses the actual command,
   // even after a general clears a temporary plan or the player changes orders.
   const controlled=defenders.filter(a=>a.owner===playerId&&engagementControlOf(state,a)!=='delegate');
   const line=trenchDeployment(state,lab.target,d,controlled);
   lab.trenchPlan={holding:battleFormationSnapshot(defenders.filter(a=>!line.sorties.has(a))),
     outside:battleFormationSnapshot(line.outside)};
   if(canReplay&&record.trench)lab.trenchRecord=record.trench;
 }
 return {lab,domain,share,priorShare,canReplay,resolved:!!latest};
}
export function renderCampaignBattle(view,{animate=false,mode='regiments',resolved=view.resolved}={}){
 return renderOverheadField(view.lab,{resolved,animate:resolved&&animate&&view.canReplay,share:view.share,mode});
}
