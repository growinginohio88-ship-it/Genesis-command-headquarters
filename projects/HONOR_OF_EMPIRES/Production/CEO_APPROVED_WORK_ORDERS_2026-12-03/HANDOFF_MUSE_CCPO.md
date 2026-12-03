# Muse handoff — CCPO / Creative Lead

**Project:** Honor of Empires 1.1  
**Baseline:** main 568c4c69ec8ef6f141a95793cb3eb6eb687cc7a0  
**Role:** Creative owner and art-production lead  
**Research support:** Gemini  
**Independent QA:** Grok  
**Runtime integration:** ChatGPT only.

## Mission

Carry the approved visual direction consistently through the six foundational peoples, all eight eras, and the 364-unit roster. Do not start broad production until the coverage matrices and source inventories are reconciled.

## Primary assignments

### ART-WO-024 — Six-people visual standard
Create the current authoritative visual standard. The previously referenced Art Bible v0.2 is not present in main; do not reconstruct it. Create a new clearly versioned draft using approved references and CEO decisions. Cover six foundational peoples, eight-era progression, terrain overlays, city/improvement/unit identity, ground shadows, and runtime asset standards.

### ART-WO-019 — Cultural improvement artwork
Build a complete subject × six peoples × era × relevant terrain coverage matrix. The six foundational groups define cultural identity. Terrain and era are overlays. Mines and quarries must be visibly distinct. Use natural ground-contact shadows and selective plinths. Keep current building-derived map-decoration behavior; do not design a new independent placement system for 1.1.

### ART-WO-020 — 364 unique unit artworks
Create a 364-row ID-to-art matrix and target 364 distinct final art assets and paths. Audit existing assets first; keep/rework good art, create only missing/deficient unique designs. No two unit IDs may share the same final image. Coordinate the six similar pairs with ENG-027 before finalizing their identities.

### ART-WO-021 — Compare diplomacy/government icon sets
Compare both complete sets side by side at phone scale and in the actual UI. Do not replace the tested current set or ship both before the CEO chooses.

### ART-WO-022 — Hold 12 category illustrations
No production is authorized. Compare the 12 proposed images/briefs against the 44 event stills delivered in PR #21. Produce a per-image disposition matrix. Do not start art until the CEO approves a follow-up decision.

### ART-WO-023 — Improvement source/runtime reconciliation
Reconcile the reported 288 source/master files against 64 active runtime sprites. Do not archive or delete any file until every source and runtime reference is matched and Grok reviews the proposed cleanup.

## Existing art packages — do not duplicate

- PR #20: 334 technology icons, 30 Ancient flags, 30 Ancient emblems; 394 runtime images prepared, binary staging still outstanding.
- PR #21: 44 event stills and 48 RTK13 army sprites committed to branch; validation remains.
- PR #23: 144 city WebPs received and verified for six parent cultures × eight eras × three tiers; runtime payload still needs committing at manifest paths and QA.
- PR #24: 12-image handoff only; currently held by CEO decision 22.
- Existing ART-WO-001 through ART-WO-018 remain canonical; update their status rather than duplicate them.

## Delivery contract

Every art batch includes:
- Source masters and optimized runtime derivatives.
- Contact sheets plus in-context/phone-scale previews.
- Complete stable-ID manifest and hashes.
- Dimensions, format, alpha, file size, source relation, exact intended runtime path.
- Per-asset QA status and corrections.
- Clear separation of masters, previews, and runtime assets.

Do not integrate assets into runtime code. ChatGPT owns resolver mapping, packaging, integration, and merge sequencing.
