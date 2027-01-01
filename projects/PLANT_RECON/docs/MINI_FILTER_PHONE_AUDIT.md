# Mini non-plant filter: safety and phone audit

Baseline training finished in run 53078122114. Artifact: mini_nonplant_gate.npz, 9,503 bytes, SHA-256 6f70cf33d15e3d0501b7cf4680bb808cc4582a494e88f4c92abb1a43615447d9.
Validation B: botanical photos 286 rejected of 63,480; all 132 synthetic screen examples rejected; 7 of 8 reviewed everyday-object validation examples rejected. These are sample counts, not a broad real-object accuracy claim.

This follow-up freezes those weights and chooses a more protective cutoff only on validation A. The preset targets allow no more than 0.5% rejection of botanical calibration examples and 0.1% of known severe/everyday hazardous taxa, using both original and converted phone features. Validation B is report-only. Fungi, genus-only identifications and dangerous plants get separate rejection counts, and the remaining rejected taxa are recorded for diagnosis.

The phone audit verifies the exact embedder hash against the existing app asset manifest and the published phone-feature export. It compares paired converted botanical features and runs the same graph on approved real-object validation photos. No test-split photo is scored.

A 9,236-byte portable little-endian format and pure Kotlin reader/scorer are added to the engine. Python and Kotlin tests cover malformed models, invalid inputs, stable numerical extremes, real trained-model parity and hazard precedence. The scoring API requires an explicit hazard-evidence flag, and positive hazard evidence prevents rejection.

No app asset loader or UI is changed. The optional head is not active in the app. New exported files remain research_only=true and shipping_allowed=false. An installed Android camera-path test and representative real-object coverage remain gates before integration. App version is unchanged at 0.3.3/code 7.
