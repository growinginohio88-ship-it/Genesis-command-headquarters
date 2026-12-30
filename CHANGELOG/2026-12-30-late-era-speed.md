# Honor of Empires 1.1 — late-era speed (30 December 2026)

Start commit: `4909a1e7f7286d6defb6ddced5d93b4f03c7f09a`, on top of pull requests 248 to 252 and 254. Version stays 1.1; the build number rises with the build.

- Dragging and zooming (`ui/map_view.js`): where painting the whole map is too slow for the device, the finished picture slides and grows with the finger and is painted again only when its edge would show, the zoom has changed much, or the hand rests. A quick device paints every frame as before. While the picture slides, map effects stand still.
- National borders: only the stretch in view is outlined, and only lands on a border are clipped to. This was the main reason the later ages painted slower than the Ancient age.
- Marching armies and new plans no longer force a full painting every frame on a slow device; they move in fewer, larger steps there.
- Turns: what a set of buildings or towns does together, and how many technologies of an age are known, are added up once and kept. No result changes.
- Measured on a computer without a graphics card at 800×360, dragging the map: Modern 5 to 6 pictures a second before, about 40 now; Future about 40 now. The turn calculation took 390 ms before and 356 ms now (Modern), 490 and 448 ms (Future). These are not phone figures.
- 14 turns played with the old and the new code from the same start in the Ancient, Industrial, Modern and Future ages end in the same state.
- Tests: new `tests/late_era_speed.test.mjs` (8 pass); 128 of 129 related test files pass, and `painted_people` fails without this change as well. The phone-sized browser acceptance and the opening flow at nine screen sizes pass. The slid and the freshly painted map were compared in Chrome when moved and tilted.
- Not tested: a physical phone (Samsung Galaxy S21 FE).
