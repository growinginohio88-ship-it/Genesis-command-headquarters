# PR-ENG-02 benchmark report (stage 1)

Research results on the same photo sources as training (same public sources, photographer-disjoint
splits). Not independent field validation. Every setting was chosen on the calibration partition;
the test partition was used only to report. Baseline = shipped model `research-20261219-final`.
Raw numbers: `docs/eng02/`. Scripts: `tools/eng02_extract.py`, `eng02_bench.py`, `eng02_gate.py`.

## Result against the targets: NOT MET

| Measurement | Baseline | Best now | Target |
|---|---:|---:|---:|
| Quick Scan top-one | 71.8% | 72.5% (3 views) | >=90% |
| Quick Scan answered / precision (0.90 setting) | 69.4% / 88.7% | 71.2% / 89.0% | >=85% / >=95% |
| Quick Scan answered at 95% precision | 56.6% | 59.0% | 85% |
| Deep Scan wrong-answer rate (2 photos) | 1.7% | 0.66% | - |
| Deep Scan answered at that rate | 62.2% | 53.1% | >=90% |
| Gate plant precision / recall (clear photos) | 97.2% / 95.4% | 98.3% / 94.3% | >=99% / >=98% |

No target in section 4 is met. The recognition model itself (176 species, about 160 photos each at
most, 83 species under 8 training photos) is the limit; cleverer scoring moves results by points,
not tens of points. Reaching 90% needs more and better photos or reviewed labels, not tricks.

## What helped, what did not

| Technique | Verdict | Evidence (test) |
|---|---|---|
| Mirror + zoom views at scan time | Small gain, 3x slower. Not enabled. | top-1 71.8 -> 72.5; answered at 95% 56.6 -> 59.0 |
| Count repeated photos once (Deep Scan) | **Kept, in the app.** | Same photo submitted twice was "confirmed" 57% of the time; now 4.8% |
| Add log-scores instead of averaging (Deep Scan) | Real safety gain, costs coverage. Code and tests added, not wired in by default. | Wrong answers 1.7% -> 0.66% (2 photos); answered 62% -> 53% |
| Refuse contradictory photos | Works on mixed specimens, but also refuses 24% of genuine pairs. Not enabled. | Two different species answered 0.4% (baseline 0.7%) |
| "One more photo" when Quick Scan abstains | Useful: 285 of 1,700 abstentions resolved correctly, 7 wrongly | |
| Growth-form question (tree/shrub/vine/non-woody) | **Rejected.** 228 resolved but 41 wrong (18%) | |
| Genus / family fallback | Family level adds 5.6% answers at 99% precision; genus adds 1.3% | |
| Class prototypes from training embeddings | Not measured yet: train-split scores were still being generated | |

## Organism gate
The 35 "non-plant called plant" photos: 23 are insects or spiders photographed on plants (a plant
fills the frame, so the call is defensible). On clear non-plant photos the shipped gate passes
12 of 375. Training without the mixed scenes: 7 of 375 at plant precision 98.3%, recall 94.3%.
Only 5 of the 32 photos that passed the gate got a species answer. The 99/98 target is not met;
the recall loss at high precision is the open problem. The gate was not retrained or replaced.

## Hazardous species
Only 3 of 176 modelled species have hazard records (poison hemlock, wild carrot, poison ivy), and
poison ivy has 2 test photos, so no claim can be made for it. Poison hemlock was found in 20 of 32
test photos; wild carrot was called poison hemlock 4 times. With a stricter bar (0.99 target) the
model gave 17 answers on these species with none wrong, but this is a small sample. Recommended:
require that stricter bar for any species with a hazard record, always show the dangerous
lookalike, never give handling or eating clearance.

## Changed in the app
- `DeepFusion.kt` (+ `DeepFusionTest.kt`): duplicate detection, contradiction check, log-score fusion.
- `Recognition.kt`: Deep Scan counts repeated photos once and says so when too few different photos remain.
- Not compiled here (no JDK/Android SDK on this machine): the first CI build will be the first compile.

## Not done / open
- Botanical reasoning layer and organ recognition: the encyclopedia holds almost no leaf, flower or
  bark traits for these species (growth habit only), so nothing could be checked without inventing facts.
- Hard-example mining, distillation, metric learning, hierarchical training: not run.
- Location prior still annotation only (awaiting CEO decision).
- No APK built, nothing merged or published.
