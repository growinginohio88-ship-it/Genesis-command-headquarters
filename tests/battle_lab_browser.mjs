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

 const scenarios=[...['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'].map(era=>[era,'land']),...['naval','trench','siege','air'].map(domain=>['industrial',domain]),...['naval','trench','siege','air','orbital'].map(domain=>['future',domain])];
 for(const [era,domain] of scenarios){
  await page.locator('#era').selectOption(era);await page.locator('#domain').selectOption(domain);await page.locator('#start').click();
  await page.screenshot({path:'battle-lab-evidence/'+era+'-'+domain+'-'+width+'x'+height+'-before.png'});
  if(await page.locator('[data-engage-advance]').count()){await verifyDeck(domain+' before advance');await page.locator('[data-engage-visual="symbols"]').click();assert.equal(await page.locator('[data-engage-visual="symbols"]').getAttribute('aria-pressed'),'true');await page.locator('[data-deck-panel="orders"]').click();const firstPlan=page.locator('[data-engage-plan]:not([disabled]):visible').first();if(await firstPlan.count()){await firstPlan.click();assert.equal(await page.locator('[data-engage-visual="symbols"]').getAttribute('aria-pressed'),'true','Order changes must preserve the tactical viewing mode');}const drawerClose=page.locator('[data-deck-panel="close"]:visible');if(await drawerClose.count())await drawerClose.click();await page.locator('[data-engage-advance]:visible').click();}
  else await page.locator('#next').click();
  await page.locator('#game .modal h2').waitFor();assert.match(await page.locator('#status').innerText(),/Round 1|Battle concluded/);
  if(['land','naval','trench','air','orbital'].includes(domain)||domain==='siege'&&await page.locator('[data-siege-next]').count())await verifyDeck(domain+' after advance');
  if(domain==='siege')assert.ok(await page.locator('[data-siege-next]:visible,[data-bact="close"]:visible').count(),'Siege must open a live command deck or a completed battle report');
  if(['air','orbital'].includes(domain)){await page.locator('[data-report-orders]:visible').click();assert.ok(await page.locator('[data-domain-order]:visible').count(),'Future mission/doctrine choices must be present');await page.locator('.deck-drawer [data-report-orders]:visible').click();}
  await page.screenshot({path:'battle-lab-evidence/'+era+'-'+domain+'-'+width+'x'+height+'.png'});
  const close=page.locator('[data-engage-close]:visible, [data-siege-close]:visible, [data-report-close]:visible, [data-bact="close"]:visible, .hoe-event-modal [data-i]:visible').last();await close.click();
  console.log(domain,width,height,'PASS');
 }
 assert.deepEqual(errors,[]);await page.close();
}}finally{await browser.close();server.kill();}
