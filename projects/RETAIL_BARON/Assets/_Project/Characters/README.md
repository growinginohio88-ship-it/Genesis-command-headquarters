# Characters — drop-in pipeline

Real character assets (CC4 / MPFB / Mixamo) land here. See
`Docs/CHARACTER_PIPELINE.md` for the full brief, costs and licences.

- `Incoming/` — character FBX (Humanoid, metres, blendshapes + LODs).
  Import preset auto-applies: Humanoid avatar, URP materials, Baron Deco
  clothing tints, budget check in Console.
- `Animations/` — animation FBX (Mixamo/ActorCore). Import as Humanoid
  in-place clips; idle/walk/carry/browse/queue names loop automatically.
- `Materials/`, `Prefabs/` — curated outputs.

Menu: `Retail Baron/Characters/Build Animator Controller`, then assign
clips to Idle/Walk/CarryIdle/CarryWalk/Scan/Stock/Wave.
Add `CharacterLifeLayer` + `CharacterAnimatorDriver` to each character
root for blinking/breathing/eye darts and sim-driven locomotion.
