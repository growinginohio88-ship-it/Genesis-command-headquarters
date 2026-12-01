# Phase 1 Save System — Native Validation

This validation branch contains the latest reliability candidate, including the IndexedDB repository, ten manual slots, three rotating autosaves, era milestones, recovery candidate, and legacy-save migration retry handling.

Validation builds the Capacitor 7 Android project against SDK/target SDK 36, creates the Play AAB and debug APK, installs and launches on an API 36 emulator, then backgrounds, force-stops, and relaunches the app. Build and emulator evidence is retained as workflow artifacts. The workflow does not publish or overwrite the shared test release.

This is an isolated validation branch. It does not merge to `main` or change the 807-territory map, turn sequencing policy, or compressed save payload format.
