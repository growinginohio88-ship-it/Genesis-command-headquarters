/** Full world, normal paid orders, no modifications to the live campaign. */
import assert from 'node:assert/strict';
import {Session,previewWorld} from '../honor-of-empires/web/src/sim/session.js';
import {historicalRealms} from '../honor-of-empires/web/src/sim/world.js';
import {planAI} from '../honor-of-empires/web/src/sim/ai.js';
import {TECHS} from '../honor-of-empires/web/src/data/rules.js';
import {SPACE_BODIES,MEGAPROJECTS,DOOM_TRACKS} from '../honor-of-empires/web/src/data/future.js';
import {researchPath,validateResearchPlan} from '../honor-of-empires/web/src/sim/research.js';
import {evaluateVictoryProgress,spaceCapacity} from '../honor-of-empires/web/src/sim/victory.js';
import {allianceEligibility,opinionOf} from '../honor-of-empires/web/src/sim/opinion.js';
import {pairKey} from '../honor-of-empires/web/src/sim/util.js';
import {hasLaunchComplex} from '../honor-of-empires/web/src/sim/future.js';
import {availableBuildings} from '../honor-of-empires/web/src/sim/effects.js';
import {transformOptions} from '../honor-of-empires/web/src/sim/transform.js';
const [era='future',name='Sol Concordance',mode='short',strategy='peaceful',length='150',seedStr='20270120']=process.argv.slice(2), seed=Number(seedStr);
const nation=historicalRealms(era,era==='modern'?2026:null).find(n=>n.name===name),people=nation?.people||(name.endsWith('People')?name:'Woodland People');
const settings={startEra:era,gameLength:mode,people,seed,difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',pace:'Standard',startingResources:'Standard',naturalDisasters:true,wondersEnabled:true,eventsMode:'Standard',...(nation?{placement:'Realistic',selectedNationId:nation.id}:{}),...(era==='modern'?{startYear:2026}:{})};
const p=previewWorld(settings);let game=Session.newGame({settings,people,playerName:nation?.name||'Victory QA',homelandId:nation?.capitalId||p.eligible[0],seed:p.seed,world:p.world});const id=game.playerId;
let accepted=0,rejected=0,turns=0,warTurns=0;const orders={},traces=[];let lastEra=era;const eraTurns={};
function submit(o){const result=game.order(o);if(result.accepted){accepted++;orders[o.type]=(orders[o.type]||0)+1;return true;}rejected++;return false;}
const report=()=>{const s=game.state,c=s.civilizations[id],v=evaluateVictoryProgress(s,id),sp=s.space?.[id]||{};return {turn:s.turn,era:c.eraId,alive:c.alive,land:v.owned,gold:s.resources[id]?.gold,capacity:spaceCapacity(s,id),futureLevel:s.research[id]?.futureLevel||0,influence:s.resources[id]?.influence,arrears:c.economyStatus?.arrears||0,clock:s.doomsday?.clock||0,space:sp.colonies?.map(x=>[x.body,x.level,x.arriveTurn])||[],megas:sp.done||[],paths:v.paths.map(x=>({id:x.id,pct:x.pct,won:x.won,detail:x.detail})),record:s.victoryRecord||null};};
assert.equal(evaluateVictoryProgress(game.state,id).achieved,null);console.error(JSON.stringify(report()));
for(let i=1;i<=Number(length);i++){
 const s=game.state,c=s.civilizations[id],R=s.research[id];if(!c.alive||s.victoryRecord?.civId===id)break;
 // Player follows a deliberate research path. Other orders are produced by the existing strategy on a copy, never granting assets.
 if(!R.current){const goals=c.eraId==='future'?['lunar_industry','fusion_drive','nanofabrication','terraforming','hyperspace_navigation','antimatter_power','mind_uploading','dyson_swarm',...Object.values(DOOM_TRACKS).map(x=>x.counter),'future_tech']:TECHS.filter(t=>t.era===c.eraId&&t.breakthrough&&t.advancesTo).map(t=>t.id);
 for(const g of goals){if(R.known.includes(g)&&g!=='future_tech')continue;const path=researchPath(s,id,g);if(validateResearchPlan(s,id,g,path)&&submit({type:'research',techId:g,path:true}))break;}}
 if(c.eraId==='future'&&strategy!=='diplomatic'){
  if(!hasLaunchComplex(s,id)&&!Object.values(s.production).some(p=>p.queue?.some(q=>q.id==='launch_complex'))){for(const city of Object.values(s.cities)){if(s.territories[city.territoryId]?.owner===id&&availableBuildings(s,city.territoryId,game.pending).some(b=>b.id==='launch_complex')&&submit({type:'build',territoryId:city.territoryId,buildingId:'launch_complex'}))break;}}
  const sp=s.space?.[id]||{colonies:[],done:[]};
  if(!sp.project)for(const proj of (strategy==='space'?[...MEGAPROJECTS].sort((a,b)=>['generation_ark','space_elevator','orbital_ring','global_mind','dyson_swarm'].indexOf(a.id)-['generation_ark','space_elevator','orbital_ring','global_mind','dyson_swarm'].indexOf(b.id)):MEGAPROJECTS)){if(!sp.done.includes(proj.id)&&proj.requires.every(t=>R.known.includes(t))&&submit({type:'build_megaproject',projectId:proj.id}))break;}
  for(const body of SPACE_BODIES)if(!sp.colonies.some(x=>x.body===body.id)&&R.known.includes(body.requires)&&submit({type:'launch_colony',bodyId:body.id}))break;
  for(const col of sp.colonies.filter(x=>x.level<3&&x.arriveTurn<=s.turn&&!x.development))if(submit({type:'develop_colony',bodyId:col.body,expectedLevel:col.level}))break;
 }
 for(const offer of c.offers||[])if(['peace','alliance','trade','org','intelligence'].includes(offer.kind))submit({type:'accept_offer',offerId:offer.id});
 for(const other of Object.values(s.civilizations))if(other.alive&&!other.isTribe&&other.id!==id&&allianceEligibility(s,other.id,id)===true&&s.resources[id].influence>30){submit({type:'diplomacy',action:'propose_alliance',targetCivId:other.id});break;}
 if(strategy==='diplomatic'){
  for(const other of Object.values(s.civilizations).filter(x=>x.alive&&!x.isTribe&&x.id!==id)){const r=s.diplomacy[pairKey(id,other.id)];if(r?.status!=='peace')continue;const opinion=opinionOf(s,other.id,id);if(allianceEligibility(s,other.id,id)===true){submit({type:'diplomacy',action:'propose_alliance',targetCivId:other.id});continue;}if(!r.trade&&opinion>=-10)submit({type:'diplomacy',action:'propose_trade',targetCivId:other.id});else if(opinion>=-15&&!r.mapExchange)submit({type:'diplomacy',action:'propose_map_exchange',targetCivId:other.id});else if(r.trade&&opinion>=10&&!r.intelligenceSharing)submit({type:'diplomacy',action:'propose_intelligence_sharing',targetCivId:other.id});else if(r.trade&&opinion<35&&s.resources[id].gold>400&&(r.views?.[other.id]?.gifts||0)<10)submit({type:'diplomacy',action:'gift_gold',targetCivId:other.id,amount:225});}
 }
 // When advancing peacefully, choose eligible national identities as available.
 const form=transformOptions(s,id).filter(o=>o.available).sort((a,b)=>b.node.tier-a.node.tier||a.node.id.localeCompare(b.node.id))[0];if(form)submit({type:'transform',nodeId:form.node.id});
 // Focused space strategy preserves the treasury for space projects; normal AI opponents remain active.
 if(!['space','diplomatic'].includes(strategy)){
 const view=structuredClone(s);view.civilizations[id].isPlayer=false;view.civilizations[id].ai={aggression:strategy==='military'?.87:.25,expansion:.8,lastWarTurn:-99};
 for(const o of planAI(view,s.turn+1)){if(o.civId!==id||['research','transform','launch_colony','develop_colony','build_megaproject','wmd_strike','orbital_strike','nuclear_strike','bombardment'].includes(o.type)||(strategy!=='military'&&o.type==='diplomacy'&&o.action==='declare_war'))continue;if(o.type==='diplomacy'&&o.action==='propose_alliance'&&game.pending.some(x=>x.type==='diplomacy'&&x.targetCivId===o.targetCivId))continue;const {orderId,expectedTurn,civId,...order}=o;submit(order);}}
 const r=await game.endTurn();assert.ok(r.advanced,r.reason);turns++;const n=game.state,nc=n.civilizations[id];if(nc.eraId!==lastEra){eraTurns[nc.eraId]=n.turn;lastEra=nc.eraId;}
 if(Object.entries(n.diplomacy).some(([k,v])=>k.split('|').includes(id)&&v.status==='war'))warTurns++;
 if(i%10===0||n.victoryRecord?.civId===id||!nc.alive){const row=report();traces.push(row);console.error(JSON.stringify(row));}
 if(i%20===0){const re=Session.fromEnvelope(game.envelope()).session;assert.ok(re);assert.deepEqual(re.state.victoryRecord,n.victoryRecord);assert.deepEqual(re.state.nationTransformations,n.nationTransformations);game=re;}
}
console.log(JSON.stringify({start:era,nation:nation?.name||people,mode,strategy,seed,turns,accepted,rejected,orders,warTurns,eraTurns,traces,final:report()}));
