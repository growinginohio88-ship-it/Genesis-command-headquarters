import { airSuperiorityCap, orbitalSupremacyCap, modernizationsOf } from '../sim/modernization.js';

import {renderOverheadField} from './battle_overhead.js';
import {cues,commandUrl} from './bc06_assets.js';
import {pickBatch8Sound} from './batch8_sound_variants.js';
import {blueRedReport,forceSnapshot,isSortieDomain} from './battle_lab_results.js';
import {ERA_BY_ID,UNIT_BY_ID} from '../data/rules.js';
import {BATTLE_PHASES,combatPhases,sharedCombatProfile} from '../sim/combat_operations.js';
import {BATTLE_PLANS,setArmyBattlePlan} from '../sim/war_depth.js';
import {tacticsFor,tacticEligibility} from '../sim/tactics.js';
import {ENGAGEMENT_CONTROL,engagementControlOf,setEngagementControl} from '../sim/battle_command.js';
import {AIR_MISSIONS,setAirMission} from '../sim/warfare_24.js';
import {GALACTIC_DOCTRINES,setGalacticDoctrine} from '../sim/galactic_war.js';
import {countArmiesMen} from '../sim/battle_reports.js';
import {validateOrder,friendlyPort} from '../sim/orders.js';
import {fleetNeighbors,isZone,placeName} from '../sim/sea.js';
import {terr} from '../sim/world.js';
import {unitCardArt,portraitArt,flagSvg} from '../ui/art.js';
import {combatBackground,renderTacticalVisual,renderDomainReportVisual} from '../ui/tactical_visual.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>Math.round(Number(v)||0).toLocaleString();
const pct=v=>Math.min(100,Math.max(0,Number(v)||0));
const labels={land:'LAND BATTLE',naval:'NAVAL ENGAGEMENT',air:'AIR COMBAT',orbital:'ORBITAL COMBAT',siege:'SIEGE',trench:'TRENCH WARFARE'};
const phaseName=id=>BATTLE_PHASES[id]?.name||String(id||'Ready').replaceAll('_',' ');
export function createCommandScreen(root,lab,{advance,close,reset,isDone}){
 let drawer='',detail='',soundOn=true,audio=null,soundNodes=[],bc06Audio=[],bc06Timers=[],modeView='regiments',showResolved=false,notice='',noticeTimer=0,shownTurn=lab.state.turn,priorShare=50,animationFrom=50,animateRound=false,playing=false,frame=0;const duration=4400;
 const panel=document.createElement('section');panel.id='lab-command';panel.dataset.domain=lab.domain;panel.dataset.era=lab.era;panel.setAttribute('aria-label','Battle command center');root.append(panel);
 const S=()=>lab.state, A=()=>S().armies['lab-blue'], D=()=>S().armies['lab-red'];
 const E=()=>lab.key?S().activeEngagements?.[lab.key]:null;
 const R=()=>blueRedReport(lab.domain==='air'?S().airBattleReports.at(-1):lab.domain==='orbital'?S().orbitalBattleReports.at(-1):S().battleReports.at(-1),lab.playerId);
 const field=()=>['land','naval','trench'].includes(lab.domain);
 const ground=()=>['land','trench','siege'].includes(lab.domain);
 const finished=()=>!!lab.outcome||isDone();
 const known=()=>S().research[lab.playerId].known;
 const force=(side)=>{
  const a=side==='blue'?A():D();
  if(side==='red'&&lab.domain==='siege')return {units:S().territories[lab.target]?.owner===lab.enemyId?S().cities[lab.target]?.garrison||{}:{},owner:lab.enemyId,territoryId:lab.target};
  return a;
 };
 const countHtml=(from,to)=>'<b data-from="'+from+'" data-to="'+to+'">'+fmt(to)+'</b>';const initial=lab.initialMetrics;const latest=()=>lab.roundHistory.at(-1);
 const roster=f=>Object.entries(f?.units||{}).filter(([,n])=>n>0);
 const art=(id,f)=>unitCardArt(UNIT_BY_ID[id],S().civilizations[f?.owner],null);
 const meter=(n)=>'<div class="bl-meter"><i style="width:'+pct(n)+'%"></i></div>';
 function side(side){
  const f=force(side),c=S().civilizations[side==='blue'?lab.playerId:lab.enemyId],gp=S().greatPeople?.[f?.generalId],r=R();
  const snap=forceSnapshot(lab,side),kind=lab.domain==='air'?'aircraft':lab.domain==='orbital'?'stacks':'personnel',remaining=snap[kind],loss=latest()?.losses?.[side];
  const isSiege=side==='red'&&lab.domain==='siege';
  const title=c?.displayName||(side==='blue'?'BLUE FORCE':'RED FORCE');
  const entries=roster(f),strength=lab.domain==='orbital'?(initial[side].effective?100*snap.effective/initial[side].effective:0):initial[side][kind]?100*remaining/initial[side][kind]:0;
  const stat=(k,v)=>'<div class="bl-stat"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>';
  const id=side==='blue'?lab.playerId:lab.enemyId,prefix=side==='blue'?'attacker':'defender';
  const round=latest()?.trace||E()?.lastRound;
  const delta=v=>{const n=Math.round(100*(v-1));return (n>0?'+':'')+n+'%';};
  const orbit=round?.[prefix+'Orbit'],orbitPower=(round?.attackerOrbitalPower||0)+(round?.defenderOrbitalPower||0);
  const extra=(ERA_BY_ID[lab.era]?.index??0)>=5?stat('Platform refits',modernizationsOf(S(),id).length)+(lab.domain==='air'?stat('Sky ceiling',airSuperiorityCap(S(),id)+'%'):lab.domain==='orbital'?stat('Orbital ceiling',orbitalSupremacyCap(S(),id)+'%'):orbitPower>0&&Number.isFinite(orbit)?stat('Orbital support',delta(orbit)):''):'';

  return '<aside class="bl-side '+side+'"><div class="bl-side-head">'+(gp?'<img src="'+esc(portraitArt(gp,c))+'" alt="">':'')+'<div><b>'+(c?flagSvg(c,'sm'):'')+esc(title)+'</b><small>'+esc(gp?.name||(isSiege?'City garrison':'No commander'))+'</small></div></div>'+
   '<div class="bl-stat"><span>'+esc(lab.domain==='air'?'Aircraft':lab.domain==='orbital'?'Formations':lab.domain==='naval'?'Crew':'Personnel')+'</span>'+countHtml(remaining+(loss?.round||0),remaining)+'</div>'+meter(strength)+ '<div class="bl-loss"><span>LOSSES</span><b data-prefix="−" data-from="'+Math.max(0,(loss?.total||0)-(loss?.round||0))+'" data-to="'+(loss?.total||0)+'">−'+fmt(loss?.total||0)+'</b><small>'+(loss?.round?'−'+fmt(loss.round)+' last round':'No new losses')+'</small></div>'+
   (isSiege?stat('Walls',fmt(S().cities[lab.target]?.wallHp??100)+'%')+meter(S().cities[lab.target]?.wallHp??100)+stat('Food stores',fmt(S().cities[lab.target]?.foodStore)):field()||ground()?stat('Fighting spirit',fmt(f?.combatResolve??(f?85:0)))+meter(f?.combatResolve??(f?85:0))+
    stat('Morale / fatigue',fmt(f?.morale??0)+' / '+fmt(f?.fatigue??0))+stat(lab.domain==='trench'&&side==='red'?'Trenches':'Supply',lab.domain==='trench'&&side==='red'?'LV '+fmt(S().territories[lab.target]?.fieldWorks?.trenches||0):f?.lowSupply?'LOW':f?'READY':'—'):(stat(lab.domain==='orbital'?'Hull readiness':'Fighter power',lab.domain==='orbital'?fmt(strength)+'%':fmt(snap.power))+stat(lab.domain==='orbital'?'Fleet stacks':'Active wings',fmt(snap.stacks))))+
   '<div class="bl-extra">'+extra+'</div><div class="bl-roster">'+(entries.slice(0,2).map(([id,n])=>{const cap=lab.initialFormations?.[side]?.units?.[id]||n,ready=Math.max(0,Math.min(1,f?.hp?.[id]??1));return '<div class="bl-unit" data-unit="'+esc(id)+'"><img src="'+esc(art(id,f))+'" alt=""><span title="'+esc(UNIT_BY_ID[id]?.name||id)+'">'+esc(UNIT_BY_ID[id]?.name||id)+'<i class="bl-unit-strength" style="--unit-strength:'+pct(100*n*ready/cap)+'%"></i></span><b>'+fmt(n)+'</b></div>';}).join('')||'<span class="bl-detail">No units remaining</span>')+'</div><button class="bl-roster-open" data-cmd="forces">FORCES · '+entries.length+'</button></aside>';
 }
 function phases(){
  const e=E(),r=R(),domain=lab.domain;
  const ids=domain==='siege'?['Invest','Breach / Assault','Outcome']:combatPhases(e?.combatProfile||sharedCombatProfile(S(),lab.playerId,lab.enemyId,domain==='trench'?'land':domain));
  // Air is a single production sortie resolution with a recorded four-stage sequence, not four independently stepped phases.
  const next=domain==='siege'?(finished()?ids[2]:A()?.order?.assault?ids[1]:ids[0]):domain==='air'?ids[0]:e?.nextPhase||r?.nextPhase||r?.phase||ids[0];
  const at=finished()?ids.length:ids.indexOf(next);
  return '<div class="bl-phases" aria-label="Combat phase sequence">'+ids.map((id,i)=>'<div class="bl-phase '+(i===at?'current':i<at?'past':'')+'" '+(i===at?'aria-current="step"':'')+'><small>'+String(i+1).padStart(2,'0')+'</small><b>'+esc(domain==='siege'?id:phaseName(id))+'</b></div>').join('')+'</div>';
 }
 function theater(){
  const a=force('blue'),d=force('red'),e=E(),r=R(),s=S(),dom=lab.domain;
  const t=terr(lab.target);const bg=combatBackground(dom==='trench'||dom==='siege'?'land':dom,lab.era,t?.terrain,false);
  const plate=f=>{const u=roster(f).sort((x,y)=>y[1]-x[1])[0];return '<div class="bl-plate">'+(u?'<img src="'+esc(art(u[0],f))+'" alt="'+esc(UNIT_BY_ID[u[0]]?.name)+'"><span>'+esc(UNIT_BY_ID[u[0]]?.name)+'</span>':'<span>Force withdrawn</span>')+'</div>'};
  const reportPower=r&&['air','orbital'].includes(dom);
  const actual=latest()?.power||lab.roundHistory.findLast(x=>x.power)?.power;const as=actual?.blue??(isSortieDomain(dom)?forceSnapshot(lab,'blue').power:e?.lastRound?.attackerStrength),ds=actual?.red??(isSortieDomain(dom)?forceSnapshot(lab,'red').power:e?.lastRound?.defenderStrength);
  const share=as!=null&&ds!=null&&as+ds>0?100*as/(as+ds):50;
  priorShare=share;const winnerId=lab.outcome?lab.outcome.winnerId:r?.winnerId;const winner=finished()&&winnerId?s.civilizations[winnerId]?.displayName:null;
  const scene=renderOverheadField(lab,{resolved:showResolved&&!!latest(),animate:animateRound,share,done:finished(),mode:modeView});
  return '<section class="bl-theater" style="background-image:url(\''+esc(bg)+'\')"><div class="bl-theater-heading"><b>'+esc(winner?winner+' wins':finished()?(lab.outcome?.reason||'Battle concluded'):dom==='siege'?'City under siege':e?phaseName(e.nextPhase||e.phase):dom==='air'?'Airspace contest':dom==='orbital'?'Orbital theater':'Battlefield')+'</b><div class="ov-switch"><button data-cmd="history" '+(!latest()?'disabled':'')+'>'+ (showResolved?'NEXT ORDERS':'LAST ROUND')+'</button><button data-cmd="view" aria-pressed="'+(modeView==='regiments')+'">REGIMENTS</button><button data-cmd="symbols" aria-pressed="'+(modeView==='symbols')+'">SYMBOLS</button></div></div><div class="bl-pressure"><span>'+ (as!=null?fmt(as):'—')+'</span><b>'+ (as!=null&&ds!=null?(dom==='air'?'AIR SUPERIORITY':dom==='orbital'?'ORBITAL ADVANTAGE':dom==='naval'?'SEA CONTROL PRESSURE':'BATTLE PRESSURE'):'AWAITING COMBAT')+'</b><span>'+(ds!=null?fmt(ds):'—')+'</span><div class="bl-pressure-meter" style="--from:'+animationFrom+'%;--to:'+share+'%"><i style="width:'+share+'%"></i><i style="width:'+(100-share)+'%"></i><b class="bl-pressure-marker" style="left:'+share+'%"></b></div></div><div class="bl-field '+(animateRound?'firing':'')+'">'+scene+'</div></section>';
 }
 function currentOrder(){
  const a=A(),s=S(),dom=lab.domain;
  if(dom==='air')return AIR_MISSIONS[s.civilizations[lab.playerId].airMission||'superiority']?.name||'Air superiority';
  if(dom==='orbital')return GALACTIC_DOCTRINES[s.civilizations[lab.playerId].galacticDoctrine]?.name||'Default doctrine';
  if(dom==='siege')return a?.order?.assault?'Assault ordered':'Maintain siege';
  return [ground()?BATTLE_PLANS[a?.battlePlan||'standard']?.name:null,tacticsFor(s,a||{owner:lab.playerId,units:{}}).find(([id])=>id===a?.tactic)?.[1]?.name||'No selected tactic'].filter(Boolean).join(' · ');
 }
 const button=(action,name,sub='',cls='',disabled=false)=>'<button data-cmd="'+action+'" class="'+cls+'" '+(disabled?'disabled':'')+'><img class="bc06-command" alt="" src="'+commandUrl(({orders:lab.domain==='air'?'mission':lab.domain==='orbital'?'doctrine':'tactics',plans:'battle_plan',mode:'command',log:'log',retreat:'withdraw',disengage:'withdraw',advance:finished()?'reset':'advance',forces:'regiments',siegeinfo:'breach'})[action]||'command')+'">'+esc(name)+(sub?'<small>'+esc(sub)+'</small>':'')+'</button>';
 function footer(){
  const a=A(),mode=engagementControlOf(S(),a),dom=lab.domain,over=finished();
  const action=dom==='air'?'MISSIONS':dom==='orbital'?'DOCTRINES':dom==='siege'?'SIEGE ORDERS':'TACTICS';
  const orderButton=button('orders',action,dom==='air'||dom==='orbital'?'Select mission':dom==='siege'?'Breach / assault':'Select tactic','',over);
  const planButton=ground()&&dom!=='siege'?button('plans','BATTLE PLAN',BATTLE_PLANS[a?.battlePlan||'standard']?.name||'Standard','',over):field()?button('mode','COMMAND',mode,'',over):button('forces','FORCES','Unit records');
  const third=field()&&ground()?button('mode','COMMAND',mode,'',over):field()||isSortieDomain(dom)?button('log','BATTLE LOG','Round results'):button('log','SIEGE LOG','Round results');
  const fourth=field()?button('retreat','WITHDRAW','Safe routes','danger',over):isSortieDomain(dom)?button('disengage',dom==='air'?'RETURN TO BASE':'DISENGAGE','End engagement','danger',over):button('siegeinfo','FORTRESS','Walls / stores');
  return '<div class="bl-footer">'+orderButton+planButton+third+fourth+button('advance',playing?'RESOLVING…':over?'REPLAY':'ADVANCE',playing?'Battle playback':over?'Same scenario':dom==='air'?'Resolve sortie':'Resolve phase','go',playing)+'</div>';
 }
 function option(action,id,name,description,active=false,disabled=false){
  return '<div class="bl-option"><button data-action="'+action+'" data-value="'+esc(id)+'" aria-pressed="'+active+'" '+(disabled?'disabled':'')+'>'+esc(name)+'</button><button class="help" data-cmd="help" data-title="'+esc(name)+'" data-detail="'+esc(description||'')+'" aria-label="About '+esc(name)+'">?</button></div>';
 }
 function log(){
  const observed=lab.roundHistory.map(x=>'<div class="bl-logrow"><b>Round '+fmt(x.turn)+'</b><span>Blue −'+fmt(x.losses.blue.round)+'</span><span>Red −'+fmt(x.losses.red.round)+'</span></div>').reverse().join('');
  if(isSortieDomain(lab.domain))return '<p class="bl-detail">'+esc(lab.outcome?.reason|| (lab.domain==='air'?'Aircraft lost per sortie':'Formations removed; damaged survivors retain hull readiness.'))+'</p>'+(observed||'<p>No rounds resolved yet.</p>');
  const e=E(),r=R(),s=S(),records=e?.log||r?.phases||r?.combatRounds||[];
  if(['air','orbital'].includes(lab.domain)){const list=lab.domain==='air'?s.airBattleReports:s.orbitalBattleReports;return list.length?list.slice().reverse().map(x=>'<div class="bl-logrow"><b>Round '+fmt(x.round||x.turn)+'</b><span>Power '+fmt(x.attackerPower)+' / '+fmt(x.defenderPower)+'</span><span>'+ (lab.domain==='air'?'Lost '+fmt(x.attackerLost)+' / '+fmt(x.defenderLost):'Loss share '+fmt(x.attackerLossShare*100)+'% / '+fmt(x.defenderLossShare*100)+'%')+'</span></div>').join(''):'<p class="bl-detail">No rounds resolved yet.</p>';}
  let h=records.length?records.slice().reverse().map(x=>'<div class="bl-logrow"><b>Round '+fmt(x.round)+' · '+esc(phaseName(x.phase))+'</b><span>Lost '+fmt(x.attackerLost)+' / '+fmt(x.defenderLost)+'</span><span>Spirit '+fmt(x.attackerResolve)+' / '+fmt(x.defenderResolve)+'</span></div>').join(''):'<p class="bl-detail">No phase history yet.</p>';
  if(r?.att||r?.def)h+='<p class="bl-detail">Final losses: attacker '+fmt(r.att?.killed)+' killed, '+fmt(r.att?.wounded)+' wounded; defender '+fmt(r.def?.killed)+' killed, '+fmt(r.def?.wounded)+' wounded.</p>';
  if(lab.domain==='siege'){const c=s.cities[lab.target];h+='<p class="bl-detail">Wall condition '+fmt(c?.wallHp??100)+'% · Stores '+fmt(c?.foodStore)+' · Siege rounds '+fmt(c?.siege?.turns)+'</p>';}
  return h;
 }
 function retreatOptions(){
  const a=A(),s=S();if(!a)return [];
  const ids=lab.domain==='naval'?fleetNeighbors(s,lab.playerId,a.territoryId,friendlyPort(s,lab.playerId)):(terr(a.territoryId)?.adj||[]);
  return ids.filter(id=>!s.territories[id]?.owner||s.territories[id].owner===lab.playerId).filter(id=>validateOrder({type:'army_move',civId:lab.playerId,armyId:a.id,targetId:id,stance:'retreat'},s)===true);
 }
 function drawerHtml(){
  if(!drawer)return '';
  const s=S(),a=A(),dom=lab.domain,over=finished();let title='',content='';
  if(drawer==='orders'){
   title=dom==='air'?'Air missions':dom==='orbital'?'Orbital doctrines':dom==='siege'?'Siege orders':'Choose tactics';
   if(dom==='air'||dom==='orbital'){const data=dom==='air'?AIR_MISSIONS:GALACTIC_DOCTRINES;const selected=dom==='air'?s.civilizations[lab.playerId].airMission||'superiority':s.civilizations[lab.playerId].galacticDoctrine;content='<div class="bl-options">'+Object.values(data).map(x=>option('mission',x.id,x.name,x.desc||x.text,selected===x.id)).join('')+'</div>';}
   else if(dom==='siege'){content='<div class="bl-options">'+option('siege','wait','Maintain siege','Continue siege and wall degradation.',!a?.order?.assault)+option('siege','assault','Order assault','Storm the city using the production siege rules.',!!a?.order?.assault)+'</div>';}
   else {const groups={};for(const [id,t] of tacticsFor(s,a||{owner:lab.playerId,units:{}})){const k=t.group||'General tactics';(groups[k]??=[]).push([id,t]);}content=Object.entries(groups).map(([group,items])=>'<div class="bl-group">'+esc(group)+'</div><div class="bl-options">'+items.map(([id,t])=>option('tactic',id,t.name,t.text,a?.tactic===id,tacticEligibility(s,a,id)!==true)).join('')+'</div>').join('')||'<p class="bl-detail">No tactics available in this era.</p>';}
  }else if(drawer==='plans'){title='Battle plan';content='<div class="bl-options">'+Object.values(BATTLE_PLANS).filter(x=>!x.requires||known().includes(x.requires)).map(x=>option('plan',x.id,x.name,x.desc,(a?.battlePlan||'standard')===x.id)).join('')+'</div>';}
  else if(drawer==='mode'){title='Command authority';content='<div class="bl-options">'+Object.values(ENGAGEMENT_CONTROL).map(x=>option('mode',x.id,x.name,x.text,engagementControlOf(s,a)===x.id)).join('')+'</div>';}
  else if(drawer==='disengage'){title='End this engagement?';content='<div class="bl-options">'+option('disengage','yes',dom==='air'?'Return to base':'Disengage fleet','End this isolated operation; surviving units remain intact.')+'</div>';} 
  else if(drawer==='retreat'){title='Withdrawal routes';const routes=retreatOptions();content='<p class="bl-detail">Withdrawal takes effect next round. Losses depend on the phase, supply and enemy pursuit.</p><div class="bl-options">'+routes.map(id=>option('retreat',id,placeName(s,id),'Withdraw via the real movement validator.')).join('')+'</div>'+(routes.length?'':'<p class="bl-detail">No legal route available.</p>');}
  else if(drawer==='log'){title='Battle record';content=log();}
  else if(drawer==='siegeinfo'){const c=s.cities[lab.target];title='Fortress condition';content='<p class="bl-detail">Wall integrity: '+fmt(c?.wallHp??100)+'% · Stores: '+fmt(c?.foodStore)+' · Rounds under siege: '+fmt(c?.siege?.turns)+'</p>';}
  else if(drawer==='forces'){title='Force records';content='<div class="bl-detail">'+['blue','red'].map(x=>'<h3>'+x.toUpperCase()+'</h3>'+roster(force(x)).map(([id,n])=>'<p>'+esc(UNIT_BY_ID[id]?.name)+' · '+fmt(n)+' stacks · '+fmt(100*(force(x)?.hp?.[id]??1))+'% readiness</p>').join('')).join('')+'</div>';}
  else if(drawer==='help'){title='Order details';content='<div class="bl-detail">'+esc(detail)+'</div>';}
  return '<section class="bl-drawer '+(['orders','plans','mode','retreat','disengage'].includes(drawer)?'bl-popbuttons':'')+'" role="dialog" aria-label="'+esc(title)+'"><header class="bl-drawer-head">'+esc(title)+'<button data-cmd="dismiss">CLOSE</button></header><div class="bl-drawer-body">'+content+'</div></section>';
 }
 function render(){
  if(!panel.isConnected)return;
  const s=S(),e=E(),over=finished(),r=R(),name=ERA_BY_ID[lab.era]?.name||lab.era;animateRound=s.turn>shownTurn&&s.turn>0;if(animateRound){animationFrom=priorShare;showResolved=true;playing=true;}shownTurn=s.turn;
  const round=lab.domain==='air'?s.turn:e?.rounds??r?.round??s.turn;
  panel.classList.toggle('bl-resolving',animateRound);panel.innerHTML='<header class="bl-top"><div class="bl-title"><strong>'+labels[lab.domain]+'</strong><small>'+esc(name)+' · '+(over?'RESULT':'Round '+fmt(round)+(isSortieDomain(lab.domain)?' / '+(lab.domain==='air'?6:8):'')+(e?' · Cycle '+fmt(e.cycle||1):''))+'</small></div><div class="bl-top-actions"><button data-cmd="skip" '+(playing?'':'hidden')+'>SKIP</button><button data-cmd="sound" aria-pressed="'+soundOn+'" aria-label="Toggle combat sounds">'+(soundOn?'SOUND ON':'MUTED')+'</button><button data-cmd="log">LOG</button><button data-cmd="reset">RESET</button><button data-cmd="close">SETUP</button></div></header>'+phases()+
  '<div class="bl-main">'+side('blue')+theater()+side('red')+'</div><div class="bl-order-summary"><span><b>STANDING ORDERS:</b> '+esc(currentOrder())+'</span><span>'+(over?esc(lab.outcome?.reason||'COMPLETE'):lab.domain==='air'?'New sortie each advance':e?'Next: '+esc(phaseName(e.nextPhase||e.phase)):'Ready')+'</span></div>'+footer()+drawerHtml()+(notice?'<div class="bl-notice" role="status">'+esc(notice)+'</div>':'');
 }
 function stopSounds(){for(const t of bc06Timers)clearTimeout(t);bc06Timers=[];for(const a of bc06Audio){a.pause();a.currentTime=0;}bc06Audio=[];for(const n of soundNodes){try{n.stop()}catch{}}soundNodes=[];}
 function initAudio(){if(!soundOn)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});}catch{}}
 function playSounds(){
  if(!soundOn)return;stopSounds();const row=latest();if(!row||(!row.report&&isSortieDomain(lab.domain)))return;
  const hit=Object.values(row.losses||{}).some(x=>x.round>0||x.effectiveDamage>0);
  for(const [delay,id] of cues(lab.domain,lab.era,hit)){const choice=pickBatch8Sound(id);if(!choice.url)continue;const a=new Audio(choice.url);a.volume=.35;bc06Audio.push(a);bc06Timers.push(setTimeout(()=>{if(soundOn&&playing)a.play().catch(()=>{if(choice.fallback&&soundOn&&playing){a.src=choice.fallback;a.play().catch(()=>{});}});},delay*1000));}
 }
 function finishPlayback(){cancelAnimationFrame(frame);stopSounds();playing=false;animateRound=false;render();}
 function playback(){
  if(!playing)return;playSounds();const t0=performance.now(),phases=[...panel.querySelectorAll('.bl-phase')],nodes=[...panel.querySelectorAll('[data-from][data-to]')];
  const tick=now=>{if(!panel.isConnected){playing=false;return;}const p=Math.min(1,(now-t0)/duration),q=Math.max(0,Math.min(1,(p-.22)/.65));for(const n of nodes)n.textContent=(n.dataset.prefix||'')+fmt(Number(n.dataset.from)+(Number(n.dataset.to)-Number(n.dataset.from))*q);
   if(lab.domain==='air'){const at=Math.min(phases.length-1,Math.floor(p*phases.length));phases.forEach((n,i)=>{n.classList.toggle('current',i===at);n.classList.toggle('past',i<at);if(i===at)n.setAttribute('aria-current','step');else n.removeAttribute('aria-current');});}const fx=Math.max(0,Math.min(5,Math.floor((p-.25)*18)));for(const node of panel.querySelectorAll('.bc06-fx'))node.setAttribute('viewBox',(fx%3*128)+' '+(Math.floor(fx/3)*128)+' 128 128');panel.style.setProperty('--play-progress',p*100+'%');if(p<1)frame=requestAnimationFrame(tick);else finishPlayback();};
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){finishPlayback();return;}tick(t0);
 }
 function tell(message){notice=message;clearTimeout(noticeTimer);render();noticeTimer=setTimeout(()=>{notice='';render()},2200);}
 panel.addEventListener('click',ev=>{
  const formation=ev.target.closest('.ov-formation');if(formation&&!playing){tell(formation.dataset.name+' · '+formation.dataset.after+' stacks · '+formation.dataset.readiness+'% readiness');return;}const b=ev.target.closest('button');if(!b||b.disabled)return;
  const cmd=b.dataset.cmd,action=b.dataset.action,id=b.dataset.value,s=S(),a=A();let res;
  if(cmd==='sound'){soundOn=!soundOn;if(!soundOn)stopSounds();else initAudio();b.textContent=soundOn?'SOUND ON':'MUTED';b.setAttribute('aria-pressed',soundOn);return;}
  if(cmd==='skip'){finishPlayback();return;}
  if(playing&&!['close','reset'].includes(cmd))return;
  if(cmd==='advance'){drawer='';clearTimeout(noticeTimer);notice='';if(finished()){reset();return;}try{initAudio();advance();render();playback();}catch(err){playing=false;tell(err.message||'Combat resolution failed');}return;}
  if(cmd==='disengage'){drawer='disengage';render();return;}
  if(cmd==='close'){clearTimeout(noticeTimer);cancelAnimationFrame(frame);stopSounds();audio?.close().catch(()=>{});panel.remove();close();return;}
  if(cmd==='reset'){clearTimeout(noticeTimer);cancelAnimationFrame(frame);stopSounds();audio?.close().catch(()=>{});panel.remove();reset();return;}
  if(cmd==='view'||cmd==='symbols'){modeView=cmd==='view'?'regiments':'symbols';render();return;}
  if(cmd==='history'){showResolved=!showResolved;render();return;}
  if(cmd==='dismiss'){drawer='';render();return;}
  if(cmd==='help'){drawer='help';detail=b.dataset.title+': '+b.dataset.detail;render();return;}
  if(cmd){drawer=cmd;render();return;}
  if(action==='disengage'){lab.outcome={status:'complete',reason:lab.domain==='air'?'Blue wings returned to base':'Blue fleet disengaged',winnerId:lab.enemyId};drawer='';advance();render();return;}
  if(action==='plan'){res=setArmyBattlePlan(s,lab.playerId,a.id,id);if(res.ok)a.battleControl='command';}
  if(action==='tactic'){const allowed=tacticEligibility(s,a,id);if(allowed===true){a.tactic=id;a.battleControl='command';res={ok:true,summary:'Tactic selected for next round.'};}else res={ok:false,reason:allowed};}
  if(action==='mode')res=setEngagementControl(s,lab.playerId,lab.key,id);
  if(action==='mission')res=(lab.domain==='air'?setAirMission:setGalacticDoctrine)(s,lab.playerId,id);
  if(action==='siege'&&a?.order){a.order.assault=id==='assault';res={ok:true,summary:id==='assault'?'Assault ordered.':'Siege maintained.'};}
  if(action==='retreat'&&a){const legal=validateOrder({type:'army_move',civId:lab.playerId,armyId:a.id,targetId:id,stance:'retreat'},s);if(legal===true){a.order={stance:'retreat',targetId:id};a.auto=false;a.battleControl='command';res={ok:true,summary:'Withdrawal ordered for next round.'};}else res={ok:false,reason:legal};}
  if(res){if(res.ok){drawer='';showResolved=false;}tell(res.summary||res.reason||'Order updated.');}
 });
 render();return {render,remove(){clearTimeout(noticeTimer);panel.remove()}};
}
