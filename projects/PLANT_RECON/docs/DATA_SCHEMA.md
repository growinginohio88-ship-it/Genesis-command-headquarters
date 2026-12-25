# Data Schema (v1)

Source of truth: `data/schema/v1.sql`. Builder: `data/build_sample_db.py` (Python stdlib only,
deterministic). Output: `android/app/src/main/assets/db/plant_recon_content.db` plus
`db.properties` (file, schema version, data version, SHA-256).

## Tables
| Table | Purpose |
|---|---|
| `meta` | `schema_version`, `data_version`, `built_from` (input JSON SHA-256), notes |
| `source` | Every cited source: title, publisher, URL, licence, usage, access date |
| `taxon` | Stable `taxon_id`, accepted name, rank, kingdom, parent, primary common name, `coverage` (`recognition_supported` / `encyclopedia_only`), `review_status` |
| `taxon_name` + `name_fts` (FTS4) | Accepted names, synonyms and common names; `name_fts.docid = taxon_name.name_id` |
| `taxon_category` | tree, shrub, wildflower, weed, grass, fern, moss, lichen, mushroom, aquatic, crop, vine |
| `distribution` | Region code (NA, UK_IE, EU, AU_NZ, ASIA, AFRICA, S_AM) + status + sources |
| `habitat`, `trait`, `seasonality` | Structured filters (flower colour, life cycle, flowering/fruiting season…) |
| `profile_text` | summary / identification / care / education text with sources |
| `safety` | One row per assessed taxon: `hazard_status`, `review_status`. **No row = not assessed** |
| `hazard`, `hazard_route`, `hazard_affected` | Severity, parts, exposure routes, affected groups; `source_ids` required (CHECK) |
| `lookalike` | Dangerous/confusable lookalikes with distinguishing notes; sources required |
| `disease_association` | Reference problems per host: cause, type, symptoms, management, symptom codes, sources |
| `reference_image` | Metadata for licensed reference images. Empty in GF-001 |

## Missing data vs known absence
- No `safety` row, or `hazard_status = not_assessed`, means no reviewed information. The UI says
  "does not mean it is safe".
- `no_hazard_found_in_reviewed_sources` is only allowed with reviewed sources. The builder rejects
  it on draft records. It is still never shown as "safe".
- There is no "edible" field anywhere.

## Provenance
- `review_status` on each taxon and safety record:
  - `source_cited_unreviewed`: written from cited sources, no expert review yet.
  - `draft_unsourced`: names and basic traits only. The UI labels it "Draft entry - not yet source-verified".
  - `expert_reviewed`: not used yet.
- Field-level `source_ids` live on every content table.
- The builder fails if a sourced taxon has an unsourced section, if any reference is to an unknown
  source, or if a hazard has no source.

## Sample dataset (data_version 2026.12.14-sample1)
The sample has 13 species, plus 24 genus and family rows for taxonomy and fallback.

| Species | Review | Safety status |
|---|---|---|
| Poison hemlock (*Conium maculatum*), spotted water hemlock (*Cicuta maculata*), wild carrot (*Daucus carota*), poison ivy (*Toxicodendron radicans*), death cap (*Amanita phalloides*) | source_cited_unreviewed | documented_hazards, with lookalikes for the hemlocks and wild carrot |
| Tomato (*Solanum lycopersicum*) | source_cited_unreviewed | not_assessed; two cited disease associations (early and late blight) |
| Dandelion, sugar maple, broadleaf cattail, large crabgrass, common haircap moss, common greenshield lichen, Christmas fern | draft_unsourced | not_assessed |

All taxa are `encyclopedia_only`, because no validated recognition model exists yet.

## Shipping content database (GF-002)
`data/build_content_db.py --classes training/results/<v>/classes.csv` builds the bundled database. It is deterministic for identical inputs and works as follows:
- **Start.** It begins from the source-attributed sample.
- **Model species.** Every model species is added as a `recognition_supported` species under its genus and family, with its scientific name and English common name. It gets an `NA`/`recorded` distribution row and a category derived from its taxonomic group.
- **Hazards.** `data/safety/na_hazards.json` supplies the hazard records. Species and genus records are both written. Curated sample records are never overwritten.
- **Distribution status.** `distribution.status` gains the value `recorded`: present in North America per research-grade observations, with native or introduced status not assessed.
- **Safety net.** If a species has no safety row but an ancestor genus or family has documented hazards, the app shows a group-hazard warning (`SafetyAdvisor`).
- **Tests.** `data/tests/test_content_db.py` covers the build.

## North American encyclopedia storage (PR-OPT-008)
The complete 61,506-species catalog keeps schema v1 query contracts. The shipping debug/release encyclopedia uses a compact physical layout: FTS4 external content over `taxon_name`, `WITHOUT ROWID` on `profile_text`, `trait`, `distribution` and `taxon_category`, and 8192-byte pages. The 13-species sample database is unchanged. Unreviewed hazard-overlay rows are not stored in the shipping catalog.

## Search
- Name lookup: FTS4 prefix match over accepted names, common names and synonyms. Exact-name lookup narrows candidates with FTS4 and then checks equality. The WCVP v16 accepted-synonym index builder is integrated; its full index still requires a size and compatibility check against the current compact catalog before bundling. Invalid, Illegitimate and Misapplied names are excluded by the builder.
- Compound queries: `EXISTS` filters per structured facet, combined with AND.
- Verified end-to-end on the real DB by golden cases. These cover name lookups (common, synonym
  prefix, scientific) and compound queries: poisonous + white flowers + wetland + North America;
  deadly mushrooms; vines causing skin rash; mosses in North America; a no-match case.

## Change process
1. Edit `data/sample/sample_taxa.json` (or add an importer emitting the same rows).
2. `python3 -I data/build_sample_db.py` regenerates the DB and `db.properties`.
3. `python3 -I data/tests/test_sample_db.py`. CI also checks that the committed DB matches the
   source JSON, using a SQLite-version-independent logical dump hash.
4. For schema changes, add `v2.sql`, bump `SCHEMA_VERSION` and `Compatibility.SUPPORTED_SCHEMA_VERSIONS`,
   and document the migration. The content DB is replaced on update, so it needs no in-place
   migration. The journal DB is separate and uses explicit migrations.
