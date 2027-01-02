import { mkdirSync, writeFileSync } from 'node:fs';
import { Session, previewWorld } from '../web/src/sim/session.js';
import { legacyScoreForCiv } from '../web/src/sim/legacy_score.js';
import { evaluateVictoryProgress } from '../web/src/sim/victory.js';
import { historicalRealms } from '../web/src/sim/world.js';
import { ROSTER } from '../web/src/data/roster.js';
import { WONDERS } from '../web/src/data/wonders.js';
import { TECHS, ERA_BY_ID } from '../web/src/data/rules.js';
import { validateWonderOrder } from '../web/src/sim/wonders.js';
import { culturalTargets } from '../web/src/sim/cultural_victory.js';
const rows = [];
for (const startEra of ['ancient','industrial','modern','future']) {
 const nations=startEra==='ancient'?ROSTER.filter(n=>n.era==='ancient'):historicalRealms(startEra),nation=nations.find(n=>/United States/.test(n.name))||nations.find(n=>!n.otherCentury);
 const settings={selectedNationId:nation?.id,placement:startEra==='ancient'?'Historical':'Realistic',...(startEra==='ancient'?{nationSize:'Single'}:{}),seed:31,startEra,gameLength:'long',difficulty:'Classic',aiDensity:'Low',people:nation?.people||'Woodland People',wondersEnabled:true,naturalDisasters:false,eventsMode:'Off'};
 const p=previewWorld(settings),game=Session.newGame({settings,people:settings.people,playerName:'RC02 Legacy probe',homelandId:p.eligible[0],seed:p.seed,world:p.world});
 const s=game.state,id=game.playerId,all=Object.values(s.civilizations).filter(c=>c.alive&&!c.isTribe);
 const remaining=WONDERS.filter(w=>!s.wonders?.built?.[w.id]&&s.wonders?.lost?.[w.id]==null).map(w=>w.id);
 const scores=all.map(c=>({name:c.displayName,id:c.id,start:legacyScoreForCiv(s,c.id).score,origin:c.victoryStart?.legacy}));
 rows.push({startEra,player:s.civilizations[id].displayName,remainingWonders:remaining,scores:scores.sort((a,b)=>b.start-a.start).slice(0,5),
 playerScore:legacyScoreForCiv(s,id).score,playerOrigin:s.civilizations[id].victoryStart,
 cultural:evaluateVictoryProgress(s,id).paths.find(p=>p.id==='cultural')});
}
mkdirSync('rc-evidence',{recursive:true});
writeFileSync('rc-evidence/rc02-legacy-openings.json',JSON.stringify(rows,null,2)+'\n');
console.log(JSON.stringify(rows,null,2));

/* Production-turn feasibility measurement: no direct state writes or granted resources.
   Fixed seeds; the same player orders are available in the UI. An unsuccessful run is
   retained as evidence, never relabelled as a cultural victory. */
async function activeCulture(startEra,seed){
 const nations=startEra==='ancient'?ROSTER.filter(n=>n.era==='ancient'):historicalRealms(startEra);
 const nation=nations.find(n=>/United States/.test(n.name))||nations.find(n=>!n.otherCentury);
 const settings={selectedNationId:nation?.id,placement:startEra==='ancient'?'Historical':'Realistic',
 ...(startEra==='ancient'?{nationSize:'Single'}:{}),seed,startEra,gameLength:'long',
 difficulty:'Classic',aiDensity:'Low',people:nation?.people||'Woodland People',wondersEnabled:true,
 naturalDisasters:false,eventsMode:'Off'};
 const p=previewWorld(settings),s=Session.newGame({settings,people:settings.people,playerName:'RC02 Cultural strategy',homelandId:p.eligible[0],seed:p.seed,world:p.world});
 const id=s.playerId,accepted={},rejected={},snapshots=[];
 const submit=o=>{const r=s.order(o),k=o.type+':'+(o.wonderId||o.buildingId||o.techId||o.action||'');const counts=r.accepted?accepted:rejected;counts[k]=(counts[k]||0)+1;return r.accepted;};
 const snapshot=()=>{
  const st=s.state,c=st.civilizations[id],v=evaluateVictoryProgress(st,id),t=culturalTargets(st,id);
  return {turn:st.turn,era:c.eraId,alive:c.alive,legacy:legacyScoreForCiv(st,id).score,
   legacyGoal:t.legacyGoal,wonderGoal:t.wonderGoal,newWonders:v.builtWonders??0,
   path:v.paths.find(p=>p.id==='cultural')||null,victory:st.victoryRecord||null};
 };
 snapshots.push(snapshot());
 for(let turn=1;turn<=250;turn++){
  const st=s.state,c=st.civilizations[id],R=st.research[id];
  if(!c.alive||st.victoryRecord)break;
  const cities=Object.entries(st.cities).filter(([tid,city])=>st.territories[tid]?.owner===id&&!city.ruins&&!city.siege);
  const available=WONDERS.filter(w=>!st.wonders?.built?.[w.id]&&st.wonders?.lost?.[w.id]==null&&!st.wonders?.inProgress?.[w.id]?.some(x=>x.civId===id));
  if(!R.current&&!(R.queue||[]).length){
   const eligible=available.filter(w=>(ERA_BY_ID[w.era]?.index??99)<=ERA_BY_ID[c.eraId].index);
   const priorities=[...eligible.map(w=>w.requires).filter(k=>k&&!R.known.includes(k)),...TECHS.filter(t=>t.era===c.eraId&&t.breakthrough&&!R.known.includes(t.id)).map(t=>t.id),...TECHS.filter(t=>t.era===c.eraId&&!t.locked&&!R.known.includes(t.id)).map(t=>t.id)];
   for(const techId of new Set(priorities))if(submit({type:'research',techId,path:true}))break;
  }
  // Use existing cities and real placement/technology/stockpile validation.
  for(const w of available)for(const [territoryId] of cities){
   if(validateWonderOrder(st,id,territoryId,w.id,s.pending)!==true)continue;
   if(submit({type:'build_wonder',territoryId,wonderId:w.id}))break;
  }
  // Build a missing prerequisite or productive/research building through the paid order pipeline.
  const buildings=[...available.map(w=>w.building).filter(Boolean),'market','farmstead','quarry','factory','research_lab','university','library'];
  let built=false;
  for(const [territoryId,city] of cities){
   if((st.production[territoryId]?.queue||[]).length)continue;
   for(const buildingId of new Set(buildings)){
    if(city.buildings?.includes(buildingId))continue;
    if(submit({type:'build',territoryId,buildingId})){built=true;break;}
   }
   if(built)break;
  }
  if(turn%5===1)for(const rival of Object.values(st.civilizations)){
   if(!rival.alive||rival.id===id||!st.diplomacy[[id,rival.id].sort().join('|')])continue;
   if(submit({type:'diplomacy',action:'propose_trade',targetCivId:rival.id}))break;
  }
  const r=await s.endTurn();if(!r.advanced)throw Error(startEra+' failed turn '+turn+': '+r.reason);
  if(turn%25===0||s.state.victoryRecord||!s.state.civilizations[id].alive)snapshots.push(snapshot());
 }
 const final=snapshot();
 return {startEra,seed,mode:'legal production orders; no injected state',accepted,rejected,snapshots,final,
  culturalVictory:final.victory?.civId===id&&final.victory?.pathId==='cultural'};
}
if(process.env.HOE_RC02_LONG_PROBE==='1'){
 const active=[];
 for(const [era,seed] of [['ancient',3101],['modern',3102],['future',3103]]){
  const row=await activeCulture(era,seed);active.push(row);
  writeFileSync('rc-evidence/rc02-cultural-active.json',JSON.stringify(active,null,2)+'\n');
  console.log('RC02 CULTURAL CAMPAIGN '+JSON.stringify(row));
 }
 if(!active.some(row=>row.culturalVictory))throw Error('No played Cultural victory demonstrated in these campaigns; F-14 remains unverified.');
}
