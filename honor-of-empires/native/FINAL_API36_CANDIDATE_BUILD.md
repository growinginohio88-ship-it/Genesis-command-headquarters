# Final API 36 Candidate Build Record

This branch exists to run the repository's native Android candidate pipeline against the current integrated Honor of Empires source.

## Build contract

- Android target SDK: 36
- Capacitor: 7
- Java: 21
- Node: 20
- Outputs: unsigned Google Play AAB, debug-signed installable APK, reproducible build manifest
- Automated emulator gate: API 36 launch, IndexedDB durable-backend selection, background/force-stop relaunch, persistence-retention check, and ANR scan

## Acceptance boundaries

A successful build and emulator workflow verifies packaging and its automated emulator smoke test. It does not establish physical-device acceptance, Google Play upload-key signing, Play Console acceptance, full gameplay visual acceptance, or release certification.

The frozen 807-territory map and campaign/save architecture are unchanged by this build-record file. ENG-012 extended campaign and physical-device QA remains on the CEO hold.
