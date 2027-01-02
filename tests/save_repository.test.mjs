/**
 * CODE-WO-024 — IndexedDB save repository acceptance.
 * The fake IndexedDB adapter preserves request/transaction event ordering so the production
 * repository API is exercised without requiring a browser or external test dependency.
 */
import { strict as assert } from 'node:assert';
import { Session, previewWorld, SAVE_PREFIX } from '../honor-of-empires/web/src/sim/session.js';
import { openSaveRepository, latestContinue } from '../honor-of-empires/web/src/sim/save_repository.js';

function clone(value) { return value == null ? value : structuredClone(value); }
class FakeRequest { constructor() { this.result = undefined; this.error = null; this.onsuccess = null; this.onerror = null; } }
class FakeTransaction {
  constructor(db, names, mode) {
    this.db=db; this.names=Array.isArray(names)?names:[names]; this.mode=mode;
    this.oncomplete=null; this.onabort=null; this.onerror=null; this.pending=0; this.timer=null; this.aborted=false;
  }
  objectStore(name) {
    if (!this.names.includes(name)) throw new Error('Store not in transaction: '+name);
    return new FakeObjectStore(this,this.db.stores.get(name));
  }
  request(fn) {
    const req=new FakeRequest(); this.pending++; clearTimeout(this.timer);
    setTimeout(()=>{
      if(this.aborted)return;
      try { req.result=fn(); req.onsuccess?.({target:req}); }
      catch(error){req.error=error;req.onerror?.({target:req});this.onerror?.({target:this});}
      this.pending--;
      this.scheduleComplete();
    },0);
    return req;
  }
  scheduleComplete() {
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>{if(!this.aborted&&this.pending===0)this.oncomplete?.({target:this});},5);
  }
  abort() { this.aborted=true; clearTimeout(this.timer); setTimeout(()=>this.onabort?.({target:this}),0); }
}
class FakeObjectStore {
  constructor(tx,map){this.tx=tx;this.map=map;}
  get(key){return this.tx.request(()=>clone(this.map.get(key)));}
  getAll(){return this.tx.request(()=>[...this.map.values()].map(clone));}
  put(value){return this.tx.request(()=>{this.map.set(value.id ?? value.key,clone(value));return value.id ?? value.key;});}
  delete(key){return this.tx.request(()=>this.map.delete(key));}
  clear(){return this.tx.request(()=>this.map.clear());}
}
class FakeDatabase {
  constructor(){this.stores=new Map();this.objectStoreNames={contains:name=>this.stores.has(name)};}
  createObjectStore(name){const map=new Map();this.stores.set(name,map);return new FakeObjectStore(new FakeTransaction(this,[name],'readwrite'),map);}
  transaction(names,mode){return new FakeTransaction(this,names,mode);}
  close(){}
}
class FakeIndexedDB {
  constructor(){this.db=null;}
  open(){
    const req=new FakeRequest();
    setTimeout(()=>{
      const fresh=!this.db;
      if(fresh)this.db=new FakeDatabase();
      req.result=this.db;
      if(fresh)req.onupgradeneeded?.({target:req});
      req.onsuccess?.({target:req});
    },0);
    return req;
  }
}
class MigrationMarkerFailureDB extends FakeDatabase {
  transaction(names, mode) {
    const tx = super.transaction(names, mode);
    const original = tx.objectStore.bind(tx);
    tx.objectStore = name => {
      const store = original(name);
      if (name === 'meta' && mode === 'readwrite') {
        const put = store.put.bind(store);
        store.put = value => {
          if (value?.key === 'legacyLocalStorageImported') throw new Error('Migration marker quota failure');
          return put(value);
        };
      }
      return store;
    };
    return tx;
  }
}
class MigrationMarkerFailureIDB {
  open() {
    const req = new FakeRequest();
    setTimeout(() => {
      const db = new MigrationMarkerFailureDB();
      req.result = db;
      req.onupgradeneeded?.({ target: req });
      req.onsuccess?.({ target: req });
    }, 0);
    return req;
  }
}
class QuotaFailingDatabase extends FakeDatabase {
  constructor(){super();this.failStagingWrites=false;}
  transaction(names,mode) {
    const tx=super.transaction(names,mode), original=tx.objectStore.bind(tx);
    tx.objectStore=name=>{
      const store=original(name);
      if(name==='staging' && this.failStagingWrites) {
        store.put=()=>{throw new Error('QuotaExceededError: staging write refused');};
      }
      return store;
    };
    return tx;
  }
}
class QuotaFailingIDB {
  constructor(){this.db=null;}
  open(){
    const req=new FakeRequest();
    setTimeout(()=>{
      const fresh=!this.db;
      if(fresh)this.db=new QuotaFailingDatabase();
      req.result=this.db;
      if(fresh)req.onupgradeneeded?.({target:req});
      req.onsuccess?.({target:req});
    },0);
    return req;
  }
}
function memoryStorage(initial={}) {
  const values=new Map(Object.entries(initial));
  return {getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k),_values:values};
}
function makeSession(seed=20261224) {
  const settings={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',customColorHex:'',customFlagMotif:'',customTraits:[],startEra:'ancient',selectedNationId:null,people:'Woodland People',seed};
  const preview=previewWorld(settings);
  assert.ok(preview.eligible.length);
  return Session.newGame({settings,people:settings.people,playerName:'Repository Test Realm',homelandId:preview.eligible[0],seed:preview.seed,world:preview.world});
}
let passed=0,failed=0;
async function test(name,fn){try{await fn();console.log('  PASS  '+name);passed++;}catch(e){console.error('  FAIL  '+name+'\n         '+(e.stack||e.message));failed++;}}
console.log('=== CODE-WO-024 IndexedDB Save Repository ===\n');

await test('Legacy localStorage saves migrate to IndexedDB without deleting originals',async()=>{
  const s=makeSession(20261224),env=s.envelope();
  const legacy=memoryStorage({[SAVE_PREFIX+'auto']:JSON.stringify(env),[SAVE_PREFIX+'2']:JSON.stringify(env)});
  const repo=await openSaveRepository({indexedDB:new FakeIndexedDB(),legacyStorage:legacy});
  assert.ok(await repo.getEnvelope('autosave:1'));
  assert.ok(await repo.getEnvelope('manual:2'));
  assert.equal(legacy.getItem(SAVE_PREFIX+'auto'),JSON.stringify(env));
  assert.equal(legacy.getItem(SAVE_PREFIX+'2'),JSON.stringify(env));
});

await test('Autosave ring rotates through three independent records',async()=>{
  const repo=await openSaveRepository({indexedDB:new FakeIndexedDB(),legacyStorage:memoryStorage()});
  for(let i=0;i<4;i++){const s=makeSession(20261230+i);await repo.saveAutosave(s);}
  const records=await repo.getAutosaves();
  assert.equal(records.filter(Boolean).length,3);
  assert.ok(await repo.latestAutosave());
  assert.equal((await repo.getEnvelope((await repo.latestAutosave()).id)).committedState.turn,0);
});

await test('Ten manual slots reject accidental overwrite and allow explicit replacement',async()=>{
  const repo=await openSaveRepository({indexedDB:new FakeIndexedDB(),legacyStorage:memoryStorage()});
  const first=makeSession(20261240),second=makeSession(20261241);
  await repo.saveManual(10,first);
  await assert.rejects(()=>repo.saveManual(10,second),/already occupied/);
  await repo.saveManual(10,second,{overwrite:true});
  const env=await repo.getEnvelope('manual:10');
  assert.equal(env.committedState.campaignId,second.state.campaignId);
  assert.equal((await repo.getManualSlots()).length,10);
});

await test('Manual saves are isolated from autosave rotation',async()=>{
  const repo=await openSaveRepository({indexedDB:new FakeIndexedDB(),legacyStorage:memoryStorage()});
  const manual=makeSession(20261250);
  await repo.saveManual(1,manual);
  for(let i=0;i<5;i++)await repo.saveAutosave(makeSession(20261251+i));
  assert.equal((await repo.getEnvelope('manual:1')).committedState.campaignId,manual.state.campaignId);
});

await test('Export and import preserve the existing compressed save payload',async()=>{
  const repo=await openSaveRepository({indexedDB:new FakeIndexedDB(),legacyStorage:memoryStorage()});
  const s=makeSession(20261260);
  await repo.saveManual(1,s);
  const exported=await repo.exportRecord('manual:1');
  assert.ok(exported.startsWith('HOE1Z'));
  await repo.importManual(2,exported);
  assert.equal((await repo.getEnvelope('manual:2')).committedState.campaignId,s.state.campaignId);
});

await test('Era milestones are campaign-and-era scoped and cannot be overwritten by autosaves',async()=>{
  const repo=await openSaveRepository({indexedDB:new FakeIndexedDB(),legacyStorage:memoryStorage()});
  const s=makeSession(20261270);
  await repo.saveMilestone(s,'bronze');
  const id='milestone:'+encodeURIComponent(s.state.campaignId)+':bronze';
  const original=await repo.getRecord(id);
  await repo.saveAutosave(makeSession(20261271));
  assert.equal((await repo.getRecord(id)).payloadText,original.payloadText);
});

await test('Era records are kept for the last three campaigns only, with and without IndexedDB',async()=>{
  const noDatabase={open(){throw new Error('blocked');}};
  for(const indexedDB of [new FakeIndexedDB(),noDatabase]){
    const repo=await openSaveRepository({indexedDB,legacyStorage:memoryStorage()});
    const runs=[1,2,3,4].map(i=>makeSession(20261300+i)), id=s=>'milestone:'+encodeURIComponent(s.state.campaignId)+':bronze';
    for(const s of runs)await repo.saveMilestone(s,'bronze');
    assert.equal(await repo.getRecord(id(runs[0]))??null,null);
    for(const s of runs.slice(1))assert.ok(await repo.getRecord(id(s)));
  }
});

await test('Saving the same campaign again keeps the name the player gave the slot',async()=>{
  for(const indexedDB of [new FakeIndexedDB(),{open(){throw new Error('blocked');}}]){
    const repo=await openSaveRepository({indexedDB,legacyStorage:memoryStorage()});
    const s=makeSession(20261310);
    await repo.saveManual(1,s); await repo.renameManual(1,'My Rome');
    await repo.saveManual(1,s,{overwrite:true});
    assert.equal((await repo.getRecord('manual:1')).metadata.displayName,'My Rome');
    await repo.saveManual(1,makeSession(20261311),{overwrite:true});
    assert.ok(!(await repo.getRecord('manual:1')).metadata.displayName,'another campaign does not inherit the name');
  }
});

await test('Deleting a legacy fallback slot survives reopening and later IndexedDB availability', async () => {
  const payload = JSON.stringify(makeSession(106).envelope());
  const storage = memoryStorage({[SAVE_PREFIX+'2']:payload});
  const options = {indexedDB:null, legacyStorage:storage};
  const repo = await openSaveRepository(options);
  assert.ok(await repo.getRecord('manual:2'));
  await repo.deleteRecord('manual:2');
  const reopened = await openSaveRepository(options);
  assert.equal(await reopened.getRecord('manual:2'), null);
  const durable = await openSaveRepository({...options,indexedDB:new FakeIndexedDB()});
  assert.equal(await durable.getRecord('manual:2'), null);
  assert.equal(storage.getItem(SAVE_PREFIX+'2'), payload);
});

await test('Import preserves a slot name only for the same campaign in fallback storage', async () => {
  const repo = await openSaveRepository({indexedDB:null, legacyStorage:memoryStorage()});
  const first = makeSession(101), second = makeSession(102);
  await repo.saveManual(1, first);
  await repo.renameManual(1, 'First realm');
  await repo.importManual(1, JSON.stringify(first.envelope()), {overwrite:true});
  assert.equal((await repo.getRecord('manual:1')).metadata.displayName, 'First realm');
  await repo.importManual(1, JSON.stringify(second.envelope()), {overwrite:true});
  assert.equal((await repo.getRecord('manual:1')).metadata.displayName, null);
});

await test('A migrated fallback autosave keeps its date when Continue chooses the newest slot', async () => {
  const old = makeSession(103).envelope();
  old.savedAt = '2020-01-01T00:00:00.000Z';
  const storage = memoryStorage({[SAVE_PREFIX+'auto']:JSON.stringify(old)});
  const repo = await openSaveRepository({indexedDB:null, legacyStorage:storage});
  assert.equal((await repo.getRecord('autosave:1')).savedAt, old.savedAt);
  storage.setItem(repo.key('autosave-cursor'), '1');
  await repo.saveAutosave(makeSession(104));
  assert.equal((await repo.latestAutosave()).id, 'autosave:2');
});

await test('Renaming an IndexedDB slot cannot restore a concurrently deleted save', async () => {
  const repo = await openSaveRepository({indexedDB:new FakeIndexedDB(), legacyStorage:memoryStorage()});
  await repo.saveManual(1, makeSession(105));
  const get = repo.getRecord.bind(repo);
  repo.getRecord = async id => {
    const snapshot = await get(id);
    await repo.deleteRecord(id);
    return snapshot;
  };
  await assert.rejects(repo.renameManual(1, 'Old name'), /changed|not found/i);
  assert.equal(await get('manual:1'), null);
});

await test('Corrupt or tampered repository payloads fail closed',async()=>{
  const indexedDB=new FakeIndexedDB();
  const repo=await openSaveRepository({indexedDB,legacyStorage:memoryStorage()});
  await repo.saveManual(1,makeSession(20261280));
  const tx=indexedDB.db.transaction('saves','readwrite');
  tx.objectStore('saves').put({...(await repo.getRecord('manual:1')),payloadText:'tampered'});
  await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=reject;});
  const env=await repo.getEnvelope('manual:1');
  assert.equal(env.corrupt,true);
});

await test('Unavailable IndexedDB uses a visibly non-durable safe fallback',async()=>{
  const storage=memoryStorage();
  const repo=await openSaveRepository({indexedDB:null,legacyStorage:storage});
  assert.equal(repo.durable,false);
  await repo.saveAutosave(makeSession(20261290));
  assert.ok(await repo.latestAutosave());
});

await test('Recovery candidate is offered only when newer than the latest autosave',async()=>{
  const repo=await openSaveRepository({indexedDB:new FakeIndexedDB(),legacyStorage:memoryStorage()});
  await repo.saveAutosave(makeSession(20261295));
  await repo.saveRecovery(makeSession(20261296));
  assert.ok(await repo.recoveryIfNewer());
  await repo.saveAutosave(makeSession(20261297));
  assert.equal(await repo.recoveryIfNewer(),null);
});

await test('Incomplete legacy migration retains invalid source and retries it later',async()=>{
  const valid=makeSession(20261320).envelope();
  const storage=memoryStorage({[SAVE_PREFIX+'auto']:'not-a-save',[SAVE_PREFIX+'1']:JSON.stringify(valid)});
  const indexedDB=new FakeIndexedDB();
  const repo=await openSaveRepository({indexedDB,legacyStorage:storage});
  assert.ok(await repo.getEnvelope('manual:1'));
  const metaTx=indexedDB.db.transaction('meta','readonly');
  const marker=await new Promise((resolve,reject)=>{
    const request=metaTx.objectStore('meta').get('legacyLocalStorageImported');
    request.onsuccess=()=>resolve(request.result); request.onerror=()=>reject(request.error);
  });
  assert.equal(marker.value,false);
  assert.equal(storage.getItem(SAVE_PREFIX+'auto'),'not-a-save');
  storage.setItem(SAVE_PREFIX+'auto',JSON.stringify(valid));
  const retry=await repo.importLegacy(storage);
  assert.equal(retry.imported,1);
  assert.ok(await repo.getEnvelope('autosave:1'));
});

await test('Startup cleanup removes abandoned staging but preserves another active save',async()=>{
  const indexedDB=new FakeIndexedDB();
  const repo=await openSaveRepository({indexedDB,legacyStorage:memoryStorage()});
  const tx=indexedDB.db.transaction('staging','readwrite');
  const store=tx.objectStore('staging');
  store.put({id:'stage:active',savedAt:new Date().toISOString()});
  store.put({id:'stage:stale',savedAt:new Date(Date.now()-10*60*1000).toISOString()});
  await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=reject;});
  await repo.removeAbandonedStaging();
  const read=indexedDB.db.transaction('staging','readonly');
  const remaining=await new Promise((resolve,reject)=>{const q=read.objectStore('staging').getAll();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
  assert.deepEqual(remaining.map(x=>x.id),['stage:active']);
});

await test('Non-durable fallback preserves prior manual save and timestamp on quota failure',async()=>{
  const key=SAVE_PREFIX+'repo_manual:1', timeKey=key+':savedAt';
  const storage=memoryStorage({[key]:'PREVIOUS_SAVE',[timeKey]:'2026-01-01T00:00:00.000Z'});
  const repo=await openSaveRepository({indexedDB:null,legacyStorage:storage});
  const originalSet=storage.setItem;
  storage.setItem=(k,v)=>{if(k===key)throw new Error('QuotaExceededError');originalSet(k,v);};
  await assert.rejects(()=>repo.saveManual(1,makeSession(20261330),{overwrite:true}),/QuotaExceededError/);
  assert.equal(storage.getItem(key),'PREVIOUS_SAVE');
  assert.equal(storage.getItem(timeKey),'2026-01-01T00:00:00.000Z');
});

await test('Identical recovery snapshot is not offered as newer work',async()=>{
  const repo=await openSaveRepository({indexedDB:new FakeIndexedDB(),legacyStorage:memoryStorage()});
  const session=makeSession(20261340);
  await repo.saveAutosave(session);
  await repo.saveRecovery(session);
  assert.equal(await repo.recoveryIfNewer(),null);
});

await test('IndexedDB startup probe detects data retained across repository reopen',async()=>{
  const indexedDB=new FakeIndexedDB(), storage=memoryStorage();
  const first=await openSaveRepository({indexedDB,legacyStorage:storage});
  assert.equal(first.durable,true);
  assert.equal(await first.verifyStorage(),false);
  first.close();
  const second=await openSaveRepository({indexedDB,legacyStorage:storage});
  assert.equal(second.durable,true);
  assert.equal(await second.verifyStorage(),true);
});

await test('Legacy migration marker failure keeps IndexedDB active and source saves intact',async()=>{
  const valid=makeSession(20261350).envelope();
  const storage=memoryStorage({[SAVE_PREFIX+'auto']:JSON.stringify(valid)});
  const repo=await openSaveRepository({indexedDB:new MigrationMarkerFailureIDB(),legacyStorage:storage});
  assert.equal(repo.durable,true);
  assert.match(repo.migrationError,/Migration marker quota failure/);
  assert.ok(await repo.getEnvelope('autosave:1'));
  assert.equal(storage.getItem(SAVE_PREFIX+'auto'),JSON.stringify(valid));
});

await test('IndexedDB staging quota failure preserves existing manual save',async()=>{
  const indexedDB=new QuotaFailingIDB();
  const repo=await openSaveRepository({indexedDB,legacyStorage:memoryStorage()});
  const original=makeSession(20261360);
  await repo.saveManual(1,original);
  indexedDB.db.failStagingWrites=true;
  await assert.rejects(()=>repo.saveManual(1,makeSession(20261361),{overwrite:true}),/QuotaExceededError/);
  const retained=await repo.getEnvelope('manual:1');
  assert.equal(retained.committedState.campaignId,original.state.campaignId);
});

await test('IndexedDB staging quota failure preserves latest autosave',async()=>{
  const indexedDB=new QuotaFailingIDB();
  const repo=await openSaveRepository({indexedDB,legacyStorage:memoryStorage()});
  const original=makeSession(20261362);
  await repo.saveAutosave(original);
  indexedDB.db.failStagingWrites=true;
  await assert.rejects(()=>repo.saveAutosave(makeSession(20261363)),/QuotaExceededError/);
  const latest=await repo.latestAutosave();
  assert.equal((await repo.getEnvelope(latest.id)).committedState.campaignId,original.state.campaignId);
});

await test('Rejected manual overwrite removes its uncommitted staging candidate',async()=>{
  const indexedDB=new FakeIndexedDB();
  const repo=await openSaveRepository({indexedDB,legacyStorage:memoryStorage()});
  await repo.saveManual(1,makeSession(20261370));
  await assert.rejects(()=>repo.saveManual(1,makeSession(20261371)),/already occupied/);
  const tx=indexedDB.db.transaction('staging','readonly');
  const staged=await new Promise((resolve,reject)=>{
    const q=tx.objectStore('staging').getAll();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
  });
  assert.equal(staged.length,0);
  assert.ok(await repo.getEnvelope('manual:1'));
});

// HOE-U01: both backends use one Continue policy, and explicit Load protects its source.
await test('Continue resumes a newer named manual turn instead of a stale autosave, including after restart',async()=>{
  for(const indexedDB of [new FakeIndexedDB(),null]){
    const storage=memoryStorage(), opts={indexedDB,legacyStorage:storage};
    const repo=await openSaveRepository(opts), s=makeSession(20261401);
    const old=await repo.saveAutosave(s);
    assert.ok((await s.endTurn()).advanced);
    await repo.saveManual(1,s); await repo.renameManual(1,'My later turn');
    const reopened=await openSaveRepository(opts), current=await latestContinue(reopened);
    assert.equal(current.id,'manual:1'); assert.equal(current.metadata.displayName,'My later turn');
    const env=await reopened.getEnvelope(current.id), restored=Session.fromEnvelope(env).session;
    assert.equal(restored.state.campaignId,s.state.campaignId); assert.equal(restored.state.turn,1);
    assert.deepEqual(restored.state.research,s.state.research);
    assert.equal((await reopened.getEnvelope(old.id)).committedState.turn,0);
    await reopened.saveAutosave(s); assert.match((await latestContinue(reopened)).id,/^autosave:/);
    assert.equal((await reopened.getRecord('manual:1')).metadata.displayName,'My later turn');
  }
});

await test('Continue ignores historical imports, deleted/corrupt saves and protected milestones; recovery may win',async()=>{
  for(const indexedDB of [new FakeIndexedDB(),null]){
    const storage=memoryStorage(), repo=await openSaveRepository({indexedDB,legacyStorage:storage});
    const a=makeSession(20261402), b=makeSession(20261403);
    const older=a.envelope(); older.savedAt='2020-01-01T00:00:00.000Z';
    const auto=await repo.saveAutosave(b);
    await repo.importManual(2,JSON.stringify(older)); assert.equal((await latestContinue(repo)).id,auto.id);
    await repo.saveMilestone(b,'bronze'); assert.equal((await latestContinue(repo)).id,auto.id);
    await repo.saveRecovery(a); assert.equal((await latestContinue(repo)).id,'recovery:active');
    await repo.saveManual(3,b); assert.equal((await latestContinue(repo)).id,'manual:3');
    await repo.deleteRecord('manual:3'); assert.equal((await latestContinue(repo)).id,'recovery:active');
    if(indexedDB){indexedDB.db.stores.get('saves').get('recovery:active').payloadText='bad';}
    else storage.setItem(repo.key('recovery:active'),'bad');
    assert.equal((await latestContinue(repo)).id,auto.id);
  }
});

await test('Switching campaigns protects the selected autosave and outgoing campaign before checkpointing the loaded session',async()=>{
  for(const indexedDB of [new FakeIndexedDB(),null]){
    const repo=await openSaveRepository({indexedDB,legacyStorage:memoryStorage()});
    const target=makeSession(20261404), active=makeSession(20261405);
    const selected=await repo.saveAutosave(target); await repo.saveAutosave(active); await repo.saveAutosave(active);
    const before=await repo.exportRecord(selected.id);
    const outgoing=await repo.saveAutosave(active,{protect:[selected.id]});
    const loaded=Session.fromEnvelope(await repo.getEnvelope(selected.id)).session;
    const checkpoint=await repo.saveAutosave(loaded,{protect:[selected.id,outgoing.id]});
    assert.equal(new Set([selected.id,outgoing.id,checkpoint.id]).size,3);
    assert.equal(await repo.exportRecord(selected.id),before);
    assert.equal((await repo.getEnvelope(outgoing.id)).campaignId,active.state.campaignId);
    assert.equal((await latestContinue(repo)).campaignId,target.state.campaignId);
  }
});

await test('Legacy campaigns default to Long; explicit Short survives manual and recovery saves',async()=>{
  const s=makeSession(20261406), env=s.envelope();
  const legacy=structuredClone(env); delete legacy.committedState.settings.gameLength; delete legacy.committedState.meta.settings.gameLength;
  assert.equal(Session.fromEnvelope(legacy).session.state.settings.gameLength,'long');
  const short=structuredClone(env); short.committedState.settings.gameLength='short'; short.committedState.meta.settings.gameLength='short';
  const shortSession=Session.fromEnvelope(short).session;
  for(const indexedDB of [new FakeIndexedDB(),null]){
    const repo=await openSaveRepository({indexedDB,legacyStorage:memoryStorage()});
    await repo.saveManual(1,shortSession); await repo.saveRecovery(shortSession);
    for(const id of ['manual:1','recovery:active']){
      const saved=Session.fromEnvelope(await repo.getEnvelope(id)).session;
      assert.equal(saved.state.settings.gameLength,'short'); assert.equal(saved.state.meta.settings.gameLength,'short');
      assert.deepEqual(saved.state.research,shortSession.state.research); assert.deepEqual(saved.pending,shortSession.pending);
    }
  }
});

console.log('\n'+passed+' passed, '+failed+' failed');
process.exit(failed?1:0);
