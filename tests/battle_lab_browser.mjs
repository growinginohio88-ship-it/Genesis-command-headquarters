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
  if(await page.locator('[data-engage-advance]').count()){const firstPlan=page.locator('[data-engage-plan]:not([disabled])').first();if(await firstPlan.count())await firstPlan.click();await page.locator('[data-engage-advance]').click();}
  else await page.locator('#next').click();
  await page.locator('#game .modal h2').waitFor();assert.match(await page.locator('#status').innerText(),/Round 1|Battle concluded/);
  await page.screenshot({path:'battle-lab-evidence/'+domain+'-'+width+'x'+height+'.png'});
  const close=page.locator('[data-engage-close], [data-bact="close"], .hoe-event-modal [data-i]').last();await close.click();
  console.log(domain,width,height,'PASS');
 }
 assert.deepEqual(errors,[]);await page.close();
}}finally{await browser.close();server.kill();}
