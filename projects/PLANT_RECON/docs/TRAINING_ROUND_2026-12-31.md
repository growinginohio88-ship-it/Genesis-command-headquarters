# Expanded Plant Recon training — 2026-12-31

Authorized by Mark: train deeper, including improved non-plant recognition and a mini model for inanimate inputs.

Source: 0.3.3 release commit 0405db5239b1943b321ff8291c62f81e44758512 plus the tested rejection/ad-consent fix c8f64e90a48a7e83214a4cf438fb0e0669c7d941. App version stays 0.3.3/code 7; no app assets or layout are changed.

This run:
- Preserves the existing 12,816-species roster, licensed wild/garden/focus training corpora and original train/validation observer splits.
- Adds 1,200 original synthetic screen/interface examples from 300 layout groups; variants never cross splits.
- Adds up to 2,400 train-only views of licensed botanical photos: low light, mild blur, angle and contrast. Samples are spread across species/month buckets. The source observation, observer and attribution follow each derived view.
- Continues the current trained species head with its original normalization, for up to 24 extra epochs within a 180-minute fitting budget. Trains the organism gate on the expanded train split.
- Trains a tiny linear non-plant classifier on the already-computed 768-dimensional features. It adds no new image backbone. Its weights/normalization artifact is bounded below 20 KB. The rejection threshold is calibrated on validation A to preserve at least 99.5% of botanical examples there; validation B reports the actual tradeoff.
- Evaluates the frozen baseline and candidate on identical validation B, with location on/off, top-1 accuracy, botanical rejection, species shown on non-plants, and preserved hazard warnings. Settings are never chosen on B. Sealed test labels are not read.

Inputs are the existing GitHub artifacts from runs 50721460481, 51734059036, 52054102762, 52056358868 and 52127362684. The workflow records their file checksums, verifies the baseline checkpoint and roster size, and checks the original CC0/CC-BY credits. Original photos stay in memory and are not uploaded as artifacts.

Validation first runs source/split tests, the existing training end-to-end test, frozen-evaluation equivalence and original photo-rights tests.

Limits:
- This is extra training of the species/organism heads, with a frozen DINOv2 image backbone. It is not a full backbone fine-tune.
- Synthetic screens do not establish real monitor, furniture or other real-inanimate accuracy. The mini classifier is a research candidate until representative real images and Android export/runtime checks pass.
- Replaying seasonal data and augmenting photos does not create new seasonal observations or species coverage.
- Validation B has historical results; this comparison is a regression check, not a new independent field trial.
- All new candidates remain research_only=true and shipping_allowed=false. No automatic signing, publication or replacement of the installed model.
