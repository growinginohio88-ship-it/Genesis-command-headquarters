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
  // Dated is the default when coverage exists; sandbox fixtures explicitly opt out.
  if(dated)await page.locator('#placement-seg [data-placement="Dated"]').click();
  else { await page.locator('#placement-seg [data-placement="Historical"]').click(); await page.locator('#density-seg [data-density="Low"]').click(); }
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
  // Every supported phone layout has one clear route to orders, resources and the city list.
  await page.locator('[data-orders]').click();
  assert.match(await page.locator('.order-review-modal').innerText(),/No queued orders/);
  await page.screenshot({path:'opening-screens/'+tag+'-6a-orders.png'});
  await page.locator('[data-order-close]').click();
  await page.locator('#res [data-help="gold"]').click();
  assert.match(await page.locator('.modal').last().innerText(),/GOLD/);
  await page.locator('.modal').last().locator('button').filter({hasText:/^CLOSE$/}).click();
  await page.locator('#nav [data-nav="cities"]').click();
  await page.locator('#sheet-b [data-a="city"]').first().click();
  assert.ok(await page.locator('#sheet-back').isVisible());
  await page.locator('.ctabs [data-a="recruit-menu"]').click();
  assert.equal(await page.locator('.ctabs [data-a="recruit-menu"]').getAttribute('aria-pressed'),'true');
  await page.locator('#sheet-back').click();
  assert.equal((await page.locator('#sheet-title').innerText()).toUpperCase(),'CITIES');
  await page.locator('[data-list-search="cities"]').fill('no-city-with-this-name');
  assert.equal(await page.locator('[data-list-empty]').isVisible(),true);
  await page.locator('[data-list-search="cities"]').fill('');
  assert.ok(await page.locator('[data-list-item]:visible').count()>0);
  await page.locator('#sheet-x').click();
  await page.locator('#nav [data-nav="military"]').click();
  assert.ok(await page.locator('#sheet-tabs [data-tab="forces"]').isVisible());
  await page.locator('#sheet-tabs [data-tab="battles"]').click();
  assert.match(await page.locator('#sheet-title').innerText(),/BATTLES/);
  await page.screenshot({path:'opening-screens/'+tag+'-6b-military.png'});
  await page.locator('#sheet-tabs [data-tab="history"]').click();
  assert.ok(await page.locator('[data-a="timelapse"]').isVisible());
  await page.locator('#sheet-x').click();

  if (era === 'future' || (w === 780 && h === 360)) {
    await page.evaluate(async () => {
      const {growTalent} = await import('./src/sim/great_people.js');
      const session = window.__ui.s;
      session.commitImmediate(draft => {
        draft.resources[session.playerId].influence = 2000;
        for (let step = 0; step < 24; step++) growTalent(draft, session.playerId, 5);
      });
    });
    await page.locator('#hud-flag').click();
    await page.locator('#sheet-tabs [data-tab="society"]').click();
    await page.locator('#talent-pool').waitFor();
    const manage = page.locator('#sheet-b details').filter({has: page.locator('button[data-a="gov-pick"]')}).first();
    await manage.locator('summary').click();
    assert.ok(await manage.locator('[data-a="rename"]').isVisible());
    assert.ok(await page.locator('#sheet-b button').filter({hasText:'APPOINT TO CLERGY'}).count() > 0);
    await manage.locator('[data-a="gov-pick"]').click();
    const picker = page.locator('.centered-chooser');
    const ownedCount = await page.evaluate(() => Object.values(window.__ui.st.territories).filter(t => t.owner === window.__ui.s.playerId).length);
    assert.equal(await picker.locator('.chooser-options button').count(), ownedCount);
    const territory = await picker.locator('.chooser-options button').last().textContent();
    await picker.getByRole('searchbox').fill(territory);
    assert.ok(await picker.getByRole('button', {name:territory, exact:true}).first().isVisible());
    await picker.getByRole('button', {name:'Cancel'}).click();

    await page.locator('[data-a="talent-page"]').filter({hasText:'NEXT'}).click();
    const recruit = page.locator('[data-a="order"]:enabled').filter({hasText:/^RECRUIT ✶/}).first();
    const serial = JSON.parse(await recruit.getAttribute('data-o')).candidate;
    await recruit.click();
    assert.ok(await page.evaluate(id => window.__ui.s.pending.some(o => o.type === 'seek_great_person' && o.candidate === id), serial));
    const sheet = await page.locator('#sheet-b').evaluate(e => ({scroll:e.scrollWidth, width:e.clientWidth}));
    assert.ok(sheet.scroll <= sheet.width + 2, 'court overflows mobile sheet: '+JSON.stringify(sheet));
    await page.screenshot({path:'opening-screens/'+tag+'-7-great-people.png'});
    await page.locator('#sheet-tabs [data-tab="state"]').click();
    await page.locator('#sheet-b [data-sub="council"]').click();
    const council = await page.evaluate(async () => {
      const { councilNameFor, councilSeatTitle, unlockedGovernmentSeats } = await import('./src/sim/government_councils.js');
      const {st, s} = window.__ui;
      return { name: councilNameFor(st, s.playerId), seats: unlockedGovernmentSeats(st, s.playerId).map(seat => councilSeatTitle(st, s.playerId, seat.id)) };
    });
    const councilText = await page.locator('#sheet-b').innerText();
    assert.ok(councilText.includes(council.name.toUpperCase()));
    assert.ok(council.seats.length > 0 && council.seats.every(title => councilText.includes(title.toUpperCase())));
    for (const sub of ['laws', 'decisions']) {
      await page.locator(`[data-sub="${sub}"]`).click();
      const categories = page.locator('[data-policy-category]');
      await categories.selectOption({index:1});
      assert.ok(await page.locator('#sheet-b [data-a="order"]').count() > 0);
    }
    await page.locator('[data-sub="stability"]').click();
    assert.match(await page.locator('#sheet-b').innerText(), /GOVERNING CAPACITY/);
    await page.locator('[data-sub="overview"]').click();
    await page.locator('[data-treasury-rate="land"]').selectOption('90');
    assert.match(await page.locator('#sheet-b').innerText(), /50% → 90%/);
    await page.locator('#sheet-b [data-a="cancel"]').click();
    await page.locator('[data-sub="council"]').click();
    await page.screenshot({path:'opening-screens/'+tag+'-8-council.png'});
    await page.evaluate(() => window.__ui.s.commitImmediate(st => {
      for (const turn of [25, 50, 75]) st.newsLog.push({turn, kind:'era', importance:3, text:'Court archive '+turn, civIds:[st.playerCivilizationId]});
    }));
    await page.locator('#sheet-tabs [data-tab="era"]').click();
    await page.locator('#sheet-b [data-sub="chronicle"]').click();
    const older = page.locator('[data-history-group="1"]');
    assert.equal(await older.locator('.item').count(), 0);
    await older.locator('summary').click();
    await older.getByText('Court archive 25', {exact:true}).waitFor();


  }
  if(era==='ancient') {
    // Exercise actual browser module Worker; the transaction must commit exactly once.
    const result=await page.evaluate(async()=>{
      const {resolveTurnOffThread}=await import('./src/sim/turn_worker_client.js');
      const s=window.__ui.s;
      const before=s.state.turn;
      const result=await resolveTurnOffThread(s.state,s.pending);
      if(!result)throw Error('Module worker unavailable');
      const committed=await s.endTurn();
      return {before,worker:result.result.advanced,committed:committed.advanced,after:s.state.turn};
    });
    assert.deepEqual(result,{before:0,worker:true,committed:true,after:1});
  }
  assert.deepEqual(errors,[],tag+' runtime errors');
  console.log(tag+' complete opening flow passed');
  await page.close();
 }
}finally{await browser.close();server.close();}
