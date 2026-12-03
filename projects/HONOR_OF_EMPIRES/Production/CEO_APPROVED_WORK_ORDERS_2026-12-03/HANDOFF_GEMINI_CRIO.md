# Gemini handoff — CRIO / Research and Intelligence

**Project:** Honor of Empires 1.1  
**Baseline:** main 568c4c69ec8ef6f141a95793cb3eb6eb687cc7a0  
**Role:** Research, data validation, technical analysis, and test-design support  
**Engineering lead:** Claude  
**Creative lead:** Muse  
**Integration lead:** ChatGPT  
**Independent QA:** Grok.

## Mission

Provide evidence and structured data that let Claude and Muse implement the approved work accurately. Do not duplicate ENG-001 through ENG-011 or take ownership of runtime integration.

## Priority research packages

### 1. Six foundational people bonuses — support ENG-017
Prepare a balanced trait proposal for Woodland, Mountain, Plains, Coastal, Desert, and Arctic People:
- Historically/geographically grounded rationale.
- Distinct gameplay identity and meaningful trade-offs.
- Effects that remain useful across eight eras.
- Interaction with terrain, economy, military, research, and diplomacy.
- Exploit/balance risks and measurable test scenarios.
Do not invent arbitrary numeric bonuses directly in code. Deliver a data table and balancing proposal for Claude/ChatGPT review.

### 2. Cultural art references — support ART-WO-019/020/024
- Build grounded visual reference packs for six foundational peoples across eight eras.
- Identify historically appropriate construction methods, tools, clothing, weapons, materials, and silhouettes.
- Provide terrain-specific improvement references where the environment materially changes the design.
- Ensure named cultures are mapped under one of the six foundational groups.
- Provide source notes and image references; do not overwrite Muse's creative direction.

### 3. Nation and government mapping — support ENG-016
- Audit all 335 roster nations and their government IDs.
- Identify the nine reported missing/incorrect game mappings.
- Provide exact roster ID, historical government identity, fallback status, and evidence.
- For Ancient-start AI, map historical culture assignments first; geography is fallback. All must resolve to one of the six foundational peoples.

### 4. Technology/research and unit data validation — support ENG-014/027
- Cross-check all 334 active technology IDs against era/prerequisite rules.
- Identify wonder era and technology requirements across all 24 wonders.
- Provide a complete six-pair unit comparison matrix and classify the 47 units without explicit upgradesTo links.
- Do not merge unit records or change IDs; deliver findings to Claude.

### 5. AI parity test design — support ENG-016/028
Create a scenario matrix covering all eight eras and Low/Medium/Full AI density. Include fog-of-war, gifts, covert operations, peace clauses, reparations, map exchange, faith/ideology, government transformations, transport fleets, straits, and each of the five victory paths.

### 6. Existing art comparison support — ART-WO-021/022
- Help Muse compare the complete diplomacy/government icon sets at phone scale.
- Prepare a 12-versus-44 event illustration comparison index for ART-WO-022.
- Do not create or commission the 12 held illustrations.

## Boundaries

- Do not edit frozen map geometry or canonical map data.
- Do not change compareOrders.
- Do not start ENG-012 long-campaign/device testing; it remains held.
- Do not independently integrate assets or edit central orchestration files.
- Deliver structured matrices, source notes, reproducible test fixtures, and concise recommendations.
