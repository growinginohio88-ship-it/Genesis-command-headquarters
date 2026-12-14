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
  await page.locator('#difficulty-slider').fill('3');
  assert.equal(await page.locator('#difficulty-choice-label').textContent(),'GRANDMASTER');
  await page.locator('#era-slider').fill('4');
  assert.match(await page.locator('#era-choice-label').textContent(),/RENAISSANCE/);
  await page.locator('summary').filter({hasText:/^ADVANCED OPTIONS$/}).click();
  await page.locator('.setup-custom summary').click();
  const overflow=await page.locator('#stage-setup button, #stage-setup input, #stage-setup .setup-block').evaluateAll(els=>els.filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+2&&e.tagName!=='INPUT').map(e=>({text:e.textContent.trim().slice(0,90),scroll:e.scrollWidth,client:e.clientWidth})));
  assert.deepEqual(overflow,[],width+'x'+height+' horizontal overflow');
  assert.equal(await page.locator('#panel-new').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
  await page.locator('#nation-size-seg [data-size="Single"]').click();
  assert.equal(await page.locator('#nation-size-seg [data-size="Single"]').getAttribute('aria-pressed'),'true');
  await page.locator('#placement-seg [data-placement="Dated"]').click();
  assert.equal(await page.locator('#density-seg button').first().isDisabled(),true);
  await page.locator('#setup-next').click();
  await page.locator('#stage-people').waitFor({state:'visible'});
  await page.locator('#people-grid .nation-roster-card').first().click();
  assert.match(await page.locator('#era-nation-select').inputValue(),/^dated_renaissance_/);
  assert.match(await page.locator('#chosen-collage').textContent(),/Mapped territory count/);
  await page.locator('#stage-people [data-back="1"]').click();
  await page.locator('#placement-seg [data-placement="Historical"]').click();
  assert.equal(await page.locator('#density-seg button').first().isDisabled(),false);
  await page.locator('#setup-next').click();
  await page.locator('#stage-people').waitFor({state:'visible'});
  assert.equal(await page.locator('#people-grid .nation-roster-card').count(),6);
  assert.equal(await page.locator('#era-nation-select option').count(),52);
  await page.locator('#people-grid .nation-roster-card').first().click();
  assert.equal(await page.locator('#people-next').isEnabled(),true);
  const first=await page.locator('#era-nation-select').inputValue();
  const alternate=await page.locator('#era-nation-select option').evaluateAll(o=>o.map(x=>x.value).find(v=>v&&!['nat_renaissance_141','nat_renaissance_123','nat_renaissance_136','nat_renaissance_149','nat_renaissance_121','nat_renaissance_146'].includes(v)));
  await page.locator('#era-nation-select').selectOption(alternate);
  assert.notEqual(alternate,first);
  assert.equal(await page.locator('#people-next').isEnabled(),true);
  assert.equal(await page.locator('#chosen-collage .nation-dossier').count(),1);
  assert.equal(await page.locator('#people-grid [aria-pressed="true"]').count(),0);
  const title=await page.locator('#chosen-name').textContent();
  await page.locator('#stage-people [data-back="1"]').click();
  await page.locator('#setup-next').click();
  assert.equal(await page.locator('#era-nation-select').inputValue(),alternate);
  assert.equal(await page.locator('#chosen-name').textContent(),title);
  await page.locator('#stage-people [data-back="1"]').click();
  await page.locator('#era-slider').fill('0');
  await page.locator('#setup-next').click();
<<<<<<< HEAD
  assert.equal(await page.locator('#people-grid .people:not([data-nation-id])').count(),6,'six founding peoples');
  assert.ok(await page.locator('#people-grid .people[data-nation-id]').count()>0,'optional named Ancient realms listed');
=======
  // Phase 10.1 presents six founding cultures AND each named Ancient realm.
  const founders=page.locator('#people-grid .people:not([data-nation-id])');
  const named=page.locator('#people-grid .people[data-nation-id]');
  assert.equal(await founders.count(),6);
  assert.equal(await named.count(),30);
>>>>>>> origin/work/hoe-final-integration
  assert.equal(await page.locator('#era-nation-select option').count(),37);
  const cardIds=await named.evaluateAll(es=>es.map(e=>e.dataset.nationId).sort());
  const optionIds=await page.locator('#era-nation-select optgroup[label="Optional named Ancient starts"] option').evaluateAll(es=>es.map(e=>e.value).sort());
  assert.deepEqual(cardIds,optionIds);
  assert.equal(new Set(cardIds).size,30);
  assert.equal(await page.locator('#people-next').isEnabled(),false);
  await page.locator('#people-grid .people').first().click();
  assert.match(await page.locator('#era-nation-select').inputValue(),/^people:/);
  assert.equal(await page.locator('#people-next').isEnabled(),true);
  console.log(width+'x'+height+' campaign layout and navigation passed');
  await page.close();
 }
}finally{await browser.close();server.close();}
