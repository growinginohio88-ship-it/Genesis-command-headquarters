# GEN-IP-001 — Intellectual property and third-party rights control

Date: 2026-12-24. Studio-wide work package; unassigned pending CEO delegation.
Scope: every current project and distributed build, including the website. No change to product UI, gameplay, project baseline, or publishing authority.

## Deliverables
1. Freeze the exact release candidate commit and artifact hash. Inventory actual bundled code, dependencies (direct/transitive), fonts, artwork, audio, maps, text, photos, models, weights, and training/reference datasets. Include build-time and redistribution dependencies separately.
2. Record one entry per asset or demonstrably identical license/provenance group: project, version, source path, SHA-256, creator/rightsholder, source URL, acquisition date, license name/version, evidence reference, commercial use, modification, redistribution (including public source if relevant), transfer/assignment, required attribution, restrictions, review status, reviewer and date.
3. Classify rights as owned with evidence, licensed with evidence, public domain with jurisdiction evidence, or unresolved. Do not equate AI output terms, possession, download access, or a credit with copyright ownership. Record tool, plan and applicable terms at creation for AI-assisted material plus human-authorship evidence where relevant. Confirm founder/entity chain of title and signed assignments where required.
4. Generate a dependency inventory/SBOM from actual lockfiles and binaries; reconcile it to shipped files. Verify all third-party terms, preserve notices, and reconcile credits with actual file identities.
5. For unresolved or incompatible materials, obtain documented permission or propose a clean substitute; exclude them from release candidates until clearance. Preserve historical evidence securely; do not delete or overwrite working source without the applicable change approval.
6. Confirm license transferability and required consents for an acquisition. Do not represent rights as exclusive or transferable without evidence. Record open-source obligations and any existing grants.
7. Review repository visibility, collaborators, app installations, CI permissions, artifact access, public forks, deployment dependencies and secret exposure. Retain backups and preserve required notices. Record exposure review privately; changing visibility alone does not undo historic disclosures.
8. Store invoices, contracts, account details, private datasets, detailed findings and signed approvals in the designated private studio records, not public GitHub.

## Acceptance
- Complete inventory reconciled against exact release artifact; no unknown items in commercial release.
- Evidence reviewed for commercial distribution and intended use, credits included, outstanding acquisition transfer restrictions explicitly recorded.
- Candidate builds regenerated and tested after any replacement; no release/signing/publishing authorized by this work package.
- Human rights-holder confirmations and any needed legal review are recorded; a notice or a passing build is not legal certification.
- CEO accepts the reviewed result before production release or representations to buyers.

## Source references
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility
- https://www.copyright.gov/title17/92chap2.html
- https://www.copyright.gov/newsnet/2025/1060.html
