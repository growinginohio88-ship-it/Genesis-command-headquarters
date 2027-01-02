import test from 'node:test';
import assert from 'node:assert/strict';
import '../honor-of-empires/tools/map_performance_capture.js';
const {capture,stats}=globalThis.HoEMapPerformance;
function fixture() {
  let time=0,id=0;
  const frames=new Map(),timers=new Map(),listeners=new Map(),visibilityListeners=new Set();
  const environment={performance:{now:()=>time},devicePixelRatio:2,
    requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},cancelAnimationFrame:n=>frames.delete(n),
    setTimeout:fn=>{timers.set(++id,fn);return id;},clearTimeout:n=>timers.delete(n),
    document:{visibilityState:'visible',addEventListener:(type,fn)=>visibilityListeners.add(fn),removeEventListener:(type,fn)=>visibilityListeners.delete(fn)}};
  const prototype={draw(n=1){time+=5;return n+1;},drawFx(){time+=2;},pickAt(){time+=3;throw new Error('pick failure');}};
  const map=Object.assign(Object.create(prototype),{W:915,H:412,cam:{x:1,y:2,z:3},canvas:{
    addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type);}}});
  return {map,environment,frames,timers,listeners,visibilityListeners,prototype,
    advance:ms=>{time+=ms;},frame:()=>{const callbacks=[...frames.values()];frames.clear();for(const fn of callbacks)fn(time);},
    input:(type,extra={})=>listeners.get(type)?.({type,pointerId:1,isTrusted:true,...extra}),
    hide:()=>{environment.document.visibilityState='hidden';for(const fn of visibilityListeners)fn();}};
}
test('nearest-rank p50/p95/p99 are correct without mutating samples',()=>{
  const values=Array.from({length:100},(_,i)=>100-i);
  assert.deepEqual(stats(values),{count:100,p50:50,p95:95,p99:99,max:100});
  assert.equal(values[0],100);
  assert.deepEqual(stats([]),{count:0,p50:null,p95:null,p99:null,max:null});
});
test('capture preserves returns and thrown errors, and restores inherited methods and listeners',async()=>{
  const f=fixture(),h=capture(f.map,{environment:f.environment});
  assert.equal(f.map.draw(8),9);
  f.map.drawFx();
  assert.throws(()=>f.map.pickAt(),/pick failure/);
  const r=h.stop();
  assert.equal(await h.result,r);assert.equal(h.stop(),r);
  assert.deepEqual(r.mapPaintMs,{count:1,p50:5,p95:5,p99:5,max:5});
  assert.equal(r.effectPaintMs.p50,2);assert.equal(r.pickMs.p50,3);
  assert.equal(r.counters.pickCalls,1);
  assert.equal(Object.hasOwn(f.map,'draw'),false);
  assert.equal(f.map.draw,f.prototype.draw);
  assert.equal(f.frames.size,0);assert.equal(f.timers.size,0);assert.equal(f.listeners.size,0);assert.equal(f.visibilityListeners.size,0);
  assert.equal(f.map.__hoePerformanceCapture,undefined);
});
test('input samples measure first event to rAF, filter hover and flag synthetic input',()=>{
  const f=fixture(),h=capture(f.map,{environment:f.environment});
  f.input('pointermove');f.frame();f.advance(10);f.input('pointerdown');f.advance(5);f.input('pointermove');
  f.advance(15);f.frame();f.input('pointerup',{isTrusted:false});f.advance(120);f.frame();
  const r=h.stop();
  assert.deepEqual(r.trace.rafTimesMs,[0,30,150]);
  assert.deepEqual(r.trace.inputToRafMs,[20,120]);
  assert.equal(r.counters.inputEvents,3);assert.equal(r.counters.syntheticInputEvents,1);
  assert.equal(r.stallsOver100Ms,1);
  assert.ok(r.invalidReasons.includes('synthetic-input'));
  assert.equal(r.validForComparison,false);
});
test('unsupported metrics remain null and leaving the foreground invalidates comparison',()=>{
  const f=fixture(),h=capture(f.map,{environment:f.environment});
  f.hide();const r=h.stop();
  assert.equal(r.longTasks,null);assert.equal(r.heap.start,null);assert.equal(r.gpuDrawCalls,null);
  assert.equal(r.cpuUtilization,null);assert.equal(r.gcEvents,null);
  assert.ok(r.invalidReasons.includes('page-hidden'));
});
test('long-task capture excludes pre-capture entries and drains pending records before disconnect',()=>{
  const f=fixture();f.advance(100);
  let callback,disconnected=false;
  f.environment.PerformanceObserver=class {
    static supportedEntryTypes=['longtask'];
    constructor(fn){callback=fn;}
    observe(){}
    takeRecords(){return [{startTime:120,duration:50},{startTime:220,duration:80}];}
    disconnect(){disconnected=true;}
  };
  const h=capture(f.map,{environment:f.environment});
  callback({getEntries:()=>[{startTime:50,duration:70},{startTime:110,duration:60}]});
  f.advance(100);const r=h.stop();
  assert.deepEqual(r.longTasks,[{startMs:10,durationMs:60},{startMs:20,durationMs:50}]);
  assert.equal(disconnected,true);
});
test('bounded traces explicitly invalidate overflow and stop automatically on destroyed map',()=>{
  const f=fixture(),h=capture(f.map,{environment:f.environment});
  for(let i=0;i<32770;i++){f.advance(1);f.frame();}
  f.map.dead=true;f.frame();const r=h.stop();
  assert.equal(r.trace.rafTimesMs.length,32768);assert.equal(r.lostSamples.frames,2);
  assert.ok(r.invalidReasons.includes('trace-capacity-exceeded'));assert.ok(r.invalidReasons.includes('map-destroyed'));
  assert.equal(r.reason,'map-destroyed');assert.equal(f.frames.size,0);
});
test('invalid setup and duplicate capture leave the existing capture intact',()=>{
  const f=fixture();
  assert.throws(()=>capture(f.map,{environment:f.environment,durationMs:0}),/duration/i);
  assert.equal(Object.hasOwn(f.map,'draw'),false);
  const h=capture(f.map,{environment:f.environment});
  assert.throws(()=>capture(f.map,{environment:f.environment}),/already active/);
  const timer=[...f.timers.values()][0];timer();
  assert.equal(h.stop().reason,'duration');assert.equal(f.map.draw,f.prototype.draw);
});
