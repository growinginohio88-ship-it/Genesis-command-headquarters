import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const web=process.argv[2]||'honor-of-empires/native/www';
const entry=process.env.HOE_LAB_ENTRY||'index.html';
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1','--directory',web],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,1000));
const browser=await chromium.launch({headless:true});
try{await mkdir('battle-lab-evidence',{recursive:true});for(const [width,height] of [[780,360],[360,780]]){
 const page=await browser.newPage({viewport:{width,height},...(process.env.RC09_RECORD_VIDEO==='1'?{recordVideo:{dir:'battle-lab-evidence/video/',size:{width,height}}}:{})}), errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&r.url().includes('/src/assets/'))errors.push('Missing packaged artwork '+r.status()+' '+r.url());});
 page.on('requestfailed',r=>{if(r.url().includes('/src/assets/')&&r.failure()?.errorText!=='net::ERR_ABORTED')errors.push('Artwork request failed '+r.url());});
 await page.goto('http://127.0.0.1:8765/'+entry);await page.locator('#blue .unitrow').first().waitFor();
 assert.ok(await page.evaluate(()=>Array.from(document.styleSheets).some(s=>s.href?.endsWith('/campaign_battle_view.css'))),'Shared battle deck stylesheet must load in packaged Battle Lab');
 async function verifyDeck(label){
  const deck=page.locator('.hoe-combat-deck:visible');assert.equal(await deck.count(),1,label+' must render exactly one production deck');
  const dims=await deck.evaluate(el=>{const r=el.getBoundingClientRect(),foot=el.querySelector('.deck-footer')?.getBoundingClientRect(),field=el.querySelector('.campaign-bc06,.deck-report-field,.sg-scene')?.getBoundingClientRect(),style=getComputedStyle(el);return {x:r.x,y:r.y,width:r.width,height:r.height,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,display:style.display,footer:foot?{top:foot.top,bottom:foot.bottom}:null,field:field?{width:field.width,height:field.height}:null};});
  const detail=label+' '+JSON.stringify(dims);assert.equal(dims.display,'grid',detail);assert.ok(dims.x>=-1&&dims.y>=-1&&dims.x+dims.width<=width+1&&dims.y+dims.height<=height+1,detail);assert.ok(dims.scrollHeight<=dims.clientHeight+2&&dims.scrollWidth<=dims.clientWidth+2,detail);assert.ok(dims.footer&&dims.footer.top>=-1&&dims.footer.bottom<=height+1,detail);assert.ok(dims.field&&dims.field.width>50&&dims.field.height>50,detail);
 }

 const scenarios=await page.evaluate(async()=>{const {DOMAINS,domainAvailable}=await import('./src/lab/battle_lab_model.js');const {ERAS}=await import('./src/data/rules.js');return ERAS.flatMap(e=>DOMAINS.filter(d=>domainAvailable(e.id,d)).map(d=>[e.id,d]));});
 for(const [era,domain] of scenarios){
  await page.locator('#era').selectOption(era);await page.locator('#domain').selectOption(domain);await page.locator('#start').click();
  await page.screenshot({path:'battle-lab-evidence/'+era+'-'+domain+'-'+width+'x'+height+'-before.png'});
  if(await page.locator('[data-engage-advance]').count()){
   await verifyDeck(domain+' before advance');
   const deck=page.locator('.hoe-combat-deck:visible'),drawer=deck.locator('.deck-drawer');
   const phase=await deck.locator('.deck-title .yr').innerText();
   await deck.evaluate(e=>e.dataset.rc10Identity='unchanged');
   await page.locator('[data-engage-visual="symbols"]').click();
   const initial=await deck.locator('[data-engage-overhead]').innerHTML();
   await deck.locator('[data-deck-panel="orders"]').click();await drawer.waitFor({state:'visible'});
   const bounds=await drawer.evaluate(e=>{const r=e.getBoundingClientRect(),body=e.querySelector('.deck-drawer-body');return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,sw:body.scrollWidth,cw:body.clientWidth};});assert.ok(bounds.left>=0&&bounds.right<=width+1&&bounds.top>=0&&bounds.bottom<=height+1,JSON.stringify(bounds));assert.ok(bounds.sw<=bounds.cw+2,JSON.stringify(bounds));
   const cancel=drawer.locator('[data-deck-panel="close"]');
   await cancel.click();assert.equal(await drawer.isVisible(),false);assert.equal(await deck.locator('[data-engage-overhead]').innerHTML(),initial);
   // Outside tap on advance is dismissal only.
   await deck.locator('[data-deck-panel="orders"]').click();await deck.locator('[data-engage-advance]').click();
   assert.equal(await drawer.isVisible(),false);assert.equal(await deck.locator('.deck-title .yr').innerText(),phase);
   for(let k=0;k<2;k++){
    await deck.locator('[data-deck-panel="orders"]').click();
    const available=drawer.locator('[data-engage-tactic]:not([disabled])[aria-pressed="false"]:visible').first();
    if(await available.count()){
     const chosen=await available.getAttribute('data-tactic');
     const before=await deck.locator('[data-engage-overhead]').innerHTML();
     await available.click();
     assert.equal(await drawer.isVisible(),false,'Formation popup must retract on selection');
     assert.equal(await deck.getAttribute('data-rc10-identity'),'unchanged','Battle deck must not be replaced');
     assert.equal(await deck.locator('.deck-title .yr').innerText(),phase);
     assert.notEqual(await deck.locator('[data-engage-overhead]').innerHTML(),before,'Actual tactical map should reflect the selected order');
     assert.equal(await deck.locator('[data-engage-visual="symbols"]').getAttribute('aria-pressed'),'true');
     await page.screenshot({path:'battle-lab-evidence/'+era+'-'+domain+'-'+width+'x'+height+'-formation-'+k+'-'+chosen+'.png'});
    }else await cancel.click();
   }
   if(await deck.locator('[data-deck-panel="tactics"]').count()){
    await deck.locator('[data-deck-panel="tactics"]').click();
    const disabled=drawer.locator('[data-engage-plan]:disabled:visible').first();
    if(await disabled.count())assert.ok(await disabled.isDisabled());
    const choice=drawer.locator('[data-engage-plan]:not([disabled]):visible').first();
    if(await choice.count()){await choice.click();assert.equal(await drawer.isVisible(),false);assert.equal(await deck.getAttribute('data-rc10-identity'),'unchanged');}else await cancel.click();
   }
   await deck.locator('[data-deck-panel="command"]').click();await drawer.locator('[data-engage-delegate]').click();
   assert.equal(await drawer.isVisible(),false);assert.equal(await deck.getAttribute('data-rc10-identity'),'unchanged');assert.equal(await deck.locator('.deck-title .yr').innerText(),phase);
   await deck.locator('[data-deck-panel="command"]').click();await drawer.locator('[data-engage-command]').click();assert.equal(await drawer.isVisible(),false);
   await verifyDeck(domain+' after selection');
   await deck.locator('[data-engage-advance]').click();
  }
  else await page.locator('#next').click();
  await page.locator('#game .modal h2').waitFor();assert.match(await page.locator('#status').innerText(),/Round 1|Battle concluded/);
  if(['land','naval','trench','air','orbital'].includes(domain)||domain==='siege'&&await page.locator('[data-siege-next]').count())await verifyDeck(domain+' after advance');
  if(domain==='siege'){
   assert.ok(await page.locator('[data-siege-next]:visible,[data-bact="close"]:visible').count(),'Siege must open a live command deck or a completed battle report');
   const camp=page.locator('[data-siege-open="camp"]:visible');if(await camp.count()){
    const deck=page.locator('.siege-deck'),phase=await deck.locator('[data-siege-stage]').innerText();await deck.evaluate(e=>e.dataset.rc10Identity='siege');await camp.click();await page.locator('[data-siege-army]:visible').first().click();const choice=page.locator('.sg-card [data-engage-tactic]:not([disabled])[aria-pressed="false"]:visible').first();if(await choice.count()){await choice.click();assert.equal(await deck.locator('.sg-card').isVisible(),false);assert.equal(await deck.getAttribute('data-rc10-identity'),'siege');assert.equal(await deck.locator('[data-siege-stage]').innerText(),phase);assert.equal(await deck.locator('[data-siege-preview]').isVisible(),true);}else await page.locator('[data-siege-unpick]').click();
   }
  }
  if(['air','orbital'].includes(domain)){const deck=page.locator('.hoe-combat-deck:visible');await deck.evaluate(e=>e.dataset.rc10Identity='domain');const before=await deck.locator('[data-engage-overhead]').innerHTML(),phase=await deck.locator('.deck-title .yr').innerText();await deck.locator('.deck-footer [data-report-orders]').click();assert.ok(await deck.locator('[data-domain-order]:visible').count());const choice=deck.locator('[data-domain-order]:not([disabled]):visible').first();if(await choice.count()){await choice.click();assert.equal(await deck.locator('.deck-drawer').isVisible(),false);assert.equal(await deck.getAttribute('data-rc10-identity'),'domain');assert.equal(await deck.locator('.deck-title .yr').innerText(),phase);assert.equal(await deck.locator('[data-engage-overhead]').innerHTML(),before);}else await deck.locator('.deck-drawer [data-report-orders]').click();}
  await page.screenshot({path:'battle-lab-evidence/'+era+'-'+domain+'-'+width+'x'+height+'.png'});
  const close=page.locator('[data-engage-close]:visible, [data-siege-close]:visible, [data-report-close]:visible, [data-bact="close"]:visible, .hoe-event-modal [data-i]:visible').last();await close.click();
  console.log(domain,width,height,'PASS');
 }
 assert.deepEqual(errors,[]);await page.close();
}}finally{await browser.close();server.kill();}
