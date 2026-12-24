# Retail Baron 2.8 — Benchmark Correction: Retail Store Tycoon 3D

**Research pass for the 2.8 run. Research only — no code or design-doc changes made by this pass.**
Date: 2026-12-21 · Author: M1 (research pass) · Status: FOR IMPLEMENTATION
Responds to: Mark's correction (2026-12-21) that the competitor benchmarked in the 2.7
pass under the wrong name is **Retail Store Tycoon 3D** — not "Retail Tycoon 3D"
(the name the 2.7 pass searched, found nothing under, and substituted Retail Tycoon 2 for).
Companion doc: `~/workspace/retail-baron/revamp-2.7/RetailBaron_2_7/Docs/BENCHMARK_DESIGN_PASS.md`
(§0, §2, §4, §5, §6 are the sections this pass corrects).

Tagging, same convention as the 2.7 pass:
- **[V]** Verified — stated in a public source found during this pass (source named).
- **[A]** Assumed — plausible / genre-standard, NOT confirmed for this title in this pass.

---

## 1. What Retail Store Tycoon 3D actually is

**Headline: the game exists and was found under its correct name — but it is not the
game the 2.7 pass assumed it was.** It is not a Roblox title, and it is not a
supermarket game. It is a small mobile **idle outlet-mall tycoon** about fashion
stores, and it is documented far more thinly than Retail Tycoon 2 was.

### 1.1 Identity [V]

| Fact | Value | Source |
|---|---|---|
| Title | Retail Store Tycoon 3D | Google Play listing, via AppBrain / APKPure / CafeBazaar mirrors |
| Platform | **Android (Google Play)** — not Roblox; no Roblox listing found in any search this pass | AppBrain; Roblox-targeted search returned only the Android title |
| Developer / publisher | **Mass Gamez** (publisher country PK) | AppBrain; chrome-stats |
| Android package | `com.idle.outletrush.tycoon.mg` | AppBrain; chrome-stats |
| Alternate / former names | "Idle Outlet Tycoon" (APKPure slug and listing text: "Download Idle Outlet Tycoon now"); "Outlets Tycoon Offline Games" (AppBrain listing title) | APKPure; TapTap; AppBrain |
| iOS version | Exists under the name **Idle Outlet Tycoon** (App Store id6615081770), 252.7 MB, iOS 15.0+, v1.02 | Apple App Store listing, via search results |
| Released | August / September 2024 (AppBrain: launched August 2024; chrome-stats creation date 2024-09-08) | AppBrain; chrome-stats |
| Current version | 1.5 (version code 19), last updated 22 Sep 2026 | AppBrain; chrome-stats |
| Size | ~80.8 MB (Android) | AppBrain |
| Installs | ~47 thousand total (Play badge: 10,000+); ~42 installs in the last 30 days at crawl time | AppBrain |
| Price / monetisation | Free, contains ads; in-app purchases exist (iOS comparison data: ~9–10 IAPs, e.g. "Gems Pack 01 $1.99") | AppBrain; App Store via appshunter.io |
| Category / rating | Strategy; content rating "Medium Maturity" | AppBrain |
| Ratings / reviews | **No ratings yet** on Google Play (0 reviews); "not enough ratings to display a summary" on every mirror | AppBrain; CafeBazaar; TapTap |

### 1.2 Documentation depth — the honest caveat

There is **no wiki, no guide, no update log with feature detail, and no substantive
review coverage** for this title anywhere found in this pass. Every changelog entry
mirrored is "Updated the game, fixed minor issues." The only feature evidence is the
developer's own store-listing copy (two generations of it — an older "Idle Outlet
Tycoon" text and a newer "shopping plaza" text, both mirrored across AppBrain,
APKPure, CafeBazaar, TapTap, AppAgg, AppRecs). Everything in §1.3 below is therefore
[V] only at **listing-copy level**: it is what the developer says the game does, not
independently verified gameplay. Where listing copy is silent, this pass says
"not covered" rather than guessing — that silence is itself the main finding for §2.

One gameplay video surfaced in search (a Facebook screen recording, posted
2025-10-26) showing an isometric mobile retail game with a storage-room → display-table
shoe-restocking carry loop and left-side UI buttons labelled SHOP / STORES /
SPIN WHEEL / UPGRADE plus a "REMOVE ADS" button. **The video does not name the game
in the material retrieved, so its attribution to Retail Store Tycoon 3D is [A] —
unconfirmed.** It is consistent with the title's shoe-store focus but must not be
cited as RST3D fact.

### 1.3 Verified feature findings (all [V] — Google Play listing copy by Mass Gamez, via AppBrain / APKPure / CafeBazaar mirrors, unless noted)

**Core loop.** Idle tycoon: "Tap, Build, Repeat" — start small, tap to grow outlets,
earn idle revenue, reinvest. "Start with a single apparel rack and expand into a
multi-floor shopping plaza." The iOS listing adds: "The game keeps running even when
you're not playing, so you can come back and collect your earnings anytime" — i.e.
**offline/idle earnings are core**, unlike Retail Baron's active carry loop.

**Theme and products.** Fashion/apparel only — **not groceries, not a supermarket**.
Named product/store content: activewear, athletic footwear and gym gear ("specialized
sports hubs"); formal dresses, heels and fashion accessories displayed on 3D
mannequins ("luxury fashion boutiques"); hat racks; handbag counters; "premium
displays"; shoes, clothes and bags (older listing text). **No product count and no
category count is published anywhere** — the named set is ~8 product families
(shoes, clothes, bags, hats, accessories, activewear, dresses, heels).

**Departments.** Expansion is by unlocking **retail sections / departments / store
types** (sports hub, luxury boutique, specialty sections) and, per the iOS listing,
eventually **more shops in different locations**.

**Build / expansion.** The listing's only build language is: reinvest earnings "into
new floor tiles, bigger departments, and store expansions"; older/chrome-stats copy
adds "arrange displays" and "optimizing layouts." There is **no mention anywhere of
free placement, drag placement, drag-resize, rotation, or a build-mode menu**. The
model the copy describes is the standard idle-tycoon one: **tap to unlock/expand
floor tiles and departments** [A for the exact interaction; V that floor tiles and
department unlocks are the expansion currency].

**Warehouse / restock.** No warehouse, loading dock, storage room, or delivery system
is mentioned in any listing text. The entire verified restock statement is one line:
"Assign floor stockers to keep shelves filled with merchandise." **There is no
documented warehouse→shelf loop in this title.**

**Staff.** Exactly two roles are named: **cashiers** ("manage checkout lines and
maintain quick transactions") and **floor stockers** ("keep shelves filled"). A third
function is mentioned without a named hireable role: "keep store areas clean to
maintain smooth customer flow." Automation is the selling point ("Automate & Hire
Staff"). **No managers, guards, drivers, janitors, worker levels, wages, or required
stations are mentioned.**

**Progression / unlocks.** Unlock new retail sections and store types; multi-floor
expansion; **daily objectives** rewarding **diamonds, cash multipliers and special
rewards**; **speed boosts** "to collect cash stacks quickly across the sales floor";
upgrades generally ("Dynamic Upgrades & Progress"). No upgrade tree, quest list, or
unlock prices are documented.

**Customisation / sandbox.** The listing copy mentions **none** of: store naming,
signs, colour choices, per-product pricing, promotions/sales, opening hours, or music
selection. "Design" appears only as marketing verbs ("tap, design, and build") with
no described customisation system behind it.

**UI organisation.** Not documented in any text source found. (The unattributed
video's left-side SHOP / STORES / SPIN WHEEL / UPGRADE buttons are [A] — see §1.2.)

---

## 2. CONFLICT TABLE — RT2-derived assumptions in BENCHMARK_DESIGN_PASS.md §2/§4/§5/§6 vs Retail Store Tycoon 3D

Rule (per the 2.8 brief): the correct-name source wins. **KEEP** = RST3D confirms it,
the assumption stands as benchmark fact. **REPLACE** = RST3D contradicts it or
supports a different form; the replacement is stated. **UNVERIFIED-DROP** = RST3D
does not cover it; it can no longer be cited as competitor evidence (the design idea
itself may survive as Retail Baron's own choice, but it loses its [V] benchmark tag).

| # | RT2-derived assumption (2.7 pass location) | RST3D evidence | Verdict |
|---|---|---|---|
| C1 | Build mode entered via hammer icon on the top menu (§2.2 → §3/§4 framing) | Not covered — no UI documentation exists | **UNVERIFIED-DROP** |
| C2 | Free placement of items/furniture anywhere on the plot is the benchmark build model (§2.2 → §4, §6 #4) | Listing describes expansion by buying **floor tiles** and unlocking **departments**; no free placement mentioned | **REPLACE** — benchmark build model is tap-to-unlock floor tiles / department sections. Free placement stays as a Retail Baron differentiator, not a benchmark-matching feature |
| C3 | Game organised as six named top menus: Manage / Supply / Upgrade / Workers / Furnish / Money (§2.2 → §3.5 SHOP rationale) | Not covered | **UNVERIFIED-DROP** |
| C4 | Shelves are placed empty first, then assigned a product category (§2.2 → §4 core flow, §6 #8) | RST3D fixtures are **product-specific by type**: hat racks, handbag counters, mannequins for dresses — the fixture determines the product family [V, listing] | **REPLACE** — benchmark norm is fixture-bound product. Retail Baron's place-empty-then-assign flow exceeds the benchmark and stands as its own design |
| C5 | Expansion by buying additional land lots (§2.2 → §4 Walls & Floor, §6) | Confirmed in different form: earnings reinvested into "new floor tiles, bigger departments, and store expansions"; multi-floor plaza [V] | **KEEP** — concept confirmed; form is floor tiles + floors, not land lots |
| C6 | Signs attract customers; guides advise a bigger store sign early because it sets customer arrivals (§2.2 → §6 #1, #2) | Signs not mentioned anywhere | **UNVERIFIED-DROP** |
| C7 | ~44 product categories with a fixed buy/sell price table (§2.3 → §6 counting method, #5) | No counts published; named set is ~8 fashion product families only [V] | **REPLACE** — RST3D yields no usable product/category count. The §6 "2×" axis must be re-based on Supermarket Tycoon alone (80+ products / 14 categories [V]), or on RST3D's ~8 named families |
| C8 | Prices are fixed per category in the competitor; per-product pricing is a clear Retail Baron win (§2.3 → §6 #7) | Pricing not mentioned in any RST3D source | **UNVERIFIED-DROP** — per-product pricing remains a Retail Baron feature, but the "competitor can't do it" evidence was RT2-only and is gone |
| C9 | Dock → storage → restocker chain: Loading Dock → truck → Unloading Dock → storage shelves (+500 capacity each); restockers require a storage shelf (§2.4 → §5's stated model) | No warehouse, dock, or storage system documented; only "floor stockers keep shelves filled" [V] | **UNVERIFIED-DROP** — §5's "Model: RT2's documented dock→storage→restocker chain" citation must be removed. §5's loop is Retail Baron's own locked feature and needs no competitor citation |
| C10 | Restocker routing rules: prioritise closest non-full shelf, fully stock it (§2.4 → §5) | Not covered | **UNVERIFIED-DROP** |
| C11 | Manager auto-buys to an "Amount to Stock" target of 50–200% of display capacity (§2.4 → §5 Manager, §6 #13) | No manager role or auto-order target documented; automation is generic idle automation | **UNVERIFIED-DROP** — the A Little / Plenty / Lots control survives as Retail Baron's own kid-readable design, uncited |
| C12 | Instant Delivery option skips the dock at +25% cost (§2.4) | Not covered | **UNVERIFIED-DROP** |
| C13 | Workers level 1–5 with per-level speed bonuses (§2.4) | Not covered — no worker levels mentioned | **UNVERIFIED-DROP** |
| C14 | 7 worker types (Cashier, Restocker, Janitor, Manager, Guard, Delivery Driver, Finance Rep) as the benchmark staff roster (§2.5 → §5, §6 #10) | Only **2 roles verified**: Cashier and Floor Stocker, plus an unnamed cleaning function [V] | **REPLACE** — benchmark roster is Cashier + Floor Stocker (+ cleaning duty). Retail Baron's wider roster exceeds the benchmark |
| C15 | Station-gating: each worker type requires a placed station (register, dumpster, manager desk, dock…) (§2.5 → §5 hire-blocking, §3/§5 fix for issue #11) | Not covered — no stations mentioned | **UNVERIFIED-DROP** as benchmark evidence. Station-gating may stay as Retail Baron's own fix for #11, but it is no longer competitor-derived |
| C16 | Workers are hired from a workers section at the top of the screen (§2.5, §2.7) | Not covered | **UNVERIFIED-DROP** |
| C17 | Store rating = shelter + decorations + crowdedness + cleanliness, four visible factors (§2.1, §2.6 → §3.3 Reputation breakdown) | Only **cleanliness** is supported: "keep store areas clean to maintain smooth customer flow" [V]. Shelter, decorations and crowdedness as rating factors are not mentioned | **REPLACE** — of the four factors, only Clean is RST3D-verified. The 4-part breakdown (Full Shelves / Clean / Decor / Not Crowded) stands as Retail Baron's own design, with Clean the only benchmark-backed factor |
| C18 | Transferable UI lesson: few, named, always-visible top-level destinations (§2.7 → §3.5) | Not covered by any RST3D text source | **UNVERIFIED-DROP** as a citation (the design rule itself is unaffected — it also follows from §3.2's own kid-readability rules) |
| C19 | Custom Music in the competitor line (§6 #17 competitor reference, from original Retail Tycoon) | Music not mentioned anywhere for RST3D | **UNVERIFIED-DROP** |
| C20 | Warehouse/storage tiers benchmarked on RT2 storage shelves (§6 #14 competitor reference) | No storage system documented | **UNVERIFIED-DROP** |
| C21 | New game starts as a small blank store / basic plot (§4 "matches both competitors") | **Confirmed for RST3D**: "Start with a single apparel rack" [V] | **KEEP** |
| C22 | Cleanliness is a real, improvable store-quality factor (§2.1/§2.6, feeding §3.3) | Confirmed: clean areas maintain smooth customer flow [V] | **KEEP** (this is the surviving half of C17) |

**Count: 22 RT2-derived assumptions audited — KEEP 3 (C5, C21, C22) · REPLACE 5
(C2, C4, C7, C14, C17) · UNVERIFIED-DROP 14 (C1, C3, C6, C8, C9, C10, C11, C12, C13,
C15, C16, C18, C19, C20).**

Reading of the result: nothing in the 2.7 pass's *design decisions* (§3–§8) collapses,
because the pass itself noted they "do not depend on the distinction" — but almost
every [V] tag that pointed at Retail Tycoon 2 as evidence is now void. RST3D is a
much thinner, more casual idle game than RT2; on nearly every axis Retail Baron
already exceeds it, and the honest benchmark statement for 2.8 is: **Supermarket
Tycoon (Roblox) remains the deep benchmark; Retail Store Tycoon 3D is the casual
mobile-idle benchmark, and it sets a low bar.**

---

## 3. Implications for the #13 build-mode rebuild

The #13 spec (BENCHMARK_DESIGN_PASS.md §4) has three named mechanics: category rail,
drag placement/resize, long-press popup. Against RST3D:

- **Category rail — SUPPORTED, with a reframing.** RST3D organises content as named
  retail sections/departments (sports hub, luxury boutique, specialty sections) [V].
  Keep the rail, but its benchmark justification changes: rail categories should read
  as **departments/sections** (which is already how §4's rail is labelled: Shelves ·
  Cold · Checkout · Tables · Decor · Walls & Floor · Staff Spots). No change to the
  rail's existence; change its citation from RT2 free-build to RST3D department
  unlocks + Supermarket Tycoon categories.
- **Drag placement — NOT supported by RST3D; keep on other evidence.** RST3D shows no
  free placement at all (C2). Drag placement/resize remains verified only for
  Supermarket Tycoon (drag-resize walls/floors [V], §1.3 of the 2.7 pass). Do not cite
  RST3D for drag. Free placement is now explicitly a **differentiator**: the casual
  mobile benchmark doesn't have it.
- **Drag-resize — same status as drag placement.** ST-verified only.
- **Long-press popup (Move · Turn · Sell) — no RST3D evidence either way.** It was
  never competitor-derived (it is Retail Baron's own touch UX). Keep; tag [A]/own
  design in any future doc.
- **ADD — tap-to-expand floor tiles inside Build mode.** RST3D's one verified build
  mechanic is buying **floor tiles** to grow the store [V]. §4 currently routes plot
  expansion through SHOP→Company as gold-outline land lots (an RT2 form — see C5).
  Recommendation: bring expansion into Build mode as **tap-a-highlighted-tile-to-buy
  floor expansion** (RST3D form), keeping SHOP→Company for branch/multi-floor scale
  purchases. This makes expansion a build action a kid can find, and matches the
  correct-name benchmark's only build verb.
- **ADD (optional) — fixture-bound themed fixtures.** RST3D's fixtures are
  product-specific display types (hat rack, handbag counter, mannequin) [V]. This
  supports §6 #9's themed fixture tiers and suggests offering, alongside free
  assignment, a small set of **pre-assigned themed display fixtures** per department
  for players who want the one-tap path. The place-empty-then-assign flow (C4) stays
  as the primary, deeper system.

## 4. Implications for the #14 sandbox variables (§6's 24-variable table)

Status of each §6 variable against RST3D: **S** = RST3D supports it [V] ·
**N** = RST3D does not cover it (variable survives as Retail Baron's own design;
remove/void any competitor-reference claim) · **X** = RST3D contradicts the
competitor-reference framing.

| # | §6 variable | RST3D status | Note |
|---|---|---|---|
| 1 | Store name (free text on sign) | N | Signs/naming not mentioned. Keep as own design |
| 2 | Sign style / size / colour | N | Was RT-sourced (C6) — now uncited. Keep as own design |
| 3 | Store colours (walls/floor/roof/trim) | N (partial S) | Colour choice not mentioned; **buying floor tiles is [V]** — the expansion half of this row's family is supported via §3's tile recommendation |
| 4 | Layout: full free placement | **X** | Benchmark model is tile/department unlock (C2). Free placement = differentiator, pitch it as such |
| 5 | Products stocked (160+ target) | N | No count published; ~8 named fashion families. 2× axis re-bases to Supermarket Tycoon only (C7) |
| 6 | Departments (16 target) | **S** | Unlockable retail sections/departments/store types are RST3D's core progression [V] |
| 7 | Price per product | N | Pricing never mentioned (C8). Keep; drop the "RT2 can't" evidence line |
| 8 | Which product fills each shelf | **X** (framing) | Benchmark norm is fixture-bound product (C4). Per-shelf assignment exceeds benchmark — keep as differentiator |
| 9 | Fixture type per department (3+ tiers) | **S** | Product-specific display fixtures (racks, counters, mannequins, premium displays) [V] |
| 10 | Staff hire/fire per role (8 roles) | **S** (reduced) | Hiring is verified, but the benchmark roster is 2 roles (C14). 8 roles = well above benchmark |
| 11 | Staff assignment / shifts / toggles | N | No assignment system documented |
| 12 | Staff uniform colour | N | Not mentioned |
| 13 | Auto-order target (A Little / Plenty / Lots) | N | Was RT2's 50–200% (C11) — now uncited. Keep the kid-readable control as own design |
| 14 | Warehouse size / storage tiers | N | No storage system in RST3D (C20). Keep as own design (it serves the locked carry loop) |
| 15 | Carry gear tiers | N | No carry loop documented in RST3D. (Unchanged: this row's competitor reference was ST's vans, not RT2) |
| 16 | Decor pieces with stated ★ effect | **S** (partial) | "Premium displays" and display arrangement are listing features [V]; a decor *effect* system is not described — effect numbers remain own design |
| 17 | Music picker / per-area music | N | Was original-RT-sourced (C19) — now uncited |
| 18 | Opening hours / day length | N | Not mentioned (was already [A]) |
| 19 | Promotions / sale stickers | N | Not mentioned. RST3D's nearest equivalent is daily-objective **cash multipliers** — a reward mechanic, not a player-set promotion. Keep as differentiator |
| 20 | Baskets vs carts, self-checkout vs staffed | N | Not mentioned (carts were ST-sourced) |
| 21 | Parking / frontage set | N | Not mentioned for RST3D (was ST-sourced) |
| 22 | Branch identity (name + colours per branch) | **S** (partial) | "Open more shops in different locations" [V, iOS listing] supports multi-location play; per-branch naming/colours not mentioned |
| 23 | Baron's outfit set | N | Not mentioned (was already [A]) |
| 24 | Difficulty / comfort toggles | N | Not mentioned (was already [A]) |

**New variables RST3D ADDS to the table (candidates for §6 rows 25–27):**

| # | Candidate variable | RST3D evidence |
|---|---|---|
| 25 | **Offline / idle earnings** — store keeps earning while away | [V] iOS listing: "The game keeps running even when you're not playing." Retail Baron already has an 8-hour offline cap; RST3D confirms idle earnings are a genre expectation on mobile, so the cap and its presentation should be treated as a first-class sandbox/progression variable, not a footnote |
| 26 | **Daily objectives** as a player-facing progression variable (reward track: diamonds, cash multipliers) | [V] listing. Retail Baron has daily rewards via MORE/goals; RST3D supports promoting daily objectives to a named system |
| 27 | **Multi-floor expansion** (grow up, not just out) | [V] "expand into a multi-floor shopping plaza." Not in §6 today; pairs with the floor-tile recommendation in §3 above. Scope/monetisation remain Mark's calls — flagged, not decided |

**Net effect on the §6 count check:** the sentence "total decision variables 24 groups
vs ~12 comparable groups across both competitors' documented sets" no longer holds as
written — the RT2 half of that comparison is void. Corrected statement: against
RST3D's *documented* set (departments, 2 staff roles, displays, floor-tile/floor
expansion, daily objectives, idle earnings ≈ 6 groups), Retail Baron's 24 groups are
roughly **4×**, and against Supermarket Tycoon the original 2× product axis stands
unchanged.

---

## 5. Replacement text block for BENCHMARK_DESIGN_PASS.md §0 / §2 (ready to paste)

> ### Paste instructions (not part of the block): replace the "Naming problem" paragraph
> in §0 with **Block A**, and replace §2's heading + intro line with **Block B**.
> The full audit behind both blocks is `BENCHMARK_RST3D.md` (2.8 run).

**Block A — replaces the §0 "Naming problem" paragraph:**

```markdown
**Naming correction (2026-12-21, supersedes the original §0 note):** the 2.7 pass
searched the wrong name. Mark's brief named the benchmark as heard, and this pass
searched for a Roblox title called "Retail Tycoon 3D" — no such title exists. Mark
has since corrected the name: the real benchmark is **Retail Store Tycoon 3D**, a
mobile game, not a Roblox title. The 2.7 pass, having found nothing under the wrong
name, substituted **Retail Tycoon 2** (Roblox, Secondhand Studios) and benchmarked
it in §2. That substitution is now corrected: Retail Store Tycoon 3D is an Android
idle outlet-mall tycoon by **Mass Gamez** (Google Play, package
`com.idle.outletrush.tycoon.mg`, also published as "Idle Outlet Tycoon"; iOS version
under that name), launched 2024, ~47k installs, documented only by its own store
listing — no wiki, guides, or update logs exist. It is a fashion-outlet idle game
(tap to unlock floor tiles, departments and displays; hire cashiers and floor
stockers; daily objectives; idle earnings), far shallower than Retail Tycoon 2. A
full audit (BENCHMARK_RST3D.md, 2.8 run) checked every RT2-derived assumption in
§2/§4/§5/§6 against it: **3 keep, 5 are replaced, 14 are unverified and dropped as
competitor evidence.** Supermarket Tycoon (Roblox, §1) is unaffected and remains
the deep benchmark; Retail Store Tycoon 3D is the casual mobile-idle benchmark and
sets a low bar that Retail Baron already exceeds on nearly every axis. The design
decisions in §3–§8 stand — they were Retail Baron's own — but [V] tags that cited
Retail Tycoon 2 must be read as void wherever BENCHMARK_RST3D.md marks them
UNVERIFIED-DROP.
```

**Block B — replaces the §2 heading and its intro line:**

```markdown
## 2. Competitor B — Retail Store Tycoon 3D (Android, Mass Gamez)
*(Corrected 2026-12-21: this section originally benchmarked Retail Tycoon 2, which
the 2.7 pass substituted after searching the wrong name, "Retail Tycoon 3D". The
RT2 material below is retained for the record only and is NO LONGER competitor
evidence. The verified Retail Store Tycoon 3D findings, and the keep / replace /
drop ruling for every RT2-derived assumption in this section and in §4–§6, are in
BENCHMARK_RST3D.md (2.8 run), which supersedes this section.)*
```

---

## Sources (public, fetched 2026-12-21)
Retail Store Tycoon 3D: AppBrain listing page (full Google Play description, release
history, installs) · APKPure listing (description) · CafeBazaar listing (description,
0 ratings) · chrome-stats app page (package metadata, version code 19, creation date
2024-09-08) · TapTap / AppAgg / AppRecs listing mirrors (older "Idle Outlet Tycoon"
description generation) · Apple App Store "Idle Outlet Tycoon" by Mass Gamez (iOS
existence, offline-earnings line, size) via search results · appshunter.io iOS
comparison (IAP count/prices). Searches run: "Retail Store Tycoon 3D game" ·
""Retail Store Tycoon 3D" Roblox" (no Roblox title found) · ""Retail Store Tycoon 3D"
Google Play App Store" · ""Idle Outlet Tycoon" Mass Gamez gameplay guide tips" ·
""Retail Store Tycoon 3D" Mass Gamez gameplay walkthrough" · "Retail Store Tycoon 3D
Mass Gamez youtube gameplay review" (no wiki, guide, or named gameplay coverage found
in any of them).
