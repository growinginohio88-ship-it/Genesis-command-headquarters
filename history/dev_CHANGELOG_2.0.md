# Honor of Empires — Build 2.0 Changelog

## 1. Government-Driven Leadership & Politics (`src/sim/governance.js`)
Your active **Government** now determines the living political mini-system in play (managed cleanly inside **Realm → Gov**):
- **Dynastic Bloodlines & Heirs** (*Monarchy, Feudal Monarchy, Absolute, Constitutional, Autocratic Empire, Theocracy*): Ruling Dynasty, Sovereign (name, age, trait), Legitimacy %, and living family heirs with **1-tap `NAME HEIR`** (Rome: Total War style), **`ROYAL MATCH`**, and **`ADOPT GREAT PERSON`**.
- **Democratic & Republican Elections** (*Republic, City-State, Democratic Republic*): Term-based Election Cycles, Approval %, and **3 Competing Political Factions** (*Civic Reformers*, *National Hawks*, *Mercantile Coalition*) with 1-tap Candidate Endorsement & Elections.
- **Clan & Tribal Councils** (*Clan Council, Warlord Rule, Khaganate, Chiefdom*): Chieftain/Khan, Clan Unity meter, and 1-tap **`CALL CLAN ASSEMBLY`**.
- **State Directorates & Galactic Consensus** (*Vanguard State, Military Junta, Corporate Directorate, Planetary Hegemony, Neural Consensus*): Bloc Loyalty and 1-tap **State Directives** (*Imperial Expansion*, *Industrial Prosperity*, *Frontier Science*).

## 2. Multi-Path Victory Conditions & Grand Finale (`src/sim/victory.js`)
- Added 4 tracked Victory Paths (**Imperial Domination**, **Galactic Hegemony**, **Wonder & Legacy**, **World Hegemony**) with live progress bars and Campaign Grade (`S / A / B / C`).
- Reaching any Victory triggers the **Grand Campaign Victory Modal** playing **`victory_exodus.mp4`**, with 1-tap **`WATCH TIMELAPSE`** or **`CONTINUE SANDBOX`**.

## 3. Pre-Battle Tactical Odds Preview & Future Era Turn-Speed Cache
- Added a **Pre-Battle Tactical Preview** on hostile territories at war comparing your army's attack strength vs. estimated enemy defence, win odds (`OVERWHELMING` → `UNFAVORABLE`), wall levels, Planetary Shield warnings, Ambush bonuses, and Orbital Supremacy.
- Added a per-turn `WeakMap` cache to `orbitalPower()` in `src/sim/galactic_war.js`, dramatically speeding up Future-era turn processing.
