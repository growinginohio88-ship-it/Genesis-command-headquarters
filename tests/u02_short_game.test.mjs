import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { civPace, paceMult, shortDuration, shortEconomyMultiplier, campaignMovementBudget } from '../honor-of-empires/web/src/sim/util.js';
import { cityProductionWork, realmYield } from '../honor-of-empires/web/src/sim/effects.js';
import { researchPointsPerTurn } from '../honor-of-empires/web/src/sim/research_pace.js';
import { createSystems } from '../honor-of-empires/web/src/sim/systems.js';
import { offerExpiresTurn } from '../honor-of-empires/web/src/sim/diplomacy_offers.js';
import { markActionUsed, actionCooldownReason } from '../honor-of-empires/web/src/sim/action_limits.js';
import { paceBuildMult } from '../honor-of-empires/web/src/sim/wonders.js';
import { TECHS } from '../honor-of-empires/web/src/data/rules.js';
import { researchPath, validateResearchPlan } from '../honor-of-empires/web/src/sim/research.js';
const settings={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:false,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',startEra:'medieval',people:'Woodland People',seed:107};
const preview=previewWorld(settings);
const make=gameLength=>Session.newGame({settings:{...settings,gameLength},people:settings.people,playerName:'Pacing QA',homelandId:preview.eligible[0],seed:preview.seed,world:structuredClone(preview.world)});
test('short pacing does not stack with world pace; economic work and strategic timers share the mode',()=>{
 const a=make('long').state,b=structuredClone(make('short').state),id=a.playerCivilizationId,tid=a.civilizations[id].capitalId;
 assert.equal(civPace(b,id),2*civPace(a,id)); assert.equal(cityProductionWork(b,tid),2*cityProductionWork(a,tid));
 assert.equal(shortEconomyMultiplier(b),2); assert.equal(shortDuration(b,7),4); assert.equal(shortDuration(b,1),1); assert.equal(shortDuration(a,7),7);
 assert.equal(offerExpiresTurn(10,b),16); assert.equal(offerExpiresTurn(10,a),22); assert.equal(campaignMovementBudget(b,4),6); assert.equal(campaignMovementBudget(a,4),4); assert.equal(paceBuildMult(b),.5);
 b.settings.pace='Quick'; assert.equal(paceMult(b),1); assert.equal(civPace(b,id),2*civPace(a,id));
 markActionUsed(b,id,'send_inquisitors'); assert.match(actionCooldownReason(b,id,'send_inquisitors'),/2 turns/); b.turn+=2; assert.equal(actionCooldownReason(b,id,'send_inquisitors'),null);
});
test('research is still prerequisite-driven, queued nodes use earned points, and entry baseline survives reload',async()=>{
 const s=make('short'),id=s.playerId,st=s.state; const entry=structuredClone(st.civilizations[id].shortResearchEntry),known=st.research[id].known.length;
 const goal=TECHS.find(t=>t.era==='medieval'&&t.breakthrough&&t.advancesTo),path=researchPath(st,id,goal.id); assert.ok(validateResearchPlan(st,id,goal.id,path));
 assert.ok(s.order({type:'research',techId:goal.id,path:true}).accepted); assert.ok((await s.endTurn()).advanced); assert.ok((await s.endTurn()).advanced);
 assert.ok(s.state.research[id].known.length>known); assert.ok(!s.state.research[id].known.includes(goal.id));
 const restored=Session.fromEnvelope(s.envelope()).session; assert.equal(restored.state.settings.gameLength,'short'); assert.deepEqual(restored.state.civilizations[id].shortResearchEntry,entry); assert.deepEqual(restored.state.research[id],s.state.research[id]);
});
test('25 turns is a target, not an automatic era switch',()=>{
 const s=structuredClone(make('short').state),id=s.playerCivilizationId; s.turn=25; s.research[id].current=null; s.research[id].queue=[];
 createSystems().researchAndEraChecks(s); assert.equal(s.civilizations[id].eraId,'medieval');
 assert.ok(researchPointsPerTurn(s,id,realmYield(s,id))>0);
});
