import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const web=process.argv[2]||'honor-of-empires/native/www';
const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1','--directory',web],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,1000));
const browser=await chromium.launch({headless:true});
try{await mkdir('battle-lab-evidence',{recursive:true});for(const [width,height] of [[780,360],[360,780]]){
 const page=await browser.newPage({viewport:{width,height}}), errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/index.html');await page.locator('#blue .unitrow').first().waitFor();
 for(const domain of ['land','naval','trench','siege','air','orbital']){
  await page.locator('#era').selectOption(domain==='orbital'?'future':'industrial');await page.locator('#domain').selectOption(domain);await page.locator('#start').click();
  if(await page.locator('[data-engage-advance]').count()){await page.locator('[data-deck-panel="orders"]').click();const firstPlan=page.locator('[data-engage-plan]:not([disabled]):visible').first();if(await firstPlan.count())await firstPlan.click();const drawerClose=page.locator('[data-deck-panel="close"]:visible');if(await drawerClose.count())await drawerClose.click();await page.locator('[data-engage-advance]:visible').click();}
  else await page.locator('#next').click();
  await page.locator('#game .modal h2').waitFor();assert.match(await page.locator('#status').innerText(),/Round 1|Battle concluded/);
  const deck=page.locator('.hoe-combat-deck:visible');if(await deck.count()){const dims=await deck.evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth}));assert.ok(dims.width<=width+1&&dims.height<=height+1,JSON.stringify(dims));assert.ok(dims.scrollHeight<=dims.clientHeight+2&&dims.scrollWidth<=dims.clientWidth+2,JSON.stringify(dims));assert.ok(await page.locator('.deck-footer:visible').isVisible());}
  await page.screenshot({path:'battle-lab-evidence/'+domain+'-'+width+'x'+height+'.png'});
  const close=page.locator('[data-engage-close]:visible, [data-report-close]:visible, [data-bact="close"]:visible, .hoe-event-modal [data-i]:visible').last();await close.click();
  console.log(domain,width,height,'PASS');
 }
 assert.deepEqual(errors,[]);await page.close();
}}finally{await browser.close();server.kill();}
