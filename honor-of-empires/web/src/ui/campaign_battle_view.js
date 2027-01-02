import { builtTrenchLevel } from '../sim/tactics.js';
import { ERA_BY_ID } from '../data/rules.js';
import { battleFormationSnapshot } from '../sim/battle_formation_snapshot.js';
import { renderOverheadField } from '../lab/battle_overhead.js';
/** Adapt a real campaign engagement to the shared BC-06 renderer. No game state is mutated.
 * Blue is always the attacker; Red is always the defender, independent of player allegiance. */
export function campaignBattleView(state,engagement,attackers,defenders,playerId,previewArmyId=null) {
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
 const pressure=Number(engagement.reinforcementPressure??engagement.attackerPressure);
 const share=Number.isFinite(pressure)?100*Math.max(0,pressure)/(100+Math.max(0,pressure)):50;
 const prior=engagement.log?.findLast(x=>x.phase!=='withdrawal'&&x.round<engagement.rounds&&Number.isFinite(x.pressure));
 const priorShare=prior?100*Math.max(0,prior.pressure)/(100+Math.max(0,prior.pressure)):null;
 const lab={state:{...state,armies:{...state.armies,'lab-blue':composite(attackers,'blue',a),'lab-red':composite(defenders,'red',d)}},domain,era,field:engagement.field,target:engagement.territoryId,playerId:a,enemyId:d,viewPlayerId:playerId,roundHistory,initialFormations};
 const own=playerId===a?attackers:defenders,selected=own.find(x=>x.id===previewArmyId),side=playerId===a?'blue':'red';
 const previewLab=selected&&own.length>1?{...lab,state:{...lab.state,armies:{...lab.state.armies,['lab-'+side]:selected}},initialFormations:{...current,[side]:battleFormationSnapshot([selected])}}:null;
 return {lab,previewLab,domain,share,priorShare,canReplay,resolved:!!latest};
}
export function renderCampaignBattle(view,{animate=false,mode='regiments',resolved=view.resolved,aspect}={}){
 return renderOverheadField(!resolved&&view.previewLab?view.previewLab:view.lab,{resolved,animate:resolved&&animate&&view.canReplay,share:view.share,mode,aspect});
}
/** Draws a battlefield into its box in the shape of that box, and again (without replaying) when the phone is turned. */
export function mountBattleField(host,draw){
 if(!host?.getBoundingClientRect)return ()=>{};
 let shown=0;
 const aspect=()=>{const r=host.getBoundingClientRect(),strip=host.querySelector('.ov-orders-strip')?.offsetHeight||0,h=r.height-strip-2;return r.width>60&&h>50?r.width/h:0;};
 const paint=(options={})=>{shown=aspect();host.innerHTML=draw({...options,aspect:shown||undefined});const now=aspect();if(now&&Math.abs(now-(shown||9))/now>.04){shown=now;host.innerHTML=draw({...options,aspect:now});}};
 let observer=null,disposed=false;
 const dispose=()=>{if(disposed)return;disposed=true;globalThis.removeEventListener?.('resize',turned);observer?.disconnect();};
 const turned=()=>{if(!host.isConnected){dispose();return;}const now=aspect();if(now&&Math.abs(now-shown)/now>.04)paint({animate:false});};
 globalThis.addEventListener?.('resize',turned);
 // Release the old battlefield and state when the battle deck is removed.
 const parent=host.closest?.('.modal')?.parentNode;
 if(parent&&typeof MutationObserver!=='undefined'){observer=new MutationObserver(()=>{if(!host.isConnected)dispose();});observer.observe(parent,{childList:true});}
 paint.dispose=dispose;return paint;
}
