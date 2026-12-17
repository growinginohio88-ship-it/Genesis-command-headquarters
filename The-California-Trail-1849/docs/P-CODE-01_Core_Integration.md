# P-CODE-01 — Core integration and party balance
Status: source complete; CEO authorized. v0.7.3. Base v0.7.1.

## Implemented
Solo encounter eligibility and second-person narration, nearby traveler encounter gating, true scouting reports for event choices, group-aware automatic water replenishment, independent partial group food and water consumption, repeat departure rejection, null action guard, cargo abandonment regression, and contextual mentor warnings for shortages, group health, repairs and deadlines. Existing layout and approved slice preserved.

## Evidence
100 regression runs (99 arrived); 1175 seeded balance runs (1171 arrived; 0 stalled). Party friends: 25/25 arrived, 0 character losses; Party alone: 25/25 arrived, 0 character losses; Party pair: 25/25 arrived, 0 character losses; Party married: 25/25 arrived, 0 character losses; Party expecting: 25/25 arrived, 0 character losses; Party family: 25/25 arrived, 0 character losses; Party wagon-train: 24/25 arrived, 5 character losses. Targeted source tests and simulated UI passed. No APK build.


## P-CODE-01 — v0.7.3 source closeout
Completed the core integration work order. Solo and named-companion event eligibility; group-aware supply and mentor guidance; independent group resource consumption; context-specific narration; live scouting reports; duplicate departure protection; contract cargo capacity and deadline handling; paid encounter capacity and actual Reed food/cash accounting; group-aware automatic travel stop; save metadata validation; no-op commands no longer overwrite backup; corrupt-primary and interrupted-crossing recovery tested. Fixed savings ambition so failure cannot qualify as a successful finish. Earlier CT-004 mechanics retained.

Evidence: 100 regression journeys (99 arrived), 1385 seeded balance journeys (1369 arrived; 385 journeys across seven starting-party modes and three challenge levels), 100 goal-directed complete Normal journeys (20/20 per ambition, all five goals reached), and 15 prepared Hard wagon-train journeys (14 arrived). Total 1600 full journeys, 1582 arrivals, 0 stalls; plus 25 deliberate neglect failures, 115 event-choice paths, 22 blocked prerequisites and mock UI. Prepared Hard wagon-train losses remain possible and Normal can be forgiving; these are documented human playtest calibration items, not claims of perfected balance. No device, historical specialist or visual approval. No build authorized. P-CODE-02 remains unassigned.
