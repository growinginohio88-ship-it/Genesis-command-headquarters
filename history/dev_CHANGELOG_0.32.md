# Honor of Empires Core Build 0.32 — Reliability polish

## Changes
- Removed the menu's reference to missing `src/assets/keyart/citadel.webp`; retained the cinematic dark/gold atmosphere with self-contained gradients.
- Replaced the missing siege cannon image with a styled, accessible siege emblem.
- Replaced the missing defeat key-art image with a self-contained defeat banner.
- Added `tools/verify_build.mjs` for JavaScript syntax, required-file, and literal local asset checks.
- Added an intelligence smoke test covering owned/adjacent visibility, hidden enemy concealment, and allied intelligence sharing.
- Added a campaign smoke test covering seeded world setup, new-game initialization, save/load, three turn advances, and intelligence persistence.
- Added an import smoke test for 38 app modules and checks for unresolved relative imports and literal JS asset paths.
- Made music event registration safe when the module is imported outside a browser.
- Updated the README with verification instructions and scope.

## Validation performed
- Node syntax check: 43 JavaScript modules (including the new tooling).
- Campaign smoke test: passed (3 turns, save/load and intelligence persistence).
- Intelligence smoke test: passed.
- Required files and literal local assets: passed.
- HTTP serving check: `index.html` returned 200.
- Relative module import path scan: no unresolved relative imports.
- Application module import smoke test: 38 modules loaded successfully.
- Direct references to local assets in source: no missing files found.

## Not claimed
This is a static and targeted logic pass. A full interactive browser/Android WebView campaign, long-run AI campaign, and save/load compatibility session still require hands-on runtime QA.

A headless Chromium launch was attempted but the container browser process failed before rendering (environment/zygote startup failure); no visual browser QA is claimed.
