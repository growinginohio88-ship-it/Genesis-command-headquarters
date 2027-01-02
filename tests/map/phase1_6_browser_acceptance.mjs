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
 // a control may sit on another part or leaf of its page: turn to it, as a player would
 const turnTo=async sel=>page.evaluate(sel=>{try{const f=window.__ui?.fit,e=f&&document.querySelector('#sheet-b')?.querySelector(sel);if(e)f.reveal(e);}catch{}},sel);
 const visible=async sel=>{await turnTo(sel);await page.locator(sel).first().waitFor({state:'visible',timeout:20000});};
 const click=async sel=>{
  const tab=sel.match(/^#sheet-tabs \[data-tab="([^"]+)"\]$/);
  const dropdown=page.locator('#sheet-tabs [data-tab-select]');
  if(tab&&await dropdown.isVisible()){
    await dropdown.selectOption(tab[1]);
    assert.equal(await page.locator(sel).first().getAttribute('aria-pressed'),'true');
    return;
  }
  await visible(sel);await page.locator(sel).first().click();
 };
 const nav=async name=>{await page.evaluate(()=>window.__ui.closeSheet());await click('[data-nav="'+name+'"]');};
 const labels=async sel=>await page.locator(sel).allTextContents();
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 await visible('[data-build-info]');await shot('01-title');
 await click('#stage [data-open="panel-new"]');await visible('#era-tiles');await page.locator('#era-tiles button').nth(2).click();await click('details.setup-block:has(#placement-seg) > summary');assert.equal(await page.locator('#placement-seg [data-placement="Realistic"]').getAttribute('aria-pressed'),'true','later eras open on real borders');await click('details.setup-block:has(#placement-seg) > summary');await visible('#trait-grid');assert.ok(await page.locator('#trait-grid').evaluate(e=>e.closest('.setup-block')!==document.querySelector('#nation-name').closest('.setup-block')),'traits have their own prominent setup section');await click('.setup-custom > summary');await visible('#nation-name');await visible('#capital-name');await click('.setup-custom > summary');await shot('02-game-options');await click('#setup-next');
 await visible('#stage-people');const romans=page.locator('#people-grid .people').filter({hasText:/Rome|Roman/i});if(await romans.count())await romans.first().click();else await click('#people-grid .people');await visible('.phase7-nation-info');await visible('#chosen-collage .nation-dossier');await shot('02-nation-selection');await click('#people-next');
 await page.locator('.opening-intro').waitFor({state:'visible',timeout:60000});await page.locator('.modal:has(.opening-intro) button').filter({hasText:/^BEGIN$/}).click();await visible('.hoe-advisor-choice');await page.locator('.modal:has(.hoe-advisor-choice) button').filter({hasText:/^OFF$/}).click();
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
  assert.equal(layout.b.length,6);
  for(const b of layout.b){assert.ok(b.left>=15&&b.right<=layout.w-15,'navigation tab outside horizontal safe zone');assert.equal(b.borderBottom,'0px');assert.ok(parseFloat(b.radius)>0);assert.ok(b.height>=30&&b.width>=30);}
  assert.ok(layout.topBottom<layout.navTop);assert.ok(Math.max(...layout.b.map(b=>b.width))-Math.min(...layout.b.map(b=>b.width))<=2,'equal navigation width');
 };
 await verifyRails();
 await page.evaluate(()=>{const u=window.__ui,a=Object.values(u.st.armies).find(a=>a.owner===u.s.playerId);if(!a)throw Error('No starting army');u.map.flyTo(a.territoryId,5);u.showMapCommand('army',a.id);});await visible('.mc-overlay .mc-bar');assert.equal(await page.locator('.mc-row').first().locator(':scope > .mc-slot:nth-child(n+3):nth-child(-n+12)').count(),10);for(const action of ['move','attack','defend','raid','manage'])assert.equal(await page.locator('.mc-arch [data-mc="'+action+'"]').count(),1);await shot('03-army-map-command');await page.evaluate(()=>{const u=window.__ui,tid=u.player().capitalId;u.map.flyTo(tid,5);u.showMapCommand('city',tid);});await visible('.mc-arch [data-mc="build"]');await visible('.mc-arch [data-mc="govern"]');await shot('03-city-map-command');await page.evaluate(()=>window.__ui.clearMapCommand());
 await visible('#campaign-menu');assert.equal(await page.locator('.hud-nav [data-nav]').count(),6);await visible('#campaign-news');await visible('#hq-toggle');assert.equal(await page.locator('#f-zoom-in,#f-zoom-out,#f-zoom-slider').count(),0);await visible('#t-pause');await visible('#t-play');await visible('#t-fast');await visible('#t-fast3');assert.equal(await page.locator('#t-end').count(),0);assert.ok(await page.evaluate(()=>{const a=document.querySelector('#hud-flag').getBoundingClientRect(),b=document.querySelector('#date').getBoundingClientRect(),c=document.querySelector('.time').getBoundingClientRect();return a.top<c.bottom&&a.bottom>c.top&&b.top<c.bottom&&b.bottom>c.top;}));/* held sideways, food, wood and stone stand open with their names and need no list (CEO, 28 Dec 2026) */assert.equal(await page.locator('[data-res-group="common"]:visible').count(),0);for(const [k,word] of [['food','Food'],['wood','Wood'],['stone','Stone']]){assert.equal(await page.locator('#res [data-help="'+k+'"]:visible').count(),1);assert.equal((await page.locator('#res [data-help="'+k+'"]:visible .res-word').textContent()).trim(),word);}await page.locator('#res [data-help="wood"]:visible').click();await visible('.modal');await page.locator('.modal button').filter({hasText:/^CLOSE$/}).click();await click('#f-military');await visible('[data-quick-domain="army"]');await click('#f-military');await shot('03-map-hud');
 const people=await page.evaluate(()=>{const u=window.__ui,st=u.st,p=u.s.playerId;return {count:Object.values(st.greatPeople).filter(g=>g.civId===p&&g.alive).length,assigned:Object.values(st.greatPeople).filter(g=>g.civId===p&&g.alive&&g.role!=='none').length,pool:st.talent[p].pool.length};});
 assert.ok(people.count>0,JSON.stringify(people));
 for(const name of ['realm','economy','military','cities','research','diplomacy']){await nav(name);await visible('#sheet-title');await page.evaluate(()=>document.fonts.ready);await shot('live-iron-'+name);}
 await page.evaluate(()=>window.__ui.closeSheet());
 assert.equal(await page.locator('.campaign-shortcuts #hq-toggle').count(),1);await click('#hq-toggle');assert.equal(await page.locator('#hq-list [data-hq]').count(),6);await shot('03-hq');await click('#hq-toggle');
 await click('#campaign-menu');assert.deepEqual(await labels('[data-menu-action]'),['Victory Paths','Save / Load','Tutorial','How to Play','Encyclopedia','Options','World History','Timelapse','Era Map','Credits','New Game','Exit']);await shot('04-menu');await click('[data-menu-action="saves"]');await visible('.save-slot-group summary');const manual=page.locator('.save-slot-group').first();await visible('[data-save].primary');assert.notEqual(await manual.getAttribute('open'),null,'the save slots are open at once');assert.equal(await manual.locator('[data-save]').count(),10);await manual.locator('summary').click();assert.equal(await manual.getAttribute('open'),null);await click('.modal [data-x="close"]');
 await nav('realm');await visible('.imperial-realm-hero');await visible('.ov-tiles');assert.equal(await page.locator('.ov-tile').count(),8);assert.equal(await page.locator('.imperial-dashboard').count(),0);assert.equal(await page.locator('#game').evaluate(e=>e.classList.contains('imperial-prototype')),true);assert.equal(await page.locator('#game').evaluate(e=>getComputedStyle(e).getPropertyValue('--imperial-skin-revision').trim()),'6','Imperial V6 must be loaded');assert.equal(await page.locator('#game').getAttribute('data-era'),'iron');const header=await page.locator('.sheet-h').evaluate(async e=>{const bg=getComputedStyle(e).backgroundImage;const url=bg.match(/url\("([^"]+)"\)/)?.[1]||bg.match(/url\('([^']+)'\)/)?.[1]||bg.match(/url\(([^()]+)\)/)?.[1];if(!url)return {decoded:false,reason:'No computed background URL'};const {phase102Header}=await import('/src/ui/phase102_art.js');const expected=phase102Header('realm','iron');if(!expected.includes('/assets/phase102/headers/iron/realm.webp'))throw new Error('Approved Iron Realm header not selected');const img=new Image();img.src=url;try{await img.decode();return {decoded:img.naturalWidth>0&&img.naturalHeight>0,correct:decodeURIComponent(url)===decodeURIComponent(expected),width:img.naturalWidth,height:img.naturalHeight};}catch(err){return {decoded:false,reason:String(err),urlLength:url.length};}});assert.ok(header.decoded,JSON.stringify(header));assert.ok(header.correct,'Rendered Realm header must match the actual Phase 10.2 Iron Age artwork');assert.equal(await page.locator('#sheet-title').evaluate(e=>getComputedStyle(e,'::before').display),'none','Obsolete plaque must not cover artwork');assert.ok(parseFloat(await page.locator('#sheet-title').evaluate(e=>getComputedStyle(e).fontSize))>=15,'page title must stay readable');assert.ok(parseFloat(await page.locator('.ov-tile').first().evaluate(e=>getComputedStyle(e).borderTopWidth))>=1,'realm metrics must remain boxed');await shot('05a-imperial-realm');await click('.ov-tile[data-res="manpower"]');await visible('.modal');await page.locator('.modal button').filter({hasText:/^CLOSE$/}).click();for(const k of ['overview','gov','stability','council','laws','people','faith'])assert.equal(await page.locator('#sheet-tabs [data-tab="'+k+'"]').count(),1);await visible('[data-sub="path"]');await visible('[data-sub="ambitions"]');await click('[data-a="open-ledger"]');await click('.modal [data-ltab="resources"]');await click('.modal [data-ltab="nation"]');assert.equal(await page.locator('.modal [data-a="market-go"],.modal [data-treasury-rate]').count(),0,'the ledger shows, the Economy pages act');await click('.modal [data-x="close"]');await click('#sheet-tabs [data-tab="laws"]');await visible('[data-policy-category="laws"]');await shot('05-state-laws');
 await nav('economy');for(const k of ['balance','market','taxes','spending','trade']){await click('#sheet-tabs [data-tab="'+k+'"]');await shot('05b-economy-'+k);}
 await nav('realm');await click('.ov-tile[data-a="stability-ledger"]');await visible('.sy-at');assert.equal(await page.locator('#sheet-title').textContent(),'Stability Ledger');await click('.sy-link');await shot('05c-systems');await click('[data-sub="stability"]');await visible('details[data-rc03-expand="stability"] summary');await click('details[data-rc03-expand="stability"] summary');assert.notEqual(await page.locator('details[data-rc03-expand="stability"]').getAttribute('open'),null);
 // RC-03 replaces horizontal paging with native section selection and vertical
 // overflow only where content requires it. Test the actual visible controls.
 for(const name of ['realm','economy','military','cities','research','diplomacy']){
  await nav(name);
  const tabs=await page.locator('#sheet-tabs [data-tab]').evaluateAll(b=>b.map(x=>x.dataset.tab));
  for(const t of tabs.length?tabs:[null]){
   if(t)await click('#sheet-tabs [data-tab="'+t+'"]');
   const picker=page.locator('#sheet-chips select');
   const n=await picker.isVisible()?await picker.locator('option').count():1;
   for(let i=0;i<n;i++){
    if(n>1)await picker.selectOption(String(i));
    const result=await page.evaluate(()=>{
     const boxes=[...document.querySelectorAll('#sheet-b,#sheet-tabs,#sheet-chips,.fit-flow,.phase6-tree-scroll')].filter(e=>e.getClientRects().length);
     return {bad:boxes.filter(e=>e.scrollWidth>e.clientWidth+3).map(e=>({name:e.id||e.className,w:e.scrollWidth,client:e.clientWidth})),pager:!document.querySelector('#sheet-pager').hidden,slider:!document.querySelector('#sheet-foot').hidden};
    });
    assert.deepEqual(result.bad,[],name+'/'+t+' section '+i+' horizontal overflow: '+JSON.stringify(result.bad));
    assert.equal(result.pager,false);assert.equal(result.slider,false);
   }
  }
 }
 await nav('realm');await click('#sheet-tabs [data-tab="people"]');const painted=page.locator('#sheet-b img[src*="/great_people/"][src$=".webp"]');await painted.first().waitFor({state:'visible'});await painted.first().scrollIntoViewIfNeeded();await painted.first().evaluate(async img=>{await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw Error('Painted Great Person failed to decode');});assert.equal(await page.locator('#sheet-b img[src*="/portraits/"]').count(),0,'retired portraits must not render');await shot('05-painted-great-people');
 await nav('research');await visible('.phase6-tree-scroll');assert.equal(await page.locator('#sheet-tabs button').count(),8);assert.ok(await page.locator('.phase6-tech-node').count()>0);assert.ok(await page.locator('.rc03-tech-requires').count()>0);assert.equal(await page.locator('.phase6-tree-lines').count(),0);await visible('[data-tech-branch]');assert.equal(await page.locator('.phase6-tree-controls').count(),0);await click('[data-a="tech-help"]');await visible('.modal');await page.locator('.modal button').filter({hasText:/^CLOSE$/}).click();await shot('06-research');
 await nav('military');await visible('.wt-card');await shot('war-command');await click('#sheet-tabs [data-tab="army"]');await visible('.phase6-army-row');assert.equal(await page.locator('.phase6-army-row').first().evaluate(e=>getComputedStyle(e).display),'grid','armies must remain rows');assert.ok(parseFloat(await page.locator('.phase6-army-row').first().evaluate(e=>getComputedStyle(e).borderTopWidth))>=1,'army rows need a framed section');assert.equal(await page.locator('.phase6-army-row').first().locator('[role="meter"]').count(),2);await shot('military-boxed-rows');await visible('.phase6-army-row [data-a="choose-commander"]');await visible('.phase6-army-row [data-a="auto-toggle"]');await click('.phase6-army-row [data-a="army"]');assert.deepEqual(await labels('#sheet-tabs button'),['COMMAND','FORMATION']);await visible('.ab-lead');await visible('.ab-troops .au-card .force-bar img.rank-badge');await visible('.ab-orders [data-a="army-view"]');assert.equal(await page.locator('#sheet-b [data-stance="attack"]').count(),0);assert.ok(await page.locator('.ab-troops img.rank-badge').first().evaluate(async e=>{await e.decode();return e.naturalWidth>0;}),'rank picture loads');await shot('07-army-roster');await visible('.rc08-organization [data-a="choose-commander"]');assert.equal(await page.locator('#roster-train-unit').count(),0);await visible('.imperial-roster-columns');await shot('07-army-organization');
 await nav('cities');await visible('.phase7-territory-overview');await click('.phase7-city-row .main');await visible('.phase7-town-list');await shot('cities-expanded');await click('.phase7-city-row [data-a="city-manage-quick"]');await visible('#sheet-tabs .ctabs [data-a="city"].on');assert.equal(await page.locator('#sheet-tabs [data-tab="actions"]').count(),0,'city management must open directly to Build');assert.deepEqual(await labels('#sheet-tabs .ctabs button'),['BUILD','GARRISON','EXPAND']);assert.ok(await page.locator('.imperial-building img').count()>0,'built city tiles must show illustrations');await shot('07a-city');await click('#sheet [data-a="recruit-menu"]');await page.waitForTimeout(400);await visible('#sheet-b [data-rec-qty]');assert.equal(await page.locator('#rec-destination').count(),0);assert.equal(await page.locator('[data-a="rec-dest"][data-id=""]').getAttribute('aria-pressed'),'true','city recruitment defaults to garrison');
 await turnTo('#sheet-b [data-rec-qty]:not([disabled])');const slider=page.locator('#sheet-b [data-rec-qty]:not([disabled])').first();await slider.waitFor({state:'visible'});await slider.evaluate(el=>{el.value=el.max;el.dispatchEvent(new Event('input',{bubbles:true}));});assert.match(await slider.locator('..').innerText(),/soldiers|ships|air units/);await shot('08-recruitment');
 await nav('diplomacy');await visible('#sheet-tabs.phase6-folder-tabs');assert.equal(await page.locator('#sheet-tabs [data-tab="all"]').innerText(),'NATIONS');assert.equal(await page.locator('#sheet-tabs [data-tab="war"],#sheet-tabs [data-tab="trade"]').count(),2,'war and peace, and trade agreements, have a page each');assert.equal(await page.locator('#sheet-tabs [data-tab="neighbours"]').count(),0);await shot('09-diplomacy');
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
   const assets=await page.locator('.engagement-modal [data-engage-overhead] svg image').evaluateAll(async els=>Promise.all(els.map(async el=>{const url=el.getAttribute('href'),img=new Image();img.src=url;try{await img.decode();return {url,ok:img.naturalWidth>0};}catch{return {url,ok:false};}})));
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
