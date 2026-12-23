# Plant Recon development consolidation

Authoritative integration: `plant-recon/development`. Research only; no production activation, signing or release. Previous combined Android validation: run 51399063310, 96,510,584 bytes.

- Merged OPT-005–008 follow-up (0c78ef776bb0ad9a01e87478301ba2dbd373d190): transport, decoder, validation, leakage, training and catalog audit tools. Preserve shared runtime and checksum gates; apply Guard-before-display wrapper and suppress unconfirmed species comparisons. Retain existing tested safety wording rather than replacing it with equivalent older wording.
- Older UI and catalog branches still require reconciliation; preserve current layout and release isolation. No unreviewed safety or model assets promoted.

- Merged catalog/release branch fa12890c9666ed3fed89aadfb1bb6426987af393: WCVP index builder, coverage manifest, release/catalog audits, exact-name query improvements and tests. Current Gradle already has release-catalog isolation and UI test dependencies. Preserve current workflow's newer compact catalog and no-research-in-release checks; older full alias generation must be size-tested separately (do not regenerate the bundled catalog yet). Add catalog and follow-up regressions to development workflow. Older UI branch remains unresolved.
