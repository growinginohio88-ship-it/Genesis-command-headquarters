# Source

This folder contains records for the authoritative, versioned Honor of Empires source tree.

**Current state:** The latest candidate, `HonorOfEmpires-1.1-source.zip`, has been inspected and statically checked. Its complete contents have **not** yet been imported into the repository. Do not assume the repository contains the active game source.

## Current candidate
- Package: `HonorOfEmpires-1.1-source.zip`
- SHA-256: `80f486836c34886046bd8bc135f3588a02923af2aee7197931b828e516dff06d`
- 1,095 files; approximately 84 MB expanded.
- 84 JavaScript files pass syntax checks.
- Map: 807 unique territories; zero dangling or asymmetric adjacency references.
- Detailed findings: [1.1 Source Intake Record](1.1_SOURCE_INTAKE.md).

## Intake rules
- Import the complete source package, not selected loose files.
- Normalize the source root to `honor-of-empires/`.
- Install `build-workflow/build-honor-apk.yml` at `.github/workflows/build-honor-apk.yml`.
- Record source filename, version/build identifier, date received, checksum and baseline restrictions.
- Preserve the incoming package unchanged before making edits.
- Never replace active source without preserving the previous version.
- Exclude upload keystores, signing passwords, API tokens and other secrets from Git.
