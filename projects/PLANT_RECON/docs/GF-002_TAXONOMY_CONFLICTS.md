# GF-002 taxonomy conflict decisions — evidence for review, not expert sign-off

Source: pinned crosswalk run 49570707753, artifact 16895797437. The two unresolved records are genuine nomenclature differences, not missing images.

| iNaturalist candidate | Evidence | Proposed reconciliation |
|---|---|---|
| Teloschistes chrysophthalmus (55553) | GBIF match key 3429410, accepted key 10948985; Index Fungorum lists Niorma chrysophthalma as current name | Proposed accepted label Niorma chrysophthalma; preserve both names as aliases, retain original observation label and source ID. Verify circumscription before export. |
| Pinus brachyptera (1592837) | GBIF match key 5285073, accepted key 5285070. Kew POWO accepts Pinus brachyptera at species rank; ITIS uses Pinus ponderosa var. brachyptera. | Do not blindly collapse to Pinus ponderosa or claim a species-level match across different taxonomic concepts. Keep the original candidate isolated and have reviewer choose one consistent authority or replace it with an unambiguous conifer candidate. |

Sources:
- https://www.indexfungorum.org/names/namesrecord.asp?RecordID=406786
- https://www.indexfungorum.org/names/namesrecord.asp?RecordID=805019
- https://www.gbif.org/taxon/47FNC
- https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:307170-2
- https://www.itis.gov/servlet/SingleRpt/SingleRpt?search_topic=TSN&search_value=194792
- https://www.itis.gov/servlet/SingleRpt/SingleRpt?search_topic=TSN&search_value=822712

All 100 candidate labels still require canonical reconciliation sign-off. Preserve source labels separately; no approval flags changed. If a replacement is chosen, freeze a revised tranche, reclassify negative examples against the new target set, and reacquire coverage before training. Do not alter the frozen evaluation panel.
