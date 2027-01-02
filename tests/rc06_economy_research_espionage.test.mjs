import test from 'node:test';
import assert from 'node:assert/strict';
import { Session, previewWorld } from '../honor-of-empires/web/src/sim/session.js';
import { realmYield } from '../honor-of-empires/web/src/sim/effects.js';
import { lawUpkeep } from '../honor-of-empires/web/src/sim/taxation.js';
import { civPace } from '../honor-of-empires/web/src/sim/util.js';
import { TECHS, TECH_BY_ID } from '../honor-of-empires/web/src/data/rules.js';
import { researchCardStatus, validateResearchPlan, techEraAvailable } from '../honor-of-empires/web/src/sim/research.js';
import { COVERT_OPS } from '../honor-of-empires/web/src/sim/espionage.js';
import { treasuryPanelHtml, espionagePanelHtml, espionageActionRows } from '../honor-of-empires/web/src/ui/statecraft_panels.js';
import { influenceFlow, goldFlow, economyHtml } from '../honor-of-empires/web/src/ui/economy_pages.js';
import { ledgerFor } from '../honor-of-empires/web/src/sim/economy_ledger.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
function make(era='medieval',length='long'){
 const settings={seed:6611,startEra:era,gameLength:length,people:'Woodland People',selectedNationId:null,aiDensity:'Low',aiMix:'Balanced Mix',difficulty:'Classic',pace:'Standard',startingResources:'Standard',naturalDisasters:true,wondersEnabled:true,eventsMode:'Standard',customTraits:[]};
 const p=previewWorld(settings);return Session.newGame({settings,people:settings.people,playerName:'RC06',homelandId:p.eligible[0],seed:p.seed,world:p.world});
}
for(const length of ['short','long'])test('RC06 '+length+' law upkeep deducted once after income losses; actual economy books reconcile',async()=>{
 const s=make('medieval',length),id=s.playerId;
 s.commitImmediate(d=>{d.lawsAndDecisions[id].laws=['conscription','land_grants','harsh_rule'];d.civilizations[id].stability=25;d.resources[id].influence=100;return {ok:true};});
 const y=realmYield(s.state,id),f=influenceFlow(s.state,id),g=goldFlow(s.state,id);
 assert.ok(y.lawUpkeep>0);close(y.lawUpkeep,lawUpkeep(s.state,id));close(y.influence,y.influenceBeforeLaws-y.lawUpkeep);
 close(f.law,y.lawUpkeep*civPace(s.state,id));close(f.total,y.influence*civPace(s.state,id));
 close(g.in.reduce((n,x)=>n+x[1],0)-g.out.reduce((n,x)=>n+x[1],0),g.total);
 const res=await s.endTurn();assert.equal(res.advanced,true);
 const b=s.state.lastEconomy.books[id],l=ledgerFor(s.state,id);
 assert.ok(b.lawUpkeep>0);close(b.lawUpkeepPaid+b.lawUpkeepUnpaid,b.lawUpkeep);
 close(b.afterProduction.influence,b.opening.influence+b.production.influence-b.demand.influence+b.storageAndRounding.influence);
 close(b.afterBills.gold,Math.max(0,b.afterProduction.gold+b.tributeIn-b.tributeOut)-b.status.debtPaid-b.status.arrearsPaid);
 for(const key of ['gold','influence'])close(l.closing[key],l.opening[key]+Object.values(l.stages).reduce((sum,stage)=>sum+(stage[key]||0),0));
 const saved=Session.fromEnvelope(s.envelope()).session;assert.ok(saved);close(saved.state.lastEconomy.books[id].lawUpkeep,b.lawUpkeep);
});
test('RC06 every era uses real technology eligibility and separate known, needed, locked and ready status',()=>{
 for(const era of ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']){
  const s=make(era),id=s.playerId,st=s.state;
  for(const t of TECHS.filter(t=>!t.locked)){
   const status=researchCardStatus(st,id,t.id);
   if(st.research[id].known.includes(t.id)&&!t.repeatable)assert.equal(status,'known');
   else if(!techEraAvailable(st,id,t.id))assert.equal(status,'locked');
   else assert.equal(status,validateResearchPlan(st,id,t.id,[t.id])?'open':'needed');
  }
 }
});
test('RC06 taxes, health and loans are independently rendered and spending and trade entry points are present',()=>{
 const s=make(),id=s.playerId,st=s.state,ctx={probe:()=>true,pending:[]};
 const t=treasuryPanelHtml(st,id,{...ctx,section:'taxes'}),loan=treasuryPanelHtml(st,id,{...ctx,section:'loans'}),health=treasuryPanelHtml(st,id,{...ctx,section:'health'});
 assert.match(t,/Exemptions and treasury rules/);assert.match(t,/EXEMPTIONS/);assert.doesNotMatch(t,/LOANS|INFLATION/);
 assert.match(loan,/LOANS/);assert.doesNotMatch(loan,/EXEMPTIONS|INFLATION/);assert.match(health,/INFLATION/);
 const ui={st,s,probe:()=>true,optionCtx:()=>ctx};
 assert.match(economyHtml(ui,'spending',{}),/data-section="loans"/);
 assert.match(economyHtml(ui,'trade',{trade:()=>''}),/data-panel="diplomacy" data-tab="trade"/);
});
test('RC06 espionage is one list: affordable legal actions first, reasons for all others, recalculated when conditions change',()=>{
 const s=make(),id=s.playerId,d=structuredClone(s.state),target=Object.values(d.civilizations).find(c=>c.alive&&c.id!==id&&!c.isTribe).id;
 d.research[id].known=[...new Set([...d.research[id].known,'statecraft'])];d.resources[id].gold=100000;d.resources[id].influence=100000;
 const check=()=>{const rows=espionageActionRows(d,id,target);assert.equal(rows.length,COVERT_OPS.length);let locked=false;for(const row of rows){if(row.ok!==true){locked=true;assert.equal(typeof row.ok,'string');}else assert.equal(locked,false,'eligible item appeared after unavailable');}return rows;};
 let rows=check();assert.ok(rows.some(r=>r.ok===true));
 d.resources[id].gold=0;d.resources[id].influence=0;rows=check();assert.ok(rows.some(r=>/Needs .*gold/.test(String(r.ok))));
 const html=espionagePanelHtml(d,id,target);assert.equal((html.match(/data-op-id=/g)||[]).length,COVERT_OPS.length);
 d.resources[id].gold=100000;d.resources[id].influence=100000;rows=check();assert.ok(rows.some(r=>r.ok===true));
 d.espionageCooldown??={};d.espionageCooldown[id+'>'+target]=d.turn;rows=check();assert.ok(rows.every(r=>r.ok!==true));assert.ok(rows.some(r=>/Already ran/.test(String(r.ok))));
 d.turn++;rows=check();assert.ok(rows.some(r=>r.ok===true));
});
