import test from 'node:test';
import assert from 'node:assert/strict';
import { coordinateVoyage } from '../honor-of-empires/web/src/sim/ai.js';
import { terr, MAP } from '../honor-of-empires/web/src/sim/world.js';
import { ZONES, zonesOf, voyagePath, voyageRange, canSailDeep, navalZoneBlocker, armyLiftPersonnel, fleetLiftPersonnel } from '../honor-of-empires/web/src/sim/sea.js';
import { validateOrder } from '../honor-of-empires/web/src/sim/orders.js';
function fixture(){
 const zone=[...ZONES.values()].find(z=>z.kind==='coastal'&&z.land.some(a=>z.land.some(b=>a!==b&&!terr(a).adj.includes(b))));
 const home=zone.land.find(a=>zone.land.some(b=>a!==b&&!terr(a).adj.includes(b))),target=zone.land.find(b=>b!==home&&!terr(home).adj.includes(b));
 const remote=[...ZONES.values()].find(z=>z.kind==='coastal'&&z.id!==zone.id&&z.nb.includes(zone.id)&&!z.land.includes(home)&&!z.land.includes(target));
 const s={turn:10,civilizations:{player:{id:'player',alive:true,isPlayer:true},enemy:{id:'enemy',alive:true}},territories:Object.fromEntries(MAP.ids.map(id=>[id,{id,owner:id===home?'player':id===target?'enemy':'neutral'}])),cities:{[home]:{buildings:['harbor']}},research:{player:{known:['sailing','shipbuilding']}},diplomacy:{'enemy|player':{status:'war'}},greatPeople:{},armies:{},resources:{player:{gold:1000}},activeEngagements:{}};
 const army={id:'land',owner:'player',territoryId:home,units:{warriors:3}};
 s.armies.land=army;
 const add=(id,location,units,auto=true,owner='player')=>{const f={id,owner,territoryId:location,units,auto,generalId:id+'-gp',morale:80};s.armies[id]=f;s.greatPeople[f.generalId]={id:f.generalId,civId:owner,alive:true,role:'general',assignment:id};return f;};
 return {s,zone,home,target,remote,army,add};
}
test('same sea lift cannot be reserved twice beyond capacity',()=>{
 const {s,home,target,army,add}=fixture();
 const fleet=add('lift',home,{cog:2}),reserved=new Map(),assigned=new Set(),orders=[];
 const opts={fleets:[fleet],reserved,assigned,emit:o=>{orders.push(o);return true;}};
 assert.equal(coordinateVoyage(s,army,target,opts).ready,true);
 assert.equal(reserved.get(fleet.id),armyLiftPersonnel(army));
 assert.equal(coordinateVoyage(s,{...army,id:'second',units:{warriors:2}},target,opts).ready,false);
 assert.equal(reserved.get(fleet.id),armyLiftPersonnel(army));assert.equal(orders.length,0);
 assert.equal(coordinateVoyage(s,{...army,id:'third',units:{warriors:1}},target,opts).ready,true);
 assert.equal(reserved.get(fleet.id),armyLiftPersonnel({warriors:4}));assert.ok(reserved.get(fleet.id)<=fleetLiftPersonnel(fleet));
});
test('only delegated player fleets stage; a real escort is sent to clear a blocked route',()=>{
 const {s,zone,home,target,army,add}=fixture();
 // Restrict competing start zones with real hostile fleets.
 const route=voyagePath(home,target,voyageRange(s,'player'),canSailDeep(s,'player'));assert.ok(route);
 for(const z of zonesOf(home))add('hostile-'+z,z,{galley:2},false,'enemy');
 const escort=add('escort',home,{galley:2},false);
 const orders=[],assigned=new Set(),opts={fleets:[escort],assigned,emit:o=>{orders.push(o);return validateOrder({...o,civId:'player',orderId:'esc',delegatedCommand:true},s,[])===true;}};
 assert.equal(coordinateVoyage(s,army,target,opts).ready,false);assert.equal(orders.length,0);
 escort.auto=true;
 assert.equal(coordinateVoyage(s,army,target,opts).ready,false);
 assert.equal(orders.length,1);assert.equal(orders[0].stance,'attack');assert.ok(navalZoneBlocker(s,'player',orders[0].targetId));
 assert.ok(assigned.has(escort.id));
});

test('manual overseas objective can wait for an actual delegated escort without moving the army early',()=>{
 const {s,zone,home,target,army,add}=fixture();
 for(const z of zonesOf(home))add('hostile-'+z,z,{galley:2},false,'enemy');
 const lift=add('lift',home,{cog:2},true),escort=add('escort',home,{galley:2},false);
 const order={orderId:'manual',civId:'player',type:'army_move',armyId:army.id,targetId:target,stance:'attack'};
 assert.notEqual(validateOrder(order,s,[]),true);
 escort.auto=true;
 assert.equal(validateOrder(order,s,[]),true);
 assert.equal(army.territoryId,home);
 assert.notEqual(validateOrder(order,s,[{orderId:'stop',civId:'player',type:'army_stop',armyId:escort.id}]),true);
});
