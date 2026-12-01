# Honor of Empires — Working Rules

Keep this process simple. The CEO assigns work and chooses the agent. Agents complete bounded assignments independently. ChatGPT keeps the project organized and integrates approved work.

## 1. One-file lock

- Every code assignment lists exact repository paths it may modify.
- A path may have only one active write owner at a time.
- Gemini and Claude may work independently or one after another, but never edit the same path concurrently.
- Read-only review does not create a write lock.
- If an assignment needs another file, stop and request a scope/manifest update before editing it.
- ChatGPT records active locks in `PROJECT_STATUS.md` and clears them only after delivery or cancellation.

## 2. File manifest on every work order

Every work order must list:

**Inputs**
- Exact repository path or uploaded filename.
- Version, branch or commit used.
- Whether the file is read-only or may be modified.

**Expected outputs**
- Exact file paths expected back.
- New files versus replacements.
- Any required tests, documentation or package files.

No unspecified file may be silently changed. If additional changes become necessary, request approval to amend the manifest first.

## 3. Branch and integration rules

- Use one task branch per assignment, based on the current approved source branch.
- Keep unrelated tasks on separate branches.
- Never push unfinished work directly to the approved baseline.
- Integrate only after the delivery manifest is checked and the diff is inspected.
- Preserve the previous approved version and use Git history for rollback.
- Merge to the approved branch only after the CEO's approval.

## 4. Delivery standard

A completed delivery includes:
- Work order ID.
- Agent and task branch.
- Exact input manifest.
- Exact output manifest.
- Summary of modifications.
- Tests actually run and results.
- Known defects, limitations and unverified checks.

A code excerpt, proposal or partial ZIP is not a completed delivery.

## 5. Art-package assignments

Art work is independent of code work unless the CEO explicitly requests integration. Art work orders must identify output formats, dimensions/aspect ratios, naming conventions, transparent-background requirements where applicable, and exact expected asset filenames. Deliver the complete requested package with a manifest.

## 6. Review and approval

Gemini and Claude may review code when the CEO requests. Grok supports independent review and testing. Muse handles creative and usability review when requested. Reviews are advisory; the CEO approves product changes and integration.

## 7. Protected project decisions

- Do not modify the frozen 807-territory map without explicit CEO authorization.
- Do not modify `compareOrders` or deterministic tie-breaking while the decision is pending.
- Do not alter, expose or combine the verified Play upload key with private test credentials.
- Do not delete or overwrite approved source, manual saves or protected milestones.
- Do not report tests, builds or device checks as passed unless actually executed.
