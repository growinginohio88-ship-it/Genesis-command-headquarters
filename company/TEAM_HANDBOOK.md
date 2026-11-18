# Genesis AI Works — Team Handbook

## Current operational status
- Genesis Command Headquarters is a private GitHub repository.
- This repository is the coordination and governance hub, not yet the Honor of Empires source repository.
- Grok and Claude accounts have been created by the owner, but no connection to this workspace has been verified.
- No cross-agent autonomous collaboration is currently active.
- Honor of Empires source access and its dedicated private GitHub repository are still setup tasks.
- No external agent may be described as active until access is tested.

## How to onboard an AI collaborator
1. Grant access only to the dedicated private project repository, not the entire GitHub account.
2. Prefer read access for review-only roles.
3. For implementation, use a separate branch and pull request workflow.
4. Do not share production secrets, Cloudflare credentials, billing access, or unrelated personal repositories.
5. Confirm the collaborator can read the intended branch and no other repositories.
6. Test the workflow with a harmless documentation-only task before granting broader access.

## Honor of Empires map audit checklist
- Confirm source/build provenance and identify the approved baseline.
- Inventory map data, geometry, stable territory IDs, adjacency and coordinate transforms.
- Trace map rendering and layer ownership.
- Trace selection hit-testing and selected-territory state.
- Trace political ownership, territory info panels and capital markers.
- Trace borders, highlights, overlays and terrain-detail layers.
- Trace zoom, pan, touch gestures and horizontal wrap.
- Profile startup, interaction latency, memory and Android WebView behavior.
- Build reproducible tests for selection, scrolling, zoom, wrap, save/load and ownership consistency.
- Separate confirmed defects from hypotheses.
- Do not alter canonical geometry or territory IDs without explicit owner approval.

## Review report format
- Scope and exact source revision
- Findings ranked Critical / High / Medium / Low
- Reproduction steps
- Evidence (file, function, line or test output)
- Root cause versus symptom
- Proposed fix and risks
- Tests required
- Rollback plan
- Unresolved questions

## Communication rules
- Do not ask the owner to relay technical messages between AI collaborators.
- Keep routine coordination in GitHub issues, pull requests, and project documents where available.
- Ask the owner only for missing credentials/permissions, irreversible actions, budget changes, or genuine product decisions.
- Never fabricate test results, agent participation, or deployment status.
