# Phase 1 — Native Build Validation

This branch exists to run the repository's existing clean-checkout Android build and emulator-launch workflow against the current reliability candidate.

- Parent code branch: `work/reliability-wo017-019-021-016`
- Source baseline: `main` plus the reliability candidate changes in PR #9
- App source: `honor-of-empires/web/`
- Capacitor project configuration: `honor-of-empires/native/`
- Workflow: `.github/workflows/build-honor-apk.yml`

No map data, save format, signing configuration, or gameplay behavior is changed by this validation note. The workflow creates an unsigned Play AAB and a debug-signed test APK, then installs and launches the APK in an Android emulator. It may update the private `honor-of-empires-test` prerelease after all required jobs pass.

Physical-device checks are not performed by this workflow and remain separate.
