# Runtime asset staging handoff — Honor of Empires 1.1

**Prepared:** 2026-12-03  
**Current main baseline:** `8167745d23c7fa27a2505fcc26f8aff15b485dba`  
**Purpose:** stage already-produced runtime artwork without re-creating assets or merging stale renderer branches.

## Verified delivery inventory

### ART-WO-009 / ART-WO-010 — technology icons and Ancient heraldry

- Archive: `ART_WO_009_010_RUNTIME_ASSETS_READY.zip`
- Archive size: 13,337,902 bytes
- Archive SHA-256: `9e2053f45b76e8d92b4fd83b0c04d7a06d5c7f329f4ccf1e61902ccb461f6098`
- Manifest: `ART_WO_009_010_RUNTIME_MANIFEST.json` (394 rows)
- ART-WO-009: 334 technology icons, 256×256 WebP.
- ART-WO-010: 30 Ancient flags and 30 Ancient shield emblems, 256×256 PNG.
- Independent inventory: 394/394 manifest paths found; 394/394 SHA-256 values match; no missing or mismatched files.

**Destination paths, relative to the web project root:**
- `web/src/assets/tech/icons/<era>/`
- `web/src/assets/flags/ancient/`
- `web/src/assets/emblems/ancient/`

**Required integration**
1. Copy only the 394 runtime derivatives to the exact `runtime_path` values in the JSON manifest.
2. Update `web/src/ui/art.js` using exact technology IDs; retain the legacy keyword resolver as fallback.
3. Add explicit Ancient roster-ID flag lookup from the 30-entry manifest; retain procedural flags for all other roster entries.
4. Audit real UI call sites before adding shield-emblem presentation.
5. Do not copy masters, contact sheets, originals, or review-only files into Android runtime.
6. Run exact ID-set and hash checks, web build, Android packaging, and UI smoke tests.

### ART-WO-018 — six foundational people city artwork

- Archive: `Cities WO-018 final package — runtime, docs, manifest, 6 contact sheets.zip`
- Archive size: 31,630,959 bytes
- Archive SHA-256: `360ee7329ab1459e1a05e77343e7278bb264b136d0060dcdcb0ff89779be3100`
- Manifest: `CITIES-WO-018-FINAL/manifest.csv` (144 rows; every row marked done)
- 6 groups: woodland, mountain, plains, coastal, desert, arctic.
- 8 eras × 3 tiers: 6 × 8 × 3 = 144 images.
- All 144 runtime images are 512×512 RGBA WebP; all files exist and have valid WebP signatures.

**Destination paths, relative to the web project root:**

`web/src/assets/map_sprites/cultures/<culture>/<era_file>_city_<tier>.webp`

The manifest's `repo_path` column contains every exact destination. Copy from `CITIES-WO-018-FINAL/runtime/<culture>/`; do not copy masters or contact sheets into runtime.

**Required integration**
1. Stage all 144 files at the exact manifest paths in one dedicated branch.
2. Keep all six approved people groups; do not create additional foundational cultures.
3. For normal city sprites, resolve `civ.people` to the six group keys first; preserve regional `artCulture()` as fallback for nations without a people assignment.
4. Keep ruins and siege city routing on the existing regional route.
5. Do not overwrite or delete the existing regional city atlases/folders.
6. Add a runtime manifest test for all 144 paths, dimensions, and format.
7. QA six groups × eight eras × three tiers, phone-scale readability, zoom transitions, Android/WebView performance, and no white boxes/plinths.

**Existing road scope:** the approved road progression is already integrated in PR #29. Do not reimplement it while staging city files. It is dirt ruts → stone (Iron through Renaissance) → dark asphalt with yellow centre markings (Industrial onward), with railway distinct.

## Current integration PR disposition

| PR | Disposition | Current result |
|---|---|---|
| #20 | OPEN — binary staging still required | 394 tech/heraldry files verified in archive, not yet committed at runtime paths |
| #21 | CLOSED — superseded | 44 event stills + 48 RTK13 army assets staged in PR #28; event/army renderer integrated in PR #29 |
| #23 | CLOSED — stale branch superseded | Road renderer integrated in PR #29; city resolver awaits the 144 binary files above |
| #24 | HOLD | 12 category illustrations remain on hold pending side-by-side comparison with the 44 event stills |

## Branch and release rules

- Start new integration branches from current `main`; do not revive stale PR #21/#23 branches.
- Keep binary asset commits separate from resolver/code changes when that reduces conflict risk.
- Every asset must match its manifest ID, exact path, format, dimensions, and hash.
- Never remove a fallback until the replacement is staged and verified.
- No direct commits to main.
- Preserve the 807-territory map freeze and deterministic `compareOrders()`.
