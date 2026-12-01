# Honor of Empires 1.1 — Source Intake Review

**Review date:** 2026-11-30  
**Package received:** `HonorOfEmpires-1.1-source.zip`  
**Package version stated by source README:** Honor of Empires 1.1 (versionCode 3)  
**SHA-256:** `80f486836c34886046bd8bc135f3588a02923af2aee7197931b828e516dff06d`  
**Archive size:** 80,729,277 bytes (approximately 77 MiB)  
**Contents:** 1,095 files; approximately 85.0 MB uncompressed

## Intake decision

This is the newest source package supplied in this conversation and is the current **candidate baseline for continued inspection**. It is not yet imported into GitHub and is not marked as the approved repository baseline. The earlier `HonorOfEmpires-1.1-test-source.zip` remains a distinct package and has not been overwritten.

## Comparison with the earlier 1.1 test-source package

A path-normalized archive comparison found:

- 1,085 paths present in both packages.
- 1,013 common files are byte-identical.
- 72 common files differ. The differences are in README/workflow documentation and audio/music assets; no JavaScript source file differed.
- 10 files are new in the current package, consisting of the native Capacitor configuration, package metadata, Android template variables, app icon/splash sources and version utility.
- 411 files exist only in the earlier package; these are under its generated `android-shell/` output. The current package replaces that generated shell with a native Capacitor project scaffold rather than shipping the compiled shell.

This is a source-package refresh, not evidence that the game simulation/UI JavaScript changed between the two archives.

## Verified static checks

- `web/src/data/map_data.js` parses to exactly **807 territories**.
- All 807 territory IDs are unique.
- Terrain counts: plains 268, mountains 154, woodland 138, desert 108, arctic 70, jungle 69.
- Zero dangling adjacency references.
- Zero asymmetric adjacency relationships.
- Node syntax check passed for all 84 JavaScript files (84 checked, 0 syntax failures).

These checks support the existing 807-territory map freeze. No map data was edited.

## Build and packaging findings

1. The native template declares min SDK 24, compile SDK 36 and target SDK 36. Capacitor app ID is `com.honorofempires.game`.
2. The workflow assumes the repository source directory is `honor-of-empires/` and its workflow file is installed at `.github/workflows/build-honor-apk.yml`. The archive itself is rooted at `HonorOfEmpires-1.1/`; paths must be normalized during intake.
3. The workflow's working directories and copy paths become valid if the package is placed under the repository root as `honor-of-empires/`. Its push trigger is limited to branches matching `honor-of-empires/**`; task branches with other names will need manual workflow dispatch or a deliberate trigger adjustment.
4. `native/package.json` declares scripts that reference `native/tools/verify_build.mjs`, `native/tools/pace_check.mjs` and `native/tools/prepare_www.mjs`. None of those three files is present in this archive. The workflow currently bypasses these scripts and performs its own web copy/build commands.
5. The archive contains no generated `native/android/` Gradle project; the workflow generates it with Capacitor. This is expected for the stated source-based build process, but means the ZIP is not itself an already-built Android project.
6. The workflow's emulator launch test and Android build have **not** been executed in this review. Static source checks are not a substitute for a CI build or device test.
7. The README contains a partially redacted Play upload-key fingerprint and alias reference. Do not copy that README verbatim into public documentation or add signing credentials to the repository. Keep the verified upload key isolated as previously directed.

## Repository intake recommendation

Use a dedicated source root named `honor-of-empires/` in the existing private repository so the intended workflow paths line up. Keep the governance records under `projects/HONOR_OF_EMPIRES/`. Preserve the original uploaded ZIP and its SHA-256 in the intake record. Do not commit a partial source tree and call it complete.

The available GitHub connection can create and update UTF-8 text files, but does not provide a bulk local-directory upload or binary Git-LFS transfer path. Therefore the complete 1,095-file archive, especially the 889 WebP assets and 70 WebM audio files, has **not** been uploaded through this review. A proper bulk Git/LFS transfer is required before engineering work can use GitHub as the full source checkout.

## Review scope and limitations

No source code was modified. No Android build, npm install, emulator run, physical-device test, gameplay test or Play signing operation was performed. This report records archive inspection and static validation only.


## Prepared repository import package

A normalized import-ready archive was prepared locally at `HonorOfEmpires-1.1-GitHub-Import.zip`:

- SHA-256: `32df402cb426a32597c7af7dbe62ec33fbd5bcba8c3f039b19f09350a5c553f5`
- Size: 80,896,807 bytes
- 1,097 archive entries; ZIP integrity test passed.
- Places the full source under `honor-of-empires/`, preserves the upstream README as `UPSTREAM_README.md`, adds a source checksum manifest and build intake notes, and places the existing workflow at `.github/workflows/build-honor-apk.yml`.
- Adds a `.gitignore` for generated Android/web build output and signing-key files.
- The original source files are preserved; no gameplay or map source was edited.

This package is ready to overlay onto a clone of the repository on a task branch. It has not itself been pushed to GitHub.