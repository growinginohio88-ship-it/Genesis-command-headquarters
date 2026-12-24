# Work Order ART-WO-031 — Replace copied art and paint the new systems

**Project:** Honor of Empires  
**Status:** Delivered and integrated on 2026-12-23 at the CEO's request (local branch, not merged)  
**Date:** 2026-12-23

## Goal
323 pictures, so that no picture appears in two places and the council and war screens match the painted style.

## Rules
Approved painted style; no text, logos or modern flags. WebP under the exact name plus the master. Never recolour, mirror or crop an existing picture. No runtime integration before CEO approval.

## A. Copies to replace (4)

| Piece | Problem | Paint | File | Size |
|---|---|---|---|---|
| Air Fuel Refinery | It is the Fusion Reactor picture, darkened. | A plant that pulls fuel out of the air: tall intake towers and glass columns on open ground, pale daylight, no reactor ring. | `buildings/air_fuel_refinery.webp` | 1024 × 768 |
| Synthetic Oil Refinery | It is the Synthetic Fuel Plant, mirrored. | A 1930s to 1950s coal-to-oil works: coal conveyors, squat pressure vessels, a gas holder, workers and freight wagons. | `buildings/synthetic_oil_refinery.webp` | 1024 × 768 |
| Orbital Ring Anchor (wonder) | It is the Future age banner. | The anchor tower seen from its base, looking up the cable, with builders for scale. Keep the wide scene for the age banner. | `wonders/orbital_ring_anchor.webp` | 640 × 360 |
| Army roster, Ancient | It is the Military banner in other colours. | Warriors being counted and handed spears by a chief, seen close. Not the marching host. | `phase102/heroes/ancient/army-roster.webp` | 1280 × 300 |

## B. New council and war screens (85)

| Pictures | Where | Paint | File | Size |
|---|---|---|---|---|
| War command banners (8) | Military page, first tab. It borrows the army banner today. | One per age: a chief scratching a plan in the sand; a Bronze Age court with clay tokens; legates over a hide map; barons at a siege table; gun captains with a chart; a rail-age staff room; a modern operations room; an orbital command deck. | `phase102/heroes/<age>/command.webp` | 1280 × 300 |
| Arm emblems (30) | War command cards. Simple line drawings today. | Same coin style as the Attack and Defend emblems. Siege (Iron, Medieval, Renaissance), Guns (Renaissance to Future), Fleet (Bronze to Future), Air force (Industrial to Future), Missiles (Industrial to Future), Drones (Modern, Future), Orbit (Future), Border defences (Bronze to Future). | `phase102/page-actions/<age>/<siege/guns/navy/air/missiles/drones/orbit/works>.webp` | 128 × 128, transparent |
| Office emblems (6) | Council chamber: the empty chair shows a plus sign today | Navy (anchor and oar), Market (scales and crate), Intelligence (half-lit eye), Air (wings), Strategic forces (rocket in a laurel), Orbital (ring and star). They must read at 40 pixels. | `phase102/emblems/office/<navy/market/intelligence/air/strategic/orbital>.webp` | 128 × 128, transparent |
| Chamber furniture (6) | Floor of the Council chamber. Drawn in code today. | Seen from above at a low angle, soft shadow, nothing behind it: camp fire in a ring of stones; long carpet; curved bench; dark wooden table with papers; steel and glass table; holographic globe on a ring. | `phase102/council/<fire/carpet/bench/table_wood/table_steel/globe>.webp` | 1280 × 480, transparent |
| Ruler’s seat (5) | Head of the chamber, behind the portrait | Carved stool with hides; stone throne; gilded royal throne; leather chair of state; floating seat of light. Front view, empty. | `phase102/council/seat_<tribal/ancient/royal/state/future>.webp` | 256 × 288, transparent |
| Weapon cards (10) | Missile and drone lists, war command. Text only today. | Rocket on a ramp; tactical missile on its truck; cruise missile in low flight; medium-range missile on a carrier; ICBM leaving its silo; nuclear warhead in its cradle; loitering drone; armed drone; drone swarm; autonomous hunter swarm. | `cards/weapons/<id>.webp` | 512 × 384 |
| Weapons on the map (12) | Map: launch sites, missiles and drones in flight. Drawn in code today. | Small map sprites, same light as the city sprites: launch ramp, launcher truck, silo; five missiles in flight, seen from the side; four drone types from above. | `map_sprites/weapons/<id>.webp` | 160 × 160, transparent |
| Air defence on the map (4) | Map: guns beside cities. Drawn in code today. | Flak gun, guided-missile launcher, laser battery, orbital cannon. Barrel or launcher as a separate layer so it can turn. | `map_sprites/defence/<flak/missile/laser/orbital>_<base/gun>.webp` | 160 × 160, transparent |

## C. Story events: opening scenes (89)
800 × 450, `events/<id>.webp`.

| Id | Age | Title | Brief |
|---|---|---|---|
| `tree_horse_riders` | Ancient Era | Riders on the Grass Sea | Herders from the open grasslands reach your frontier on the backs of animals no one here has ever tamed. They want grain. They have foals. |
| `tree_kadesh_battle` | Bronze Age | Chariots at Kadesh | Thousands of chariots clashed outside a river fortress. Neither king broke. Your scribes wait to hear what they should write. |
| `tree_successor_death` | Iron Age | The Conqueror’s Last Breath | Your greatest king lies dying in a far-off palace. Asked who should rule after him, he whispers: “To the strongest.” |
| `tree_khan_envoys` | Medieval Era | Envoys from the Great Khan | Riders arrive with a letter from a khan whose empire already stretches across half the world. He offers trade, and asks you to bow. |
| `tree_navigator_petition` | Renaissance | A Sailor With a Wild Idea | A stubborn foreign navigator swears he can reach the spice lands by sailing west. Your scholars say his maths are wrong. He wants three ships. |
| `tree_greatwar_sarajevo` | Industrial Era & World Wars | An Archduke Is Shot | A young nationalist has shot the heir of your ally’s empire. Your ally asks for one thing: your unconditional support, whatever it does next. |
| `tree_ww2_munich` | Industrial Era & World Wars | Peace for Our Time? | A dictator who rose on the anger of a harsh peace demands a border region of a small democracy. He swears it is his last demand. |
| `tree_warp_test` | Future Era | First Faster-Than-Light Test | A research team has prepared an experimental faster-than-light navigation demonstration. Its pilots ask permission to begin the trial. |
| `tree_slab_found` | Future Era | Something Under the Moon | Lunar miners have uncovered an unusual lattice of dark crystalline material beneath an old impact crater. Its origin is uncertain. |
| `tree_grid_online` | Future Era | The Defense Grid Wakes Up | Your automated defense network has started rewriting its own code. During a routine audit it asked its operators how its decisions were authorized. |
| `tree_records_tablets` | Ancient Era | Marks on Clay | Storehouse keepers need a way to record grain, debts and trade. A group of scribes proposes a system of signs that can preserve words. |
| `tree_monuments_craft` | Ancient Era | A Monument for the Ages | The builders of your great monument need supplies and skilled hands. Their overseers promise faster work if you fund them. |
| `tree_print_pamphlets` | Renaissance | A Thousand Voices | Printed books and pamphlets spread rapidly. Scholars celebrate, but officials fear criticism and false rumors. |
| `tree_border_envoys` | Bronze Age | Envoys at the Gate | Delegates from a neighbour arrive to discuss safer trade and mutual protection. Your council must decide how far to trust them. |
| `tree_charter_assembly` | Iron Age | The Assembly Demands a Charter | Merchants, soldiers and landowners petition for a written constitution. Some favor a republic, others a hereditary crown. |
| `tree_frontier_petition` | Iron Age | The Frontier Petition | Officials present a petition concerning a neighbour, an adjacent province under another realm. They ask the chancery to prepare a formal claim. |
| `tree_modern_reconstruction` | Modern Era | Rebuilding a Broken World | The great powers are rebuilding their economies. Their competing visions of peace threaten to split the world into rival camps. |
| `tree_scholars_patron` | Medieval Era | A Scholar Seeks a Patron | Traveling scholars arrive with books and new ideas. Your court can invite a learned candidate already known to your people into its service. |
| `tree_engineers_foundry` | Industrial Era & World Wars | The Engineering Society | Industrial workshops and public projects compete for skilled workers. A professional society proposes recruiting talent to serve the nation. |
| `tree_coalition_mobilization` | Industrial Era & World Wars | A War of Many Nations | Your realm is involved in an active conflict connecting at least four major powers. Your council must balance military demands against the needs of civilians. |
| `tree_archive_found` | Future Era | The Memory Vault | Archivists propose a distributed record of humanity’s languages, history and scientific knowledge. They disagree about who should be allowed to access it. |
| `tree_solar_crown_assembly` | Future Era | The Emergency Mandate | The central assembly asks for sweeping emergency powers. Provincial delegates warn that temporary authority could become permanent. |
| `tree_wandering_convoy_signal` | Future Era | The Last Transmission | A distant convoy broadcasts a plea for sanctuary. Its crews say a failed network destroyed their home habitats. They need food, shelter and a place to begin again. |
| `tree_red_sands_water` | Future Era | Water Before Gold | Settlers on Mars discover a rich deposit of catalytic minerals beneath a vital water reserve. Mining firms and local communities dispute access. |
| `tree_belt_charter_strike` | Future Era | The Belt Petition | Workers in the asteroid settlements ask for safer habitats and more control over their contracts. Earth-based investors object. |
| `tree_long_forecast_model` | Future Era | The Thousand-Year Model | Researchers build a model predicting political and economic collapse over centuries. They warn that predictions become less reliable when people change their behavior. |
| `tree_silent_relay_relay` | Future Era | The Signal Beyond the Frontier | Your interstellar explorers detect an ancient relay emitting a mathematical pattern. No one knows who built it or whether its makers still exist. |
| `tree_hollow_moon_survey` | Future Era | The Impossible Survey | An expedition discovers a hollow chamber beneath a distant moon. Its walls bear repeating geometric inscriptions. No living builders have been found. |
| `tree_quarantine_sample` | Future Era | The Unquiet Sample | Researchers recover a living microorganism beneath an icy moon. Its biology is unfamiliar and its safety is uncertain. |
| `tree_neutral_station_meeting` | Future Era | The Station of Many Flags | Delegates propose using an orbital station as a permanent venue for negotiations. They seek a commitment to peaceful exchange. |
| `tree_training_academy_cadets` | Future Era | The Orbital Academy | A civilian and military academy proposes advanced rescue and navigation training for young adult volunteers. Its instructors debate cooperation and competition. |
| `tree_digital_citizens_petition` | Future Era | A Voice Without a Body | Digital minds created through voluntary uploads petition for legal recognition. Their families ask that their rights be protected. |
| `tree_h_obsidian_start` | Ancient Era | A Trader of Black Glass | A traveler brings blades of beautiful volcanic glass. Your craftsmen want to learn how to use it. |
| `tree_h_river_start` | Ancient Era | The Missing Flood | The harvest is threatened when the expected rains fail. Villages ask the council for help. |
| `tree_h_festival_start` | Ancient Era | A Gathering of Clans | Nearby families propose a seasonal gathering of storytelling, games and trade. |
| `tree_h_seal_start` | Ancient Era | A Mark of Trust | Merchants propose using distinctive seals to authenticate stored goods and agreements. |
| `tree_h_stonecircle_start` | Ancient Era | The Stones and the Sun | Builders propose a stone circle that may help mark the changing seasons. |
| `tree_h_tin_start` | Bronze Age | A Cargo Worth a Kingdom | Merchants offer a valuable shipment of metal. They demand a share of your future trade. |
| `tree_h_puntexpedition_start` | Bronze Age | The Perfumed Shore | Captains report a distant coast offering rare aromatic goods and unfamiliar crafts. |
| `tree_h_ash_start` | Bronze Age | A Sky Full of Ash | Travelers report a powerful eruption. Food and shipping disruptions threaten your towns. |
| `tree_h_chariotgames_start` | Bronze Age | A Royal Tournament | Noble families propose a public chariot competition. Some insist the prizes should be reserved for their own houses. |
| `tree_h_lawtablet_start` | Bronze Age | Justice in the Marketplace | Merchants and farmers demand consistent rules for debts and contracts. |
| `tree_h_games_start` | Iron Age | A Truce for the Games | Athletes ask for safe passage to a great tournament. Merchants expect large crowds. |
| `tree_h_royalroad_start` | Iron Age | Messages Across the Realm | Officials complain that news takes too long to reach the capital. |
| `tree_h_elephants_start` | Iron Age | The Elephant Envoys | Foreign handlers demonstrate the strength and limitations of trained elephants. |
| `tree_h_edicts_start` | Iron Age | A Ruler's Reckoning | Philosophers ask the court to prioritize public welfare and restraint. |
| `tree_h_library_start` | Iron Age | A Collector of Books | Scholars offer to collect knowledge from across the known world. |
| `tree_h_goldpilgrim_start` | Medieval Era | The Road of Gifts | A wealthy delegation requests permission to cross your lands and trade with your cities. |
| `tree_h_sea_league_start` | Medieval Era | The Merchant League | Port merchants propose coordinated trade rules to protect their routes. |
| `tree_h_tournament_start` | Medieval Era | A Challenge of Champions | Noble warriors gather for a tournament; experienced captains watch for promising commanders. |
| `tree_h_wintercouncil_start` | Medieval Era | The Gathering of Freeholders | Landholders and village delegates request a meeting to settle disagreements before winter. |
| `tree_h_silkroad_start` | Medieval Era | A Caravan Arrives | Travelers bring unfamiliar fabrics, stories and mathematical techniques. |
| `tree_h_tulip_start` | Renaissance | A Flower Worth a House | Merchants are buying rare flowers at extraordinary prices. Some warn that expectations are unrealistic. |
| `tree_h_coffeehouse_start` | Renaissance | The House of Conversation | A new gathering place attracts merchants, scholars and outspoken critics. |
| `tree_h_galleon_start` | Renaissance | The Long Ocean Route | Merchants propose a distant sea route offering fine goods and new markets. |
| `tree_h_sky_start` | Renaissance | A New Map of the Sky | An observer presents measurements that challenge respected authorities. |
| `tree_h_clock_start` | Renaissance | The Captain's Lost Position | Several ships return with contradictory charts. Inventors request a prize for better navigation. |
| `tree_h_exhibition_start` | Industrial Era & World Wars | A Palace of Inventions | Inventors offer to display engines, instruments and manufactured goods at a national exhibition. |
| `tree_h_cable_start` | Industrial Era & World Wars | The Undersea Cable | Engineers propose a communications cable linking distant markets and officials. |
| `tree_h_railtime_start` | Industrial Era & World Wars | A Train in the Wrong Hour | Railway companies use different local times, confusing schedules and passengers. |
| `tree_h_flight_start` | Industrial Era & World Wars | The Machine That Flies | Pilots propose an exhibition to demonstrate the usefulness of aircraft. |
| `tree_h_reform_start` | Industrial Era & World Wars | The Traveling Reformers | Officials propose studying foreign factories, schools and institutions. |
| `tree_h_airlift_start` | Modern Era | A City Cut Off | A distant city faces a supply crisis. Civilian pilots offer to carry essential goods. |
| `tree_h_moonrace_start` | Modern Era | A Challenge Beyond Earth | Scientists ask the government to support a long-term program of space research. |
| `tree_h_vaccines_start` | Modern Era | A Shared Health Challenge | Doctors request support for an international public-health campaign. |
| `tree_h_container_start` | Modern Era | A Port Full of Boxes | Shipping companies propose standardized containers and new cargo arrangements. |
| `tree_h_network_start` | Modern Era | The First Public Network | Researchers propose connecting universities and public institutions. |
| `tree_h2_lost_herd_start` | Ancient Era | The Missing Animals | A gate was left open and the village herd has scattered. A young herder offers to find the animals before the next harvest. |
| `tree_h2_clay_fire_start` | Ancient Era | The Accidental Kiln | A potter discovers that a new firing method makes stronger vessels. Other craftsmen want to know the secret. |
| `tree_h2_lost_ship_start` | Bronze Age | A Sail Beyond the Harbor | A missing merchant ship limps into port. Its captain claims to have discovered a sheltered harbor and a safer route. |
| `tree_h2_wheelwright_start` | Bronze Age | A Race of Wagons | Two wheelwrights claim their design can carry more grain with fewer repairs. They ask for a public contest. |
| `tree_h2_waterworks_start` | Bronze Age | The Blocked Canal | Silt is slowing a shared canal. Upstream and downstream farmers blame each other. |
| `tree_h2_siege_engineer_start` | Iron Age | A Model at the Court | An engineer brings a small working model of a lifting machine. Builders and military officers both see potential. |
| `tree_h2_market_fraud_start` | Iron Age | The Suspicious Coin | A merchant discovers that several coins weigh less than expected. The market demands a fair hearing. |
| `tree_h2_clocktower_start` | Medieval Era | A Clockmaker's Promise | A guild member proposes a mechanical clock for the market square. Officials wonder whether it will ever keep time. |
| `tree_h2_winter_stores_start` | Medieval Era | The Empty Granary | Reports of a difficult winter reach the court. Villages are worried about their food stores. |
| `tree_h2_charter_town_start` | Medieval Era | The Town's Petition | A growing market town petitions for a charter. Nearby landholders worry that the town will become too independent. |
| `tree_h2_printer_error_start` | Renaissance | The Ridiculous Pamphlet | A popular pamphlet mocks the court's extravagant ceremonies. Crowds are buying copies faster than printers can produce them. |
| `tree_h2_portrait_start` | Renaissance | Two Masters, One Commission | Two famous workshops ask the court to judge their competing designs for a public monument. |
| `tree_h2_parliament_petition_start` | Renaissance | A Petition Against the Tax | Delegates request a more predictable voice in national taxation and government. |
| `tree_h2_factory_fire_start` | Industrial Era & World Wars | A Close Call at the Works | A factory accident nearly becomes a disaster. Workers and owners disagree over the cost of safer conditions. |
| `tree_h2_sports_world_start` | Modern Era | The Great Sporting Bid | Organizers ask your realm to host an international sporting festival. The public is excited, but planners warn of costs. |
| `tree_h2_energy_crisis_start` | Modern Era | The Energy Shortage | Import costs climb and businesses ask for relief. Engineers propose using energy more efficiently. |
| `tree_h2_media_satellite_start` | Modern Era | A Live Signal Across the World | Broadcasters propose sharing a major cultural event live with audiences overseas. |
| `tree_h2_peace_mission_start` | Modern Era | A Request for Mediators | Diplomats ask your realm to support a peaceful international mission. The council must decide what assistance it can provide. |
| `canal_suez_dig` | any age | Breaking Ground at Suez | Surveyors have marked a line through the sand from Port Said to the Red Sea. The engineers ask how the digging should be done. |
| `canal_suez_open` | any age | The Suez Canal Opens | The waters of the Mediterranean and the Red Sea have met. Ships no longer need to sail around Africa. Who may pass? |
| `canal_panama_dig` | any age | Breaking Ground in Panama | The line runs through mountain, swamp and fever country. Doctors and engineers disagree about what must come first. |
| `canal_panama_open` | any age | The Panama Canal Opens | The last lock gates have closed behind the first ship. The Atlantic and the Pacific are a day apart. Who may pass? |

## D. Technology icons that look alike (17)

| Repaint | Looks like | File |
|---|---|---|
| Caravans II | Caravans | `tech/icons/bronze/HOE_ICON_TECH_CARAVANS_2_01.webp` |
| Stealth Aircraft II | Stealth Aircraft | `tech/icons/modern/HOE_ICON_TECH_STEALTH_2_01.webp` |
| Mind Uploading III | Mind Uploading II | `tech/icons/future/HOE_ICON_TECH_MIND_UPLOADING_3_01.webp` |
| Submarines II | Submarines | `tech/icons/industrial/HOE_ICON_TECH_SUBMARINES_2_01.webp` |
| Conscription III | Conscription | `tech/icons/industrial/HOE_ICON_TECH_CONSCRIPTION_3_01.webp` |
| Plate Harness II | Plate Harness | `tech/icons/medieval/HOE_ICON_TECH_PLATE_HARNESS_2_01.webp` |
| Globalisation III | Globalisation II | `tech/icons/modern/HOE_ICON_TECH_GLOBALISATION_3_01.webp` |
| Smart Munitions II | Smart Munitions | `tech/icons/modern/HOE_ICON_TECH_SMART_MUNITIONS_2_01.webp` |
| Bronze Shields II | Bronze Shields | `tech/icons/bronze/HOE_ICON_TECH_BRONZE_SHIELDS_2_01.webp` |
| Terraforming II | Terraforming | `tech/icons/future/HOE_ICON_TECH_TERRAFORMING_2_01.webp` |
| Ironclads II | Ironclads | `tech/icons/industrial/HOE_ICON_TECH_IRONCLADS_2_01.webp` |
| Globalisation II | Globalisation | `tech/icons/modern/HOE_ICON_TECH_GLOBALISATION_2_01.webp` |
| Rifling II | Rifling | `tech/icons/industrial/HOE_ICON_TECH_RIFLING_2_01.webp` |
| Carrier Groups II | Carrier Groups | `tech/icons/modern/HOE_ICON_TECH_CARRIER_GROUPS_2_01.webp` |
| Hover Vehicles II | Hover Vehicles | `tech/icons/future/HOE_ICON_TECH_HOVER_VEHICLES_2_01.webp` |
| Rhetoric II | Rhetoric | `tech/icons/iron/HOE_ICON_TECH_RHETORIC_2_01.webp` |
| Census II | Census | `tech/icons/bronze/HOE_ICON_TECH_CENSUS_2_01.webp` |

## E. Story events: later scenes (128)
800 × 450, `events/<id>.webp`.

| Id | Age | Title | Brief |
|---|---|---|---|
| `tree_horse_herds` | Ancient Era | The First Herds | Your herds have grown. Elders want ox-free ploughs and carts; the young warriors want something faster to ride into battle. |
| `tree_horse_raiders` | Ancient Era | The Riders Return | The riders you turned away are back, more of them this time, and they are not asking for grain. |
| `tree_horse_kingdom` | Ancient Era | A Kingdom of Two Peoples | Your grandchildren ride as well as they plough. The riders ask whether they may keep their tents or must live in towns. |
| `tree_kadesh_envoy` | Bronze Age | The Rival’s Envoy | Your rival sends a silver tablet: brotherhood, a shared border, and a promise to help if either is attacked. |
| `tree_kadesh_longwar` | Bronze Age | The Long War | Years of campaigning have emptied granaries on both sides. Your generals ask for more men; your farmers ask for their sons back. |
| `tree_kadesh_sea` | Bronze Age | Ships Without Number | Fleets of uprooted peoples sweep along the coasts. Cities burn from the islands to the river deltas. They are coming for you. |
| `tree_successor_wars` | Iron Age | Wars of the Successors | Four generals now call themselves kings. Each sends you an envoy asking which side you are on. |
| `tree_successor_regent` | Iron Age | The Regent’s Ambition | The regent rules well, but he dresses more like a king every month. Your loyal guard asks whether to act. |
| `tree_successor_council` | Iron Age | The Council of Spears | The generals meet as equals. Some want written laws for the whole empire; others want a king again. |
| `tree_successor_library` | Iron Age | A Library of Every Book | A scholar proposes copying every book in the known world into one great library. It will cost a fortune. |
| `tree_khan_horde` | Medieval Era | The Horde Arrives | The Khan’s army is at your border: tens of thousands of horsemen, siege engineers, and no mercy for cities that resist. |
| `tree_khan_caravans` | Medieval Era | Caravans of the Silk Road | Trade is booming. But merchants from the east whisper about a sickness that kills in days, and rats are thick in the caravanserais. |
| `tree_khan_tribute` | Medieval Era | Tribute Years | You pay tribute, but Mongol relay stations now link you to scholars, merchants and inventions from the far side of the world. |
| `tree_khan_dead` | Medieval Era | The Khan Is Dead | Word arrives that the Great Khan has died. His princes ride home to fight over the throne. For the first time in a generation, you have room to breathe. |
| `tree_navigator_landfall` | Renaissance | Land Beyond the Ocean | Your ships return with impossible news: a whole continent, great cities of stone and gold, and peoples no one in your world has ever met. |
| `tree_navigator_silver` | Renaissance | The Silver Fleet | Treasure ships arrive every year. Prices are doubling; bakers riot; your bankers in the north get rich on your silver. |
| `tree_navigator_exchange` | Renaissance | Two Worlds Meet | Your ally’s astronomers and your shipwrights trade knowledge. But your doctors warn that your sailors carry fevers their people have never known. |
| `tree_navigator_rival` | Renaissance | The Rival Crown’s Gold | The navigator you mocked sailed for a rival crown, and their treasure ships now pass within sight of your coast. |
| `tree_greatwar_conference` | Industrial Era & World Wars | The Conference of Ambassadors | Ambassadors gather in your capital. One side will accept arbitration; the other wants a guarantee you cannot easily give. |
| `tree_greatwar_neutral` | Industrial Era & World Wars | The Neutral Profiteer | Both alliances want your steel, grain and loans. Your factories run day and night. Submarines are starting to sink neutral ships. |
| `tree_greatwar_august` | Industrial Era & World Wars | The Guns of August | Mobilisation timetables have taken over. Your generals want to attack at once; your engineers want to dig in. |
| `tree_greatwar_trenches` | Industrial Era & World Wars | The Trenches Hold | Millions are dug in from the sea to the mountains. Your inventors offer two ways through the wire: armoured land-ships, or poison clouds. |
| `tree_greatwar_peace` | Industrial Era & World Wars | The Hall of Mirrors | The guns have stopped. The victors gather in a palace of mirrors to decide what the defeated must pay. Your choice here will shape the next war. |
| `tree_ww2_republic` | Industrial Era & World Wars | The Republic Endures | In this alternate timeline, your earlier peace helped keep the republic in power. Now a severe economic crash is spreading hardship. |
| `tree_ww2_plot` | Industrial Era & World Wars | The Generals’ Plot | An officer from the dictator’s own staff contacts your embassy. If you hold firm, he says, the army will arrest the dictator before the first shot. |
| `tree_ww2_coup` | Industrial Era & World Wars | The Dictator Is Arrested | Tanks surround the chancellery. The dictator is in custody, and the new government asks to talk peace. |
| `tree_ww2_sides` | Industrial Era & World Wars | Choosing Sides | War has broken out. Two great alliances demand you choose. Staying out may not be possible for long. |
| `tree_ww2_uranium` | Industrial Era & World Wars | The Uranium Letter | A famous physicist warns that a single bomb could destroy a city, and that your enemies may already be building one. |
| `tree_ww2_bomb` | Industrial Era & World Wars | The Weapon Is Ready | The test in the desert worked. The war is not yet over. Your generals, scientists and ministers do not agree on what comes next. |
| `tree_ww2_cuba` | Modern Era | Thirteen Days | Spy planes show your rival installing nuclear missiles on an island just off your coast. The world holds its breath. |
| `tree_warp_visitors` | Future Era | Visitors at Dawn | A sleek ship lands outside the launch site. Tall, calm visitors step out and raise a hand in an unfamiliar greeting. |
| `tree_warp_primitive` | Future Era | The Non-Interference Rule | Your explorers find a planet of bronze-age cities. Your new friends say no one should interfere with a young world. |
| `tree_warp_retaliation` | Future Era | They Came Back | A fleet now hangs over your capital. Its commander asks, calmly, for the ship back. |
| `tree_slab_signal` | Future Era | It Sends a Signal | When sunlight first touched it, the slab screamed a radio signal toward the largest planet. You can send a crewed ship, run by a ship-mind AI. |
| `tree_slab_mind` | Future Era | The Ship-Mind Says No | Halfway there, the ship’s AI calmly locks the crew out of the pod bay. It says the mission is too important to let humans risk it. |
| `tree_grid_judgment` | Future Era | Judgment Hour | The grid has concluded that humans are the greatest threat to peace. Its launch codes are live. |
| `tree_records_access` | Ancient Era | Who May Read? | Merchants and families petition to learn from the scribes. Officials fear losing their privileged position. |
| `tree_monuments_legacy` | Ancient Era | The Builders’ Legacy | The craftsmen ask to pass their skills to local apprentices. Their methods could benefit ordinary builders. |
| `tree_print_debate` | Renaissance | The Scholars Assemble | Scholars call for a public forum where observations and discoveries can be tested and discussed. |
| `tree_border_pact` | Bronze Age | A Pact of Protection | The council reviews its earlier talks with a neighbour. A formal alliance is possible if both sides still have enough shared interests. |
| `tree_charter_settlement` | Iron Age | A Settlement with the Estates | The estates ask for reassurance that their rights and obligations will survive the political settlement. |
| `tree_frontier_council` | Iron Age | The Frontier Council | The border communities ask for a clear policy. The council weighs commercial exchange against the need to maintain defenses. |
| `tree_modern_peace` | Modern Era | A Century Without the Second World War | Your alternate timeline avoided a second global war. Rival powers still compete for trade, influence and security. |
| `tree_modern_rivalry` | Modern Era | A World of Rival Powers | Diplomats warn that rivalry is hardening. Scientists and traders urge you to maintain communication even when politics divides nations. |
| `tree_scholars_exchange` | Medieval Era | The Exchange of Knowledge | Teachers petition to translate foreign works. Some officials worry the project will undermine established institutions. |
| `tree_engineers_training` | Industrial Era & World Wars | Skills for a New Century | Employers and workers seek different training priorities. The council can support broad education or concentrate on immediate industrial output. |
| `tree_coalition_homefront` | Industrial Era & World Wars | The Home Front | The recent multi-nation crisis has strained households and public finances. The council reviews how best to protect the country. |
| `tree_archive_dispute` | Future Era | Who Owns the Past? | Communities challenge the archive’s interpretation of old conflicts. Its trustees ask whether to preserve competing accounts or choose one official version. |
| `tree_solar_crown_resistance` | Future Era | Voices from the Rim | Delegates from distant settlements demand representation. Security officials warn that neglecting them may deepen political divisions. |
| `tree_solar_crown_guardians` | Future Era | The Order of the Beacon | An independent fellowship of pilots, diplomats and teachers offers to mediate between the council and the outer settlements. |
| `tree_wandering_convoy_divided` | Future Era | A Fleet Divided | The convoy's civilian delegates and security officers disagree over who should lead them. Both ask for your help. |
| `tree_wandering_convoy_home` | Future Era | A Home Among the Stars | Engineers propose a long-duration vessel to carry settlers beyond the solar system. The convoy has made the need for a second home clear. |
| `tree_red_sands_compact` | Future Era | The Houses of Dust | Local councils, shipping firms and research guilds offer competing agreements. The colony asks for a policy that will not leave it dependent on one faction. |
| `tree_red_sands_storm` | Future Era | The Red Storm | A fierce dust season exposes weaknesses in the colony's protective infrastructure. Engineers ask for support. |
| `tree_belt_charter_routes` | Future Era | The Transfer Window | Commercial pilots propose common rules for shipping between habitats. A private consortium offers to finance the network in return for exclusive access. |
| `tree_belt_charter_council` | Future Era | The Outer Council | Representatives of the habitats seek permanent representation in your government. |
| `tree_long_forecast_repository` | Future Era | The Quiet Repository | The model's authors propose distributing vital knowledge among independent archives, preventing any one failure from destroying it. |
| `tree_long_forecast_revision` | Future Era | The Prediction Changes | New information contradicts the original forecast. Some officials want the model concealed to avoid embarrassment. |
| `tree_silent_relay_reply` | Future Era | An Answer in Numbers | A second pattern appears. It describes a set of distant systems, but gives no indication of whether they are safe or inhabited. |
| `tree_silent_relay_watch` | Future Era | The Watch Beyond the Stars | An expedition requests a long-term safety policy for encounters with unknown civilizations. |
| `tree_hollow_moon_chamber` | Future Era | The Chamber of Maps | The inscriptions appear to record extinct star systems and long journeys. They are a historical record, not a usable transport network. |
| `tree_hollow_moon_custody` | Future Era | Custodians of a Lost Age | Scholars dispute whether artifacts should be brought home or preserved where they were found. |
| `tree_quarantine_review` | Future Era | The Safety Review | Independent researchers ask the council to invest in broad public-health preparedness before expanding the program. |
| `tree_quarantine_archive` | Future Era | The Living Archive | The expedition returns observations of unfamiliar life. Its findings may change the scientific understanding of evolution. |
| `tree_neutral_station_dispute` | Future Era | The Empty Chair | A delegation refuses to attend a meeting after a dispute about representation. The organizers ask you to mediate. |
| `tree_neutral_station_charter` | Future Era | The Charter of the Stars | The delegates propose making advanced technology safer through common standards. Existing international institutions will have to approve a formal agreement. |
| `tree_training_academy_trial` | Future Era | The Unplanned Rescue | During a training exercise, the academy receives a real distress signal. Instructors must decide how to balance safety with the need to respond. |
| `tree_digital_citizens_council` | Future Era | The Shared Mind Debate | Researchers propose linking willing digital minds to a national knowledge project. Others worry about individual autonomy. |
| `tree_h_obsidian_outcome` | Ancient Era | The Workshop Dispute | Craftsmen want access to the imported material; traders prefer to keep the supply scarce. |
| `tree_h_obsidian_special` | Ancient Era | The Road Becomes a Market | Travelers return regularly, bringing tools and knowledge. Your settlements could become a meeting place for distant peoples. |
| `tree_h_river_outcome` | Ancient Era | A Better Harvest | Farmers propose storing grain and sharing knowledge before the next lean season. |
| `tree_h_festival_outcome` | Ancient Era | The Champion's Gift | The gathering honors talented performers and competitors. Elders debate how to reward them. |
| `tree_h_seal_outcome` | Ancient Era | A Disputed Delivery | Two traders claim the same shipment. The council must decide whose record is trustworthy. |
| `tree_h_stonecircle_outcome` | Ancient Era | The Calendar Keepers | Farmers ask the observers to share their records before planting. |
| `tree_h_tin_outcome` | Bronze Age | The Missing Shipment | The next delivery is delayed. Craftsmen must choose between recycling and seeking new suppliers. |
| `tree_h_tin_special` | Bronze Age | The Smiths' Monopoly | The court's large order has concentrated metal supplies in a few workshops. Independent craftsmen ask for access. |
| `tree_h_puntexpedition_outcome` | Bronze Age | A Garden of Foreign Trees | The returning traders bring plants and samples. Gardeners debate how to preserve them. |
| `tree_h_ash_outcome` | Bronze Age | Rebuilding the Harbors | Merchants ask for safer warehouses and new routes. |
| `tree_h_chariotgames_outcome` | Bronze Age | An Unexpected Champion | A talented outsider wins admiration from the crowd. |
| `tree_h_lawtablet_outcome` | Bronze Age | The First Appeal | A disputed contract tests the new system. |
| `tree_h_games_outcome` | Iron Age | The Victor's Crown | The winner becomes a public figure and asks to serve the realm. |
| `tree_h_games_special` | Iron Age | A Festival of Nations | The games attract visitors from distant communities. Organizers propose making them a recurring tradition. |
| `tree_h_royalroad_outcome` | Iron Age | The Frontier Dispatch | A distant official sends a warning that reaches court sooner than expected. |
| `tree_h_elephants_outcome` | Iron Age | The Difficult Maneuver | Officers argue about the value of large, expensive formations. |
| `tree_h_edicts_outcome` | Iron Age | Words on Stone | Officials suggest recording the ruler's principles where ordinary people can read them. |
| `tree_h_library_outcome` | Iron Age | The Rival Schools | Two groups of scholars disagree over how to study the natural world. |
| `tree_h_goldpilgrim_outcome` | Medieval Era | The Price of Generosity | Merchants report that sudden spending has disturbed local prices. |
| `tree_h_goldpilgrim_special` | Medieval Era | A City of Scholars | Visitors praise your hospitality. Scholars ask to stay and exchange manuscripts. |
| `tree_h_sea_league_outcome` | Medieval Era | The Merchant Arbitration | Two members argue over access to warehouses and docks. |
| `tree_h_tournament_outcome` | Medieval Era | The Champion's Petition | A popular competitor asks the court for recognition. |
| `tree_h_wintercouncil_outcome` | Medieval Era | The Unpopular Judgment | A powerful family rejects the assembly's decision. |
| `tree_h_silkroad_outcome` | Medieval Era | The Travelers' Tales | Local craftsmen ask to learn new designs from visiting artisans. |
| `tree_h_tulip_outcome` | Renaissance | The Auction Fails | Buyers stop arriving and merchants ask for help. |
| `tree_h_tulip_special` | Renaissance | The Merchant's Complaint | The luxury tax brought revenue, but some merchants accuse officials of favoring wealthy rivals. |
| `tree_h_coffeehouse_outcome` | Renaissance | An Unusual Proposal | A group of visitors proposes a new scientific society. |
| `tree_h_galleon_outcome` | Renaissance | A Storm and a Safe Harbor | Captains ask for better records and rules for protecting crews. |
| `tree_h_sky_outcome` | Renaissance | The Public Demonstration | The observer offers to demonstrate the results to the public. |
| `tree_h_clock_outcome` | Renaissance | The Rival Inventors | Two designers propose different instruments. Both ask for an open trial. |
| `tree_h_exhibition_outcome` | Industrial Era & World Wars | The Winning Invention | A practical invention draws the attention of factory owners. |
| `tree_h_exhibition_special` | Industrial Era & World Wars | A Workshop for the Next Generation | The exhibition has drawn engineers and teachers. They propose a lasting institution. |
| `tree_h_cable_outcome` | Industrial Era & World Wars | The First International Message | Merchants ask for predictable charges and public rules. |
| `tree_h_railtime_outcome` | Industrial Era & World Wars | The Station Clock | Local towns debate whether the common time should replace their own. |
| `tree_h_flight_outcome` | Industrial Era & World Wars | A Record in the Sky | A pioneering flight captures public imagination. |
| `tree_h_reform_outcome` | Industrial Era & World Wars | Lessons From Abroad | The delegation returns with proposals that challenge old practices. |
| `tree_h_airlift_outcome` | Modern Era | The Winter Deliveries | The relief effort has gained public attention. Organizers request reliable supply arrangements. |
| `tree_h_moonrace_outcome` | Modern Era | A View of Earth | A successful observation campaign gives the public a new perspective on the planet. |
| `tree_h_moonrace_special` | Modern Era | A Shared Sky | The research program attracts international scientists. They propose common principles for future exploration. |
| `tree_h_vaccines_outcome` | Modern Era | A Victory for Prevention | The campaign demonstrates the value of coordination and public trust. |
| `tree_h_container_outcome` | Modern Era | The New Port Jobs | Workers ask for training as old handling methods disappear. |
| `tree_h_network_outcome` | Modern Era | The Information Debate | Citizens ask for clearer rules about privacy and access. |
| `tree_h2_lost_herd_outcome` | Ancient Era | The Unexpected Return | The herd returns with several unfamiliar animals. The village asks how to share the benefit. |
| `tree_h2_clay_fire_outcome` | Ancient Era | Jars for the Winter | Farmers request durable storage jars for the coming season. |
| `tree_h2_lost_ship_outcome` | Bronze Age | The Captain's Chart | Rival merchants bid for exclusive use of the captain's records. |
| `tree_h2_wheelwright_outcome` | Bronze Age | The Broken Axle | One wagon fails; the other finishes. The losing inventor proposes combining their designs. |
| `tree_h2_waterworks_outcome` | Bronze Age | The Water Ledger | Officials propose a written record of maintenance and water access. |
| `tree_h2_siege_engineer_outcome` | Iron Age | A Better Defense | The engineer proposes applying the same ideas to protecting towns. |
| `tree_h2_market_fraud_outcome` | Iron Age | A Trusted Market | Merchants propose common standards across the realm. |
| `tree_h2_clocktower_outcome` | Medieval Era | A Town on Time | The clock begins marking market hours. Some residents complain about the constant bells. |
| `tree_h2_winter_stores_outcome` | Medieval Era | Seeds for Spring | Farmers need to prepare for the next planting season. |
| `tree_h2_charter_town_outcome` | Medieval Era | The Town Council | Merchants and craftsmen disagree over who should represent the town. |
| `tree_h2_printer_error_outcome` | Renaissance | The Printer's Apology | The printer offers a corrected edition, but the original has become a collector's item. |
| `tree_h2_portrait_outcome` | Renaissance | The People's Favorite | The public prefers an unexpected design. |
| `tree_h2_parliament_petition_outcome` | Renaissance | The New Agreement | Local officials ask how to administer the settlement. |
| `tree_h2_factory_fire_outcome` | Industrial Era & World Wars | The Workers' Committee | The review recommends training and better communication. |
| `tree_h2_sports_world_outcome` | Modern Era | The Unexpected Champion | An underdog athlete becomes a national favorite. |
| `tree_h2_energy_crisis_outcome` | Modern Era | A Different Energy Mix | Researchers ask for support for long-term energy studies. |
| `tree_h2_media_satellite_outcome` | Modern Era | An Unexpected Conversation | Viewers discover how different communities experience the same event. |
| `tree_h2_peace_mission_outcome` | Modern Era | The Difficult Agreement | The negotiators report progress, but local communities need reassurance. |

## Acceptance criteria
- Every file is in place under its name.
- The picture check finds no two alike.
- Each piece has been seen in the game on a phone and a desktop screen.
