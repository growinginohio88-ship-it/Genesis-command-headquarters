// Harvest Ready scoring guardrails — run: node --test projects/HARVEST_READY/tests/
// Exhaustive over every answer combination; the app must never break these rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const src = readFileSync(fileURLToPath(new URL("../assets/scoring.js", import.meta.url)), "utf8");
const ctx = {}; vm.createContext(ctx); vm.runInContext(src, ctx);
const H = ctx.HRScore;

const WEEKS = [5, 6, 7, 8, 9, 10, 11, 12];
const PISTILS = [10, 50, 75, 95];
const LOUPES = ["clear", "cloudy", "mix", "amber", "unknown"];
const AMBER = [0, 0.1, 0.17, 0.18, 0.3, 0.5, 0.6, 0.9];
const trich = (a, quality = "good") => ({ amberRatio: a, trichScore: Math.round(Math.min(95, 20 + a * 75)), quality, identified: "" });
const run = (o) => H.computeFrom({ pistilLabel: "x", photos: {}, ...o });

function* cases() {
  for (const week of WEEKS) for (const pistilVal of PISTILS) for (const loupe of LOUPES)
    for (const loupeSource of ["loupe", "photo"]) {
      yield { week, pistilVal, loupe, loupeSource, photos: {} };
      for (const a of AMBER) for (const q of ["good", "fair"])
        yield { week, pistilVal, loupe, loupeSource, photos: { trich: trich(a, q) } };
    }
}

test("clear trichomes always mean Not yet", () => {
  for (const c of cases()) if (c.loupe === "clear") assert.equal(run(c).key, "not", JSON.stringify(c));
});

test("Past peak only with a mostly-amber trichome read", () => {
  for (const c of cases()) if (run(c).key === "past") assert.equal(c.loupe, "amber", JSON.stringify(c));
});

test("no trichome evidence never gives Ready or Past peak", () => {
  for (const c of cases()) if (c.loupe === "unknown" && !c.photos.trich)
    assert.ok(!["window", "past"].includes(run(c).key), JSON.stringify(c));
});

test("photo colour alone: never Past peak; pale or fair-quality photo never Ready", () => {
  for (const c of cases()) {
    if (c.loupe !== "unknown" || !c.photos.trich) continue;
    const k = run(c).key;
    assert.notEqual(k, "past", JSON.stringify(c));
    if (c.photos.trich.amberRatio < 0.18 || c.photos.trich.quality !== "good") assert.notEqual(k, "window", JSON.stringify(c));
  }
});

test("early week with white pistils never gives Ready from amber evidence", () => {
  for (const c of cases()) if (c.week <= 6 && c.pistilVal <= 50 && c.loupe !== "cloudy")
    assert.ok(!["window", "past"].includes(run(c).key), JSON.stringify(c));
});

test("reading your own photo is weaker evidence than a loupe", () => {
  const base = { week: 9, pistilVal: 75, loupe: "mix" };
  assert.equal(run({ ...base, loupeSource: "loupe" }).conf, "Moderate");
  const own = run({ ...base, loupeSource: "photo" });
  assert.equal(own.conf, "Limited");
  assert.match(own.advice, /confirm with a loupe/);
});

test("every verdict has a title and subline", () => {
  for (const c of cases()) {
    const r = run(c);
    assert.ok(H.VERDICTS[r.key], r.key);
    assert.ok(H.verdictSub(r).length > 0);
  }
});

test("shots: median of readable shots, disagreement lowers quality", () => {
  const s = (p, q = "good") => ({ pistilEst: p, quality: q, cast: false, qReasons: [], thumb: "t" });
  const agree = H.combineShots("bud", [s(70), s(80), s(75)]);
  assert.equal(agree.pistilEst, 75); assert.equal(agree.quality, "good"); assert.ok(!agree.disagree);
  const split = H.combineShots("bud", [s(10), s(90)]);
  assert.equal(split.quality, "fair"); assert.ok(split.disagree);
  const none = H.combineShots("trich", [{ amberRatio: null, quality: "poor", qReasons: [] }]);
  assert.equal(none.amberRatio, null); assert.equal(none.quality, "poor");
});

test("pixel analysis: blank, blurred-flat and dark frames are unreadable", () => {
  const S = 192, flat = new Uint8ClampedArray(S * S * 4).fill(128), dark = new Uint8ClampedArray(S * S * 4);
  for (let i = 3; i < flat.length; i += 4) { flat[i] = 255; dark[i] = 255; }
  for (const t of ["bud", "plant", "trich"]) {
    assert.equal(H.analysePixels(flat, S, t).quality, "poor");
    assert.equal(H.analysePixels(dark, S, t).quality, "poor");
  }
});
