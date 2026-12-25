# GBIF datasets reviewed 2026-12-19 and not allow-listed

| Dataset | Why not | Next step |
|---|---|---|
| Bioimages (Vanderbilt) | GBIF marks the records CC0, but every photo item is CC BY-NC-SA 3.0 (non-commercial). Record-level CC0 does not override the photo licence. | Ask Vanderbilt for written commercial permission (first in PERMISSION_REQUEST_TEMPLATE.md). |
| Kenai NWR aquatic invasive plant surveys | Media identifiers are not usable URLs. | None. |
| NABU naturgucker | Citizen-submitted records with unverified identifications; mostly outside North America. | Reconsider only with expert verification. |
| Prairie Fen Biodiversity Project (Central Michigan Univ.) | Photos are CC0 (about 21,000 images, 228 species in the first pass), but the image server plantdata.bio.cmich.edu serves an incomplete TLS certificate chain, so verified HTTPS download fails. We do not disable certificate checks or fetch over plain HTTP. | Ask the herbarium to fix the certificate; re-add to the allowlist when downloads verify. CEO decision needed if anyone proposes plain HTTP. |
| iNaturalist Research-grade Observations, Pl@ntNet observations | Excluded by work order. | None. |

Lesson recorded in the code: the licence is judged per photo item, never from the record or dataset label alone.