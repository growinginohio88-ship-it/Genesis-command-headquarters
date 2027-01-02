import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const before=JSON.parse(await readFile('rc01-browser-evidence/before/profile.json','utf8'));
const after=JSON.parse(await readFile('rc01-browser-evidence/after/profile.json','utf8'));
const result=before.map((b,i)=>{
 const a=after[i];assert.equal(a.era,b.era);assert.equal(a.gameLength,b.gameLength);assert.equal(a.territories,b.territories);assert.equal(a.armies,b.armies);
 const runs=b.runs.map((r,k)=>{
  const next=a.runs[k];assert.equal(next.gesture,r.gesture);assert.deepEqual(next.cameraStart,r.cameraStart,'Each gesture must start at the same camera');
  const budget=(next.sampleCount||90)+5;if(r.gesture==='pinch'){assert.ok(next.hostRectReads<=budget,'Pinch layout reads must be bounded by rendered frames');assert.ok(next.zoomCallbacks<=budget,'Zoom callbacks must be coalesced');}
  assert.ok(next.methodCalls.moveByHand<=budget,'Camera updates must be coalesced');
  const metrics=x=>({p50Ms:x.frames.p50,p95Ms:x.frames.p95,p99Ms:x.frames.p99,layoutReads:x.hostRectReads,zoomCallbacks:x.zoomCallbacks,cameraUpdates:x.methodCalls.moveByHand,fullDraws:x.methodCalls.draw,elapsedMs:x.elapsedMs,intervalsOver100ms:x.intervalsOver100ms,estimatedMissed60HzFrames:x.estimatedMissed60HzFrames,longTasks:x.longTasks,heapBefore:x.heapBefore,heapAfter:x.heapAfter,counters:x.counters});
  return {gesture:r.gesture,before:metrics(r),after:metrics(next),browserRegression:next.frames.p95>r.frames.p95*1.15+5,meets33ms:next.frames.p95<=33.3};
 });
 return {era:a.era,gameLength:a.gameLength,territories:a.territories,armies:a.armies,runs,armyGroupBuilds:a.armyGroupBuilds,landPathBuilds:a.landPathBuilds,
  armyDrawBefore:b.stages.drawArmies,armyDrawAfter:a.stages.drawArmies,
  limitation:'Matched synthetic browser/CPU-throttled CI comparison only; not physical Android, GPU or 30/60 FPS acceptance.'};
});
await writeFile('rc01-browser-evidence/comparison.json',JSON.stringify(result,null,2));
console.log(JSON.stringify(result,null,2));
if(process.env.RC01_AUDIT==='1'){assert.equal(result.length,16);assert.ok(result.every(r=>r.runs.length===2));const regressions=result.flatMap(r=>r.runs.filter(x=>x.browserRegression).map(x=>r.era+'/'+r.gameLength+'/'+x.gesture));assert.deepEqual(regressions,[],'Matched browser p95 regression >15% + 5ms');}
