// WO-031: compare the exact same seeded 60-turn campaign on #168 and the candidate.
// Run: node --experimental-default-type=module tests/wo031_modernization_campaign.mjs <repo-root> <baseline|candidate>
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.argv[2]||'.'),mode=process.argv[3]||'candidate';
const source=file=>pathToFileURL(resolve(root,'honor-of-empires/web/src',file)).href;
const {Session,previewWorld,encodeSession}=await import(source('sim/session.js'));
const {decodeStoredSave}=await import(source('sim/save_codec.js'));
const {UNIT_BY_ID}=await import(source('data/rules.js'));
const settings={difficulty:'Classic',aiDensity:'Medium',aiMix:'Balanced Mix',naturalDisasters:false,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',customColorHex:'',customFlagMotif:'',customTraits:[],startEra:'modern',selectedNationId:null,people:'Woodland People',seed:31031};
const pv=previewWorld(settings);
let s=Session.newGame({settings,people:settings.people,playerName:'WO031 calibration',homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
const elapsed=[],buyers=new Set(),machineBuyers=new Set(),fielded=new Set(),previous=new Map();
let purchases=0;
for(let turn=1;turn<=60;turn++){
 const start=performance.now(),r=await s.endTurn();
 elapsed.push(performance.now()-start);assert.equal(r.advanced,true,r.reason||'Turn failed');
 assert.equal(s.state.turn,turn);
 for(const a of Object.values(s.state.armies||{})){
   if(a.owner===s.playerId)continue;
   if(Object.entries(a.units||{}).some(([id,n])=>n>0&&(UNIT_BY_ID[id]?.role==='armor'||UNIT_BY_ID[id]?.naval)))fielded.add(a.owner);
 }
 for(const city of Object.values(s.state.cities||{})){
   const owner=s.state.territories[city.territoryId]?.owner;
   if(owner&&owner!==s.playerId&&Object.entries(city.garrison||{}).some(([id,n])=>n>0&&(UNIT_BY_ID[id]?.role==='armor'||UNIT_BY_ID[id]?.naval)))fielded.add(owner);
 }
 for(const c of Object.values(s.state.civilizations)){
   if(c.isPlayer)continue;
   const fits=c.modernization||[],prior=previous.get(c.id)||[];
   assert.equal(new Set(fits).size,fits.length,'duplicate refit: '+c.id);
   const added=fits.filter(id=>!prior.includes(id));
   assert.ok(added.length<=1,'AI bought multiple refits in one turn: '+c.id);
   if(added.length){buyers.add(c.id);purchases+=added.length;}
   if(added.some(id=>id.startsWith('armor_')||id.startsWith('naval_')))machineBuyers.add(c.id);
   previous.set(c.id,[...fits]);
 }
 for(const stock of Object.values(s.state.resources||{}))for(const [key,value] of Object.entries(stock||{}))if(typeof value==='number')assert.ok(Number.isFinite(value)&&value>=-1e-8,'invalid stock '+key+' at '+turn);
 if(turn===30||turn===60){
   const reload=Session.fromEnvelope(decodeStoredSave(encodeSession(s).text));assert.ok(reload.session,reload.error);
   for(const [id,c] of Object.entries(s.state.civilizations))assert.deepEqual(reload.session.state.civilizations[id].modernization||[],c.modernization||[]);
   s=reload.session;
 }
}
const times=elapsed.slice(5).sort((a,b)=>a-b),medianMs=times[Math.floor(times.length/2)];
const summary={mode,seed:settings.seed,turns:s.state.turn,medianMs,fieldedNations:fielded.size,refitBuyers:buyers.size,machineBuyers:machineBuyers.size,purchases,fieldedMachineBuyers:[...machineBuyers].filter(id=>fielded.has(id)).length};
console.log(JSON.stringify(summary));
if(mode==='candidate'){
 assert.ok(summary.fieldedNations>0,'Campaign produced no AI armor/navies');
 assert.ok(summary.fieldedMachineBuyers>0,'No AI nation fielding armor or ships bought a corresponding refit in 60 turns');
}
