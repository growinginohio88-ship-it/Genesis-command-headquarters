# Retail Baron (Unity)

Mobile retail tycoon, Unity 6.3 LTS + URP, iOS and Android. This repo is the port of the browser
prototype (v5); the prototype stays the design reference for numbers and feel.

## What works today

- **The whole game simulation in plain C#** (`Assets/_Project/Scripts/Simulation`): shoppers, queue,
  combo scans, cashiers, stockers, rush hours, 26-goal chain, 5 tiers, upgrades, rivals and buyouts,
  offline earnings, franchise prestige, save data. No Unity types inside, so it is fully testable.
- **Economy numbers generated from the prototype's `economy.js`** (`EconomyDefaults.cs`), editable in
  an `Economy` asset in the Inspector.
- **Tests** (`Assets/_Project/Tests/EditMode`): a port of the prototype's playtest bot plays the game
  (active player about 21 min to finish the chain, casual about 25; fails on more than 10% drift), plus
  rules tests. 18 tests.
- **Mobile HUD** (`Scripts/UI/GameHud.cs`), built from code in the Gilded Toybox style with Baloo 2 and
  Nunito: cash counter, reputation bar, goal card with progress, combo meter, rush banner, three big
  actions (Shelf, Restock, Expand) that glow when affordable, Upgrades and Town sheets, Settings
  (sound, music, vibration, stocker refill point, start over), Welcome Back card, toasts and floating cash.
  Safe-area aware, portrait-first (1080 x 1920 reference).
- **Juice** (`Scripts/Feel`): the 12 triggers in `RB_Juice_Haptics_Spec.csv` wired to the simulation:
  coin bursts, combo flares, restock pop-in (0.6 -> 1.08 -> 1.0), sold-out puffs, walkout storms,
  goal confetti, tier-up fireworks, camera shake, Baron reactions, haptic patterns (Android amplitude
  waveforms; iOS heavy hits only) and sounds. Sounds come from a `SoundBank` asset; any empty slot plays a
  synthesized placeholder, so the game is never silent.
- **Town** (`Scripts/Store/TownView.cs`): visit each rival business. The camera flies across town to a
  themed interior (WO-07 layout: 3 x 3 fixture grid and a service counter) with browsing shoppers; buy
  it from inside, and its banner turns Baron gold. Uses `RB_RIV_*` art when present, themed shapes otherwise.
- **Store view**: uses the team's art where it exists and greybox shapes where it doesn't, character
  clips (Walk, Hurry during rush, WaitInLine, Scan, Restock, BaronCelebrate...), department signs (padlocked
  before they open), floor decals, entrance and decor. Tap a shelf to restock, tap the line to scan.

## First-time setup (about 15 minutes)

1. Install **Unity 6.3 LTS** with Android Build Support (and iOS Build Support on a Mac) from Unity Hub.
2. Clone this repo. (Art is plain git for now; see `.gitattributes` for switching to Git LFS later.)
3. `Packages/manifest.json` is in the repo (glTFast 6.21.0, which the skinned character GLBs need,
   Input System, URP, uGUI, Test Framework). If `ProjectSettings/` isn't in the repo yet: in Unity Hub make
   **New project > Universal 3D (URP)**, close Unity, copy that project's `ProjectSettings/` folder into
   this repo next to `Assets/`, and commit it. Then open this repo folder with **Add > Add project from disk**.
   Say Yes if Unity asks to enable the new Input System backend.
4. Menu **Retail Baron > 1. Create Economy and Art Catalog assets** (also creates and assigns a URP
   pipeline asset if the project has none, and a Sound Bank).
5. Menu **Retail Baron > 3. Auto-fill Art Catalog from imported art** (links every `.glb`, the fonts and
   the audio clips it finds by name)
6. Menu **Retail Baron > 2. Build greybox Store scene**, then press **Play**.
7. Run the tests: **Window > General > Test Runner > EditMode > Run All**.

To play on a phone: **File > Build Profiles > Android > Switch Platform**, add `Scenes/Store` to the
scene list if it isn't there, plug in the phone with USB debugging on, **Build and Run**.

## Adding more art from Drive

Drop any `RB_*.glb` into a folder under `Assets/_Project/Art/` and run menu step 3 again. Names follow
the team's manifest: `RB_PRD_<ProductName>`, `RB_ENV_Gondola_<Department>`, `RB_ENV_FloorTier<N>`,
`RB_CHR_*`. Anything not found stays greybox. Shopper art is a modular kit (body, bottoms, hair,
accessories); those parts need assembling into whole shopper prefabs before the catalog can use them.

If products float or clip on the gondolas, tune **Shelf Board Heights**, **Shelf Usable Width** and
**Shelf Front Z** on the Art Catalog asset; no code change needed.

## Layout

```
Assets/_Project/
  Scripts/Simulation/   plain C# game rules (asmdef: no engine references)
  Scripts/Core/         GameLoop, SaveService
  Scripts/Store/        StoreView, TownView, PersonAnimator, TapTarget
  Scripts/UI/           GameHud, UiKit, UiButton (code-built uGUI)
  Scripts/Feel/         JuiceDirector, AudioDirector, SoundBank, Haptics
  Scripts/Data/         EconomyAsset, ArtCatalog (ScriptableObjects)
  Scripts/Editor/       Retail Baron menu: asset setup, scene builder, art auto-fill, pacing bot
  Tests/EditMode/       pacing and simulation tests
  Art/                  the team's .glb and atlases
  Data/Reference/       palette, juice/haptics spec, scene budget, WO-07 offsets
Docs/                   handoff brief from the art team
```

## Next up

- First run on a phone: tune camera framing (`StoreView.hudVerticalShare`), HUD sizes and juice strength.
- Assemble the modular shopper kit into whole shopper prefabs, then re-run Auto-fill.
- Swap the code-built bursts for the VFX team's prefabs (VFX-01..09) once they exist.
- GPU instancing for products and LOD switching per the scene budget (60 fps, 120 draw calls on a 2022 mid-range phone).
- Cloud Save, analytics and the Play Store build profile.
