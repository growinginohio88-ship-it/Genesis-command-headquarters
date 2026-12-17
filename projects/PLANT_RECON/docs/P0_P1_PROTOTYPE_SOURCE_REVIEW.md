# P0/P1 prototype source review — 2026-12-16

- Branch: plant-recon/gf-003-research, not main. No build approval.
- Research: 309 metadata-reconciled images; 9 taxa, 152 train/38 calibration. Base 14/38 top-1; augmentation 15/38. Rejection trial failed one incorrect known acceptance and zero correct acceptance; all 13 unfamiliar plant examples rejected. Actual nonplant and independent validation absent. No live recognition.
- Catalog: 1,566 species already present; 98 enriched source-cited taxonomy notes, 100 previously missing parent links, 1,961,984-byte private preview DB. Existing safety data unchanged. Source package delivered separately, no raw images/weights in public repository.
- Search: exact common/scientific/synonym name precedence, including category/color/hazard words in names; safety clearance requests without an exact name do not search for safe species. Existing compound query parser untouched. UI shows reference notes. Android regression build pending approval.
- Review: main production assets remain unchanged; debug lab only accepts exact pinned private model digests, all identifications remain Unknown. No new CI run, APK/AAB, main merge or publication initiated.
- Open: rights-cleared expanded source dataset, qualified independent review, open-set benchmark, device validation, richer botanical content. No full P0/P1 completion claimed.
