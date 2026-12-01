import { strict as assert } from 'node:assert';
import { ERAS } from '../../src/data/rules.js';
import { ROSTER } from '../../src/data/roster.js';
import { MAP, historicalNationAnchor, generateWorld } from '../../src/sim/world.js';
import { Session, previewWorld } from '../../src/sim/session.js';
function settings(era,seed,extra={}) {
 return {difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',customColorHex:'',customFlagMotif:'',customTraits:[],startEra:era,selectedNationId:null,people:'Woodland People',seed,...extra};
}

assert.deepEqual(ERAS.map(e=>e.id),['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']);
for(const era of ERAS) {
 const roster=ROSTER.filter(n=>n.era===era.id); assert.ok(roster.length,'empty roster '+era.id);
 const nation=roster[0];
 for(const seed of [31001,31002,31003]) {
  const opts=settings(era.id,seed,{selectedNationId:nation.id,people:nation.people});
  const preview=previewWorld(opts); assert.ok(preview.eligible.length,'no legal homeland '+era.id+'/'+seed);
  for(const civ of Object.values(preview.world.civs)) {
   assert.ok(MAP.byId.has(civ.capitalId));
   assert.equal(preview.world.owners.get(civ.capitalId),civ.id);
   if(era.id!=='ancient') {
    const aiNation=ROSTER.find(n=>n.id===civ.nationId);
    assert.ok(aiNation,'AI nation identity missing '+civ.displayName);
    assert.equal(aiNation.era,era.id);
    assert.notEqual(aiNation.id,nation.id);
   }
  }
  for(const n of roster) { const [lon,lat]=historicalNationAnchor(n); assert.ok(Number.isFinite(lon)&&Number.isFinite(lat)); }
  if(seed===31001) {
   const session=Session.newGame({settings:opts,people:opts.people,playerName:'Era Acceptance',homelandId:preview.eligible[0],seed:preview.seed,world:preview.world});
   const s=session.state,p=s.civilizations[s.playerCivilizationId];
   assert.equal(p.nationId,nation.id); assert.equal(s.calendar.eraId,era.id); assert.equal(s.territories[p.capitalId].owner,p.id);
   assert.equal(Object.keys(s.territories).length,807);
   for(const civ of Object.values(s.civilizations)) {
    assert.equal(s.territories[civ.capitalId]?.owner,civ.id);
    assert.ok(s.cities[civ.capitalId]&&s.resources[civ.id]&&s.research[civ.id]);
   }
  }
 }
}
assert.throws(()=>generateWorld({seed:1,startEra:'ancient',selectedNationId:ROSTER.find(n=>n.era==='modern').id}),/belongs to modern, not ancient/);
assert.throws(()=>generateWorld({seed:1,startEra:'not-an-era'}),/Unknown starting era/);
console.log('ENG-003: 8 eras × 3 seeds, roster identity, anchors, capital/city and starting-state acceptance passed.');
