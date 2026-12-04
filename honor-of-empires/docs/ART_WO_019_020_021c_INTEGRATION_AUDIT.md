# ART-WO-019 / WO-020 / WO-021c Integration Audit

Audit date: 2026-12-03 (source package receipt)
Target: Honor of Empires 1.1 production tree

## Package integrity checks

| Package | Manifest rows | Runtime files | Hash mismatches | Duplicate target paths | Format checks |
|---|---:|---:|---:|---:|---|
| WO-019 improvements | 276 | 276 | 0 | 0 | 512×512 RGBA WebP; all readable |
| WO-020 unit cards | 310 | 305 | 0 | 0 | 280×280 RGB WebP; all readable |
| WO-021c glyphs | 34 | 34 | 0 | 0 | All 34 SVGs parse as XML |

WO-019 covers 46 sprites for each of six peoples: Woodland, Mountain, Plains, Coastal, Desert and Arctic. Its SHA-256 values match every manifest row.

WO-020 has 310 manifest rows: 305 delivered WebP files plus five RE-HOME rows. Its 305 SHA-256 values match. The manifest resolves to 263 unit-card IDs and 47 ship-card IDs (310 distinct IDs total). All 310 IDs were checked against the combined base UNITS, NEW_UNITS and EXPANDED_UNITS catalog definitions; none are orphaned.

WO-021c has 34 SVGs: 11 diplomacy glyphs, 18 individual government glyphs and five archetype base references. All MD5 values match the manifest. All 34 XML documents parse successfully. Only the 29 diplomacy/government glyphs are runtime assets; the five base SVGs are reference-only and are not shipped. The placement archive preserves those five under a separate `_reference_only/WO-021c/` directory.

## Production code prepared on this branch

- WO-019: maps the six named foundational peoples to six dedicated art cultures; adds era- and terrain-aware file routing; distinguishes mountain and lowland mines; adds the late-quarry key; routes the four supplied wonder designs by actual World Wonder ID; preserves legacy atlas fallback for map objects without a delivered WO-019 subject.
- WO-019: the city renderer now queries `wonderAtTerritory` for the actual built or in-progress World Wonder. Future space megaprojects remain a separate visual treatment.
- WO-020: adds an exact 310-ID manifest and routes each definition to its approved `cards/units` or `cards/ships` path. The original 54 KEEP card definitions are retained.
- WO-020: five RE-HOME targets reuse the exact existing production blob data (no repainting): `biplane_fighter`, `paratroopers_i`, `nuclear_sub`, `med_pod_dropship`, `orbital_drop_support`.
- WO-021c: routes the 11 approved diplomacy SVGs and 18 government-specific SVGs; the five government base SVGs remain reference-only and are not shipped. Covert-op and end/break buttons use the named action glyphs. Existing peace, war, denounce, maps, intel and gift inline glyphs remain.
- WO-021c: applies the approved primary-action and locked-row glyph contrast rules.


- WO-021c government accent audit: all 18 individual SVG `.acc` colours match their manifest `acc_colour` values (0 mismatches).
- The live `COVERT_OPS` registry contains the five keys routed by `dipIcon(op.id)`. Both live `govIcon` call sites render the government name beside the glyph, as required by WO-024.

## Regression tests added

- Six foundational people resolve to the six exact art-culture IDs.
- All 310 WO-020 IDs are present in the game unit catalog and route to their exact card folder.
- All 11 diplomacy glyph keys and all 18 government glyph IDs resolve to their approved asset filenames.
- Five re-homed card files are byte-identical to their existing archetype sources.

## Important integration status

The three uploaded ZIPs are available in the working session and passed the package-level integrity checks above. However, the GitHub connector available to this session accepts text file contents and existing Git blob references; it does not accept a local filesystem path or binary attachment stream for creating new binary Git blobs. Therefore, the 276 WO-019 WebPs, 305 WO-020 WebPs and 34 WO-021c SVGs have **not yet been added to the production Git tree**. The five re-home assets are in the branch because they reuse blobs already in the repository.

No production build or in-game visual QA is claimed. This branch is deliberately a draft integration of the code and tests, pending the binary asset commit. Do not merge until the three package runtime file sets are present at the exact manifest paths and the full build, asset existence checks and visual QA pass.

## Inventory items intentionally not changed in this batch

- The older IMP-08 finding cites 64 dead files in a 288-file inventory. The current source registry itself says that 288-file inventory has not been reconciled to the 64 active sprites. WO-019 is a new 276-file package, not that older inventory. No legacy art was deleted or silently re-homed.
- The handoff refers to a D14 atlas call under ENG-011 §6, but the accessible ENG-011 work-order source does not contain that §6 detail or a D14 specification. No speculative atlas call was added.
- ENG-027 duplicate display-name corrections remain unmodified pending the exact approved rename matrix. The 310 WO-020 IDs were checked against the combined base, NEW_UNITS and EXPANDED_UNITS catalogs; all resolve, with no missing IDs.
- Full Node test execution, production build, and Android/in-game visual QA remain pending. The current environment can stage source through the GitHub connector but cannot stream the uploaded binary ZIP contents into GitHub Git blobs.
