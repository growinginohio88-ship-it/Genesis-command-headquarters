# ART-D14 — Per-people asset coverage gap work order

**Purpose:** Complete the approved retirement of the legacy map-atlas runtime route.  
**Status:** Asset production required; do not remove atlas fallback until acceptance.  
**Source of truth:** CEO-approved D14 RETIRE decision and WO-024 v1.0 Final.

## Architecture constraints

- Per-people files are the only target runtime route for every nation.
- One canonical master per subject per people.
- Any temporary atlas rectangle must be generated from that same master.
- No separate atlas-only painting, no guessed/counterfeit source masters, and no deleting atlas assets before direct-file coverage passes.
- Preserve the existing atlas sheets as compatibility/rollback material until the exit gate is met.

## Confirmed resolver gaps

The current `map_sprites.js` resolver establishes these direct-file gaps:

| People group | Cultures | Missing direct-file subjects per culture | File count |
|---|---:|---|---:|
| Foundational people | 6 | `city_tier1`, `city_tier2`, `city_tier3`, `army_stack` | 24 |
| Expansion people | 8 | `battle_clash`, `airfield_starport` | 16 |
| **Total** | **14** | **40 direct-file targets** | **40** |

Foundational cultures: `woodland`, `mountain`, `plains`, `coastal`, `desert`, `arctic`.

Expansion cultures: `sub_saharan`, `south_asian`, `slavic`, `steppe`, `austronesian_pacific`, `first_nations`, `circumpolar`, `andean`.

The foundational resolver currently returns no direct file for city or army types, then falls back to the old-look atlas. The expansion resolver's `NEW_TYPE` map does not include `battle_clash` or `airfield_starport`, so those types fall back to old-look atlas artwork.

## Production requirements

For each of the 40 targets:

1. Create or identify the canonical master for that exact people/subject.
2. Record the master identifier and final runtime path in a manifest.
3. Produce the runtime file from that master, keeping consistent camera angle, scale, framing, lighting, ground contact, alpha treatment and visual language with the accepted art family.
4. Validate dimensions, format, transparency, file size and cryptographic hash.
5. Verify the runtime resolver maps the correct people and request type to that exact file.
6. Supply representative contact sheets for CEO/visual review before marking a subject accepted.

For foundational people, the three city tiers must read as a coherent progression (village → town → great city). The shared `army_stack` master must remain legible at small, medium and large map LODs. For expansion people, battle-clash and airfield/starport designs must be culturally coherent without implying a different technological era from the requesting sprite.

## Engineering acceptance

After the assets are approved:

- Extend `foundationalSprite` to route city tiers and army stacks to per-people files.
- Extend `NEW_TYPE` to route `battle_clash` and `airfield_starport` to per-people files.
- Remove old-look atlas fallback for required live requests only after every one of the 40 targets is present and hash-verified.
- Add tests that exercise all 14 cultures × all required live sprite types and fail if a required request resolves through atlas loading.
- Preserve graceful handling for genuinely optional/missing sprites; do not silently substitute another culture's atlas art.
- Pass the full reliability suite, offline web build/package QA, Android API 36 build/emulator smoke, and in-game visual review at representative eras, map zooms and Android device sizes.

## Do not close D14 until

The runtime resolver makes no atlas-sheet request for any required live sprite type; every target is traceable to its canonical per-people master; automated coverage passes; and actual gameplay visual QA is approved. The atlas files can then be removed from runtime in a separate cleanup change while any required archival copies remain outside the runtime tree.


## December 4 implementation reconciliation

This work-order's original 40-target gap snapshot predates the completed direct-file staging and is not the current runtime count. The later D14 integration connects the 22 direct-file targets (six foundational army-stack fallbacks, eight expansion battle-clash scenes and eight expansion airfield/starport facilities), alongside the 144 six-people city images and existing direct improvement/Wonder paths. The 56 manifest-confirmed dead legacy files were archived byte-for-byte outside the web runtime.

The CEO approved replacing atlas-backed improvement imagery with individual per-people files of equivalent visual quality and functionality. The atlas remains a temporary fallback until each replacement is verified; do not remove it prematurely. Legacy art-culture groups without canonical per-people masters retain compatibility routing until their own master sets and acceptance coverage are complete. D14 is therefore in a staged migration state, not a blanket atlas deletion.
