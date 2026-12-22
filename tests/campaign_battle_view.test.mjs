import test from 'node:test';
import assert from 'node:assert/strict';
import {battleFormationSnapshot} from '../honor-of-empires/web/src/sim/battle_formation_snapshot.js';
import {campaignBattleView,renderCampaignBattle} from '../honor-of-empires/web/src/ui/campaign_battle_view.js';
import {createBattleLab,stepBattleLab} from '../honor-of-empires/web/src/lab/battle_lab_model.js';

test('BC06 campaign snapshots aggregate exact stacks and weighted readiness',()=>{
 const units=[{units:{spearmen:2},hp:{spearmen:.5}},{units:{spearmen:3,knights:1},hp:{spearmen:1}}];
 const snap=battleFormationSnapshot(units);
 assert.deepEqual(snap.units,{spearmen:5,knights:1});
 assert.equal(snap.hp.spearmen,.8);
 assert.equal(snap.hp.knights,1);
 units[0].units.spearmen=1;
 assert.equal(snap.units.spearmen,5);
});
test('BC06 renders the actual live battle and recorded formation casualties without mutating campaign state',()=>{
 const lab=createBattleLab({era:'industrial',domain:'land',seed:104});
 const st=lab.state,eng=st.activeEngagements[lab.key];
 const view=campaignBattleView(st,eng,[st.armies['lab-blue']],[st.armies['lab-red']],lab.playerId);
 assert.equal(view.canReplay,false);
 assert.match(renderCampaignBattle(view),/data-mode="regiments"/);
 assert.match(renderCampaignBattle(view,{mode:'symbols'}),/data-mode="symbols"/);
 stepBattleLab(lab);
 const active=st.activeEngagements[lab.key];
 assert.ok(active,'the matched forces must survive the opening round');
 assert.ok(active.lastFormationRound);
 const a=active.attackerArmyIds.map(id=>st.armies[id]).filter(Boolean),d=active.defenderArmyIds.map(id=>st.armies[id]).filter(Boolean);
 const frozen=JSON.stringify(st);
 const replay=campaignBattleView(st,active,a,d,lab.playerId);
 assert.equal(replay.resolved,true);
 const html=renderCampaignBattle(replay,{animate:true});
 assert.match(html,/LAST RESOLVED ORDERS/);
 const planned=renderCampaignBattle(replay,{resolved:false,animate:true});
 assert.match(planned,/NEXT ORDERS/);
 assert.doesNotMatch(planned,/class="ov-marching"/);
 assert.match(planned,/Enemy order unknown/);
 assert.match(renderCampaignBattle(replay,{resolved:true}),/LAST RESOLVED ORDERS/);
 assert.match(html,/data-before="\d+"/);
 assert.equal(JSON.stringify(st),frozen);
 assert.deepEqual(active.lastFormationRound.after.blue,battleFormationSnapshot(a));
 assert.deepEqual(active.lastFormationRound.after.red,battleFormationSnapshot(d));
});
test('BC06 never previews an unrecorded enemy order when the player is the defender',()=>{
 const lab=createBattleLab({era:'industrial',domain:'land',seed:104});
 const s=lab.state,e=s.activeEngagements[lab.key];
 const view=campaignBattleView(s,e,[s.armies['lab-blue']],[s.armies['lab-red']],lab.enemyId);
 const html=renderCampaignBattle(view);
 assert.match(html,/class="blue"><b>[^<]+<\/b> Enemy order unknown/);
});
test('BC06 old saves without formation records remain viewable without invented animation',()=>{
 const lab=createBattleLab({era:'modern',domain:'naval',seed:104});
 const s=lab.state,e=s.activeEngagements[lab.key];
 e.rounds=1;e.log=[{round:1,phase:'naval_exchange',attackerTactics:['standoff_fire'],defenderTactics:['escort_screen'],attackerLost:20,defenderLost:35}];
 const view=campaignBattleView(s,e,[s.armies['lab-blue']],[s.armies['lab-red']],lab.playerId);
 assert.equal(view.canReplay,false);
 const html=renderCampaignBattle(view,{animate:true});
 assert.match(html,/Stand-off Fire/);
 assert.ok(!html.includes('class="ov-marching"'));
});

test('assigned fronts and built defender trenches are rendered only from the real campaign state',()=>{
 const lab=createBattleLab({era:'industrial',domain:'land',seed:104}),s=lab.state,e=s.activeEngagements[lab.key],a=s.armies['lab-blue'],d=s.armies['lab-red'];
 const draw=()=>renderCampaignBattle(campaignBattleView(s,e,[a],[d],lab.playerId));
 assert.doesNotMatch(draw(),/ov-assigned-front/);
 s.fronts.test={owner:lab.enemyId,line:[lab.target],armies:[d.id]};
 assert.match(draw(),/ov-assigned-front/);
 s.territories[lab.target].fieldWorks={trenches:2};
 const view=campaignBattleView(s,e,[a],[d],lab.playerId);
 assert.equal(view.domain,'trench');
 assert.match(renderCampaignBattle(view),/works\/trench_/);
 delete s.fronts.test;delete s.territories[lab.target].fieldWorks;
 assert.doesNotMatch(draw(),/ov-assigned-front/);
});
