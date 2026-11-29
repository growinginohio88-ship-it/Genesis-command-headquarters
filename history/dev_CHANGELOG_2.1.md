# Honor of Empires — Build 2.1 Changelog ("Council Automation, Living Religion & Influence Economy")

## 1. Skill-Based State Council Automation (`src/sim/council_auto.js`)
- Every staffed State Council Minister now has a **1-tap `AUTO` toggle** right in **Realm → Council**, automating their domain each turn scaled by Great Person skill & trait match:
  - **Marshal (`war`)**: Auto-upgrades outdated army regiments & rearms armies in Smithy/Armorer/Foundry cities.
  - **Chief Scholar (`science`)**: Auto-queues the next optimal technology (prioritizing Era Breakthroughs) when idle.
  - **High Steward (`steward`)**: Auto-integrates conquered lands & spreads your state faith.
  - **Foreign Minister (`diplomacy`)**: Auto-maintains Spy Networks on wartime enemies & warms relations.
  - **Treasurer (`treasury`)**, **Royal Architect (`infrastructure`)**, **Quartermaster (`logistics`)**, and **Aerospace Director (`space`)**: Auto-open trade routes, repair damage/devastation, replenish attrition, and accelerate space colonies.

## 2. Living Religion System (`src/sim/religion.js`, `src/data/units_expanded.js`)
- **Fervor Meter (0–100%) & Real Tradeoffs**: High Fervor makes Stability effortless (+6 to +22 Stability, +0.4 to +2.0 Influence/yr with Orthodoxy/Sanctuary), while **Zealotry (78%+)** brings realistic faults (**−8% to −20% Research speed** and rival-faith diplomatic friction).
- **3 Religious Stances**: **Enforced Orthodoxy** (high stability & Holy Orders, slower science), **Established Faith**, and **Religious Tolerance** (+12% Research, +10% Trade, halves multi-faith unrest, disables Holy Wars/Orders).
- **Faith-Named Great Holy Wars**: Call a **Crusade**, **Jihad**, **Sacred Dharmic War**, **Heavenly Mandate War**, or **Great Holy War** against a rival-faith nation (+18% attack for 10 turns, +3,000 zealous volunteers, rival-faith opinion drop).
- **4 Religious Military Order Units** (roster now **340 units**): *Templar Crusader Order*, *Ghazi Mujahideen Order*, *Saffron Warrior-Monks*, and *Sacred Temple Guard*, plus **Grand Sanctuary Monuments** and **Inquisitors/Missionaries**.

## 3. Revitalized Influence Economy (`src/sim/effects.js`, `src/sim/systems.js`, `src/sim/battle_reports.js`)
- Passive Influence now scales naturally with **Era Bureaucracy (+0.4/yr per era)**, **World Wonders (+0.6/yr each)**, **Alliances & Trade Partners (+0.25/yr each)**, **High Stability 80%+ (+0.5/yr)**, **Faith Fervor & Grand Sanctuaries**, and **Council `influencePct` multipliers**.
- Active **Battlefield Victory Influence** (+10 for Heroic, +4 for Great/Decisive) and expanded Influence storage cap (`200 + 15/territory + 30/era`).
