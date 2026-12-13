# Great People Portraits: Distinct, Era-Specific, Culture-Specific

**Status:** Plan for CEO review (13 Dec 2026). No runtime code changed yet.
**Art order:** [ART-WO-029](../../work-orders/art/ART-WO-029_GREAT_PEOPLE_PORTRAIT_LIBRARY.md) (Muse)
**Goal:** every Great Person (advisors, generals, governors, clergy, leaders) reads as one person; the portrait matches their culture and their era; two people serving one nation never share a face.

---

## 1. What is wrong today (audit of the live code)

The resolver is `web/src/ui/portrait_forge.js` (`forgedPortraitFor`). It is used by the council, governor banners, army headers and the commander sprites on the map (`ui/map_view.js`).

Audit method: for each of the 23 cultures in `CULTURE_NAMES` and each of the 8 eras, 400 generated people were run through the live resolver (script in this PR's description). Result: **184 culture/era combinations; 74 have one male face or none; 110 borrow art from another culture or era.**

Unique faces per culture and era (male / female; `*` = some people get art borrowed from another culture or era):

| culture | ancient | bronze | iron | medieval | renaissance | industrial | modern | future |
|---|---|---|---|---|---|---|---|---|
| nile | 15/2* | 15/2* | 15/2* | 3/6* | 2/5* | 1/1* | 1/2* | 5/2* |
| mesopotamian | 3/8* | 3/8* | 3/8* | 3/6* | 2/5* | 1/1* | 1/2* | 5/2* |
| levantine | 2/1 | 2/1 | 2/1 | 3/6* | 2/5* | 1/1* | 1/2* | 5/2* |
| anatolian | 2/8* | 2/8* | 2/8* | 2/6* | 2/5* | 1/1* | 1/2* | 5/2* |
| aegean | 4/1 | 4/1 | 4/1 | 2/6* | 2/5* | 1/1* | 1/2* | 1/2* |
| italic | 5/1 | 5/1 | 5/1 | 2/6* | 2/1 | 2/1* | 1/2* | 1/2* |
| iberian | 2/8* | 2/8* | 2/8* | 1/1 | 2/1 | 1/1 | 1/2* | 1/2* |
| berber | 2/2 | 2/2 | 2/2 | 2/6* | 2/5* | 1/1 | 1/1 | 5/2* |
| celtic | 2/2 | 2/2 | 2/2 | 3/1 | 1/1 | 2/1* | 2/2* | 2/2* |
| germanic | 2/1 | 2/1 | 2/1 | 5/1 | 1/1 | 2/1* | 2/2* | 2/2* |
| balkan | 2/8* | 2/8* | 2/8* | 2/6* | 2/5* | 2/1* | 1/2* | 1/2* |
| steppe | 15/1* | 15/1* | 15/1* | 1/2 | 2/5* | 1/1* | 1/2* | 1/2* |
| iranian | 3/8* | 3/8* | 3/8* | 3/6* | 2/5* | 1/1* | 1/1 | 5/2* |
| indic | 1/1 | 1/1 | 1/1 | 1/1 | 2/5* | 1/1 | 1/1 | 5/2* |
| sinitic | 1/1 | 1/1 | 1/1 | 1/6* | 1/1 | 1/1 | 1/1 | 2/2* |
| east_asian | 1/1 | 1/1 | 1/1 | 1/1 | 2/1 | 1/1* | 1/1 | 2/1 |
| austronesian | 2/8* | 2/8* | 2/8* | 2/6* | 2/5* | 1/1 | 1/1 | 1/1 |
| bantu | 1/1 | 1/1 | 1/1 | 3/6* | 2/5* | 1/1 | 1/2* | 1/1 |
| mesoamerican | 15/8* | 15/8* | 15/8* | 17/6* | 11/5* | 12/1* | 8/2* | 5/2* |
| andean | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 |
| american | 15/8* | 15/8* | 15/8* | 17/6* | 11/5* | 12/1* | 8/2* | 5/2* |
| arctic | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | 8/1* | 5/1* |
| oceanian | 2/8* | 2/8* | 2/8* | 2/6* | 2/5* | 1/1 | 1/1 | 1/1 |

High numbers with `*` are not good news: they mean the pool ran dry and the resolver filled it from *every* culture's art for that period.

### Root causes

1. **Pools are tiny.** Many culture/era slots hold one face. A late-game nation can have 40+ people serving (24 governors, 20 generals, council, clergy), so every male Andean, Arctic, Indic or Sinitic person in that era is the same painting.
2. **Cross-culture and cross-era borrowing.** When a slot is empty for a presentation, `PERIOD_ART` pulls any painting tagged for that period, from any culture. Mesoamerican and North American nations have **no** own art at all; they always get borrowed faces.
3. **Three eras share one pool.** Ancient, Bronze and Iron all resolve to `early`, so a Bronze Age scribe and an Iron Age legate wear the same clothes.
4. **Era tags are loose.** Some paintings sit in more than one period list (for example `woodland_11` in both medieval and renaissance; `arctic_05` in industrial and modern), and some Phase 10.4 fills are reused across neighbouring eras.
5. **Legends ignore era.** A legendary candidate is drawn from the culture's whole `people` list with no era check (`sim/great_people.js`, `addCandidate`). The Nile list runs from Imhotep to Sameera Moussa, so an Ancient Egypt can recruit a 20th-century physicist, and a 3,000-year-old pharaoh can show up in the Modern era. This is the main source of "later-era faces in early eras".
6. **Only 16 of 1,170 historical figures have a portrait.** Every other legend (Julius Caesar, Hannibal, Saladin...) gets the same generic face as an ordinary clerk of that culture.
7. **Fake variants.** Eight hue/sepia/mirror filters are applied and counted as "128 identities per culture". They do not change who the person looks like; they just make the same face look slightly off.
8. **No memory of who has which face.** The face is a hash of the person's ID, so two living people of one nation can and do land on the same face even when another face is free.

---

## 2. How comparable games solve it

| Game | Approach | What we take from it |
|---|---|---|
| **Civilization VI** | Every Great Person is a named historical figure with their own portrait, and each era has its own pool of Great People, so figures only appear in their own era. | Era-gate legends; give recruited legends their own painting, starting with the most common ones. |
| **Crusader Kings II** | 2D layered portraits: face parts, hair and beard, plus clothing and headgear chosen by the character's "graphical culture" and rank. Thousands of distinct faces from a few hundred layers. ([Dev Diary 7: Character Portraits](https://forum.paradoxplaza.com/forum/threads/crusader-kings-ii-dev-diary-7-character-portraits-and-modding.530197/page-7)) | Clothing by culture and era is a separate layer from the face. Good model for a later pilot (Phase 3). |
| **Crusader Kings III** | 3D faces from inherited "genes", clothing sets per culture and era, characters age visibly. ([Dev Diary 34](https://forum.paradoxplaza.com/forum/threads/ck3-dev-diary-34-its-all-about-appearances.1406933/page-4)) | Age bands (young, prime, elder) make a long career read as one person growing old. |
| **Old World** | Generated characters with nation-specific dress who visibly age; a 2024 update interpolates portraits between ages. ([Game Developer](https://www.gamedeveloper.com/press-release/old-world-s-latest-update-increases-character-immersion)) | Nation-specific costume matters more to "which culture is this?" than the face does. |
| **Victoria 3** | Character portraits change clothing with culture and with the period's fashion as the game moves through the century. ([Dev Diary 53: Characters](https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-53-characters)) | A person recruited in one era keeps their look; new recruits wear the new era's dress. |
| **Humankind** | The player avatar's clothing follows the culture chosen each era. ([Amplitude community](https://community.amplitude-studios.com/amplitude-studios/humankind/ideas/3346-transcending-culture-should-also-grant-personas-historical-accurate-clothing)) | Players notice immediately when dress does not match era. |
| **Hearts of Iron IV / Europa Universalis IV** | Hand-painted portraits for important named leaders, generic pools per "graphical culture" for everyone else. | Exactly our two-tier model: named paintings for legends, culture pools for generated people. Their weakness (repeats in big pools) is what the allocator below fixes. |

**Takeaway:** the games that avoid duplicates either (a) name and paint every Great Person (Civ), or (b) composite faces from layers (CK, Old World). Hand-painted generic pools (HOI4, EU4) only work when paired with an allocator and enough faces per slot. We are a painted 2D game on a 100 MB budget, so the plan is: a painted pool sized to the slots, a uniqueness allocator, era-gated legends with their own paintings, and a layered pilot to decide whether to go further.

---

## 3. The plan

### Visual era bands (7)

| Band | Game eras | Dates (rough) |
|---|---|---|
| antiquity | ancient, bronze | to c. 1200 BCE |
| classical | iron | c. 1200 BCE to 500 CE |
| medieval | medieval | c. 500 to 1450 |
| renaissance | renaissance | c. 1450 to 1750 |
| industrial | industrial | c. 1750 to 1914 |
| modern | modern | 1914 to today |
| future | future | near future |

Iron is split from Ancient/Bronze because Classical dress (toga, chiton, Han hanfu, Mauryan dress) is the most recognisable look in the game.

### Phase 1: Engineering fixes (no new art needed, Claude)

1. **Portrait manifest.** `web/src/data/portrait_manifest.json` replaces the hard-coded `P`, `PERIOD_ART`, `FEMININE_ART` and `NAMED_PORTRAITS` tables. Each entry: `id, file, culture, band, presentation, age (young/prime/elder), named (figure name or null), reviewed (true/false)`. Art review edits data, not code.
2. **Strict fallback, no cross-culture borrowing.** Order: exact culture + band, then same culture in an adjacent *earlier* band only if marked `transitional`, then a named sibling culture in the same band (`aegean↔italic`, `celtic↔germanic`, `sinitic↔east_asian`, `mesoamerican↔andean`, and so on, a short reviewed table), then a neutral silhouette in a culture-coloured frame. Never a later-era painting in an earlier era, never an unrelated culture. Every fallback is logged in a dev QA counter.
3. **Uniqueness allocator.** At recruitment the person gets a stored `portraitId`. The choice: the least-used face among that nation's *living* people, then least-used among all nations the player can see, tie-break by seed. Two living people of one nation never share a face while the slot has a free one. Old saves get a `portraitId` on load (deterministic, no save break).
4. **Remove the hue/mirror filter variants.** They do not create identity and they dirty the art. The plate styling for units, techs and buildings (`uniquePlateStyle`) is untouched.
5. **Era-gated legends.** New `data/figure_eras.js`: home band for each of the 1,170 historical figures. Seed it from the roster (661 names inherit their nation's era) and the chronological `people` lists in `cultures.js`; hand-check the rest. A legend can be offered when the nation is in the figure's band or one band later. (See decision below.)
6. **Legends render as themselves.** A legend with a painting shows it. A legend without one uses a generic face from *their own* culture and home band (not the nation's current era), and keeps the existing gold `.gp-frame.leg` frame so it still reads as special.
7. **Tests and a contact sheet.** `tests/portrait_coverage.test.mjs` fails if any culture/band slot is below target or any fallback crosses cultures; a second test recruits 60 people per nation and checks no duplicate faces among the living while the pool allows. `tools/portrait_contact_sheet.mjs` renders one PNG per culture showing all seven bands, for Muse and Grok to review side by side.

Phase 1 alone fixes the "later era in older ones" problem (items 2, 5, 6), and cuts duplicates to the minimum the current art allows. It cannot fix one-face slots; that needs art.

### Phase 2: Art (Muse, ART-WO-029)

- **Generic library:** 6 male + 2 female faces per culture per band (23 × 7 × 8 = 1,288 slots). About 300 existing paintings are KEEP candidates; **about 986 new portraits** are needed (741 male, 245 female). Exact per-slot counts and dress cues: `ART-WO-029_generic_slots.csv`.
- **Named legends, batch 1:** the signature figure of each roster nation (the first listed Great Person): **323 new paintings**. Batch 2 (the other 338 roster figures) follows only after batch 1 passes review and size checks. Full list: `ART-WO-029_named_legends.csv`.
- **Age variety inside each slot:** of the 6 male faces, 2 young, 3 prime, 1 elder; the female pair one younger, one older. This alone separates faces a lot on small phone screens.
- **Ship sizes:** masters at 768×1024; in-game WebP at 192×256 for generic (about 8 KB) and 256×341 for named (about 14 KB). Budget: **at most 14 MB** for all portraits shipped, measured before merge. Old portraits that are replaced are removed from the build.

### Phase 3: Layered portraits (recommended to pilot before Phase 2 Part A; see ART-WO-029 Part 0)

A CK2-style pilot on one culture (Italic) across all seven bands: about 12 painted heads, 8 hair/beard layers with grey variants, and 4 role costumes per band (council, general, clergy, scholar). If it holds the painted look at phone size, it gives effectively unlimited distinct faces at a fraction of the bytes, and lets portraits age during a career. If it does not, we keep the painted pools. Decide after seeing the pilot.

### How we know it worked

- Coverage test green: every culture/band slot at 6 + 2, zero cross-culture fallbacks.
- Duplicate test green: no shared face among a nation's living people in a 300-turn AI campaign while pools allow.
- Era test: no legend offered more than one band after their home band; no portrait from a later band than the person's own.
- Visual QA: Grok reviews contact sheets per culture; CEO spot-checks five nations on a phone.
- APK still under 100 MB.

---

## 4. Decision needed

Legends era gate. Recommended: a legend is offered only in their own band or the band after it. Alternatives: no gate (today's behaviour), or own band only (strictest). This is a gameplay change, so it waits for the CEO's choice; everything else in Phase 1 can start now.
