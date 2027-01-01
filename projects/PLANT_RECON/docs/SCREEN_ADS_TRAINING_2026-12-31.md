# Plant Recon: non-plant rejection, ads and next training run

Date: 2026-12-31
Starting source: plant-recon/release-0.3.3 at 0405db5239b1943b321ff8291c62f81e44758512.
App version remains 0.3.3 / 7. This patch is a review candidate, not a new APK or model.
Integration target: the existing 0.3.3 release source; reconcile into canonical main with the existing release work, never replace it with the older main copy.

## Report and source findings

The owner reports a PC screen receiving plant results, no visible ads, and a need for improved recognition.
EverydayRecognizer required both the independent organism gate and species head to agree before rejecting a confident non-target verdict. This allowed a species guess to override the gate. The candidate makes a unanimous non-target gate decisive and also rejects a non-plant species-head majority. Mixed deep scans retain valid botanical views; danger evidence is still calculated from every readable view.
This corrects decision logic, not the learned detector. A screen wrongly classified as botanical can still pass.

AdMob app/banner/interstitial IDs and SDK integration already exist in 0.3.3. No live ad serving was verified. A failed consent form was treated like refusal and prevented retry during that launch. The patch permits retry on the next foreground resume and logs consent, initialization, banner and interstitial failures under PlantReconAds. Logs do not contain photos or purchase payloads.
Use sample ads for developer device checks. Verify consent, validated internet and free ownership first, then banner delivery and the second successful online identification transition. Separately verify production AdMob app readiness, consent message configuration, ad-unit status and serving restrictions in the owner's account. A configured ID alone does not establish that ads serve.

## Next training run: required data and evaluation

1. Freeze and hash the exact 0.3.3 model, label map, catalog, training manifest and observer/split assignments before changing weights. Use the existing everyday 336-pixel architecture as the baseline. Keep private assets and evaluations out of public Git.
2. Expand rights-cleared non-plant training examples: monitors displaying text, code, games, blank desktops and UI; laptops, keyboards, phones, televisions, walls, furniture, fabric, food packaging, pets and hands. Include real camera photos at varied distances, glare, angle, brightness and blur. Green objects must be represented.
3. Label what is visible. A screen displaying an actual plant is a distinct plant-on-screen stratum; do not automatically label visible botanical content as non-plant. Keep paired screen and original pictures in the same split. Do not ingest the owner's photographs automatically.
4. Add diverse real plants, organs and seasonal views, especially common backyard taxa and known confusions. Keep severe-hazard and mushroom lookalikes in validation and independent holdout coverage. Catalog entries do not equal trained recognition coverage.
5. Split by source observation, observer and duplicate/near-duplicate groups. Keep train, validation and locked holdout separate. Train the non-target gate and species/non-plant head using train rows only; select rejection thresholds on validation only.
6. Compare old and new models on exactly the same independent holdout. Report non-plant false species answers by object/screen stratum, real-plant recall and top-1/top-3 results, uncertain answers, hazard misses, latency and full APK size. Include counts and uncertainty. Fail promotion if rejection improves by simply rejecting real plants or if severe-hazard protection regresses.
7. Test the exact exported quantized model through the Android photo path, offline, including Quick/Deep Scan and mixed plant/object views. Export parity and source/model/catalog checksums must match the built app.

## Evidence and open gates

Three new deterministic regression cases cover the contradictory non-target gate, non-plant majority and mixed botanical/object views. Existing tests still cover hazard evidence on rejected photos.
Focused GitHub CI runs engine tests, app unit tests and Android debug lint. Local execution is blocked: PowerShell terminates at startup with missing CPU instruction-set errors, and the alternative managed JavaScript runtime reports no usable CODEX_CLI_PATH.
No training run, accuracy gain, live ad delivery, signed APK or device acceptance is claimed by this change. Training requires the verified private model/data inputs and an execution environment. Record actual run IDs and metrics here before claiming completion.
