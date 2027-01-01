import { TECHS } from '../honor-of-empires/web/src/data/rules.js';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { researchPointsPerTurn } from '../honor-of-empires/web/src/sim/research_pace.js';
import { historicalRealms } from '../honor-of-empires/web/src/sim/world.js';
import { planAI } from '../honor-of-empires/web/src/sim/ai.js';
import { realmYield } from '../honor-of-empires/web/src/sim/effects.js';
import { knownInEra, researchPath, validateResearchPlan, breakthroughNeed } from '../honor-of-empires/web/src/sim/research.js';
const [startEra='ancient',requestedPeople='Woodland People',gameLength='short',year='',seedStr='20270102',placement='Sandbox',run='opening']=process.argv.slice(2); const seed=Number(seedStr), full=run==='full'||run==='managed'; let era=startEra; const eraTurns={}; let entryTurn=0;
const realms=placement==='Realistic'?historicalRealms(era,year?Number(year):null).filter(x=>!x.otherCentury):[]; const nation=realms.find(x=>x.people===requestedPeople)||realms[0]; const people=nation?.people||requestedPeople;
const settings={difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',naturalDisasters:true,wondersEnabled:true,pace:'Standard',eventsMode:'Standard',startingResources:'Standard',customCapitalName:'',customColorHex:'',customFlagMotif:'',customTraits:[],startEra:era,gameLength,people,seed,...(nation?{placement:'Realistic',selectedNationId:nation.id}:{}),...(year?{startYear:Number(year)}:{})};
const pv=previewWorld(settings); let s=Session.newGame({settings,people,playerName:'Pacing Probe',homelandId:nation?.capitalId||pv.eligible[0],seed:pv.seed,world:pv.world});
const pid=s.playerId;const initial=s.state;const initialYear=initial.calendar.year;const startKnown=knownInEra(initial,pid,era); const initialRate=researchPointsPerTurn(initial,pid,realmYield(initial,pid));
const initialEndgame=new Set(TECHS.filter(x=>x.era==='future'&&x.endgame&&initial.research[pid].known.includes(x.id)).map(x=>x.id));
let managedOrders=0,managedRejected=0;
let transition=null,deficitTurns=0,orders=0,rejected=0,late=0,firstError=null,techCounts=[],rp=[], aiTransitions={}; let t=0;
for(t=1;t<=(full?260:45);t++){
 const st=s.state,c=st.civilizations[pid],R=st.research[pid];if(!c.alive){firstError='player defeated';break;}
 if(c.eraId!==era){transition=t-1;break;}
 if(!R.current){const goal=TECHS.find(x=>x.era===era&&(x.breakthrough&&x.advancesTo||x.endgame)&&!R.known.includes(x.id)); if(goal){let path=researchPath(st,pid,goal.id);if(validateResearchPlan(st,pid,goal.id,path)){const r=s.order({type:'research',techId:goal.id,path:true}); if(r.accepted)orders++;else{rejected++;firstError??=r.reason;}}
 else {rejected++;firstError??='unreachable path '+goal.id; const x=TECHS.find(x=>x.era===era&&!x.locked&&!x.breakthrough&&!x.endgame&&!x.repeatable&&!R.known.includes(x.id)&&x.requires.every(i=>R.known.includes(i))&&!x.needsBuilding); if(x&&s.order({type:'research',techId:x.id}).accepted)orders++;}}
 }
 // Use the ordinary AI strategy only as a legal-order generator on a planning copy.
 // No changes to the live player, resources, military or opponents.
 if(run==='managed'){const view=structuredClone(st);view.civilizations[pid].isPlayer=false;view.civilizations[pid].ai={aggression:.4,expansion:.7,lastWarTurn:-99};for(const o of planAI(view,st.turn+1)){if(o.civId!==pid||o.type==='research'||(o.type==='diplomacy'&&o.action==='declare_war'))continue;const {orderId,expectedTurn,civId,...order}=o;if(s.order(order).accepted)managedOrders++;else managedRejected++;}}
 const r=await s.endTurn(); if(!r.advanced){firstError=r.reason;break;}
 if(t%25===10){const saved=s.envelope(), restored=Session.fromEnvelope(saved).session;if(!restored||restored.state.turn!==s.state.turn||JSON.stringify(restored.state.research[pid])!==JSON.stringify(s.state.research[pid]))throw Error('checkpoint mismatch');s=restored;}
 const next=s.state;for(const [id,cs] of Object.entries(next.civilizations))if(!cs.isPlayer&&!cs.isTribe&&cs.eraId!==era&&!aiTransitions[id])aiTransitions[id]=t;
 if(full && t%10===0) console.error(JSON.stringify({turn:t,era:next.civilizations[pid].eraId,eraTurns,stock:next.resources[pid],known:knownInEra(next,pid,era)}));
 const res=next.resources[pid]; if(res.gold<=0||res.food<=0)deficitTurns++; if(Object.values(res).some(x=>typeof x==='number'&&(!Number.isFinite(x)||x<0)))throw Error('negative resource');
 techCounts.push(knownInEra(next,pid,era));rp.push(Math.round(researchPointsPerTurn(next,pid,realmYield(next,pid))));
 if(next.civilizations[pid].eraId!==era){transition=t;eraTurns[era]=t-entryTurn;if(!full)break;era=next.civilizations[pid].eraId;entryTurn=t;transition=null;}
 if(era==='future' && TECHS.some(x=>x.era==='future'&&x.endgame&&!initialEndgame.has(x.id)&&next.research[pid].known.includes(x.id))){late=t-entryTurn;break;}
}
console.log(JSON.stringify({era,startEra,eraTurns,managedOrders,managedRejected,people,year,gameLength,seed,placement,nation:nation?.name,initialYear,finalYear:s.state.calendar.year,startKnown,needed:breakthroughNeed(era),initialRate,transition,late,turns:s.state.turn,techCounts,rp,orders,rejected,firstError,deficitTurns,aiTransitions,finalStock:s.state.resources[pid],alive:s.state.civilizations[pid].alive}));
