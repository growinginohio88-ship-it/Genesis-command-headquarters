# Honor of Empires — Build 1.4 (33-Portrait Cultural Pool, Battlefield Promotions & Expanding State Council)

## 1. Large Multi-Face Cultural Portrait Pool (33 Classical Oil Paintings)
- Expanded `src/assets/portraits/` from 18 to **33 museum-grade classical oil-painted portraits**, adding dedicated cultural pools for **Sub-Saharan/West African** (`african_king`, `african_queen`, `african_general`), **Mesoamerican & Andean** (`meso_emperor`, `andean_noble`, `aztec_priestess`), **East Asian/Sinitic** (`chinese_emperor`, `chinese_scholar`, `east_asian_empress`), **Middle Eastern** (`persian_shah`, `arab_general`, `desert_queen`), **South Asian** (`indian_rani`, `indian_sage`), and **Nordic** (`shieldmaiden`).
- Upgraded `portraitArt()` in `src/ui/art.js` to hash deterministically per Great Person ID across multi-face cultural pools, eliminating clone faces and preserving cultural identity even in Industrial, Modern, and Future eras.

## 2. Expanding State Council / Cabinet System (`src/data/council.js`, `src/sim/council.js`)
- Added an **8-seat State Council** accessible on the **Realm → `COUNCIL`** tab that evolves across eras:
  - **Ancient / Bronze**: *The Elder Round Table* (2–3 seats: Chief Elder, War Chieftain, Master of Stores)
  - **Iron / Medieval**: *The Senate / Royal Court Council* (4–5 seats: adds Grand Scholar & Royal Architect)
  - **Renaissance / Industrial**: *The Privy Ministry / Imperial Cabinet* (6–7 seats: adds High Chancellor & Director of Logistics)
  - **Modern / Future**: *The National State Cabinet / Planetary Directorate* (all 8 seats: adds Director of Deep Space)
- Appointing Great People grants live empire-wide bonuses in `civMods()`, scaled by **Great Person Tier (I–III)** and a **+30% Trait Match affinity bonus** when a leader's trait matches their ministry.

## 3. Growing Great People Pool & Battlefield Officer Promotions
- **Era-Expanding Pool Cap**: Active Great People capacity scales naturally from **4** in Ancient up to **18** in Future as your council and realm expand.
- **Battlefield Promotions**: Veteran armies (Rank 2+ Bronze/Silver/Gold) can promote a combat officer into a Tier 1–3 Great General either organically after hard-fought victories or via a 1-tap **`PROMOTE OFFICER · ✶15`** button on the Army panel.
