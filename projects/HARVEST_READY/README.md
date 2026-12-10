# Harvest Ready

Genesis Entertainment — project registration, 2026-12-10.

## Status: source import pending
The supplied `HarvestReady_Updated.zip` is preserved in the studio Google Drive backup. A source-only import archive, `HarvestReady_GitHub_Source.zip`, has been prepared (27 files; SHA-256 `758a9228eee2ab2b68fe22ecf1b4ccdb533dd7ceb64f332b5c2e01947788df64`). It is not yet committed here. This README is a registration record, not a working build.

## Intended layout
- `assets/`: offline HTML application, fonts, sample images.
- `source/`: extracted Android binary XML resources and JavaScript reference; not a complete Gradle project.
- `docs/`: review records and update notes.

## Release gates
Recover the complete native Android source/build configuration, integrate the updated web assets, rebuild and test before approving a master. The supplied v1.0.2 debug APK is not proof that the latest changes are compiled.

## Studio policy
GitHub is the working source of truth; Google Drive is the backup. Do not commit obsolete APKs, signing keys, credentials, local configuration, or generated build outputs.
