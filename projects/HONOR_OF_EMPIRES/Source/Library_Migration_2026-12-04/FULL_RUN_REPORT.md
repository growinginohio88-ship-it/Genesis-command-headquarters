# ART-WO-018 — Full Run Report (coordinator)
**Date:** 2026-12-02 · **Scope:** 6 starting cultures × 8 eras × 3 sizes = **144 masters + 144 runtime WebPs**. Complete.
**Both CEO gates met before starting:** starting-culture direction approved; Woodland proof approved (with the three soft spots redrawn at coordinator judgement, Step 1 below).

## Deliverables
1. **144 masters** in `masters/<culture>/` — all 1600×1600 PNG RGBA, transparent, no plinth. Workers' raw generations retained in `masters/<culture>/raw/` (plus superseded v1s).
2. **144 runtime WebPs** in `runtime/<culture>/` — 512px, q80, RGBA (~5.0 MB total).
3. **Manifest:** `manifest.csv` — all 144 rows `done`.
4. **6 contact sheets** (`contact-sheet-<culture>.png`): all 24 per culture at equal scale on plains `#9aae5c`, labelled by era and size, plus a check strip on home terrain (woodland `#4a7438`, mountain `#8f877a`, plains `#9aae5c`, coastal plains + water edge, desert `#d8bf82`, arctic `#e6edf2`). All six viewed by the coordinator: size step, era progression and terrain identity read in every row.
5. **Two ZIPs** in `~/workspace/your_files/`:
   - `CITIES-WO-018-FINAL-2026-12-02.zip` — INTEGRATION.md, STYLE_BIBLE.md, ROADS_SPEC.md, FULL_RUN_REPORT.md (this file), manifest.csv, runtime/ (144 WebPs), the 6 contact sheets.
   - `CITIES-WO-018-MASTERS-2026-12-02.zip` — masters/ (144 PNGs only; no raw/ generations, no regional_reference/).
6. **This report.**

## Step 1 — Woodland soft-spot redraws (CEO: "redraw what you think")
All three redrawn by the coordinator, v1 masters retained in `masters/woodland/raw/` as `*_v1_superseded.png`, Woodland contact sheet rebuilt (header-clip fixed):
- **Iron tier1** (was faintest, 5.5% opaque): denser hamlet — 5–6 roundhouses, palisade hint, forge with smoke, watchtower. Now **10.3%**, still clearly below its medium (26.8%).
- **Renaissance tier2** (square read as a plain village green): paved stone square with a central fountain, market stalls, taller civic hall. Now **21.6%** (was 14.6%), between small (11.4%) and large (43.0%).
- **Bronze tier3** (sparse middle): interior filled — more houses, stilt granaries, woodpiles, paths. Now **45.2%** (was 34.8%).
No other Woodland file changed. Size step monotonic in every Woodland era.

## Step 2 — The five cultures (one worker per culture, 24 files each)
| Culture | Files | Regens | Size step (opaque % tier1 / tier2 / tier3) | Identity |
|---|---|---|---|---|
| Mountain | 24/24 | 0 | 7.3–14.4 / 21.6–29.8 / 36.8–51.3 | Stone terraces on a slope, terrace temple/fortress |
| Plains | 24/24 | 0 | 8.1–12.0 / 15.9–25.1 / 31.5–47.4 | Open grassland, granaries, corrals, market hall |
| Coastal | 24/24 | 1 | 9.0–16.5 / 21.3–34.6 / 40.5–54.2 | Harbour town, water at the edge, lighthouse from Medieval |
| Desert | 24/24 | 0 | 8.6–10.2 / 16.7–22.7 / 33.3–45.0 | Mud-brick, oasis pool + palms, caravan market, mosque/temple |
| Arctic | 24/24 | 0 | 7.3–11.3 / 17.7–27.8 / 38.8–47.6 | Snow in every era, turf cabins, ice palace spire |

Size step monotonic in **all 48 culture/era rows** (verified by measurement, 0 failures). No snow outside Arctic. No church/cathedral/onion dome anywhere. No text, no plinth, no white box on any file (checked on plains green and on each home terrain).
- **Coastal's 1 regen:** Future tier1 v1 was the classic faint-small defect (4 tiny domes on disconnected ground patches with white gaps). Regenerated once with "one single connected painted ground patch, buildings grouped closely"; v2 passes. V1 retained in `masters/coastal/raw/` as `era_08_future_city_tier1_v1_superseded.png`.

## QA — the enclosed-white rule, and where it broke (coordinator findings)
The standardised background removal is border flood-fill (min-channel >235) + enclosed near-pure-white removal (>2000 px components). It was safe for the Woodland proof. **It is NOT universally safe** — three failure modes found and fixed in this run, all caught by before/after visual checks:
1. **Flat white domes (Future tier1s).** Plains Future tier1 lost all four domes to the rule (components 2,800–3,600 px). Re-normalised border-only; domes intact. Same risk class found in Mountain Future tier1 (pod tops eaten) and Coastal Future tier1 — both re-normalised border-only and verified.
2. **Arctic snow ground.** The rule ate the painted snow itself: 22 of 24 Arctic files had enclosed removals, some components up to ~79,000 px, leaving green holes in the snow. **All 24 Arctic files re-normalised border-only**; snow is now solid and continuous on the contact sheet, with no unpainted white gaps left inside settlements (the worker's shaded-snow interiors held).
3. **Modern whitewash/glass (Coastal Modern tier2).** 12 enclosed components (~70,000 px total) removed — visually verified as unpainted white gaps between buildings, not content; buildings intact. No repair needed.
Files verified visually after repair: Plains Future tier1, Mountain Future tier1/2, Coastal Future tier1, Arctic Medieval tier1, Arctic Ancient tier1. Desert Future tier1/2 and Coastal Future tier2 removals were checked the same way and were gaps, not content.
**Lesson recorded in `normalize.py`:** the tool now takes `--no-enclosed` and warns when a file's total enclosed removal exceeds 5,000 px. Rule for future runs: **any file with a large enclosed removal gets a visual before/after check before acceptance; Future/Arctic/Desert white content is never passed through the enclosed rule blind.**

## Judgement calls and soft spots (kept, flagged for the CEO)
- **Plains:** Renaissance tier3 landmark is a tall steep dark-roofed market hall with small turrets — reads as a civic hall, no cross or dome, but the most church-adjacent silhouette in the batch. Future tier1 is the faintest Plains file (white domes on grass). Industrial tier2 mill reads partly as a watermill (same call as Woodland, kept). Industrial tier3 has a small train on the rail siding.
- **Mountain:** Medieval tier2 temple has a small bell cupola (no cross/spire/nave — kept, reads as a temple). Renaissance tier3's great temple is a classical domed temple (kept). Future tier1 pods read slightly like caravans/RVs at full zoom (kept — at map size they read as pods). Medieval/Modern tier1 are the faintest Mountain files. Industrial has no wall ring (factories/chimneys/mine works carry the era, same call as Woodland).
- **Coastal:** Future tier1 v2 has ~8 pod/dome buildings rather than the brief's 3–5 (the grouping needed for a connected ground patch pushed the count up; still reads as a small village once normalised). Bronze tier2's harbour shrine sits outside the palisade gate, on the beach (kept — reads as a shore shrine). Modern tier1's boats sit beached on the quay (kept). Industrial tier2's paddle steamer is the largest single boat in the batch (era-correct, kept). Industrial has no wall ring (quay/factories carry the era).
- **Desert:** Future tier1 is the palest file (white pods on sand; palms and solar panels keep it readable). Industrial tier3's great temple is a tall brick tower that could also read as a factory tower (kept — tallest thing, beside the rail siding). Renaissance tier3's domed temple is columned and classical (kept). Iron tier2's small temple is not distinct from the other houses (the watchtower carries the medium). Future tier3's spire is very tall and thin (strong landmark, slightly top-heavy).
- **Arctic:** Future tier1 has a small glowing crystal energy structure (a prop, not a landmark building). Industrial tier1 sled tracks read faintly rail-like (read as sled tracks in context). Industrial tier2 has a low timber fence ring, not a full wall (factories/chimneys carry the era). Bronze/Iron tier2 "small landmark" is a slightly larger hall cabin rather than a distinct building (tier3 great hall is the clear landmark). Medieval tier3 great hall is a steep multi-gabled timber hall (no cross/spire/dome — does not read as a church).
- **Woodland (from the proof, still standing):** Ancient grass/dirt patches inside palisades; stone detailing on Ancient; no wall ring on Industrial; steep A-frame halls on Iron/Medieval tier3 (timber with knotwork); one tiny orange car on Modern tier3; solar array on Future tier3; Industrial tier2 sawmill reads partly as a watermill.

## Scope compliance
Starting cultures only. Nothing from `regional_reference/` was promoted into a starting-culture slot (the flavour bridge is flavour, not file reuse). One culture per worker, one file per generation, no multi-culture sheets. No worker edited `manifest.csv` or built runtimes. Game repo untouched. The two workers whose exec calls failed during their runs (exit 1 / exit 2) still delivered complete batches — every file was verified on disk by the coordinator (120/120 raw files, 1600×1600, canonical names).

## What would change how a future run should be briefed
1. **Interior ground, verbatim, in every prompt** — the single most valuable line. It eliminated the Woodland proof's defect entirely: 0 white-interior defects across 120 files (vs 3 + 7 partials in Woodland). Keep it, adapted to each culture's ground (grass / sand / snow / stone).
2. **The enclosed-white rule is not safe blind** (see QA above). Future runs: border flood-fill by default; enclosed removal only with a per-file visual check, never for Future/Arctic/Desert white content.
3. **Future tier1 needs a grouping clause from the start:** "one single connected painted ground patch, buildings grouped closely" — the generator scatters smalls and leaves white gaps; Coastal's regen proved the clause fixes it.
4. **One worker per culture works, but the media tool caps at 4 generations per response** — a 24-file culture takes 6 generation rounds plus QA rounds as a single worker. The one-worker-per-era split used in Woodland (3 generations each) is faster in wall-clock terms.
5. **The generator ignores the `name` stem** and writes `media-generation-<stem>-<uuid>.png` (and truncates long stems like `era_06_industrial_ww2_city_tie…`); renaming to canonical names is a manual step per batch — verify the rename against call order, not the stem.
6. **Coordinator owns normalisation, manifest, runtimes, contact sheets and ZIPs** — workers deliver raw masters only. No concurrent-edit mess in this run.