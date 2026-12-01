# Honor of Empires — Phase 1 Save Architecture Design

**Status:** Implemented in the isolated Phase 1 reliability candidate; API 36 emulator persistence validation passed; physical-device validation remains pending  
**Source baseline:** current `main` save/session implementation and CEO-approved Phase 1 kickoff  
**Decision gate:** CEO review is required before merging to the release branch; no save format or sequencing policy change is made

## 1. Current implementation findings

The current game uses synchronous localStorage-style functions in `web/src/sim/session.js`:

- `SLOTS = ['auto', '1', '2', '3']`: one autosave and three manual slots.
- Keys use the `hoe_core_save_` prefix.
- Saves are compressed with the existing `HOE1Z` LZW codec; plain JSON saves remain readable.
- `saveToSlot` writes the new value directly. If storage throws, it removes the existing value for that same key and retries. This can destroy the last valid copy if the retry also fails.
- The menu storage adapter falls back to an in-memory `Map` when localStorage is unavailable. That fallback is volatile and cannot survive app termination.
- Autosaves are written after a successful turn, when the app is hidden/page-hidden, and when leaving the campaign.
- The main-menu save screen exposes the single autosave and three manual slots, plus import/export.

The current save label has nation, turn, calendar year, territory count and build. The envelope already carries campaign ID, schema version and saved timestamp. Current code does not provide the requested ten manual slots, three-save rotation, protected era milestones, or a durable recovery candidate.

The reliability candidate also removes the destructive quota fallback from `saveToSlot`: a failed write now leaves the existing key untouched and is surfaced to the caller. The IndexedDB repository implementation described below has since been added and wired into the main menu and in-game save UI.

## 2. Target storage model

Use IndexedDB as the primary persistent store. Capacitor Android runs the game under a stable WebView application origin; IndexedDB is the appropriate browser-native store for larger structured records. Keep the existing compressed save text as the payload format for backward compatibility.

Database: `hoe-save-store`

Object stores:

- `saves` — keyPath `id`; stores payload, checksum, save metadata, kind, campaign ID and timestamps.
- `meta` — keyPath `key`; stores schema/migration state and the autosave rotation cursor.
- `staging` — temporary candidate records used for write-verify-commit operations.

Stable record IDs:

| Kind | IDs | Protection |
|---|---|---|
| Autosave | `autosave:1` … `autosave:3` | Rotating; never touches manual or milestone records |
| Manual | `manual:1` … `manual:10` | User-controlled; overwrite requires confirmation |
| Era milestone | `milestone:<campaignId>:<eraId>` | Protected from autosave and ordinary manual-slot rotation |
| Recovery | `recovery:active` plus temporary candidate | One latest known-good recovery point |

A stored record should contain:
- `id`, `kind`, `campaignId`, `payloadText` (existing compressed save string)
- `checksum` for the exact stored payload
- `metadata`: nation, campaign, era, turn, calendar date, playtime, territory count, build/schema version
- `createdAt`, `savedAt`, and a monotonically increasing record revision

The save envelope and compression format remain unchanged during the first storage migration. New metadata belongs in the IndexedDB record wrapper first, avoiding a forced rewrite of every existing save.

## 3. Write-then-verify-then-rotate

### Autosaves

1. Encode the committed Session using the existing codec.
2. Validate the envelope with the production `Session.fromEnvelope` path and compute a checksum of the exact compressed payload.
3. Write a temporary candidate into `staging`.
4. Read the candidate back; verify checksum, decode, and envelope compatibility.
5. In one IndexedDB read/write transaction, copy the verified candidate into the next autosave ring slot, advance the rotation cursor, and remove the staging record.
6. Only after that transaction commits is the previous oldest autosave replaced.

If any step fails, the transaction aborts, the previous three autosaves remain intact, and the UI reports that the new autosave did not complete.

### Manual saves

- Use ten fixed manual slots.
- Saving into a populated slot requires explicit overwrite confirmation.
- Stage, read back and validate the new payload before replacing the selected manual slot.
- Autosave rotation never reads, replaces, or deletes manual records.

### Era milestones

- Create a milestone after a successful committed turn that enters a new era.
- Key by campaign ID and era ID so another campaign cannot overwrite it.
- Milestones are excluded from ordinary autosave rotation and manual-slot cleanup.
- If a milestone already exists for that campaign/era, preserve it; any replacement must be an explicit user action.

### Crash recovery

- Maintain one active recovery record plus a temporary candidate.
- Produce the candidate only from a committed, valid Session snapshot.
- Verify it before atomically promoting it to `recovery:active`.
- On startup, offer recovery only when the candidate is valid, newer than the latest ordinary autosave, and its committed state, intelligence, or queued orders differ from that autosave. Do not silently replace a manual, milestone, or autosave record with recovery data.

## 4. Legacy localStorage migration

1. On first startup, inspect the four supported legacy keys: `hoe_core_save_auto` and `hoe_core_save_1` through `hoe_core_save_3`.
2. Decode both `HOE1Z` compressed saves and legacy plain JSON.
3. Run each envelope through the existing `Session.fromEnvelope` migration/validation path.
4. Write each valid legacy record into IndexedDB under its matching autosave/manual ID, preserving the original payload and metadata.
5. Read each new record back and verify checksum plus envelope validity.
6. Record migration completion only after every successfully migrated record has been verified.
7. Keep the original localStorage keys intact as a recoverable fallback; do not delete them automatically. If migration is interrupted or its completion marker cannot be committed, the next launch can safely retry.
8. Invalid legacy values remain untouched and are reported as unreadable; they are never treated as empty saves or silently overwritten.

Import continues to accept existing `.hoe`, JSON and compressed save files. Export continues to emit the existing compressed payload so older app builds can still read it.

## 5. Quota and failure behavior

- Query `navigator.storage.estimate()` when available and record observed usage/quota for diagnostics; request persistent storage where supported.
- Do not hard-code a universal IndexedDB quota. Android WebView quota behavior must be measured on the target device and emulator.
- On quota/write failure, preserve every existing save record and surface a clear error.
- Never delete the only valid copy as a first response to a full store.
- If IndexedDB is unavailable, use a guarded legacy localStorage compatibility path with write/read verification. Do not silently substitute an in-memory `Map` as though it were durable storage; clearly warn the player that durable saving is unavailable.

## 6. Metadata and compatibility

Required displayed metadata: nation, campaign, era, turn, calendar date, playtime, build/schema version and save timestamp.

- Keep `envelopeVersion`, `schemaVersion`, `SAVE_MAGIC` and the LZW codec stable for the first migration.
- Preserve current territory, intelligence and queued-order migration functions.
- Preserve the current import/export file contract.
- Add explicit record-format versioning to the IndexedDB wrapper so future migrations can evolve without rewriting old payloads.
- Playtime should be measured by the application session and accumulated into metadata; do not infer it from calendar turns.

## 7. Implementation and acceptance sequence

1. Add a standalone IndexedDB repository with transaction-safe staging and tests.
2. Add a legacy localStorage importer that leaves source keys untouched until verification succeeds.
3. Convert main-menu loading, saving, importing and exporting to await repository operations.
4. Add ten manual slots, three autosaves, protected milestones and recovery UI.
5. Add turn-commit and era-transition hooks; keep storage work outside canonical CampaignState.
6. Test quota failure, interrupted migration, corrupt candidates, transaction aborts, autosave rotation, manual isolation, milestone protection and recovery selection.
7. Run emulator persistence tests and physical Android background/force-stop/relaunch tests before promoting the storage change.

## 8. Explicit non-changes

This implementation does not change map data, game rules, turn sequencing, the existing compressed payload codec, upload signing keys, or the approved app baseline. The existing `HOE1Z` payload remains the import/export format. Legacy localStorage keys are retained after migration as a recoverable fallback; they are not deleted automatically.

## 9. Implemented in the Phase 1 candidate

- Added `web/src/sim/save_repository.js` with IndexedDB stores for saves, metadata, and staging records.
- Added stage → readback → checksum/decode validation → atomic commit for manual saves, autosaves, milestones, and recovery records.
- Added three rotating autosave IDs and ten independent manual slots. Manual overwrite requires confirmation; autosave rotation cannot replace manual or milestone records.
- Added campaign-and-era milestone records and a latest recovery candidate. Recovery is captured on app hide and offered only when its validated committed state, intelligence, or queued orders differ from the latest valid autosave.
- Added first-launch migration of the four legacy localStorage slots. Original keys remain intact until a later explicit cleanup decision.
- Added a guarded localStorage fallback with a visible non-durable-storage warning if IndexedDB cannot be opened.
- Added best-effort persistent-storage request, storage usage/quota diagnostics, and a startup IndexedDB write/read probe whose retained marker verifies data survives application relaunch.
- Added cumulative playtime to optional envelope metadata without changing CampaignState or the compressed codec.
- Wired main-menu loading, saving, import/export, and in-game saving to the repository; the in-game menu now exposes ten manual slots.
- Deferred the simulation, map renderer, game UI, and save repository imports until after the main menu's first paint or the player requests a campaign/save screen, reducing cold-start work.
- Added repository acceptance tests for migration, rotation, overwrite protection, compatibility, milestones, corruption, recovery ordering, fallback behavior, failed-migration backend retention, stale staging cleanup, and IndexedDB/localStorage quota preservation.
- Confirmed a failed legacy-migration marker write leaves the durable IndexedDB backend active and retains the original legacy payload for retry.
- Committed the generated native npm lockfile (`native/package-lock.json`) from the exact API 36 build that used it; native build scripts now use `npm ci`, deterministic web asset preparation, and offline module/reference verification.

## 10. Remaining validation

- GitHub Actions Node regression suite passes: 49 assertions across six suites, 0 failures. It does not emulate Android WebView IndexedDB eviction or physical-device storage quota conditions.
- A native Android API 36 build produced the Play AAB and installable test APK. The API 36 emulator installed and launched the app, backgrounded and force-stopped it, relaunched successfully, and confirmed the IndexedDB persistence marker was retained; no game ANR was detected.
- A separate clean-checkout build using the committed npm lockfile passed: `npm ci`, offline asset preparation, and verification of 83 reachable JavaScript modules all succeeded; the build manifest records toolchain versions, lockfile/AAB/APK SHA-256 hashes, and the debug APK certificate fingerprint.
- Physical Android background/force-stop/relaunch and low-storage tests remain required before release promotion.
