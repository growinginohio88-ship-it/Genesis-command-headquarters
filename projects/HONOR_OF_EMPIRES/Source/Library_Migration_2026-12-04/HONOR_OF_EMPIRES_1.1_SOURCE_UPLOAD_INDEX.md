# Honor of Empires 1.1 — Gemini Source Review Upload Index

This source delivery is split into seven Markdown documents. Each document is kept below approximately 300 KB to avoid platform truncation. Attach all seven documents to the same Gemini conversation/message if the platform permits; otherwise send them in two consecutive messages.

## Required reading order

1. `Honor_of_Empires_1.1_Gemini_Sim_1.md`
2. `Honor_of_Empires_1.1_Gemini_Sim_2.md`
3. `Honor_of_Empires_1.1_Gemini_Data_1.md`
4. `Honor_of_Empires_1.1_Gemini_Data_2.md`
5. `Honor_of_Empires_1.1_Gemini_UI_1.md`
6. `Honor_of_Empires_1.1_Gemini_UI_2.md`
7. `Honor_of_Empires_1.1_Gemini_UI_3.md`

## Coverage

- Simulation/Core: all JavaScript files from `src/core/` and `src/sim/`.
- Data: all JavaScript files from `src/data/`, except the four large raw geometry datasets listed below.
- UI: all JavaScript and CSS files from `src/ui/`, including the complete `game_ui.js`.

## Deliberately excluded

To prevent large geometry payloads from overwhelming the review, these files are excluded from the source text delivery:

- `src/data/map_data.js`
- `src/data/roads.js`
- `src/data/sea_zones.js`
- `src/data/rivers.js`

The previous `index.html` and `index.review.html` are also excluded. They contain large inline base64 hero images and were the reason the earlier all-in-one export was truncated. Do not treat these exclusions as missing implementation; mark them **not reviewed / source not supplied** and request them only if a finding cannot be resolved without them.

## Instructions for the audit

Review the complete supplied source across the entire game, not just one subsystem. Do not guess about files that were not supplied. Identify concrete evidence by exact file path and function, explain impact and reproduction where possible, and propose practical fixes, questions, and new ideas. Keep the four review dimensions separate:

- ART
- QUALITY
- QUANTITY
- FUNCTIONALITY

This is an independent production-readiness audit only. Do not edit, implement, commit, or merge code. Return the full 17-section audit requested in the original assignment, including severity, confidence, evidence, recommended solution, dependencies, and CEO decisions.