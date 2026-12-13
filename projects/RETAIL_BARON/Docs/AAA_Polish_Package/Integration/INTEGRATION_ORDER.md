# Retail Baron — Integration Order

Execute in sequence. Do not skip gates.

---

## Phase 0 — Source of truth

1. Copy this entire package under:
   `projects/RETAIL_BARON/Docs/AAA_Polish_Package/`  
   (or merge individual files into their permanent locations below).
2. Make `Docs/AAA_POLISH_AND_AUDIENCE_DIRECTION.md` the authoritative filter for all subsequent decisions.

**Permanent homes (recommended)**
- `Docs/AAA_POLISH_AND_AUDIENCE_DIRECTION.md`
- `Docs/VOICE_AND_COPY_GUIDE.md`
- `Docs/VISUAL_ELEVATION_NOTES.md`
- Replace `Assets/_Project/Scripts/Simulation/EconomyDefaults.cs`
- Keep HUD / Juice notes in Docs or alongside UI/Feel scripts

---

## Phase 1 — Economy & copy (same day)

1. Replace `EconomyDefaults.cs` with the package version.
2. In Unity:
   - Open or recreate the Economy asset via **Retail Baron → 1. Create Economy and Art Catalog assets**
   - Confirm tiers, goals, upgrades, rivals pick up new text and numbers
3. Run **EditMode → Run All** (18 tests).  
   - Pacing bot must still complete near the 20–25 min active window (±10% rule remains).
4. Smoke: New Game → complete first 5 goals manually.

**Exit gate:** Tests green + no babyish goal/upgrade strings visible in play.

---

## Phase 2 — HUD command-panel pass

1. Apply `Scripts/UI/HUD_POLISH_NOTES.md` to `GameHud.cs` / `UiKit.cs`.
2. Strip remaining emoji-dependent labels from main loop where data now has empty icon fields.
3. Verify safe-area, primary dock glow affordances, goal card never covered by toasts.
4. Add Reduced Motion toggle if missing; wire to juice.

**Exit gate:** 3-second readability test (cash, goal, three actions) passes for a cold player.

---

## Phase 3 — Juice elevation

1. Apply `Scripts/Feel/JUICE_AND_FEEDBACK_NOTES.md`.
2. Confirm 12 triggers still wired from simulation events.
3. Align particle colors to elevated palette.
4. Implement reduced-motion branches.
5. Keep synthesized audio fallbacks until final banks arrive.

**Exit gate:** Tier-up and rival buyout are clearly the strongest moments; game never silent.

---

## Phase 4 — Visual & art integration

1. Follow `Docs/VISUAL_ELEVATION_NOTES.md` for lighting, camera, materials.
2. Run **Retail Baron → 3. Auto-fill Art Catalog** after any new GLB drops.
3. Prioritize:
   - Full shopper prefabs from modular kit
   - LOD1 usage under load
   - Locked department sign language (serious, not cartoon)
4. Greybox only as temporary; track remaining greybox in a short punch list.

**Exit gate:** No greybox characters in the default New Game view; palette reads premium.

---

## Phase 5 — Phone & performance

1. Complete `Checklists/PHONE_PASS_CHECKLIST.md` on real hardware.
2. Complete `Checklists/PERFORMANCE_BUDGET.md` (Tier 5 rush).
3. Fix framing, touch targets, thermal/throttling issues before any wider share.

**Exit gate:** Both checklists signed off; mid-range Android holds target FPS.

---

## Phase 6 — Package & record

1. Paste `Integration/CHANGELOG_ENTRY.md` into project changelog / PROJECT_STATUS.
2. Open work orders from `Integration/WORK_ORDERS.md` as needed for remaining art/VFX.
3. Only after Phases 1–5: mark internal “AAA candidate” for CEO review.
4. Cloud Save / analytics / store listing only after candidate approval.

---

## Rollback

- EconomyDefaults and copy are isolated; revert the single file + Economy asset if tests regress.
- HUD and juice changes should be branch-scoped until Phase 2–3 exit gates pass.
