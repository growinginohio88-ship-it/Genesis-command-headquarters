# Source Baseline Intake Record

## Candidate package received — not yet imported

- **Original filename:** `HonorOfEmpires-1.1-source.zip`
- **Product/build version stated in package README:** Honor of Empires 1.1, versionCode 3
- **Date received/reviewed:** 2026-11-30
- **Source branch/commit:** Not supplied in the archive
- **SHA-256:** `80f486836c34886046bd8bc135f3588a02923af2aee7197931b828e516dff06d`
- **Archive size:** approximately 77 MiB (80.7 MB)
- **Uncompressed size:** approximately 85.0 MB
- **File count:** 1,095
- **Included top-level paths:** `web/`, `native/`, `build-workflow/`, `tools/`, `README.md`
- **Known restrictions:** 807-territory map is frozen; do not change map IDs/geometries or `compareOrders`/deterministic tie-breaking. Do not add signing secrets or expose the verified Play upload key.
- **Intake reviewer:** ChatGPT
- **Intake result:** Candidate source package inspected. 84 JavaScript files passed Node syntax checks. Map data validated at 807 unique territories with no dangling or asymmetric adjacency. Full Android build/device test not run.
- **Approved active baseline:** **No — pending CEO approval and complete repository import.**

## Comparison note

Compared with the earlier `HonorOfEmpires-1.1-test-source.zip`: 1,013 common files are byte-identical; 72 common files differ (README/workflow/audio assets); 10 files are new (native scaffold/configuration); 411 files are old-only generated `android-shell/` build output. No JavaScript source file differed in the comparison.

## Import plan

- Preserve this archive as the received source artifact.
- Import the complete source under repository root `honor-of-empires/` (not inside the governance folder), so the packaged workflow's expected source path can be honored.
- Copy `build-workflow/build-honor-apk.yml` to `.github/workflows/build-honor-apk.yml` only after reviewing its trigger behavior.
- Keep governance records in `projects/HONOR_OF_EMPIRES/`.
- Complete binary assets require a bulk Git/Git-LFS transfer; the connected GitHub text-file actions cannot upload this complete archive.
- Do not begin code edits against an incomplete or partial repository import.

See `Source/BASELINE_1.1_INTAKE_REPORT.md` for detailed findings.
