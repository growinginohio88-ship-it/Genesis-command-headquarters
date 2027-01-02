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
 for(const [w,h,era] of [[320,568,'ancient'],[360,780,'ancient'],[360,780,'bronze'],[360,780,'iron'],[780,360,'medieval'],[430,932,'future'],[780,360,'modern'],[1024,600,'industrial'],[1440,900,'renaissance']].filter(x=>!process.argv[2]||process.argv[2].split(',').includes(x[2]))){
  const tag=w+'x'+h+'-'+era;
  const page=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&m.text().includes('failed to render'))errors.push(m.text());});
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:'opening-screens/'+tag+'-1-title.png'});
  await page.locator('#stage [data-open="panel-new"]').click();
  await page.locator('#era-tiles button').nth(['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'].indexOf(era)).click();
  await page.locator('summary').filter({hasText:/^ADVANCED OPTIONS/}).click();
  if(era==='ancient')await page.locator('#density-seg [data-density="Low"]').click();
  else assert.equal(await page.locator('#placement-seg [data-placement="Realistic"]').getAttribute('aria-pressed'),'true');
  await page.screenshot({path:'opening-screens/'+tag+'-2-options.png'});
  await page.locator('#setup-next').click();
  await page.locator('#people-grid .people').first().click();
  await page.screenshot({path:'opening-screens/'+tag+'-3-nation.png'});
  await page.locator('#people-next').click();
  // only Ancient settles a homeland; every later era begins inside its nation's real borders
  if(era==='ancient'){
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
  }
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
  const advisor=page.locator('.modal:has(.hoe-advisor-choice)');
  await advisor.waitFor({state:'visible'});
  const body=advisor.locator('img');
  await body.evaluate(img=>img.decode());
  const expected=await page.evaluate(async()=>{const {advisorAsset}=await import('./src/ui/advisor.js');return advisorAsset(window.__ui.player(),'body');});
  assert.equal(await body.getAttribute('data-advisor-source'),expected);
  assert.equal(await body.getAttribute('data-failed'),null,'dedicated advisor image must not fall back');
  const actualSrc=await body.getAttribute('src');
  assert.ok(actualSrc===expected||actualSrc.startsWith('data:image/png;base64,'),'portrait must be original or cleaned PNG');
  if(actualSrc!==expected)assert.equal(await body.getAttribute('data-cleaned'),'1');
  assert.equal(await body.evaluate(img=>img.naturalWidth),512);
  await page.screenshot({path:'opening-screens/'+tag+'-advisor-welcome.png'});
  if(era==='ancient'){
    await advisor.getByRole('button',{name:'FULL GUIDANCE',exact:true}).click();
    const card=page.locator('.hoe-advisor');await card.waitFor({state:'visible'});
    await card.locator('img').evaluate(img=>img.decode());
    assert.equal(await card.locator('img').evaluate(img=>img.naturalWidth),256);
    assert.match(await card.innerText(),/STEP 1 \/ 12/);
    await page.screenshot({path:'opening-screens/'+tag+'-advisor-guided.png'});
    await card.getByRole('button',{name:'SKIP',exact:true}).click();
    assert.match(await card.innerText(),/STEP 4 \/ 12/);
    await card.getByRole('button',{name:'END GUIDE',exact:true}).click();
    assert.equal(await card.count(),0);
  }else await advisor.getByRole('button',{name:'OFF',exact:true}).click();
  assert.equal(await page.locator('.coach').count(),0);
  assert.equal(await page.evaluate(()=>window.__ui.st.turn),0);
  assert.equal(await page.locator('#t-play').isVisible(),true);
  await page.screenshot({path:'opening-screens/'+tag+'-6-turn-zero.png'});
  // RC09: actual toolbar order, flyout dismissal and era-specific heading.
  // The guide may leave a page open; the toolbar belongs to the map.
  await page.evaluate(()=>window.__ui.closeSheet());
  const reportButton=page.locator('#campaign-reports');
  const toolbarOrder=await page.locator('.campaign-shortcuts').evaluate(e=>Array.from(e.children).map(x=>x.id));
  assert.equal(toolbarOrder.indexOf('campaign-reports'),toolbarOrder.indexOf('campaign-news')+1);
  await reportButton.click();const reportFlyout=page.getByRole('dialog',{name:'Battle reports',exact:true});
  await reportFlyout.waitFor({state:'visible'});assert.equal(await reportButton.getAttribute('aria-expanded'),'true');
  await page.screenshot({path:'opening-screens/'+tag+'-rc09-reports.png'});
  await reportFlyout.getByRole('button',{name:'Close battle reports',exact:true}).click();
  assert.equal(await reportButton.getAttribute('aria-expanded'),'false');
  await page.evaluate(()=>window.__ui.modal('Declaration preview','Header presentation only','<p class="note">Preview</p>',[['CLOSE',null]],{informational:true}));
  const headerPreview=page.getByRole('dialog',{name:'Declaration preview',exact:true});
  assert.equal(await headerPreview.locator('.rc09-popup-header').getAttribute('data-era'),era);
  await page.screenshot({path:'opening-screens/'+tag+'-rc09-header.png'});
  await headerPreview.getByRole('button',{name:'CLOSE',exact:true}).click();
  // U03 uses the native page selector on crowded rails. Exercise the visible control,
  // never force-click a hidden button or bypass the UI via internal state.
  const chooseTab=async key=>{
    const dropdown=page.locator('#sheet-page');
    if(await dropdown.isVisible()){
      await dropdown.selectOption(key);
      assert.equal(await dropdown.inputValue(),key);
    }else await page.locator('#sheet-tabs [data-tab="'+key+'"]').click();
    assert.equal(await page.locator('#sheet-tabs [data-tab="'+key+'"]').getAttribute('aria-pressed'),'true');
  };
  // RC-03: every era, both supported compact and tablet landscape widths.
  // Navigate with visible rail and section selectors, not hidden button clicks.
  const revealSection=async selector=>{
    const target=page.locator(selector).first();
    await target.waitFor({state:'attached'});
    const index=await target.evaluate(e=>{const p=e.closest('.fit-part');return p?[...p.parentElement.children].indexOf(p):-1;});
    const select=page.locator('#sheet-chips select');
    if(index>=0&&await select.isVisible())await select.selectOption(String(index));
    await target.waitFor({state:'visible'});
    return target;
  };
  const noSideways=async name=>{
    const broken=await page.evaluate(()=>[...document.querySelectorAll('#sheet-b,#sheet-tabs,#sheet-chips,.fit-flow,.phase6-tree-scroll,.gg-list')].filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+3).map(e=>({name:e.id||e.className,width:e.clientWidth,content:e.scrollWidth})));
    assert.deepEqual(broken,[],tag+' '+name+' horizontal overflow '+JSON.stringify(broken));
    assert.equal(await page.locator('#sheet-pager,#sheet-foot').count(),0);
  };
  for(const [lw,lh] of [[780,360],[1024,600]]){
    await page.setViewportSize({width:lw,height:lh});
    await page.locator('[data-nav="realm"]').click();
    await page.locator('.ov-tile[data-a="stability-ledger"]').click();
    await page.locator('.sy-at').waitFor({state:'visible'});
    assert.equal((await page.locator('#sheet-title').textContent()).replaceAll('Λ','A').toLowerCase(),'stability ledger'); // the Bronze Age carves its A as Λ
    await noSideways('stability ledger '+lw);
    await (await revealSection('[data-sub="stability"]')).click();
    const expand=await revealSection('details[data-rc03-expand="stability"] summary');
    if(!await expand.evaluate(e=>e.parentElement.open))await expand.click();
    assert.equal(await expand.evaluate(e=>e.parentElement.open),true);
    await noSideways('Stability+ '+lw);
    await chooseTab('overview');
    for(const metric of ['legacy','people','research','corruption']){
      await page.locator('.ov-tile[data-metric="'+metric+'"]').click();
      await page.locator('.modal .card h2').last().waitFor({state:'visible'});
      assert.match(await page.locator('.modal .card h2').last().textContent(),/L.DGER/i);
      await page.locator('.modal button').filter({hasText:/^CLOSE$/}).last().click();
      assert.equal(await page.locator('.ov-tiles').isVisible(),true);
    }
    await chooseTab('council');
    await page.locator('.cc-room [data-a="council-briefing"]').click();
    await page.getByRole('dialog',{name:'Council Briefing'}).waitFor({state:'visible'});
    await page.getByRole('dialog',{name:'Council Briefing'}).getByRole('button',{name:'CLOSE',exact:true}).click();
    await noSideways('council '+lw);
    await chooseTab('laws');
    // Few categories are tabs, many are a dropdown.
    const few=page.locator('[data-a="law-category"][data-kind="laws"]'),many=page.locator('[data-policy-category="laws"]');
    if(await many.count()){const laws=await revealSection('[data-policy-category="laws"]');await laws.selectOption({index:1});assert.equal(await laws.locator('option:checked').count(),1);}
    else if(await few.count()){await few.nth(1).click();assert.equal(await few.nth(1).getAttribute('aria-pressed'),'true');}
    await noSideways('laws '+lw);
    await page.locator('[data-nav="economy"]').click();await chooseTab('taxes');
    const taxes=await revealSection('details[data-rc03-expand="taxes"] summary');
    if(!await taxes.evaluate(e=>e.parentElement.open))await taxes.click();assert.equal(await taxes.evaluate(e=>e.parentElement.open),true);
    await noSideways('Taxes+ '+lw);
    await chooseTab('balance');
    await page.locator('[data-a="treasury-popup"][data-section="taxes"]').click();
    const taxDialog=page.getByRole('dialog',{name:'Taxes and Exemptions',exact:true});
    await taxDialog.waitFor({state:'visible'});await taxDialog.locator('summary').filter({hasText:'Exemptions and treasury rules'}).click();
    await taxDialog.getByText('EXEMPTIONS',{exact:true}).waitFor({state:'visible'});
    await page.screenshot({path:'opening-screens/'+tag+'-rc06-tax-'+lw+'.png'});
    await taxDialog.getByRole('button',{name:'CLOSE',exact:true}).click();
    await chooseTab('spending');
    assert.ok(await page.locator('.rc06-spending details').count()>0);
    await page.locator('[data-a="treasury-popup"][data-section="loans"]').click();
    const loanDialog=page.getByRole('dialog',{name:'Loans',exact:true});await loanDialog.waitFor({state:'visible'});
    assert.equal(await loanDialog.locator('[data-treasury-rate]').count(),0);
    await page.screenshot({path:'opening-screens/'+tag+'-rc06-loans-'+lw+'.png'});
    await loanDialog.getByRole('button',{name:'CLOSE',exact:true}).click();
    await chooseTab('trade');
    await page.getByRole('button',{name:'SET UP NEW TRADE ROUTE',exact:true}).click();
    assert.equal(await page.evaluate(()=>window.__ui.panel),'diplomacy');
    assert.equal(await page.evaluate(()=>window.__ui.tab.diplomacy),'trade');
    await page.locator('[data-nav="research"]').click();
    const branch=page.locator('[data-tech-branch]');await branch.waitFor({state:'visible'});
    if(await branch.locator('option').count()>1)await branch.selectOption({index:1});
    assert.ok(await page.locator('.rc03-tech-branch:visible .phase6-tech-node').count()>0);
    await noSideways('research '+lw);
    assert.ok(await page.locator('.tc:visible[data-tech-status]').count()>0);
    await page.locator('#sheet-help').click(); // the colour key lives behind the ? of the title bar
    for(const key of ['known','open','needed','locked'])assert.equal(await page.locator('.rc06-tech-key [data-state="'+key+'"]').count(),1);
    await page.locator('.modal').getByRole('button',{name:'CLOSE',exact:true}).click();
    await page.screenshot({path:'opening-screens/'+tag+'-rc06-research-'+lw+'.png'});
    await page.screenshot({path:'opening-screens/'+tag+'-rc03-'+lw+'-research.png'});
    await page.locator('#sheet-x').click();
  }
  await page.setViewportSize({width:w,height:h});
    // Actual gameplay panels, not just the title and starting flow.
  assert.equal(await page.locator('.time .tbtn').count(),4);
  const buttons=await page.locator('.time .tbtn').evaluateAll(es=>es.map(e=>{const b=e.getBoundingClientRect();return {w:b.width,h:b.height,y:b.top}}));
  assert.ok(buttons.every(b=>Math.abs(b.w-buttons[0].w)<=2&&Math.abs(b.h-buttons[0].h)<=2&&Math.abs(b.y-buttons[0].y)<=2),tag+' turn controls misaligned: '+JSON.stringify(buttons));
  const cap=await page.evaluate(()=>window.__ui.player().capitalId);
  await page.locator('[data-nav="cities"]').click();
  await page.locator('#sheet-b [data-a="city-manage-quick"][data-t="'+cap+'"]').click();
  const tabs=page.locator('#sheet-tabs .ctabs button');
  await tabs.first().waitFor({state:'visible'});
  assert.deepEqual(await tabs.allTextContents(),['BUILD','GARRISON','EXPAND']);
  const tabBoxes=await tabs.evaluateAll(es=>es.map(e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height}}));
  assert.ok(tabBoxes.every(b=>Math.abs(b.w-tabBoxes[0].w)<=2)&&(tabBoxes.every(b=>Math.abs(b.y-tabBoxes[0].y)<=2)||tabBoxes.every(b=>Math.abs(b.x-tabBoxes[0].x)<=2)),tag+' city tabs: '+JSON.stringify(tabBoxes));
  assert.equal(await tabs.first().getAttribute('class'),'on');
  await page.screenshot({path:'opening-screens/'+tag+'-city-build.png'});
  await tabs.filter({hasText:/^GARRISON$/}).click();
  assert.equal(await tabs.nth(1).getAttribute('class'),'on');
  await page.screenshot({path:'opening-screens/'+tag+'-city-garrison.png'});
  await tabs.filter({hasText:/^EXPAND$/}).click();
  assert.equal(await tabs.nth(2).getAttribute('class'),'on');
  await page.screenshot({path:'opening-screens/'+tag+'-city-expand.png'});
  await tabs.filter({hasText:/^BUILD$/}).click();
  await page.locator('#sheet-b [data-a="automation-management"]').click();
  const automation=page.locator('.modal').filter({has:page.locator('[data-am="bulk-on"]')});
  assert.ok(await automation.isVisible());assert.ok(await automation.locator('[data-am="bulk-off"]').isVisible());
  await automation.getByRole('button',{name:'CLOSE',exact:true}).click();
  await page.locator('#sheet-x').click();
  await page.locator('[data-nav="military"]').click();
  await chooseTab('army');
  assert.equal(await page.locator('#sheet-b [data-a="open-armory"]').count(),1);
  assert.ok(await page.locator('.phase6-army-row').first().isVisible());
  const armyCells=await page.locator('.phase6-army-row').first().evaluate(e=>Array.from(e.children).filter(c=>c.getBoundingClientRect().width>0).map(c=>{const b=c.getBoundingClientRect();return {x:b.x,right:b.right,center:b.y+b.height/2}}));
  assert.ok(armyCells.every((b,i)=>i===0||b.x>=armyCells[i-1].right-2),tag+' army columns overlap: '+JSON.stringify(armyCells));
  assert.ok(armyCells.every(b=>Math.abs(b.center-armyCells[0].center)<=3),tag+' army columns misaligned: '+JSON.stringify(armyCells));
  assert.equal(await page.locator('#sheet-tabs [data-tab="fleet"]').count(),era==='ancient'?0:1);
  // Industrial may begin before Aviation; verify the actual researched capability, not era alone.
  const canShowAir=await page.evaluate(async()=>{
    const {UNIT_BY_ID}=await import('./src/data/rules.js'),{st,s}=window.__ui;
    return st.research[s.playerId].known.includes('aviation')||Object.values(st.armies).some(a=>a.owner===s.playerId&&Object.keys(a.units||{}).some(id=>UNIT_BY_ID[id]?.air));
  });
  assert.equal(await page.locator('#sheet-tabs [data-tab="air"]').count(),Number(canShowAir));
  if(era==='ancient')assert.equal(canShowAir,false);
  await page.screenshot({path:'opening-screens/'+tag+'-military.png'});
  // RC08: a real Command page, not duplicated order buttons. Rename via visible input.
  const armyLink=page.locator('.phase6-army-row [data-a="army"]').first();
  const armyId=await armyLink.getAttribute('data-id');
  await armyLink.click();
  await page.locator('.rc08-organization').waitFor({state:'visible'});
  assert.equal(await page.locator('#sheet-tabs [data-tab="cmd"],#sheet-tabs [data-tab="orders"]').count(),0);
  assert.equal(await page.locator('#sheet-b [data-a="target"],#sheet-b [data-a="bombard-pick"]').count(),0);
  await noSideways('RC08 command');
  const rename=page.locator('.ab-name [data-a="rename"]');
  await rename.click();
  const input=page.getByRole('dialog',{name:'Rename',exact:true}).getByRole('textbox',{name:'New name'});
  await input.waitFor({state:'visible'});
  assert.equal(await input.evaluate(e=>document.activeElement===e),true);
  const style=await input.evaluate(e=>({text:getComputedStyle(e).webkitTextFillColor,back:getComputedStyle(e).backgroundColor,caret:getComputedStyle(e).caretColor}));
  assert.notEqual(style.text,style.back);assert.notEqual(style.caret,style.back);
  const newName='RC08 Guard '+era;await input.fill(newName);await page.screenshot({path:'opening-screens/'+tag+'-rc08-rename.png'});await input.press('Enter');
  assert.equal(await page.evaluate(id=>window.__ui.st.armies[id].name,armyId),newName);
  const pencilBox=await page.locator('.ab-name').evaluate(e=>{const a=e.querySelector('b').getBoundingClientRect(),b=e.querySelector('button').getBoundingClientRect();return {a:a.top,aBottom:a.bottom,b:b.top,bBottom:b.bottom,right:a.right,left:b.left};});
  assert.ok(pencilBox.b<pencilBox.aBottom&&pencilBox.bBottom>pencilBox.a&&pencilBox.left>=pencilBox.right-2);
  const disband=page.locator('.rc08-disband');await disband.scrollIntoViewIfNeeded();assert.ok(await disband.evaluate(e=>{const b=e.getBoundingClientRect();return b.width>=44&&b.height>=44;}));
  await disband.click();await page.getByRole('dialog',{name:'Disband '+newName+'?',exact:true}).getByRole('button',{name:'CANCEL',exact:true}).click();
  assert.equal(await page.evaluate(id=>!!window.__ui.st.armies[id],armyId),true);
  await page.screenshot({path:'opening-screens/'+tag+'-rc08-command.png'});
  await page.locator('.rc08-map-link [data-a="army-view"]').click();
  await page.locator('.mc-overlay .mc-bar').waitFor({state:'visible'});
  await page.locator('[data-mc="more-orders"]').click();
  const mapOrders=page.getByRole('dialog',{name:'Map orders',exact:true});await mapOrders.waitFor({state:'visible'});await mapOrders.getByRole('button',{name:'CLOSE',exact:true}).click();
  // A menu opening must immediately clear the selected force controls.
  await page.locator('#campaign-menu').click();assert.equal(await page.locator('.mc-overlay').isVisible(),false);await page.locator('#campaign-menu').click();
  await page.locator('[data-nav="military"]').click();assert.equal(await page.evaluate(()=>window.__ui.tab.military),'operations');await chooseTab('army');
  await page.locator('#sheet-b [data-a="open-armory"]').click();
  const armory=page.locator('#sheet-b');
  assert.equal(await page.evaluate(()=>window.__ui.panel),'armory');
  assert.ok(await armory.isVisible());
  assert.match(await armory.textContent(),/weapons: |rearm/i);
  assert.ok(!(await armory.innerText()).includes('<svg'));
  await page.locator('#sheet-x').click();
  for(const nav of ['research','diplomacy']){
    await page.locator('[data-nav="'+nav+'"]').click();
    assert.ok(!(await page.locator('#sheet-b').innerText()).includes('This panel could not be shown'));
    await page.screenshot({path:'opening-screens/'+tag+'-'+nav+'.png'});
    await page.locator('#sheet-x').click();
  }
  // RC-05 Faith navigation, genuine visible controls. No campaign changes.
  await page.locator('[data-nav="realm"]').click();await chooseTab('faith');
  const faithText=await page.locator('.rc05-faith-page').innerText();
  assert.ok(faithText.indexOf('FAITH STATUS')>=0&&faithText.indexOf('IDEOLOGY INFORMATION')>faithText.indexOf('FAITH STATUS')&&faithText.indexOf('FAITHS OF THE WORLD')>faithText.indexOf('IDEOLOGY INFORMATION'));
  await page.screenshot({path:'opening-screens/'+tag+'-rc05-faith.png'});
  if(await page.locator('[data-a="faith-convert"]').count()){
    await page.locator('[data-a="faith-convert"]').click();
    const conversion=page.getByRole('dialog',{name:'Convert',exact:true});await conversion.waitFor({state:'visible'});
    await page.screenshot({path:'opening-screens/'+tag+'-rc05-convert.png'});
    await conversion.getByRole('button',{name:'CLOSE',exact:true}).click();
    await page.locator('[data-sub="monasteries"]').click();assert.equal((await page.locator('#sheet-title').textContent()).replaceAll('Λ','A').toLowerCase(),'monasteries');
    assert.equal(await page.locator('.rc05-faith-page').getByText('FAITHS OF THE WORLD',{exact:false}).count(),0);
    await page.screenshot({path:'opening-screens/'+tag+'-rc05-monasteries.png'});
    await page.locator('[data-sub="faith"]').click();
  }
  await page.locator('#sheet-x').click();
    if (era==='future') {
    // Explicit UI fixture only: construct the already-tested orbital edge state.
    // The separate G07 campaigns never inject stock, technology, colonies or war.
    const fixture=await page.evaluate(()=>{
      const s=window.__ui.s,id=s.playerId;
      const enemy=Object.values(s.state.civilizations).find(c=>c.alive&&!c.isPlayer&&!c.isTribe).id;
      s.commitImmediate(d=>{
        d.resources[id].gold=20000;d.resources[id].stone=10000;
        d.research[id].known=[...new Set([...d.research[id].known,'orbital_mechanics','lunar_industry','fusion_drive','void_dreadnoughts','terraforming'])];
        d.diplomacy[[id,enemy].sort().join('|')]={status:'war'};
        const col=(body,units={})=>({body,level:3,arriveTurn:0,units});
        d.space={...d.space,[id]:{colonies:[col('moon',{void_dreadnought:2}),col('mars')],done:[]},[enemy]:{colonies:[col('venus')],done:[]}};
      });
      return {id,enemy};
    });
    await page.locator('#hud-flag').click();
    await chooseTab('colonies');
    await page.locator('[data-a="frontier-desk"][data-desk="outposts"]').click();
    await page.waitForTimeout(300);await page.evaluate(()=>{const d=[...document.querySelectorAll('#sheet-b details')].find(d=>/^ORBITAL OPERATIONS$/.test(d.querySelector('summary')?.textContent.trim()));if(d)window.__ui.fit?.reveal(d);});
    const ops=page.locator('#sheet-b details').filter({has:page.locator('summary').filter({hasText:/^ORBITAL OPERATIONS$/})});
    assert.ok(await ops.first().isVisible(), 'Orbital operations must appear for legal stationed craft');
    await ops.first().locator('summary').click();
    const transfer=ops.first().getByRole('button',{name:'TRANSFER',exact:true});
    const assault=ops.first().getByRole('button',{name:'ASSAULT',exact:true});
    assert.ok(await transfer.isVisible());assert.ok(await assault.isVisible());
    await page.screenshot({path:'opening-screens/'+tag+'-orbital-operations.png'});
    await page.locator('[data-desk="destinations"]').click();await page.getByText('MERCURY POLAR BASE',{exact:true}).waitFor({state:'visible'});await page.screenshot({path:'opening-screens/'+tag+'-rc05-destinations.png'});
    await page.locator('[data-desk="projects"]').click();await page.getByText('DEEP SPACE RELAY',{exact:true}).waitFor({state:'visible'});await page.screenshot({path:'opening-screens/'+tag+'-rc05-megaprojects.png'});
    // the order itself is covered by tests/galactic_ops.test.mjs
    await page.locator('#sheet-x').click();
  }
  if (era === 'future' || (w === 780 && h === 360)) {
    await page.evaluate(async () => {
      const {growTalent,releaseFromPost} = await import('./src/sim/great_people.js');
      const session = window.__ui.s;
      session.commitImmediate(draft => {
        draft.resources[session.playerId].influence = 2000;
        for (let step = 0; step < 24; step++) growTalent(draft, session.playerId, 5);
        // Make a real vacant city post so the current appointment UI can be exercised.
        const capital=draft.territories[draft.civilizations[session.playerId].capitalId];
        const governor=draft.greatPeople[capital?.governorId];
        if(governor)releaseFromPost(draft,governor);
      });
    });
    await page.locator('#hud-flag').click();
    await chooseTab('people');
    await page.locator('#sheet-b .gpp-list').first().waitFor();
    const manage = page.locator('#sheet-b details.phase102-person').first();
    if (!(await manage.evaluate(d=>d.open))) await manage.locator('summary').click();
    assert.ok(await manage.locator('[data-a="rename"]').isVisible());
    assert.ok(await manage.locator('[data-a="gp-position"][data-role="clergy"]').isVisible());
    const governorButton=manage.locator('[data-a="gp-position"][data-role="governor"]');
    const gpId=await governorButton.getAttribute('data-gp');
    const eligible=await page.evaluate(id=>{
      const ui=window.__ui, st=ui.st, pid=ui.s.playerId;
      return Object.values(st.territories).filter(t=>t.owner===pid&&!t.governorId&&st.cities[t.id]&&!st.cities[t.id].ruins&&ui.probe({type:'assign_gp',gpId:id,role:'governor',targetId:t.id})===true).map(t=>t.id).sort();
    },gpId);
    assert.ok(eligible.length>0,'fixture must have an eligible vacant governor post');
    await governorButton.click();
    const picker = page.locator('.centered-chooser');
    await picker.waitFor({state:'visible'});
    assert.deepEqual((await picker.locator('.chooser-options button').evaluateAll(bs=>bs.map(b=>b.dataset.id))).sort(),eligible);
    const target=picker.locator('.chooser-options button').last();
    const territory=await target.textContent(), targetId=await target.getAttribute('data-id');
    await picker.getByRole('searchbox').fill(territory);
    await picker.locator('.chooser-options button').filter({hasText:territory}).first().waitFor({state:'visible'});
    await picker.locator('.chooser-options button[data-id="'+targetId+'"]').click();
    // Phase 10.2 appointments are immediate transactions, not End Turn orders.
    const appointment=await page.evaluate(({gpId,targetId})=>{
      const session=window.__ui.s, state=session.state, person=state.greatPeople[gpId];
      return {governor:state.territories[targetId]?.governorId,role:person?.role,assignment:person?.assignment,
        queued:session.pending.some(o=>o.type==='assign_gp'&&o.gpId===gpId)};
    },{gpId,targetId});
    assert.deepEqual(appointment,{governor:gpId,role:'governor',assignment:targetId,queued:false},
      'real UI must immediately appoint the selected governor and update both links');

    // Candidates stand on their own page of one long list.
    await page.locator('#sheet-b [data-a="people-view"][data-view="pool"]').click();
    const recruit = page.locator('#sheet-b .gpp-cand [data-a="order"]:enabled').filter({hasText:/^CALL (?:✶|· FREE)/}).first();
    const serial = JSON.parse(await recruit.getAttribute('data-o')).candidate;
    await recruit.click();
    // Orders are carried out when they are given: the candidate leaves the pool at once.
    assert.ok(await page.evaluate(id => { const {st, s} = window.__ui; return !st.talent[s.playerId].pool.some(c => (c.serial ?? c.id) === id); }, serial), 'the recruited candidate must have left the pool');
    const sheet = await page.locator('#sheet-b').evaluate(e => ({scroll:e.scrollWidth, width:e.clientWidth}));
    assert.ok(sheet.scroll <= sheet.width + 2, 'court overflows mobile sheet: '+JSON.stringify(sheet));
    await page.screenshot({path:'opening-screens/'+tag+'-7-great-people.png'});
    await page.locator('#sheet-help').click();
    const peopleHelp=page.locator('.modal[role="presentation"],.modal').filter({has:page.getByRole('heading',{name:'Great people',exact:true})});
    assert.match(await peopleHelp.innerText(),/How fast new people appear/);
    await peopleHelp.getByRole('button',{name:'CLOSE',exact:true}).click();
    await chooseTab('council');
    await page.locator('#sheet-help').click();
    const councilHelp=page.locator('.modal').filter({has:page.locator('.help-body')});
    assert.match(await councilHelp.innerText(),/What each seat does/);
    await councilHelp.getByRole('button',{name:'CLOSE',exact:true}).click();
    const council = await page.evaluate(async () => {
      const { councilNameFor, councilSeatTitle, governmentSeats } = await import('./src/sim/government_councils.js');
      const { COUNCIL_SEATS, isSeatUnlocked } = await import('./src/sim/council.js');
      const {st, s} = window.__ui;
      const seats=[...COUNCIL_SEATS,...governmentSeats(st.civilizations[s.playerId].government)];
      return { name: councilNameFor(st, s.playerId), seats: seats.filter(seat=>isSeatUnlocked(st,s.playerId,seat)).map(seat=>({id:seat.id,title:councilSeatTitle(st,s.playerId,seat.id)})) };
    });
    const normalizeTitle = value=>value.replace(/\u00ad/g,'').replace(/\s+/g,' ').trim().toUpperCase();
    assert.ok(normalizeTitle(await page.locator('#sheet-b').innerText()).includes(normalizeTitle(council.name)));
    const rendered = await page.locator('#sheet-b .cc-room .cc-seat:not(.ruler)').evaluateAll(chairs=>chairs.map(chair=>({id:chair.dataset.seat,action:chair.dataset.a,title:chair.querySelector('.cc-name')?.textContent})));
    assert.ok(council.seats.length>0,'At least one standard or government-specific office should be unlocked');
    assert.deepEqual(rendered.map(x=>x.id).sort(),council.seats.map(x=>x.id).sort(),'Council must render exactly its unlocked offices, no locked or duplicate seats');
    for(const seat of council.seats){
      const card=page.locator('#sheet-b .cc-room .cc-seat[data-seat="'+seat.id+'"]');
      assert.ok(await card.isVisible(),'Council office not visible: '+seat.id);
      assert.equal(normalizeTitle(rendered.find(x=>x.id===seat.id).title),normalizeTitle(seat.title),'Incorrect council office title: '+seat.id);
      assert.ok((await card.getAttribute('aria-label')).startsWith(seat.title+':'),'Chair must say whose office it is: '+seat.id);
      assert.equal(rendered.find(x=>x.id===seat.id).action,'council-seat','A vacant chair must open the appointment list: '+seat.id);
    }
    // Laws, the ledger and the Economy pages are walked in tests/map/phase1_6_browser_acceptance.mjs.
    await chooseTab('laws');
    assert.ok(await page.locator('#sheet-b [data-policy-category="laws"]').count()>0,'laws must have a native category selector');
    await chooseTab('council');
    await page.screenshot({path:'opening-screens/'+tag+'-8-council.png'});
    await page.evaluate(() => window.__ui.s.commitImmediate(st => {
      for (const turn of [25, 50, 75]) st.newsLog.push({turn, kind:'era', importance:3, text:'Court archive '+turn, civIds:[st.playerCivilizationId]});
    }));
    await page.evaluate(()=>window.__ui.closeSheet());
    await page.locator('#campaign-menu').click();
    await page.locator('[data-menu-action="history"]').click();
    const older = page.locator('[data-history-group="1"]');
    assert.equal(await older.locator('.item').count(), 0);
    await page.waitForTimeout(300);await page.evaluate(()=>window.__ui.fit?.reveal(document.querySelector('[data-history-group="1"]')));
    await older.locator('summary').click();
    await older.getByText('Court archive 25', {exact:true}).waitFor();


  }
  assert.deepEqual(errors,[],tag+' runtime errors');
  console.log(tag+' complete opening flow passed');
  await page.close();
 }
}finally{await browser.close();server.close();}
