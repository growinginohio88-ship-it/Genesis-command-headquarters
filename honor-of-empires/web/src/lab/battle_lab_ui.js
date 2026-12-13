
import {ERAS,UNIT_BY_ID} from '../data/rules.js';
import {GameUI} from '../ui/game_ui.js';
import {BATTLE_PHASES} from '../sim/combat_operations.js';
import {AIR_MISSIONS,setAirMission} from '../sim/warfare_24.js';
import {GALACTIC_DOCTRINES,setGalacticDoctrine} from '../sim/galactic_war.js';
import {renderDomainReportVisual} from '../ui/tactical_visual.js';
import {countArmiesMen} from '../sim/battle_reports.js';
import {createBattleLab,stepBattleLab,fullTech,unitOptions,domainAvailable,defaultForce,DOMAINS} from './battle_lab_model.js';
const $=id=>document.getElementById(id), root=$('lab');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={land:'Land battle',naval:'Naval battle',air:'Air combat',orbital:'Orbital combat',siege:'Siege / assault',trench:'Trench battle'};
let lab=null, game=null, done=false;
const status=(msg,err=false)=>{$('status').textContent=msg;$('status').classList.toggle('error',err)};
const era=()=>$('era').value, domain=()=>$('domain').value;
$('era').innerHTML=ERAS.map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('');$('era').value='industrial';
function addRow(side,id,count=1){
 const row=document.createElement('div');row.className='unitrow';
 const options=unitOptions(era(),domain());row.innerHTML='<select aria-label="Unit type">'+options.map(u=>'<option value="'+esc(u.id)+'">'+esc(u.name)+'</option>').join('')+'</select><input aria-label="Unit stacks" type="number" min="1" max="200" value="'+count+'"><button aria-label="Remove unit">×</button>';
 if(id)row.querySelector('select').value=id;row.querySelector('button').onclick=()=>row.remove();$(side).append(row);
}
function setup(){
 const old=domain();$('domain').innerHTML=DOMAINS.map(d=>'<option value="'+d+'" '+(domainAvailable(era(),d)?'':'disabled')+'>'+labels[d]+(domainAvailable(era(),d)?'':' • locked')+'</option>').join('');
 $('domain').value=DOMAINS.includes(old)&&domainAvailable(era(),old)?old:'land';
 for(const side of ['blue','red']){$(side).innerHTML='';for(const [id,n] of Object.entries(defaultForce(era(),domain())))addRow(side,id,n);}
 $('unlocks').textContent=fullTech(era()).length+' technologies unlocked through this era. No later-era tech.';
 lab=null;done=false;root.querySelectorAll('.modal').forEach(m=>m.remove());$('run').hidden=true;status('Choose forces, then start.');
}
function forces(side){const out={};for(const r of $(side).querySelectorAll('.unitrow')){const id=r.querySelector('select').value,n=Number(r.querySelector('input').value);if(!Number.isInteger(n)||n<1||n>200)throw Error('Each unit count must be 1–200.');out[id]=(out[id]||0)+n;if(out[id]>200)throw Error('Maximum 200 stacks per unit type.');}return out;}
function sessionAdapter(){
 const ui=Object.create(GameUI.prototype);
 ui.root=root;ui.prefs={motion:false,cinematics:false};ui.s={playerId:lab.playerId,get state(){return lab.state},pending:[],commitImmediate(fn){try{return fn(lab.state)||{ok:true}}catch(e){return {ok:false,reason:e.message}}}};
 ui.setPlay=()=>{};ui.refresh=()=>render();ui.toast=status;ui.pendingFor=()=>[];ui.canViewBattleReport=()=>true;ui.playCue=()=>{};ui.shakeMap=()=>{};ui.map={animateTo:()=>{}};
 ui.armyReinforcementHtml=()=>'';ui.reviewThenEnd=()=>advance(true);
 return ui;
}
function current(){return lab?.key?lab.state.activeEngagements?.[lab.key]:null}
function report(){return lab.domain==='air'?lab.state.airBattleReports.at(-1):lab.domain==='orbital'?lab.state.orbitalBattleReports.at(-1):lab.state.battleReports.at(-1)}
function openBattle(){
 if(!lab)return;root.querySelectorAll('.modal').forEach(m=>m.remove());
 if(current())game.openEngagementModal(lab.key);
 else if(report()&&!['air','orbital'].includes(lab.domain))game.showBattleReport(report().id);
 else { $('result').scrollIntoView({block:'nearest'}); }
}
function render(){
 if(!lab)return;const s=lab.state,e=current(),r=report(),a=s.armies['lab-blue'],d=s.armies['lab-red'];
 const field=['land','naval','trench'].includes(lab.domain);
 done=field?!e:lab.domain==='siege'?!!r||s.territories[lab.target].owner===lab.playerId:!a||!d||!Object.values(a.units).some(n=>n>0)||!Object.values(d.units).some(n=>n>0);
 $('next').disabled=done;$('finish').disabled=done;$('open').disabled=!e&&!r;
 const name=id=>esc(s.civilizations[id]?.displayName||id);
 const units=x=>x?Object.entries(x.units).map(([id,n])=>esc(UNIT_BY_ID[id]?.name||id)+': '+n).join(' · '):'None';
 let h='<h3>'+labels[lab.domain]+' • round '+s.turn+(done?' • complete':'')+'</h3>';
 if(e)h+='<p class="phase">'+esc(BATTLE_PHASES[e.phase]?.name||e.phase)+' → '+esc(BATTLE_PHASES[e.nextPhase]?.name||e.nextPhase)+'</p><p>Personnel: '+(e.attackerRemaining??e.deployedAttacker)+' / '+(e.defenderRemaining??e.deployedDefender)+' · fighting spirit '+(e.attackerResolve??85)+' / '+(e.defenderResolve??85)+'</p>';
 if(lab.domain==='siege'){const c=s.cities[lab.target];h+='<p>Walls: '+(c.wallHp??100)+'% · stores: '+Math.round(c.foodStore||0)+' · siege turns: '+(c.siege?.turns||0)+'</p><div class="controls"><button id="assault" '+(done?'disabled':'')+'>ORDER ASSAULT</button></div>';}
 if(r&&['air','orbital'].includes(lab.domain))h+=renderDomainReportVisual(r,lab.domain,false)+'<p>'+name(r.attackerId)+' vs '+name(r.defenderId)+' • power '+r.attackerPower+' / '+r.defenderPower+'</p><p>'+ (lab.domain==='air'?'Aircraft lost: '+r.attackerLost+' / '+r.defenderLost:'Phase: '+esc(BATTLE_PHASES[r.phase]?.name||r.phase)+' • losses '+Math.round(r.attackerLossShare*100)+'% / '+Math.round(r.defenderLossShare*100)+'%')+'</p>';
 if(r&&!['air','orbital'].includes(lab.domain))h+='<p>Result: '+esc(r.winnerId?name(r.winnerId)+' wins':r.status||'report recorded')+'</p>';
 h+='<p><b>Blue:</b> '+units(a)+'</p><p><b>Red:</b> '+(lab.domain==='siege'?units({units:s.cities[lab.target].garrison}):units(d))+'</p>';
 if(e?.log?.length)h+='<details><summary>Round log</summary><pre>'+esc(e.log.map(x=>'Round '+x.round+' • '+x.phase+' • '+x.attackerLost+' / '+x.defenderLost+' losses').join('\n'))+'</pre></details>';
 if(r)h+='<details><summary>Production combat report (raw)</summary><pre>'+esc(JSON.stringify(r,null,2))+'</pre></details>';
 $('result').innerHTML=h;
 if($('assault'))$('assault').onclick=()=>{if(a?.order)a.order.assault=true;status('Assault ordered for next round.')};
}
function advance(reopen=false){if(!lab||done)return;try{stepBattleLab(lab);render();status(done?'Battle concluded. Start/reset to repeat.':'Round '+lab.state.turn+' resolved.');if(reopen)openBattle();}catch(e){status(e.stack||e.message,true);throw e}}
function missions(){
 const domain=lab.domain, data=domain==='air'?AIR_MISSIONS:domain==='orbital'?GALACTIC_DOCTRINES:null;
 $('mission').innerHTML=data?'<div class="controls">'+Object.values(data).map(x=>'<button data-mission="'+esc(x.id)+'" title="'+esc(x.desc||x.text||'')+'">'+esc(x.name)+'</button>').join('')+'</div>':'';
 for(const b of $('mission').querySelectorAll('[data-mission]'))b.onclick=()=>{const f=domain==='air'?setAirMission:setGalacticDoctrine;const result=f(lab.state,lab.playerId,b.dataset.mission);status(result?.summary||result?.reason||b.textContent,result?.ok===false);};
}
$('era').onchange=setup;$('domain').onchange=setup;
for(const b of root.querySelectorAll('[data-add]'))b.onclick=()=>addRow(b.dataset.add);
$('start').onclick=()=>{try{root.querySelectorAll('.modal').forEach(m=>m.remove());lab=createBattleLab({era:era(),domain:domain(),seed:Number($('seed').value)||104,attacker:forces('blue'),defender:forces('red')});game=sessionAdapter();done=false;$('run').hidden=false;missions();render();status('Scenario initialized. Set orders before advancing.');if(current())openBattle();}catch(e){status(e.stack||e.message,true)}};
$('open').onclick=openBattle;$('next').onclick=()=>advance();$('finish').onclick=()=>{for(let i=0;i<30&&!done;i++)advance();};
root.addEventListener('click',e=>{const b=e.target.closest('.option-help');if(b){e.stopPropagation();status((b.dataset.optionLabel||'')+': '+(b.dataset.optionDetails||''));alert((b.dataset.optionLabel||'')+'\n'+(b.dataset.optionDetails||''));}});
setup();
