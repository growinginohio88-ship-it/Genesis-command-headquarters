import test from 'node:test';
import assert from 'node:assert/strict';
import { ADVISOR_LEVELS, ADVISOR_ART, FOUNDING_LESSONS, normalizeAdvisor, advisorLevel, matchesAdvisorOrder, milestoneFor } from '../honor-of-empires/web/src/ui/advisor.js';
import { paintingPresentation } from '../honor-of-empires/web/src/ui/portrait_forge.js';
import { ERAS } from '../honor-of-empires/web/src/data/rules.js';
import { Session, previewWorld, encodeSession } from '../honor-of-empires/web/src/sim/session.js';
import { decodeStoredSave } from '../honor-of-empires/web/src/sim/save_codec.js';
test('all eight eras have distinct existing feminine artwork and shared lessons',()=>{
 assert.deepEqual(ADVISOR_LEVELS,['full','milestones','off']);
 assert.deepEqual(Object.keys(ADVISOR_ART),ERAS.map(e=>e.id));
 assert.equal(new Set(Object.values(ADVISOR_ART).map(x=>x[0])).size,8);
 for(const [id] of Object.values(ADVISOR_ART))assert.equal(paintingPresentation(id),'female');
 assert.deepEqual(FOUNDING_LESSONS.map(l=>l.id),['government','faith','cities','council','governor','research','military','diplomacy','turn']);
});
test('only the appropriate accepted action type advances each lesson',()=>{
 const lesson=id=>FOUNDING_LESSONS.find(l=>l.id===id);
 assert.equal(matchesAdvisorOrder(lesson('council'),{type:'assign_council',gpId:null}),false);
 assert.equal(matchesAdvisorOrder(lesson('governor'),{type:'assign_gp',role:'general'}),false);
 assert.equal(matchesAdvisorOrder(lesson('governor'),{type:'assign_gp',role:'governor'}),true);
 assert.equal(matchesAdvisorOrder(lesson('diplomacy'),{type:'diplomacy',action:'declare_war'}),false);
 assert.equal(matchesAdvisorOrder(lesson('diplomacy'),{type:'diplomacy',action:'propose_trade'}),true);
 assert.equal(advisorLevel('invalid'),'full');
});
test('milestones require actual unlocks and are never repeated once seen',()=>{
 const st={civilizations:{c:{alive:true}},research:{c:{known:[]}},diplomacy:{'c|e':{status:'peace'}},territories:{},resources:{c:{food:10,gold:10}}};
 assert.equal(milestoneFor(st,'c'),null);
 st.diplomacy['c|e'].status='war';
 assert.equal(milestoneFor(st,'c').id,'war');
 assert.equal(milestoneFor(st,'c',['war']),null);
 st.research.c.known.push('sailing');
 assert.equal(milestoneFor(st,'c',['war']).id,'naval');
 assert.deepEqual(normalizeAdvisor({step:999,seen:['war','war','unknown']}),{step:9,finished:false,seen:['war']});
});
test('advisor progress survives a real compressed session save',()=>{
 const settings={startEra:'ancient',difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',people:'Woodland People',seed:20261211};
 const pv=previewWorld(settings);
 const s=Session.newGame({settings,people:settings.people,playerName:'Advisor test',homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
 s.advisorProgress={step:3,finished:false,seen:['war']};
 const loaded=Session.fromEnvelope(decodeStoredSave(encodeSession(s).text));
 assert.ok(loaded.session,loaded.error);
 assert.deepEqual(loaded.session.advisorProgress,s.advisorProgress);
 assert.deepEqual(loaded.session.state.resources,s.state.resources);
});
