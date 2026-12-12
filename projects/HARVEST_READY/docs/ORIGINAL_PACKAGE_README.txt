Harvest Ready — Working Files Package
=====================================
Prepared for you by Grok — 2026-11-26

Contents
--------
1. HarvestReady-v1.0.2-debug.apk
   Current review build (1.1 MB). This is the one Muse prepared.
   SHA-256: f2feec2eea4af4027952f2b6ee0d41a9d6c2a8156d7e72182e6520de19149a70

2. HarvestReady-v1.0.1-original.apk
   Previous version (for reference).

3. assets/
   The live web assets used inside the APK:
   - index.html          (~55 KB optimized)
   - fonts/              Self-hosted Archivo + IBM Plex Mono
   - samples/            The 4 sample images

4. docs/
   - MUSE_REVIEW_PACKAGE.md          (earlier internal review notes)
   - Muse_Review_Package_for_Grok.md (the formal ship-gate review pack from Muse)

5. source/
   Extracted native pieces (AndroidManifest, classes.dex, layouts, icons)
   + app_logic.js (cleaned scoring + UI logic for easy reading)

How to use the assets
---------------------
The assets/ folder is a complete offline web app. You can:
- Open assets/index.html in a mobile browser for quick testing
- Drop the whole assets/ folder into a new Android WebView project
- Rebuild the APK by replacing the assets in the existing project

Note on installation
--------------------
If the APK still will not install:
1. Rename it to HarvestReady-v1.0.2.apk (remove spaces/parentheses)
2. Uninstall any previous Harvest Ready or Plant Photo Checker build
3. Enable "Install unknown apps" for the file manager you use
4. Tap through any Play Protect warning → Install anyway



Review/update note (2026-11-25)
-------------------------------
See docs/REVIEW_AND_UPDATE_NOTES.md for source-level findings and changes.
The HTML/JavaScript assets were updated, but the APK in this package was NOT
rebuilt or re-signed; do not treat it as containing the source changes.
