# PR-NA-02 photo source options register (2026-12-19)

Every option keeps the same rules: no iNaturalist material (direct or mirrored), CC0 / CC BY / US federal public domain only unless the CEO decides otherwise, licence checked per photo, nothing auto-approved.
Status: IN = built into the pipeline; READY = can be added now; DECISION = needs CEO; PERMISSION = needs a written grant; BLOCKED = cannot be used.

## Built in or ready now

| Source | What it adds | Licence evidence | Status |
|---|---|---|---|
| Herbarium specimen photos via GBIF: Smithsonian NMNH, NYBG, CAS, Kew, UT Austin PRC, Naturalis, Laval, Bell Museum | About 11.8 million North American specimen image records carry CC0/CC BY; all 279 roster species have 100+. Covers natives, which field-photo sources miss. | Per-photo sample audit: CC0 (NMNH, CAS, Naturalis, Laval, Bell) or CC BY 4.0 (NYBG, Kew, PRC). | IN (data/pr_na02_gbif_herbarium_allowlist.csv; separate herbarium manifest). Specimens are a different domain from field photos: used for genus/family training, similar-species reference and domain adaptation, not as field test data. Large scans may exceed size limits and be held. |
| Wikimedia Commons, Flickr imports with passed licence review | 25 roster species: 70 photos (own work only) became 259 (154 reviewed Flickr, 24 US federal). | Commons licence-review categories; non-commercial and failed reviews rejected. | IN |
| Wikimedia Commons, US federal public domain | Agency-credited PD-USGov photos. | 17 USC 105; agency credit required. | IN |
| GBIF observation portals: Denmark (Arter.dk), Norway, ALA | Introduced weeds, garden plants, widespread trees. | Per-photo CC BY filter (about 75% / 42% / 80% kept in samples). | IN |
| USDA ARS Image Gallery | Crops, weeds, agricultural plants. | ARS says photos are public domain unless otherwise indicated. | READY (new adapter needed; check each image for a third-party credit). |
| USFWS National Digital Library; NPS NPGallery | Native plants in refuges and parks. | Agency-made works are public domain; outside photographers are not. | READY (check credit per image). |

## Need a CEO decision

| Option | What it would open | Why it needs you |
|---|---|---|
| Accept CC BY-SA | A large share of Commons, Mushroom Observer fungi (mostly CC BY-SA 3.0), SNSB, Pl@ntNet images (Pl@ntNet states CC BY-SA). | Outside the approved CC0 / CC BY set; ShareAlike's effect on a trained model is a legal question. Recommend a lawyer's view. Pl@ntNet also stays restricted by the work order. |
| Harvard University Herbaria (1.17M records) | Large specimen set. | Photos carry Harvard's own public-domain policy URL, not a standard licence. Needs someone to read and accept that policy. |
| Flickr API (government agency accounts and CC photos) | USFWS, NPS, BLM, USFS Flickr accounts and CC BY photos. | Flickr requires prior permission for commercial use of its API, and an API key tied to an account. |
| Openverse API | Search across CC sources. | Anonymous limits are very low and its terms forbid scraping the catalogue; a registered key is needed. Mostly duplicates Flickr and Commons. |
| Paid licensing of photographs | Gaps for rare natives. | Work order forbids purchases without approval. |

## Need written permission (drafts in outreach/)

| Holder | Why | Current licence |
|---|---|---|
| Bugwood (Forestry Images, Invasive.org; University of Georgia) | Very large expert-identified set of weeds, invasives and forest plants. | Archived terms say CC BY-NC 3.0 and commercial use needs permission; Bugwood has a permission route. |
| Vanderbilt Bioimages | About 3,500 expert photos. | Photos CC BY-NC-SA 3.0. |
| Missouri Botanical Garden (Tropicos) | Over 1 million specimen images. | CC BY-NC-SA 3.0. |
| Canadian Museum of Nature | Canadian specimens. | CC BY-NC 4.0. |
| Prairie Fen / Central Michigan University | 21,000 CC0 photos. | Usable; their server's TLS certificate chain must be fixed. |
| Marc Kummel / UCSB | 5,000 photos. | Confirm that record-level CC BY 4.0 covers the photos. |
| State floras, native plant societies, Lady Bird Johnson Wildflower Center, CalPhotos photographers | Rare and regional natives. | Copyrighted; ask. |

## Blocked
- iNaturalist and anything hosted by or mirrored from it (for example "Flora of Russia on iNaturalist"): excluded by work order.
- Herbarium 2022 (Kaggle/FGVC) bundle: licence not confirmed; use the same institutions directly through GBIF instead, where each photo's licence is visible.
- naturgucker, African Plants photo guide, NatureMapr and other datasets without a machine-readable per-photo licence.

## Longer term
- Garden, arboretum and volunteer photography under signed licences (outreach/PARTNERSHIP_OUTLINE.md); also the source of a truly independent test set.
- In-app opt-in photo contributions under CC BY, expert-verified, after launch.