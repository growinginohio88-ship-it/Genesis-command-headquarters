// Browser acceptance against the exact prepared native web tree, not just source markers.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
const root=resolve('honor-of-empires/native/www'), source=resolve('honor-of-empires/web');
for (const file of ['index.html','src/ui/imperial_art_v4.css','src/ui/phase7.css','src/ui/art.js','src/ui/icons.js','src/ui/nation_selection.js','src/ui/main.js','src/ui/game_ui.js','src/ui/game.css','src/ui/map_view.js','src/sim/research_pace.js','src/sim/great_people.js','src/data/map_data.js','src/data/sea_zones.js']) assert.deepEqual(await readFile(resolve(root,file)),await readFile(resolve(source,file)),file+' differs from prepared Android source');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff':'font/woff','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))throw Error('invalid path');res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(await readFile(p));}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
await mkdir('beta-acceptance-evidence',{recursive:true});
let browser,page;
const errors=[];
try{
 browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage','--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
 page=await browser.newPage({viewport:{width:780,height:360},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/Panel .* failed to render|Post-turn presentation failed|End turn failed/.test(m.text()))errors.push(m.text());});
 const shot=async name=>page.screenshot({path:'beta-acceptance-evidence/'+name+'.png'});
 const visible=async sel=>page.locator(sel).first().waitFor({state:'visible',timeout:20000});
 const click=async sel=>{await visible(sel);await page.locator(sel).first().click();};
 const nav=async name=>{await page.evaluate(()=>window.__ui.closeSheet());await click('[data-nav="'+name+'"]');};
 const labels=async sel=>await page.locator(sel).allTextContents();
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 await visible('[data-build-info]');await shot('01-title');
 await click('#stage [data-open="panel-new"]');await visible('#era-slider');await page.locator('#era-slider').fill('2');await click('.setup-block:has(#placement-seg) > summary');await click('#placement-seg [data-placement="Dated"]');assert.ok(await page.locator('#nation-name').evaluate(e=>e.closest('.setup-block').contains(document.querySelector('#trait-grid'))));await shot('02-game-options');await click('#setup-next');
 await visible('#stage-people');const romans=page.locator('#people-grid .people').filter({hasText:/Rome|Roman/i});if(await romans.count())await romans.first().click();else await click('#people-grid .people');await visible('.phase7-nation-info');assert.equal(await page.locator('.nation-era-art').evaluate(e=>getComputedStyle(e).objectFit),'contain');await shot('02-nation-selection');await click('#people-next');await visible('#opening-back');await shot('02-homeland');
 await visible('#opening-start');await click('#opening-start');await page.locator('.opening-intro').waitFor({state:'visible',timeout:60000});await page.locator('.modal:has(.opening-intro) button').filter({hasText:/^BEGIN$/}).click();await visible('.hoe-advisor-choice');await page.locator('.modal:has(.hoe-advisor-choice) button').filter({hasText:/^OFF$/}).click();
 const verifyRails=async()=>{
  const layout=await page.evaluate(()=>{
   const top=document.querySelector('.hud-top'),nav=document.querySelector('.hud-nav'),buttons=[...nav.querySelectorAll('[data-nav]')];
   const t=getComputedStyle(top),n=getComputedStyle(nav),b=buttons.map(el=>{const r=el.getBoundingClientRect(),c=getComputedStyle(el);return{left:r.left,right:r.right,bottom:r.bottom,top:r.top,width:r.width,height:r.height,borderBottom:c.borderBottomWidth,radius:c.borderTopLeftRadius};});
   return {w:innerWidth,h:innerHeight,topBorder:t.borderTopWidth,topShadow:t.boxShadow,topRadius:t.borderBottomLeftRadius,topPad:parseFloat(t.paddingLeft),navPad:parseFloat(n.paddingLeft),navBorder:n.borderBottomWidth,b,topBottom:top.getBoundingClientRect().bottom,navTop:nav.getBoundingClientRect().top};
  });
  assert.equal(layout.topBorder,'0px','top HUD must have no top border');
  assert.equal(layout.navBorder,'0px','bottom rail must have no bottom border');
  assert.ok(parseFloat(layout.topRadius)>0,'hanging HUD rounded lower corners');
  assert.ok(layout.topPad>=16&&layout.navPad>=16,'rounded-corner inset missing');
  assert.equal(layout.b.length,5);
  for(const b of layout.b){assert.ok(b.left>=15&&b.right<=layout.w-15,'navigation tab outside horizontal safe zone');assert.equal(b.borderBottom,'0px');assert.ok(parseFloat(b.radius)>0);assert.ok(b.height>=30&&b.width>=30);}
  assert.ok(layout.topBottom<layout.navTop);assert.ok(Math.max(...layout.b.map(b=>b.width))-Math.min(...layout.b.map(b=>b.width))<=2,'equal navigation width');
 };
 await verifyRails();
 await visible('#campaign-menu');assert.equal(await page.locator('.hud-nav [data-nav]').count(),5);await visible('#campaign-news');await visible('#hq-toggle');assert.equal(await page.locator('#f-zoom-in,#f-zoom-out,#f-zoom-slider').count(),0);await visible('#t-pause');await visible('#t-play');await visible('#t-fast');await visible('#t-fast3');assert.equal(await page.locator('#t-end').count(),0);assert.ok(await page.evaluate(()=>{const a=document.querySelector('#hud-flag').getBoundingClientRect(),b=document.querySelector('#date').getBoundingClientRect(),c=document.querySelector('.time').getBoundingClientRect();return a.top<c.bottom&&a.bottom>c.top&&b.top<c.bottom&&b.bottom>c.top;}));await click('[data-res-group="common"]');await click('[data-res-pick="wood"]');await visible('.modal');await page.locator('.modal button').filter({hasText:/^CLOSE$/}).click();assert.equal(await page.locator('.phase7-res-group [data-help="wood"]').count(),1);await click('#f-military');await visible('[data-quick-domain="army"]');await click('#f-military');await shot('03-map-hud');
 const people=await page.evaluate(()=>{const u=window.__ui,st=u.st,p=u.s.playerId;return {count:Object.values(st.greatPeople).filter(g=>g.civId===p&&g.alive).length,assigned:Object.values(st.greatPeople).filter(g=>g.civId===p&&g.alive&&g.role!=='none').length,pool:st.talent[p].pool.length};});
 assert.ok(people.count>0,JSON.stringify(people));
 for(const name of ['realm','military','cities','research','diplomacy']){await nav(name);await visible('#sheet-title');await page.evaluate(()=>document.fonts.ready);await shot('live-iron-'+name);}
 await page.evaluate(()=>window.__ui.closeSheet());
 assert.equal(await page.locator('.campaign-shortcuts #hq-toggle').count(),1);await click('#hq-toggle');assert.equal(await page.locator('#hq-list [data-hq]').count(),5);await shot('03-hq');await click('#hq-toggle');
 await click('#campaign-menu');assert.deepEqual(await labels('[data-menu-action]'),['Victory Paths','Save / Load','Tutorial','How to Play','Options','World History','Timelapse','Era Map','Credits','Exit']);await shot('04-menu');await click('[data-menu-action="saves"]');await visible('.save-slot-group summary');const manual=page.locator('.save-slot-group').first();assert.equal(await manual.getAttribute('open'),null,'manual slots must start collapsed');await manual.locator('summary').click();assert.equal(await manual.locator('[data-save]').count(),10);await manual.locator('summary').click();assert.equal(await manual.getAttribute('open'),null);await click('.modal [data-x="close"]');
 await nav('realm');await visible('.imperial-realm-hero');await visible('.phase7-economy');assert.equal(await page.locator('.imperial-dashboard').count(),0);assert.equal(await page.locator('#game').evaluate(e=>e.classList.contains('imperial-prototype')),true);assert.equal(await page.locator('#game').evaluate(e=>getComputedStyle(e).getPropertyValue('--imperial-skin-revision').trim()),'5','V5 must be loaded');assert.equal(await page.locator('#game').getAttribute('data-era'),'iron');const header=await page.locator('.sheet-h').evaluate(async e=>{const bg=getComputedStyle(e).backgroundImage;const url=bg.match(/url\("?([^"\)]+)"?\)/)?.[1];if(!url)return {bg,decoded:false};const img=new Image();img.src=url;try{await img.decode();return {bg,url,decoded:img.naturalWidth>0};}catch{return {bg,url,decoded:false};}});assert.ok(header.decoded,JSON.stringify(header));assert.match(header.url,/\/src\/assets\/eras\/iron_age\.(webp|avif)$/,'Actual Iron Age painting must load');assert.equal(await page.locator('#sheet-title').evaluate(e=>getComputedStyle(e,'::before').display),'none','Obsolete plaque must not cover artwork');assert.ok(parseFloat(await page.locator('#sheet-title').evaluate(e=>getComputedStyle(e).fontSize))>=20,'Mobile title typography must match V5');assert.ok(parseFloat(await page.locator('.phase7-economy').evaluate(e=>getComputedStyle(e).borderTopWidth))>=1,'realm metrics must remain boxed');await shot('05a-imperial-realm');await visible('.phase8-economy-head [data-a="open-ledger"]');assert.equal(await page.locator('.phase7-economy [data-res="manpower"],.phase7-economy [data-res="influence"]').count(),0);await visible('.kv [data-res="manpower"]');await visible('.kv [data-res="influence"]');await click('.kv [data-res="influence"]');await visible('.modal');await page.locator('.modal button').filter({hasText:/^CLOSE$/}).click();await visible('[data-sub="gov"]');await visible('[data-sub="stability"]');assert.equal(await page.locator('#sheet-tabs [data-tab="state"]').count(),0);for(const k of ['council','people','faith'])assert.equal(await page.locator('#sheet-tabs [data-tab="'+k+'"]').count(),1);await visible('[data-sub="path"]');await visible('[data-sub="ambitions"]');await click('[data-a="open-ledger"]');await visible('.phase7-trade-ledger');await click('.modal [data-ltab="nation"]');await click('.modal [data-x="close"]');assert.equal(await page.locator('#sheet-tabs [data-tab="laws"]').count(),0);await click('[data-sub="laws"]');await shot('05-state-laws');
 await nav('research');await visible('.phase6-tree-scroll');assert.equal(await page.locator('#sheet-tabs button').count(),8);assert.ok(await page.locator('.phase6-tech-node').count()>0);assert.ok(await page.locator('.phase6-tree-lines path').count()>0);assert.equal(await page.locator('.phase6-tree-controls').count(),0);await click('[data-a="tech-help"]');await visible('.modal');await page.locator('.modal button').filter({hasText:/^CLOSE$/}).click();await shot('06-research');
 await nav('military');await visible('.phase6-army-row');assert.equal(await page.locator('.phase6-army-row').first().evaluate(e=>getComputedStyle(e).display),'grid','armies must remain rows');assert.ok(parseFloat(await page.locator('.phase6-army-row').first().evaluate(e=>getComputedStyle(e).borderTopWidth))>=1,'army rows need a framed section');assert.equal(await page.locator('.phase6-army-row').first().locator('[role="meter"]').count(),2);await shot('military-boxed-rows');await visible('.phase6-army-command [data-a="choose-commander"]');await visible('.phase6-army-command [data-a="auto-toggle"]');await click('.phase6-army-row [data-a="order"][aria-label="Disband army"]');await visible('.modal');await page.locator('.modal button').filter({hasText:/^CANCEL$/}).click();await click('.phase6-army-row [data-a="army"]');assert.deepEqual(await labels('#sheet-tabs button'),['ROSTER','ORDERS','ORGANIZE & GEAR']);await visible('.roster-staff [data-a="choose-commander"]');assert.equal(await page.locator('#roster-train-unit').count(),0);await visible('.imperial-roster-columns');await shot('07-army-roster');
 await nav('cities');await visible('.phase7-territory-overview');await click('.phase7-city-row .main');await visible('.phase7-town-list');await shot('cities-expanded');await click('.phase7-city-row [data-a="city-manage-quick"]');await visible('#sheet-b .ctabs [data-a="city"].on');assert.ok(await page.locator('.imperial-building img').count()>0,'built city tiles must show illustrations');await shot('07a-city');await click('[data-a="recruit-menu"]');await visible('[data-rec-qty]');assert.equal(await page.locator('#rec-destination').count(),0);assert.equal(await page.locator('[data-a="rec-dest"][data-id=""]').getAttribute('aria-pressed'),'true','city recruitment defaults to garrison');
 const slider=page.locator('[data-rec-qty]:not([disabled])').first();await slider.waitFor({state:'visible'});await slider.evaluate(el=>{el.value=el.max;el.dispatchEvent(new Event('input',{bubbles:true}));});assert.match(await slider.locator('..').innerText(),/soldiers|ships|air units/);await shot('08-recruitment');
 await nav('diplomacy');await visible('#sheet-tabs.phase6-folder-tabs');assert.equal(await page.locator('#sheet-tabs [data-tab="all"]').innerText(),'NATIONS');assert.equal(await page.locator('#sheet-tabs [data-tab="trade"],#sheet-tabs [data-tab="neighbours"]').count(),0);await shot('09-diplomacy');
 await page.setViewportSize({width:360,height:780});await nav('realm');await verifyRails();await shot('10-portrait-realm');await page.setViewportSize({width:780,height:360});await nav('realm');await verifyRails();

 // Exercise the real battle modal on isolated presentation fixtures, never the saved campaign.
 for(const [profile,tech,era,naval] of [['simple','archery','ancient',false],['commanded','chivalry','medieval',false],['industrial','telegraph','industrial',false],['networked','neural_networks','future',false],['naval_advanced','radar','modern',true]]){
   const expected=await page.evaluate(async ({profile,tech,era,naval})=>{
     const u=window.__ui, st=structuredClone(u.st), pid=u.s.playerId;
     const enemy=Object.keys(st.civilizations).find(id=>id!==pid&&st.civilizations[id].alive);
     const {combatPhases,BATTLE_PHASES}=await import('/src/sim/combat_operations.js');
     const phases=combatPhases(profile), phase=phases[Math.min(1,phases.length-1)], next=phases[Math.min(2,phases.length-1)];
     for(const id of [pid,enemy]){st.civilizations[id].eraId=era;st.research[id].known=[tech];}
     const territoryId=Object.values(st.territories).find(t=>t.owner===pid).id;
     const key='qa-visual-'+profile;
     st.activeEngagements={[key]:{key,territoryId,naval,attackerId:pid,defenderId:enemy,attackerArmyIds:[],defenderArmyIds:[],deployedAttacker:1000,deployedDefender:1000,rounds:2,cycle:1,phase,nextPhase:next,phaseDepth:phases.length,combatProfile:profile,battleDays:30,log:[{round:2,phase}],visualCues:{trenches:profile==='industrial'?2:0}}};
     const qa=Object.create(u);Object.defineProperty(qa,'st',{value:st});qa.setPlay=()=>{};qa.openEngagementModal(key);
     return {count:phases.length,label:BATTLE_PHASES[phase].name,next:BATTLE_PHASES[next].name};
   },{profile,tech,era,naval});
   await visible('.engagement-modal .eng-phase-rail');
   assert.equal(await page.locator('.engagement-modal .eng-phase-step').count(),expected.count);
   assert.ok((await page.locator('.engagement-modal .eng-phase-step.current').innerText()).includes(expected.label));
   assert.ok((await page.locator('.engagement-modal .eng-phase-brief').innerText()).includes(expected.next));
   const assets=await page.locator('.engagement-modal .hoe-tactical-visual svg image').evaluateAll(async els=>Promise.all(els.map(async el=>{const url=el.getAttribute('href'),img=new Image();img.src=url;try{await img.decode();return {url,ok:img.naturalWidth>0};}catch{return {url,ok:false};}})));
   assert.ok(assets.length&&assets.every(a=>a.ok),JSON.stringify(assets));
   await shot('battle-'+profile);
   await page.locator('[data-engage-close]').click();
 }
 // Compare era skins visually against the same real page without modifying the saved campaign.
 for(const era of ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']){
  await page.locator('#game').evaluate((e,era)=>e.dataset.era=era,era);
  await page.screenshot({path:'beta-acceptance-evidence/palette-only-'+era+'.png'});
 }
 await page.locator('#game').evaluate(e=>e.dataset.era=window.__ui.player().eraId);
 assert.deepEqual(errors,[],'uncaught browser exceptions');
 console.log('Phase 7 packaged CSS and live campaign screens verified');
}catch(e){if(page)await page.screenshot({path:'beta-acceptance-evidence/failure.png'}).catch(()=>{});console.error(errors);throw e;}finally{await browser?.close();await new Promise(r=>server.close(r));}
