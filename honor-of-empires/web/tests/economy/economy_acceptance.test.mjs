import { strict as assert } from 'node:assert';
import { TECHS, TECH_BY_ID } from '../../src/data/rules.js';
import { territoryYield, realmYield } from '../../src/sim/effects.js';
import { strict as assert } from 'node:assert';
import { Session, previewWorld } from '../../src/sim/session.js';
function settings(era,seed,extra={}) {
 return {difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',customColorHex:'',customFlagMotif:'',customTraits:[],startEra:era,selectedNationId:null,people:'Woodland People',seed,...extra};
}

for(const tech of TECHS) for(const req of tech.requires||[]) assert.ok(TECH_BY_ID[req],'dangling tech prerequisite '+req);
const opts=settings('renaissance',51001),pv=previewWorld(opts);
const session=Session.newGame({settings:opts,people:opts.people,playerName:'Economy QA',homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
const s=session.state,pid=s.playerCivilizationId,owned=Object.values(s.territories).filter(t=>t.owner===pid);assert.ok(owned.length);
for(const t of owned) for(const [k,v] of Object.entries(territoryYield(s,t.id))) assert.ok(Number.isFinite(v),k+' yield is non-finite');
for(const [k,v] of Object.entries(realmYield(s,pid))) if(typeof v==='number') assert.ok(Number.isFinite(v),k+' realm yield is non-finite');
for(const [k,v] of Object.entries(s.resources[pid])) assert.ok(Number.isFinite(v)&&v>=0,'invalid resource '+k);
console.log('ENG-007: research graph references and live territory/realm resource ledgers passed.');
