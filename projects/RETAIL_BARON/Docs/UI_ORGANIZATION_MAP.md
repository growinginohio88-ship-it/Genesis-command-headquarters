# Retail Baron 2.7 — UI Organization Map

**Companion to `BENCHMARK_DESIGN_PASS.md` (§3). This is the concrete, buildable spec.**
Portrait Android · Style 1 low-poly 3D · Maroon `#5A1220` · Gold `#F2C14E` ·
Cream `#FAF3E3` · Baron Teal `#0E7C6B`.

## 0. Global rules (acceptance criteria for every screen)

| Rule | Spec |
|---|---|
| **Nothing clipped, nothing cut off** | All HUD inside the device safe area + ≥8dp margin. No element overlaps another element. No element is partially off-screen at any supported aspect ratio. If a row doesn't fit, it wraps or scrolls — it never slides under another element. The Baron portrait medallion and the logo plate are explicitly uncroppable: their full bounds are always visible. |
| Icon + word | Every action button: illustration on top, one word below. No icon-only action buttons. No text-only action buttons. |
| Touch size | Action buttons ≥64dp tall; primary CTA (START, ORDER, PLACE, DONE) ≥72dp. |
| One job per bar | Top bar = status only (no actions except ⚙). Bottom bar = actions only (no status readouts except badges). Goal = its own lane. |
| Colour semantics | Teal = go / confirm / money. Gold = goal / reward / attention. Maroon = panel & header surfaces. Cream = readable card surface, dark-maroon text. Red = problem badge only, always with an icon. |
| Type | Rounded bold font; minimum 16sp for labels, 20sp for button words, 24sp+ for numbers on pills. Sentence case, ≤6-word labels. |
| Camera safe zone | The 3D camera's interactive zone begins below the goal lane and ends above the bottom bar. No gameplay-critical object may be required to be tapped inside a HUD lane. |

**Reserved vertical layout (portrait, top→bottom):**
`[Top status bar] → [Goal lane] → [3D view / contextual panels] → [Bottom action bar]`
These four lanes are fixed. Panels open *inside* the 3D-view lane (bottom-sheet style,
max 70% height, store still visible above) — never full-screen takeovers except
Title, Loading, and the Company screen.

---

## 1. Loading screen

| Element | Spec | Priority |
|---|---|---|
| Background | Full-screen cream; low-poly store assembling piece-by-piece at centre | P0 |
| Logo | Crowned-cart crest, native aspect, centred above the assembling store. Never stretched | P0 |
| Progress | Gold bar, full width minus margins; Baron-with-trolley marker moves with real %; % number right of bar | P0 |
| Tip card | One picture card (illustration + ≤6 words) bottom, above safe-area edge; rotates per load | P1 |
| — | No buttons. No other text. Nothing over the logo | — |

## 2. Title screen

| Element | Spec | Priority |
|---|---|---|
| Background | Full-screen live Style 1 scene: player's store (starter store on first run), customers walking, day sky | P0 |
| Logo plate | Maroon board, gold "RETAIL BARON" lettering, crowned-cart crest; native aspect, sized from safe area, top-third. **Un-stretched, un-clipped — acceptance test: plate bounds fully on-screen on narrowest supported device** | P0 |
| Baron | Standing beside logo, current rank outfit, wave loop | P0 |
| START button | Huge teal, `▶ START`, ≥72dp tall, ~70% width, bottom-centre, gentle bounce. Resumes save automatically — this is the only entry button | P0 |
| Secondary row | Small cream buttons under START: `⚙ Settings` · `? Help`. Nothing else | P1 |
| Version | Small maroon text, bottom corner, inside safe area | P2 |

## 3. Main HUD — Top status bar (always visible in store view)

Fixed height, maroon bar with cream/gold elements, left→right:

| # | Element | Contents | Tap action | Notes |
|---|---|---|---|---|
| 1 | Baron medallion | Circular portrait, full head + top hat visible, crowned-cart ring | Opens Baron card (rank, outfit, next rank progress) | **Never overlapped by goal pill or any popup. Full circle always visible** |
| 2 | Cash pill | Coin icon + amount (teal text on cream) | Opens SHOP → Finance | Teal flash + floating "+$" on gain |
| 3 | Rank chip | Crown icon + rank number + mini star row | Opens SHOP → Company (rank ladder) | Baron portrait ages with rank (existing rule) |
| 4 | Reputation face | Face icon (happy/ok/sad) + ★ count | Opens Reputation breakdown (4 picture rows: Full Shelves / Clean / Pretty / Roomy, each with its own face) | Modelled on RT2's 4-factor rating |
| 5 | ⚙ Settings | Gear, alone at right edge | Settings sheet | Only action allowed in the top bar |

Excluded from the top bar (moved, by design): goals (own lane), day/clock (goes on the
door Open/Closed sign in-world + SHOP), warehouse count (lives on STOCK badge),
notifications (badges on their owning bottom buttons).

## 4. Main HUD — Goal lane (directly under top bar)

| Element | Spec |
|---|---|
| Goal pill | Gold pill, left-aligned, max 60% screen width, trophy icon + short text ("Stock 10 Bread") + progress "4/10" + reward icon (coin/★) |
| Overflow chip | "+2" chip on the pill's right edge when more goals exist → tap opens full goal list (MORE) |
| Behaviour | Slides in on new goal; completion = burst + coins fly to cash pill + next goal slides in. Never more than one pill. Never overlaps medallion (it starts to the pill-lane's left edge, below the bar — separate lane, see §0) |
| Empty state | No pill; lane collapses to 0 height (3D view grows). No placeholder bar |

## 5. Main HUD — Bottom action bar (the kid bar)

Five equal buttons on a maroon bar, cream icons/words, each ≥64dp tall, icon above word:

| Button | Icon | Word | Opens | Badge |
|---|---|---|---|---|
| 1 | Hammer | BUILD | Build mode (§6) | Gold dot when a placed fixture is unassigned ("?" shelves) |
| 2 | Box | STOCK | Order sheet (§7) | Red **!** + count of empty shelves; gold dot when new boxes wait in warehouse |
| 3 | People | STAFF | Staff sheet (§9) | Gold dot when a hire is affordable & a station is empty |
| 4 | Crowned cart | SHOP | Company screen (§10) | Gold dot when an unlock/expansion is affordable |
| 5 | Star | MORE | More sheet: Goals · Daily Gift · Help (tutorial replay) · Save · Settings | Gold dot on unclaimed daily gift |

Rules: button order never changes; badges sit on the button's top-right corner, inside
the bar; the active context (e.g. warehouse interior) never removes this bar — it is
replaced only by the Build bar (§6) or Carry bar (§8), which occupy the same lane at
the same height.

## 6. Build mode

**Entry:** BUILD button → camera lifts to ¾ view, top bar stays, goal lane hides,
bottom bar becomes the Build bar.

| Zone | Contents |
|---|---|
| Category rail | Horizontal picture-card rail directly above the Build bar: `Shelves · Cold & Fresh · Checkout · Tables · Decor · Walls & Floor · Staff Spots` — big illustrated cards, selected card lifts + gold outline |
| Item strip | Second rail above category rail (opens on category tap): item cards with picture, name, price; locked items show the unlock as a picture + "Rank 3" / department icon — never a silent grey box |
| Ghost preview | Translucent item follows finger; green + smiley = fits, red + frown = blocked; grid snap with free-slide |
| Build bar (bottom) | `[↻ TURN] [✓ PLACE — teal, big] [✕ BACK]` — exactly 3 buttons while an item is held; when nothing is held: `[🗑 SELL MODE off/on] [✓ DONE — teal, big]` |
| Placed-item popup | Long-press a placed item: `Move · Turn · Sell` picture popup + (for shelves) `Change what's on it` |
| Assignment bubble | New/empty shelf shows pulsing "?" bubble → tap → product picker: picture grid (unlocked products valid for that fixture), each card shows warehouse stock count; pick → price stepper (`− price +`, margin face: happy/ok/sad) → teal ✓ |
| Walls & Floor mode | Style cards in item strip; tap-drag paints; wall colour swatches as big colour circles with names |

**Exit:** DONE → camera glides down, main bottom bar returns, any unassigned shelf
keeps its "?" bubble in store view.

## 7. Order sheet (STOCK button) — bottom sheet, ≤70% height

| Element | Spec |
|---|---|
| Header | Maroon strip: "Order" + warehouse picture + total warehouse space bar (boxes icon, filled/ total) |
| Sort | Low-stock first, always. Tabs = department picture chips (All first) |
| Product row | Picture · name · two stock numbers with icons (`shelf n` / `box n`) · big `− n +` stepper · line total. Perishables (produce) show freshness sparkle when shelf stock is fresh, amber clock when ageing |
| Footer | Order total (teal) + big teal `ORDER ✓` button; unaffordable = button shows shortfall ("Need $40 more") — never silently disabled |
| After order | Sheet closes, van animation outside, STOCK badge gains gold dot, "New boxes!" toast with warehouse picture |

## 8. Warehouse + Carry bar (restock flow)

**Warehouse screen state:** entering the warehouse (tap its door / STOCK badge) moves
the camera inside; layout is diegetic first, HUD second:

| Element | Spec |
|---|---|
| Box stacks | Physical stacks per product, picture label on each stack, count number on a hanging sign; stacks visibly grow/shrink. Empty bay = dashed outline + product picture ghost ("Order more?") → tap opens Order sheet at that product |
| Storage tier visual | Warehouse size = purchased tier (T1–T4); next tier shown as gold-outline expansion zone with price sign |
| Tap a stack | Baron walks to it, picks up box (product picture on box side). Bottom bar → Carry bar |
| **Carry bar** | `[Box picture ×count in box] [DROP] [STOCK IT → teal]` + a gold path-arrow in-world to the nearest matching shelf. Wrong-shelf tap = gentle shake + shelf sign shows its own product picture (teaches the match) |
| Stocking | Tap glowing shelf → stocking animation → shelf fill meter (on shelf sign) rises → box count in Carry bar falls; box empty → Baron bin-toss animation → Carry bar reverts to main bottom bar |
| Helper Glove toggle | In warehouse, top-right of 3D lane: glove icon toggle. ON + restocker hired = tap box, tap shelf, restocker runs it. No restocker = toggle shows staff picture + "Hire a Helper" → deep-link STAFF |

**Shelf sign (in-world, part of restock readability):** every shelf carries a sign with
product picture + fill meter bar (teal full / amber low / red + **!** when empty) +
price tag. The sign is the single source of truth for assignment (fixes #12).

## 9. Staff sheet (STAFF button) — bottom sheet

| Element | Spec |
|---|---|
| Staff cards | One big card per staff member: portrait, role picture, name, level stars, face (happiness), wage. Tap → detail: department assignment picture-chips, Day/Night shift toggle, "I do it / Helper does it" restock toggle (for restock-relevant roles) |
| Hire row | Role cards (Cashier, Restocker, Cleaner, Guard, Manager, Driver…) with hire price; **station-gated**: if the required station isn't built, card shows station picture + gold `Build it →` button deep-linking to Build mode at the right category (fixes #11). Never a dead grey button |
| Empty state | Picture + "No helpers yet — hire your first!" + arrow to hire row |

## 10. Company screen (SHOP button) — the one full-screen takeover besides Title

Cream screen, maroon header with crowned-cart crest + store name (editable pencil).
Sections as big picture rows, in this order:

| Section | Contents |
|---|---|
| Departments | Department cards: picture, name, lock state shown as the exact key ("Rank 4" / "Finish Bakery goal") — every dependency named & pictured (fixes #11); tap → department detail (products, prices per product with steppers, fixtures) |
| Grow | Plot expansions & branches: map-style picture cards, price, what it visibly adds |
| Upgrades | Only upgrades with a visible effect; each card shows before/after pictures (NO invisible upgrades rule) |
| Prices | Shortcut to per-product price list (same steppers as shelf tap) |
| Money | Ledger summary: today in/out with green/red arrows, simple bar picture; full ledger behind "See all" |
| Rivals | Rival cards: picture, their rank vs yours, last event |
| Rank | Rank ladder: Baron's ages/outfits per rank, rewards pictured per step |

Back = big `← BACK` top-left, always in the same place.

## 11. Popups & toasts (all screens)

- Popups are centred cream cards, maroon header, max 2 buttons, primary always teal
  right, secondary cream left; picture first, words second (≤12 words body text).
- Toasts live in the goal lane's space (below top bar), never over the medallion,
  never over the bottom bar; auto-dismiss ≤3 s; max 1 at a time (queue, don't stack).
- Confirm-for-spend: any single spend >25% of current cash gets a picture-confirm card
  (item picture + price + cash-after). Kid-safe, and it teaches money.

## 12. Acceptance checklist (QA signs against this)

- [ ] Narrowest supported device: medallion, logo plate, all 5 bottom buttons fully
      visible, nothing overlapped, nothing off-edge — Title, Main HUD, Build, Warehouse.
- [ ] Goal pill animating in/out never covers the medallion or cash pill at any frame.
- [ ] Every action in the game reachable in ≤2 taps from the main bottom bar's five doors.
- [ ] No icon-only or text-only action button anywhere.
- [ ] Every locked thing shows its key as a picture + short label; zero silent greys.
- [ ] Carry bar, Build bar and main bar are the same height and lane; no layout jump.
