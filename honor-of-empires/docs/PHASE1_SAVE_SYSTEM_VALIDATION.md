# Phase 1 Save System — Native Validation

This branch carries the isolated reliability candidate and the completed IndexedDB save-system implementation for a clean native Android build check.

Validation scope:
- Build the Capacitor 7 Android project from the repository's clean web source.
- Compile the Play AAB and debug test APK against Android SDK / target SDK 36.
- Install and launch on an API 36 Android emulator.
- Background, force-stop, and relaunch the application.
- Preserve all outputs as GitHub Actions artifacts; do not publish or overwrite the shared test release.

This is a validation-only branch. It does not merge to `main` or alter the 807-territory map, turn sequencing policy, or existing compressed save payload format.
