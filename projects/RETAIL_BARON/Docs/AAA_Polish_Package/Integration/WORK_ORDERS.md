# Retail Baron — Assignable Work Orders (AAA Polish)

Use these as independent packages. Each has a clear exit gate.

---

## RB-AAA-01 — Economy & Voice Drop

**Scope:** Replace EconomyDefaults, regenerate Economy asset, verify goals/upgrades/rivals text.  
**Owner:** Engineering  
**Depends on:** None  
**Exit gate:** EditMode tests green; first 8 goals show elevated copy in play mode.

---

## RB-AAA-02 — HUD Command Panel

**Scope:** GameHud + UiKit hierarchy, affordances, safe area, remove babyish strings, Reduced Motion toggle.  
**Owner:** Engineering / UI  
**Depends on:** RB-AAA-01 (for final goal strings)  
**Exit gate:** 3-second readability test; primary dock glow correct; toasts never cover goal card.

---

## RB-AAA-03 — Juice & Feedback Elevation

**Scope:** JuiceDirector / AudioDirector alignment to elevated palette; reduced-motion paths; confirm 12 triggers.  
**Owner:** Engineering / Feel  
**Depends on:** RB-AAA-02 helpful but not hard  
**Exit gate:** Tier-up and buyout are peak moments; never silent; reduced-motion readable.

---

## RB-AAA-04 — Shopper Prefab Assembly

**Scope:** Assemble modular shopper kit into complete prefabs; register in Art Catalog; remove greybox people from default spawn.  
**Owner:** Art + Engineering  
**Depends on:** Art kit availability  
**Exit gate:** New Game shows only assembled shoppers; catalog auto-fill clean.

---

## RB-AAA-05 — LOD, Instancing & Scene Budget

**Scope:** Enforce LOD1 under distance/load; GPU instancing for products where applicable; hit Tier 5 rush budget.  
**Owner:** Engineering  
**Depends on:** Prior LOD1 assets from polish passes  
**Exit gate:** `PERFORMANCE_BUDGET.md` targets met on reference mid-range Android.

---

## RB-AAA-06 — Lighting, Camera & Material Pass

**Scope:** Apply Visual Elevation Notes (key/fill/shadow, bloom selectivity, camera pitch/FOV, material ramps).  
**Owner:** Art / Engineering  
**Depends on:** None  
**Exit gate:** Side-by-side stills read as premium Gilded Toybox, not candy toy.

---

## RB-AAA-07 — Final VFX/SFX Banks

**Scope:** Replace placeholders with VFX-01..09 and final audio; keep trigger map.  
**Owner:** Art / Audio  
**Depends on:** RB-AAA-03  
**Exit gate:** All 12 triggers use final assets; mobile speaker check passed.

---

## RB-AAA-08 — Phone Certification Pass

**Scope:** Full `PHONE_PASS_CHECKLIST.md` on at least one Android + one iOS device.  
**Owner:** QA / Engineering  
**Depends on:** RB-AAA-02, RB-AAA-05, RB-AAA-06  
**Exit gate:** Checklist signed; no blocker bugs on touch, safe area, save/load, audio session.

---

## RB-AAA-09 — Internal AAA Candidate Package

**Scope:** Changelog, status note, known-issues list, build artifact identity, CEO review request.  
**Owner:** Lead / Engineering  
**Depends on:** RB-AAA-01 through RB-AAA-08  
**Exit gate:** CEO accepts or returns with a finite punch list. No public release implied.
