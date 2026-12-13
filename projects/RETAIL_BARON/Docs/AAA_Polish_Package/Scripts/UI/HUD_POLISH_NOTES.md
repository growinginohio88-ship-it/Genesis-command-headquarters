# Retail Baron — HUD Polish Notes

Goal: the HUD must feel like a **command panel for a retail empire**, not a toy menu.

Reference implementation lives in `Scripts/UI/GameHud.cs` + `UiKit.cs`. These notes are the acceptance bar for the next UI pass.

---

## 1. Hierarchy (always visible)

| Priority | Element | Rules |
|----------|---------|-------|
| 1 | Cash | Largest number, Baloo 2 or strong weight, top-left or top-center safe area |
| 2 | Active Goal card | Text + progress bar always readable; reward visible |
| 3 | Reputation | Compact bar; color shifts when low |
| 4 | Combo meter | Visible only when > 1.0 or during active window |
| 5 | Rush banner | Full-width, high contrast, only while rushing |
| 6 | Primary actions | Shelf / Restock / Expand — large, bottom dock, glow when affordable |
| 7 | Secondary entry | Upgrades + Town — clear but not competing with primary actions |

---

## 2. Primary action dock

- Three big buttons: **Shelf**, **Restock**, **Expand**
- Disabled / unaffordable state must be obvious (dim + no glow)
- Affordable state: soft gold or brand-accent glow
- Restock must never feel like a dead tap (simulation already prioritizes emptiest shelves)
- Labels: plain words, no emoji required

---

## 3. Sheets (Upgrades / Town)

- Slide or fade as **command panels**
- Clear title, scannable rows, cost + benefit on one line
- Owned rivals: Baron gold treatment on banner / row
- Buyout CTA: strong, single verb (“Acquire” or “Buy out”)
- Close target large enough for thumb

---

## 4. Copy inside HUD

Apply `Docs/VOICE_AND_COPY_GUIDE.md`:
- Goal text from elevated EconomyDefaults
- Upgrade names/descriptions without emoji dependency
- Toasts short and competent

---

## 5. Feedback

- Floating cash on sale (manual sales slightly stronger)
- Combo flare when window is active
- Soft camera shake only on tier-up / big buyout (respect reduced-motion)
- Haptics: follow existing 12-trigger table; prefer impact over “cute” ticks

---

## 6. Settings

- Sound / Music / Vibration
- Stocker refill threshold (“Restock when below”)
- Reduced motion (if not present, add)
- Start over — confirmation with clear consequence

---

## 7. Welcome Back

- State offline earnings in one clean line
- One primary CTA to dismiss and return to the floor
- No lengthy narrative

---

## 8. Implementation notes for GameHud.cs pass

1. Audit every hard-coded string against Voice guide.
2. Ensure safe-area padding on notched devices.
3. Keep portrait-first; do not break 1080×1920 reference layout.
4. Primary dock buttons should use the same affordance language (size, corner radius, glow).
5. Goal card must not be covered by toasts.
6. Test with max combo, rush, and low-rep states simultaneously.

---

## Acceptance

- A new player can identify cash, current goal, and the three main actions within 3 seconds
- Affordable vs locked states are unambiguous
- No babyish copy remains in the main loop
- Reduced-motion still communicates success/failure
