# PR-027 photo ID: results (2026-12-25)

Status: research build. `license_reviewed=false` and `shipping_allowed=false` stay set. Nothing is signed or published.

## What was tested

- Frozen DINOv2 ViT-S/14 at 336 px, 8-bit, with a trained head for 5,013 species plus "other plant or fungus" and "not a plant".
- Candidate `half-wide` from training run 51766349838, chosen from three on tuning half A only.
- Thresholds were fixed on half A: a name is given at the 0.98 setting and a danger warning at the 0.998 setting.
- The sealed photos were opened once, for this candidate, after the phone network was frozen (run 51784435335). They must not be used to tune or choose anything later.

## One-time final test: 77,069 sealed photos of common and dangerous plants and their lookalikes

| Measure | Location on | Location off |
|---|---|---|
| Everyday dangerous plants warned | 5,082 of 5,091 (99.8%) | 5,079 of 5,091 (99.8%) |
| All dangerous plants warned | 6,715 of 6,728 (99.8%) | 6,711 of 6,728 (99.7%) |
| Names given that were right | 99.2% | 99.2% |
| Photos given a name | 68.9% | 61.7% |
| Right plant in the first five | 97.3% | 96.2% |
| Harmless plants that also got a caution | 11.9% | 11.6% |
| Dangerous plants named as a harmless one with no warning | 3 | 4 |

"Names given" and "photos given a name" are counted after Recon Guard withholds a harmless name when the danger check fires.

Everyday dangerous plants missed at least once with location on: white snakeroot, poison hemlock, jimsonweed, sacred datura, foxglove, cow parsnip, tree tobacco, mayapple, bittersweet nightshade. One photo each.

## Phone copy

On 6,070 check photos the 8-bit phone network gave the same first answer as the original 98.6% of the time and the same warning 99.1% of the time. No warning was lost on a dangerous plant (run 51781042876).

## Limits

- Photos came from iNaturalist open data under CC0 or CC BY. Blurry, distant or unusual photos will do worse.
- The sealed set covers common and dangerous plants and lookalikes. Across the wider 5,013-species mix, on half B, the first answer was right 86.6% of the time and names given were right 98.1% of the time.
- Plants outside the 5,013 species can still be named wrongly. On half A, 8.7% of them were given a name.
- A result is never a statement that a plant is safe to eat, touch or handle.
