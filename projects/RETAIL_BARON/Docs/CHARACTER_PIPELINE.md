# Retail Baron — Character Pipeline (2026-12-21, Mark's direction change)

Mark: stop treating procedural in-Unity humans as the main path. Build base
characters in a dedicated character creator, import on a Unity Humanoid rig,
retarget animation, URP for mobile (no HDRP/SSS), blendshapes +
blinking/breathing/eye movement against the uncanny valley, proper
eyes/hair. The procedural LowPoly cast (friendly-proportion pass, ~5.6–5.9
heads, soft faces) is now **placeholder/fallback only** until real assets
land. No APK until Mark approves character frames.

## Recommended pipeline

**Primary: Character Creator 4 (Reallusion) → FBX → Unity Humanoid.**
Fastest route to game-ready, rigged, blendshaped humans with proper
eyes/hair/clothing and LOD export. Windows-only — Mark or an outsourced
artist operates it; M8 integrates exports on this Linux VM.
- Cost: ~$299 perpetual or ~$99/yr / $29/mo subscription (CC 365).
  Content packs extra; marketplace items need the export/Standard licence
  tier for game use, not render-only iContent.
- Export: FBX, Unity preset, LODs on, facial blendshapes on, textures
  capped 1024 (512 crowd), drop into `Assets/_Project/Characters/Incoming/`.
- Animation: Mixamo clips and/or ActorCore/iClone, dropped into
  `Assets/_Project/Characters/Animations/`, retargeted onto the shared
  controller states (Idle/Walk/CarryIdle/CarryWalk/Scan/Stock/Wave).

**Free route that runs here: Blender + MPFB (MakeHuman for Blender).**
MPFB assets/output are CC0 (addon code GPL, not shipped) — commercial
closed-source use is clean, no account, runs on this Linux VM. Quality is
parametric/hand-made, below CC4; good for crowd/prototype and as a
no-cost fallback. Community asset packs vary (CC0/CC-BY) — check each.

**Animation: Mixamo.** Free with a personal Adobe ID, royalty-free for
commercial games; raw files must not be redistributed as assets. Needs
Mark's Adobe ID for downloads (M8 cannot create/use his account).

## Not recommended / flagged

- **MB-Lab**: generated characters are AGPL-3 (derivative of AGPL data) —
  unsuitable for a closed-source commercial game. Do not use.
- **MakeHuman standalone**: core assets CC0, but its licence carves out
  automated/mass export; MPFB is the clean sibling. Prefer MPFB.
- **Human Generator (Blender)**: $128 commercial lifetime licence, runs in
  Blender (Win/Mac per vendor; Linux unconfirmed), but models/textures may
  not be shared with unlicensed people — awkward for a multi-droid team
  unless every operator is licensed.
- **Daz Studio**: free app, Win/Mac only, figures are render-licensed by
  default; putting meshes in a game needs a per-product Interactive
  License (~$50/item, not offered for every product) plus decimation.
  Workable, but per-item licensing friction vs CC4's blanket export.

## Unity side (built, this pass)

- `Assets/_Project/Characters/{Incoming,Animations,Materials,Prefabs}` —
  drop-in folders.
- `CharacterImportPostprocessor` (Editor): FBX in Incoming → Humanoid
  avatar from model, metre scale, blendshapes on, mesh compression,
  URP Lit materials, clothing slots re-tinted Baron Deco (candy/gold/
  cream; staff uniform candy top + burgundy-shadow bottom), skin/eyes/
  hair keep authored materials. Animation FBX → Humanoid clips, in-place,
  loop flags by name (idle/walk/carry/browse/queue loop).
- `Retail Baron/Characters/Build Animator Controller` menu: shared
  controller with Speed/Carry/Scan/Stock/Wave parameters and
  Idle/Walk/CarryIdle/CarryWalk/Scan/Stock/Wave states, retarget-ready.
- `CharacterLifeLayer`: blinking (eyelid blendshapes matched by name —
  CC4 `Eye_Blink_L/R`, ARKit, MPFB variants), breathing (chest lift +
  head micro-bob), eye darts/saccades on Humanoid eye bones with
  look-target support. No per-frame allocations.
- `CharacterAnimatorDriver`: writes Speed from actual root movement,
  Carry/Scan/Stock/Wave from sim events.
- `CharacterLodSetup`: LODGroup from `*_LOD0/1/2` renderer sets +
  budget measurement (import logs warn when over budget).

## Perf budget (phone crowd, per character)

| Item | LOD0 | LOD1 (~6 m) | LOD2 (~12 m) |
|---|---|---|---|
| Triangles | ≤30k | ≤12k | ≤4k |
| Materials | ≤6 total (skin/eyes/hair/top/bottom/shoes) | | |
| Textures | ≤1024 (512 crowd variants) | | |
| Bones | ≤80 | | |
| Crowd ceiling | 24 characters (≈288k tris at LOD1) | | |

URP Lit only. No HDRP, no SSS shaders, no per-character material copies
beyond palette tints. Hair: mesh cards, not strand simulation.

## What Mark needs to decide / provide

1. **CC4 route**: buy CC4 (perpetual ~$299 or $99/yr) and either operate
   it on a Windows PC or outsource character creation to an artist with
   CC4; deliver FBX exports to the Incoming folder spec above. Optional
   content packs (hair/outfits) at export licence tier.
2. **Adobe ID**: create/use a personal Adobe ID and download Mixamo clips
   (idle, walk, carry walk, scanning/reach, stocking reach, wave) — or
   approve M8 to spec the exact clip list for a 10-minute download session.
3. **Or free route**: approve MPFB crowd characters built here on the VM
   (CC0, no cost) accepting lower fidelity than CC4, possibly CC4 only
   for the Baron hero character.
4. Style call: how realistic vs stylized the CC4 cast should be dialed
   (CC4 can do stylized proportions — recommended for kid-safe warmth and
   to match Baron Deco; photoreal humans next to the candy store may
   clash and re-enter uncanny territory).

## Placeholder status

Procedural LowPoly cast remains in-game until real assets replace it
character-by-character. Friendly-proportion pass (2026-12-21/22) is the
placeholder improvement: ~5.6 heads shoppers / ~5.9 Baron, soft faces,
arms to mid-thigh. It is not the shipping character path anymore.

## Prototype evidence (2026-12-21, this VM, no accounts/purchases)

Blender 4.2.9 LTS + MPFB 2.0.18 + MakeHuman system assets (CC0) installed
and run headlessly on this Linux VM. Two prototype customers generated
(female/male, casual clothes, hair, eyes, brows, skin), exported as FBX
with the `mixamo_unity` rig, dropped into `Characters/Incoming`, and
imported through the pipeline above:

- Humanoid avatar valid (`isHuman=True, isValid=True`) — but only via the
  explicit `CharacterPrefabBuilder` (AvatarBuilder + named bone map).
  Unity auto-mapping misreads MPFB rigs (skips LeftUpperLeg, leaves
  LeftFoot unmapped, avatar invalid); baking a T-pose as rest pose breaks
  bind matrices. Both traps are handled/documented in code.
- Budget: 6,841 / 6,407 tris after Blender decimation (raw MPFB base is
  ~52–60k; CC4 exports game LODs natively, MPFB needs the decimate step),
  5 materials, 64 bones (incl. eye/jaw bones for the life layer),
  0 blendshapes in this export (blink shapes need MPFB expression units
  or CC4; eye-dart/breathing work via bones).
- Textures: Blender-embedded FBX textures do not extract reliably in
  Unity; diffuse PNGs ship beside the FBX in `Incoming/Textures` and the
  postprocessor assigns them by name, persisting URP materials as assets.
- Animator controller asset built at
  `Assets/_Project/Characters/RetailBaronCharacter.controller`
  (Idle/Walk/CarryIdle/CarryWalk/Scan/Stock/Wave). No retargeted clips
  yet — Mixamo downloads need Mark's Adobe ID; an Animator with an empty
  Idle collapses the bind pose, so captures run the authored pose with
  the life layer until clips land.
- Frames: `proof/proof-frames-prototype/` (pair on bright stage, face
  close-up, in the actual store at gameplay distance). Honest read:
  correct human proportions and real skin/cloth/hair, a different league
  from procedural figures — but A-posed, barefoot, hair covering the
  face, and MPFB fidelity is below CC4. It proves the pipeline and the
  free route; it is not the shipping cast.
- Reproduce: `toolchain/make_prototype_characters.py` (Blender headless),
  then menu/batchmode `CharacterPrefabBuilder.BuildAllIncoming`, then
  PlayMode `PrototypeCharacterCaptureTests`.

## Mixamo cast landed (2026-12-21, Mark's Adobe ID)

Mark created a free Adobe ID and authorised the download session.
12 characters + 26 animation clips are in the pipeline:
`Characters/Incoming/<Name>.fbx` (Remy, Michelle, Sophie, Brian, Megan,
Leonard, Amy, Louise, Aj, Adam — Malcolm substitute, Martha, Pete) and
`Characters/Animations/<Clip>.fbx` (Walking, Happy_Walk, Sad_Walk,
Running, Standing_Idle, Happy_Idle, Bored, Looking_Around, Texting,
Waving, Clapping, Cheering, Laughing, Sad_Idle, Standing_Greeting,
Quick_Formal_Bow, Talking, Shrugging, Pointing, Holding_Walk,
Box_Walk_Arc, Box_Idle, Picking_Up, Picking_Up_Object, Putting_Down,
Walking_With_Shopping_Bag). Checking Watch and Sweeping do not exist
on Mixamo.

**Licence guardrail:** Mixamo assets are royalty-free in compiled
games, but raw files must not be redistributed. The raw FBX and the
extracted diffuse textures are gitignored and must stay OUT of every
parity pack and Drive upload. A teammate receiving the project needs
their own Mixamo downloads dropped into the same folders (prefabs and
materials reference the FBX by GUID).

Import facts learned this pass:
- All 12 import as valid Unity Humanoid avatars; all 26 clips are
  human-motion and retarget cleanly (verified numerically + visually
  on Michelle/Brian/Aj/Pete across Walk/Wave/CarryWalk/Stock/Bored).
- Embedded FBX textures do NOT extract in Unity. Diffuse maps were
  extracted with Blender to `Incoming/Textures/Mixamo/
  <Character>_<Material>_Diffuse.png`, capped 1024 (source 4096), and
  the postprocessor assigns them by exact name. Hair/face-card
  materials get alpha-clip. Normal/spec/gloss maps were not extracted
  (URP Lit diffuse-only for now; add normals for the chosen cast if
  close-ups need them).
- Remy's FBX is authored at 2x; the postprocessor applies
  globalScale 0.5 for Remy.fbx only.
- Material assets are prefixed per character (Mixamo reuses material
  names across the cast).
- Clip loop flags key off the filename (Mixamo's internal clip name
  is "mixamo.com" for every download).
- Controller wired by `CharacterPipelineMenu.WireMixamoClips`:
  Idle=Standing_Idle, Walk=Walking, CarryIdle=Box_Idle,
  CarryWalk=Holding_Walk, Scan=Pointing, Stock=Picking_Up_Object,
  Wave=Waving, plus HappyIdle/HappyWalk/Bored/SadIdle/SadWalk/
  Greeting/Bow/BagWalk/BoxWalk/PutDown/Talk/Shrug/LookAround/
  Texting/Clap/Cheer/Laugh/Run/PickUp. Happy/Unhappy bool params
  route Idle<->HappyIdle/Bored for queue mood.
- Prefabs built by `CharacterPrefabBuilder.BuildMixamoCast`
  (batchmode `SetupMixamoCast` = wire + build,
  `ReimportMixamoCast` = force reimport + build).

Measured budget (tris / materials / bones): Michelle 28,106/1/52 and
Amy 24,564/1/65 are within the 30k LOD0 budget; Aj 8,054/4/82 (bones
over); Remy 35,196/6/67; Brian 42,818/2/61; the realistic adults run
49–56k tris (Martha 49,678, Leonard 50,264, Louise 52,838, Sophie
53,460, Pete 53,738, Megan 54,961, Adam 56,258), 2–3 materials,
52–65 bones, 0 blendshapes anywhere (no blink shapes — life layer
breathing/eye-darts only until a blink solution is chosen).

Chosen-cast work still needed before shipping in a build:
1. Decimate realistic adults 50k -> <=30k LOD0 (Blender decimate with
   UV/seam protection, or Unity mesh LOD generation), LOD1 ~12k,
   LOD2 ~4k; crowd ceiling 24.
2. Textures already capped 1024; crowd variants 512. Dedupe shared
   atlases (Brian body/hair share one map, Aj face maps identical).
3. Baron identity: Brian's single body atlas means a material tint
   would redden skin. Repaint the atlas (polo -> candy coat, gold
   trim) and model proper hat/moustache/monocle props in Blender;
   the approval frames use primitive placeholder props.
4. Staff uniforms likewise via atlas repaint (apron panels in frames
   are placeholders).
5. Blink: no blendshapes in Mixamo exports; options are eyelid
   scale/rotation on eye bones (stylized cast), a shader blink, or
   CC4 hero characters later.

Approval frames (no APK): `proof/proof-frames-cast-options/` —
Option 1 Friendly Stylized (Michelle lead, Amy + Aj young customers,
Sophie + Megan adults, Brian Baron), Option 2 Realistic Everyday
(Brian Baron, Adam, Remy, Sophie, Megan, Louise), Option 3
Professional Town (Louise/Martha managers, Pete stocker, Leonard,
Adam, Megan); lineup + in-store crowd each, plus contact sheet.
Capture/retarget tests: PlayMode `CastOptionsCaptureTests` (2/2).
Mark picks the cast, then integration + build.

## 2.8.2 cast integration (Mark: Option 2+3 combination + variants)

Mark picked a combination of Option 2 (Realistic Everyday) and
Option 3 (Professional Town), then asked for a variant system:
multiple people from each base. Shipped in-game cast (procedural
figures now fallback only):

- Bases (9): Brian (Baron), Louise, Martha, Pete, Megan, Adam,
  Sophie, Remy, Leonard. Michelle/Amy/Aj (stylized) not in main cast.
- Variants (34): Baron; Louise/Martha manager + 3 customers each;
  Pete stocker + 3 customers (helmet/vest hidden); Megan/Adam
  cashier + customers (Adam also guard); Sophie/Remy/Leonard x4
  customers. 27 customer variants in the spawn pool.
- Variant axes: clothing atlas colourway (detail-preserving repaint
  via garment UV masks), skin-tone adjustment (baked, skin-segmented),
  hair material tint, proportion scaling (height 0.94-1.06, build
  0.92-1.10 by seed), accessories (cap/sun hat/glasses/shoulder bag,
  seed-picked, customers), animation personality (happy/neutral/
  tired queue idle + walk sets). Faces are shared per base:
  variants read as different people at gameplay distance, not
  close-up. That is the honest limit of the Mixamo route.
- Baron: Brian atlas repainted candy coat / cream waistcoat / gold
  trim, modeled top hat + moustache + monocle + waistcoat buttons
  skinned in Blender (no primitive patches).
- Staff: Louise/Martha managers, Pete stocker (candy vest, cream
  helmet), Megan/Adam cashiers (candy + cream apron), Adam guard.
- Pipeline: `toolchain/cast282_blender.py` (bone rename, decimate
  LOD0 ~27k / LOD1 ~11.5k / LOD2 ~3.8k, garment masks, Baron props)
  -> `toolchain/cast282_repaint.py` (variant atlases 1024 hero /
  512 crowd + manifest) -> `Cast282Builder.BuildAll` (variant
  prefabs in Resources/Cast282, Humanoid avatars, LODGroups).
  Brian LOD0 28.4k / LOD1 12.5k incl. props; others within budget.
- Gameplay: StoreView/TownView spawn cast for Baron, cashiers,
  customers, stockers, guards, manager, town walkers; PersonAnimator
  maps game clip vocabulary to Humanoid params (measured-speed
  foot sync, carry/scan/stock/wave, queue mood). Save schema v5
  unchanged. Approval frames: `proof/proof-frames-2.8.2-cast/`
  (PlayMode `Cast282CaptureTests`), incl. Sophie x4 same-base
  variants frame. No APK until Mark approves frames; then 2.8.2/
  code 16 with the preserved keystore.
- Licence: raw + derived Mixamo FBX/atlases gitignored, excluded
  from parity packs/Drive. A teammate re-downloads the 12 characters
  + 26 clips under their own Adobe ID into Characters/Incoming +
  Animations, then reruns the three pipeline steps above.
- Known gaps: no blink (0 blendshapes; breathing/eye-darts only),
  neutral Mixamo faces, uniform-colour sandbox repaint does not
  affect cast staff (atlas uniforms are fixed).

### Polish iteration (Mark: "the baron is plain... sized right")

- Baron rebuilt as modeled geometry echoing the app icon
  (`toolchain/cast282_props.py`, sized from Brian's measured
  landmarks: eyes z1.647, head top z1.76): tailcoat shell + coat
  tails, burgundy lapels with gold piping, cream waistcoat, red
  tie, pocket square, gold shopping-cart-with-crown pin,
  pocket-watch chain, cuff bands/buttons, white gloves, dress
  shoes with buckles, side-parted hair + sideburns (Brian is bald),
  handlebar moustache on the face, monocle seated on the left eye
  with chain to the lapel, top hat seated with brim just above the
  brows (gold band + buckle). Atlas: deep-candy coat, white glove
  hands, subtle cheek/lip tint. Brian LOD0 30.9k incl. props
  (hero allowance), LOD1 14.2k, LOD2 3.5k.
- Staff modeled detail: manager piping/buttons/badge/pocket square,
  cashier aprons with straps/pocket/neckerchief/badge, Pete vest
  reflective stripes + helmet band + tool belt, guard cap seated
  above the eyes + epaulettes/belt. Staff kit hidden on customer
  variants of the same base via manifest hide list.
- Accessories (cap/sun hat/glasses/bag) resized from measured head
  landmarks and parented to the head bone (bag to hips) with world
  transform preserved — they follow head motion, no floating.
- Approval frames: `proof/proof-frames-2.8.2-cast-polish/`
  (Baron front/three-quarter/full/greeting, staff, hats audit,
  variants, store). EditMode 393/393, PlayMode 29/29. Still no
  APK until Mark approves.

### Polish iteration 2 (Mark: "Continue polishing. He needs red pants, etc.")

- **Red pants**: modeled candy-apple dress trousers (seat shell +
  tapered legs sized from Brian's leg bones, gold outer side stripe,
  burgundy front crease, turned cuffs, cream socks). Brian's baggy
  jeans, polo shirt (jagged hem/sleeves through the coat) and
  sneakers (laces through the dress shoes) meshes are dropped in
  `cast282_blender.py`; coat/waistcoat/trousers/shoes are all modeled
  geometry now. New `PropPantsRed` material in the postprocessor.
- Tailoring: slimmer sleeves + shoulder caps (no pointy shoulders),
  narrower waistcoat/tie (tie moved forward so torso bend doesn't
  clip it), floating gold waist ring replaced by coat buttons,
  bigger cart pin + tie pin, deeper watch-chain sag, monocle chain
  drape, finer moustache/brows, smaller sideburns/back hair, bigger
  hat buckle, glove mitten shell removed (read as an egg in his palm
  when waving — cream atlas hands + cuffs read as gloves), longer
  dress shoes. Staff cashier trousers burgundy + walnut shoes.
- Baron LOD0 29,713 / LOD1 13,627 / LOD2 3,799 tris incl. props
  (inside the 30k hero budget now), 12 materials, 65 bones.
- **Stale "No cash register" banner fixed**: root cause was the HUD
  bottleneck line's 3 s anti-flicker hold delaying the clear after
  the register was placed. `Bottleneck.Result.Urgent` now marks
  checkout blocks; appearing/clearing swaps immediately
  (`Bottleneck.SwitchImmediately`, regression test
  `RegisterBannerClearsImmediatelyWhenRegisterPlaced`).
- Approval frames: `proof/proof-frames-2.8.2-cast-polish2/` (Baron
  front/three-quarter/full/back/walk/greeting, staff, hats, variants,
  store/queue/aisle). EditMode 394/394, PlayMode 29/29. Still no
  APK until Mark approves; then 2.8.2/code 16, preserved keystore.

### Polish iteration 3, Part A — Baron hero pass (Mark: "Baron is the
only one who can slightly pass the hero budget. Make him look good.
Polish, textures, shaders, light."; then "no need for frames, polish
it well, and then approved for now... Lets push this into Beta test")

- **Shader**: new custom URP lit shader `RB/BaronHero`
  (`Assets/_Project/Art/Hero/RBBaronHero.shader`, mobile-safe,
  ForwardLit + ShadowCaster + DepthOnly, fog, alpha-clip/transparent
  modes) on every Baron material: velvet fresnel sheen on candy
  coat/trousers/lapels, wrap-diffuse + back-scatter fake SSS on skin,
  metallic gold with a procedural warm studio environment (trim/
  chain/pin/buckles read as metal with no reflection probe in the
  store), monocle glass glint, leather gloss, hat felt, silk tie,
  strand hair. Detail maps are sampled triplanar in bind-pose object
  space (modeled props have no UVs; detail sticks through animation)
  with derivative bump and distance fade so fabric never sparkles.
  **Pinned**: Always Included Shaders + keeper material
  `Resources/ShaderKeepers/Keeper_RB_BaronHero.mat` via
  `BaronHeroMaterials.PinShader` (also listed in HotfixShaderKeepers;
  do NOT run HotfixShaderKeepers.Apply — it resets version/code).
  Material tuning lives in `Scripts/Editor/BaronHeroMaterials.cs`,
  applied from Cast282Builder (body/lashes/props — Shader.Find inside
  the FBX import worker does not reliably resolve the custom shader,
  so builder-side application is the reliable path) and from the
  import postprocessor.
- **Textures**: Baron body atlas now **2048** (was 1024), repainted
  from Brian's authored 4096 diffuse extracted by
  `toolchain/extract_baron_hero_maps.py` (gitignored Mixamo folder),
  with face grade (warmth, local contrast, feathered cheek/lip tint,
  eye contrast; modeled brows kept — painted brow masks read as
  rectangles and were removed), plus authored **normal map 2048**
  and a derived **mask map 2048** (occlusion + smoothness from the
  authored glossiness, eyes/lips glossier, glove hands matte).
  Procedural original detail textures (512, tileable, RGB multiply +
  alpha height) from `toolchain/baron_hero_detail_textures.py` in
  `Assets/_Project/Art/Hero/Textures/`: velvet pile/weave, waistcoat
  brocade (diamond lattice + dot/petal motif, gold thread), felt,
  leather grain, hair strands, hammered/brushed gold, silk rib,
  cotton weave. These are original art — parity-pack safe. Derived
  Mixamo maps (atlas/normal/mask) stay gitignored, out of packs/Drive.
- **Geometry**: smoother hat lathe/coat shell/sleeves/trousers/tails
  (5-column curved tail panels), braided gold piping (helical tube
  radius), material splits (PropBrocade waistcoat, PropLapels,
  PropHatFelt, PropShoeLeather), wider sleeves with extra bend
  points + elbow cover spheres for the wave elbow skin patch.
  Baron LOD0 **33,050** / LOD1 15,112 / LOD2 4,735 tris (Mark's
  slight hero overrun vs the 30k budget; polish 2 was 29,713),
  **15 materials**, 65 bones, 0 blendshapes.
- **Lighting**: `BaronHeroLight` attached by Cast282.Spawn for the
  baron role — warm key spot front-right-top + gold rim point
  behind-left, parented to the Baron (pops at entrance/store/
  close-up), no shadows (URP additional-light shadows off), plus a
  soft contact blob (`Resources/Hero/RB_HeroBlobShadow.png`) under
  his shoes. Shader rim + studio env add separation anywhere.
- **Frames**: `proof/proof-frames-2.8.2-polish3/` (close front,
  three-quarter, full, greeting, in-store greeting; PlayMode
  `BaronHeroCaptureTests`). Sanity evidence, not an approval gate.
- **Known gaps**: neutral Mixamo face, no blink (0 blendshapes);
  portrait stage (`BaronPortraitStage28`) still renders the LowPoly
  Baron, not the hero cast Baron; elbow patch reduced but verify in
  the final wave frame.
- **BLOCKER at handoff (2026-12-22)**: Unity Personal licence
  stopped validating after a VM/service restart ("No valid Unity
  Editor license found", entitlement file present and date-valid —
  machine binding). Final Brian FBX (33,050 tris) + last detail/
  material tweak are on disk but NOT yet reimported/rebuilt, and
  full EditMode+PlayMode suites have not run. Resume after Mark
  re-signs-in to Unity (browser OAuth, as 2026-12-21):
  1. batchmode `-executeMethod
     RetailBaron.EditorTools.BaronHeroMaterials.ReimportBrianAndBuild`
  2. `logs/run_tests.sh PlayMode BaronHeroCaptureTests` (inspect
     frames full-res, esp. elbow in full-body wave)
  3. `logs/run_tests.sh EditMode` and `logs/run_tests.sh PlayMode`
     (full suites; capture runs must not use -nographics)
  Then the follow-on pass (buildable lighting + furniture/store
  polish + 2.8.2 beta build/upload, code 16, preserved keystore).

### 2.8.2 beta phase 1 — hero verification + Baron control latency (2026-12-22)

- **Hero verified** after licence reactivation: `BaronHeroMaterials.
  ReimportBrianAndBuild` (34 variants), frames in
  `proof/proof-frames-2.8.2-beta/` (close/three-quarter/full/greeting/
  in-store/elbow-wave-close/back-tails/title/portrait-stage). Fixes from
  full-res inspection: detail strengths halved (gold speckle, velvet
  grain, quilted brocade), sleeve widened through the elbow + cover
  spheres smoothed, and a new `arms` UV mask class repainted coat-red
  (`cast282_blender.py`/`cast282_repaint.py`) so extreme-bend poke-through
  reads as coat — elbow skin patch gone in wave/cheer frames. Brian
  LOD0 33,610 / LOD1 15,346 / LOD2 4,931. Portrait stage
  (`BaronPortraitStage28`) now renders the hero Baron (was LowPoly),
  hero lights disabled there, spot 60→9, hat-to-waist crop.
- **Baron control latency** (Mark: "seriously delayed"), measured with a
  simulated pointer in PlayMode `BaronControlLatencyTests` (9-frame tap
  hold): BEFORE press→first-move 9f (~150 ms @60fps = the whole finger
  contact; tap routed on release), first step backwards along raw BFS,
  press→Walk state 14f (~233 ms), animator speed capped 1.68 vs 3.0 m/s
  ground (leg glide). AFTER: press→move 0f (same frame; ≤1f/≤17 ms),
  Walk state 3–5f, animator speed 2.22 = exact foot sync at 3.0 m/s.
  Fixes: act on press not release (drag re-routes while held, pinch
  cancels the press route), route prepared synchronously in
  `RouteBaronTo` (no raw-BFS first step), turn 720°/s capped (was
  exponential slerp), PersonAnimator execution order 100 + snappier
  speed smoothing + foot-sync cap 2.3, Idle→Walk transition 0.18→0.08 s,
  camera follow rate 8→11. EditMode `BaronLatency282Tests` pins
  foot-sync/turn budgets. Suites: EditMode 397/397, PlayMode 31/31.
  Note: entering Baron mode by tapping the Baron in the world still
  confirms on release (normal-mode camera-drag conflict); the HUD
  BE THE BARON button is immediate. On-device feel still needs Mark's
  phone — batchmode frame counts convert at 60 fps, not a device trace.
