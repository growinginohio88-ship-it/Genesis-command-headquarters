# Honor of Empires — Build 2.8 Changelog

## Painted Art Overhaul (80 Brand-New Oil-Painted Plates, Zero Placeholders)
- **Technology Plates (`src/assets/tech/`, `src/ui/art.js`)**: Replaced all 12 identical gear placeholders with **32 distinct oil-painted technology plates** spanning Pottery, Masonry, Agriculture, Archery, Bronze, Wheel, Sailing, Banking, Religion, Writing, Metallurgy, Aqueduct, Fortification, Stirrups, Siege, Compass, Printing, Astronomy, Gunpowder, Galleons, Railways, Steel, Telegraph, Industry, Aviation, Radar, Computers, Nuclear, Orbital, Energy Shields, Space Stations, and Dyson Swarms.
- **Naval Ship Plates (`src/assets/ships/`, `src/ui/art.js`)**: Replaced all 4 identical sailboat placeholders with **10 distinct era ship paintings** (Trireme, Medieval Cog, Caravel, Man-of-War, Steam Ironclad, Dreadnought, Submarine, Nuclear Carrier, Stealth Destroyer, Orbital Void Cruiser).
- **Land, Air, Support & Sci-Fi Unit Plates (`src/assets/units/`, `src/ui/art.js`)**: Added **24 new painted unit cards** (bringing total painted unit cards to **42**): Spearmen, Chariot, Archers, Trebuchet, WWI Trench Infantry, Modern Howitzer, Modern Infantry, Field Hospital, Armored Siege Strider, Grav-Tank, Biplane, Heavy Bomber, Attack Helicopter, Stealth Drone, Exo-Interceptor, Drop-Pod, Supply Train, Combat Engineers, MLRS Rocket Artillery, Sniper/SpecOps, SAM Battery, Armored IFV, Tactical Command HQ, and Repair Drone.
- **Building Plates (`src/assets/buildings/`, `src/ui/art.js`)**: Replaced all 6 repeated building shapes with **14 new painted building plates** and wired all 7 previously unused plates (**21 distinct building paintings** total).

## Original Sci-Fi IP Cleanup
- **Galactic Warfare (`src/sim/galactic_war.js`, `src/ui/game_ui.js`, `src/ui/map_view.js`, `src/ui/sfx.js`)**: Replaced *Orbital Turbolaser Barrage* → **Orbital Plasma Barrage** and replaced the Imperial / Alliance / Republic doctrine trio with **Hegemony Fleet Doctrine**, **Coalition Strike Doctrine**, and **Vanguard Exo-Corps**.
- **Units (`src/data/units_expanded.js`)**: Renamed *Stormtrooper Battalion* → **Shock Assault Battalion**.
- **Map Silhouettes (`src/ui/unit_silhouettes.js`)**: Redesigned the walker & starfighter silhouettes into original **Armored Siege Strider** (hex-dome hull + twin heavy legs) and **Forward-Swept Delta Exo-Interceptor** shapes.
