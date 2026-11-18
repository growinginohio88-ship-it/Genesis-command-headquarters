# Honor of Empires — Initial Source Audit (v0.840)

**Source inspected:** `Honor_of_Empires_v0.840_Political_Province_Map.html` from the user's Library.  
**Source size:** 42,028,804 bytes.  
**Build marker:** v0.840 — Political Province Map.  
**Inspection type:** static source inspection; not a runtime playthrough.

## Confirmed from the source artifact

- The file identifies itself as Honor of Empires v0.840, based on v0.839.
- Its build note says canonical 900 territory geometries and IDs are preserved, with adjacency-colored national fills and dissolved national outlines added.
- It contains 143 inline script elements. All 143 extracted inline JavaScript blocks passed Node.js syntax checking.
- It contains 138 style elements.
- The source contains one opening `<html>` and one opening `<body>`, but eight doctype declarations and no literal closing `</body>` tag were found. This needs structural review; some declarations may occur inside embedded historical fragments or strings.
- A simple attribute scan found 4,060 `id=` occurrences, 2,236 distinct literal values, and 915 values repeated. This is not a confirmed count of live DOM duplicate IDs: the scan also captures IDs inside templates, strings, comments, and generated markup. The next audit must distinguish static live markup from dynamically generated IDs.
- The source has six inline event-handler attributes by simple text scan. This does not count listeners registered from JavaScript.

## What these checks do and do not prove

Passing Node syntax checks proves only that the extracted inline scripts parse. It does not prove that the game boots, that controls work, that campaign state persists, that AI factions behave correctly, or that map selection/navigation is correct. The source has not yet been run through a browser-based end-to-end campaign.

## Baseline recommendation

Use v0.840 as the **latest candidate source for audit**, not yet as the declared stable release baseline. Preserve it unchanged. Compare it against the v0.746 restoration/interface baseline and later map-navigation versions before choosing the safest working base. Preserve all 900 stable territory IDs and save identifiers during any repair.

## Immediate audit sequence

1. Parse actual document structure and separate live DOM from embedded template/source fragments.
2. Inventory UI screens, controls, event listeners, and their handlers.
3. Trace campaign creation, state model, save/load, turn advancement, and end conditions.
4. Trace province ownership, map rendering, selection, adjacency, wrap, zoom/pan, and AI state initialization.
5. Inventory economy, cities, government, military, diplomacy, research, culture, and AI systems; classify each as functional, partial, placeholder, or unverified.
6. Build a dependency-aware completion plan with small, reversible milestones.
7. Only after baseline selection, make the first isolated repair and verify it without replacing the source artifact.

## First milestone

Deliver a source-grounded subsystem inventory and a stable-baseline recommendation. No gameplay code changes or deployment are authorized by this audit document.
