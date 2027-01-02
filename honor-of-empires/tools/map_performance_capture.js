/* RC-01 developer probe. Paste this entire file into the Android WebView DevTools console.
 * It is opt-in, has no game-runtime imports, never changes saves, and sends no data.
 */
(function install(scope) {
  'use strict';
  const limit = 32768;
  function stats(values) {
    const sorted = values.slice().sort((a, b) => a - b);
    const at = p => sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)] ?? null;
    return {count: sorted.length, p50: at(.5), p95: at(.95), p99: at(.99), max: sorted.at(-1) ?? null};
  }
  function capture(map, options = {}) {
    const env = options.environment || scope;
    const perf = env.performance;
    const durationMs = options.durationMs ?? 30000;
    if (!map || typeof map.draw !== 'function') throw new TypeError('A live MapView is required');
    if (map.dead) throw new Error('MapView has been destroyed');
    if (!Number.isFinite(durationMs) || durationMs < 100 || durationMs > 120000) throw new RangeError('Capture duration must be 100–120000 ms');
    if (!perf?.now || !env.requestAnimationFrame || !env.cancelAnimationFrame || !env.setTimeout || !env.clearTimeout) throw new Error('Browser timing APIs unavailable');
    if (map.__hoePerformanceCapture) throw new Error('A capture is already active on this map');
    const now = () => perf.now();
    const start = now(), frames = [], paints = [], effects = [], picks = [], inputs = [], longTasks = [];
    const lostSamples = {}, invalidReasons = new Set(), restore = [], pointers = new Set();
    const counters = {mapPaintCalls:0, effectPaintCalls:0, pickCalls:0, inputEvents:0, syntheticInputEvents:0};
    const append = (name, list, value) => { if (list.length < limit) list.push(value); else lostSamples[name] = (lostSamples[name] || 0) + 1; };
    const memory = () => {
      const m = perf.memory;
      return m && Number.isFinite(m.usedJSHeapSize) ? {usedJSHeapBytes:m.usedJSHeapSize, totalJSHeapBytes:m.totalJSHeapSize, heapLimitBytes:m.jsHeapSizeLimit} : null;
    };
    const initialHeap = memory();
    let active = true, observer = null, longTaskSupport = false, raf = null, timer = null, pendingInput = null;
    let resolveResult, report;
    const result = new Promise(resolve => { resolveResult = resolve; });
    const metadata = JSON.parse(JSON.stringify(options.metadata || {}));
    const started = {viewport:{width:map.W ?? null,height:map.H ?? null,devicePixelRatio:env.devicePixelRatio ?? null},
      camera:map.cam ? {...map.cam} : null, mode:map.mode ?? null, era:map.state?.civilizations?.[map.state.playerCivilizationId]?.eraId ?? null,
      turn:map.state?.turn ?? null, userAgent:env.navigator?.userAgent ?? null};
    function wrap(name, list, counter) {
      const original = map[name];
      if (typeof original !== 'function') return;
      const descriptor = Object.getOwnPropertyDescriptor(map, name);
      const wrapped = function(...args) {
        if (!active) return Reflect.apply(original, this, args);
        const began = now();
        try { return Reflect.apply(original, this, args); }
        finally { counters[counter]++; append(name, list, now() - began); }
      };
      map[name] = wrapped;
      restore.push(() => { if (map[name] === wrapped) { if (descriptor) Object.defineProperty(map,name,descriptor); else delete map[name]; } });
    }
    function addLongTasks(entries, end = Infinity) {
      for (const entry of entries) if (entry.startTime >= start && entry.startTime < end) {
        append('longTasks', longTasks, {startMs:entry.startTime-start,durationMs:Math.min(entry.duration,end-entry.startTime)});
      }
    }
    function stop(reason = 'manual') {
      if (!active) return report;
      active = false;
      const end = now();
      env.cancelAnimationFrame(raf); env.clearTimeout(timer);
      if (observer) { addLongTasks(observer.takeRecords(),end); observer.disconnect(); }
      for (const undo of restore.reverse()) undo();
      if (map.__hoePerformanceCapture === handle) delete map.__hoePerformanceCapture;
      if (map.dead) invalidReasons.add('map-destroyed');
      if (Object.keys(lostSamples).length) invalidReasons.add('trace-capacity-exceeded');
      const intervals = frames.slice(1).map((t,i) => t-frames[i]);
      report = {schemaVersion:1,reason,metadata,started,requestedDurationMs:durationMs,elapsedMs:end-start,
        validForComparison:invalidReasons.size===0,invalidReasons:[...invalidReasons],lostSamples,counters,
        rafIntervalMs:stats(intervals),mapPaintMs:stats(paints),effectPaintMs:stats(effects),pickMs:stats(picks),inputToRafMs:stats(inputs),
        stallsOver100Ms:intervals.filter(ms=>ms>100).length,
        missed60HzSlotsEstimate:intervals.reduce((n,ms)=>n+Math.max(0,Math.round(ms/(1000/60))-1),0),
        heap:{start:initialHeap,end:memory()},longTasks:longTaskSupport ? longTasks.slice() : null,
        cpuUtilization:null,gpuUtilization:null,gpuDrawCalls:null,gcEvents:null,temperatureC:null,
        trace:{rafTimesMs:frames.slice(),mapPaintMs:paints.slice(),effectPaintMs:effects.slice(),pickMs:picks.slice(),inputToRafMs:inputs.slice()},
        limitations:['rAF scheduling and JS method timings are not compositor FPS or input-to-display latency.',
          'Missed slots assume 60 Hz; use Android frame traces for actual dropped frames.',
          'Probe adds one rAF callback per refresh; compare with the same probe on both sources.',
          'Heap is JS-only when supported; CPU, GPU, GC, temperature and whole-process memory require Android tracing.',
          'Physical-device identity and matched scenario require independent verification.']};
      resolveResult(report); return report;
    }
    const handle = {stop,result};
    function frame() {
      if (!active) return;
      if (map.dead) { invalidReasons.add('map-destroyed'); stop('map-destroyed'); return; }
      const t = now();
      append('frames',frames,t-start);
      if (pendingInput !== null) { append('inputs',inputs,t-pendingInput); pendingInput=null; }
      raf=env.requestAnimationFrame(frame);
    }
    function visibility() { if (env.document?.visibilityState==='hidden') invalidReasons.add('page-hidden'); }
    function onInput(event) {
      if (event.type==='pointerdown') pointers.add(event.pointerId);
      if (event.type==='pointermove' && !pointers.has(event.pointerId)) return;
      counters.inputEvents++;
      if (event.isTrusted === false) { counters.syntheticInputEvents++; invalidReasons.add('synthetic-input'); }
      if (pendingInput === null) pendingInput=now();
      if (event.type==='pointerup' || event.type==='pointercancel') pointers.delete(event.pointerId);
    }
    try {
      map.__hoePerformanceCapture=handle;
      wrap('draw',paints,'mapPaintCalls'); wrap('drawFx',effects,'effectPaintCalls'); wrap('pickAt',picks,'pickCalls');
      if (env.PerformanceObserver?.supportedEntryTypes?.includes('longtask')) {
        observer=new env.PerformanceObserver(list=>addLongTasks(list.getEntries()));
        observer.observe({type:'longtask',buffered:false}); longTaskSupport=true;
      }
      if (env.document?.addEventListener) {
        env.document.addEventListener('visibilitychange',visibility);
        restore.push(()=>env.document.removeEventListener('visibilitychange',visibility)); visibility();
      }
      if (map.canvas?.addEventListener) for (const type of ['pointerdown','pointermove','pointerup','pointercancel','wheel']) {
        map.canvas.addEventListener(type,onInput,{capture:true,passive:true});
        restore.push(()=>map.canvas.removeEventListener(type,onInput,true));
      }
      raf=env.requestAnimationFrame(frame); timer=env.setTimeout(()=>stop('duration'),durationMs);
    } catch (error) { stop('setup-error'); throw error; }
    return handle;
  }
  scope.HoEMapPerformance = Object.freeze({capture,stats});
})(globalThis);
