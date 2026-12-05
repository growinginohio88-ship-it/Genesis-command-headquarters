# ART-WO-028 — Event illustration integration

2026-12-05 | Beta readiness branch

All eleven delivered WebP runtime files are added in `honor-of-empires/web/src/assets/events/`. They are original, independently verified 800×450 RGB WebP images, each below 150,000 bytes. Combined runtime payload: 778,874 bytes. Original 44 historical event images are retained unchanged. The event resolver now selects the dedicated filename for every registered event (55 total), retaining era-banner fallback for unknown IDs. Tests enforce direct per-event routing, 55 unique paths, eleven distinct chain hashes and the 150 KB limit.

The delivered PNG masters and contact sheet are intentionally excluded from the game runtime; preserve the original delivery ZIP separately. The petition master was approved at 1920×1280 with a center crop for runtime, while the other ten masters are 1920×1080. A physical Android visual check remains outstanding.

## Verified runtime Git blob IDs

- `chain_debt_crisis.webp`: `85073d7970c53d63131908abdcd0f20406a47652`
- `chain_debt_settlement.webp`: `26b080bcb91940f2078b49294f428c052f99a59a`
- `chain_faith_council.webp`: `e06e2c9beeb5617e7b9e56f5f25c7a0a260fd9e5`
- `chain_faith_dispute.webp`: `0fcf0dd4217bbfddf51502c6c63f52dd2971c833`
- `chain_spy_scandal.webp`: `f3db25ad55bc74edf9bb954c821a53d7e2aa5c46`
- `chain_spy_trial.webp`: `4ec93fc99da67a61404aaf696822cd724e41fde3`
- `chain_unrest_defiance.webp`: `b9b81816050e3d7d51c7862e6cd282b215d891ac`
- `chain_unrest_petition.webp`: `36804c6c197900709fb4301e165941474c9f78ab`
- `chain_unrest_reform.webp`: `e3ee4f57563a146689f752e85b34114f8881c01d`
- `chain_wonder_rivalry.webp`: `c0ea68c9788e4c3242ac0a9d3ce459ec5fd46b2f`
- `chain_wonder_workers.webp`: `4abcf4acc0edf98260b6c92dbeb1ae22838092e9`
