# RC-01 — Matched Android map performance capture

Issue #280. Target 60 FPS, minimum target 30 FPS. No measured improvement or physical-device pass is asserted.

## Current progress

RC-00 automatic APK holds are verified on PR #278 for both the canonical campaign build and standalone Battle Lab. The first RC-00 push also triggered the standalone workflow; the follow-up hold cancelled that run during staging, before its compile step. Full runtime syntax checks passed on source `4fb4de31423193637ce64e35ecc0efdef4543e98`; full regression evidence is being collected in Actions run 53219277694.

The developer probe in `tools/map_performance_capture.js` is standalone tooling. It is not imported by the game, packaged as a UI feature, or stored in saves. It can profile the installed baseline before any new Android build. Seven deterministic mocked cases passed in the tool JavaScript runtime; actual Node CI and physical Android capture are separate gates.

## Procedure

1. Connect the target Android phone with USB debugging and attach Chrome DevTools to the game's WebView. If the installed baseline does not allow WebView inspection, first establish an authorized tracing route for that baseline; do not bypass Android protections or silently rebuild per order.
2. Keep baseline and candidate matched: exact source/build identity, phone, OS/WebView, save, era, mode, viewport, camera/zoom, settings, visible unit/front density, and comparable thermal/battery state. Record identities and conditions privately. Include early era and dense Modern/Future scenarios and both game modes.
3. Open a live campaign. Paste the entire standalone probe file into the attached WebView console. Confirm the live map reference, normally `window.__ui.map`. Start one capture per 30-second scenario:

```js
const capture = HoEMapPerformance.capture(window.__ui.map, {
  durationMs: 30000,
  metadata: {
    buildSha: 'REPLACE_WITH_VERIFIED_SOURCE_SHA',
    device: 'REPLACE_WITH_VERIFIED_DEVICE',
    scenario: 'dense-future-drag',
    mode: 'REPLACE_WITH_SHORT_OR_LONG'
  }
});
const evidence = await capture.result;
copy(JSON.stringify(evidence, null, 2));
```

4. Perform drag, pinch, alternating gestures, unit selection, and menu interaction as separate matched runs; repeat after resume. Save each result with the corresponding screen recording and Android frame/process trace. Do not put private capture data into this public repository.
5. Use Android tracing for compositor frames, real dropped frames, input-to-display response, CPU/GPU, draw submissions, process memory, GC and thermal behavior. The probe explicitly returns unsupported counters as null. JS heap is not whole-process memory. rAF delay is not GPU/compositor FPS; input-to-rAF is not input-to-display latency.
6. Compare matched before/after traces and recordings. Investigate recurring stalls above 100 ms; report p50/p95/p99, counts, capture duration and invalidity flags. A synthetic input, backgrounded page, destroyed map or trace overflow invalidates the probe comparison. A probe output does not independently verify physical-device provenance.
7. Profile actual bottlenecks before changing rendering/gesture behavior. Retain art quality, accurate taps, zoom anchors/bounds, offline gameplay, saves and the campaign overhead gate. Recheck after later UI/artwork integration.

## Probe behavior and limits

The probe adds one rAF callback per refresh and measures JS elapsed method time for map paint, effect paint and picking. Both sides of a comparison must use the same probe. It records first pending pointer/wheel input to its next rAF callback, not event dispatch delay or final display response. Idle hover does not count as gesture input. It does not generate gestures.

Each raw series is bounded at 32,768 entries. Overflow is explicit and invalidates comparison. Long-task data uses the browser observer only when supported; pre-capture entries are filtered. Stop, timeout and map destruction release the observer, timer, rAF and input listeners and restore instance methods without changing their return values or thrown errors.

Manual early stop: `capture.stop()`. Captures under 30 seconds do not satisfy the required 30-second scenarios even if their lifecycle is otherwise valid.

## Remaining gates

No Android trace, measured FPS, optimization result, fixed zoom-to-unit behavior, memory-stability result, all-era verification or RC-01 acceptance yet. Physical-device access and the local command-runner startup failure remain unresolved. RC-02–11 have not been advanced or closed.
