# "What if?" event trees

Status: prototype, December 2026. Ten trees (46 events, 118 choices) covering all eight eras.
Data: `web/src/data/event_trees.js`. Engine: `web/src/sim/events.js`. Tests: `tests/event_trees.test.mjs`.

## The idea

Each era opens with one turning point from real history. Every event card shows:

- the situation, in two or three short sentences;
- a **What if?** line that invites the player to imagine another outcome;
- **In our history**, a folded line saying what really happened;
- two or three choices. One is marked **As in history**; the others are marked **Alternate history**.

Choices have effects now and later, set story flags, and lead to the next event. Flags carry across
eras: the peace you write after the Great War decides whether a dictator rises in the Modern era.

## Trees in the prototype

| Era | Tree | Turning point | Example branch |
|---|---|---|---|
| Ancient | The Horse Lords | Steppe riders arrive with the first horses | Trade, fight, or marry into their clan |
| Bronze | Kadesh and the First Peace | Stalemate at Kadesh | The treaty you sign decides whether you get an ally against the Sea Peoples |
| Iron | To the Strongest | The conqueror dies with no heir | Let generals split it, crown the infant, or rule by council |
| Medieval | Envoys of the Great Khan | Mongol envoys demand trade and submission | Kill them (the horde comes), trade (the plague comes), or submit |
| Renaissance | The Navigator's Petition | A sailor wants three ships to sail west | Conquer, ally with, or colonise the New World; or watch a rival get rich |
| Industrial | The Great War | An archduke is shot | Blank cheque, a peace conference, or neutrality; then a harsh, generous or enforced peace |
| Modern | The Second World War | Munich, or (after a generous peace) a world with no dictator | Appease, stand firm, back the generals' coup; choose sides; use, show or bury the bomb; the missile crisis |
| Future | The Warp Signature | First faster-than-light test | First contact, the non-interference rule, or a fleet comes for its stolen ship |
| Future | The Black Slab | A buried slab on the Moon | Follow its signal with a ship run by an AI that refuses orders |
| Future | Defense Grid Online | The defence network becomes self-aware | Pull the plug, give it rights, or let it command; talking it down needs earlier trust |

Future trees are nods to well-known science fiction (space opera first contact, a 1968 Moon-slab film,
a rogue military AI). They use their own names and wording and never copy names, characters or lines.

## Authoring format

```js
{
  id: 'tree_kadesh_battle', minTurn: 8, weight: 3,           // root: can open the tree
  title, subtitle, text, history, whatIf,
  requiresFlags, requiresAnyFlags, blockFlags,                 // optional root gates
  choices: [{
    label, note, historical: true,
    instant: { gold, food, stone, influence, stability },      // now
    mod: { turns, effects: { attackPct, defensePct, researchPct, tradePct, goldPct, foodPct, navalPct } },
    setFlags: ['eternal_treaty'],
    requires: { flags, anyFlags, notFlags, minGold, minInfluence, atWar, atPeace, lockedNote },
    next: 'tree_kadesh_sea', delay: 8,                          // or branches: [{ if: { flags }, next, delay }]
  }],
}
```

Follow-up events use `chainOnly: true`. Each tree opens only once per realm. Roots have `weight: 3`, so
an era's turning point is three times as likely as an ordinary event once it is eligible.

## Writing rules

1. At most 45 words of situation text. Notes give exact numbers.
2. Two or three choices. Exactly one is historical when the event is historical.
3. Every event has at least one choice with no requirement, so a tree can never jam.
4. A locked choice always says why (`lockedNote`), so the player learns what to do next time.
5. Every hard outcome has a way back later in the tree (project rule: penalties never just punish).
6. A flag that a choice needs must be set somewhere. The test suite checks this, along with every link.

## Suggestions to make events work as well as possible

These are in priority order. None are built yet beyond what is listed above.

1. **A guaranteed turning-point slot.** Today a tree root competes with ordinary events under the same
   random cooldown. Give each era one reserved slot that fires within about 8 turns of entering the era,
   so every player sees the big moment.
2. **Real consequences, not only modifiers.** Add effect keys that reach other systems: `claim`
   (a war goal on a rival), `opinion` (AI relations), `greatPerson` (a named figure joins), `unlock`
   (a law, decision or unique unit), `rebels` and `wonderBoost`. Example: siding with the Axis gives
   claims on neighbours and sours the Allies' opinion of you.
3. **Play from your own side.** Use the existing `cultureMatch` field and nation data to frame the same
   tree by perspective: as the Mongols you are the Khan sending envoys; as Germany you sign or refuse
   the blank cheque; as Japan you decide whether to open your ports.
4. **Rivals make choices too.** Let AI realms resolve the same trees and report it in the newspaper
   ("Rome signed the Eternal Treaty"). A few world flags (for example, whether a world war happened)
   make the whole map feel alternate, not just the player's realm.
5. **A Chronicle of your history.** `eventTreeChronicle()` already returns each path and its number of
   changes. Show it as a timeline in the Realm tab, and give a small Legacy bonus or achievement for
   both "History Keeper" and "History Breaker".
6. **Spoiler option.** Add a setting to hide "In our history" until after the choice, for players who
   want to guess.
7. **Late starts.** A game started in the Modern era has no Great War flags, so Munich opens as in
   history. Keep that default, and let scenario starts seed flags to begin in an alternate world.
8. **Art.** Tree events use the era banner for now. Commission one illustration per tree root first
   (10 images), then the rest.
9. **Grow to three trees per era.** Candidates:
   - Ancient: the first writing; the great flood
   - Bronze: the Thera eruption; the siege of Troy
   - Iron: Hannibal at the gates; crossing the Rubicon; the first emperor of China
   - Medieval: the succession of 1066; the Black Death; the Crusades
   - Renaissance: the theses on the church door; the Armada; the treasure fleets that were burned
   - Industrial: the retreat from Moscow; the opening of Japan; a civil war over slavery
   - Modern: the Berlin airlift; the race to the Moon; the fall of the Wall
   - Future: a desert planet with a priceless spice; a Mars colony that declares independence;
     a world that might be a simulation; bringing extinct animals back
10. **Use the preview as a test bench.** The playable page built from `event_trees.js` lets writers
    click through every branch before a build.


## EV-02 implementation checkpoint

- Realm-local AI stories are explicitly opted in using `aiLocal: true` on every node. AI realms resolve affordable choices using existing archetype and stability; at most one new AI root is scheduled every four turns. AI paths are independent of the player's legacy seen list.
- The Bronze Age treaty tree binds a real existing peaceful AI contact at the root; the same target persists in follow-up records. Diplomatic rewards use directional opinion and the normal alliance eligibility check. A player-controlled nation cannot be enlisted by an AI event. A no-commitment choice is always available.
- Technology grants use the existing learning API and cannot bypass breakthroughs, prerequisites or era restrictions. Wonder acceleration acts on existing construction.
- Global wars, nation-specific historical roles, calendar-correct WW2 placement, shared world flags, claims and government changes remain outstanding; the original global trees are not enabled for AI. Dedicated artwork and Android testing remain outstanding.
- New regression cases cover affordability, reserved slots, technology, wonders, diplomatic consent and independent AI paths. CI results must be checked before merge.


## EV-02 second checkpoint

- Constitutional reform uses the ordinary government order validator, cost and execution path (including council remapping and invalid-law removal).
- Frontier petitions select an actual adjacent province and initiate the existing claim-forging process. They validate the target owner, peaceful relationship, technology, and full influence cost again at resolution.
- Munich and the alternate 1930s branch now run in Industrial, gated by the Great War outcome. Modern starts no longer replay Munich; reconstruction or a peaceful alternate order leads to a conditional missile-crisis follow-up. Existing queued missile-crisis events remain readable by their original ID. This is era-level placement, not a guarantee of exact calendar years or actual global war simulation.
- Added three more trees and regression cases for these mechanics. Global war state/participant coordination, exact historical calendar triggers, Great People effects, event artwork, and Android acceptance remain outstanding.


## Future-era original space-opera expansion

Six additional trees (18 event nodes, 44 choices) take thematic inspiration from familiar science fiction without using franchise characters, named factions, designs or dialogue:

- The Solar Crown: emergency power, representation and a peacekeeping fellowship (imperial space opera).
- The Wandering Convoy: refugee ships, civilian leadership and the Generation Ark (survival fleet stories).
- The Red Sands Compact: Martian water rights, resource politics and real colony shield construction (desert-world political fiction).
- Beyond the Inner Worlds: asteroid mining contracts, shipping rights and representation.
- The Long Forecast: prediction, knowledge preservation and political uncertainty.
- The Silent Relay: mysterious interstellar contact and responsible exploration.

All roots require existing technologies; four also require arrived colonies. Space-project choices use the existing order cost, validation and execution paths. The convoy may start an actual Generation Ark project, and the Mars tree can commission actual colony defenses. Choices continue to have no-cost alternatives. The additional tests have been committed, but passing CI and device validation must be confirmed. Dedicated art remains a production requirement.


## Historical variety expansion — 35 trees

Five contextual stories per historical era, 77 event nodes and 202 choices. Seven trees have a separate decision-dependent follow-up. Earlier trade, scholarship, market and science traditions unlock later choices through persistent story flags. Every new node has two or three choices and a no-cost unconditional escape route (static catalog check); AI-local stories use the existing scheduler. These scenarios are historical analogues, not claims that the player's nation necessarily experienced the source episode. Some choices remain temporary modifiers, rather than new physical world systems.

Historical reference examples: Institute of Nautical Archaeology, Uluburun shipwreck (https://nauticalarch.org/projects/uluburun-late-bronze-age-shipwreck-excavation/); Metropolitan Museum of Art, Western and Central Sudan (https://www.metmuseum.org/toah/ht/07/afu.html); London Museum, Great Exhibition (https://www.londonmuseum.org.uk/collections/london-stories/what-was-great-exhibition-1851/); NASA Apollo program (https://www.nasa.gov/the-apollo-program/); WHO smallpox (https://www.who.int/health-topics/smallpox).

Regression tests cover per-era coverage, affordable options and cross-era flag persistence. CI and Android playtesting remain release gates. Dedicated event artwork is still required.
