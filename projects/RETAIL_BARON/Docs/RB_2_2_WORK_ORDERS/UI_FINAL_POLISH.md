# RB-C03-FINAL — Phone UI readability and polish
CEO direction 2026-12-19: audit/reorganize anything not right; nothing cut off or taking too much space; brighten buttons, clear destinations. Target Muse Prototype 2.3, not previous 2.1. Retain Baron maroon/gold/cream style, existing illustrated assets, five primary destinations, approved menu/splash and recognizable navigation. CEO now authorizes targeted organization changes where required for readability; no unrelated redesign.

## Readability candidate
The old remotely accessible UiKit.Button assigns white title text; UiButton.Update forces white or translucent white even after recoloring and highlight blending. This is not evidence that exact 2.3 source still behaves identically; Muse report says button behavior unchanged and reports gold #F2C14E. White-on-gold ratio 1.68:1; dark ink 10.74:1. Choose label/icon contrast against final opaque face after interaction styling. Preserve authored palette semantics: maroon framing, warm cream/gold navigation, teal confirm/go/money, red danger only. Do not make every control gold or teal. Use rim/highlight and short label for selection rather than brightness alone. Keep disabled labels readable and distinguish disabled via state, not opacity alone.

| Role | Candidate face | Text | sRGB contrast |
|---|---|---|---|
| selected | #F2C14E | #2A0D12 | 10.74:1 |
| navigation | #F6E8CE | #43101D | 13.04:1 |
| primary | #168D79 | #180C10 | 4.66:1 |
| secondary | #A94D61 | #FFFFFF | 5.36:1 |
| disabled | #D3C6B6 | #5C4A48 | 4.95:1 |
| danger | #B52A3D | #FFFFFF | 6.24:1 |
These are candidate tokens, not applied game changes. Reference contrast calculation tested 4913 sampled RGB colors with warm ink/white/black fallback, minimum 4.501:1; six role pairs exceed 4.5:1. Actual on-device appearance depends on compositing, textures, highlights and Unity color space. Staged C# helper and NUnit source are in ui-candidates; not compiled. Integrate only after inspecting 2.3 UiButton/UiKit. Prefer stable foreground per semantic button role and avoid foreground flicker across pulse states; use helper for contrast validation/fallback, not indiscriminate per-frame flashing. Preserve button press/disabled logic, rich-text accents, image icon assets. Check normal, pressed, selected, disabled, highlight extremes and modal backgrounds. Ensure colored icons remain recognizable.

## Full screen audit and reorganization
- All five dock destinations: Build, Restock, Upgrades, Expand, More. Keep icon plus short plain label; consistent tap areas, no bare letters, active state visible, no hidden essential action. Do not change game controls unrelated to readability.
- HUD: money/goal/rep and setup hints compact; retain camera play space. No duplicate advice or impossible setup prompts. Large currency values compact only where necessary; full amount in details.
- Build and goods picker: consistent card spacing, title, image, cost and one primary action; fix mid-word Imperial Wall Banner wrap with a compact label or two intentional lines; do not crop name, price or action. Avoid fixed oversized rows; use measured preferred heights, wrap at word boundaries, scroll where needed. Keep buttons pinned in reachable area, not behind text.
- Upgrades, staff, prices, More/Town, settings, rankings and future finances: quick summary first, Details and ? for depth, pencil for editing, confirmation for irreversible decisions; put less-used settings together. Reuse existing controls rather than adding buttons. Long text in scrollable modal, one clear close/back; no off-screen confirmation.
- System UI: safe-area insets on all sides; test real notches, gesture bar, Android back, keyboard editing, rotation handling; verify gameplay not obscured. Minimum touch target aim 48 dp, at least 8 dp spacing where possible. Validate real logical size rather than assuming Canvas units equal dp.
- Test 360x640, 360x800, 393x852 logical portrait, 810x1440 and 1080x2400 captures, actual phone. Check text scaling/longest labels, $999.99 / millions, every menu, all store tiers, closed/open, zero stock, errors, no money, selected/disabled, tutorial, rapid taps, scroll and back. No clipping, overlap, inaccessible buttons, accidental world taps, hidden destinations, excessive panel space. Capture before/after with actual 2.3 source. Use layout measurements and proof assertions plus visual review; not a substitute for device testing. Address inaccessible magenta sign separately if confirmed. Floor bright near-field is known; no wholesale relighting before comparing evidence.
## Release gate
Full exact 2.3 source and APK not received. Report-only intake; do not apply 2.1 deltas blindly or claim UI fixed. Rebase prior C03 patches against 2.3, avoid duplicate fixes. Once source is available, fix actual measured defects and implement brighter role-based controls, then independently compile and rerun Unity suites and phone proof. No new APK yet. 
