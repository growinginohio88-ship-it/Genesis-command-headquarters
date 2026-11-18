# First Headquarters Project: Honor of Empires

**Project owner:** User / Commander-in-Chief  
**Executive lead:** ChatGPT, acting as Chief Executive within the limits of connected tools  
**Priority:** Highest — first project assigned to Genesis Command Headquarters  
**Budget:** $0. No paid APIs, paid fallbacks, upgrades, surprise billing, or automatic payment activation.

## Mission

Bring **Honor of Empires** to a stable, polished, playable, Android-first grand-strategy game. Preserve the established identity, historical-to-futuristic scope, campaign continuity, and the user's approved design direction. The goal is a complete playable campaign foundation, not merely a map demo or a collection of mock screens.

## Authoritative project context

The latest Honor of Empires artifact found in the user's Library is:

- `Honor_of_Empires_v0.840_Political_Province_Map.html`
- 42,028,804 bytes
- Build marker: v0.840, Political Province Map
- Described change: preserves canonical 900 territory geometries and IDs; adds adjacency-colored national fills and dissolved national outlines.

Earlier project context identifies v0.746 as the authoritative pre-0.800 interface restoration base, with the v0.809+ work intended to preserve that interface rather than replace it. v0.840 is the newest source artifact located during project intake, but it must be inspected and reconciled before being declared the final stable baseline. Do not overwrite or discard source artifacts.

The GIS master README specifies 900 stable game territories, shared map coordinates, and a strict rule: do not independently reproject, scale, offset, or warp territory, river, lake, relief, or coast layers. Stable territory IDs must remain consistent with saves and gameplay references.

## Product direction to preserve

- Exact game name: **Honor of Empires**.
- Cinematic historical-to-futuristic title screen, gold crest, era timeline, and functional campaign buttons.
- Large central world map.
- Compact resource bar.
- Bottom navigation for Realm, Military, Diplomacy, Research, and Civic management.
- Clean, readable, uncluttered interface that fits Android phone screens without unnecessary scrolling.
- Preserve the original campaign setup, six-culture flow, core screens, map shell, and campaign-save continuity.
- Strategic depth should be delivered through coherent, working systems—not decorative buttons or placeholder panels.

## Delivery principles

1. Preserve source files and stable territory/campaign identifiers. Work in versioned copies and keep a known-good rollback.
2. Inspect before editing. Inventory the HTML structure, scripts, styles, duplicate IDs, event listeners, map data, persistence, and gameplay systems.
3. Prioritize correctness and stability over adding more visual effects or features.
4. No subsystem is complete until its UI, game logic, persistence, and interactions work together.
5. Keep the interface mobile-first and efficient on ordinary Android hardware.
6. Do not claim a feature is implemented or tested unless evidence supports that claim.
7. Do not publish or deploy a build publicly without owner approval.
8. Do not give an AI agent unrestricted shell, browser, account, network, or destructive permissions.

## Workstreams and order

### 1. Source audit and stable foundation
- Identify the true latest source and its relationship to the v0.746 restoration branch and v0.840 map work.
- Produce a code/system inventory and dependency map.
- Identify malformed/duplicated document structure, duplicate IDs, duplicated scripts/styles, conflicting event handlers, dead controls, and performance bottlenecks.
- Establish a reproducible rollback and versioning scheme.
- Verify map geometry, stable IDs, selection, wrapping, zoom/pan, territory fills, borders, and map overlays.

### 2. Core campaign loop
- New campaign and setup flow.
- Factions/cultures, starting territories, capitals, ownership, and AI realm initialization.
- Time progression, pause, speed controls, and turn/year transitions.
- Reliable save/load and campaign persistence.
- Clear victory/defeat and campaign-ending conditions.

### 3. Realm and economy
- Resources, production, food/upkeep, population, growth, taxation, construction, and development.
- Province/city ownership and management.
- Government, laws, policies, governors, and delegation.
- AI factions use the same rules as the player.

### 4. Military and diplomacy
- Recruitment, units, upkeep, armies, movement, battles, casualties, and resolution.
- Relations, treaties, trade, war/peace, alliances, and diplomatic actions.
- AI decision-making that produces coherent strategic behavior.

### 5. Research, culture, and progression
- Research branches, costs, prerequisites, unlocks, and era transitions.
- Culture and civic development.
- Ensure researched content unlocks real functionality and appears in the UI only when appropriate.

### 6. Presentation and Android readiness
- Responsive layout, touch input, map performance, navigation, and readable panels.
- Minimize memory use and avoid expensive repeated DOM/SVG work.
- Installable/offline behavior and reliable local save handling where supported.

### 7. Quality review and release candidate
- End-to-end campaign playthrough.
- Save/reload and long-session checks.
- AI faction behavior and edge-case review.
- Performance review on phone-sized layouts.
- Known-issues list, release notes, and owner acceptance.

## Initial acceptance criteria

Honor of Empires is not considered complete until:
- A new campaign can be started and resumed without losing progress.
- Map navigation and territory selection are reliable, including touch use and world wrapping.
- All major navigation screens contain functional, persistent systems.
- Time progression, economy, research, diplomacy, and military systems interact coherently.
- AI factions can develop, make decisions, and respond to the player.
- The player can complete a meaningful campaign through a defined end condition.
- No critical data-loss, duplicate-selection, map-overlay, or blocking mobile usability defects remain.
- The final build is delivered as a versioned artifact with a rollback copy and honest QA report.

## AI organization assignment

Genesis Command Headquarters should treat this as its first flagship project. The initial work should be divided into bounded work items for:
- Executive planning and requirements tracking.
- Research/source archaeology.
- Systems architecture and code audit.
- Engineering/refactoring.
- Independent quality and regression review.
- Android usability/performance review.

The first live AI agent should begin with a read-only analysis of supplied project files and produce an evidence-based audit. It must not modify the source or deploy anything. Engineering changes remain under controlled, owner-approved work until the source baseline and acceptance plan are established.

## Current external blocker

The Genesis Command Headquarters repository contains the AI execution path, but the latest Worker deployment has not yet been verified. Model execution and Grok integration remain disabled. Do not describe the AI departments as live autonomous agents until actual model execution and end-to-end operation are verified.

## First immediate deliverable

Produce a source-grounded **Honor of Empires Completion Audit** containing:
1. authoritative source/version recommendation and reasons;
2. current working systems and evidence;
3. incomplete or placeholder systems;
4. critical defects and risks;
5. dependency-aware completion sequence;
6. smallest safe first engineering milestone.

Do not ask the owner to repeat previously established requirements. Ask only when a genuine product decision or account-side approval is required.
