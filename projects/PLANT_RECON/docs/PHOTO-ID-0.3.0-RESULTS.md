# Plant Recon 0.3.0: results (2026-12-27)

Status: ready to package for Google Play testing. Nothing is signed for Google Play, uploaded or published. `license_reviewed=false` and `shipping_allowed=false` stay set: photo ID is carried in the release bundle only through the owner's testing switch.

## What is in the app

| | 0.2 | 0.3.0 |
|---|---|---|
| Species in the offline catalog | 61,506 | 77,221 (9,450 mushrooms, other fungi and lichens) |
| Species with a common name | | 28,165 |
| Species photo ID can name | 5,013 | 12,816 |
| Of these, seriously dangerous to people | | 466 |
| Danger records (species and whole groups) | 334 | 395 |
| Species with a photo | | 12,814 |

## How photo ID was made

- Frozen DINOv2 ViT-S/14 at 336 px, 8-bit, with a head trained on open iNaturalist photos under CC0 or CC BY (training run 52078942328, candidate `half`).
- People who took the photos are split between training, tuning and testing, so no photographer appears in two of them.
- Settings are chosen on half A of the validation photos and reported on half B.

## One-time final test

41,938 sealed photos, opened once in run 52108353951. They must not be used to tune or choose anything later.

| Measure, location on | Wild plants | Garden plants |
|---|---|---|
| Photos of plants | 19,053 | 9,751 |
| Given one species name | 52% | 43% |
| Those names that were right | 9,802 of 9,954 (98.5%) | 3,973 of 4,208 (94.4%) |
| Given a plant group (genus) instead | 11%, right 98.0% | 12%, right 95.8% |
| Right plant or group somewhere in the answer | 90% | 81% |
| Harmless plants that also got a caution | 12.7% | 20.7% |

| Dangerous plants | Location on | Location off |
|---|---|---|
| Warned about, all serious dangers | 1,696 of 1,703 (99.6%) | 1,698 of 1,703 (99.7%) |
| Warned about, the 35 met most often | 405 of 406 (99.8%) | 405 of 406 (99.8%) |
| Given a harmless name with no warning | 1 | 1 |

With location off, wild plants get one name 43% of the time and 98.4% of those names are right.

## The danger list grew after that test

A check of the danger list against every plant photo ID knows found poisonous plants with no record, among them sea mango, fool's parsley, coyotillo, ackee, tung tree, crowpoison, crown flower and rubbervine. 61 sourced records were added, which made 26 more species count as seriously dangerous. The trained head did not change. The answer and warning settings were chosen again on half A by the same rules, and the sealed photos were not opened again. The figures above are therefore from the shorter list. On half B with the longer list:

| Half B | Location on | Location off |
|---|---|---|
| Serious dangers warned about | 3,309 of 3,321 (99.6%) | 3,312 of 3,321 (99.7%) |
| Everyday dangers warned about | 1,623 of 1,624 (99.9%) | 1,623 of 1,624 (99.9%) |
| Wild plant names right | 3,175 of 3,206 (99.0%) | 2,683 of 2,715 (98.8%) |
| Garden plant names right | 726 of 786 (92.4%) | 682 of 728 (93.7%) |
| Harmless wild plants also cautioned | 12.6% | 16.9% |
| Harmless garden plants also cautioned | 21.7% | 25.0% |

## Limits

- About half of photos get a short list or a plant group instead of one name. That is deliberate: the app names a plant only when it is sure enough.
- Garden plants are weaker than wild ones, because bred varieties look less like their species.
- A plant outside the 12,816 species was given a wrong species name 5.7% of the time.
- Danger records are cited to public sources but have not been reviewed by a toxicologist or botanist. A plant with no record is "not assessed", never safe.
- Test photos come from iNaturalist. Blurry, distant or unusual photos will do worse.
- A result is never a statement that a plant is safe to eat, touch or handle.
