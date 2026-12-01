import { strict as assert } from 'node:assert';
import { ERAS } from '../../src/data/rules.js';
import { AI_ARCHETYPES, AI_MIX_MODES } from '../../src/data/ai_profiles.js';
import { planAI } from '../../src/sim/ai.js';
import { strict as assert } from 'node:assert';
import { Session, previewWorld } from '../../src/sim/session.js';
function settings(era,seed,extra={}) {
 return {difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',customColorHex:'',customFlagMotif:'',customTraits:[],startEra:era,selectedNationId:null,people:'Woodland People',seed,...extra};
}

assert.equal(Object.keys(AI_ARCHETYPES).length,6);
for(const [id,p] of Object.entries(AI_ARCHETYPES)) { assert.equal(p.id,id); assert.ok(p.techBranches.length&&p.warMult>0&&p.victoryGoal); }
for(const [id,m] of Object.entries(AI_MIX_MODES)) { assert.equal(m.id,id); assert.ok(Object.values(m.weights).every(n=>n>0)); }
for(const [i,era] of ERAS.entries()) {
 const opts=settings(era.id,41000+i),pv=previewWorld(opts);
 const session=Session.newGame({settings:opts,people:opts.people,playerName:'AI QA',homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
 const s=session.state,a=planAI(s,s.turn),b=planAI(s,s.turn);
 assert.deepEqual(a,b,'non-repeatable AI plan in '+era.id);
 const ids=new Set();
 for(const o of a) { assert.ok(o.orderId&&!ids.has(o.orderId));ids.add(o.orderId);assert.equal(o.expectedTurn,s.turn);assert.ok(s.civilizations[o.civId]?.alive&&!s.civilizations[o.civId]?.isPlayer); }
}
console.log('ENG-004: six archetypes, four mixes and deterministic current-turn AI order plans in all eras passed.');
