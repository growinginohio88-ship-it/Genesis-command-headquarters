# Retail Baron — Source Consolidation Charter

**Approved by:** Mark Ortolani, CEO, Genesis Entertainment — 2026-12-20 (GPT's consolidation rulings approved in full).
**Canonical foundation:** M1's Unity project, Prototype 2.3 line (this repository). GPT's G-series is a
**reference implementation and feature source**, not a patch line. One game, one engine, one repository,
one artistic identity (Living Gilded Miniatures / Baron Style Standard, `Docs/BARON_STYLE.md`).

**Freeze:** No new independent development fork is authorized. Major feature development is frozen until
the consolidation produces the unified Beta candidate (RB-U08). Approved gameplay capabilities from both
lines are preserved — reimplemented where necessary, never discarded for conflicting with the canonical source.

## Canonical rulings

| System | Canonical direction |
|---|---|
| Unity project and runtime | **Muse** — proven compilation and testing |
| Artwork and rendering | **Muse**, following the approved Living Gilded Miniatures standard |
| Company management | **GPT design**, integrated into Muse's architecture (one company ownership system — no competing systems) |
| Franchise and acquisitions | **Muse foundation**, expanded to support genuine multi-store ownership |
| Financial accounting | **GPT design**, simplified and integrated (one financial ledger) |
| Decoration economy | **Muse's Reputation model**, enhanced with meaningful collection rewards (one decoration/Reputation system; one clear benefit per upgrade, no overlapping multipliers) |
| Save architecture | **Muse's schema** (`CurrentVersion = 3`), with controlled version migrations when new systems require them |
| Store progression and specialization | **GPT design** (one progression system) |
| Save integrity improvements | **GPT changes**, validated by Muse (integrated as RB-U02) |
| UI organization | Existing CEO-approved layout (five dock controls in approved positions, plain player-facing language) |

Consolidation invariants: one company ownership system · one financial ledger · one decoration and
Reputation system · one inventory and supplier system · one progression system · one save architecture ·
one authoritative source repository. Reference-model (Python) tests are supplementary evidence only —
compilation, Unity tests, and actual gameplay verification are required for final acceptance.

## Work orders

| Work order | Assignment | Status |
|---|---|---|
| RB-U01 | Establish the single canonical repository and source baseline | ✅ **Complete — 2026-12-20.** This tree initialized as git repo (branch `main`); untouched Prototype 2.3 committed as baseline `6720416a381fafdcb65f5674872da68d1f469430` (3,504 files). Baseline recorded in `Docs/U01_BASELINE_MANIFEST.md`. |
| RB-U02 | Integrate and validate save integrity improvements | ✅ **Complete — 2026-12-20.** See evidence below. |
| RB-U03 | Consolidate company ownership, franchises and acquisitions (GPT company design — multi-store ownership, specialization, superstores, expansion, acquisitions — into Muse architecture on the Muse franchise foundation) | ✅ **Complete — 2026-12-20.** See evidence below. |
| RB-U04 | Integrate simplified financial accounting, suppliers and warehouses (GPT design) | ✅ **Complete — 2026-12-20.** See evidence below. |
| RB-U05 | Consolidate decorations, Reputation and meaningful bonuses (Reputation foundation + collection rewards; luxury satisfaction; checkout patience/speed; training productivity; variety → basket size) | ✅ **Complete — 2026-12-20.** See evidence below. (Variety → basket size lands with RB-U06's cross-shopping, per GPT's own G04 sequencing.) |
| RB-U06 | Integrate store specialization, expansion and megastore progression (GPT design) | ✅ **Complete — 2026-12-20.** See evidence below. |
| RB-U07 | Simplify duplicated systems and remove obsolete implementations | ✅ **Complete — 2026-12-20.** See evidence below. |
| RB-U08 | Compile, test, balance and deliver the unified Beta candidate | ✅ **Complete — 2026-12-20.** See evidence below. (Keystore decision remains the CEO's; the candidate is debug-signed like its predecessors.) |

## RB-U02 — completion record

**Change (only file touched: `Assets/_Project/Scripts/Simulation/SaveData.cs`, +5/−2):** the two G06
save-integrity hunks from GPT's `RetailBaron_2.4_Gameplay_G05_G06.patch`, extracted alone — no other patch
file was applied. The identical change was first verified in a scratch copy during the G05/G06 intake
(`~/workspace/retail-baron/g-series-intake/G05_G06_Intake_Report.md`) before being integrated here.

1. **Restore validates placed decor.** On save restore, each saved decor placement now goes through
   `s.TryPlaceDecor(...)` — the same ownership, wall, overlap and reachability checks as Build mode —
   instead of being added to `PlacedDecor` unconditionally. Invalid or overlapping pieces are not placed;
   they remain owned in the player's tray. A damaged or legacy save can no longer produce an illegal store
   layout, and no purchased decor is silently destroyed.
2. **Reward watermark clamped to current tier.** `HighestRankBonused` is now restored as
   `Math.Max(s.Tier, Math.Min(e.tiers.Count, highestRankBonused))` (was `Math.Max(1, …)`): the current tier
   proves every earlier rank reward was passed, even in older or damaged saves — a restored save can no
   longer re-trigger rank bonuses it already earned below its current tier.

**Schema:** `SaveData.CurrentVersion` remains **3** — unchanged, per the save-architecture ruling.
No migration was needed; the hunks change restore behavior only, not the save shape.

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **92/92 passed, 0 failed** (`testcasecount="92" result="Passed"`, run 2026-12-20 14:52 UTC).
  Evidence: `~/workspace/retail-baron/u02-test-evidence/editmode_u02_results.xml`,
  `unity_editmode_u02.log`.
- PlayMode: **9/9 passed, 0 failed** (full PlayMode suite incl. capture/proof tests, run under `xvfb-run`
  with a graphics device — `-nographics` segfaults this suite in this VM; run 2026-12-20 14:53–14:58 UTC).
  Evidence: `~/workspace/retail-baron/u02-test-evidence/playmode_u02_results.xml`,
  `unity_playmode_u02_xvfb.log`.

## RB-U04 — completion record (finance first: U03 is built on it)

**Built (GPT finance/supplier/warehouse designs, reimplemented in the canonical architecture —
reference source read, never copied wholesale or patched in):**

- **One ledger** — `Simulation/OperatingLedger.cs`. Sales, stock purchases, cost of goods sold
  (tracked per basket at pick time via `Shelf.StockCost`/`TakeOne`, so COGS is what stock
  actually cost), stock losses (walkout bags), Town income, acquisition spend, and accrued
  wages/rent/utilities at GPT's published rates (cashier $16.50/h, stocker $17.25/h, rent
  $32/shift and utilities $8/shift at tier 1 scaling with tier, 30 business-minutes per real
  minute). All money rounds to whole cents on every entry; sub-cent accrual carries forward.
  Bills accrue only while a store is open and auto-pay down to the $10 recovery float;
  shortfalls stay due, never forgiven. `CommittedCash = Reserve + Due`;
  `AutoSpendableCash = Cash − CommittedCash` gates ALL automatic spending (stocker refills,
  warehouse orders, branch openings/expansions/fixtures/upgrades). Manual purchases are
  never blocked: they fire `OnSpendWarning` when they dip into committed cash (HUD toasts it).
  The ad-hoc cash checks this superseded are gone — every debit now flows through the ledger's
  budget rules or the manual-warning path. There is no second accounting path.
- **One supplier model** — `Simulation/SupplierQuotes.cs`: Standard (list, no freight),
  Regional (5% off + $2), Bulk (12% off + $4.50, 12+ units), compared on whole invoices.
  Player opt-in via `CompareSuppliers` (Finances sheet); Standard is the default and
  reproduces the pre-U04 restock math exactly. Restocking (manual, stocker and Restock All)
  buys through quotes; a compared Restock All is a single invoice allocated across shelves
  pro-rata so shelf cost bases sum exactly to the invoice. Flat restock costs are replaced.
- **One warehouse** — `Simulation/WarehouseState.cs`: 96-unit shared stockroom, prepaid
  12-unit batches at the best quote, capacity counts incoming lots, supplier-dependent
  delivery times (12/24/36 s) advanced only by the flagship's tick, ready goods transfer to
  shelves at their original invoice cost with no second charge or purchase entry. Restock
  paths always draw ready warehouse goods before buying.
- **UI** — More → Finances sheet (`UI/GameHudFinances.cs`): cash/committed/spendable, the
  books (sales, COGS, gross/operating profit, bills, Town income, acquisitions), reserve
  presets ($0/$25/$100/$500), supplier comparison toggle, warehouse status + per-product
  batch ordering. No new dock controls; existing layout untouched.

**Deliberate simplifications vs the GPT passes (recorded, not silent):** staff off-duty
toggles are not implemented (canonical staff are always on duty; wages accrue for all hired
staff while open); offline earnings do not accrue bills (the canonical offline model prices
profit as margin on already-paid stock and books it as such — bills accrue during live
open-store time only); per-product price overrides from GPT's supplier pass are out of
U04 scope (canonical pricing is per-department).

## RB-U03 — completion record

**Built (GPT company design on the Muse franchise foundation — ONE company system;
`OpenFranchise` remains the prestige mechanic and now carries the company with it):**

- **`Simulation/Company.cs`** — the flagship plus up to 3 branch stores, unlocked at
  flagship tier 2, in 8 specializations (Fresh market, Grocery, Bakery, Electronics,
  Auto shop, Garden shop, Department store, Superstore — GPT's formats and starter
  assortments). A branch is a real headless `StoreSimulation` trading on its own layout,
  staff and prices. There is one wallet, one ledger, one warehouse, one supplier choice:
  `Attach`/`Publish` point each branch at the flagship's shared state around every tick
  or management action, sequentially on the game thread.
- **Opening** is one verified invoice — site fee $2,500 + the format tier's expansion
  costs + fixtures + opening stock + a cashier and a stocker — quoted up front, charged
  once, refused unchanged if the quote moved (`expectedQuote`), and gated by spendable
  cash. Branches never earn the flagship's goal rewards or rank-up gifts, and Town
  businesses stay the flagship's alone. Branch management: restock (automatic budget,
  warehouse first), expansion (exact tier price, no rank bonus), stocked-fixture purchase
  (one combined quote-verified invoice, placed only if a legal spot exists), staff
  upgrades (expected-level verified). Company growth metrics (stores, stocked
  departments, full-line stores, served) are derived, never paid.
- **Acquisitions** remain the flagship's rival buyouts (the Muse foundation), now booked
  into the shared ledger as acquisition spend, with rival income booked as Town income.
- **Franchise** — `GameLoop.OpenFranchise`: branches persist through prestige; the ledger,
  warehouse and supplier choice carry inside `StoreSimulation.OpenFranchise`, and when
  branches exist the company cash is preserved plus the franchise bonus.
- **Offline** — flagship settles first, then each branch against the updated shared cash
  (`Company.SettleOffline`, idempotent per receipt); the Welcome Back card reports branch
  earnings and unpaid bills.
- **UI** — More → Your Company sheet (`UI/GameHudCompany.cs`): company summary, flagship
  and branch cards (restock/expand/staff/add-fixture), and per-format opening cards with
  live quotes. No new dock controls.

**Deferred, explicitly (not faked, nothing half-wired):**
- *Timed bid auctions for rival acquisitions and RegionalMarket standings* (GPT
  `RegionalMarket.cs`/`AcquisitionBid`): acquisitions stay instant buyouts this pass —
  GPT's own G03 record lists competitor acquisitions as outstanding on their line too.
- *Physical branch visits and manual branch layouts* (GPT G03 item 3): branches are
  managed, not visited, by design here. The sim API (`Company.TryAddBranchFixture`)
  accepts any fixture/product; the Company sheet currently offers growing the fixture
  kinds a branch already runs — a full branch fixture catalog picker is future UI work.
- *Superstore composition as a progression system* is RB-U06; U03 delivers the ownership
  substrate it needs (multi-store ownership, per-store tiers, shared inventory/finance).

## RB-U05 — completion record

**Built (GPT G05 collections on the canonical Reputation model — ONE decor/Reputation
system; GPT's traffic-% set bonus is superseded by the decoration-economy ruling and
was deliberately NOT imported):**

- **Collections, derived not saved** — `StoreSimulation` gains GPT G05's three sets,
  built only from pieces already in the canonical catalog: Welcoming Shop (Imperial
  Palm, Court Flowers, Laurel Bench — finish from Rank 1), Palace Collection (Palace
  Palm, Gilded Sconce, Imperial Wall Banner — Rank 3), Imperial Collection (Imperial
  Crest Rug, Crowned-Cart Crest Sign — Rank 5). Completion is derived from placed
  decor (`DecorCollectionPlaced/Size/Missing/Rank`, `CompletedDecorCollections`):
  distinct pieces only, duplicates never count twice, and lifting a piece breaks the
  set — no banked or permanent buff. **No save fields: schema stays v4**, proven by a
  round-trip test that re-derives two completed sets from restored placements.
- **The reward is Reputation support** — each set complete right now adds a flat
  `CollectionRepPerSec` (0.02/s, the scale of a fully-rated floor's decor support) to
  `RepDriftPerSec`, flowing through the one Rep value into its existing traffic,
  patience and basket effects. Placing the completing piece fires `OnCollectionComplete`
  (HUD toast + Baron delight); re-completing after a lift announces again.
- **Bonus-discipline audit (GPT §3), recorded in code at the collections API** — every
  decor/Reputation input enumerated: pieces → DecorRating (cap 15) → saturating drift
  support; completed sets → flat drift support (same single Rep channel, ADDED, never
  multiplied); floor decor near the till → QueueCalm patience, the ONE decor→patience
  input (collections grant no patience); events (checkout/walkout/empty shelf), price
  fairness and campaign nudges are the remaining Rep writers, each with its own single
  benefit. No double-count was found between the decor inputs; nothing was removed —
  the audit's outcome is that the two decor channels stay separate by benefit (Rep
  support vs checkout-area patience) and the new reward joins only the Rep channel.
  Training → scan speed and checkout service were already single-benefit (U04-era
  code) and are unchanged.
- **UI, existing layout only** — the Decor sheet gains a Collections section (one card
  per set: pieces placed, missing piece names, the reward in plain language, live via
  the sheet refresh); the rank-up celebration now names the collection the new rank
  makes finishable and its missing pieces. No new dock controls.

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **122/122 passed, 0 failed** — the 115-test U03/U04 baseline preserved and
  grown by 7 `DecorCollectionTests` (set/catalog parity, distinct-piece counting,
  completion/lift semantics, exact drift step under a saturated rating term, duplicate
  copies, completion event, v4 round-trip). First run was 121/122: the drift test's
  own setup accidentally completed the Imperial set during saturation; the setup was
  corrected and the re-run is green. Evidence:
  `~/workspace/retail-baron/u05-u06-test-evidence/editmode_u05_results2.xml`
  (first run `editmode_u05_results.xml`), `unity_editmode_u05_2.log`.
- PlayMode: **9/9 passed, 0 failed** (under `xvfb-run` with a graphics device).
  Evidence: `~/workspace/retail-baron/u05-u06-test-evidence/playmode_u05_results.xml`,
  `unity_playmode_u05.log`.
- No APK built — RB-U08 owns the unified candidate.

## RB-U06 — completion record

**Built (GPT G04 progression design on the canonical line — ONE progression system;
GPT's Python models were targets only, all acceptance is the Unity evidence below):**

- **Cross-shopping (variety → basket size, the one clear benefit of variety)** —
  `StoreSimulation.StockedDepartmentCount` counts distinct departments with goods
  actually on the shelves (placed + assigned + stocked; an empty fixture is not
  variety). From Rank 3, `CrossShopBonus` adds +5 basket-chance points per stocked
  department beyond two, capped at +20, ADDED to the Reputation basket chance in the
  single `BasketChance` model (cap 0.95) — never multiplied. While cross-shopping,
  target picking weighs a stocked shelf from a not-yet-picked department at 1.5×
  (GPT's rule); empty shelves get no pull. The offline estimate now shares
  `BasketCapacity`/`BasketChance` with live spawning (GPT's rule that the two never
  drift apart), replacing the raw multiItemChance geometric.
- **The megastore step — Tier 5 opens concrete content** (the deep scan's "unlocks run
  dry after Tier 4" finding): the top tier's floor extension rises to **16 fixtures**
  (was 12; `EconomyDefaults` and the serialized `Economy.asset` changed together,
  earlier tiers untouched); at Rank 5 with 4+ stocked departments the basket grows to
  4 items (`BasketCapacity`); and a Rank 5 store stocking every department is a
  **Superstore** (`IsSuperstore`, measured on the canonical catalog's 7 departments —
  GPT's 8th, Frozen Foods, has no canonical department; frozen goods price under
  Fresh Market by the pre-existing slot mapping, unchanged here). The U03 Superstore
  branch format (8 fixtures) now opens as a genuine full-line store and counts in
  `Company.Growth`'s full-line metric, which a test proves end to end.
- **Specialization deepening through the one sim** — branches ARE StoreSimulations,
  so cross-shopping, basket capacity and the 16-fixture top tier apply to every
  branch with no second system: a Department-store branch earns the same +5% variety
  bonus, a Bakery specialist keeps the baseline basket rules (GPT: specialists
  unchanged), and branch expansion (U03) now reaches the same Rank 5 floor.
- **UI, existing layout only** — rank celebrations advertise the perks (cross-shopping
  at Rank 3; the megastore step at Rank 5, per GPT's expansion-preview rule), and
  every Company-sheet store card now reports its stocked-department count, variety
  basket bonus and SUPERSTORE state (GPT G04's department report, per store). No new
  dock controls. **No save change: schema stays v4** — all U06 state is derived from
  tier, shelves and stock.

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **132/132 passed, 0 failed** — the 122-test U05 baseline preserved and
  grown by 10 `ProgressionTests` (distinct-department counting incl. empty/tray
  exclusions, the full cross-shop curve and cap, basket-capacity gating, chance
  arithmetic, variety monotonicity, per-tier shelf caps, flagship Superstore state,
  the Superstore branch opening full-line, branch deepening/specialist baseline, and
  the offline estimate pinned to the live basket model with hard numbers). Notably
  the pacing guards stayed inside tolerance with cross-shopping live from Tier 3.
  First run was 129/132 — all three failures were defects in the new tests themselves
  (a cumulative-stocking helper that re-stocked the same departments, a float
  tolerance, and a Tier 3 store asked to stock Tier 4 departments); fixed and re-run
  green. Evidence: `~/workspace/retail-baron/u05-u06-test-evidence/editmode_u06_results3.xml`
  (earlier runs `editmode_u06_results.xml`, `editmode_u06_results2.xml`),
  `unity_editmode_u06_3.log`.
- PlayMode: **9/9 passed, 0 failed** (under `xvfb-run` with a graphics device).
  Evidence: `~/workspace/retail-baron/u05-u06-test-evidence/playmode_u06_results.xml`,
  `unity_playmode_u06.log`.
- No APK built — RB-U08 owns the unified candidate.

**Deferred, explicitly (carried from U03/U04 and G04's own outstanding list — not
faked, nothing half-wired):**
- *Physical multiple tills* (GPT G04 handoff): the engine still has one checkout
  position with multiple cashier jobs. A placed-till collection is a layout/save
  project of its own; not started here.
- *Physical branch visits and manual branch layouts* (GPT G03): branches remain
  managed, not visited — unchanged from U03.
- *Timed bid auctions and RegionalMarket standings*: acquisitions remain instant
  buyouts — unchanged from U03.
- *New catalog products/departments* (GPT G04, tied to the RB-A05-R art order):
  U06 stocks only departments and products that already exist in the canonical
  catalog. A Frozen Foods department would also retire the deep scan's A4 pricing
  quirk (frozen goods under Fresh Market); it needs art + catalog work, not a
  progression pass.
- *Permanent company titles/rewards for growth milestones*: `Company.Growth` and
  `IsSuperstore` are derived state and pay nothing, per GPT G04's own caution —
  any paid milestone system needs persisted claim state and a CEO ruling.

## RB-U07 — completion record

**Removed / consolidated:**

- **InitTestScene scratch scenes** — 25 Unity Test Framework temp scenes (50 files with
  metas) that had crept into the repo are deleted, and `.gitignore` now covers
  `/Assets/InitTestScene*.unity[.meta]` so PlayMode runs never re-commit them.
- **The legacy FTUE teacher (deep-scan A5)** — one teaching path remains: the 2.1 setup
  checklist. `FtueCard.Layout` and its pre-2.1 copy ("Pick the Fresh Market shelf card…
  Place both starter shelves, then tap Done… Quick Layout") are deleted from `Ftue.cs`;
  step 0 now completes silently at the first opening and the tracker starts teaching at
  the till (Scan/Restock/Grow + the two coach cards, whose copy matches the live game).
  The HUD step label renumbered to the cards the player actually sees ("Step N of 3").
  Two checklist defects fixed in `GameHudProto21`: the final step was hardcoded
  `Mark(false)` and could never check — it now reads the real `StoreOpen` state (the
  card retires the moment it checks, as `TryOpenStore` flips `SetupDone` with it); and
  the checklist no longer hides in Build/Layout mode, where its steps are performed.
  Proven by `U07ConsolidationTests.NoFtueCardDuringSetupChecklistOwnsIt` plus the
  pre-existing RevampTests FTUE suite, unchanged and green.
- **Superseded GPT models — verified absent, nothing to remove:** grep over the canonical
  scripts finds no `CompanyNetwork`, `RegionalMarket`, `AcquisitionBid`, `SetBonus`,
  `DecorTraffic` or traffic-% decor code anywhere (U03/U05 reimplemented those designs
  on the canonical systems; the only mention of GPT's traffic-% model is the U05 audit
  comment recording its supersession). The pre-U06 offline geometric is likewise gone:
  `AutomatedProfitPerSec` shares `BasketChance`/`BasketCapacity` with live spawning, and
  the `multiItemChance` field that remains is a live input to `BasketChance`, not an
  orphan. No orphan callers were found.

**Deep-scan defects fixed (in U07 scope):**

- **A3 — pricing honesty.** `PriceOf` already multiplied in the Premium upgrade (×2.2 at
  max) and the franchise bonus (+25% each), but `DemandFactor` and the Reputation
  gouging check read only the department dial — the bonuses raised prices at zero
  demand cost. Both now read `EffectivePriceMult` (department × `GlobalPriceMult`), so
  "pricing matters" holds late-game. Exactly 1 with neither bonus owned, so early game
  is untouched. Proven by three new tests (Premium costs demand in every department,
  franchise bonus costs demand, max Premium reads as gouging to Reputation).
  **Balance consequence, measured and recorded, not hidden:** the pacing guards were
  calibrated on the exploited economy. The unchanged bot (seeds 1–3) now runs the chain
  in 27.7 min active / 29.3 min casual (probe with Premium capped at its goal-required
  level 1: 23.6 / 29.1 — the lengthening is the honest economy itself). `PacingTests`
  baselines were re-set to the honest numbers at the SAME ±10% tolerance, with the
  reasoning written into the test header; Premium's shop copy (defaults + serialized
  `Economy.asset`) now discloses the tradeoff.
- **B5 — owned audio, wired.** The WO-10 clips that shipped with no `SoundBank` slots
  and were never played now all have slots, bank assignments and call sites: store
  ambience (looping room tone in `AudioDirector`, Sound-gated), footsteps
  (`PuppetRig` gait beats → globally throttled `PlayFootstep`), Baron chuckle (goal and
  rank-up celebrations in `JuiceDirector`), basket rattle (new `StoreSimulation.
  OnItemPicked` event, fired where a shopper bags an item), shopper-happy (completed
  sales, 5 s cooldown), sheet open/close (the `GameHud.Toggle` choke point), and the
  TownTheme (swaps in on `TownView.Visit`, restores on `Return`). Every new verb has a
  synthesized fallback in `AudioDirector`, per the bank's never-silent rule. The rival
  ambience loops (Voltage/Bloom/Page & Quill) remain unslotted: their only honest call
  site is inside a visited rival, whose walkers use `PersonAnimator`, not the audio
  hook — noted as a leftover, not faked.
- **A6 — TownView magenta rival sign.** The sign was a Quad carrying a runtime
  `Shader.Find("Universal Render Pipeline/Unlit")` material mutated transparent after
  creation; it rendered as Unity's error magenta and sampled `sprite.texture` across
  the whole quad, ignoring the sprite rect. It is now a `SpriteRenderer` on the
  pipeline's own sprite shader (always included, nothing to pin), scaled to the banner
  board from the sprite's bounds; the buyout crest swap sets the sprite instead of a
  texture. New PlayMode `TownSignTests` — the first test ever to visit the Town —
  asserts the shape for all three signs and pixel-checks a rendered visit frame for
  error magenta (0 found; frame visually verified, Voltage sign art crisp).

**Known leftover, explicitly out of U07 scope:** the interior floor brightness (deep
scan B1) — a white-tint URP Lit floor under a strong key light; the real fix is an
interior relighting pass, not a simplification. Carried to the U08 report's leftover
list unchanged.

**Explained test-count changes:** EditMode 132 → **136** (+4 `U07ConsolidationTests`);
PlayMode 9 → **10** (+1 `TownSignTests`). No baseline test was removed or weakened;
the two `PacingTests` baselines changed value only, per the explained re-baseline above.

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **136/136 passed, 0 failed** (first run 134/136 — the two pacing guards,
  resolved by the explained re-baseline above; re-run green). Evidence:
  `~/workspace/retail-baron/u07-u08-test-evidence/editmode_u07_results2.xml`
  (first run `editmode_u07_results.xml`; probe `probe_results.xml`),
  `unity_editmode_u07_2.log`.
- PlayMode: **10/10 passed, 0 failed** (under `xvfb-run` with a graphics device).
  Evidence: `~/workspace/retail-baron/u07-u08-test-evidence/playmode_u07_results2.xml`,
  `unity_playmode_u07_2.log`; Town frame `~/workspace/retail-baron/u07-renders/u07_town_sign.png`.
- No APK built — RB-U08 owns the unified candidate.

## RB-U08 — completion record

**Delivered: the unified candidate** — `Retail_Baron_Unified_2_4.apk`, **v2.4 / code 9**,
69,913,723 B (66.7 MiB, under the 95 MB ceiling), SHA-256
`26521a9b91b59166a91a02205c1f2fcb48c54602747dae257d6589b02597ee88`, debug-signed
(Android Debug cert, as 2.1–2.3; release keystore remains the CEO's decision).
Full report: `Docs/U08_UNIFIED_CANDIDATE_REPORT.md`.

**Validation (the exact tree that built, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **136/136 passed, 0 failed**; PlayMode: **10/10 passed, 0 failed**
  (under `xvfb-run`). Evidence: `~/workspace/retail-baron/u07-u08-test-evidence/
  editmode_u08_results.xml`, `playmode_u08_results.xml`.
- **Shader scan PASS:** 56 shader objects; the APK's full object-type census is
  identical to the 2.3 build's (empty diff); every runtime `Shader.Find` target
  (now only URP Lit in shipped code) is present and pinned.
- **Save migration smoke:** v3 → v4 migration test green in the run above; schema
  unchanged since U04 (v4).
- Build route note: Unity's internal Gradle invocation failed on the known
  daemon-dispatch defect (its command-line jvmargs override drops the IPv4 flag);
  the Unity-generated Gradle project was completed via the established manual
  route (`assembleRelease --offline`) — BUILD SUCCESSFUL, log
  `unity-build/logs-u08/gradle_manual_u08.log`.
- **Label discipline:** this is the unified Beta candidate as RB-U08 names it —
  consolidated, compiled, test-verified. It has **no real-device proof**; the phone
  verdict is the next gate and is Mark's.

**The consolidation program RB-U01–U08 is complete.** One company ownership system,
one financial ledger, one decoration/Reputation system, one inventory/supplier
system, one progression system, one save architecture, one repository — per the
rulings at the head of this charter. Everything deferred is listed, with its home,
in the U08 report; nothing was half-wired to make the list shorter.

## RB-W1 — completion record (Phase W, first order — 2026-12-20)

**Ordered by Mark after the consolidation: collections give PROPORTIONAL per-piece
bonuses (never all-or-nothing; "punishments minimum, rewards high"), Reputation expanded
(a cleanliness input, more consequential), on the canonical tree at v2.4.**

- **Collections, proportional (replaces the U05 all-or-nothing step)** —
  `CollectionRepSupport` is now the sum over sets of
  `CollectionRepPerSec × (placedCount / setSize)` plus, per complete set, a completion
  bonus of `0.5 × CollectionRepPerSec`: a full set pays **1.5 × 0.02 = 0.03/s**, a
  2-of-3 set pays 0.0133/s, lifting one piece from a complete set drops it to the
  proportional share of what still stands (bonus gone, other pieces untouched).
  Duplicates never count, completion is still derived from placement, `OnCollectionComplete`
  still fires only on the completing placement, and there is **no save change for
  collections (schema stays v4)**. The U05 bonus-discipline audit comment at the
  collections API was rewritten for the proportional model: still the single Rep drift
  channel, added, never multiplied.
- **Cleanliness (new single-benefit Rep input)** — `StoreSimulation.Cleanliness` 0..100,
  starts 100. Every completed shopper visit (checkout, walkout or no-purchase exit — all
  pass through `Leave`) leaves `MessPerVisit = 0.35` mess, floored at 0 (~100 busy visits
  ≈ −35 if nobody cleans). Rep drift gains one term (`CleanlinessDriftPerSec`, forgiving
  curve): ≥70 → up to **+0.01/s** scaled by (Cleanliness−70)/30; 40..70 → neutral;
  <40 → down to **−0.03/s** scaled by (40−Cleanliness)/40. Cleanliness touches nothing
  but Rep drift (recorded in the audit comment). **Cleaning:** stockers auto-clean inside
  `UpdateStockers` — an idle stocker (phase Idle) restores **+6/s** while cleanliness is
  below 90 AND no placed, assigned shelf sits below the refill threshold unclaimed;
  restocking always wins. Exposed as `CleaningStockers` / `IsCleaning`.
  **Persistence:** cleanliness IS saved — `SaveData.cleanliness` is an additive v4 field
  with a −1 sentinel: JsonUtility leaves it at −1 in pre-W1 saves and Restore maps any
  negative/NaN value to a tidy 80 (never a dirty 0). **Schema stays v4**; proven by a
  round-trip test (42 restores as 42; −1 restores as 80).
- **Reputation consequence — verified, no constants changed.** Measured from the code:
  arrivals — `RepMult = 0.35 + 0.65 × Rep/100`, so Rep 20 → 0.48 vs Rep 90 → 0.935
  (spawn interval ~1.95× faster at Rep 90); patience — `0.85 + 0.30 × Rep/100`, Rep 20 →
  0.91 vs Rep 90 → 1.12 (+23%); basket — `multiItemChance × (0.8 + 0.4 × Rep/100)`,
  0.396 vs 0.522 at multiItemChance 0.45 (+32%). Every swing is far above the 5%
  negligible threshold, so no constant was adjusted; three W1 tests pin the DIRECTION
  (strictly better arrivals/patience/basket at Rep 90 vs 20, plus a material-arrivals
  magnitude pin).
- **UI, existing layout only** — the Decor sheet Collections header now reads "every
  placed piece helps… finish a set for the full bonus on top", and each set card shows
  "X of Y pieces — bonus +Z%" (Z = placed share % + 50 when complete, i.e. a full set
  reads +150%) with a plain "Reputation help: none yet / small / growing / full + bonus"
  line; missing pieces listed as before. No new dock controls.

**Explained test updates:** `DecorCollectionTests` — 5 support assertions moved from the
old all-or-nothing values to the proportional ones (2-of-3 now pays 2/3 share instead of
0; a complete set pays 1.5× instead of 1×; lifting from complete leaves the remaining
share instead of 0; the drift-step test now expects (1.5 − 2/3) × CollectionRepPerSec;
the round-trip expects 2 sets = 3 × CollectionRepPerSec). No test was removed or
weakened in semantics; set/catalog/completion/event behaviour is unchanged.

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **151/151 passed, 0 failed** — the 136-test U08 baseline preserved and grown
  by 15 `W1Tests` (proportional shares, completion bonus, lift behaviour, duplicate
  shares, the cleanliness curve and drift flow, exact mess per visit, the zero floor,
  stocker cleaning duty / restock priority / clean-store no-duty, v4 persistence +
  legacy-tidy restore, and the three Rep-direction pins). Evidence:
  `~/workspace/retail-baron/w-series-test-evidence/editmode_w1_results.xml`,
  `unity_editmode_w1.log`.
- PlayMode: **10/10 passed, 0 failed** (under `xvfb-run` with a graphics device).
  Evidence: `~/workspace/retail-baron/w-series-test-evidence/playmode_w1_results.xml`,
  `unity_playmode_w1.log`.
- No APK built — W-series candidates come later in the phase.

## RB-W2 — completion record (Phase W, second order — 2026-12-20)

**Ordered by Mark in the W-series expansion: the warehouse becomes upgradeable, and
the Finances sheet gains money trends. Philosophy held throughout: punishments
minimum, rewards high — upgrades are pure gain and never blocked, and no existing
player loses anything.**

- **Warehouse tiers (replaces the flat 96)** — `WarehouseState` now has 4 tiers:
  Tier 1 **"Stockroom"** capacity **24**, Tier 2 "Back Room" **48**, Tier 3 "Warehouse"
  **96**, Tier 4 "Distribution Centre" **160 + faster deliveries** (new orders placed
  at Tier 4 ship at **×0.6** delivery time; the multiplier is read at order time, so
  in-flight lots keep the ETA they were promised). Upgrade costs: **T2 $150, T3 $400,
  T4 $900** — kept exactly as ordered; checked against the economy they are not
  absurd: starting cash is $200 (the first step is reachable in the opening game),
  and the whole ladder costs less than half a branch opening ($2,500 site fee).
  Purchases go through the ledger's manual-purchase path
  (`StoreSimulation.TryUpgradeWarehouse`, the TryBuyUpgrade pattern): charged from
  cash, **never blocked by committed cash/reserve** — dipping into it fires
  `OnSpendWarning` — and refused only at the top tier or when the cash isn't there.
  **NEW games start at Tier 1 (24).** Capacity still counts incoming lots, unchanged.
  **UI:** the Finances warehouse card shows the tier name, used/total capacity, the
  next tier (name + capacity, noting faster deliveries at Tier 4) and an upgrade
  button with the cost, or a "Top tier" state. No new dock controls.
- **Migration (critical rule, implemented and tested)** — existing v4 saves were
  written with an effective capacity of 96. `SaveData.warehouseLevel` is an
  **additive v4 field with sentinel 0** (the W1 cleanliness pattern): a pre-W2 save
  leaves it 0 and `WarehouseState.Restore` maps 0 to the tier whose capacity is ≥96 —
  **Tier 3** — so no existing player loses space. **Schema decision: stays v4** —
  the additive-with-default field round-trips cleanly through JsonUtility and the
  ledger copy, so no v5 bump or migration step was needed.
- **Money trends (one ledger, no second accounting)** — the period boundary is the
  one already in the code: **one in-game shift = `OperatingLedger.ShiftHours` (8)
  billable business hours** on the bill-accrual clock (30 business-minutes per real
  minute ⇒ 16 real minutes of open-store time). The flagship's tick calls
  `OperatingLedger.AdvancePeriod` (flagship-only, like the warehouse clock); at each
  shift close the deltas of the cumulative counters become a bucket: **revenue**
  (sales + Town income), **costs** (COGS + stock purchases + bills paid), **profit**
  (revenue − costs), **closing cash**. The last **7 closed buckets + the live current
  period** are kept as read-only snapshots (`Periods`, `PreviousPeriod`,
  `CurrentPeriod(cash)`), all integer cents via the existing RoundMoney path, and the
  history rides the ledger's save `Copy()` sanitized like every other field.
- **Finances trends view** — a compact "Money trends — this shift vs last shift" card
  in the existing Finances sheet: rows **Cash, Revenue, Costs, Profit**, each showing
  the current value and the delta vs the previous period with a ▲/▼ arrow, coloured
  **green when the change is good** (revenue/profit/cash up, **costs down**), **red
  when bad**, gray when unchanged or while the first shift is still running. The
  delta semantics live in the testable static helper `LedgerTrends`
  (`Goodness`/`Arrow` in `OperatingLedger.cs`), not in UI code.
- **Explained test updates:** `FinanceTests.WarehouseCapacityCountsIncomingLots` —
  new games no longer start at 96, so the test first upgrades to Tier 3 (the old flat
  capacity) before filling; the behaviour under test (incoming lots count) is
  unchanged, and legacy-load coverage is the new W2 migration test. No other baseline
  test touched; no test removed or weakened.

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **166/166 passed, 0 failed** — the 151-test W1 baseline preserved and
  grown by 15 `W2Tests` (ladder constants, new-game T1/24, legacy restore at
  T3/96 + re-save, tier round-trip, upgrade charges/capacity steps, manual-path
  never-blocked-but-warns, T1 over-ordering blocked, T4 ×0.6 delivery on new orders
  only, bucket arithmetic in cents, partial-shift no-close, 7-bucket ring, ledger
  copy persistence, live-tick shift close, delta goodness incl. costs-down-is-good,
  arrows). First run was 165/166: the delivery test compared a product instance
  across two sims that each own an Economy — the test was fixed to use each sim's
  own product; re-run green. Evidence:
  `~/workspace/retail-baron/w-series-test-evidence/editmode_w2_results.xml`
  (first run `editmode_w2_results_run1.xml`), `unity_editmode_w2.log`.
- PlayMode: **10/10 passed, 0 failed** (under `xvfb-run` with a graphics device).
  Evidence: `~/workspace/retail-baron/w-series-test-evidence/playmode_w2_results.xml`,
  `unity_playmode_w2.log`.
- No APK built and no version bumped — W-series candidates come later in the phase
  (CEO hold on builds).

**Deferred, explicitly:** none from this order. (Branch stores share the flagship's
warehouse and ledger, so tiers and trends are company-wide by construction; branch
ticks do not advance the period clock — the flagship's open-store time is the
company clock, the same rule the warehouse deliveries already used.)

## RB-W3 — completion record (Phase W, third order — 2026-12-20)

**Ordered by Mark in the W-series expansion: staff gain quality and morale, pay
becomes a per-role wage-band choice, and stores can hire a manager who automates
bills, restocking and cleaning. Philosophy held throughout: punishments minimum,
rewards high.**

- **Staff records (design choice, smallest honest change)** — cashiers were a bare
  count (`Upg[Cashier]` + transient `CashierJobs`) and stockers a list of agents
  (`Stockers`). W3 adds ONE roster per store, `StoreSimulation.Staff`: a serializable
  `StaffMember` record (role, Speed, Skill, XP, Morale) per hired person, kept sized
  to the hired counts by `SyncStaff()` (called from Tick, hiring, save From/Restore
  and the accessors). **No existing staff API changed** — counts, jobs and agents
  behave exactly as before; cashier job *i* is staffed by cashier record *i*, stocker
  agent *i* by stocker record *i*.
- **Quality & morale (constants, all in StoreSimulation)** — Speed & Skill start at
  **50**, cap **100**, floor **30**. XP: **+1** per completed checkout (to that
  cashier), **+1** per completed restock (to that stocker), **+1/min** on shift to
  everyone; each XP point converts to **+0.25** Speed AND Skill while morale ≥ 40.
  Quality falls ONLY via low morale: below morale 40 it decays **0.1/s** toward —
  never below — the floor of 30; demoralized staff bank XP without converting it.
  Morale 0..100 starts **75**, drifts **0.25/s** toward the band target (Low **45** /
  Fair **70** / Generous **95**) plus workload (overload **−10**: queue > 2× cashiers,
  needy shelves > stockers, cleanliness < 40 for the manager; comfortable **+5**).
  Performance flows through ONE helper, `StaffEfficiency` = **0.75 + 0.5 ×
  quality/100** (base 50 → exactly **1.0×**, the pre-W3 pace; 100 → 1.25×; floor 30 →
  0.90×), wired into cashier scan time, stocker walk/restock speed and the stocker
  cleaning rate (per member; a role-average overload serves role-level callers).
- **Wage bands** — per role: **Low 0.8× / Fair 1.0× (default) / Generous 1.3×** of the
  Fair rates (cashier $16.50/h, stocker $17.25/h, manager $22/h). The sim's Tick
  passes bands + manager headcount into the ONE ledger path
  (`OperatingLedger.Estimate`/`WageRate` band-aware overloads; the pre-W3 signatures
  are the all-Fair special case and are unchanged). **Fair reproduces the pre-W3
  wage amounts exactly** — proven by test, and every pre-existing wage test passed
  untouched. UI: the Upgrades sheet (the staff sheet — Hire Cashier/Stocker already
  live there) gains per-role pay cards with the three bands, live hourly rates and a
  team skill/morale summary, in the new `GameHudStaff.cs` partial. No new dock
  controls.
- **Managers** — new hireable role: **Rank/Tier 3** unlock, **one per store**,
  one-off **$900** hiring fee through the manual-purchase path (never blocked by
  the reserve; warns on breach like every manual purchase), **$22/h at Fair**
  through the same band-aware ledger Estimate. The manager lives in the sim, so
  **branches get managers too** (`Company.TryHireManager`, spendable-cash gated;
  the Company sheet's branch cards gained a manager row, branch card 460 → 550 to
  fit it). Three automations, each a real tick path with counters:
  (a) **bills paid in full when due** — `PayOperatingBills` pays min(Due, Cash),
  overriding the $10 recovery float; cash that can't cover leaves the rest due
  (`ManagerBillsPaid` / `ManagerBillPayments` count it);
  (b) **auto-restock** — `TickManager` refills any placed, assigned, unclaimed
  shelf below the refill threshold through the automatic path, so
  AutoSpendableCash gating applies exactly as for stocker refills
  (`ManagerOrdersPlaced` counts shelves);
  (c) **directed cleaning** — **+2/s** below cleanliness 90 (vs a stocker's +6/s
  active rate), only while `CleaningStockers == 0`, so it never double-counts.
  Flagship hiring is the Manager card in the staff section ("Manager — pays bills,
  orders stock, keeps the store tidy").
- **Persistence — schema stays v4** (the W1/W2 additive pattern): `SaveData` gains
  `staffMembers` (the roster array), `cashierBand`/`stockerBand`/`managerBand`
  (Fair initializers) and `hasManager`. A pre-W3 v4 save restores Fair bands, no
  manager, and a fresh roster at base quality sized to its hired counts — nobody's
  pay policy or headcount changes under them. Branch snapshots carry their own
  roster/bands/manager through the same fields (their treasury fields stay blanked
  as before). Franchise carries the player's bands to the new store; people and
  the manager do not transfer.
- **Explained test updates:** none. No baseline test was touched — Fair-is-default
  made the pre-W3 wage, pacing and cleaning expectations reproduce exactly.

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **189/189 passed, 0 failed** — the 166-test W2 baseline preserved and
  grown by 23 `W3Tests` (roster sync/base stats, XP conversion rate + cap,
  demoralized XP banking, shift XP, driven restock/checkout XP, quality floor and
  slow decay, band morale targets + drift directions, workload adjustments,
  efficiency helper pins, Fair = pre-W3 wages exactly, per-role band scaling incl.
  the manager's $22/h, driven band wages through the sim tick, Rank-3 gate +
  one-per-store cap, branch manager via Company, manager bills-in-full vs the
  float rule without a manager, manager auto-restock + its AutoSpendableCash
  gating, manager cleaning rate and no-double-count with a cleaning stocker, v4
  round-trip of bands+roster+manager, legacy v4 default staff state). Green on
  the first run. Evidence:
  `~/workspace/retail-baron/w-series-test-evidence/editmode_w3_results.xml`,
  `unity_editmode_w3.log`.
- PlayMode: **10/10 passed, 0 failed** (under `xvfb-run` with a graphics device).
  Evidence: `~/workspace/retail-baron/w-series-test-evidence/playmode_w3_results.xml`,
  `unity_playmode_w3.log`.
- No APK built and no version bumped — W-series candidates come later in the phase
  (CEO hold on builds).

**Deferred, explicitly:** staff firing/dismissal (no firing path existed to extend;
hiring is one-way through the upgrade path, as before); per-member visuals (the
roster is data — view-side uniforms already key off Training); the offline estimate
still prices service at the base `ScanTime` (it never modelled individual staff);
manager automation for the flagship is in the flagship's own staff section, branch
managers in the Company sheet — no unified company-wide staff sheet was built.

## RB-W4 — completion record (Phase W, fourth order — 2026-12-20)

**Ordered by Mark in the W-series expansion: shopper archetypes (incl. big
spenders) and THIEVES — tap-to-catch plus a hireable security guard. Philosophy
held throughout: punishments minimum, rewards high; a thief is an EVENT, not
a tax.**

- **Shopper archetypes (the existing knobs, no parallel system)** — every spawn
  draws an archetype from the pinned weights (seeded-RNG distribution test):
  **Regular 55%** (the pre-W4 behaviour, untouched), **Browser 18%** (0.8×
  speed, 1.1× patience, basket exactly 1), **Family 12%** (0.9× speed, 1.3×
  patience, basket cap BasketCapacity+1), **Hurried 9%** (1.35× speed, 0.6×
  patience, basket 1–2), **BigSpender 6%** (1.2× patience, fills a full
  BasketCapacity basket with no chance roll, and target picking weighs shelves
  by shelf price — the priciest shelf weighs up to 1.5× — so premium
  departments pull hardest; modelled with price + basket only, no new
  currency). The knobs land on the Customer (SpeedMult in the one walk step,
  PatienceMult/PatienceMax at queue entry, BasketCap in the spawn roll);
  `Customer.Targets`/`Current` became public so views/tests can read a plan.
- **Pacing — one honest re-baseline, explained in the PacingTests header:**
  the archetype mix changes averages legitimately (Browsers buy 1; Hurried
  patience costs a hands-off player walkouts). Active stayed 27.7 min (inside
  the U07 guard, untouched); casual measured **32.6 min** (+11.4%, just
  outside ±10%) and its guard was re-set to 32.6 at the SAME ±10% tolerance.
  No economy constant was tuned to fit.
- **Thieves (a separate rare role, rolled before the archetype)** — **2.5%**
  of spawns, gated on **Served > 25** (`ThiefMinServed`): never in a new
  game's first minutes. A thief targets 1–3 **stocked** shelves, picks through
  the normal pick path (shelf stock decrements; a per-item loot list remembers
  which shelf each item came off), then flees to the door — he never queues.
  **Escape** books the bag's cost as a walkout loss through the SAME U04 path
  a queue walkout uses (`OperatingLedger.RecordStockLoss`), plus the usual
  per-visit mess; **no Rep penalty**. Exposed state: `Customer.IsThief`,
  `Customer.ThiefState` (Grabbing/Fleeing/Caught/Gone), events
  `OnThiefCaught` / `OnThiefEscaped`, counters `ThievesCaught/ThievesEscaped`.
- **Tap-to-catch** — a grabbing/fleeing thief's view figure carries a live
  `TapTarget` (Kind.Customer) + collider via the existing tap route; a tap
  calls `StoreSimulation.TryCatchThief` and ALWAYS catches (the child's
  route — the skill play is the guard). Resolution (shared with guard
  catches): every grabbed item returns to its shelf (capped at capacity if
  refilled meanwhile), **+$10 cash** booked in the ledger as a recovery
  (`OperatingLedger.Recoveries` / `RecordRecovery` — its own counter, not a
  sale, excluded from period revenue) and **+2 Rep**; the thief despawns.
  Juice: gold burst + toast + haptics in JuiceDirector and the new
  `Sfx.Caught` sound — **synth fallback** (a bright square-wave "gotcha"
  blip in AudioDirector): the SoundBank gained a `thiefCaught` slot but **no
  real clip is assigned yet — flagged, not faked**. Escapes get a quiet grey
  puff at the door, no alarm.
- **Security guard (W3 roster role, flagship only)** — `StaffRole.Guard`:
  **$19/h at Fair**, bands apply (GuardBand), Skill matters, **$250** hiring
  fee through the manual-purchase path, **cap 2 per store**. **Branches get
  no guards** (Company exposes no guard path — stated plainly, per the
  order's flagship-only allowance). Hiring is the Guard card in the staff
  sheet (GameHudStaff, beside the Manager card; the Guard wage-band card
  joins the other roles there). **Placement model shipped: the FULL
  Build-mode ghost flow** — the guard has a post cell
  (`TryPlaceGuardPost`/`GuardPlacementReason`: on-floor, not in a shelf, the
  till, the checkout line or a floor decor; a person, not furniture, so the
  post never enters the blocked grid and can never wall off a route), moved
  via the staff card's "Move post" button or the Build tray's Guard Post
  card (`StoreView.BeginPlaceGuard`, a one-cell ghost like decor's). First
  hire with no post defaults to just inside the entrance. In the view the
  guard is a real figure (stocker cast prefab, navy property-block wash)
  walking a square patrol of radius **2 cells** around the post
  (`GuardPatrolPos`, a pure function of sim Time; two guards patrol out of
  phase). **Catch resolution is the deterministic-at-exit model** (chosen
  over per-second radius rolls for testability): as a fleeing thief crosses
  the exit, each guard rolls **clamp(0.35 + Skill/200 − distanceFactor, 0.1,
  0.9)**, distanceFactor = clamp(0.06 × max(0, guard-to-door distance − 2),
  0, 0.5) from wherever his patrol has taken him.
- **Thief visuals (existing cast/art system only, no external art, no text)**
  — the shopper figure is re-dressed per customer: a near-black "dark
  hoodie" property-block palette wash (the DressShopper route pushed dark),
  a **mask stripe** (a small dark box across the face, built from the view's
  own Prim helper), and a **crouch via root scale y ×0.92**; the gait reuses
  the walk cycle at the Hurry pace (the PuppetRig has no crouch clip — the
  scale crouch + hurry-walk is what shipped, documented here). Guards read
  as staff via the navy wash above.
- **Persistence — schema stays v4** (the W1–W3 additive pattern): `SaveData`
  gains `guardCount`, `guardBand` (Fair initializer), `guardGridX/Z` and
  `hasGuardPost`; the roster rides `staffMembers` (role 3 — the restore
  sanitizer's role bound widened 2 → 3). A pre-W4 v4 save restores no
  guards, Fair band, no post. A saved post that is illegal in the restored
  layout falls back to the entrance post (`ValidateGuardPost`) — guards are
  never deleted over a bad cell. Franchise carries the guard pay band; the
  guards themselves do not transfer (the W3 people rule).

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **205/205 passed, 0 failed** — the 189-test W3 baseline preserved
  and grown by 16 `W4Tests` (roll boundaries + weights sum, seeded 2,000-spawn
  distribution, knob directions per archetype, Big-Spender premium pull vs
  Regular, thief served-gate + seeded rarity, grab decrements stock + never
  queues, escape books the exact bag cost as StockLoss, tap-catch recovery +
  $10/Rep reward + no double-catch, catch-formula bounds/skill/distance,
  guard cap/fee/roster/wages incl. bands and the driven tick, post placement
  rules + patrol bounds/motion, skilled door guard catching ≥6/12 seeded
  thieves, no-guard no-roll, v4 round-trip of guards+band+post+skill, legacy
  v4 default guard state). First run was 202/205: a float knife-edge in the
  roll-boundary test (fixed to off-boundary pins + cumulative thresholds), an
  undersized sampling loop in the premium test (fixed), and the casual
  pacing guard (the explained re-baseline above); re-run green. Evidence:
  `~/workspace/retail-baron/w-series-test-evidence/editmode_w4_results.xml`
  (first run `editmode_w4_results_run1.xml`), `unity_editmode_w4.log`.
- PlayMode: **11/11 passed, 0 failed** (under `xvfb-run` with a graphics
  device) — the 10-test baseline plus `W4ThiefCaptureTests`: boots the real
  scene, runs the sandbox opening, and proves the view wiring — a spawned
  thief has a figure carrying a live Customer TapTarget + enabled collider,
  the sim catch despawns it, and a hired guard stands in the view inside his
  patrol square. Evidence:
  `~/workspace/retail-baron/w-series-test-evidence/playmode_w4_results.xml`,
  `unity_playmode_w4.log`.
- No APK built and no version bumped — W-series candidates come later in the
  phase (CEO hold on builds).

**Deferred, explicitly:** a real `thiefCaught` audio clip (the slot exists;
the synth fallback plays — an art/audio order, not code); branch guards
(flagship only by design this order); guard XP is earned only via the shared
shift-time XP (guards gain no per-catch XP bonus — catches already pay the
player; recorded so the choice is visible, not silent).

## RB-W5 — completion record (Phase W, fifth order — 2026-12-20)

**Ordered by Mark in the W-series expansion: branches 3→5 and ranks expanded
past 5 with real unlocks per rank ("NEVER an empty rank"). Philosophy held
throughout: punishments minimum, rewards high.**

- **The ladder: 5 → 8 tiers** (`EconomyDefaults` and the serialized
  `Economy.asset` changed together, as U06 did; a new parity test pins them
  field-by-field). Tiers 6–8 are extrapolated honestly from the existing
  curves, documented in code: floor +1.5/tier as every step before (18.5 /
  20 / 21.5); spawn interval ×~0.8/tier (the 1–5 ratios are
  0.82/0.80/0.80/0.79 → 1.04 / 0.83 / 0.67 s); maxCustomers +3/tier as tiers
  3–5 (20 / 23 / 26); expandCost ratio continuing its decline (×3.73, ×3.39,
  ×2.95 → ×2.68, ×2.40, ×2.22 → **$75,000 / $180,000 / $400,000** to reach
  Ranks 6/7/8 — a tier def's expandCost is the price of expanding INTO it,
  the codebase convention). Names: **Grand Imperial Exchange** (6),
  **Crown Retail Palace** (7), **Heart of the Empire** (8).
  `maxItemsPerCustomer` extends {1,2,2,3,3} → {…,4,4,5} on the same
  every-two-tiers pattern (the array is indexed by Tier−1 — an unextended
  array would have crashed Rank 6). Rank bonuses extend {150/400/900/2000}
  → {…,4500/9000/18000} with gifts plant_tall/sconce/bench.
- **Unlock table as shipped (every unlock is a real gate in code, test-pinned):**
  - **Rank 6** — branch slot 5 (see below) + floor extension step 1:
    fixture cap 16 → **20**.
  - **Rank 7** — floor extension step 2: cap → **24**; **Superstore+**:
    `IsSuperstorePlus` = Rank ≥7 AND every department stocked AND ≥20
    fixtures placed — a named prestige state shown on the Company sheet and
    the flagship's store card, derived, paying nothing (paid milestones
    still need a CEO ruling — none added).
  - **Rank 8** — third guard post (guard cap 2→3 via the rank-aware
    `MaxGuardsNow`; the v4 save clamp uses the same cap, so a Rank 8 save's
    third guard survives a round trip); warehouse deliveries a further
    **×0.85** on flagship orders (logistics mastery — stacks with the
    warehouse Tier 4 ×0.6 to ×0.51, read at order time like W2's rule);
    the **"Empire" company title** (`CompanyTitle`, derived text) shown on
    the Company sheet's flagship card.
  - (Warehouse Tier 4 was checked for rank gating: it is not rank-gated
    anywhere — W2 gates it on cash only — so no warehouse unlock was owed
    at Rank 6; branch managers already exist per W3, so the W5 order's
    alternates were not needed.)
- **Floor/grid feasibility (proven, not asserted):** the caps needed two
  honest supports. (1) `MaxShelvesNow` is min(tier cap, shelfSlots.Count)
  and the slot list had 21 entries — three row-7 slots (the frozen goods +
  apples, on the new eighth classic row −13.6) bring it to **24** in both
  defaults and asset. (2) The 17×17 `LayoutGrid` at Rank 7's floorSize 20
  covers the whole grid; a W5 test places fixtures by scanning every anchor
  and rotation (the player's/QuickLayout's own rule) until **24 fixtures
  stand and `ValidateLayout()` returns null** — the floor genuinely holds
  the cap.
- **Branch slots 3→5, rank-gated** — `Company.BranchSlotsForRank`: slot 1 at
  Rank 2 (the U03 unlock), 2 at Rank 3, 3 at Rank 4, 4 at Rank 5, 5 at
  Rank 6; hard cap `MaxBranches` is now 5. The gate applies to OPENING
  (`CanOpen`/`TryOpen`); **ownership is never gated** — `Company.Restore`
  still restores up to the hard cap regardless of rank, proven by a test
  that restores a 3-branch company under a Rank 2 root: all 3 branches
  survive, opening a 4th is refused. The flagship mirrors its branch count
  (`StoreSimulation.BranchCount`, set by TryOpen/Restore) so the goal chain
  can read it. The Company sheet speaks plainly: "Branches 2 of 4 — next
  slot at Rank 5", and its header counts stores against the current slot
  allowance.
- **Goals/pacing — the chain reaches Rank 8:** 12 new goals in the existing
  style (38 total): first branch, stock every department (new
  `GoalType.Departments`; branches get `GoalType.Branches` — both appended
  at the END of the enum so the asset's serialized ints don't move), 16
  shelves, Rank 6, second branch, 20 shelves, Rank 7, fourth branch, 24
  shelves, fifth branch, $750,000 lifetime, Rank 8. The PlaytestBot plays
  them like a player: it owns a Company and opens branches through
  `Company.TryOpen`, and shops the departments goal with fixture shelves
  (slot shelves alone cannot stock Garden inside the Rank 5 cap — its
  first classic slot is the 19th shelf against a cap of 16; fixtures are
  the real player's route too). **One honest re-baseline, explained in the
  PacingTests header:** the same bot (seeds 1–3) measures the extended
  chain at **active 121.9 min / casual 173.1 min** (every seed finishes all
  38 goals at Rank 8, 5 branches, 24 shelves, ~$1.35–1.47M earned; seed
  spread ±1.5%). The guards hold those numbers at the SAME ±10% tolerance;
  no economy constant was tuned to fit, and the run cap rose 45 → 240 min
  so the longer chain can finish inside the test.
- **Rank-up celebrations/UI:** the U06 perk-preview switch gains Rank 6
  (fifth slot + 20-fixture floor), Rank 7 (24-fixture floor + Superstore+)
  and Rank 8 (third guard + faster deliveries + Empire title) lines, plus
  crest-dressing lines for 6–8. The guard card's cap text reads the
  rank-aware cap. No new dock controls. **Baron age check:** the rule is
  thresholds on effective rank (Young ≤3, Middle 4–6, Elder 7+) with
  effective rank = Tier + 5×Franchises — with 8 tiers it still works
  exactly as specified (Ranks 7–8 are Elder on the first run); only the
  stale "five store tiers" comment was updated.
- **Save: schema stays v4** — tier was already an int field and the ladder
  growth is data. Proven by test: a v4 save written at Tier 5 loads
  unchanged and `TryExpand` advances it to Rank 6, paying the new Rank 6
  bonus at the new Rank 6 price.
- **Explained test updates:** `SimulationTests.DefaultsMatchPrototype`
  (tiers 5→8, slots 21→24, goals 26→38) and `ExpandingIsCappedAtTheLastTier`
  (cap 5→8); `VisualPassTests.SevenDepartmentsWithThreeProductsEach` (slot
  count 21→24 — per-department slot counts unchanged);
  `CompanyTests.BranchCapIsThree` (the flat cap it named is now Rank 5's
  four slots: the fourth opening now succeeds, the fifth is refused until
  Rank 6 — slot-by-slot gating is pinned in W5Tests);
  `ProgressionTests.TierFiveFloorExtensionRaisesOnlyTheTopTier` (expected
  caps extended to the 8-tier ladder; the Rank 5 value is unchanged);
  `SimulationTests`/`RevampTests` franchise setups (franchise requires the
  TOP tier — was Tier 5 of 5, now `E.tiers.Count`). No test was removed.

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **217/217 passed, 0 failed** — the 205-test W4 baseline preserved
  and grown by 12 `W5Tests` (ladder constants/curves, defaults↔asset parity,
  slot table, functional slot gating, legacy 3-branch ownership at low rank,
  floor caps, the 24-fixture placement proof, Superstore+ derivation incl.
  tray exclusion, Rank 8 guard cap + round trip, Rank 8 warehouse ×0.51
  combined delivery, goal chain contents/values, Tier-5-save→Rank-6
  advance). First full run was 211/217: the two pacing guards (the
  explained re-baseline above), the three stale baseline assertions above,
  and one defect in a new W5 test itself (it expected the Tier 8 def's
  expandCost to be 0 — under the next-def-carries-the-price convention it
  is the $400,000 price of reaching Rank 8; defaults + asset corrected).
  Evidence: `~/workspace/retail-baron/w-series-test-evidence/editmode_w5_results.xml`
  (first run `editmode_w5_run1.xml`), `unity_editmode_w5.log`.
- PlayMode: **11/11 passed, 0 failed** (under `xvfb-run` with a graphics
  device) — unchanged suite. Evidence:
  `~/workspace/retail-baron/w-series-test-evidence/playmode_w5_results.xml`,
  `unity_playmode_w5.log`.
- No APK built and no version bumped — W-series candidates come later in
  the phase (CEO hold on builds).

**Deferred, explicitly:** paid Superstore+/growth milestones (derived
states pay nothing — CEO ruling, unchanged from U06); the What's New 2.4
copy still says "up to three branch stores" (release copy changes ride
with the next candidate build, which is on CEO hold); floor-tile art for
tiers 6–8 in the ArtCatalog (the view dresses floors from `TierDef`
colors today; per-tier floor tile assets are an art order, not code).

## RB-W6 — completion record (Phase W, sixth order — 2026-12-20)

**Ordered by Mark: a QUALITY SCAN of the whole W series (GFX/SFX/VFX,
smoothness, readability), mirroring the 2026-12-19 deep scan's format —
with a CEO instruction change: NO version bump and NO APK build in this
phase; the v2.5 candidate waits for Mark's review of the scan. Full report:
`~/workspace/retail-baron/Retail_Baron_W_Series_Scan.md`.**

- **Verdict: ready for a v2.5 candidate when Mark says go — no Blockers.**
  Severity counts: Blocker 0 · Major 3 · Minor 6 · Note 5 (14 findings),
  plus 2 fixes applied in-phase. All evidence is editor-side; there is
  still no physical-device verdict on 2.4 or the W series.
- **GFX:** the new PlayMode capture suite (`W6ScanCaptureTests`) produced
  14 fresh frames (menu, stocked Tier 1, Ranks 6/7/8, Rank 8 with branch +
  manager + guard, Town, and the Finances/Company/Staff/Decor sheets) into
  `~/workspace/retail-baron/w6-scan-renders/` — **every frame pixel-checked
  for error magenta: 0 in all 14**, nothing blank or missing. Deep-scan B1
  (floor near-field brightness) is **still present** on the fresh frames
  (Major, inherited; the Unlit-floor relight remains its own proofed pass).
  Ranks 6–8 floors grow visibly and the crest dressing steps up, but the
  dressed floor uses the same checker texture/tint at every tier —
  `TierDef.floorColorHex` is only used by the greybox fallback (Minor;
  tinting by the existing per-tier data is the cheap step, tile art is an
  art order). No text overflow/clipping in any W-series sheet.
- **SFX:** every W1–W5 verb traced to a call site (table in the report).
  All carry real SoundBank clips except **`thiefCaught`, which has NO real
  clip** — the slot isn't even serialized in `SoundBank.asset`; the synth
  fallback plays. Carried as a flagged finding ("needs a real clip"); no
  audio was downloaded. One silent verb found and fixed (below).
- **VFX (no invisible upgrades):** guards verified visible/patrolling;
  collections, ranks, wage bands (sheet-shown effect) pass. Three
  invisibility findings: **cleanliness had NO representation anywhere**
  (zero view hits, zero UI hits — Major), the **manager has no store
  figure** (Major; the W4 guard pattern is the proposed template), the
  **warehouse has no store presence** (Minor; Finances card only).
- **Fixes applied in-phase (both test-covered):** (1) **Cleanliness floor
  tint** — `StoreView.FloorTintForCleanliness` drives the dressed floor's
  material colour from `Cleanliness` (white ≥70, grey-brown grime at 0),
  re-applied on the view's half-second beat so cleaning visibly brightens
  the floor; proven by 4 EditMode `W6Tests` and in-scene by the capture
  test (material RGBA 0.613/0.555/0.478 at Cleanliness 0 → 1/1/1 at 100;
  frames `w6_store_t8_dirty/clean.png`). A cleanliness UI meter is still
  owed and is Mark's layout call. (2) **Collection-complete sound** —
  `GameHud.CollectionComplete` now plays `Sfx.Goal` (real clip); it was
  the game's only silent celebration.
- **Smoothness:** no per-frame garbage in W-series view code; a Note that
  `RepDriftPerSec`/`FootfallDemand`/`StockedDepartmentCount` allocate per
  access on tick paths (pre-existing pattern, W1 added weight) — caching
  on invalidation is the proposed small fix, Mark's call.
- **Readability:** W-series copy is mostly plain and good. Minors: trends
  rows can show a red ▼ "$0" for a sub-dollar delta (display deadband
  proposed); "Cost of goods sold" is unexplained jargon; the More sheet
  still says "What's New in 2.3" (rides with the candidate's copy pass);
  "1 departments stocked" plural. All left as findings/decisions, not
  silently edited, except the two fixes above.

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **221/221 passed, 0 failed** — the 217-test W5 baseline
  preserved and grown by 4 `W6Tests`. Evidence:
  `~/workspace/retail-baron/w-series-test-evidence/editmode_w6_results.xml`,
  `unity_editmode_w6.log`.
- PlayMode: **12/12 passed, 0 failed** (under `xvfb-run`) — the 11-test
  baseline plus `W6ScanCaptureTests`. Evidence:
  `playmode_w6_results3.xml`, `unity_playmode_w6_3.log`. (Runs 1–2 failed
  only inside the new test itself — wrong "Floor" object, then the
  `.material` getter's clone-on-read; the game code was not at fault.)
- **BUILD HELD per CEO instruction — no APK built, no version bumped.**
  The v2.5 candidate awaits Mark's go, with his decision list at the end
  of the scan report (manager figure, cleanliness meter, warehouse
  presence, floor relight, thiefCaught clip, copy micro-pass, derived-
  value caching).

## Save schema — RB-U03/U04 migration decision

`SaveData.CurrentVersion` **3 → 4** (controlled migration, per the save-architecture ruling).
v4 adds: the ledger snapshot, the supplier choice, warehouse lots, per-shelf stock cost
bases, and the branch snapshot array (root owns cash/ledger/warehouse/Town; branch
snapshots carry fixtures/staff/pricing/stats only — no second treasury in the file).
**v1–v3 saves load unchanged in progress**: cash, tier, shelves, upgrades and rivals are
untouched; the game starts with an empty ledger, an empty warehouse, the Standard supplier
and no branches, and pre-v4 shelf stock re-bases at standard unit cost (an estimate, never
presented as history). No historic finance data is fabricated for pre-ledger saves.
Proven by `FinanceTests.V3SaveMigratesToV4WithEmptyFinanceAndUntouchedProgress` and the
v4 round-trip tests in `FinanceTests`/`CompanyTests`. Restore also now sets the placement
grid to the saved tier before rebuilding shelves (GPT G03 flagged the same defect on their
line; a restored larger store's layout is no longer validated against a tier-1 floor).

**Explained baseline change:** two pre-existing tests asserted the literal schema version
(`RevampTests.SaveV3RoundTripsFtueAndPrices`, `VisualPassTests.SaveV3RoundTripsLayoutAndDecor`).
Their version assertions were updated 3 → 4 and the tests renamed `SaveV4RoundTrips…`;
everything else they verify is unchanged, and v3-load coverage is provided by the new
migration test above. No baseline test was removed or weakened in substance.

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **115/115 passed, 0 failed** — the 92-test U02 baseline preserved and grown by
  23 new tests (12 `FinanceTests` + 11 `CompanyTests`), including both pacing guards
  (bill accrual did not move the 20/25-minute goal-chain pacing outside tolerance).
  Evidence: `~/workspace/retail-baron/u03-u04-test-evidence/editmode_u03u04_results2.xml`,
  `unity_editmode_u03u04_2.log` (first run `editmode_u03u04_results.xml`: 111/115 — the 4
  failures were the two version assertions above and two defects in the new tests
  themselves, all fixed and re-run green).
- PlayMode: **9/9 passed, 0 failed** (under `xvfb-run` with a graphics device).
  Evidence: `~/workspace/retail-baron/u03-u04-test-evidence/playmode_u03u04_results.xml`,
  `unity_playmode_u03u04.log`.
- No APK built — RB-U08 owns the unified candidate.

## FINAL-2.5 — completion record (the W6 scan decision list, executed on Mark's ruling "Do everything you need in this pass", 2026-12-20)

All eight open decisions from `Retail_Baron_W_Series_Scan.md` resolved; build released
(the W6 hold is superseded by Mark's ruling). Save schema unchanged (stays **v4**).

- **Manager figure (VFX-3) — done.** The flagship manager is a `PersonView` from the
  existing sprite-stack cast: stocker body with a cream-waistcoat property-block wash,
  a maroon ledger board + cream page prop at the chest, gold MANAGER label (2.0 m).
  He walks a duties loop — beside the till, the first stocked shelf, the stockroom,
  the door — at 1.15 m/s with dwells, Walk/Idle like the cast. Hiring now visibly
  changes the scene; the figure is removed if the manager leaves. **Branch managers
  stay sheet-only** — branches are headless simulations by U03 design and have no
  store view; stated plainly, not faked.
- **Cleanliness meter (VFX-1 remainder) — done.** A "Tidy" pill sits under Settings:
  coloured face-dot + word (Tidy / Messy / Dirty) + percent + thin bar, bands mirroring
  the Rep-drift terms (≥70 / 40–70 / <40), refreshed on the Rep beat; tapping it opens
  the plain-language explainer. No new dock controls.
- **Warehouse dressing (VFX-2) — done.** A stockroom dressing stands along the back
  wall (left of the decor signs): floor mat, crates 2/4/6/8 by tier, a second stacked
  row from T3, steel racks from T2, gold trim at T4. The warehouse level is in the
  visual-pass dress key, so a tier purchase rebuilds it immediately.
- **Floor relight (deep-scan B1) — done, judged on frames.** The dressed floor now
  renders on URP **Unlit** at its own values instead of a white-tinted URP Lit slab
  under the 1.18–1.35 key light; the near-field bleach band is gone and the checker
  reads uniformly (before/after: `w6-scan-renders/w6_store_t1.png` vs
  `final-pass-renders/f25_store_t1_relit.png`). Improvement is real but modest —
  the floor's own tones were always warm; what changed is the loss of the wash.
  The material keeps the `VP_floor` name prefix, so capture suites still find it.
- **Rank 6–8 floor tint (GFX-3) — done.** The dormant `TierDef.floorColorHex` now
  applies via `StoreView.FloorTintForTier`: Ranks 1–5 stay pure white (approved look
  untouched); 6/7/8 blend their hex halfway to white (violet/plum/bronze), proven on
  the T6/T7 frames and by unit tests. Distinct per-tier tile ART remains an art order.
- **Real thiefCaught clip (SFX-1) — done.** `RB_SFX_ThiefCaught.wav` synthesized for
  the slot (rising E6→G6→C7 "gotcha" sting + coin sparkle; 48 kHz mono, peak −2 dBFS,
  matching the WO-10 bank) and wired into `SoundBank.thiefCaught`. The AudioDirector
  synth blip remains only as the never-silent fallback. No downloads, no external audio.
- **Copy micro-pass (R-1–R-4 + siblings) — done.** Trends rows gain a sub-dollar
  deadband ("— about the same as last shift", muted; `LedgerTrends` semantics
  untouched); "Cost of goods sold" → "Cost of stock sold"; What's New rewritten for
  2.5 behind the new `rb_whatsnew_25` gate; start card/menu labels read "v2.5 · One
  Company"; "1 departments stocked" → "1 department stocked" and "1 customers served"
  → "1 customer served"; Goals subtitle now names the real final rank.
- **Derived-value caching (SM-1) — done.** `FootfallDemand`,
  `StockedDepartmentCount`, the static part of `RepDriftPerSec` and
  `CollectionRepSupport` are memoised against a stamp; invalidation rides the `Shelf`
  Stock/Product/Placed property setters (so every caller — sim, tests, save restore —
  invalidates) plus `SetDeptPrice`, `TryBuyUpgrade`, decor place/unplace and shelf
  creation. The cleanliness term stays live (continuous, allocation-free). Same
  arithmetic, memoised: the full suite is the behaviour proof, and `FinalPassTests`
  proves engagement via the `DerivedComputations` counter (25 repeated reads = 1
  computation) and invalidation on every mutation class.

**Explained test change:** `W6ScanCaptureTests`' floor proof assumed the old
all-ranks-white base (`> 0.95` per channel). It now asserts the floor shader is Unlit
and the material colour equals `FloorTintForTier` for the sim's tier, with the grime
check unchanged in substance (dirty strictly darker than clean). No test was removed;
suites only grew: EditMode 221 → **228** (+7 `FinalPassTests`), PlayMode 12 → **13**
(+1 `FinalPassCaptureTests`).

**Validation (canonical tree, Unity 6000.3.30f1, 2026-12-20):**

- EditMode: **228/228 passed, 0 failed** — `final-pass-test-evidence/editmode_final2_results.xml`
  (first run 227/228: one new test placed decor on a cell outside the tier-3 floor;
  fixed to first-fit placement and re-run green).
- PlayMode: **13/13 passed, 0 failed** (under `xvfb-run`) — `final-pass-test-evidence/playmode_final1_results.xml`.
  Proof frames in `~/workspace/retail-baron/final-pass-renders/` (T1 relit, manager +
  T3 stockroom, T6, T7 — all magenta/flatness-checked in-suite).
- **Build record:** `Retail_Baron_Unified_2_5.apk`, **v2.5 / code 10**, 69,958,483 B
  (66.7 MiB, under the 95 MB ceiling), SHA-256
  `290071ab55dd98805fae80a8035a456f006ce60fb431c07ef7d8218724bb46ed`, via the
  established manual Gradle route (BUILD SUCCESSFUL; Unity's own invocation hit the
  known daemon-dispatch defect). **Shader scan PASS:** 56 shader objects, full object
  census **identical to 2.4** (`final-pass-test-evidence/shader_census_2_5.txt` vs
  `u07-u08-test-evidence/shader_census_2_4.txt`); every runtime `Shader.Find` target
  present, including the floor's new URP/Unlit.
- **Signing note (changed since 2.4):** the APK is Android-Debug signed, but with this
  VM's current debug keystore (cert SHA-256 `b72720b3…`); the keystore that signed
  2.1–2.4 (`ffa90506…`) is no longer on this machine. **2.5 therefore will not install
  over 2.4** — a phone must uninstall 2.4 first (on-device save lost) or start fresh.
  A release keystore remains the CEO decision that removes this class of problem.
- **Label discipline:** 2.5 is a candidate like 2.4 — editor renders, logic tests and
  static artifact scans only; no physical-device proof. The phone verdict is Mark's.
