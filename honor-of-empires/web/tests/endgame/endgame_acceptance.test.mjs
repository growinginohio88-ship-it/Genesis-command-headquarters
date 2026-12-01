import { strict as assert } from 'node:assert';
import { TECH_BY_ID } from '../../src/data/rules.js';
import { WONDERS, WONDER_BY_ID, validateWonderOrder, ensureWonders } from '../../src/sim/wonders.js';
import { findVictor } from '../../src/sim/victory.js';
import { applyEventChoice, validateEventChoice, ensureHistEvents } from '../../src/sim/events.js';
import { strict as assert } from 'node:assert';
import { Session, previewWorld } from '../../src/sim/session.js';
function settings(era,seed,extra={}) {
 return {difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',customColorHex:'',customFlagMotif:'',customTraits:[],startEra:era,selectedNationId:null,people:'Woodland People',seed,...extra};
}

assert.equal(new Set(WONDERS.map(w=>w.id)).size,WONDERS.length);
for(const w of WONDERS) { assert.equal(WONDER_BY_ID[w.id],w);if(w.requires) assert.ok(TECH_BY_ID[w.requires],'missing wonder prerequisite '+w.requires); }
const opts=settings('modern',61001,{wondersEnabled:true}),pv=previewWorld(opts);
const session=Session.newGame({settings:opts,people:opts.people,playerName:'Endgame QA',homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
const s=session.state,pid=s.playerCivilizationId;assert.equal(findVictor(s),null);ensureWonders(s);
assert.equal(typeof validateWonderOrder(s,pid,'missing','not-a-wonder'),'string');
ensureHistEvents(s);assert.equal(validateEventChoice(s,pid,'missing-event',0),'No matching active event');
assert.equal(applyEventChoice(s,pid,'missing-event',0),false);
console.log('ENG-008: wonder registry, prerequisite integrity, initial victory state and event-choice guard passed.');
