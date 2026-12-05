import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=resolve('honor-of-empires/web');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff':'font/woff','.png':'image/png','.webp':'image/webp','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/')){res.writeHead(403);res.end();return;}const data=await readFile(p);res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});
try{
 for(const [width,height] of [[320,568],[360,780],[430,932],[780,360],[1024,600],[1440,900]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('#stage [data-open="panel-new"]').click();
  await page.locator('#stage-setup').waitFor({state:'visible'});
  await page.locator('#difficulty-seg [data-diff="Grandmaster"]').click();
  assert.equal(await page.locator('#difficulty-seg [data-diff="Grandmaster"]').getAttribute('aria-pressed'),'true');
  await page.locator('#era-seg [data-era="renaissance"]').click();
  assert.equal(await page.locator('#era-seg [data-era="renaissance"]').getAttribute('aria-pressed'),'true');
  await page.locator('.setup-custom summary').click();
  const overflow=await page.locator('#stage-setup button, #stage-setup input, #stage-setup .setup-block').evaluateAll(els=>els.filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+2&&e.tagName!=='INPUT').map(e=>({text:e.textContent.trim().slice(0,90),scroll:e.scrollWidth,client:e.clientWidth})));
  assert.deepEqual(overflow,[],width+'x'+height+' horizontal overflow');
  assert.equal(await page.locator('#panel-new').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
  await page.locator('#setup-next').click();
  await page.locator('#stage-people').waitFor({state:'visible'});
  assert.ok(await page.locator('#people-grid .nation-roster-card').count()>0);
  console.log(width+'x'+height+' campaign layout and navigation passed');
  await page.close();
 }
}finally{await browser.close();server.close();}
