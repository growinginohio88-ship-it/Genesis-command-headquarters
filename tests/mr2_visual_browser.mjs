// Real GameUI, real Session starts, real assets. Combat fixtures exercise the
// actual modal renderer; they are deliberately labelled and not played outcomes.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=resolve('honor-of-empires/native/www'),out='mr2-visual-evidence';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.woff':'font/woff','.woff2':'font/woff2','.webm':'video/webm'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('invalid path');res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');res.end(await readFile(path));}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage','--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const results=[],errors=[];
const eras=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
let page;
async function capture(name,kind){
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(x=>x.getBoundingClientRect().width>0&&x.getBoundingClientRect().height>0).map(x=>x.decode().catch(()=>{})));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
 const metrics=await page.evaluate(()=>{const root=document.querySelector('#game');const panel=root.querySelector('.modal .card')||root.querySelector('#sheet.open')||root;const r=panel.getBoundingClientRect();
 return {width:innerWidth,height:innerHeight,era:root.dataset.era,overflow:Math.max(0,panel.scrollWidth-panel.clientWidth),panel:{left:r.left,top:r.top,right:r.right,bottom:r.bottom},missing:[...panel.querySelectorAll('img')].filter(x=>x.getBoundingClientRect().width>0&&x.getBoundingClientRect().height>0&&x.complete&&!x.naturalWidth).map(x=>x.getAttribute('src'))};});
 await page.screenshot({path:out+'/'+name+'.png'});
 results.push({name,kind,...metrics});
}
try{
 for(const [idx,era] of eras.entries()){
  page=await browser.newPage({viewport:{width:780,height:360},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push({era,error:e.message}));
  page.on('console',m=>{if(m.type()==='error'&&/Panel .* failed to render|End turn failed/.test(m.text()))errors.push({era,error:m.text()});});
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
  await page.evaluate(async({era,idx})=>{
   const {Session,previewWorld}=await import('./src/sim/session.js');
   const {GameUI}=await import('./src/ui/game_ui.js');
   const {openSaveRepository}=await import('./src/sim/save_repository.js');
   const settings={startEra:era,difficulty:'Classic',aiDensity:'Low',aiMix:'Balanced Mix',nationSize:era==='ancient'?'Single':'Multiple',placement:'Historical',people:'Woodland People',seed:202612110+idx,pace:'Standard',startingResources:'Standard',naturalDisasters:true,wondersEnabled:true,eventsMode:'Standard'};
   const pv=previewWorld(settings),tid=pv.eligible[0];if(!tid)throw Error('No legal start in '+era);
   const s=Session.newGame({settings:pv.world.deferredStart?{...settings,homelandId:tid}:settings,people:settings.people,playerName:'Visual QA realm',homelandId:tid,seed:pv.seed,world:pv.world.deferredStart?undefined:pv.world});
   const root=document.querySelector('#game');root.hidden=false;root.classList.remove('opening-map','opening-enter');
   const saveRepository=await openSaveRepository();
   const ui=new GameUI(root,s,{storage:localStorage,saveRepository,prefs:{motion:true,music:false,sfx:false,mapFx:false},onExitToMenu:()=>{},onLoadSlot:()=>{}});
   ui.setPlay(0);ui.map.flyTo(s.state.civilizations[s.playerId].capitalId,4);
  },{era,idx});
  assert.equal(await page.evaluate(()=>window.__ui.player().eraId),era);
  for(const [w,h] of [[780,360],[360,780]]){
   await page.setViewportSize({width:w,height:h});const prefix=era+'-'+w+'x'+h;
   await page.evaluate(()=>window.__ui.closeSheet());await capture(prefix+'-map','real era start');
   for(const panel of ['realm','military','cities','research','diplomacy','news']){
    await page.evaluate(panel=>{const ui=window.__ui;ui.closeSheet();ui.openPanel(panel);},panel);
    await capture(prefix+'-'+panel,'real era start');
   }
   for(const tab of ['council','people','faith']){
    await page.evaluate(tab=>{const ui=window.__ui;ui.tab.realm=tab;ui.openPanel('realm');},tab);
    await capture(prefix+'-'+tab,'real era start');
   }
   for(const action of ['city','recruit-menu','city-expansion']){
    await page.evaluate(action=>{const ui=window.__ui;ui.onSheetClick({target:{closest:()=>({dataset:{a:action,t:ui.player().capitalId}})}});},action);
    await capture(prefix+'-'+action,'real era start');
   }
   // Fixture only: populate a cloned snapshot, never mutate the actual campaign.
   // Modal uses the production GameUI method and real legal unit definitions.
   const domains=era==='industrial'?['land','trench','naval','air']:era==='future'?['land','orbital']:era==='modern'?['land','naval','air']:['land','naval'];
   for(const domain of domains){
    await page.evaluate(async({era,domain})=>{
     const ui=window.__ui;ui.closeSheet();ui.root.querySelectorAll('.modal').forEach(m=>m.remove());
     const st=structuredClone(ui.s.state),pid=ui.s.playerId,enemy=Object.keys(st.civilizations).find(id=>id!==pid&&st.civilizations[id].alive);
     if(!enemy)throw Error('No rival for visual fixture');
     const {UNIT_BY_ID,TECH_BY_ID,ERA_BY_ID}=await import('./src/data/rules.js');
     const {TERRITORIES}=await import('./src/data/map_data.js');
     const tid=TERRITORIES.find(t=>t.terrain==='plains'&&!t.coastal).id;
     st.civilizations[enemy].eraId=era;st.civilizations[pid].cultureId='woodland';st.civilizations[enemy].cultureId='mountain';
     const naval=domain==='naval';
     const catalog=Object.values(UNIT_BY_ID).filter(u=>!!u.naval===naval&&!u.air&&!u.levy&&u.role!=='support'&&!u.support&&(!u.requires||((ERA_BY_ID[TECH_BY_ID[u.requires]?.era]?.index??99)<=(ERA_BY_ID[era]?.index??0))));
     const choices=catalog.filter(u=>TECH_BY_ID[u.requires]?.era===era);
     const selected=[...(choices.length?choices:catalog)].slice(0,3);if(!selected.length)return;
     for(const id of [pid,enemy]){st.research[id]??={known:[]};st.research[id].known=[...new Set([...st.research[id].known,...selected.map(u=>u.requires).filter(Boolean)])];}
     const make=(id,owner)=>({id,owner,territoryId:tid,name:owner===pid?'QA First Army':'QA Opposing Army',units:Object.fromEntries(selected.map(u=>[u.id,4])),hp:Object.fromEntries(selected.map(u=>[u.id,1])),xp:{},morale:80,fatigue:10,combatResolve:75,generalId:null,auto:false});
     st.armies.mr2a=make('mr2a',pid);st.armies.mr2b=make('mr2b',enemy);
     const key='mr2-fixture';st.activeEngagements={[key]:{key,territoryId:tid,naval,attackerId:pid,defenderId:enemy,attackerArmyIds:['mr2a'],defenderArmyIds:['mr2b'],deployedAttacker:12000,deployedDefender:12000,rounds:2,phase:era==='ancient'?'engagement':'main_engagement',nextPhase:'maneuver',phaseDepth:era==='ancient'?1:4,battleDays:6,visualCues:{trenches:domain==='trench'?3:0},lastRound:{attackerAirPower:domain==='trench'?10:0},log:[]}};
     Object.defineProperty(ui,'st',{configurable:true,get:()=>st});
     try{
      if(domain==='air'||domain==='orbital'){
       const report={turn:0,attackerId:pid,defenderId:enemy,attackerEra:era,defenderEra:era,attackerPower:100,defenderPower:80,attackerLost:2,defenderLost:3,attackerUnmannedLost:0,defenderUnmannedLost:0,attackerLossShare:.05,defenderLossShare:.08};
       st[domain==='air'?'airBattleReports':'orbitalBattleReports']=[report];
       ui.onSheetClick({target:{closest:()=>({dataset:{a:'domain-report',domain,idx:'0'}})}});
      }else ui.openEngagementModal(key);
     }finally{delete ui.st;}
    },{era,domain});
    if(await page.locator('.hoe-tactical-visual').count()){
     const art=await page.locator('.hoe-tactical-visual svg image').evaluateAll(async els=>Promise.all(els.map(async e=>{const src=e.getAttribute('href');try{const res=await fetch(src);return {src,ok:res.ok};}catch{return {src,ok:false};}})));
     assert.ok(art.every(x=>x.ok),JSON.stringify(art));
     assert.equal(await page.locator('.hoe-tactical-visual animate,.hoe-tactical-visual animateMotion,.hoe-tactical-visual animateTransform').count(),0,'reduced motion');
     await capture(prefix+'-fixture-'+domain,'controlled combat modal fixture');
     await page.locator('.modal .card').first().evaluate(e=>{e.scrollTop=e.scrollHeight;});
     await capture(prefix+'-fixture-'+domain+'-controls','controlled combat modal fixture');
    }
    await page.evaluate(()=>window.__ui.root.querySelectorAll('.modal').forEach(m=>m.remove()));
   }
  }
  await page.evaluate(()=>window.__ui.destroy());await page.close();
 }
}finally{
 await writeFile(out+'/audit.json',JSON.stringify({revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),results,errors,limitations:['Headless browser, not physical Android.','Combat fixtures are controlled rendering evidence, not played battles.','Screenshots require visual human review; no automatic professional-quality claim.']},null,2));
 await browser.close();server.close();
}
assert.deepEqual(errors,[]);
assert.ok(results.length>=200,'Incomplete eight-era audit: '+results.length);
const bad=results.filter(x=>x.overflow>3||x.missing.length);
assert.deepEqual(bad,[],'Visible missing art or horizontal panel overflow');
