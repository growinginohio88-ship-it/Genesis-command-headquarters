# PR-CT-03 — Recognition, photo-rights and botanical safety gate

**Status:** BLOCKED for photo-identification testing or release. A UX-only closed test is possible only with photo scanning disabled or clearly unavailable.  
**Evidence date:** 2026-12-20/21.  
**Controlling gate:** `training/release_gate.py`; thresholds have not been lowered.

## Current Genesis research candidate

The latest 268-output candidate is explicitly marked `research_only=true` and `shipping_allowed=false`. It is a Keras EfficientNetV2B0 ImageNet-1k fine-tune, exported as a 12,466,488-byte float16 TFLite model. The report records 29,579 training photos, 4,197 calibration photos and 4,319 test photos; 10 classes are below the minimum training count.

On the reported test pool:

- Top-1 accuracy: 71.01%.
- Top-3 accuracy: 82.98%.
- Answered fraction at the reported abstain threshold: 65.59%.
- Precision when answering: **90.36%**, below the required 95%.
- The 1,113-pair deep-scan subset reports 98.77% precision when answering, but it reuses the same photo pool and is not an independent field test or a substitute for required operating modes.
- The test photos come from the same public sources as training; the model report warns that pending-review photos may contain incorrect labels. It does not measure non-plant or unknown-species rejection for the species head.

The separate main/support comparison reaches 94.08% precision at its 95% calibration operating target (main model alone: 94.68%). It also remains below the 95% release minimum.

## Organism gate and dangerous taxa

The existing separate organism-gate report records 32 of 417 non-target test photos called plant (7.67%), above the 1% maximum. It also records 20 of 42 mixed scenes called plant (47.62%). This is not a complete production rejection evaluation; it is already enough to show that the current gate does not pass.

The current dangerous/lookalike evidence is incomplete:

- *Conium maculatum*: 32 held-out photos in the current report.
- *Daucus carota*: 51 held-out photos in the current report; the hemlock/carrot lookalike relationship remains a specialist gate.
- *Toxicodendron radicans*: only 2 held-out photos in the existing gate report; the minimum is 3.
- No qualified botanical/toxicology specialist signoff is recorded for these dangerous-taxon labels and lookalikes.

A previous strict-threshold analysis produced zero wrong answers among only 17 answers. That small subset does not establish zero confidently wrong answers across the full dangerous-taxon roster or an independent test.

## CI real-photo path evaluation

The installed research model was also exercised through the app's real photo path in the GitHub emulator job. The 50-case run reported:

- 50 cases total; 32 compared against the candidate list.
- 13 cases had the expected species in the candidate list.
- 20 wrong top predictions.
- 12 negative/non-plant cases; 3 still produced species comparisons.
- Poor-photo rejection: true.
- Confirmed identification results: none (all positive outputs remained inconclusive).

The test failed because of wrong top predictions and non-plant inputs producing species comparisons. The fact that the UI withheld confirmation is an important safeguard, but it does not make the model accurate or pass the non-plant rejection gate.

## Rights status

The PR-NA-02 photo source register still reports **0 photos approved for training**. The prior AI-assisted review reconciled metadata and decisions but explicitly did not establish final individual rights evidence, qualified specialist approval or independent test approval. The ImageNet-1k backbone's code/model license does not independently clear the pretraining dataset. Model, backbone, image dataset, source-photo versions, attribution and derived metadata all need explicit commercial-rights review.

## Release behavior and safeguards

- The release source-set `ResearchModelProvider` returns `null`; experimental weights are only loaded from the debug source set.
- The debug Genesis provider verifies `research_only` and `shipping_allowed=false`, and downgrades positive model outputs to `Inconclusive`.
- The UI maps a research-covered taxon to **“Research comparison only”** and an uncovered taxon to **“Browse only”**. The current bundled database marks all 61,506 species `encyclopedia_only`, so current profiles remain Browse only; none is Photo ID supported.
- When no approved model is installed, Identify explains that photo scans are unavailable and disables Quick Scan and Deep Scan. Photo intake and offline Browse remain available.
- A photo result is never a safety verdict.

## Gate decision

The unchanged release gate requires at least 95% species precision in required held-out modes, unsupported false-accept rate no greater than 10%, non-plant false-accept rate no greater than 1%, at least three held-out images per dangerous taxon, zero confidently wrong dangerous-taxon answers, explicit commercial-rights approval, calibrated validation and an untouched independent test.

**Decision: FAIL / NOT ELIGIBLE.** The 268-output candidate remains research-only. Do not promote it by changing a flag, include it in a release APK/AAB, or use it to validate photo-identification claims in Play closed testing. If the UX-only closed test proceeds, photo identification must remain disabled or clearly unavailable.

The GitHub research-preview job preserves the failing held-out metrics as evidence. It is non-blocking for UX/catalog PRs only after verifying that the bundled model is still `research_only=true` and `shipping_allowed=false`; it remains a hard no-ship result, not a recognition pass.

Machine-readable evidence: `PR_CT_03_RELEASE_GATE_EVIDENCE.json`.

## Work still required

1. Rights review for model, backbone pretraining data, every photo source/license version and derived metadata.
2. Qualified botanical/toxicology review for dangerous taxa, lookalikes, fungi/lichens and uncertain cases.
3. Full North American recognition target roster and coverage denominator by organism group and region.
4. New rights-cleared train/calibration/independent-test partitions with observer/specimen and near-duplicate leakage checks.
5. Measured unknown, non-plant, poor-photo, unsupported-taxon and mixed-scene rejection for every required mode.
6. Dangerous-taxon held-out coverage and zero confidently wrong answers.
7. Reproducible release-gate pass, offline device latency/size evidence and physical-device verification.

No training run, scorecard or model-card license can waive these gates.