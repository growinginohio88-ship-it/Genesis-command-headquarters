# Gemini Art Production Handoff — Batch 01
## ART-WO-012: Event, Newspaper & Notification Illustrations

**Issued:** 2026-12-02  
**Assigned producer:** Gemini  
**Creative direction / package review:** Muse  
**Independent visual QA:** Grok  
**Art integration and runtime mapping:** ChatGPT only  
**Final approval:** Genesis Entertainment CEO  
**Project:** Honor of Empires 1.1  
**Priority:** P1 — confirmed runtime art gap  
**Batch:** 01 of the remaining art-production work

---

## 1. Assignment

Create **12 separate, finished event illustrations** for the Honor of Empires newspaper lead cards and event modal. These are individual image assets, not a single collage or a contact sheet.

This is the first approved production batch because the current game has 44 stable historical event IDs but no dedicated category-specific still-image library. The event modal and newspaper lead card currently reuse the current era banner. This batch fills that verified gap with reusable category illustrations.

### Exact scope

Produce exactly these 12 illustrations:

1. Founding and settlement
2. Exploration and discovery
3. Trade and prosperity
4. Diplomacy and treaty
5. Rebellion and civil unrest
6. Plague and epidemic
7. Natural disaster
8. Siege and battlefield
9. Naval conflict
10. Great wonder completed
11. Religious/cultural milestone
12. Space-age breakthrough

Do not add extra concepts, alternate versions, title cards, UI screens, or decorative filler. Do not create one image containing multiple categories. Each numbered item must be its own independent image file.

---

## 2. Game and visual context

Honor of Empires is a premium, single-player historical grand-strategy game spanning eight eras: Ancient, Bronze, Iron, Medieval, Renaissance, Industrial, Modern, and Future. The game presents events through a newspaper/chronicle interface. Artwork must support the story at a glance without overpowering the text.

### Governing style

Use the established **Ancient Historical Realism** direction:

- Premium painterly historical realism; believable anatomy, clothing, architecture, weapons, ships, tools, and materials.
- Cinematic but grounded compositions with one clear focal point and a readable narrative.
- Warm, restrained upper-left lighting; detailed cool shadows, never crushed to pure black.
- Natural material textures and controlled brushwork. Avoid photographic noise and plastic/CGI surfaces.
- Restrained palette: deep navy `#0F1E33`, storm blue `#2E4A6B`, aged gold `#C9A227`, bronze `#8C6A3F`, stone gray `#8A8D91`, parchment `#E8DCC3`, ivory `#F2EAD8`, earth brown `#6B4F2E`, natural green `#4A6741`, subdued red `#8E3B2F`.
- Strong foreground/midground/background separation and crop-safe composition for a horizontal newspaper card on a phone.
- Visual quality should feel like a serious historical strategy game, not a generic mobile game.

### Hard exclusions

- No fantasy creatures, magic, supernatural effects, or invented technology outside the Future category.
- No neon cyberpunk, cyan/green glow, excessive bloom, lens flare, holographic UI, glowing outlines, or energy beams.
- No cartoon, anime, toy-like 3D, generic mobile-war-game look, or exaggerated heroic proportions.
- No embedded words, letters, captions, numbers, flags with unreadable pseudo-text, UI panels, frames, borders, watermarks, or logos.
- No modern objects in historical scenes unless the subject is specifically the Future category.
- Do not portray any one modern nation, religion, ethnicity, or culture as the default for all eras. Keep scenes broadly reusable and historically respectful.
- Do not present speculative historical details as certain. Favor broadly plausible visual storytelling.

---

## 3. Technical delivery specification

For each of the 12 assets:

| Property | Requirement |
|---|---|
| Master | PNG, 16:9, 1536×864 preferred; 1024×576 minimum |
| Runtime derivative | WebP, 768×432 preferred; 640×360 acceptable if visual quality remains high |
| Color | sRGB |
| Alpha | Opaque scene; no transparency required |
| Composition | Single scene, one focal story, crop-safe |
| Filename | Exact filename listed below |
| File count | One master + one runtime derivative per category |

### Required package structure

```
ART-WO-012_Gemini_Batch-01/
  masters/
    event_founding_settlement.png
    event_exploration_discovery.png
    event_trade_prosperity.png
    event_diplomacy_treaty.png
    event_rebellion_unrest.png
    event_plague_epidemic.png
    event_natural_disaster.png
    event_siege_battlefield.png
    event_naval_conflict.png
    event_great_wonder.png
    event_religious_cultural.png
    event_space_breakthrough.png
  game/
    [same 12 filenames, .webp]
  previews/
    contact_sheet.jpg
  manifest.csv
  QA_REPORT.md
  README.md
```

The contact sheet is for review only; it does not replace the 12 individual image files.

### Manifest columns

Include: `asset_id`, `filename`, `category`, `era_scope`, `culture_scope`, `master_filename`, `runtime_filename`, `master_width`, `master_height`, `runtime_width`, `runtime_height`, `format`, `alpha`, `intended_use`, `status`, `notes`.

Use stable IDs `evt_art_001` through `evt_art_012` in the order below. These are art-library IDs only; do not replace or invent the game's existing `evt_*` event IDs. The final event-ID-to-category mapping is owned by ChatGPT.

---

## 4. Individual image briefs

Each brief below is the creative target for one independent image. Treat it as a generation brief, not as a rigid requirement to include every listed detail. Prioritize clarity, historical plausibility, and a strong central story.

### 01 — Founding and settlement
**Asset ID:** `evt_art_001`  
**Filename:** `event_founding_settlement`

Depict the establishment of a new early settlement: a small group of people working together to raise the first timber-and-thatch structures beside a river or fertile plain. Show purposeful human activity—carrying timber, preparing ground, tending a small fire, or marking the settlement boundary. The scene should communicate beginnings, cooperation, and permanence. Use broadly ancient, culturally neutral materials and architecture; do not make it specifically Roman, medieval, or modern. Keep the settlement modest rather than a fully developed city.

### 02 — Exploration and discovery
**Asset ID:** `evt_art_002`  
**Filename:** `event_exploration_discovery`

Depict a small expedition reaching an unfamiliar coastline, mountain pass, river valley, or distant landscape. A foreground explorer or scout studies the newly revealed terrain while companions and pack animals or a period-appropriate vessel establish the expedition. The landscape should feel expansive and unknown without fantasy elements. The image should communicate discovery and the opening of new routes, not conquest or battle. Keep the central figures readable at small size.

### 03 — Trade and prosperity
**Asset ID:** `evt_art_003`  
**Filename:** `event_trade_prosperity`

Depict a thriving historical marketplace or trade exchange: merchants negotiating, goods being weighed, baskets, textiles, pottery, grain, tools, and pack animals or a dockside trade setting. Show prosperity through abundance, active exchange, and orderly commerce—not piles of treasure or exaggerated gold. Use a broadly reusable historical setting that does not lock the image to one named civilization. The focal interaction should be obvious at newspaper-card scale.

### 04 — Diplomacy and treaty
**Asset ID:** `evt_art_004`  
**Filename:** `event_diplomacy_treaty`

Depict two delegations meeting to conclude a treaty in a dignified hall, pavilion, or neutral meeting space. Show leaders or envoys exchanging a sealed document, clasping hands, or placing hands on a treaty table. Convey mutual recognition, solemnity, and political consequence. Do not use modern suits, flags with text, or a culturally specific palace that would make the image unsuitable for reuse across eras. Avoid making the scene look like a wedding or religious ceremony.

### 05 — Rebellion and civil unrest
**Asset ID:** `evt_art_005`  
**Filename:** `event_rebellion_unrest`

Depict a tense moment of civil unrest in a historical town square: a crowd of citizens gathered around a public building, a few demonstrators raising hands or banners without readable symbols, and guards holding a defensive line. Communicate unrest, pressure, and political instability without glorifying indiscriminate violence. No graphic injuries, executions, or gore. Use restrained subdued red accents only if they naturally fit the scene.

### 06 — Plague and epidemic
**Asset ID:** `evt_art_006`  
**Filename:** `event_plague_epidemic`

Depict a historical epidemic through a quiet, human-centered scene: a healer or caregiver attending to a sick person in a modest interior or courtyard, with another figure offering water or assistance. A restrained suggestion of a strained community may appear in the background. The mood should be serious and compassionate, not sensational or grotesque. No piles of bodies, graphic disease, horror imagery, or modern medical equipment. Avoid making a specific real-world disease claim.

### 07 — Natural disaster
**Asset ID:** `evt_art_007`  
**Filename:** `event_natural_disaster`

Depict a powerful natural event affecting a settlement or landscape—choose one clear event such as a flood, earthquake, wildfire, or volcanic ashfall. Show the environment and human response together: damaged structures or rising water in the middle distance, people moving to safety in the foreground. Keep the scene dramatic but readable and physically plausible. Do not combine multiple unrelated disasters into one image. No fantasy lightning, apocalyptic beams, or exaggerated destruction.

### 08 — Siege and battlefield
**Asset ID:** `evt_art_008`  
**Filename:** `event_siege_battlefield`

Depict a grounded historical siege or battlefield moment: defenders on a city wall, attackers approaching with period-appropriate shields and siege equipment, or commanders surveying the field after a clash. Choose one coherent time period-neutral composition using broadly ancient/medieval equipment that can serve many historical events. Avoid a specific famous battle, recognizable historical leader, or anachronistic mixed equipment. No gore or graphic casualties. The image should communicate military crisis, not fantasy spectacle.

### 09 — Naval conflict
**Asset ID:** `evt_art_009`  
**Filename:** `event_naval_conflict`

Depict two historically plausible wooden warships engaged at sea, with sails, oars, rigging, and crews appropriate to a broadly ancient-to-medieval naval setting. Show a tense maneuver, boarding approach, or distant exchange of projectiles; keep the ships' silhouettes distinct and the water believable. Avoid modern battleships, cannons unless clearly appropriate to the chosen period, pirate clichés, sea monsters, or excessive fire/explosions. Use a strong diagonal composition that reads immediately.

### 10 — Great wonder completed
**Asset ID:** `evt_art_010`  
**Filename:** `event_great_wonder`

Depict the completion and unveiling of a monumental human-built wonder. Show the finished structure dominating the scene while workers, citizens, or dignitaries gather below to establish scale and achievement. Architecture should be impressive but plausible, with no single famous wonder copied so literally that the image becomes tied to one civilization. Use warm light to emphasize stone, bronze, and craftsmanship. The subject is a completed wonder, not a construction site alone.

### 11 — Religious/cultural milestone
**Asset ID:** `evt_art_011`  
**Filename:** `event_religious_cultural`

Depict a major cultural or spiritual milestone through a respectful, inclusive public gathering: scholars, artisans, musicians, teachers, or worshippers participating in a ceremony, the opening of a school/library, or the preservation of a manuscript. Choose a visually clear, non-denominational scene that can represent cultural flourishing across civilizations. Avoid depicting a specific sacred figure, deity, prophet, scripture text, or identifiable religious symbol as the universal default. No fantasy halos or supernatural light. Emphasize learning, shared identity, and cultural continuity.

### 12 — Space-age breakthrough
**Asset ID:** `evt_art_012`  
**Filename:** `event_space_breakthrough`

Depict a credible near-future human space achievement: a spacecraft or reusable launch vehicle lifting off from a realistic launch facility, a lunar research outpost, or astronauts working beside a landed exploration craft. Choose one clear achievement, not a montage. The visual language must remain grounded and materially believable—matte metal, ceramic shielding, practical lighting, restrained navy/bronze/gold accents. No neon cyan beams, glowing holograms, magical energy, impossible floating cities, or cyberpunk cityscapes. It should feel like the Future era of this historical strategy game.

---

## 5. Quality-control checklist

Before delivery, Gemini must verify every asset individually:

- [ ] Exactly 12 individual master images exist, one per brief.
- [ ] Exactly 12 optimized WebP derivatives exist, paired by filename.
- [ ] No image is a collage, duplicate, near-duplicate, or alternate crop of another.
- [ ] Each scene has one obvious narrative focal point and reads at phone size.
- [ ] All images are 16:9 and meet minimum dimensions.
- [ ] No text, UI, border, watermark, signature, or logo is embedded.
- [ ] Era-appropriate materials and objects; no obvious anachronisms.
- [ ] No fantasy, neon, excessive glow, or generic mobile-game styling.
- [ ] Consistent lighting, palette, painterly finish, and visual quality across all 12.
- [ ] Newspaper-card crop safety checked; key people/objects are not clipped at edges.
- [ ] WebP files open correctly and have been visually compared with their masters.
- [ ] Manifest has 12 unique stable art IDs and correct dimensions/filenames.
- [ ] QA report lists any failed or borderline item by exact filename and reason.

### Review labels

For each asset, report one of:
- **PASS** — meets the brief and can proceed to Muse/Grok review.
- **REVISE** — a specific correctable visual defect remains.
- **REJECT** — wrong subject, style, historical plausibility, or technical format.

Do not hide a weak result by marking the whole package complete. If one image fails, identify it and regenerate only that image.

---

## 6. Boundaries and handoff

Gemini is assigned **art production only** for this batch.

Gemini must not:
- edit game code, asset resolvers, event catalogs, or runtime paths;
- modify the 44 existing event IDs or create new game event IDs;
- integrate files into the Android/web build;
- overwrite or delete existing approved artwork;
- expand this commission beyond the 12 listed illustrations.

Muse reviews the package for creative consistency. Grok independently checks the visual/technical QA. ChatGPT handles final asset-to-event mapping, runtime staging, integration, tests, and rollback under ART-WO-018 / ENG-011 after acceptance.

**Delivery response required:** provide the complete ZIP, a concise list of all 12 generated assets, manifest, QA report, and any revisions made. Report any brief that cannot be met rather than silently substituting a different subject.

**Definition of done:** all 12 individual images and derivatives are delivered in the required structure, pass the checklist, and are ready for Muse/Grok review. Delivery does not itself mean approved or integrated.
