/**
 * P0 save/load acceptance suite using the production Session and codec path.
 * Deterministic campaign fixtures are created through the real world generator.
 */
import { strict as assert } from 'node:assert';
import {
  Session, previewWorld, encodeSession, readSlot, saveToSlot, exportSlot, importToSlot,
  deleteSlot, SAVE_PREFIX, migrateZones, migrateTerritories, migrateAutomation, migrateNationIdentity,
} from '../honor-of-empires/web/src/sim/session.js';
import { decodeStoredSave, SAVE_MAGIC } from '../honor-of-empires/web/src/sim/save_codec.js';
import { ZONE_ALIASES } from '../honor-of-empires/web/src/data/sea_zones.js';
import { TERRITORY_SPLITS } from '../honor-of-empires/web/src/data/territory_splits.js';

let passed=0, failed=0;
async function test(name,fn) {
  try { await fn(); console.log('  PASS  ' + name); passed++; }
  catch(e) { console.error('  FAIL  ' + name + '\n         ' + (e.stack || e.message)); failed++; }
}
function settings(seed) {
  return {
    difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,
    pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',
    customColorHex:'',customFlagMotif:'',customTraits:[],startEra:'ancient',selectedNationId:null,
    people:'Woodland People',seed,
  };
}
function newSession(seed=20261201) {
  const opts=settings(seed), pv=previewWorld(opts);
  assert.ok(pv.eligible.length>0,'world generator returned no legal starts');
  return Session.newGame({settings:opts,people:opts.people,playerName:'Reliability Test Realm',homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
}
function memoryStorage() {
  const map=new Map();
  return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),_map:map};
}
function criticalState(st) {
  return {
    turn:st.turn,calendar:st.calendar,
    owners:Object.fromEntries(Object.entries(st.territories).map(([id,t])=>[id,t.owner??null])),
    cities:st.cities,armies:st.armies,resources:st.resources,
    research:Object.fromEntries(Object.entries(st.research||{}).map(([id,r])=>[id,r.known||[]])),
    diplomacy:Object.fromEntries(Object.entries(st.diplomacy||{}).map(([id,r])=>[id,r.status||null])),
  };
}
console.log('=== CODE-WO-016 Save/Load Acceptance ===\n');

await test('Round-trip identity preserves critical state through compressed save/load/re-save',()=>{
  const s=newSession(20261201), before=criticalState(s.state), first=encodeSession(s);
  assert.ok(first.text.startsWith(SAVE_MAGIC));
  const loaded=Session.fromEnvelope(decodeStoredSave(first.text));
  assert.ok(loaded.session,loaded.error);
  const second=encodeSession(loaded.session), again=Session.fromEnvelope(decodeStoredSave(second.text));
  assert.ok(again.session,again.error);
  assert.deepEqual(criticalState(again.session.state),before);
});
await test('Migration fixtures exercise zone aliases, territory splits, automation, and nation identity',()=>{
  const s=newSession(20261202), legacy=JSON.parse(JSON.stringify(s.envelope()));
  const alias=Object.entries(ZONE_ALIASES)[0]; assert.ok(alias);
  legacy.legacyZoneFixture=alias[0];
  const split=Object.entries(TERRITORY_SPLITS).find(([parent,kids])=>legacy.committedState.territories[parent]&&kids.length);
  assert.ok(split);
  const [parent,kids]=split, child=kids[0];
  delete legacy.committedState.territories[child];
  const pid=legacy.committedState.playerCivilizationId;
  const owned=Object.values(legacy.committedState.territories).find(t=>t.owner===pid); assert.ok(owned);
  owned.automation=true; owned.governorId=null;
  const civ=legacy.committedState.civilizations[pid];
  delete civ.rosterId; delete civ.nationId; delete civ.flagDescription; delete civ.uniqueUnit;
  const z=migrateZones(legacy); assert.equal(z.legacyZoneFixture,alias[1]);
  const t=migrateTerritories(z); assert.ok(t.committedState.territories[child]);
  const a=migrateAutomation(t); assert.equal(a.committedState.territories[owned.id].automation,false);
  const n=migrateNationIdentity(a);
  assert.equal(n.committedState.civilizations[pid].rosterId,null);
  assert.equal(n.committedState.civilizations[pid].nationId,null);
  assert.equal(n.committedState.civilizations[pid].flagDescription,'');
  assert.equal(n.committedState.civilizations[pid].uniqueUnit,null);
  const loaded=Session.fromEnvelope(legacy);
  assert.ok(loaded.session,loaded.error);
  assert.ok(loaded.session.state.territories[child]);
  assert.equal(loaded.session.state.territories[owned.id].automation,false);
});
await test('Corrupt and unsupported saves fail safely with structured outcomes',()=>{
  const storage=memoryStorage();
  storage.setItem(SAVE_PREFIX+'bad-json','{"envelopeVersion":');
  storage.setItem(SAVE_PREFIX+'bad-compressed',SAVE_MAGIC+String.fromCharCode(0xffff));
  assert.deepEqual(readSlot(storage,'bad-json'),{corrupt:true});
  assert.deepEqual(readSlot(storage,'bad-compressed'),{corrupt:true});
  assert.throws(()=>decodeStoredSave('{not-json'));
  const unsupported=Session.fromEnvelope({envelopeVersion:999,schemaVersion:1,committedState:{}});
  assert.equal(unsupported.session,null); assert.equal(unsupported.kind,'unsupported-schema');
});
await test('Intelligence memory persists while current visibility is rebuilt on load',()=>{
  const s=newSession(20261203), env=s.envelope(), pid=s.playerId;
  assert.ok(Array.isArray(env.intelligence[pid].explored));
  assert.ok(env.intelligence[pid].knownTerritories && typeof env.intelligence[pid].knownTerritories==='object');
  assert.equal(Object.hasOwn(env.intelligence[pid],'visible'),false);
  const loaded=Session.fromEnvelope(env);
  assert.ok(loaded.session,loaded.error);
  assert.ok(Array.isArray(loaded.session.intelligence[pid].visible));
  assert.ok(loaded.session.intelligence[pid].visible.includes(loaded.session.state.civilizations[pid].capitalId));
  assert.deepEqual(loaded.session.intelligence[pid].explored,env.intelligence[pid].explored);
});
await test('Queued orders are restored and revalidated; invalid and stale orders are dropped',()=>{
  const s=newSession(20261204);
  const accepted=s.order({type:'rename',kind:'civ',id:s.playerId,name:'Queued Realm Name'});
  assert.equal(accepted.accepted,true,accepted.reason);
  const env=s.envelope();
  env.queuedOrders.push({orderId:'bad-unknown',expectedTurn:s.state.turn,civId:s.playerId,type:'not_a_real_order'});
  env.queuedOrders.push({orderId:'external-order-123',expectedTurn:s.state.turn,civId:s.playerId,type:'rename',kind:'civ',id:s.playerId,name:'Injected Name'});
  env.queuedOrders.push({orderId:'bad-stale',expectedTurn:s.state.turn-1,civId:s.playerId,type:'rename',kind:'civ',id:s.playerId,name:'Stale Name'});
  const loaded=Session.fromEnvelope(env);
  assert.ok(loaded.session,loaded.error);
  assert.equal(loaded.restoredOrders,1);
  assert.equal(loaded.session.pending.length,1);
  assert.equal(loaded.session.pending[0].name,'Queued Realm Name');
});
await test('Five-turn simulation remains coherent with save/load between every turn',async()=>{
  let s=newSession(20261205);
  for(let i=0;i<5;i++){
    const result=await s.endTurn();
    assert.equal(result.advanced,true,result.reason||('turn '+(i+1)+' did not advance'));
    const loaded=Session.fromEnvelope(encodeSession(s).env);
    assert.ok(loaded.session,loaded.error);
    s=loaded.session;
    assert.equal(s.state.turn,i+1);
    assert.equal(s.state.meta.lastCommittedTurn,i+1);
    assert.ok(Object.values(s.state.territories).every(t=>t&&typeof t.id==='string'));
  }
});
await test('Slot storage supports save, read, export, import, and delete',()=>{
  const storage=memoryStorage(),s=newSession(20261206);
  saveToSlot(storage,'1',s);
  const env=readSlot(storage,'1'); assert.ok(env&&!env.corrupt);
  const exported=exportSlot(storage,'1'); assert.ok(typeof exported==='string'&&exported.startsWith(SAVE_MAGIC));
  const imported=importToSlot(storage,'2',exported);
  assert.equal(imported.state.campaignId,s.state.campaignId);
  assert.ok(readSlot(storage,'2'));
  deleteSlot(storage,'1'); assert.equal(readSlot(storage,'1'),null);
});

await test('Cumulative playtime survives save/load and is included in metadata',()=>{
  const s=newSession(20261208);
  s.playtimeMs=60000;
  s._playStartedAt=Date.now()-15000;
  const env=s.envelope();
  assert.ok(env.playtimeMs>=75000);
  const loaded=Session.fromEnvelope(env);
  assert.ok(loaded.session,loaded.error);
  assert.equal(loaded.session.playtimeMs,env.playtimeMs);
  const roundTrip=encodeSession(loaded.session).env;
  assert.ok(roundTrip.playtimeMs>=env.playtimeMs);
});

await test('Storage quota failure never deletes or overwrites the last valid save',()=>{
  const storage=memoryStorage(),s=newSession(20261207),key=SAVE_PREFIX+'1';
  const previous='PREVIOUS_VALID_SAVE';
  storage.setItem(key,previous);
  const originalSet=storage.setItem;
  storage.setItem=(k,v)=>{ if(k===key) throw new Error('QuotaExceededError'); originalSet(k,v); };
  let removeCalls=0;
  const originalRemove=storage.removeItem;
  storage.removeItem=k=>{ if(k===key) removeCalls++; originalRemove(k); };
  assert.throws(()=>saveToSlot(storage,'1',s),/QuotaExceededError/);
  assert.equal(storage.getItem(key),previous);
  assert.equal(removeCalls,0);
});
console.log('\n'+passed+' passed, '+failed+' failed');
process.exit(failed?1:0);
