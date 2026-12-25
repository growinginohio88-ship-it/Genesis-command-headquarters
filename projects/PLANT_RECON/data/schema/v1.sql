-- Genesis Botanical Engine database, schema version 1.
-- Read-only content database shipped in the APK. User data (journal) lives in a separate DB.
-- Conventions: stable lowercase taxon_id; enumerations enforced with CHECK; provenance via source ids.
-- Absence of a `safety` row means NOT ASSESSED, never "safe".

PRAGMA foreign_keys = ON;

CREATE TABLE meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE source (
  source_id TEXT PRIMARY KEY,
  title     TEXT NOT NULL,
  publisher TEXT NOT NULL,
  url       TEXT,
  license   TEXT NOT NULL,      -- e.g. 'US Government work (public domain)'
  usage     TEXT NOT NULL,      -- how it is used, e.g. 'facts paraphrased; no text or images copied'
  accessed  TEXT NOT NULL       -- ISO date
);

CREATE TABLE taxon (
  taxon_id            TEXT PRIMARY KEY,
  scientific_name     TEXT NOT NULL,
  authorship          TEXT,
  rank                TEXT NOT NULL CHECK (rank IN ('kingdom','phylum','class','order','family','genus','species','infraspecies')),
  kingdom             TEXT NOT NULL CHECK (kingdom IN ('plantae','fungi')),
  parent_id           TEXT REFERENCES taxon(taxon_id),
  primary_common_name TEXT,
  coverage            TEXT NOT NULL DEFAULT 'encyclopedia_only' CHECK (coverage IN ('recognition_supported','encyclopedia_only')),
  review_status       TEXT NOT NULL CHECK (review_status IN ('source_cited_unreviewed','draft_unsourced','expert_reviewed'))
);
CREATE INDEX idx_taxon_parent ON taxon(parent_id);

CREATE TABLE taxon_name (
  name_id  INTEGER PRIMARY KEY,
  taxon_id TEXT NOT NULL REFERENCES taxon(taxon_id),
  name     TEXT NOT NULL,
  kind     TEXT NOT NULL CHECK (kind IN ('accepted','synonym','common')),
  UNIQUE (taxon_id, name, kind)
);
CREATE INDEX idx_taxon_name_taxon ON taxon_name(taxon_id);

-- Full-text index over names. docid = taxon_name.name_id. FTS4 + default tokenizer for broad Android support.
CREATE VIRTUAL TABLE name_fts USING fts4(name);

CREATE TABLE taxon_category (
  taxon_id TEXT NOT NULL REFERENCES taxon(taxon_id),
  category TEXT NOT NULL CHECK (category IN ('tree','shrub','wildflower','weed','grass','fern','moss','lichen','mushroom','aquatic','crop','vine')),
  PRIMARY KEY (taxon_id, category)
);
CREATE INDEX idx_category ON taxon_category(category);

CREATE TABLE distribution (
  taxon_id    TEXT NOT NULL REFERENCES taxon(taxon_id),
  region_code TEXT NOT NULL CHECK (region_code IN ('NA','UK_IE','EU','AU_NZ','ASIA','AFRICA','S_AM')),
  status      TEXT NOT NULL CHECK (status IN ('native','introduced','invasive','cultivated','recorded')),
  source_ids  TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (taxon_id, region_code)
);
CREATE INDEX idx_distribution_region ON distribution(region_code);

CREATE TABLE habitat (
  taxon_id   TEXT NOT NULL REFERENCES taxon(taxon_id),
  habitat    TEXT NOT NULL CHECK (habitat IN ('wetland','woodland','open_disturbed','lawn_garden','grassland','cultivated')),
  source_ids TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (taxon_id, habitat)
);
CREATE INDEX idx_habitat ON habitat(habitat);

CREATE TABLE trait (
  taxon_id   TEXT NOT NULL REFERENCES taxon(taxon_id),
  trait      TEXT NOT NULL,     -- flower_color, life_cycle, growth_habit, height, stem, leaf
  value      TEXT NOT NULL,
  source_ids TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (taxon_id, trait, value)
);
CREATE INDEX idx_trait ON trait(trait, value);

CREATE TABLE seasonality (
  taxon_id   TEXT NOT NULL REFERENCES taxon(taxon_id),
  event      TEXT NOT NULL CHECK (event IN ('flowering','fruiting','fruiting_body')),
  season     TEXT NOT NULL CHECK (season IN ('spring','summer','autumn','winter')),
  source_ids TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (taxon_id, event, season)
);

CREATE TABLE profile_text (
  taxon_id   TEXT NOT NULL REFERENCES taxon(taxon_id),
  section    TEXT NOT NULL CHECK (section IN ('summary','identification','care','education')),
  body       TEXT NOT NULL,
  source_ids TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (taxon_id, section)
);

CREATE TABLE safety (
  taxon_id      TEXT PRIMARY KEY REFERENCES taxon(taxon_id),
  hazard_status TEXT NOT NULL CHECK (hazard_status IN ('documented_hazards','no_hazard_found_in_reviewed_sources','not_assessed')),
  review_status TEXT NOT NULL CHECK (review_status IN ('source_cited_unreviewed','draft_unsourced','expert_reviewed'))
);

CREATE TABLE hazard (
  hazard_id  INTEGER PRIMARY KEY,
  taxon_id   TEXT NOT NULL REFERENCES taxon(taxon_id),
  summary    TEXT NOT NULL,
  severity   TEXT NOT NULL CHECK (severity IN ('low','moderate','severe','potentially_fatal')),
  parts      TEXT,
  source_ids TEXT NOT NULL CHECK (length(source_ids) > 0)
);
CREATE INDEX idx_hazard_taxon ON hazard(taxon_id);

CREATE TABLE hazard_route (
  hazard_id INTEGER NOT NULL REFERENCES hazard(hazard_id),
  route     TEXT NOT NULL CHECK (route IN ('ingestion','skin_contact','skin_contact_sunlight','eye_contact','smoke_inhalation')),
  PRIMARY KEY (hazard_id, route)
);

CREATE TABLE hazard_affected (
  hazard_id INTEGER NOT NULL REFERENCES hazard(hazard_id),
  affected  TEXT NOT NULL CHECK (affected IN ('humans','dogs','cats','horses','livestock')),
  PRIMARY KEY (hazard_id, affected)
);

CREATE TABLE lookalike (
  taxon_id           TEXT NOT NULL REFERENCES taxon(taxon_id),
  lookalike_taxon_id TEXT REFERENCES taxon(taxon_id),
  lookalike_name     TEXT NOT NULL,
  risk               TEXT NOT NULL CHECK (risk IN ('dangerous','confusable')),
  distinguishing     TEXT NOT NULL,
  source_ids         TEXT NOT NULL CHECK (length(source_ids) > 0),
  PRIMARY KEY (taxon_id, lookalike_name)
);

CREATE TABLE disease_association (
  assoc_id              INTEGER PRIMARY KEY,
  host_taxon_id         TEXT NOT NULL REFERENCES taxon(taxon_id),
  cause_name            TEXT NOT NULL,
  cause_scientific_name TEXT,
  cause_type            TEXT NOT NULL CHECK (cause_type IN ('fungal','oomycete','bacterial','viral','pest','nutrient','environmental')),
  symptom_summary       TEXT NOT NULL,
  management_summary    TEXT NOT NULL,
  symptom_codes         TEXT NOT NULL DEFAULT '',
  source_ids            TEXT NOT NULL CHECK (length(source_ids) > 0)
);
CREATE INDEX idx_disease_host ON disease_association(host_taxon_id);

-- Reference images: metadata only. Empty in the GF-001 sample (no licensed imagery yet).
CREATE TABLE reference_image (
  image_id   TEXT PRIMARY KEY,
  taxon_id   TEXT NOT NULL REFERENCES taxon(taxon_id),
  organ      TEXT NOT NULL,
  file_name  TEXT NOT NULL,
  width      INTEGER NOT NULL,
  height     INTEGER NOT NULL,
  license    TEXT NOT NULL,
  creator    TEXT NOT NULL,
  source_url TEXT NOT NULL,
  sha256     TEXT NOT NULL
);
