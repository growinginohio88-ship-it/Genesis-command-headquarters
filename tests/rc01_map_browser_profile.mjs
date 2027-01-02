import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import assert from 'node:assert/strict';

const output=process.env.RC01_PROFILE_OUTPUT||'rc01-browser-evidence';
await mkdir(output,{recursive:true});
const root=resolve(process.argv[2]||'.');
const server=createServer(async(req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(pathname==='/__rc01__'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><style>html,body{margin:0;overflow:hidden;background:#16304a}#host{position:absolute;inset:0}.map-wrap{position:absolute;inset:0}.map-canvas{position:absolute}.map-fog{pointer-events:none}.map-pop[hidden]{display:none}</style><body class="no-motion"><div id="host"></div>');return;}
  let file=resolve(root,'.'+pathname);
  if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403);res.end();return;}
  if(pathname==='/honor-of-empires/web/src/ui/map_view.js'&&process.env.RC01_MAP_OVERRIDE)file=resolve(process.env.RC01_MAP_OVERRIDE);
  try{const bytes=await readFile(file);const types={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.css':'text/css','.avif':'image/avif'};res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');res.end(bytes);}
  catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port, browser=await chromium.launch({headless:true});
const reports=[],audit=process.env.RC01_AUDIT==='1',cases=audit?['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'].flatMap(era=>['short','long'].map(gameLength=>({era,gameLength}))):['ancient','modern','future'].map(era=>({era,gameLength:'long'}));
try{
 for(const {era,gameLength} of cases){
  const page=await browser.newPage({viewport:{width:915,height:412},deviceScaleFactor:2,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+port+'/__rc01__');
  await page.evaluate(async ({era,gameLength,audit})=>{
   const [{MapView},{generateWorld,createInitialState},{ROSTER},{mapSpriteCacheStats}]=await Promise.all([
    import('/honor-of-empires/web/src/ui/map_view.js'),import('/honor-of-empires/web/src/sim/world.js'),
    import('/honor-of-empires/web/src/data/roster.js'),import('/honor-of-empires/web/src/ui/map_sprites.js')]);
   const nation=ROSTER.find(n=>n.era===era);
   const settings={seed:7901,aiDensity:'Full',nationSize:'Historical',placement:'Historical',startEra:era,gameLength,
    selectedNationId:era==='ancient'?null:nation.id,people:nation.people,difficulty:'Classic',pace:'Standard'};
   const world=generateWorld(settings);
   const state=createInitialState({seed:7901,settings,playerName:'RC01 scenario',people:nation.people,homelandId:world.eligible[0],world});
   const m=new MapView(document.querySelector('#host'),{onZoomChange:()=>{window.zoomCallbacks++;}});
   window.map=m;window.zoomCallbacks=0;window.cacheStats=mapSpriteCacheStats;
   m.setState(state);if(audit){document.body.classList.remove('no-motion');const {Session}=await import('/honor-of-empires/web/src/sim/session.js');const session=Session.newGame({settings,people:nation.people,playerName:'RC01 scenario',homelandId:world.eligible[0],seed:7901,world});m.setState(session.state);m.setIntelligence(session.updateIntelligence());}m.setFxMode(audit?'full':'minimal');m.flyTo(state.civilizations[state.playerCivilizationId].capitalId,8);
   m.tiltOn=true;
  },{era,gameLength,audit});
  await page.waitForTimeout(2200);
  const client=await page.context().newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate',{rate:4});
  const report=await page.evaluate(async ({era,gameLength,audit})=>{
   const m=window.map,stage={},counts={},originals=[],longTasks=[];let observer=null;try{observer=new PerformanceObserver(list=>longTasks.push(...list.getEntries().map(e=>({start:e.startTime,duration:e.duration}))));observer.observe({type:'longtask',buffered:false});}catch{}
   for(const name of ['draw','drawFx','armyGroups','drawNationBorders','drawLabels','drawArmies','drawRoads','drawTowns','drawFronts','drawImprovements','zoomAround','moveByHand']){
    const fn=m[name];if(typeof fn!=='function')continue;m[name]=function(...args){const t=performance.now();try{return fn.apply(this,args);}finally{(stage[name]??=[]).push(performance.now()-t);counts[name]=(counts[name]||0)+1;}};originals.push(()=>delete m[name]);
   }
   let rectangles=0;const rect=m.host.getBoundingClientRect.bind(m.host);m.host.getBoundingClientRect=()=>{rectangles++;return rect();};originals.push(()=>delete m.host.getBoundingClientRect);
   const stats=values=>{const a=[...values].sort((a,b)=>a-b),q=p=>a[Math.max(0,Math.ceil(a.length*p)-1)]??null;return {count:a.length,p50:q(.5),p95:q(.95),p99:q(.99),totalMs:a.reduce((a,b)=>a+b,0)};};
   const event=(type,id,x,y)=>m.canvas.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true}));
   // Synthetic events cannot own real pointer capture. Patch only that browser API during this controlled benchmark.
   const capture=m.canvas.setPointerCapture;m.canvas.setPointerCapture=()=>{};originals.push(()=>m.canvas.setPointerCapture=capture);
   const runs=[],initialCamera={...m.cam};
   for(const gesture of ['drag','pinch']){
    m.cam={...initialCamera};m.clamp();m.invalidate();await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    const cameraStart={...m.cam},intervals=[],dispatch=[],before={...counts},beforeRects=rectangles,beforeZoom=window.zoomCallbacks,perfBefore=m.performanceSummary?.(),taskStart=performance.now(),heapBefore=performance.memory?.usedJSHeapSize??null,frameCount=audit?45:90;
    let lastFirst={x:350,y:210},lastSecond={x:550,y:210};
    event('pointerdown',11,350,210);if(gesture==='pinch')event('pointerdown',12,550,210);
    let previous=null;
    for(let i=0;i<frameCount;i++){
     await new Promise(requestAnimationFrame);const t=performance.now();if(previous!==null)intervals.push(t-previous);previous=t;
     const begin=performance.now();
     for(let j=0;j<20;j++){const phase=(i*20+j)/(frameCount*20)*Math.PI*4;
      if(gesture==='drag'){lastFirst={x:350+Math.sin(phase)*55,y:210+Math.cos(phase)*16};event('pointermove',11,lastFirst.x,lastFirst.y);}
      else{const d=70+Math.sin(phase)*20;lastFirst={x:450-d,y:210};lastSecond={x:450+d,y:210};event('pointermove',11,lastFirst.x,lastFirst.y);event('pointermove',12,lastSecond.x,lastSecond.y);}
     }
     dispatch.push(performance.now()-begin);
    }
    event('pointerup',11,lastFirst.x,lastFirst.y);if(gesture==='pinch')event('pointerup',12,lastSecond.x,lastSecond.y);
    await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
    const perfAfter=m.performanceSummary?.(),elapsed=performance.now()-taskStart;
    const counters=Object.fromEntries(['coverageRepaints','terrainPasses','terrainPixels','gestureTerrainPaints','canvasResizes'].filter(k=>Number.isFinite(perfAfter?.[k])&&Number.isFinite(perfBefore?.[k])).map(k=>[k,perfAfter[k]-perfBefore[k]]));
    runs.push({gesture,sampleCount:frameCount,cameraStart,cameraEnd:{...m.cam},synthetic:true,frames:stats(intervals),elapsedMs:elapsed,intervalsOver100ms:intervals.filter(x=>x>100).length,estimatedMissed60HzFrames:intervals.reduce((n,x)=>n+Math.max(0,Math.round(x/(1000/60))-1),0),longTasks:stats(longTasks.filter(x=>x.start>=taskStart).map(x=>x.duration)),heapBefore,heapAfter:performance.memory?.usedJSHeapSize??null,counters,eventBurstMs:stats(dispatch),hostRectReads:rectangles-beforeRects,zoomCallbacks:window.zoomCallbacks-beforeZoom,methodCalls:Object.fromEntries(Object.keys(counts).map(k=>[k,counts[k]-(before[k]||0)]))});
   }
   observer?.disconnect();const snapshot={era,gameLength,audit,viewport:[m.W,m.H],territories:Object.keys(m.state.territories).length,armies:Object.keys(m.state.armies).length,
    camera:{...m.cam},armyGroupBuilds:m.armyGroupBuilds??null,landPathBuilds:m.landPathBuilds??null,runs,stages:Object.fromEntries(Object.entries(stage).map(([k,v])=>[k,stats(v)])),cache:window.cacheStats(),
    platform:'Headless Chromium on Linux CI, 4x CPU throttle; synthetic gestures; NOT Android or physical-device evidence'};
   for(const undo of originals.reverse())undo();return snapshot;
  },{era,gameLength,audit});
  assert.deepEqual(errors,[],'Browser errors');
  reports.push(report);
  await page.screenshot({path:output+'/'+era+'-'+gameLength+'.png'});
  await page.evaluate(()=>window.map.destroy());await page.close();
 }
 await writeFile(output+'/profile.json',JSON.stringify(reports,null,2));
 console.log(JSON.stringify(reports,null,2));
}finally{await browser.close();await new Promise(r=>server.close(r));}
