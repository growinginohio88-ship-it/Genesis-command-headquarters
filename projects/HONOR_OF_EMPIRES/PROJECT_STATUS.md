# Honor of Empires — Project Status

**Project owner:** CEO / Founder  
**Project coordinator:** ChatGPT — Strategy, Research & Organization  
**Repository:** [Genesis-command-headquarters](https://github.com/growinginohio88-ship-it/Genesis-command-headquarters)  
**Status last updated:** 2026-11-30

## Current operating state
- Project governance is merged into `main` by PR #1 (squash merge).
- Dedicated source-intake branch: `intake/honor-of-empires-1.1-baseline`. It contains intake records only, not the complete game source.
- Latest supplied package, `HonorOfEmpires-1.1-source.zip`, is the current candidate baseline. It has been inspected and statically checked.
- The complete package is **not yet in GitHub**. The connected GitHub integration has no bulk local-directory/Git-LFS transfer operation, and the working container cannot reach github.com. No partial source import will be mislabeled as complete.
- The earlier `HonorOfEmpires-1.1-test-source.zip` is distinct; current package replaces generated `android-shell/` output with a native Capacitor source setup.
- No game source files were modified during intake.
- Phase 1 save-system/performance excerpts are not verified as integrated.

## Current source candidate
- Archive SHA-256: `80f486836c34886046bd8bc135f3588a02923af2aee7197931b828e516dff06d`
- 1,095 files; approximately 84 MB expanded.
- 84 JavaScript files passed `node --check`.
- Map: 807 unique territory IDs; zero dangling adjacency references; zero asymmetric adjacency relationships.
- Terrain: plains 268; mountains 154; woodland 138; desert 108; arctic 70; jungle 69.
- No Android build, emulator, physical-device or gameplay test has been executed.

## Intake findings
1. Archive stores workflow at `build-workflow/build-honor-apk.yml`, while README expects `.github/workflows/build-honor-apk.yml`.
2. `native/package.json` references three absent scripts: `tools/verify_build.mjs`, `tools/pace_check.mjs`, `tools/prepare_www.mjs`. Invoking those npm scripts currently fails.
3. CI workflow does its own build preparation and does not call those missing scripts; manual README build instructions still need correction.
4. Workflow expects `honor-of-empires/native` and `honor-of-empires/web`.
5. Upload keystore is not included and must never be committed. Use protected GitHub secrets for signing.
6. Build, emulator and release workflow remain unverified.

See `Source/1.1_SOURCE_INTAKE.md`.

## CEO-controlled guardrails
1. **807-territory map is frozen.** No geometry, ID, adjacency, merge or redesign changes without explicit CEO authorization.
2. `compareOrders` and deterministic tie-breaking remain unchanged pending CEO decision.
3. Keep verified Play upload key isolated from test signing credentials. Never commit keystore or passwords.
4. Manual saves and protected milestone saves must never be destroyed by autosave rotation or failed writes.
5. Preserve the approved game vision and campaign requirements.

## Team operating model
- CEO: priorities, product decisions and major scope approval.
- ChatGPT: project records, work orders/manifests, file ownership, version preservation and integration.
- Gemini / Claude: independent engineering or art packages when assigned and available.
- Muse: independent art/creative production.
- Grok: independent review, testing and critique.

Assignments should be complete and independently executable, with exact input/output manifests. Avoid unnecessary handoffs and duplicate work.

## Active work
| ID | Work item | Owner | State |
|---|---|---|---|
| OPS-001 | Project records, branch workflow and file governance | ChatGPT | Merged to main |
| SRC-001 | Import and approve complete 1.1 source | ChatGPT coordination | Intake verified; bulk transfer required |
| ENG-001 | Phase 1 save reliability, recovery, performance and regression coverage | To assign after import | Blocked on source tree |
| ART-001 | Asset inventory and art pipeline | ChatGPT / Muse | Inventory planning |
| QA-001 | Independent integrated-delivery review | Grok | After implementation |

## Active file locks
No engineering file locks are active. Record exact paths and a single write owner before assigning implementation work.

## Repository layout
- Governance: `projects/HONOR_OF_EMPIRES/`
- Intended game source root: `honor-of-empires/`
- Do not activate development tasks against a partial source tree.

## Next steps
1. Transfer the full source archive using a bulk Git-capable client (Git/Git LFS as appropriate), excluding signing secrets.
2. Normalize source root to `honor-of-empires/` and place workflow at `.github/workflows/build-honor-apk.yml`.
3. Resolve missing npm scripts and align README instructions with actual build path.
4. Run CI build, emulator launch and regression checks; record actual outcomes.
5. Issue Phase 1 work orders once complete source is available.
