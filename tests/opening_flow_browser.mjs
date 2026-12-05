import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=resolve('honor-of-empires/web');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/')){res.writeHead(403);res.end();return;}res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(await readFile(p));}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']});
await mkdir('opening-screens',{recursive:true});
try{
 for(const [w,h,era,dated] of [[320,568,'ancient',false],[360,780,'iron',false],[430,932,'future',false],[780,360,'modern',true],[1024,600,'industrial',false],[1440,900,'renaissance',true]]){
  const tag=w+'x'+h+'-'+era;
  const page=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:'opening-screens/'+tag+'-1-title.png'});
  await page.locator('#stage [data-open="panel-new"]').click();
  await page.locator('#era-seg [data-era="'+era+'"]').click();
  await page.locator('#density-seg [data-density="Low"]').click();
  if(dated)await page.locator('#placement-seg [data-placement="Dated"]').click();
  await page.screenshot({path:'opening-screens/'+tag+'-2-options.png'});
  await page.locator('#setup-next').click();
  await page.locator('#people-grid .people').first().click();
  await page.screenshot({path:'opening-screens/'+tag+'-3-nation.png'});
  await page.locator('#people-next').click();
  await page.locator('#opening-map-header').waitFor({state:'visible',timeout:45000});
  await page.locator('#opening-start').waitFor({state:'visible'});
  assert.match(await page.locator('#opening-map-header').textContent(),/starting territor/);
  assert.equal(await page.locator('#settle-welcome').count(),0);
  // Back must preserve the selected nation and return to setup without leaving an active canvas.
  if(w===360){
   await page.locator('#opening-back').click();
   await page.locator('#stage-people').waitFor({state:'visible'});
   assert.equal(await page.locator('#people-next').isEnabled(),true);
   await page.locator('#people-next').click();await page.locator('#opening-start').waitFor({state:'visible',timeout:45000});
  }
  await page.screenshot({path:'opening-screens/'+tag+'-4-homeland.png'});
  const boxes=await page.locator('#opening-map-header,#settle-card').evaluateAll(els=>els.map(e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,scroll:e.scrollWidth,client:e.clientWidth};}));
  for(const box of boxes){assert.ok(box.x>=-1&&box.y>=-1&&box.right<=w+1&&box.bottom<=h+1,JSON.stringify(box));assert.ok(box.scroll<=box.client+2);}
  assert.ok(boxes[0].bottom<boxes[1].y,'map panels overlap');
  await page.locator('#opening-start').click();
  await page.locator('.opening-intro').waitFor({state:'visible',timeout:60000});
  assert.match(await page.locator('.opening-intro').textContent(),/TURN 0 · PAUSED/);
  const image=page.locator('.opening-intro img');await image.evaluate(img=>img.decode());
  assert.ok(await image.evaluate(img=>img.naturalWidth>0));
  assert.equal(await page.locator('#t-pause').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.coach').count(),0);
  assert.equal(await page.evaluate(()=>window.__ui.st.turn),0);
  assert.equal(await page.evaluate(()=>window.__ui.player().eraId),era);
  await page.screenshot({path:'opening-screens/'+tag+'-5-intro.png'});
  await page.locator('.modal:has(.opening-intro) button').filter({hasText:/^BEGIN$/}).click();
  assert.equal(await page.locator('.opening-intro').count(),0);
  assert.equal(await page.locator('.coach').count(),0);
  assert.equal(await page.evaluate(()=>window.__ui.st.turn),0);
  assert.equal(await page.locator('#t-end').isVisible(),true);
  await page.screenshot({path:'opening-screens/'+tag+'-6-turn-zero.png'});
  assert.deepEqual(errors,[],tag+' runtime errors');
  console.log(tag+' complete opening flow passed');
  await page.close();
 }
}finally{await browser.close();server.close();}
