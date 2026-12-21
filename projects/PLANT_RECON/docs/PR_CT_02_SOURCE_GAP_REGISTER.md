# PR-CT-02 — North American source-gap register

**Status:** Candidate sources researched; none of the sources below are treated as ingested into the app database until the exact version, license, download checksum, geographic scope and taxonomic crosswalk are recorded.

## Vascular plants and Canada

### VASCAN — Database of Vascular Plants of Canada
- **Dataset:** GBIF checklist DOI 10.5886/zw3aqw, version 37.14 (published 2024-01-08).
- **License:** CC0 1.0.
- **Scope:** Vascular plants reported in Canada, Greenland and Saint Pierre and Miquelon.
- **Snapshot size:** 33,180 records in the published Darwin Core Archive.
- **Use:** Independent Canadian/Greenland crosswalk against WCVP; retain accepted names, synonyms, hybrids and distribution status with VASCAN identifiers.
- **Caveat:** It is a regional checklist and an older snapshot; compare with current WCVP rather than replacing WCVP silently.

## United States, territories and nonvascular plants

### USDA PLANTS Database
- **Dataset:** GBIF checklist DOI 10.15468/t40oqu; version dated 2026-11-29.
- **License:** CC0 1.0 for the checklist dataset.
- **Scope:** U.S. and territories; includes vascular plants, mosses, liverworts, hornworts and lichens. Dataset description reports approximately 49,000 accepted taxa and 44,000 synonyms, with distribution, characteristics, crop information and references.
- **Use:** Highest-priority crosswalk for U.S. territory separation, nonvascular plant coverage, common names, synonyms, crop metadata and accepted-name comparison.
- **Caveat:** Database text/data and images have different rights. USDA PLANTS guidance says plant data, distribution maps, lists and text are not copyrighted and are free for use, but most images require permission; some non-copyrighted images have separate unrestricted-use conditions and attribution requirements. Do not copy an image based only on the checklist's CC0 status.

### GRIN Taxonomy — U.S. National Plant Germplasm System
- **Dataset:** GBIF checklist DOI 10.15468/ao14pp.
- **License:** CC0 1.0 on the GBIF checklist record.
- **Scope:** Worldwide nomenclature with emphasis on economically important plants, major/minor crops and their wild or weedy relatives; includes common names, distributions, references and economic uses.
- **Use:** Cultivated, crop, ornamental, weed and economic-plant crosswalk; identify taxa missing from the wild-plant inventory.
- **Caveat:** GRIN Taxonomy is not a complete cultivar registry and is not one global GRIN-Global database. Each GRIN-Global installation is separately maintained; do not assume other genebank accession data share the same license.

## Bryophytes

### Bryophyte Portal species inventories
- **Resource:** Symbiota/Bryophyte Portal checklist and species-inventory system.
- **Scope:** Many North American regional, state, county and protected-area checklists; no single complete continental checklist was confirmed in this review.
- **Use:** Assemble a regional checklist crosswalk, preserving the source checklist and voucher references for each name.
- **Caveat:** Individual GBIF specimen datasets have mixed licenses. Examples include CC BY-NC 4.0 datasets; exclude non-commercial records from a commercial app unless explicit permission is obtained. A specimen occurrence collection is not itself a complete accepted-name checklist.

## Lichens

### Consortium of Lichen Herbaria / Lichen Portal
- **Resource:** Species Inventories and Research Checklists.
- **Scope:** The portal lists a continental U.S. and Canada checklist (version 24), a Mexico lichen and lichenicolous-fungi checklist, and regional checklists.
- **Use:** Priority checklist source for lichens and lichenicolous fungi, with voucher-linked names and taxonomic review.
- **Caveat:** The checklist landing page does not make a clear reuse license visible. Treat as research/crosswalk evidence only until the exact checklist license and commercial reuse permission are confirmed.

## Fungi and mushrooms

### USDA-ARS U.S. National Fungus Collections (BPI)
- **Dataset:** GBIF occurrence DOI 10.15468/w78rwb.
- **License:** CC0 1.0 on the GBIF dataset record.
- **Scope:** More than 925,000 digitized specimen records from a collection of approximately one million reference specimens, plus fungus-host distribution and disease information.
- **Use:** Occurrence and host-range evidence, voucher references and a North American mycology crosswalk.
- **Caveat:** This is an occurrence dataset, not a complete North American fungi checklist; the dataset record notes access restrictions. Confirm the exact download/access conditions and do not treat specimen counts as accepted-species counts.

### Index Fungorum / MycoBank
- **Resource:** Fungal nomenclatural name registries.
- **Use:** Resolve fungal names, authorship and nomenclatural relationships after selecting a regional checklist.
- **Caveat:** Nomenclatural registries do not, by themselves, establish North American occurrence or complete regional coverage. Record the exact data-use terms for any bulk export.

## Mexico, Central America and Caribbean

### AbaMap — UNAM Institute of Biology
- **Resource:** Taxonomic-geographic database for Mexican vascular plants.
- **Basis:** Checklist of native vascular plants of Mexico (Villaseñor 2016), with later additions/modifications including Villaseñor and Meave (2022); distribution is normalized by Mexican state.
- **Use:** Mexican state-level distribution crosswalk and comparison with WCVP.
- **Caveat:** A clear bulk-data commercial reuse license was not identified in this review. Do not bulk ingest until rights and export terms are confirmed.

### CONABIO REMIB / SNIB
- **Resource:** Network of Mexican biodiversity collection databases and National Biodiversity Information System specimen records.
- **Available formats:** Plant specimen data are described as downloadable CSV and SQLite files, with geographic partitions for Mexico, the United States and Central America.
- **Use:** Voucher and occurrence evidence; potential regional crosswalk support.
- **Caveat:** These are primarily specimen/occurrence records, not a single accepted-name checklist. The reviewed metadata did not establish a clear commercial reuse license; confirm terms before ingestion.

## License rule for a commercial app

- Prefer source datasets explicitly marked **CC0** or **CC BY** with attribution captured in the app's source records.
- Do not ingest **CC BY-NC** data into a commercial release without written permission or a separate non-commercial-only product boundary.
- A checklist license does not automatically license embedded specimen photographs. Every image needs its own creator, source, license/permission, attribution and training-use decision.
- GBIF's dataset licensing policy distinguishes CC0, CC BY and CC BY-NC; preserve the license at the individual source/dataset level rather than treating all GBIF records as one license.

## Required next steps

1. Acquire and hash the current VASCAN archive; compare Canadian/Greenland/Saint Pierre and Miquelon accepted names against WCVP.
2. Acquire and hash USDA PLANTS 2026-11-29; create separate U.S.-territory, nonvascular, synonym and crop crosswalks. Do not import PLANTS images without per-image rights review.
3. Build a bryophyte checklist from portal checklists and other curated sources; exclude CC BY-NC datasets unless written commercial permission is secured.
4. Obtain and license-check Lichen Portal version 24 and the Mexico lichen checklist; create voucher-backed crosswalks.
5. Establish a regional accepted-name checklist for fungi/mushrooms; use BPI and other CC0 collections as occurrence evidence, not as the checklist itself.
6. Resolve Mexico/Central America/Caribbean checklist sources and licenses; keep state/province/island territory distributions separate.
7. Add source-version, download checksum, license, citation, accepted-name mapping, unresolved reason and review state for every imported record.
8. Keep all new taxa encyclopedia-only until their profile facts, safety status, photo coverage and recognition status are independently reviewed.

## Current conclusion

This register identifies credible source paths, not completed inventories. PR-CT-02 remains open until the source snapshots are acquired, crosswalked, counted by organism group and region, and reviewed under the project acceptance criteria.
