# Retail Baron 2.6 source review

December 20, 2026. Baseline: Muse Unified 2.5, `18da559ea2914da19aa6351eeb86e4a2302547b8`.
Authority: “Fix any unfinished features” and “Also build all deferred roadmap features”.

**Source implementation is complete. Release acceptance is pending Unity compilation, PlayMode checks, an Android build, and physical-phone testing. The supplied APK remains the unchanged 2.5 candidate.**

## Defects corrected

- Shift profit counted inventory purchases and the same stock again when sold. Trends now use stock consumed/lost and bills incurred. Old trend buckets reset during v4-to-v5 migration; lifetime money and debt remain.
- Saving discarded unpaid baskets. Snapshots now return their goods to warehouse stock on restore without changing the running store or duplicating paid sales.
- A caught thief's goods vanished if shelves had been refilled. Surplus recovered goods now go to the warehouse, including when ordinary storage is full, and survive reload.
- Warehouse ordering omitted branch-only goods. Finances now lists products from every store.
- The pacing bot opened branches without ticking them. It now uses the live flagship/branch sequence.
- The plain .NET test project included six fixtures requiring Unity assemblies. Those remain in Unity's suite and are excluded from the engine-free runner.
- Frozen Foods migration now preserves legacy row-7 goods, compatible fixtures, existing product indices, and former Fresh Market prices.
- Offline sell-down receipts use actual prices and actual invoice costs, including discounted stock.
- Extra-till shoppers now remain at their assigned physical counter during service. Company shift buckets close after branch transactions, and auction escrow remains part of company value.

## Deferred features implemented

“Implemented” means source plus connected controls; scene and visual acceptance still requires Unity.

| Feature | Delivered behavior |
|---|---|
| Timed acquisitions | Town bid controls, 60-second live-play auctions, cash held for bids, local opponent bids, refunds, one-time settlement and saved state. Auctions pause while closed. |
| Regional standings | Town ranks local simulated companies by company value. |
| Branch visits and layouts | Your Company → Visit. Existing Build, full fixture/product picker, prices and staff controls operate on the visited store. The flagship retains the shared wallet and saves. |
| Physical tills | Upgrades contains purchase, grid movement and rotation controls; validated positions, cashier routes and figures are saved. |
| Frozen Foods | Eighth department, pizza and berries with original icon art; full-line goals and Superstores require all eight departments. |
| Growth rewards and titles | Persisted one-time rewards: 2 stores $250; 3 stores $750; 6 stores $2,500; first full-line store $1,000. Titles persist through franchising. |
| Staff duties and dismissal | Per-member rosters show quality, morale and XP, with Rest/Start shift and confirmed dismissal. Resting workers neither work nor earn wages. |
| Company staff and branch guards | All stores have roster/hiring controls in Your Company. Visiting a store also exposes its wage-band controls. Branch guards patrol and catch thieves; the successful guard earns 5 XP. |
| Member presentation | Numbered skill labels, actual removal on dismissal and hidden resting workers. |
| Offline bills and quality | Expenses use duty counts and wage bands; service estimates use working staff quality. Settlement is idempotent and receipts report bills. |
| Product prices | Assigned products can override their department price or return to it. Prices affect sales, demand, Reputation and saves. |
| Rival ambience | All three supplied WO-10 rival loops are assigned and selected during visits; returning restores store ambience. |
| Rank 6–8 floors | Three distinct original tile patterns, with Android import settings preserving the atlas grid. |
| Baron wardrobe | Auto, Classic, Shopkeeper, Ceremonial and Winter choices in Settings; original front/side/back outfit art on the existing animated rig. Choice persists. |

The existing dock remains organized as before. New controls are inside existing sheets. Source identity is **2.6 / Android code 11** and save schema **5**; older saves remain accepted.

## Evidence and limits

The original source bundle passed Git verification with complete history and the advertised head. The original APK passed ZIP CRC checks and exactly matched SHA-256 `290071ab55dd98805fae80a8035a456f006ce60fb431c07ef7d8218724bb46ed`: 69,958,483 bytes, ARM64 only.

The final independent result is **205 passed, 0 failed, 0 skipped**, including **21 new regression cases**, in `Docs/Validation/Simulation_2_6_results.xml`. It compiles and runs the actual engine-free C# sources with NUnit 3.14.0, including pacing. All project C# files also pass syntax parsing. This evidence does not substitute for Unity compilation or scene tests.

Six Unity-dependent EditMode fixtures, all existing PlayMode suites, and the two new `ExpansionIntegrationTests` still need execution. Muse's final 2.5 test XML, shader census and proof frames cited in the handoff were not included in its bundle; their advertised counts were not independently verified here.

Unity and Android build tools are not installed here. No 2.6 APK, APK-size measurement, scene proof, shader census, signing certificate or phone compatibility result is claimed. The 2.5 report warns its debug certificate differs from 2.1–2.4; preserve tester saves before changing signing keys or uninstalling.

## Reproduce and finish acceptance

1. Clone the delivered source bundle and select `codex/retail-unfinished-features`. Muse's original 2.5 `main` remains available for comparison.
2. Run `dotnet test Tools/SimTests` for the engine-free suite.
3. Open in Unity 6000.3.30f1 and run all EditMode/PlayMode tests, including `ExpansionIntegrationTests`. Inspect the new sheets, branch switching, tills, outfits and floors.
4. Build with `RetailBaron.EditorTools.PrototypeBuild.BuildAndroidApk`. Check actual APK identity, size, shaders and signing, then test install, touch input, save/reload and background return on a phone.
5. For GitHub integration, commit a matching source tree on top of current main. Do not force-push the unrelated canonical history.

The update is locally committed and packaged. It has not been published or merged into GitHub.
