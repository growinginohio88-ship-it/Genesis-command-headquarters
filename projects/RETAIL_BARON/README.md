# RETIRED SNAPSHOT — do not develop or build here

This Headquarters copy is Retail Baron 2.8.4, superseded by the [canonical Retail Baron Unity repository, main](https://github.com/growinginohio88-ship-it/retail-baron-unity/tree/main), version 2.9.1 (code 20). PR #3 merged at `66c289b18cc7a420ff8f9cb5ba866c69a32f4f32`. The source below is retained for reconciliation and recovery only. Do not copy it over the active repository.

---

# Retail Baron (Unity)

Mobile retail tycoon for Android and iOS, built in **Unity 6.3 LTS (6000.3.30f1) with URP**. Portrait,
one-handed. This repo is the port of the v5 browser prototype, which stays the design reference for feel.

> Status: **pre-alpha, on hold for release** until it has been compiled in Unity, played on a real phone,
> and profiled. What has and hasn't been checked is in [`Docs/VERIFICATION_LOG.md`](Docs/VERIFICATION_LOG.md).
> The latest full review is [`Docs/REVIEW_2026-12-12_MERGED.md`](Docs/REVIEW_2026-12-12_MERGED.md).

## Open the project

1. Install Unity **6000.3.30f1** with Android Build Support (and iOS Build Support on a Mac).
2. Clone this repo and open the folder with **Unity Hub > Add > Add project from disk**. Packages
   (`Packages/manifest.json`) and project settings are checked in, and the URP asset
   (`Assets/_Project/Settings/RetailBaron_URP.asset`) is already assigned.
3. Run the menu items in this order once:
   - **Retail Baron > 1. Create Economy and Art Catalog assets** (also creates the Sound Bank)
   - **Retail Baron > 3. Auto-fill Art Catalog from imported art** (links models, signs, decor, rival art, fonts and sounds by name)
   - **Retail Baron > 2. Build greybox Store scene** (adds the Town, juice, audio and HUD), then press **Play**.
4. Tests: **Window > General > Test Runner > EditMode > Run All** (24 tests, including the pacing bot).
5. Write what you checked, with the date and commit, in `Docs/VERIFICATION_LOG.md`.

To play on a phone: **File > Build Profiles > Android > Switch Platform**, check `Scenes/Store` is in the
scene list, plug in the phone with USB debugging on, **Build and Run**. Android builds use IL2CPP and ARM64.
The package name is `com.genesisentertainment.retailbaron` (Android and iOS). It can't be changed after the
first Play Console upload.

## Tests without Unity

The game rules in `Assets/_Project/Scripts/Simulation` have no Unity references, so they and the EditMode
tests also run with plain .NET:

```
dotnet test Tools/SimTests
```

GitHub Actions runs the same command on every push (`.github/workflows/sim-tests.yml`).

## What's in the game

- **Simulation** (plain C#): shoppers, queue, combo scans, cashiers, stockers, rush hours, a 26-goal chain,
  5 store tiers, 5 upgrades, rivals and buyouts, offline earnings, franchise prestige, save data.
- **Economy** in `EconomyDefaults.cs` (the "elevated" tuning: $75 start, 8-hour offline cap at 50%), editable
  in the `Economy` asset. Pacing bot: active player finishes the chain in about 21 min, casual about 25 min;
  the tests fail if either drifts more than 10%.
- **Store view**: the team's art where the Art Catalog has it, greybox shapes where it doesn't. Tap a shelf to
  restock, tap the line to scan.
- **HUD** (uGUI, built in code, Baloo 2 + Nunito): cash, reputation, goal card, combo meter, rush banner,
  Shelf/Restock/Expand dock, Upgrades/Town/Settings sheets, Welcome Back card, toasts, floating cash.
- **Town**: visit each rival's interior and buy it from inside.
- **Juice**: the 12 triggers from `RB_Juice_Haptics_Spec.csv` (bursts, pops, shake, Baron reactions), haptic
  patterns (Android VibrationEffect), and sounds from the Sound Bank with synth placeholders for empty slots.
- **Save**: JSON in `persistentDataPath` with a previous-generation backup; offline earnings are banked before
  the Welcome Back card shows, so a force-close can't lose or double them.

## Layout

```
Assets/_Project/
  Scripts/Simulation/   game rules, plain C# (asmdef has no engine references)
  Scripts/Core/         GameLoop, SaveService
  Scripts/Store/        StoreView, TownView, PersonAnimator, TapTarget
  Scripts/UI/           GameHud, UiKit, UiButton
  Scripts/Feel/         JuiceDirector, AudioDirector, Haptics (+ Settings), SoundBank
  Scripts/Data/         EconomyAsset, ArtCatalog (ScriptableObjects)
  Scripts/Editor/       Retail Baron menu: setup, scene builder, art auto-fill, pacing bot
  Tests/EditMode/       simulation and pacing tests
  Art/Drive/            the art team's deliveries (models, icons, audio, VFX sheets)
  Art/Atlases, Art/Fonts
  Data/                 Economy and Art Catalog assets; Data/Reference: palette, juice spec, budgets
  Settings/             URP pipeline asset and renderer
Tools/SimTests/         .NET runner for the simulation tests
Docs/                   reviews, verification log, art handoff notes
```

## Rules for contributors

- **Never overwrite `main` with an older archive or working copy.** On 2026-12-11 a commit built from an
  older copy rolled back a day of work and broke the build; see the merged review. Pull first, and keep
  changes small.
- Commit `.meta` files together with the files they belong to, and delete both together.
- Add art under `Assets/_Project/Art/Drive/...` and re-run Auto-fill. Don't add second copies of a model.
