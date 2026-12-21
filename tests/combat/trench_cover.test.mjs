import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattleLab,stepBattleLab} from '../../honor-of-empires/web/src/lab/battle_lab_model.js';
import {assetFor} from '../../honor-of-empires/web/src/lab/bc06_assets.js';
import {advanceSelectedEngagement,armyGroupStrength,trenchDeployment,siegeParticipants,setSelectedSiegeAssault,cancelSelectedAssault,releaseSelectedSiege} from '../../honor-of-empires/web/src/sim/systems.js';
import {campaignBattleView,renderCampaignBattle} from '../../honor-of-empires/web/src/ui/campaign_battle_view.js';

function fixture(level=2,tactic='trench_defense'){
 const l=createBattleLab({domain:'trench',era:'industrial',seed:214,trenchLevel:level,attacker:{rifle_division:30},defender:{trench_infantry:30}});
 const s=l.state,blue=s.armies['lab-blue'],red=s.armies['lab-red'];
 s.civilizations[blue.owner].isPlayer=false;
 Object.assign(s.civilizations[red.owner],{isPlayer:true,industrialDoctrine:'trench_attrition'});
 s.playerCivilizationId=red.owner;
 Object.assign(red,{tactic,order:{stance:'defend',targetId:l.target}});
 return {s,l,blue,red};
}
test('exposed army uses attack strength, loses terrain and defend stance, and can return to cover',()=>{
 const {s,l,red,blue}=fixture();
 const deployment=()=>trenchDeployment(s,l.target,red.owner,[red]);
 const options={vs:blue.units,vsCivId:blue.owner,opposingArmies:[blue]};
 for(const tactic of ['hold','skirmish','trench_defense','charge','flank']){
  red.tactic=tactic;
  const leaves=['charge','flank'].includes(tactic);
  assert.equal(deployment().share,leaves?0:1,tactic);
  if(leaves)assert.equal(
   armyGroupStrength(s,red.owner,[red],{...options,defending:true,attacking:false,terrainId:l.target}),
   armyGroupStrength(s,red.owner,[red],{...options,attacking:true,battleTerrain:l.target}));
 }
 red.tactic='trench_defense';red.order.stance='attack';
 assert.equal(deployment().share,0);
 red.order.stance='defend';red.battlePlan='shock_assault';
 assert.equal(deployment().share,0);
 red.battlePlan='standard';
 assert.equal(deployment().share,1);
 s.territories[l.target].owner=blue.owner;
 assert.equal(deployment().level,0);
});
test('stronger trenches change losses and pressure only while occupied',()=>{
 const fight=(level,tactic)=>{
  const {s,l,red}=fixture(level,tactic);
  const res=advanceSelectedEngagement(s,red.owner,l.key,0);
  assert.ok(res.ok,res.reason);
  const row=s.activeEngagements[l.key].log.at(-1);
  assert.equal(row.trench.outside,Number(tactic==='charge'));
  assert.equal(s.turn,0);
  return [row.pressure,row.attackerLost,row.defenderLost,red.hp];
 };
 assert.deepEqual(fight(1,'charge'),fight(3,'charge'));
 const weak=fight(1,'trench_defense'),strong=fight(3,'trench_defense');
 assert.ok(strong[0]<weak[0]);
 assert.ok(strong[1]>=weak[1]&&strong[2]<=weak[2]);
});
test('a split counterattack shows each detachment once and replays the actual orders',()=>{
 const {s,l,red,blue}=fixture();
 const other={...structuredClone(red),id:'red-two',generalId:null,tactic:'charge'};
 s.armies[other.id]=other;
 const e=s.activeEngagements[l.key];e.defenderArmyIds.push(other.id);
 const deployment=trenchDeployment(s,l.target,red.owner,[red,other]);
 assert.equal(deployment.share,.5);
 const view=()=>campaignBattleView(s,s.activeEngagements[l.key],[blue],[red,other],red.owner);
 const planned=renderCampaignBattle(view());
 assert.match(planned,/data-position="trench"/);
 assert.match(planned,/data-position="exposed"/);
 assert.equal([...planned.matchAll(/ov-formation red[^>]*data-after="(\d+)"/g)].reduce((sum,m)=>sum+Number(m[1]),0),60);
 assert.doesNotMatch(renderCampaignBattle(campaignBattleView(s,e,[blue],[red,other],blue.owner)),/data-position="exposed"/);
 const res=advanceSelectedEngagement(s,red.owner,l.key,0);
 assert.ok(res.ok,res.reason);
 assert.deepEqual(s.activeEngagements[l.key].log.at(-1).trench,{level:2,holding:1,outside:1});
 other.tactic='trench_defense';
 assert.ok(view().canReplay);
 const replay=renderCampaignBattle(view(),{animate:true});
 assert.match(replay,/data-position="exposed"/);
 assert.match(replay,/data-position="trench"/);
 assert.doesNotMatch(renderCampaignBattle(view(),{resolved:false}),/data-position="exposed"/);
});
test('all three trench eras field infantry and a delegated defender initially holds',()=>{
 for(const era of ['industrial','modern','future']){
  const l=createBattleLab({domain:'trench',era,seed:214}),s=l.state;
  const v=campaignBattleView(s,s.activeEngagements[l.key],[s.armies['lab-blue']],[s.armies['lab-red']],l.playerId);
  assert.match(renderCampaignBattle(v),/data-position="trench"/,era);
  stepBattleLab(l);
  assert.equal(l.roundHistory[0].trace.trench.holding,1,era);
  assert.ok(l.trenchRecord.after.holding.units);
 }
});
test('only attacking armies siege, and cancel and resume respect stale orders',()=>{
 const l=createBattleLab({domain:'siege',era:'medieval',seed:214}),s=l.state,by=l.playerId,t=l.target;
 const siege=s.cities[t].siege={by,turns:0,walled:true};
 s.armies.idle={...structuredClone(s.armies['lab-blue']),id:'idle',generalId:null,order:null};
 assert.deepEqual(siegeParticipants(s,t,by).map(a=>a.id),['lab-blue']);
 assert.ok(setSelectedSiegeAssault(s,by,t,'lab-blue',by,0,[]).ok);
 assert.equal(cancelSelectedAssault(s,by,t,by,1).ok,false);
 assert.ok(s.armies['lab-blue'].order.assault);
 assert.ok(cancelSelectedAssault(s,by,t,by,0).ok);
 assert.equal(s.armies['lab-blue'].order.assault,false);
 assert.equal(releaseSelectedSiege(s,by,t,by,1).ok,false);
 assert.ok(siege.manualRounds);
 assert.ok(releaseSelectedSiege(s,by,t,by,0).ok);
 assert.equal(siege.manualRounds,undefined);
 assert.equal(s.turn,0);
});
test('unit names select the correct existing silhouettes',()=>{
 for(const [domain,era,id,asset] of [
  ['naval','industrial','uboat_wolfpack','submarine'],['naval','modern','nuclear_sub','submarine'],
  ['naval','renaissance','ship_of_the_line','ship_of_line'],['land','industrial','machine_gun_company','industrial_machinegun'],
  ['land','modern','mech_infantry','modern_mechanized'],['land','future','grav_infantry','future_powered_infantry']])
  assert.ok(assetFor(domain,era,'line',id).endsWith('/'+domain+'_'+asset+'.webp'),id);
});
