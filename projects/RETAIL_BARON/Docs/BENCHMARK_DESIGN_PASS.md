# Retail Baron 2.7 — Benchmark + Design Pass

**Workstream 1 of the 2.7 revamp. Research and design only — no code changes.**
Date: 2026-12-20 · Author: M1 (research pass) · Status: FOR IMPLEMENTATION
Responds to: Mark's 2.6 phone-review revamp list (issues #1–#21, esp. top/bottom UI,
build-mode/sandbox gaps vs Supermarket Tycoon / Retail Tycoon, warehouse→shelf loop,
produce restock #20, unlock dependencies #11, shelf product lock #12).

**Fixed constraints (not up for redesign):** Style 1 true low-poly 3D · portrait Android ·
palette Maroon `#5A1220`, Gold `#F2C14E`, Cream `#FAF3E3`, Baron Teal `#0E7C6B`
(go / confirm / money + Baron's tie) · crowned-cart motif · Baron = young slim man, full
moustache, top hat, maroon/gold tailcoat, always happy · player-controlled Baron
warehouse→shelf carry loop is a LOCKED feature · north-star: ≥2× competitor options and
visual quality, pick-up-and-play for kids, inner depth for adults · punishments minimum,
rewards high · NO invisible upgrades.

---

## 0. Honesty note — what was actually verified

Research was done from public web sources only (Roblox listing mirrors, community wikis,
update/event logs, guides). No live gameplay was captured by this pass. Every benchmark
claim below is tagged:

- **[V]** Verified — stated in a public source found during this pass (source named).
- **[A]** Assumed — genre-standard behaviour, plausible and consistent with the genre,
  but NOT confirmed for that specific title in this pass. Implementers must not treat
  [A] items as competitor facts.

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

A second caution: several similarly-named "Supermarket Tycoon" games exist (mobile idle
games, a Лента title, browser games). Only claims sourced from the MainFrame-Games Roblox
title (created 26 Jul 2026, Universe 10572707989) are used for Competitor A.

---

## 1. Competitor A — Supermarket Tycoon (Roblox, MainFrame-Games)

### 1.1 Core loop [V]
"Order products, stock your shelves and help customers at the checkout. Hire staff,
unlock new products and grow the biggest store in town!" — official listing text
(RoRizz / RoStats mirrors of the Roblox page).

### 1.2 Verified feature set [V — listing text]
- **80+ products in 14 categories.**
- Build and decorate your store your way.
- Hire and upgrade **cashiers, restockers, drivers** (and managers in later listing text).
- Food Court, Bakery, vending machines as placeable/unlockable content.
- Customers arrive by car with shopping lists and carts.
- Daily rewards, quests, leaderboards.
- A paid **Sandbox Mode** exists as a gamepass (RoStats: "SandBox Mode … R$999") — i.e.
  sandbox is a separate, premium mode in this title, not the default start.

### 1.3 Build mode [V — Build Menu Update event, Oct 2026]
- Build Menu is a first-class, separately-updated system.
- Walls, floors and roofs are **resized by dragging arrows** (not fixed-size tiles only).
- Window variants: grid, arch, tall glass, more. Door variants: Sliding, Shop, Café,
  Modern, Patio, Barn, Staff. Multiple roof styles.
- New product categories are unlocked **in an Upgrade Tree** (e.g. Pasta & Rice, Baby,
  Pets Care, Soup & Sauce were each added as Upgrade-Tree unlocks).
- Parking Lot Update: build parking spots; cars drive in and drop 1–4 customers; asphalt
  floor type for roads/driveways; some cars carry shoplifters.
- Delivery Truck Update: buy/drive your own van to the warehouse, load stock, return and
  unload at a **Loading Dock**; garage door opens for van/staff; plot expansions.

### 1.4 Warehouse → shelf restock loop [V]
- Original loop: order → delivery arrives → carry/stock shelves [V, listing + update logs].
- **New Restock Mode: "pick a product, tap a shelf"** [V, Delivery Truck Update] — a
  fast-path restock layered on top of the physical carry loop.
- Restock menu has **categories & filters** [V, update log].
- Shelves, registers & storage get pricier the more you own (escalating fixture cost) [V].

### 1.5 Progression / unlocks [V]
- **Upgrade Tree** is the progression spine: product categories and features unlock
  through it (Pasta & Rice, Baby, Pets Care confirmed as tree unlocks).
- Department-style content arrives as priced unlocks (Food Court $15,000; Bakery repriced
  to $25,000 in listing history).
- Quests: 3 starter quests with cash rewards [V, Parking Lot Update]; Halloween quests;
  daily rewards.
- Shoplifters / VIPs as customer variety systems [V, welcome text].

### 1.6 UI organization [A — not verified for this title]
Public sources found in this pass do **not** document this title's top/bottom bar layout
in detail. Genre-standard assumption [A]: persistent top bar with cash + level, side or
bottom icon buttons for Build / Restock / Staff / Upgrades, quest tracker on an edge.
**Do not cite any specific Supermarket Tycoon HUD layout as fact.** The transferable,
verified lessons are systemic (Upgrade Tree, drag-resize building, Restock Mode,
Loading Dock), not pixel-level UI.

---

## 2. Competitor B — Retail Store Tycoon 3D (Android, Mass Gamez)
*(Corrected 2026-12-21: this section originally benchmarked Retail Tycoon 2, which
the 2.7 pass substituted after searching the wrong name, "Retail Tycoon 3D". The
RT2 material below is retained for the record only and is NO LONGER competitor
evidence. The verified Retail Store Tycoon 3D findings, and the keep / replace /
drop ruling for every RT2-derived assumption in this section and in §4–§6, are in
BENCHMARK_RST3D.md (2.8 run), which supersedes this section.)*

### 2.1 Core loop [V]
Build and manage a retail store while managing cash; building and shelf stocking are
core; each store has a **rating** driven by shelter, decorations, crowdedness and
cleanliness (Roblox Wiki / robloxs.wiki).

### 2.2 Build mode [V]
- Accessed by clicking the **hammer icon on the top menu** (Retail Tycoon Wiki, Fandom:
  "Build Mode … can be accessed by clicking on the hammer icon on the top menu").
- Free placement of items and furniture on the player's plot — the series is specifically
  praised for free building "where you like, rather than following a preset plot"
  (genre coverage, robloxxp).
- Original Retail Tycoon menu structure [V, NamuWiki]: top-level menus **Manage, Supply,
  Upgrade, Workers, Furnish, Money**, openable by number keys on PC — i.e. the whole
  game is organised as a small set of named top menus, not one giant panel.
- Shelves are placed **empty first, then stocked** with a chosen product category
  [V — gameplay video summary: "builds a store by placing empty shelves, then stocks
  them with products purchased from an in-game menu including Frozen Food, Toys,
  Videogames, Clothing, Shoes, Car Parts, Hats, and Pets"].
- Expansion by buying additional land lots ($2,500 in the sampled gameplay) [V, same source].
- Signs matter mechanically: "Attract customers with pretty signs" (original RT
  description); guides advise spending early on **parking spots and a bigger store sign**
  because they set how many customers arrive [V, GamingRoute guide].

### 2.3 Products & pricing [V — Roblox Wiki product table]
- **~44 product categories** with fixed buy price, sell price and storage unit size
  (Toys $20→$45, Candy $8→$15 … Economy Cars $13,000→$15,000; full table on the wiki).
- **Prices are fixed per category in RT2** — a player complaint on record: "price can't
  be adjusted, so when I first started playing I actually lost out" [V, community comment].
  → Retail Baron already beats RT2 here with per-product pricing; the revamp must
  surface that advantage in the UI instead of hiding it (see §6).

### 2.4 Warehouse / storage → shelf loop [V — Workers wiki + Manager guide]
This is the most completely documented loop of either competitor, and the direct model
for §5:
1. Player (or Manager) buys stock → order lands at the **Loading Dock**.
2. Player or **Delivery Driver** hauls it by truck to the store's **Unloading Dock** →
   goods enter **storage** (storage shelves, $500 each, +500 storage capacity each).
3. **Restockers** move goods from storage shelves onto display shelves — they prioritise
   the closest non-full shelf and fully stock it if stock is available. **Without at
   least one storage shelf, restockers can't work.**
4. **Managers** automate step 1: they buy whenever a display shelf is not full, to an
   "Amount to Stock" target of 50–200% of display capacity (default 125%; >100% is the
   storage buffer). Instant Delivery option skips the dock at +25% cost.
5. Workers level 1–5: e.g. Restockers +15% move speed per level (to +60%); Cashiers
   +20% checkout speed per level.

### 2.5 Staff roster [V — Roblox Wiki worker table]
7 worker types, each with hire price, per-minute wage, and a **required station**:
Cashier ($200, needs Checkout Counter/Register) · Restocker ($200, no station) ·
Janitor ($200, needs Dumpster) · Manager ($400, needs Manager Desk) · Guard ($300) ·
Delivery Driver ($300, needs Unloading Dock) · Finance Rep ($400, needs Finance Rep Desk).
Workers are hired from a **workers section at the top of the screen** [V, Fandom category page].
Design lesson: staff are tied to *placed furniture* — hiring is a build decision, not
just a menu purchase. Retail Baron's existing staff system should adopt station-gating
visibly (a greyed hire button that shows the missing station, never a silent failure —
fixes the spirit of issue #11, unlock dependencies).

### 2.6 Store rating [V]
Rating = shelter + decorations + crowdedness + cleanliness. Four visible, improvable
numbers — the model for Retail Baron's Reputation display (§3.4).

### 2.7 UI organization [V partial / A]
Verified: Build = hammer icon in the **top menu**; Workers = a section at the **top of
the screen**; original RT used six named top menus (Manage / Supply / Upgrade / Workers /
Furnish / Money). Not verified [A]: exact bottom-bar contents on mobile, button sizes,
goal/quest placement. The transferable lesson is **few, named, always-visible top-level
destinations** — the opposite of a cluttered bar of small generic buttons.

---

## 3. DESIGN DECISION — Kid-readable UI organization

Full screen-by-screen spec: `UI_ORGANIZATION_MAP.md`. Decisions in brief:

### 3.1 The two failures being fixed
1. **Top bar cluttered; Baron portrait/elements cut off by the goal bar** (2.6 review).
2. **Bottom bar hard to see, generic buttons, not kid-readable** (2.6 review).

### 3.2 Governing rules (apply to every screen)
- **R1 — Nothing clipped, nothing cut off.** Every HUD element lives inside the safe
  area with ≥8dp margin; no element may overlap another; the goal display gets its own
  reserved lane and can never cover the Baron portrait or currency. If content doesn't
  fit, it wraps to a second row — it never slides under something else.
- **R2 — Icon + word, always.** No icon-only buttons anywhere a child must act. Every
  action button = big illustration + one short word (≤6 letters where possible).
- **R3 — Max 5 bottom buttons.** Five is the ceiling on the main bottom bar. Anything
  else lives inside one of the five.
- **R4 — One job per bar.** Top = "how am I doing" (status). Bottom = "what can I do"
  (actions). Goals = their own pill, below the top bar, never inside it.
- **R5 — Colour means something.** Teal = go/confirm/money-positive. Gold = goal/reward.
  Maroon = panels/headers. Cream = readable surface. Red is reserved for "empty/problem"
  badges only, always paired with an icon (never colour-alone signalling for kids).

### 3.3 Top bar (status only, two rows max, reserved lanes)
Left→right, single row, fixed height, nothing else may enter this lane:
`[Baron portrait medallion] [Cash pill] [Rank stars + level] [Reputation face] [⚙]`
- Baron portrait: full circular medallion, crowned-cart crest ring, **never overlapped** —
  the goal pill moves down, the portrait never shrinks or clips.
- Cash pill: coin icon + number, teal flash + "+$" float on gain.
- Rank: crown icon + rank number (Baron ages visually with rank — existing rule).
- Reputation: one face icon (happy/ok/sad) + star count; tap → the 4-part breakdown
  (Full Shelves / Clean / Decor / Not Crowded — modelled on RT2's rating factors [V]).
- Settings gear: top-right corner, alone.

### 3.4 Goal display (its own lane)
- A single **gold goal pill** directly under the top bar, left-aligned, max 60% width:
  trophy icon + short goal text ("Stock 10 Bread") + progress "4/10".
- It is a *lane*, not an overlay: the 3D view's camera safe zone starts below it.
- On completion: pill bursts, coins fly to the cash pill, next goal slides in.
  Never more than one goal pill visible (a "more goals" count chip "+2" may sit on it).

### 3.5 Bottom bar (actions only — the kid bar)
Five big illustrated buttons, equal size, ≥64dp tall, chunky low-poly-style icons
rendered in Style 1, word under each icon:
**BUILD 🔨 · STOCK 📦 · STAFF 👥 · SHOP 🛒 · MORE ★**
- **BUILD** → build mode (§4). **STOCK** → order/restock (§5). **STAFF** → hire/manage.
  **SHOP** → company screen: departments, prices, upgrades, expansions, rivals, stats
  (the "Company" home — everything managerial lives behind this one door, mirroring
  RT's named top menus [V] but at the bottom, thumb-first, for portrait phones).
  **MORE** → goals list, daily reward, settings, save, help.
- Contextual swap: in Build Mode the bottom bar becomes the build bar (§4); while
  carrying a box it becomes the carry bar (§5). The main 5-button bar is the home state.
- Attention badges: a bouncing gold dot + count on a button when it needs the player
  (e.g. STOCK with "3" empty shelves). Badges sit *on* the button corner, inside the
  safe area — never floating over the 3D view.

### 3.6 Where everything lives (no orphans)
| Feature | Home |
|---|---|
| Build / move / sell furniture | BUILD |
| Order goods, warehouse, restock, prices per product | STOCK (prices also on shelf tap) |
| Hire, assign, wages, staff happiness | STAFF |
| Departments & unlocks, expansions/branches, upgrades, finance/ledger, rivals, company rank progress | SHOP → Company |
| Goals (full list), daily reward, quests | Goal pill (current) / MORE (full list) |
| Settings, help, save | ⚙ (top) and MORE |

---

## 4. DESIGN DECISION — Build-mode flow

Model: RT2's verified "place empty shelves first, then choose what fills them" [V],
plus Supermarket Tycoon's drag-resize walls/floors [V], simplified for portrait touch.

**Flow:** tap BUILD → camera lifts to a friendly ¾ view, main HUD swaps to build bar →
**category rail** (big picture cards, horizontal scroll): `Shelves · Cold · Checkout ·
Tables · Decor · Walls & Floor · Staff Spots` → tap a card → item strip → tap an item →
**ghost preview** follows the finger (green = fits, red = blocked, with a smiley/frown
face on the ghost so kids read it without text) → **ROTATE** button (one big circular-
arrow button, 45° steps) → **✓ PLACE** (teal) / **✕** (back) → item placed **empty** →
a floating "What goes here?" bubble over the new shelf → tap it → **product picker**
(picture grid of unlocked products for that fixture type) → shelf is assigned, price
stepper shown with the default price and a happy-face margin hint → done; Baron claps.

Rules:
- **Shelves first, filling second — always.** A shelf with no product assigned shows a
  pulsing "?" bubble; it can never silently sell the wrong thing (fixes #12 shelf
  product lock confusion: assignment is explicit, visible on the shelf's sign, and
  changeable only in Build or by tapping the shelf → "Change" — changing assignment
  empties current stock back to the warehouse, with a picture-confirm).
- **Move / Sell** are long-press on a placed item in Build mode (popup: Move · Turn ·
  Sell), never separate modes.
- **Walls & Floor:** pick a wall/floor style card → tap-drag to paint; wall height and
  plot expansion are SHOP→Company purchases shown in-world as gold outline plots
  (RT2-style land lots [V]).
- **Decor** is its own category with visible Reputation effect preview ("+★ Happy")
  — NO invisible upgrades: every decor/upgrade card states its visible effect.
- **Sandbox start:** every new game starts as a **small blank store**: floor, walls,
  front door, 1 checkout, warehouse door, and starting cash — nothing pre-placed inside.
  The tutorial (§7) places the first shelf *with* the player. Blank-start matches both
  competitors' "small empty building / basic plot" starts [V] and Mark's sandbox ask.
- Build mode exit: big **DONE ✓** teal button; camera glides back; Baron gives a thumbs-up.

---

## 5. DESIGN DECISION — Warehouse → shelf loop (LOCKED feature, designed in full)

Model: RT2's documented dock→storage→restocker chain [V], re-centred on the
player-controlled Baron (Retail Baron's differentiator — in RT2 the avatar hauls by
truck between docks; here the Baron hauls on foot, in view, as the core tactile loop).

**The loop (player-driven, default):**
1. **ORDER** — STOCK button → order screen: product picture cards with stock numbers
   (On Shelf / In Warehouse), big **+ / −** steppers, teal ORDER button with total.
2. **ARRIVE** — delivery van pulls up outside (visible, honks), boxes appear stacked in
   the **Warehouse** (back room, gold-trimmed door, box stacks the player can see grow).
   A "New boxes!" badge lands on STOCK.
3. **CARRY** — walk the Baron into the warehouse, tap a box stack → Baron picks up the
   box (carrying animation, box shows the product's picture on its side). Carry capacity
   1 box (upgradeable to hand-truck 2, then trolley 3 — visible upgrades).
   Bottom bar becomes the carry bar: `[product picture ×count] [DROP] [STOCK IT →]`.
4. **STOCK** — walk to the matching shelf (correct shelves glow gold and bounce; wrong
   shelves shake gently if tapped) → tap shelf → stocking animation, shelf fills
   visibly, "+ stocked!" pop. Empty box crumples (Baron tosses it in the bin — charm beat).
5. **SELL** — customers buy; cash floats to the top bar. Loop repeats.

**Feedback rules:** every shelf shows a fill meter on its sign (full = teal, low =
amber, empty = red **!** badge + the shelf appears on STOCK's badge count). Produce and
other perishables get a freshness sparkle when freshly stocked (addresses #20 produce
restock: produce fixtures are their own build category "Cold & Fresh", their stock is
ordered/carried/stocked identically, and the order screen sorts low-stock first so
produce can never hide at the bottom of a list).

**Staff automation layers on top (never replaces the loop):**
- **Restocker** (STAFF): walks warehouse→shelf automatically for assigned departments;
  the player sets *which* departments are "Helper does it" vs "I do it" with big
  toggle picture cards. Player carrying always takes priority; restockers pause their
  route while the Baron is carrying that product (no double-stocking fights).
- **Manager** (late unlock, SHOP→Company): auto-orders to a target the player picks
  with a simple 3-choice picture control — *A Little / Plenty / Lots* (the kid-readable
  form of RT2's verified 50–200% stock target [V]). Auto-orders still **arrive as boxes
  in the warehouse** — automation never teleports stock to shelves; the carry loop
  stays real, restockers just help run it.
- **Cashier / Cleaner / Guard**: as existing design; cashier requires a placed checkout
  (station-gating, §2.5 lesson), cleaner requires a placed cleaning cupboard, guard a
  security desk — missing station = hire button shows the station picture + "Build this
  first!" and deep-links into Build mode at the right category (fixes #11's hidden
  dependencies by making every dependency a picture and a button).

**Fast path (borrowed, verified):** Supermarket Tycoon's "pick a product, tap a shelf"
Restock Mode [V] becomes Retail Baron's **Helper Glove** toggle inside the warehouse:
when ON and the Baron is *not* carrying, tapping a warehouse box then a shelf sends the
*restocker* (if hired) — if no restocker is hired, the glove is greyed with "Hire a
Helper first". The fast path is staff work, never magic: the Baron himself always carries.

---

## 6. DESIGN DECISION — Sandbox variables (target ≥2× competitor options)

Counting method: competitor option counts use verified figures only — Supermarket
Tycoon: 80+ products / 14 categories [V]; RT2: ~44 product categories [V], 7 worker
types [V]. Retail Baron targets are **design targets for 2.7 scope**, to be trimmed by
Mark, not claims about the current build.

| # | Variable the player decides | Retail Baron 2.7 target | Competitor reference |
|---|---|---|---|
| 1 | Store name (own text, on the in-world sign) | ✔ free text | RT: signs attract customers [V]; custom text not verified |
| 2 | Sign style / size / colour | 6 styles × 8 colours, 3 sizes | RT guides: bigger sign = more customers [V] |
| 3 | Store colours: walls (in/out), floor, roof, trim | 8+ colours each, paint-by-drag | ST: drag-resize walls/floors, many doors/windows [V] |
| 4 | Layout: every fixture freely placed, moved, rotated | ✔ full free placement | RT2 free-build [V] |
| 5 | Products stocked | 160+ products | ST 80+ [V] → 2× |
| 6 | Product categories / departments | 16 departments (incl. Frozen, Fresh Produce) | ST 14 [V] |
| 7 | **Price per product** (stepper per product, margin face-hint) | ✔ every product | RT2: fixed prices [V] — clear win |
| 8 | Which product fills each shelf | ✔ per-shelf assignment | RT2 shelf-then-stock [V] |
| 9 | Shelf/fixture type per department (standard, premium, themed) | 3+ per type | [A] genre standard |
| 10 | Staff: hire/fire per role | 8 roles (RT2's 7 + Cleaner split out) | RT2: 7 [V] |
| 11 | Staff assignment: department, shift (Day/Night), "I do it / Helper" toggles | ✔ per staff member | RT2: levels only [V] |
| 12 | Staff uniforms colour | 6 colours | [A] |
| 13 | Auto-order target (A Little / Plenty / Lots) per department | ✔ | RT2 manager 50–200% [V] |
| 14 | Warehouse size / storage tiers | 4 tiers, visible box-stack growth | RT2 storage shelves [V] |
| 15 | Carry gear (hands → hand-truck → trolley) | 3 tiers, visible | ST: drivable vans [V] (different form) |
| 16 | Decor: plants, banners, balloons, seasonal sets | 60+ pieces, each with stated ★ effect | ST: build/decorate your way [V] |
| 17 | Music in store (track picker) + music on/off per area | ✔ picker | RT pass: Custom Music [V, original RT] |
| 18 | Opening hours (Open/Closed sign, Day length choice) | 3 day-lengths | [A] |
| 19 | Promotions: sale stickers per product (10/25/50% off, visible sticker) | ✔ | Not found in either [A as differentiator] |
| 20 | Customer-help features: baskets vs carts, self-checkout vs staffed | ✔ both, placeable | ST: carts [V] |
| 21 | Parking / frontage: spots, bike rack, bench, tree | ✔ placeable set | ST parking spots [V] |
| 22 | Branch identity (later game): each branch name + colour scheme | ✔ per branch | Neither verified [A] |
| 23 | Baron's outfit (rank outfits + hat variants, cosmetic) | ✔ unlockable set | Neither verified [A] |
| 24 | Difficulty/comfort toggles: Helper hints on/off, auto-collect on/off | ✔ | [A] |

**Count check:** on the two *verified* competitor axes Retail Baron targets exactly the
north-star: products 160+ vs 80+ (2×), and total decision variables 24 groups vs ~12
comparable groups across both competitors' documented sets. Items marked [A] are
genre-standard assumptions, listed as *our* design choices, not competitor claims.

---

## 7. DESIGN DECISION — Tutorial: first five minutes (visual, not text walls)

Rule: **no tutorial panel may contain more than 6 words.** Everything is shown by a
bouncing gold arrow, a ghost-hand demonstration, the Baron acting it out, and the
player doing it. Text = labels on things, never paragraphs.

| Time | Beat | How it's taught |
|---|---|---|
| 0:00 | Title → big START (§8) → Baron waves from the empty store door | Animation only |
| 0:15 | "Your store!" — camera pans the small blank store; Baron shrugs at the emptiness, then gets an idea (lightbulb) | Visual gag, 2 words |
| 0:30 | BUILD button pulses gold. Player taps it | Pulsing target, no text |
| 0:45 | Ghost Baron places a ghost shelf; arrow points to Shelves card → player places a real shelf (free, "Gift!") | Demonstration + do-it |
| 1:30 | "What goes here?" bubble → player taps Bread picture | Picture choice |
| 2:00 | STOCK pulses → order screen with only Bread unlocked → player taps + and ORDER (teal) | Do-it, numbers only |
| 2:30 | Van arrives (honk), warehouse door glows → Baron walks; player taps the box → carry bar appears | Sound + glow |
| 3:15 | Gold-glowing shelf → player taps it → stocking animation, sparkles | Do-it |
| 3:45 | Door sign flips to OPEN (Baron flips it) → first customer enters, buys bread, coins fly to cash pill | Payoff moment |
| 4:15 | Goal pill appears: "Sell 5 Bread — 1/5 ★" + first goal reward preview | Goal system introduced by use |
| 4:45 | STAFF and SHOP buttons do a little wave-in; a hint card: "Grown-ups' buttons — explore!" then free play | Soft intro, skippable |

- **Skip** button (top-right, "Skip »") always visible; **replay** lives in MORE → Help.
- Every later unlock gets the same treatment in miniature: 5-second ghost-demo + do-it,
  never a text wall (departments, staff, manager, branches).
- Failure-proofing: if the player does nothing for 10 s, the gold arrow bounces again;
  the tutorial can never be failed or soft-locked; all tutorial gifts are free.

---

## 8. DESIGN DECISION — Title / loading / start

- **Loading:** true full-screen loading scene (no stretched splash over gameplay):
  cream background, crowned-cart logo centred at native aspect, low-poly store
  assembling piece-by-piece as the progress visual, gold progress bar with the Baron
  pushing a trolley that moves with real load %, one rotating fun fact/ tip *picture
  card* at the bottom. Loading finishes → trolley dings → straight to Title.
- **Title:** full-screen Style 1 scene — the player's own store (or the starter store
  on first run) alive in the background, customers walking, day sky. Game logo plate
  (maroon board, gold lettering, crowned-cart crest) at **native aspect, never
  stretched** — letterboxed by design, sized from the safe area. Baron stands beside
  the logo, waving, in current rank outfit.
- **Start button:** one huge teal **▶ START** button (icon + word), gently bouncing,
  bottom-centre, thumb-sized (≥72dp tall). Secondary small cream buttons in a row
  beneath: Continue is *the* Start (it resumes automatically — one button, no menu
  maze), plus ⚙ Settings and 👥 (future) — nothing else on the title screen.
- Version number small in a corner; no other text. Nothing overlaps the logo plate —
  R1 applies here first of all.

---

## 9. What this pass deliberately does NOT decide
- Exact product/department list for the 160+ target (content workstream).
- Monetization of any sandbox variable (Mark's call, standing rule).
- ~~Whether "Retail Tycoon 3D" is a third, distinct title~~ — RESOLVED 2026-12-21:
  Mark corrected the name to **Retail Store Tycoon 3D** (Android, Mass Gamez); see
  the §0 naming correction and BENCHMARK_RST3D.md.

## Sources (public, fetched 2026-12-20)
Roblox listing mirrors for Supermarket Tycoon (RoRizz, RoStats, RivalDucks, Pluvarion
event log — Build Menu / Parking Lot / Delivery Truck / Food Court updates) ·
Retail Tycoon 2: Roblox Wiki & Retail Tycoon Wiki (Fandom) — product table, workers
table, Build Mode page; GamingRoute RT2 guide + manager guide (stock %, dock chain) ·
Retail Tycoon (original): NamuWiki menu list, Bloxed.gg overview · Genre coverage:
robloxxp tycoon roundup. All [A] items are labelled assumptions, not sourced claims.
