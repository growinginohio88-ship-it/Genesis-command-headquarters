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
  // difficulty and era are picture tiles; the sliders behind them only hold the value
  await page.locator('#difficulty-tiles button').last().click();
  assert.equal(await page.locator('#difficulty-choice-label').textContent(),'GRANDMASTER');
  assert.equal(await page.locator('#era-tiles button').count(),8);
  await page.locator('#era-tiles button').nth(4).click();
  assert.match(await page.locator('#era-choice-label').textContent(),/RENAISSANCE.*AD 1600/i);
  // two traits at most, and the note always tells what the chosen ones do
  const traits=page.locator('.trait-pick');
  assert.equal(await traits.count(),8);
  for(const i of [1,4,5])await traits.nth(i).click();
  assert.equal(await page.locator('.trait-pick[aria-pressed="true"]').count(),2);
  await traits.nth(4).click();
  assert.match(await page.locator('#trait-note').textContent(),/Iron Discipline.*\+12% army defence, \+5 stability/);
  assert.ok(await page.locator('#trait-grid').evaluate(e=>e.offsetHeight)<=140,'traits stay compact');
  await page.locator('summary').filter({hasText:/^ADVANCED OPTIONS/}).click();
  await page.locator('.setup-custom summary').click();
  const overflow=await page.locator('#stage-setup button, #stage-setup input, #stage-setup .setup-block').evaluateAll(els=>els.filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+2&&e.tagName!=='INPUT').map(e=>({text:e.textContent.trim().slice(0,90),scroll:e.scrollWidth,client:e.clientWidth})));
  assert.deepEqual(overflow,[],width+'x'+height+' horizontal overflow');
  assert.equal(await page.locator('#panel-new').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
  // every start after Ancient opens on real borders, so map coverage and nation size have nothing to change
  assert.equal(await page.locator('#placement-seg [data-placement="Realistic"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#density-seg').isVisible(),false);
  await page.locator('#setup-next').click();
  await page.locator('#stage-people').waitFor({state:'visible'});
  const rows=page.locator('#nation-list .nation-row');
  const total=await rows.count();
  assert.ok(total>50,'the whole AD 1600 world is on the list');
  assert.equal(new Set(await rows.evaluateAll(es=>es.map(e=>e.dataset.nationId))).size,total);
  await page.locator('#people-grid .people').first().click();
  assert.equal(await page.locator('#people-next').isEnabled(),true);
  const first=await page.locator('#era-nation-select').inputValue();
  // the search narrows the list, says so when nothing fits, and choosing from it opens the details
  if(await page.locator('#nation-tabs').isVisible())await page.locator('#nation-tabs [data-view="list"]').click();
  await page.locator('#nation-search').fill('zzzz');
  assert.equal(await page.locator('#nation-list .nation-row:not([hidden])').count(),0);
  await page.locator('#nation-search').fill('portug');
  assert.equal(await page.locator('#nation-list .nation-row:not([hidden])').count(),1);
  await page.locator('#nation-list .nation-row:not([hidden])').click();
  const chosen=await page.locator('#era-nation-select').inputValue(),title=await page.locator('#chosen-name').textContent();
  assert.notEqual(chosen,first);assert.match(title,/Portug/i);
  assert.equal(await page.locator('#chosen-collage .nation-dossier').count(),1);
  assert.equal(await page.locator('#stage-people').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
  // going back and forth keeps the choice
  await page.locator('#stage-people [data-back="1"]').click();
  await page.locator('#setup-next').click();
  assert.equal(await page.locator('#era-nation-select').inputValue(),chosen);
  assert.equal(await page.locator('#chosen-name').textContent(),title);
  await page.locator('#stage-people [data-back="1"]').click();
  await page.locator('#era-tiles button').first().click();
  assert.equal(await page.locator('#density-seg').isVisible(),true);
  await page.locator('#setup-next').click();
  // Ancient presents six founding cultures and each named Ancient realm.
  const founders=page.locator('#people-grid .people:not([data-nation-id])');
  const named=page.locator('#people-grid .people[data-nation-id]');
  assert.equal(await founders.count(),6);
  assert.equal(await named.count(),30);
  assert.equal(new Set(await named.evaluateAll(es=>es.map(e=>e.dataset.nationId))).size,30);
  assert.equal(await page.locator('#people-next').isEnabled(),false);
  await founders.first().click();
  assert.match(await page.locator('#era-nation-select').inputValue(),/^people:/);
  assert.equal(await page.locator('#people-next').isEnabled(),true);
  console.log(width+'x'+height+' campaign layout and navigation passed');
  await page.close();
 }
}finally{await browser.close();server.close();}
