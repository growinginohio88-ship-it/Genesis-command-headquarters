import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const [web,kind]=process.argv.slice(2);assert.ok(web&&['before','after'].includes(kind));
const root='rc10-profile/'+kind;await mkdir(root,{recursive:true});
const server=spawn('python3',['-m','http.server','8766','--bind','127.0.0.1','--directory',web],{stdio:'ignore'});
const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']});
const rows=[],pct=(list,q)=>list.slice().sort((a,b)=>a-b)[Math.min(list.length-1,Math.floor(q*list.length))];
try{
 const page=await browser.newPage({viewport:{width:780,height:360}});await new Promise(r=>setTimeout(r,1000));
 await page.goto('http://127.0.0.1:8766/battle-lab.html');await page.locator('#blue .unitrow').first().waitFor();
 const cases=[['ancient','land'],['medieval','land'],['industrial','trench'],['future','naval'],['future','air'],['future','orbital']];
 for(const [era,domain] of cases){
  for(let attempt=0;attempt<3;attempt++){
   await page.locator('#era').selectOption(era);await page.locator('#domain').selectOption(domain);await page.locator('#start').click();
   if(['air','orbital'].includes(domain))await page.locator('#next').click();
   const deck=page.locator('.hoe-combat-deck:visible');await deck.waitFor();
   const trigger=deck.locator(['air','orbital'].includes(domain)?'.deck-footer [data-report-orders]':'[data-deck-panel="orders"]');
   await trigger.click();
   const choice=deck.locator(['air','orbital'].includes(domain)?'[data-domain-order]:not([disabled]):visible':'[data-engage-tactic]:not([disabled])[aria-pressed="false"]:visible').first();
   if(!await choice.count()){rows.push({era,domain,attempt,skipped:'No alternative'});await page.locator('.deck-drawer [data-report-orders],.deck-drawer [data-deck-panel="close"]').first().click();await deck.locator('[data-engage-close],[data-report-close]').first().click();continue;}
   const selected=await choice.getAttribute('data-tactic')||await choice.getAttribute('data-domain-order');
   await page.evaluate(()=>{window.rc10FrameResult=null;const begin=e=>{if(!e.target.closest('[data-engage-tactic],[data-domain-order]'))return;document.removeEventListener('click',begin,true);const t0=performance.now();let previous=null,first=null,frames=[];const frame=t=>{if(first==null)first=performance.now()-t0;if(previous!=null)frames.push(t-previous);previous=t;if(performance.now()-t0<900)requestAnimationFrame(frame);else window.rc10FrameResult={firstFrameMs:first,frames};};requestAnimationFrame(frame);};document.addEventListener('click',begin,true);});
   await choice.click();await page.waitForFunction(()=>window.rc10FrameResult!=null,{timeout:10000});
   const result=await page.evaluate(()=>window.rc10FrameResult);
   assert.ok(result.frames.length>0);rows.push({era,domain,attempt,selected,firstFrameMs:result.firstFrameMs,medianMs:pct(result.frames,.5),p95Ms:pct(result.frames,.95),frames:result.frames});
   if(attempt===0)await page.screenshot({path:root+'/'+era+'-'+domain+'.png'});
   const drawer=page.locator('.deck-drawer:visible');if(await drawer.count())await drawer.locator('[data-deck-panel="close"],[data-report-orders]').first().click();
   await page.locator('.hoe-combat-deck:visible [data-engage-close],.hoe-combat-deck:visible [data-report-close]').first().click();
  }
 }
}finally{await writeFile(root+'/frames.json',JSON.stringify(rows,null,2));await browser.close();server.kill();}
