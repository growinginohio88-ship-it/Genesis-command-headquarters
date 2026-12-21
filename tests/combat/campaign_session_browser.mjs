import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const matrix={ancient:['land','naval','siege'],bronze:['land','naval','siege'],iron:['land','naval','siege'],medieval:['land','naval','siege'],renaissance:['land','naval','siege'],industrial:['land','naval','siege','air','trench'],modern:['land','naval','siege','air','trench'],future:['land','naval','siege','air','trench','orbital']};
const server=spawn('python3',['-m','http.server','8766','--bind','127.0.0.1','--directory','honor-of-empires/web'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,1000));
const browser=await chromium.launch({headless:true});
let passed=0;const failures=[];
try{
 await mkdir('battle-lab-evidence/session',{recursive:true});
 for(const [width,height] of [[780,360],[360,780]]){
  const page=await browser.newPage({viewport:{width,height}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8766/battle-lab.html');await page.locator('#blue .unitrow').first().waitFor();
  for(const [era,domains] of Object.entries(matrix)){
   await page.locator('#era').selectOption(era);
   const enabled=await page.locator('#domain option:not([disabled])').evaluateAll(xs=>xs.map(x=>x.value));
   assert.deepEqual(enabled.sort(),domains.slice().sort(),era+' unlock controls');
   for(const domain of domains){
    const label=era+'-'+domain+'-'+width+'x'+height;
    try{
     const before=await page.evaluate(async({era,domain})=>{
      const [{GameUI},{createBattleLab,stepBattleLab},{createSystems},{GameCore},{Session},{compareOrders}]=await Promise.all([
       import('/src/ui/game_ui.js'),import('/src/lab/battle_lab_model.js'),import('/src/sim/systems.js'),import('/src/core/game_core_shell.js'),import('/src/sim/session.js'),import('/src/sim/orders.js')]);
      const game=document.getElementById('game');game.querySelectorAll('.modal').forEach(m=>m.remove());
      const lab=createBattleLab({era,domain,seed:214}),s=lab.state;
      if(domain==='air'||domain==='orbital'){stepBattleLab(lab);s.meta.lastCommittedTurn=s.turn;}
      if(domain==='siege'){s.cities[lab.target].siege={by:lab.playerId,turns:0,walled:true};s.cities[lab.target].wallHp=100;s.cities[lab.target].foodStore=100;}
      const session=new Session(new GameCore({initialState:s,systems:createSystems(),compareOrders}));
      const u=Object.create(GameUI.prototype);u.root=game;game.dataset.era=era;u.tab={};u.prefs={motion:false,sfx:false,cinematics:false};u.s=session;
      // Only shell services are adapted: combat controls, transaction, state, and report rendering are production.
      u.setPlay=()=>{};u.toast=(message,error)=>{window.lastToast={message,error};};u.refresh=()=>{};u.afterModal=()=>{};u.$=id=>game.querySelector('#'+id);u.map={animateTo(){}};
      const reports=()=>domain==='air'?session.state.airBattleReports:session.state.orbitalBattleReports;
      const open=()=>{game.querySelectorAll('.modal').forEach(m=>m.remove());if(domain==='air'||domain==='orbital'){const b=document.createElement('button');b.dataset.a='domain-report';b.dataset.domain=domain;b.dataset.idx='0';u.onSheetClick({target:b});}else if(domain==='siege')u.openSiegeDeck(lab.target);else u.openEngagementModal(lab.key);};
      const snapshot=()=>({turn:session.state.turn,calendar:session.state.calendar,research:session.state.research,pending:session.pending,round:domain==='air'||domain==='orbital'?(reports().at(-1)?.round||1):domain==='siege'?session.state.cities[lab.target].siege?.turns??session.state.battleReports.at(-1)?.durationTurns:session.state.activeEngagements[lab.key]?.rounds??session.state.battleReports.at(-1)?.durationTurns});
      window.recoveryTest={session,open,snapshot};window.lastToast=null;open();return snapshot();
     },{era,domain});
     const deck=page.locator('.hoe-combat-deck:visible');assert.equal(await deck.count(),1,label+' initial deck');
     const box=await deck.boundingBox();assert.ok(box&&box.x>=-1&&box.y>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,label+' deck bounds');
     if(['land','naval','trench'].includes(domain)){
      const text=await deck.locator('.eng-side-head b,.eng-force-meta b,.eng-condition b,.deck-unit b').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,color:getComputedStyle(n).color})));
      assert.ok(text.length>0);
      for(const t of text){const rgb=t.color.match(/[\d.]+/g).slice(0,3).map(Number);assert.ok(rgb.reduce((a,b)=>a+b,0)/3>=175,label+' low-contrast statistic '+JSON.stringify(t));}
      if(width===360){
       const labels=await deck.locator('.deck-footer .act span').evaluateAll(nodes=>nodes.map(n=>({text:n.textContent,wordBreak:getComputedStyle(n).wordBreak,wrap:getComputedStyle(n).overflowWrap,width:n.clientWidth,scroll:n.scrollWidth})));
       for(const l of labels){assert.equal(l.wordBreak,'normal',label+' split word');assert.equal(l.wrap,'normal',label+' broken word');assert.ok(l.scroll<=l.width+2,label+' footer label overflow '+JSON.stringify(l));}
      }
     }
     const selector=domain==='air'||domain==='orbital'?'[data-report-advance]':domain==='siege'?'[data-siege-next]':'[data-engage-advance]';
     if(domain==='air'||domain==='orbital'){
      await page.locator('[data-report-orders]:visible').first().click();
      assert.ok(await page.locator('[data-domain-order]:visible').count(),label+' orders');
      await page.locator('.deck-drawer [data-report-orders]:visible').click();
     }else if(domain!=='siege'){
      await page.locator('[data-engage-visual="symbols"]').click();
      await page.locator('[data-deck-panel="orders"]').click();
      assert.ok(await page.locator('[data-deck-pane="orders"]:visible').count(),label+' tactics');
      await page.locator('[data-deck-panel="close"]:visible').click();
     }
     await page.locator(selector+':visible').click();
     const after=await page.evaluate(()=>({state:window.recoveryTest.snapshot(),toast:window.lastToast}));
     assert.equal(after.toast?.error,false,label+' '+JSON.stringify(after.toast));
     assert.equal(after.state.turn,before.turn,label+' world turn');
     assert.deepEqual(after.state.calendar,before.calendar,label+' calendar');
     assert.deepEqual(after.state.research,before.research,label+' research');
     assert.deepEqual(after.state.pending,before.pending,label+' queued orders');
     assert.equal(after.state.round,before.round+1,label+' selected battle round');
     // Close and reopen the actual air/orbital report to verify it remains responsive.
     if(domain==='air'||domain==='orbital'){
      await page.locator('[data-report-close]:visible').last().click();
      assert.equal(await page.locator('.hoe-combat-deck:visible').count(),0,label+' close');
      await page.evaluate(()=>window.recoveryTest.open());
      await page.locator('[data-report-orders]:visible').first().click();
      await page.locator('.deck-drawer [data-report-orders]:visible').click();
     }
     // Replay is a rendering action only; the entire committed campaign must remain byte-equivalent.
     const replay=page.locator('[data-report-replay]:visible:not([disabled]),[data-engage-replay]:visible:not([disabled])');
     if(await replay.count()){
      const frozen=await page.evaluate(()=>JSON.stringify(window.recoveryTest.session.state));
      await replay.first().click();
      assert.equal(await page.evaluate(()=>JSON.stringify(window.recoveryTest.session.state)),frozen,label+' replay mutated campaign');
     }
     const next=page.locator(selector+':visible:not([disabled])');
     if(await next.count()){
      const first=await page.evaluate(()=>window.recoveryTest.snapshot());
      await next.first().click();
      const second=await page.evaluate(()=>({state:window.recoveryTest.snapshot(),toast:window.lastToast}));
      assert.equal(second.state.turn,first.turn,label+' second round world turn');
      assert.deepEqual(second.state.calendar,first.calendar,label+' second round calendar');
      assert.deepEqual(second.state.research,first.research,label+' second round research');
      assert.deepEqual(second.state.pending,first.pending,label+' second round orders');
      if(second.toast?.error){
       // An operation may have exhausted opposing forces. It must refuse cleanly, not partially mutate.
       assert.equal(second.state.round,first.round,label+' rejected second round changed counter');
      }else assert.equal(second.state.round,first.round+1,label+' second battle round');
     }
     await page.screenshot({path:'battle-lab-evidence/session/'+label+'.png'});
     await page.evaluate(()=>document.querySelectorAll('#game .modal').forEach(m=>m.remove()));
     passed++;console.log(label,'PASS');
    }catch(e){failures.push(label+' '+e.message);console.error(label,e);await page.screenshot({path:'battle-lab-evidence/session/'+label+'-FAIL.png'});await page.evaluate(()=>document.querySelectorAll('#game .modal').forEach(m=>m.remove()));}
   }
  }
  failures.push(...errors.map(x=>'Browser error: '+x));await page.close();
 }
 console.log('Real Session browser scenarios:',passed,'/',62);assert.deepEqual(failures,[]);assert.equal(passed,62);
}finally{await browser.close();server.kill();}
