import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';

// Full campaign shell, actual menu, GameUI, map callback and Session.
// Deterministic opposing armies are seeded through a test-only transaction;
// this is not a claim that the scenario arose through normal player conquest.
const server=spawn('python3',['-m','http.server','8767','--bind','127.0.0.1','--directory','honor-of-empires/web'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,1000));
const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage','--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:780,height:360},reducedMotion:'reduce'});
page.setDefaultTimeout(30000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&/failed to render|End turn failed|Post-turn presentation failed/.test(m.text()))errors.push(m.text());});
try{
 await mkdir('battle-lab-evidence/full-world',{recursive:true});
 await page.goto('http://127.0.0.1:8767/index.html',{waitUntil:'domcontentloaded'});
 await page.locator('#stage [data-open="panel-new"]').click();
 await page.locator('#era-slider').fill('0');
 const low=page.locator('#density-seg [data-density="Low"]');
 if(!await low.isVisible())await page.locator('summary').filter({hasText:/^ADVANCED OPTIONS$/}).click();
 await low.click();
 await page.locator('#setup-next').click();
 await page.locator('#people-grid .people').first().click();
 await page.locator('#people-next').click();
 await page.locator('#opening-start').click({timeout:60000});
 await page.locator('.opening-intro').waitFor({timeout:60000});
 await page.locator('.modal:has(.opening-intro) button').filter({hasText:/^BEGIN$/}).click();
 await page.locator('.modal:has(.hoe-advisor-choice) button').filter({hasText:/^OFF$/}).click();
 const fixture=await page.evaluate(async()=>{
  const u=window.__ui;
  const [{MAP,terr},{createSystems}]=await Promise.all([import('/src/sim/world.js'),import('/src/sim/systems.js')]);
  const pid=u.s.playerId;
  const eid=Object.keys(u.st.civilizations).find(id=>id!==pid&&u.st.civilizations[id].alive);
  let key=null,location=null;
  const result=u.s.commitImmediate(s=>{
   let border=null;
   for(const id of MAP.ids){
    if(s.cities[id]||Object.values(s.armies).some(a=>a.territoryId===id))continue;
    const adjacent=(terr(id).adj||[]).find(t=>!s.cities[t]&&!Object.values(s.armies).some(a=>a.territoryId===t));
    if(adjacent){border={friendly:id,enemy:adjacent};break;}
   }
   if(!border||!eid)return {ok:false,reason:'No test border'};
   location=border.enemy;s.territories[border.friendly].owner=pid;s.territories[location].owner=eid;
   const rel=[pid,eid].sort().join('|');s.diplomacy[rel]??={};s.diplomacy[rel].status='war';
   const army=(id,owner,count)=>({id,owner,name:id,territoryId:location,units:{spearmen:count},hp:{spearmen:1},xp:{spearmen:0},morale:100,fatigue:0,organization:100,lowSupply:false,generalId:null,order:null,auto:false});
   s.armies['qa-blue-one']=army('qa-blue-one',pid,250);
   s.armies['qa-blue-two']=army('qa-blue-two',pid,250);
   s.armies['qa-red']=army('qa-red',eid,500);
   createSystems().militaryUpdates(s);
   const e=Object.values(s.activeEngagements||{}).find(e=>e.attackerArmyIds.includes('qa-blue-one')&&e.defenderArmyIds.includes('qa-red')||e.defenderArmyIds.includes('qa-blue-one')&&e.attackerArmyIds.includes('qa-red'));
   if(!e)return {ok:false,reason:'Test engagement did not form'};
   key=e.key;return {ok:true};
  });
  if(!result.ok)throw Error(result.reason);
  const snapshot=()=>{
   const st=u.st,e=st.activeEngagements[key],ids=new Set(['qa-blue-one','qa-blue-two','qa-red']);
   return {turn:st.turn,calendar:st.calendar,research:st.research,resources:st.resources,production:st.production,pending:u.s.pending,otherArmies:Object.fromEntries(Object.entries(st.armies).filter(([id])=>!ids.has(id))),round:e?.rounds,participants:e?[...e.attackerArmyIds,...e.defenderArmyIds]:[],territories:Object.keys(st.territories).length};
  };
  window.fullWorldQA={key,snapshot};return snapshot();
 });
 assert.equal(fixture.territories,807);
 assert.equal(fixture.participants.length,3);
 // Open through the real map battle tap callback, with no shell stubs.
 await page.evaluate(()=>window.__ui.onBattleTap(window.fullWorldQA.key));
 await page.locator('[data-engage-advance]:visible').click();
 const after=await page.evaluate(()=>window.fullWorldQA.snapshot());
 assert.equal(after.turn,fixture.turn);assert.equal(after.round,fixture.round+1);
 for(const key of ['calendar','research','resources','production','pending','otherArmies'])assert.deepEqual(after[key],fixture[key],key+' changed in a selected field round');
 await page.screenshot({path:'battle-lab-evidence/full-world/map-battle.png'});
 await page.locator('[data-engage-close]:visible').click();
 assert.equal(await page.locator('.hoe-battle-overlay:visible').count(),0);
 await page.locator('[data-nav="military"]').click();
 await page.locator('[data-a="open-engagement"][data-key="'+await page.evaluate(()=>window.fullWorldQA.key)+'"]').click();
 await page.locator('[data-engage-advance]:visible').click();
 const second=await page.evaluate(()=>window.fullWorldQA.snapshot());
 assert.equal(second.turn,fixture.turn);assert.equal(second.round,after.round+1);
 await page.locator('[data-engage-close]:visible').click();
 await page.screenshot({path:'battle-lab-evidence/full-world/returned-to-campaign.png'});
 const saved=await page.evaluate(async()=>{const {validateSaveEnvelope}=await import('/src/core/game_core_shell.js');const result=validateSaveEnvelope(JSON.parse(JSON.stringify(window.__ui.s.envelope())));return {valid:result.valid,reason:result.reason,turn:result.state?.turn};});
 assert.equal(saved.valid,true,saved.reason);
 assert.equal(saved.turn,fixture.turn);
 assert.deepEqual(errors,[]);
 console.log('Full-world campaign map callback, military panel, multi-army battle and return: PASS');
}finally{await browser.close();server.kill();}
