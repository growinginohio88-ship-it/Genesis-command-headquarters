import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const before=JSON.parse(await readFile('rc01-browser-evidence/before/profile.json','utf8'));
const after=JSON.parse(await readFile('rc01-browser-evidence/after/profile.json','utf8'));
const result=before.map((b,i)=>{
 const a=after[i];assert.equal(a.era,b.era);assert.equal(a.territories,b.territories);assert.equal(a.armies,b.armies);
 const runs=b.runs.map((r,k)=>{
  const next=a.runs[k];assert.equal(next.gesture,r.gesture);assert.deepEqual(next.cameraStart,r.cameraStart,'Each gesture must start at the same camera');
  if(r.gesture==='pinch'){assert.ok(next.hostRectReads<=95,'Pinch layout reads must be bounded by rendered frames');assert.ok(next.zoomCallbacks<=95,'Zoom callbacks must be coalesced');}
  assert.ok(next.methodCalls.moveByHand<=95,'Camera updates must be coalesced');
  return {gesture:r.gesture,before:{p95Ms:r.frames.p95,p99Ms:r.frames.p99,layoutReads:r.hostRectReads,zoomCallbacks:r.zoomCallbacks,cameraUpdates:r.methodCalls.moveByHand},
   after:{p95Ms:next.frames.p95,p99Ms:next.frames.p99,layoutReads:next.hostRectReads,zoomCallbacks:next.zoomCallbacks,cameraUpdates:next.methodCalls.moveByHand}};
 });
 return {era:a.era,territories:a.territories,armies:a.armies,runs,armyGroupBuilds:a.armyGroupBuilds,landPathBuilds:a.landPathBuilds,
  armyDrawBefore:b.stages.drawArmies,armyDrawAfter:a.stages.drawArmies,
  limitation:'Matched synthetic browser/CPU-throttled CI comparison only; not physical Android, GPU or 30/60 FPS acceptance.'};
});
await writeFile('rc01-browser-evidence/comparison.json',JSON.stringify(result,null,2));
console.log(JSON.stringify(result,null,2));
