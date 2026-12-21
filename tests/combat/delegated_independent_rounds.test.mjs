import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattleLab} from '../../honor-of-empires/web/src/lab/battle_lab_model.js';
import {advanceDelegatedEngagement,createSystems} from '../../honor-of-empires/web/src/sim/systems.js';
import {setEngagementControl} from '../../honor-of-empires/web/src/sim/battle_command.js';
import {GameCore} from '../../honor-of-empires/web/src/core/game_core_shell.js';
import {Session} from '../../honor-of-empires/web/src/sim/session.js';
import {compareOrders} from '../../honor-of-empires/web/src/sim/orders.js';

test('manual command rejects a delegated burst without state mutation',()=>{
 const lab=createBattleLab({era:'industrial',domain:'land',seed:214}),s=lab.state;
 const before=structuredClone(s);
 assert.equal(advanceDelegatedEngagement(s,lab.playerId,lab.key,0).ok,false);
 assert.deepEqual(s,before);
});
for(const mode of ['delegate','observe'])for(const domain of ['land','naval','trench'])test(mode+' '+domain+' burst remains independent of the campaign',()=>{
 const lab=createBattleLab({era:'industrial',domain,seed:214});
 const session=new Session(new GameCore({initialState:lab.state,systems:createSystems(),compareOrders}));
 assert.equal(session.commitImmediate(s=>setEngagementControl(s,lab.playerId,lab.key,mode)).ok,true);
 const before=structuredClone({turn:session.state.turn,calendar:session.state.calendar,research:session.state.research,production:session.state.production,pending:session.pending});
 const r=session.advanceDelegatedRounds(lab.key,0);
 assert.equal(r.ok,true,r.reason);
 assert.ok(r.advanced>=1&&r.advanced<=4);
 assert.equal(r.round,r.advanced);
 assert.equal(session.state.turn,before.turn);
 assert.deepEqual(session.state.calendar,before.calendar);
 assert.deepEqual(session.state.research,before.research);
 assert.deepEqual(session.state.production,before.production);
 assert.deepEqual(session.pending,before.pending);
 const after=structuredClone(session.state);
 assert.equal(session.advanceDelegatedRounds(lab.key,0).ok,false);
 assert.deepEqual(session.state,after);
 if(!r.resolved)assert.equal(session.state.activeEngagements[lab.key].rounds,r.advanced);
});
