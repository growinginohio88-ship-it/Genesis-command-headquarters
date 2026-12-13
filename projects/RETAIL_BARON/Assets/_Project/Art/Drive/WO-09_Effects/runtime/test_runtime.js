// node test_runtime.js : runs every effect through the pooled runtime and checks durations, counts and allocation.
const fs = require("fs"), path = require("path");
const { VFXSystem } = require("./rb_vfx.js");
const spec = JSON.parse(fs.readFileSync(path.join(__dirname, "../spec/RB_VFX_Spec.json")));
const sys = new VFXSystem(spec);
const targets = { hud_cash: [39, 69] };
let ok = true;
for (const fx of spec.effects) {
  const cases = fx.id === "VFX-01" ? [{ sale_norm: 0 }, { sale_norm: 1 }] : fx.id === "VFX-02" ? [{ combo: 1 }, { combo: 6 }] : [{}];
  for (const params of cases) {
    const inst = sys.trigger(fx.id, 0, 200, 400, params, 7);
    let peak = 0, last = 0, t = 0;
    const outBuf = inst.out;
    for (let f = 0; f < 120; f++) { t = f / 60; const n = inst.update(t, 1 / 60, targets); peak = Math.max(peak, n); if (n) last = t; }
    if (inst.out !== outBuf) ok = false;
    const dur = fx.loop ? "loop" : last.toFixed(2) + "s";
    const pass = fx.loop || (last < 1.2 && last <= fx.duration + 1e-6);
    if (!pass || peak > fx.pool_size) ok = false;
    console.log(`${fx.id} ${fx.name.padEnd(28)} ${JSON.stringify(params).padEnd(16)} pool ${String(fx.pool_size).padStart(3)}  peak ${String(peak).padStart(3)}  last visible ${dur}  ${pass ? "PASS" : "FAIL"}`);
    if (fx.loop) sys.stop(fx.id);
  }
}
// allocation check: heap growth over 10k updates of the heaviest effect should be ~0
const inst = sys.trigger("VFX-07", 0, 0, 0, {}, 3);
global.gc && global.gc(); const h0 = process.memoryUsage().heapUsed;
for (let k = 0; k < 10000; k++) { if (!inst.active) inst.trigger(0, 0, 0, {}, k); inst.update((k % 90) / 60, 1 / 60, targets); }
global.gc && global.gc(); const h1 = process.memoryUsage().heapUsed;
console.log(`heap delta after 10k updates: ${((h1 - h0) / 1024).toFixed(1)} KB`);
console.log(ok ? "ALL PASS" : "FAILURES");
