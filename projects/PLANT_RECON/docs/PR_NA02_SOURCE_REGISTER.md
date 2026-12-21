# PR-NA-02 photo source register (measured 2026-12-19)

All numbers are measured from public APIs on 2026-12-19. They count candidate records or photos, not approved training images. **Approved for training: 0.**

## Wikimedia Commons ("Own work", CC0 / CC BY 4.0 / CC BY 2.0)
Roster: the 279 most-photographed North American plant species (pr_na02_roster_gbif.py).
- 571 candidate photos; 159 of 279 species have at least one; 40 have 5 or more; 10 have 10 or more; none reach 50.
- Conclusion: too sparse to train species recognition alone. A US federal public-domain path (PD-USGov with a named agency) was added on 2026-12-19 and has not yet been measured.

## GBIF, North American records only, excluding iNaturalist and Pl@ntNet
- 6.36 million CC0 / CC BY plant photo records in total; 96.6% are iNaturalist and 2.7% are Pl@ntNet.
- The remaining 36 datasets hold about 45,000 records. Per-photo audit cut this further (see outreach/DATASETS_REVIEWED_AND_REJECTED.md).
- Live intake on three usable datasets: 18,517 candidate photos, 535 species, 80 species with 50 or more.

## GBIF worldwide, excluding iNaturalist and Pl@ntNet
- About 1.77 million CC0 / CC BY plant observation photo records in the top 172 other datasets.
- For the 279-species roster: 207,219 records; 130 species have 50 or more and 118 have 100 or more. These counts are before the per-photo licence filter (in samples, about 75% of Danish and 42% of Norwegian photos are individually CC BY).
- Most of this volume is from European national portals, so it helps species shared with Europe (introduced weeds, garden plants, widespread trees) and does little for North American natives.

## Live end-to-end checks
- Danish and Norwegian portals: 6 of 6 sampled originals downloaded over verified HTTPS, decoded and fingerprinted; held as pending review.
- USFWS image server (iris.fws.gov) returned HTTP 502 and the UCSB server returned HTTP 500 during testing; the verifier now retries server errors.
- Prairie Fen (Central Michigan University) image server has an incomplete TLS certificate chain; blocked, not bypassed.

## Gaps this register shows
North American native species have far fewer free, commercially usable photos than introduced or cosmopolitan species. Closing that gap needs permission grants, partnerships and new photography (see outreach/).
## Private photo store (decided by CEO 2026-12-19)
Verified originals are kept in the CEO's Google Drive, in a private folder named "Plant Recon - Private Photo Store", written by `tools/pr_na02_local_run.py` through Google Drive for desktop. One folder per run; originals are kept because source servers can disappear (two failed during testing). GitHub Actions runs stay metadata-only because this repository is public. Never commit or upload photos to this repository.