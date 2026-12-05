# Honor of Empires — Great Person Title System
## Audited Historical Research Pack, Visual Rank & Display Spec (ENG-WO-013)

**Revision:** v1.2 (Audited Catalog + Visual Rank + `Title + Name` Display Rule)  
**Status:** Research & Design Recommendation Only — No code, schema changes, or implementation authorization.  
**Compliance:** Strictly adheres to the CEO-Approved Regulations:
- **Nation-first cultural identity** mapped within the 6 foundational culture groups (Woodland, Mountain, Plains, Coastal, Desert, Arctic).
- **Exactly five titles** per supported culture-government combination, automatically awarded at universal Experience Tiers 1–5.
- **Era-independent lookup:** Resolved strictly by `nation/culture + governmentType` (no additional era override for historical progressions; optional Future Era sci-fi set provided separately).
- **Zero authority:** All titles are strictly non-authoritative recognition/status labels. They never appoint offices, grant territory/army control, or alter simulation authority.
- **Fallback rule:** Any unsupported culture-government pairing falls back automatically to the matching **English government baseline**.
- **Zero relationship mechanics:** No friendships, rivalries, bonds, or relationship bonuses.

---

## 1. Visual Rank System & `Title + Name` Display Rule

To ensure every player immediately understands a Great Person's rank—without needing to memorize historical terms—experience tiers pair **1–5 metallic stars** and **tiered portrait frames** with a clean **`Title + Name`** header.

### A. 5-Tier Visual Rank Spec
| Tier | Star Strip | Portrait Frame Trim | Universal Meaning |
| :--- | :--- | :--- | :--- |
| **Tier 1** | ★☆☆☆☆ | Weathered Iron / Dark Stone | Proven / Entry |
| **Tier 2** | ★★☆☆☆ | Burnished Bronze | Established |
| **Tier 3** | ★★★☆☆ | Hammered Silver | Senior |
| **Tier 4** | ★★★★☆ | Embossed Gold | Elite |
| **Tier 5** | ★★★★★ | Ornate Gold + Laurel Crest | Legendary / Pinnacle |

### B. `Title + Name` Display Rule (Android Zero-Scroll Optimization)
- **Inline Header Placement:** Render the character's Experience Tier title directly in front of their name (e.g., **Duke Arthur Wellesley**, **Baghatur Subutai**, **Arch-Architect Elena Vance**) instead of consuming a separate vertical row on the info panel.
- **Visual Separation from Office:** Keep the character's **Active Appointment / Role** on a distinct subtitle line (e.g., *General — 1st Army* or *Governor — Northern Region*) so players never confuse the recognition title with a functional office.
- **Render-Time Formatting (Never Mutate Save Data):** Store `displayName` (e.g., `"Arthur Wellesley"`) and the resolved tier title separately in `CampaignState.greatPeople`. Combine them exclusively via a single UI helper (`formatGreatPersonName(gp)`), so tier-ups or government changes automatically update display names everywhere without mutating stored character data.
- **Optional Position Flag (`PREFIX` | `SUFFIX`):** Default to `PREFIX` (`Title Name`). An optional `position: "SUFFIX"` catalog flag allows culturally authentic post-nominal styles (e.g., Ottoman *Kemal Pasha* or *Mustafa Bey*) if desired by engineering.
- **UI Placement Summary:**
  - **Great Person Info Panel (`ENG-WO-013`):** `★★★★☆  Duke Arthur Wellesley` *(Subtitle: General — 1st Army)*.
  - **Battle Panel Header (`ENG-WO-016`):** `Duke Arthur Wellesley` inside a Gold Tier-4 frame with compact stars along the bottom border.
  - **Governor / Council Roster (`ENG-WO-014`):** `★4 Duke Arthur Wellesley` for instant scanning and sorting.
- **Art Footprint:** Requires only **5 shared portrait frame overlays** and **2 tiny pip icons** (filled/empty star) across all 240 nations and 8 eras.

---

## 2. English-Style Baseline Catalog (Fallback Standard)

Used for English/Anglophone nations and as the automatic fallback for any culture-government pairing without a custom historical tradition.

| Government Type | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 | Classification |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Feudal Monarchy** | Baron | Viscount | Earl | Marquess | Duke | **Historical** (English Peerage) |
| **Absolute Monarchy** | Knight Bachelor | Baron | Viscount | Earl | Duke | **Game-Adapted** (Combines Knighthood + Peerage) |
| **Constitutional Monarchy** | Member of the Order | Officer of the Order | Commander of the Order | Knight / Dame | Life Peer | **Historical / Adapted** (Mirrors UK Honours System) |
| **Parliamentary Republic** | Freeman | Citizen of Merit | Honored Councillor | Elder Statesman | Grand Citizen | **Game Convention** (Civic Recognition) |
| **Presidential Republic** | Distinguished Citizen | Meritorious Fellow | Honored Patriot | National Laureate | Elder Statesman | **Game Convention** (Anglophone Civic) |
| **Military Government** | Veteran | Companion-in-Arms | Honored Captain | Grand Commander | High Marshal | **Game Convention** (Ceremonial Military) |
| **Theocracy** | Devoted | Warden of Faith | Canon | Prelate | Defender of the Faith | **Game-Adapted** (Ecclesiastical Honorifics) |
| **Tribal / Council** | Freeman | Hearth-Guard | Thegn | Ealdorman | High Elder | **Historical / Adapted** (Anglo-Saxon) |

---

## 3. Audited Nation-Specific Historical Catalog (40+ Traditions)

*All classifications distinguish documented historical sequences (**Historical**) from curated historical honorifics arranged into five tiers (**Game-Adapted**) and non-historical placeholders (**Game Convention / Fallback**).*

### A. Coastal Group
| Nation / Culture | Government Type | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 | Classification |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Roman Republic** | Republic | Civis | Eques | Vir Senatorius | Vir Consularis | Pater Patriae | **Game-Adapted** (Republican *Dignitas*) |
| **Roman Empire** | Absolute / Imperial | Egregius | Perfectissimus | Clarissimus | Spectabilis | Illustris | **Historical** (Late Roman Dominate Grades) |
| **Byzantine Empire** | Absolute / Imperial | Protospatharios | Patrikios | Sebastos | Protosebastos | Sebastokrator | **Historical** (Komnenian Court) |
| **Ancient Greece (Athens)** | Republic / Democracy | Polites | Choregos | Prytanis | Archon | Strategos | **Game-Adapted** (*Polis* Prestige) |
| **Sparta** | Military / Oligarchy | Perioikos | Spartiate | Hippeus | Harmost | Gerousia Elder | **Game-Adapted** (Laconian Status) |
| **Carthage** | Republic | Citizen of Tyre | Trierarch | Boetharch | Rab | Suffete | **Game-Adapted** (Punic Status) |
| **Venice** | Republic | Cittadino | Patrizio | Savio | Procuratore | Magnifico | **Game-Adapted** (Serenissima) |
| **China (Imperial)** | Absolute / Feudal Monarchy | Nan | Zi | Bo | Hou | Gong | **Historical** (*Wujue* Five Ranks) |
| **China (Scholar-Bureaucracy)** | Constitutional / Republic | Xiucai | Juren | Jinshi | Hanlin Scholar | Grand Academician | **Historical / Adapted** (Imperial Exams) |
| **Japan (Imperial)** | Constitutional / Absolute | Danshaku | Shishaku | Hakushaku | Kōshaku | Taikō | **Game-Adapted** (Meiji *Kazoku* + *Taikō*) |
| **Japan (Shogunate)** | Military / Feudal | Ashigaru | Samurai | Hatamoto | Karō | Daimyō | **Game-Adapted** (Feudal Status) |
| **Korea (Joseon)** | Absolute Monarchy | Saengwon | Yangban | Chamui | Panseo | Jeongseung | **Game-Adapted** (Joseon *Yangban*) |
| **Vietnam (Imperial)** | Absolute Monarchy | Nam | Tu | Ba | Hau | Cong | **Historical** (*Ngu Tuoc* Five Ranks) |
| **Spain** | Feudal / Absolute Monarchy | Hidalgo | Caballero | Vizconde | Conde | Grande | **Historical** (Spanish Nobility) |
| **Portugal** | Feudal / Absolute Monarchy | Escudeiro | Fidalgo | Visconde | Conde | Duque | **Historical** (Portuguese Nobility) |
| **Netherlands** | Republic / Constitutional | Burger | Jonkheer | Ridder | Baron | Graaf | **Historical / Adapted** (Dutch Honors) |
| **Norse / Viking** | Tribal / Council | Karl | Drengr | Hersir | Jarl | Skald-Sung | **Game-Adapted** (Norse Status) |
| **Polynesia (Hawaiian / Māori)** | Tribal / Monarchy | Makaʻāinana | Koa | Kahuna | Aliʻi | Aliʻi Nui | **Game-Adapted** (Polynesian Status) |
| **Swahili Coast** | Monarchy / Council | Mzee | Sheikh | Jumbe | Diwani | Mwinyi Mkuu | **Game-Adapted** (Coastal City-States) |

### B. Woodland Group
| Nation / Culture | Government Type | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 | Classification |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **France** | Feudal / Absolute Monarchy | Chevalier | Baron | Vicomte | Comte | Duc | **Historical** (French Peerage) |
| **France** | Republic | Citoyen | Chevalier | Officier | Commandeur | Grand-Croix | **Historical** (*Légion d'honneur*) |
| **Germany / HRE** | Feudal / Absolute Monarchy | Ritter | Freiherr | Graf | Fürst | Herzog | **Historical** (German Nobility) |
| **Russia** | Absolute Monarchy | Dvoryanin | Baron | Graf | Boyar | Knyaz | **Historical / Adapted** (Russian Nobility) |
| **Poland-Lithuania** | Feudal / Noble Republic | Szlachcic | Starosta | Kasztelan | Wojewoda | Magnate | **Game-Adapted** (*Szlachta* Prestige) |
| **Sweden** | Constitutional / Absolute | Frälse | Riddare | Friherre | Greve | Riksråd | **Historical / Adapted** (Swedish Nobility) |
| **Hungary** | Feudal / Absolute Monarchy | Nemes | Báró | Gróf | Ispán | Nádor | **Historical / Adapted** (Hungarian Ranks) |
| **Scotland** | Feudal Monarchy | Laird | Thane | Viscount | Earl | Duke | **Historical / Adapted** (Scottish Peerage) |
| **Ireland / Celtic** | Tribal / Council | Aire | Bóaire | Brughaidh | Flaith | Ard-Ollamh | **Historical / Adapted** (Gaelic Status) |
| **Haudenosaunee (Iroquois)** | Tribal / Council | Runner | Pine Tree Speaker | Clan Elder | Sachem | Grand Sachem | **Game-Adapted** (Confederacy Honorifics) |
| **Cherokee** | Tribal / Council | Beloved Youth | Raven | Beloved Elder | Town Elder | Beloved Chief | **Game-Adapted** (Traditional Honorifics) |
| **Maya** | Theocracy / Monarchy | Almehen | Batab | Nacom | Holpop | Halach Uinik | **Game-Adapted** (Classic/Postclassic Maya) |

### C. Mountain Group
| Nation / Culture | Government Type | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 | Classification |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Inca (Quechua)** | Theocracy / Monarchy | Hatun Runa | Kamayoq | Kuraka | Alli Inka | Apu | **Game-Adapted** (Andean Status Categories) |
| **Aztec (Mexica)** | Monarchy / Military | Macehualli | Cuauhpilli | Pilli | Tecpilli | Tecuhtli | **Historical / Adapted** (Nahuatl Status) |
| **Ethiopia** | Monarchy / Theocracy | Balambaras | Grazmach | Fitawrari | Dejazmach | Ras | **Historical** (Solomonic Honorifics) |
| **Switzerland** | Republic / Council | Bürger | Ratsherr | Landammann | Ehrenbürger | Alt-Bundesrat | **Game-Adapted** (Cantonal Prestige) |
| **Tibet** | Theocracy / Monarchy | Trunyik | Dzongpön | Rimshi | Kalön | Rinpoche | **Game-Adapted** (Tibetan Aristocracy/Clergy) |
| **Georgia** | Feudal Monarchy | Aznauri | Eristavi | Tavadi | Mtavari | Amirspasalar | **Historical / Adapted** (Georgian Nobility) |
| **Armenia** | Feudal / Absolute Monarchy | Azat | Sepuh | Ishkhan | Nakharar | Sparapet | **Historical / Adapted** (Armenian Houses) |
| **Nepal / Gurkha** | Monarchy / Military | Subba | Sardar | Kaji | Chautariya | Mukhtiyar | **Historical / Adapted** (Gorkha Ranks) |

### D. Plains Group
| Nation / Culture | Government Type | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 | Classification |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Mongol** | Tribal / Military | Mergen | Darkhan | Baghatur | Sechen | Great Noyan | **Game-Adapted** (Curated Steppe Honorifics) |
| **Lakota / Plains** | Tribal / Council | Scout | Brave | Shirt Wearer | Pipe Carrier | Honored Elder | **Game-Adapted** (Plains Societies) |
| **Zulu** | Monarchy / Military | Ibutho | Induna | Qhawe | Inkosi | Lion of the Nation | **Game-Adapted** (Nguni Honorifics) |
| **Mali / Songhai** | Monarchy / Council | Horon | Farba | Farim | Koi | Mansa | **Game-Adapted** (West African Imperial) |
| **Ashanti** | Monarchy / Council | Okyeame | Asafohene | Ohene | Omanhene | Nana | **Game-Adapted** (Akan Status) |
| **Cossack / Ukrainian** | Military / Council | Kozak | Osaul | Sotnyk | Polkovnyk | Hetman | **Game-Adapted** (Zaporizhian Host) |
| **Scythian / Sarmatian** | Tribal / Council | Rider | Hearth-Lancer | Steppe Lord | Golden-Crowned | Royal Scythian | **Game-Adapted** (Classical Steppe) |

### E. Desert Group
| Nation / Culture | Government Type | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 | Classification |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Ottoman Empire** | Absolute Monarchy | Efendi | Agha | Bey | Pasha (Two-Tugh) | Pasha (Three-Tugh) | **Historical / Adapted** (*Tugh* Graded; supports `SUFFIX`) |
| **Ottoman Empire** | Theocracy | Talib | Mudarris | Qadi | Mollah | Grand Shaykh | **Game-Adapted** (*Ilmiye* Learned) |
| **Persia / Iran** | Absolute Monarchy | Azad | Marzban | Bozorg | Spahbed | Shahrdar | **Game-Adapted** (Sasanian/Persian) |
| **Ancient Egypt** | Theocracy / Monarchy | Scribe | Sole Companion | Seal-Bearer | Haty-a | Iry-pat | **Historical / Adapted** (Old/New Kingdom) |
| **Arab Caliphates** | Theocracy / Monarchy | Sayyid | Sheikh | Hakim | Emir | Grand Vizier | **Game-Adapted** (Classical Arab) |
| **India (Mughal / Rajput)** | Feudal / Absolute Monarchy | Mansabdar | Thakur | Nawab | Raja | Maharaja | **Historical / Adapted** (Subcontinent) |
| **Morocco / Maghreb** | Monarchy / Theocracy | Talib | Caid | Pasha | Sharif | Moulay | **Game-Adapted** (Maghrebi Honorifics) |
| **Babylon / Mesopotamia** | Absolute / Theocracy | Awilum | Rabianum | Shakkanakku | Sukkallu | Ensi | **Game-Adapted** (Mesopotamian Status) |

### F. Arctic Group
| Nation / Culture | Government Type | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 | Classification |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Inuit** | Tribal / Council | Skilled Hunter | Respected Provider | Honored Elder | Community Guide | Wise Counsel | **Game Convention / Fallback** (Preserves egalitarianism; avoids stacking *Angajuqqaaq* under *Isumataq*) |
| **Sámi** | Tribal / Council | Herder | Path-Finder | Siida Elder | Wise Speaker | Keeper of the Siida | **Game-Adapted** (*Siida* Consensus) |
| **Yakut (Sakha)** | Tribal / Council | Hunter | Toyon | Clan Elder | Wise Speaker | Darkhan Toyon | **Game-Adapted** (Siberian Status) |
| **Icelandic / Norse-Arctic** | Republic / Council | Bóndi | Goði | Lögsögumaður | Stórbóndi | Alþingi Elder | **Historical / Adapted** (Commonwealth) |

---

## 4. Future Era Sci-Fi Progressions (Trademark-Safe Nods)

All Future Era titles are explicitly labeled **Speculative / Creative Adaptation**. They use 100% public-domain/generic terminology—zero trademarked or copyrighted terms.

| Future Government Type | Thematic Inspiration | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Tier 5 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Galactic / Absolute Monarchy** | Classic Space Opera / Great Houses | Imperial Attaché | Sector Prefect | High Prefect | Grand Regent | Sovereign Star-Lord |
| **Presidential / Parliamentary Republic** | Galactic Republic / Federation | Star Citizen | Envoy | Galactic Laureate | High Senator | Pillar of the Republic |
| **Military Government** | Colonial Fleet / Space Marines | Vanguard | Star-Captain | Fleet Commodore | Sector Marshal | Grand Admiral |
| **Technocracy / Science Council** | Hard Sci-Fi / Galactic Think-Tanks | Initiate | Prime Analyst | Arch-Architect | Cybernetic Savant | Prime Luminary |
| **Theocracy** | Mystical Space Orders | Acolyte | Void-Seeker | Astral Warden | High Oracle | Ascendant |
| **Tribal / Frontier Council** | Frontier / Orbital Belters | Drifter | Wayfinder | Outpost Elder | Void-Speaker | Legend of the Rim |

---

## 5. ENG-WO-013 Contract Amendment Summary

When the CEO authorizes updating `ENG-WO-013`, apply these exact adjustments:
1. **Five Automatic Recognition Titles:** Replace the earlier `FUNCTIONAL` vs. `HONORARY` split. Every supported `nation/culture + governmentType` combination defines exactly 5 non-authoritative titles mapped 1:1 to universal Experience Tiers 1–5.
2. **Lookup & Fallback Rule:** Resolve display title via `nation/culture + governmentType` (era-independent, with optional Future Era sci-fi set) → automatic fallback to the matching **English Government Baseline**.
3. **Inline `Title + Name` & Visual Rank Spec:** Render titles inline with `displayName` at UI render time (`formatGreatPersonName(gp)`), paired with the 5-tier metallic star strip and portrait frame trim (Iron → Bronze → Silver → Gold → Gold + Laurel Crest) across `ENG-WO-013`, `ENG-WO-014`, and `ENG-WO-016`.
4. **Preserve:** `activeAppointment.roleType` remains completely independent of Experience Tier titles. Zero relationship/bond mechanics.