# Compact non-plant improvement experiment

One fixed 768-16-ReLU-1 head, about 55 KB uncompressed, compared with the guarded linear baseline from run 53082438457. No parameter sweep or validation-B checkpoint selection.
Training: the existing botanical replay, synthetic screens, 30 independently reviewed object photos and four extra train-only views per approved training object. Derived views keep the original observer/split and do not increase independent photo counts.
Weighting: fungi and genus-only examples 2x; known severe/everyday dangerous taxa 4x; capped inverse nonplant-stratum weighting and weighted class balance. Mild dropout, noise, label smoothing and weight decay regularize the small object corpus.
Cutoff selection uses validation A only, protecting botanical, known-plant, fungi and genus-only groups at 99.5% calibration retention and severe/everyday dangerous taxa at 99.9%. Exact converted-phone features are included in calibration A. Validation B is report-only.
The fixed regression comparison requires no increase in botanical/hazard/fungus false rejections, no reduction in non-plant/synthetic-screen/real-object rejection, and at least one improvement. These historical validation criteria do not establish field accuracy or release readiness.
Native support retains version 1 compatibility and adds the bounded version 2 ReLU format. Positive hazard evidence still overrides rejection. Tests include both formats and parity with the actual candidate.
Smoke checks recognize the existing serious-hazard and not-assessed wording; they still fail when a required warning or explicit not-assessed notice is missing. No UI wording is changed.
No asset loader, bundled weights, signing key, version, layout or release setting is changed. All candidates remain research_only=true and shipping_allowed=false.
