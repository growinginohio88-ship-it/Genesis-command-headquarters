# Ask the Bible

Genesis Entertainment — project custody record (2026-12-10).

## Current files
- [Search integrity QA](Source/Library_Migration_2026-12-04/SEARCH_INTEGRITY_QA.md): repair scope and recorded verification.
- [Verified v10.0 working source](Source/v10.0/): editable HTML template, embedded data blocks and a byte-exact restoration script. Original SHA-256: `0b927455c3a427f38595493b25d8b9a24b523edc6ea9d9bd4b62f59d5510a4cd`.
- The Google Drive project backup contains `Ask_the_Bible_v10.0_Search_Integrity_Patch.html`, an AAB labeled `Ask the Bible release AAB v1.1.1 for Play`, and the KJV and Strong's source datasets.

## Pending
The exact repaired offline HTML has been imported and the byte-for-byte reconstruction verified locally. The complete native Android build project is still pending recovery. The AAB has not been verified against the v10.0 patch; no release certification or rebuild is implied.

## Approved direction
Preserve the two existing search experiences; focus on search integrity, accuracy, and fixing gaps rather than feature expansion. Review before production packaging. GitHub is the working source of truth, Google Drive is backup, and ChatGPT Library is temporary staging. Never commit signing keys or credentials.
