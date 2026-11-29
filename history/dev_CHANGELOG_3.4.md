# Honor of Empires — Build 3.4 Changelog

## Deep Strategic Systems Overhaul (`src/sim/war_depth.js`)
1. **Supply Lines & Logistics Reach**: Armies stay in supply within 2 tiles of friendly/allied land or an offshore friendly fleet, extended to **4 tiles** by Supply Trains / Logistics Battalions, or **global** via an Orbital Supply Tether. Overextended armies display an amber low-supply indicator on the map and suffer `−20%` combat effectiveness.
2. **Naval Shore Bombardment**: Offshore heavy warships (Man-of-War, Bomb Ketch, Dreadnought, Battleship, Aegis Cruiser, Carrier, Void Cruiser) automatically provide **+15% coastal attack** to friendly land armies fighting on adjacent shores.
3. **War Exhaustion (0–100%)**: Prolonged wars and heavy casualties (including Somme-scale trench losses) build home-front War Exhaustion, reducing stability and tax output above 25% until peace is restored (mitigated by Media Networks). Displayed in the Empire Ledger's Nation tab.
4. **Hall of Heroes & Gold-Star Commander Skills**: Commanders crossing into **1★ Gold General (Rank 6)** unlock a permanent specialty skill (*Siege Master*, *Blitz Commander*, or *Iron Defender*), and fallen ranked commanders are archived forever in the **Heroes** tab of the Empire Ledger.
5. **1-Tap Army Battle Plans**: Choose **Standard**, **Flank & Encircle**, **Hold the Line**, or **Shock Assault** directly inside **Army Details** to trade off breakthrough power against casualties.
