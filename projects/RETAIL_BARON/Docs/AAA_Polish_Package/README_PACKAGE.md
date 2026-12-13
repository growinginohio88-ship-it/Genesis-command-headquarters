# Retail Baron — AAA Polish Package (Older Kids / Early Teens)

**Prepared for:** Genesis Command Headquarters integration  
**Target product:** `projects/RETAIL_BARON/`  
**Audience:** Older kids & early teens (~10–16) + adults who like stylish management games  
**Tone goal:** Confident, stylish, rewarding — never babyish, never cynical  

This package contains every recommended change, new document, code drop-in, checklist, and integration order required to elevate Retail Baron from a solid mid-prototype into a proper AAA-feeling mobile tycoon.

---

## Package Contents

```
retail_baron_aaa_polish_package/
├── README_PACKAGE.md                          ← this file
├── Docs/
│   ├── AAA_POLISH_AND_AUDIENCE_DIRECTION.md   ← master tone & visual filter
│   ├── VOICE_AND_COPY_GUIDE.md                ← UI / goal / upgrade language rules
│   └── VISUAL_ELEVATION_NOTES.md              ← Gilded Toybox, matured
├── Scripts/
│   ├── Simulation/
│   │   └── EconomyDefaults.cs                 ← drop-in replacement
│   ├── UI/
│   │   └── HUD_POLISH_NOTES.md                ← hierarchy, labels, affordances
│   └── Feel/
│       └── JUICE_AND_FEEDBACK_NOTES.md        ← 12-trigger elevation
├── Integration/
│   ├── INTEGRATION_ORDER.md                   ← exact sequence to apply
│   ├── WORK_ORDERS.md                         ← assignable packages
│   └── CHANGELOG_ENTRY.md                     ← ready-to-paste changelog
└── Checklists/
    ├── PHONE_PASS_CHECKLIST.md
    ├── PERFORMANCE_BUDGET.md
    └── RELEASE_READINESS.md
```

---

## Core Thesis

Retail Baron already has the right bones:
- Pure C# simulation (testable)
- 5-tier expansion + departments
- Manual scan + combo skill expression
- Automation power fantasy (cashiers / stockers)
- Rival buyouts + offline earnings
- 18 EditMode tests including pacing bot

What it needs is **elevated craft**:
1. Language and naming that respect a 13-year-old
2. Visual bias toward refined materials instead of candy
3. Tighter first-minute and mid-game pacing
4. HUD that feels like a command panel, not a toy menu
5. Juice and feedback that sell impact, not cuteness
6. Clear phone and performance gates before any “AAA” claim

This package delivers all of that in concrete, integrable form.

---

## How to Use

1. Read `Docs/AAA_POLISH_AND_AUDIENCE_DIRECTION.md` first (the filter for every decision).
2. Follow `Integration/INTEGRATION_ORDER.md` exactly.
3. Drop `Scripts/Simulation/EconomyDefaults.cs` into the Unity project and regenerate the Economy asset.
4. Apply HUD, juice, and visual notes in the listed order.
5. Run the existing EditMode tests + the new phone/performance checklists.
6. Only then treat the build as an internal AAA candidate.

---

## Non-Goals (explicit)

- No multiplayer / real-time PvP
- No dark or hyper-realistic retail sim
- No removal of charm or juice
- No rewrite of the pure-C# simulation architecture
- No public release claim until phone + performance gates pass

---

*All files in this package are written to be committed under `projects/RETAIL_BARON/` or used as the authoritative handoff for the next engineering / art pass.*
