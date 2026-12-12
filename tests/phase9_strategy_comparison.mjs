// G07: paired production campaigns; never mutate state or grant resources/technology.
// This is an opt-in longer QA suite, separate from the ordinary regression inventory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld, encodeSession } from '../honor-of-empires/web/src/sim/session.js';
import { decodeStoredSave } from '../honor-of-empires/web/src/sim/save_codec.js';
import { terr } from '../honor-of-empires/web/src/sim/world.js';
import { TECHS, UNITS } from '../honor-of-empires/web/src/data/rules.js';
import { FAITHS } from '../honor-of-empires/web/src/data/faiths.js';
import { SPACE_BODIES, MEGAPROJECTS } from '../honor-of-empires/web/src/data/future.js';
import { runReligiousAction, religiousUnity } from '../honor-of-empires/web/src/sim/religion.js';
import { realmYield, unitCost } from '../honor-of-empires/web/src/sim/effects.js';
import { civPace } from '../honor-of-empires/web/src/sim/util.js';
import { researchPointsPerTurn } from '../honor-of-empires/web/src/sim/research_pace.js';
import { buildFieldWork } from '../honor-of-empires/web/src/sim/field_works.js';
import { COLONY_UNITS } from '../honor-of-empires/web/src/sim/future.js';
import { orbitalPower, hasOrbitalSupremacy } from '../honor-of-empires/web/src/sim/galactic_war.js';
import { returnOptions } from '../honor-of-empires/web/src/sim/exile.js';

const scenarios=[
 {path:'economy',era:'iron',seed:202612117,size:'Single',difficulty:'Classic',plans:['trade','production']},
 {path:'faith',era:'medieval',seed:202612118,size:'Multiple',difficulty:'Classic',plans:['tolerance','orthodoxy']},
 {path:'research',era:'medieval',seed:202612119,size:'Multiple',difficulty:'Classic',plans:['education','breadth']},
 {path:'military',era:'industrial',seed:202612120,size:'Multiple',difficulty:'Grandmaster',plans:['defense','field-force']},
 {path:'space',era:'future',seed:202612121,size:'Multiple',difficulty:'Classic',plans:['expansion','infrastructure']}
];
const chosen=process.env.HOE_STRATEGY_PATH;
const turns=Number(process.env.HOE_STRATEGY_TURNS||60);
assert.ok(Number.isInteger(turns)&&turns>=20&&turns<=200);

function metrics(s){
 const st=s.state,id=s.playerId,c=st.civilizations[id],r=st.resources[id]||{},sp=st.space?.[id];
 const owned=Object.values(st.territories).filter(t=>t.owner===id);
 const cities=Object.entries(st.cities).filter(([tid])=>st.territories[tid]?.owner===id).map(([,x])=>x);
 return {turn:st.turn,alive:c.alive,era:c.eraId,territories:owned.length,population:owned.reduce((n,t)=>n+(t.pop||0),0),
  stability:c.stability,corruption:c.corruption?.level??0,corruptionScandal:c.corruption?.scandal||null,faith:c.faith,unity:c.faith?religiousUnity(st,id):null,resources:structuredClone(r),
  budget:c.alive?(()=>{const y=realmYield(st,id);return {income:y.gold,upkeep:y.upkeepGold,net:y.gold-y.upkeepGold,trade:y.trade};})():null,
  techs:st.research[id]?.known?.length||0,rpPerTurn:c.alive?researchPointsPerTurn(st,id,realmYield(st,id)):0,exile:c.exile?structuredClone(c.exile):null,returnHistory:c.lastReturnToEarth||null,buildings:cities.flatMap(x=>x.buildings||[]),
  armyUnits:Object.values(st.armies).filter(a=>a.owner===id).reduce((n,a)=>n+Object.values(a.units||{}).reduce((a,b)=>a+b,0),0),
  garrisonUnits:cities.reduce((n,c)=>n+Object.values(c.garrison||{}).reduce((a,b)=>a+b,0),0),
  colonies:sp?.colonies?.map(c=>({body:c.body,level:c.level,arrived:c.arriveTurn<=st.turn}))||[],
  megaprojects:sp?.done||[],victory:st.victoryRecord||null};
}

async function campaign(cfg,plan){
 const settings={startEra:cfg.era,difficulty:cfg.difficulty,aiDensity:'Low',aiMix:'Balanced Mix',nationSize:cfg.size,placement:'Historical',people:'Woodland People',seed:cfg.seed,pace:'Standard',startingResources:'Standard',naturalDisasters:true,wondersEnabled:true,eventsMode:'Standard'};
 const pv=previewWorld(settings); assert.ok(pv.eligible.length);
 let s=Session.newGame({settings,people:settings.people,playerName:'G07 paired realm',homelandId:pv.eligible[0],seed:pv.seed,world:pv.world});
 const initial=metrics(s),accepted={},rejected={},examples={},snapshots=[];let cumulativeRP=0,exileTurns=0,trenchedTurns=0;
 const mark=(key,ok,reason)=>{const dest=ok?accepted:rejected;dest[key]=(dest[key]||0)+1;if(!ok&&reason)examples[key]=String(reason);return ok;};
 const submit=(o,key=o.type)=>{const r=s.order(o);return mark(key,r.accepted===true,r.reason);};
 const act=(action,payload,key)=>{const id=s.playerId;const r=s.commitImmediate(d=>runReligiousAction(d,id,action,payload));return mark(key,r?.ok===true,r?.reason);};
 const build=(ids)=>{const st=s.state;for(const [tid,c] of Object.entries(st.cities)){
  if(st.territories[tid]?.owner!==s.playerId||c.ruins||c.siege||(st.production[tid]?.queue||[]).length)continue;
  for(const buildingId of ids)if(submit({type:'build',territoryId:tid,buildingId},'build:'+buildingId))return true;
 }return false;};
 for(let turn=1;turn<=turns;turn++){
  const st=s.state,id=s.playerId,c=st.civilizations[id],R=st.research[id];
  if(!c.alive)break;
  const owned=Object.values(st.territories).filter(t=>t.owner===id);
  const cap=c.capitalId;
  // Research policy uses only normal queued research and prerequisites.
  if(!R.current || (plan==='defense' && !R.known.includes('trench_warfare') && R.current!=='trench_warfare' && !(R.queue||[]).includes('trench_warfare')) || (c.exile && !R.known.includes('orbital_logistics') && R.current!=='orbital_logistics' && !(R.queue||[]).includes('orbital_logistics'))){
   const priority=plan==='defense'?['trench_warfare']:c.exile?['orbital_logistics','starfighters','powered_armour','fusion_drive']:plan==='education'?['writing','scholasticism','printing_press','computers']:plan==='expansion'?['orbital_mechanics','lunar_industry','fusion_drive','hyperspace_navigation']:plan==='infrastructure'?['orbital_mechanics','lunar_industry','nanofabrication','mind_uploading']:[];
   const options=TECHS.filter(t=>!t.locked&&!R.known.includes(t.id)&&(t.era===c.eraId||priority.includes(t.id)));
   const special=plan==='education'?options.filter(t=>t.branch==='cultural'&&!t.breakthrough):[];
   const ordered=[...priority.map(id=>options.find(t=>t.id===id)).filter(Boolean),...special,...options.filter(t=>t.breakthrough&&t.advancesTo),...options];
   for(const t of ordered)if(submit({type:'research',techId:t.id,path:true},'research'))break;
  }
  // Both economic strategies use the same affordable, paid home defense policy.
  // This measures economic specialization rather than undefended elimination.
  if((['trade','production','tolerance','orthodoxy'].includes(plan))&&turn%4===1&&st.territories[cap]?.owner===id){
    const units=UNITS.filter(u=>!u.naval&&!u.air&&!u.support&&!u.levy&&(!u.requires||R.known.includes(u.requires))).sort((a,b)=>(b.defense||0)-(a.defense||0));
    const budget=realmYield(st,id),gold=st.resources[id]?.gold||0;
    const wartime=Object.entries(st.diplomacy||{}).some(([k,r])=>k.split('|').includes(id)&&r.status==='war');
    const garrison=Object.values(st.cities[cap]?.garrison||{}).reduce((a,b)=>a+b,0);
    // Preserve a working treasury for nonmilitary investment; use cheaper troops
    // when appropriate instead of bankrupting the realm by buying every four turns.
    const reserve=wartime?Math.max(50,budget.upkeepGold*3):Math.max(120,budget.upkeepGold*6);
    if(garrison<(wartime?10:5))for(const u of units){
      const cost=unitCost(st,id,u.id).gold||0;
      const netAfter=budget.gold-budget.upkeepGold-(u.upkeep?.gold||0)*.6;
      const burn=Math.max(0,-netAfter)*civPace(st,id);
      // Peace requires sustainable recurring income; war permits a bounded
      // deficit only if the stockpile can sustain twenty more turns.
      if(gold-cost<reserve||(!wartime&&netAfter<0)||(wartime&&gold-cost-reserve<burn*20))continue;
      if(submit({type:'recruit',territoryId:cap,unitId:u.id,count:1},'home-defense'))break;
    }
  }
  if(plan==='trade'){
   build(['stock_exchange','market','harbor']);
   if(turn%5===1)for(const other of Object.values(st.civilizations)){
    // Only use nations in the player's existing diplomacy records.
    if(other.id===id||!other.alive||!st.diplomacy[[id,other.id].sort().join('|')])continue;
    if(submit({type:'diplomacy',action:'propose_trade',targetCivId:other.id},'trade'))break;
   }
  }else if(plan==='production')build(['farmstead','workshop','factory','smithy']);
  else if(plan==='education'){
   if(!build(['research_lab','university','library'])&&turn%4===1&&st.territories[cap]?.owner===id)submit({type:'upgrade_city',territoryId:cap},'education-capacity');
   if(turn%5===1)submit({type:'decision',decisionId:'scientific_endowment'},'science-investment');
  }
  else if(plan==='breadth')build(['market','farmstead']);
  else if(plan==='tolerance'||plan==='orthodoxy'){
   if(!c.faith){
    // Historical starts do not necessarily establish a state religion. Both plans
    // select the same first legal faith through the real player order.
    for(const f of FAITHS)if(submit({type:'set_faith',faithId:f.id},'found-faith'))break;
   }
   if(c.faith){
    if(turn===1||!accepted['stance:'+plan])act('set_rel_stance',{stance:plan},'stance:'+plan);
    if(turn%5===1&&plan==='orthodoxy'){
     if(!accepted.sanctuary)act('grand_sanctuary',{},'sanctuary');
     else for(const t of owned)if(act('send_mission',{targetId:t.id},'mission'))break;
    }
   }
   build(plan==='orthodoxy'?['temple','shrine']:['library','market']);
  }else if(plan==='defense'||plan==='field-force'){
   if(plan==='defense'&&turn%3===1&&st.territories[cap]?.owner===id&&(st.territories[cap]?.fieldWorks?.trenches||0)<3){
     // Exactly the paid immediate action used by the actual territory UI.
     const result=s.commitImmediate(d=>buildFieldWork(d,id,cap,'trenches'));
     mark('trenches',result?.ok===true,result?.reason);
    }
   build(plan==='defense'?['fortified_line','stone_walls','palisade','barracks','smithy']:['factory','barracks','workshop']);
   if(plan==='field-force'&&turn%4===2&&st.territories[cap]?.owner===id){
    const g=st.cities[cap]?.garrison||{};
    const unit=UNITS.find(u=>!u.naval&&!u.air&&!u.support&&!u.levy&&(g[u.id]||0)>0);
    if(unit)submit({type:'form_army',territoryId:cap,units:{[unit.id]:Math.min(2,g[unit.id])}},'form-army');
    for(const a of Object.values(st.armies).filter(a=>a.owner===id&&!a.order&&Object.keys(a.units||{}).every(k=>!UNITS.find(u=>u.id===k)?.naval&&!UNITS.find(u=>u.id===k)?.air))){
     const targets=(terr(a.territoryId)?.adj||[]).filter(t=>st.territories[t]?.owner&&st.diplomacy[[id,st.territories[t].owner].sort().join('|')]?.status==='war');
     if(targets.length)submit({type:'army_move',armyId:a.id,targetId:targets[0],stance:'attack'},'field-attack');
    }
   }
   if(turn%4===1&&st.territories[cap]?.owner===id){
    const units=UNITS.filter(u=>!u.naval&&!u.air&&!u.levy&&(!u.requires||R.known.includes(u.requires)));
    const existing=Object.values(st.armies).find(a=>a.owner===id&&a.territoryId===cap&&!a.levyUntil&&Object.keys(a.units||{}).every(k=>!UNITS.find(u=>u.id===k)?.naval&&!UNITS.find(u=>u.id===k)?.air));
    const ordered=plan==='defense'?units.filter(u=>!u.support).slice().reverse():units.slice().reverse();
    for(const u of ordered){
     const o={type:'recruit',territoryId:cap,unitId:u.id,count:1};
     if(plan==='field-force'&&existing)o.toArmyId=existing.id;
     if(submit(o,'recruit:'+plan))break;
    }
   }
  }else{
   // Both space strategies retain an identical, paid home-defense policy.
   // No survival grant or scripted peace. Avoid spending all reserves on launches.
   if(turn%5===1&&st.territories[cap]?.owner===id){
    const units=UNITS.filter(u=>!u.naval&&!u.air&&!u.levy&&!u.support&&(!u.requires||R.known.includes(u.requires))).reverse();
    for(const u of units)if(submit({type:'recruit',territoryId:cap,unitId:u.id,count:1},'home-defense'))break;
   }
   build(['launch_complex','stock_exchange','research_lab','market']);
   const sp=st.space?.[id];
   if(c.exile){
    const base=sp?.colonies?.find(col=>col.body===(c.exile.originBody||c.exile.capitalBody));
    if(base&&base.level<2)submit({type:'develop_colony',bodyId:base.body,expectedLevel:base.level},'exile-develop');
    // Orbital supremacy is required; build actual researched craft at a surviving colony.
    if(base&&base.arriveTurn<=st.turn&&turn%3===1){
      const rival=st.territories[c.exile.targetId||c.exile.homeTerritory]?.owner;
      if(!rival||orbitalPower(st,id)<=orbitalPower(st,rival)*1.1){
        for(const col of sp?.colonies||[]){
          if(col.arriveTurn>st.turn||col.level<2)continue;
          if(COLONY_UNITS.slice().reverse().some(unitId=>submit({type:'recruit_colony',bodyId:col.body,unitId},'exile-orbital-defense')))break;
        }
      }
    }
    const options=returnOptions(st,id).filter(o=>o.type!=='rte_cancel');
    const ground=Object.values(base?.returnGround||{}).reduce((n,v)=>n+v,0);
    const priority={rte_launch:0,rte_target:1,rte_transport:2,rte_train:3,rte_authorize:4};
    options.sort((a,b)=>(priority[a.type]??9)-(priority[b.type]??9));
    for(const o of options){
      if((o.type==='rte_launch'||o.type==='rte_target')&&ground<2)continue;
      if(o.type==='rte_withdraw')continue; // the expedition must resolve its normal combat first
      if(o.type==='rte_target'){
        const owner=st.territories[o.territoryId]?.owner;
        if(!hasOrbitalSupremacy(st,id,owner))continue;
        if(c.exile.targetId===o.territoryId&&c.exile.targetOwner===owner)continue;
      }
      if(submit(o,o.type))break;
    }
   }
   if(plan==='infrastructure'){
    for(const p of MEGAPROJECTS)if(submit({type:'build_megaproject',projectId:p.id},'megaproject'))break;
    for(const col of sp?.colonies||[])if(submit({type:'develop_colony',bodyId:col.body,expectedLevel:col.level},'develop'))break;
   }
   if(plan==='expansion'||!(sp?.colonies||[]).some(c=>c.body==='moon')){
    for(const b of SPACE_BODIES)if(submit({type:'launch_colony',bodyId:b.id},'launch'))break;
   }
  }
  const r=await s.endTurn();assert.equal(r.advanced,true,plan+' turn '+turn+': '+r.reason);
  const now=s.state;
  if(now.civilizations[id]?.alive)cumulativeRP+=researchPointsPerTurn(now,id,realmYield(now,id));
  if(now.civilizations[id]?.exile)exileTurns++;
  if(Object.values(now.territories).some(t=>t.owner===id&&t.fieldWorks?.trenches))trenchedTurns++;
  assert.equal(Object.keys(now.territories).length,807);
  for(const t of Object.values(now.territories))assert.ok(!t.owner||now.civilizations[t.owner]);
  for(const [cid,res] of Object.entries(now.resources||{}))for(const [k,v] of Object.entries(res||{}))if(typeof v==='number')assert.ok(Number.isFinite(v),cid+' '+k);
  if(turn%20===0||turn===turns){
   snapshots.push(metrics(s));
   const loaded=Session.fromEnvelope(decodeStoredSave(encodeSession(s).text));assert.ok(loaded.session,loaded.error);
   assert.deepEqual(metrics(loaded.session),metrics(s));s=loaded.session;
  }
 }
 const final=metrics(s);
 const recentEvents=(s.state.newsLog||[]).filter(e=>e.civIds?.includes(s.playerId)).slice(-15).map(e=>({turn:e.turn,kind:e.kind,text:e.text}));
 console.log('STRATEGY '+JSON.stringify({path:cfg.path,plan,seed:cfg.seed,difficulty:cfg.difficulty,nationSize:cfg.size,initial,final,accepted,rejected,examples,snapshots,recentEvents,cumulativeRP,exileTurns,trenchedTurns}));
 assert.ok(Object.values(accepted).reduce((a,b)=>a+b,0)>0,'No legal player orders accepted');
 return {initial,final,accepted,cumulativeRP,exileTurns,trenchedTurns};
}
for(const cfg of scenarios){
 if(chosen&&chosen!==cfg.path)continue;
 test('G07 paired '+cfg.path+' strategies',async()=>{
  const [a,b]=[await campaign(cfg,cfg.plans[0]),await campaign(cfg,cfg.plans[1])];
  assert.deepEqual(a.initial,b.initial,'Paired scenarios must start from identical state');
  if(cfg.path==='military'){assert.ok(a.accepted.trenches>0,'Defensive strategy did not construct any trenches');assert.ok(a.trenchedTurns>0,'Trench construction never persisted');}
  // The comparison is evidence, not a rule that both strategies must win or yield the same outcome.
  // Review category-specific acceptance counts, survival, yields, technology, stability and space progress.
  console.log('STRATEGY_COMPARISON '+JSON.stringify({path:cfg.path,plans:cfg.plans,rpRatio:b.cumulativeRP?a.cumulativeRP/b.cumulativeRP:null,educationOrders:Object.entries(a.accepted).filter(([key])=>/build:(library|university|research_lab)|science-investment/.test(key)),trenchTurns:[a.trenchedTurns,b.trenchedTurns],exileTurns:[a.exileTurns,b.exileTurns],returns:[a.final.returnHistory,b.final.returnHistory]}));
 });
}
