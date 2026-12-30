# Work order: sounds and battle sprites

Dec 29, 2026

Honor of Empires needs 50 sounds, 94 battle units and 48 map army groups. Sounds come first, because they are the smallest job with the biggest effect.

## The order

| Priority | Item | Files | Space in the game |
| --- | --- | --- | --- |
| 1 | Sounds | 50 sounds, 101 files with versions | up to 4.5 MB |
| 2 | Battle units | 94 units, 4 poses each, 376 pictures | up to 6 MB |
| 3 | Map armies | 48 pictures | up to 2 MB |

That is 12.5 MB at most. The current test APK is 135.7 MB, so the game stays under your 150 MB limit.

**Ask Muse for the originals first.** Muse painted the current battle units, then shrank them to 96 pixels. If the full-size paintings were kept, most of priority 2 may need only new poses, not new art. The same goes for the map armies.

**Not needed from you:** button icons, including the city build button. They are drawn in code and will be redrawn there. Seven computer-made button sounds (click, coin, build, decree, end turn, march, research) are in the game but never play, and will be tried first.

## Rules for every file

**Sounds**

- WAV, 48 kHz, 24-bit, mono. Stereo is welcome for the loops. High-quality MP3 or OGG is acceptable if WAV is not offered.
- Real recordings, or realistic designed sound for the future weapons. No music, speech or watermark.
- Start on the sound itself, with no silence before it. Let the echo fade out naturally.
- Sounds marked “loop” must repeat without a click.
- Name them `melee_clash_1.wav`, `melee_clash_2.wav` and so on.

**Sprites**

- PNG with a transparent background, 512×512 per picture. They will be reduced and compressed for the game.
- Battle units face right, seen from slightly above, at the same angle and scale as today’s art.
- No shadow, base, flag, text or health bar. Those are drawn by the game.
- Leave a small margin, and keep the feet or wheels at the same height in every pose.
- Name them `land_ancient_spear_1.png` to `land_ancient_spear_4.png`.

**Licence**

- It must allow use in a paid commercial game, with no fee per copy.
- Send the licence or receipt for each pack. AI-made files need the name of the tool and plan used.
- The game’s code repository is public, so anyone can download files stored in it. Many paid packs forbid that. If a pack does, say so when you send it, and the files will be kept out of the public repository.

**Delivery:** put everything in one Google Drive folder, with a subfolder for each priority, and send the link here. Partial deliveries are fine.

## Sounds

The main set of 40 battle sounds was designed on a computer with no real recordings, according to its December 13 delivery note. Others are made by the game’s code as it runs. That is why they sound like an old console.

“Versions” are different takes of the same sound, so repeated shots do not sound identical. Order of need: missiles and explosions, then guns, then hand weapons, then the rest.

### Missiles and explosions

| File name | What it should sound like | Versions | Seconds each | Today |
| --- | --- | --- | --- | --- |
| missile\_launch | Rocket igniting and tearing away | 3 | 3 | File, 1.2 s |
| missile\_roar | Long rocket burn of a heavy missile | 2 | 4 | Made by code |
| explosion\_medium | Shell or bomb hitting ground, falling debris | 4 | 3 | File, 1 s, plus code |
| explosion\_large | Heavy bomb or missile warhead, deep and long | 3 | 5 | Made by code |
| nuclear\_blast | Sharp crack, short silence, huge rolling roar | 1 | 12 | Made by code |
| ship\_explosion | Ship’s hull or magazine exploding | 2 | 4 | File, 2.2 s |
| aircraft\_hit | Aircraft struck, engine failing | 2 | 3 | File, 1 s |
| water\_impact | Shell throwing up a column of water | 3 | 2 | File, 1 s |

### Guns and artillery

| File name | What it should sound like | Versions | Seconds each | Today |
| --- | --- | --- | --- | --- |
| musket\_volley | Black-powder muskets fired in a ragged line | 3 | 2.5 | File, 1 s |
| field\_cannon | Single smoothbore cannon with echo | 3 | 2.5 | File, 1.8 s |
| sail\_cannon | Broadside from a wooden warship | 3 | 3.5 | File, 1.4 s |
| rifle\_burst | Several bolt-action and automatic rifles | 3 | 1.8 | File, 0.8 s |
| machinegun\_burst | Heavy machine gun, natural rattle and echo | 3 | 2.5 | File, 1.4 s |
| tank\_cannon | Tank gun with sharp crack and low thump | 3 | 2 | File, 1.3 s |
| artillery\_fire | Howitzer firing, distant echo | 3 | 3 | File, 1.6 s |
| trench\_bombardment | Rolling barrage of many shells | 2 | 6 | File, 2.5 s |
| naval\_salvo | Battleship main guns | 3 | 4 | File, 2.2 s |
| flak\_burst | Anti-aircraft shells bursting in the sky | 3 | 2 | File, 1.2 s |
| shell\_whistle | Shell falling, no impact | 3 | 1.8 | File, 1.1 s |

### Hand weapons and early battles

| File name | What it should sound like | Versions | Seconds each | Today |
| --- | --- | --- | --- | --- |
| melee\_clash | Swords, spears and shields meeting, several men | 3 | 2 | File, 0.8 s |
| arrow\_volley | Many bows released, arrows passing overhead | 3 | 2 | File, 1.2 s |
| shield\_impact | Heavy blow on a wooden or metal shield | 3 | 0.8 | File, 0.4 s |
| cavalry\_charge | Galloping horses with riders shouting | 2 | 4 | New |
| war\_cry | Large group of men roaring as they charge | 2 | 3 | New |
| wall\_breach | Stone wall cracking and collapsing | 2 | 4 | New |

### Engines and drones

| File name | What it should sound like | Versions | Seconds each | Today |
| --- | --- | --- | --- | --- |
| prop\_flyby | Propeller fighter passing | 2 | 3.5 | File, 1.8 s |
| jet\_flyby | Fast jet passing low | 2 | 3.5 | File, 1.6 s |
| bomber\_rumble | Heavy bombers overhead, loop | 1 | 6 | File, 2.4 s |
| tank\_engine | Tank engine and tracks, loop | 1 | 5 | File, 2 s |
| drone\_swarm | Many small drones, loop | 1 | 5 | Made by code |
| drone\_armed | Large propeller drone, loop | 1 | 5 | Made by code |
| drone\_hunter | Fast, high-pitched attack drones, loop | 1 | 5 | Made by code |

### Future and space

| File name | What it should sound like | Versions | Seconds each | Today |
| --- | --- | --- | --- | --- |
| energy\_beam | Sustained beam weapon | 2 | 2 | File, 0.7 s |
| energy\_salvo | Rapid energy bolts, weighty, not a toy laser | 3 | 2.5 | File, 1.4 s |
| shield\_hit | Energy shield absorbing a hit | 2 | 1.2 | File, 0.7 s |
| orbital\_engine | Large spacecraft engine, loop | 1 | 5 | File, 2 s |
| orbital\_explosion | Spacecraft breaking up | 2 | 4 | File, 2.4 s |

### Atmosphere and signals

| File name | What it should sound like | Versions | Seconds each | Today |
| --- | --- | --- | --- | --- |
| battle\_early | Distant hand-to-hand battle, loop | 1 | 12 | New |
| battle\_modern | Distant gunfire and shelling, loop | 1 | 12 | New |
| sea\_ambience | Waves, wind and ship timbers, loop | 1 | 10 | File, 6 s |
| army\_march | Soldiers’ boots marching in step | 2 | 3.5 | File, 2.4 s |
| war\_horn | Real horn call for declaring war | 2 | 3.5 | Made by code |
| air\_raid\_siren | Warning for missiles and bombers | 1 | 5 | File, 0.8 s |

### Recruiting and big moments

| File name | What it should sound like | Versions | Seconds each | Today |
| --- | --- | --- | --- | --- |
| ui\_recruit\_early | Weapons picked up, soldiers falling in | 1 | 1.2 | Made by code |
| ui\_recruit\_modern | Rifle bolt and boots | 1 | 1.2 | Made by code |
| ui\_recruit\_ship | Ship’s bell and water | 1 | 1.5 | Made by code |
| ui\_recruit\_air | Aircraft engine starting | 1 | 1.8 | Made by code |
| ui\_new\_age | Orchestral swell for entering a new era | 1 | 5 | Made by code |
| ui\_victory | Short triumphant brass | 1 | 4 | File, 1.8 s |
| ui\_defeat | Short sombre strings or drum | 1 | 4 | File, 1.8 s |

## Battle units

Each unit needs four poses, because many of today’s figures barely move. For soldiers: **1** ready, **2** aiming or bracing, **3** firing or striking, **4** recovering. For vehicles, ships and aircraft: **1** still, **2** moving, **3** firing with muzzle flash, **4** damaged and smoking.

The game turns names into files, so keep them exactly as written. To see a sample in the game early, send the first unit of each row first.

| File name starts with | Units needed | Count |
| --- | --- | --- |
| land\_ancient\_ | spear, bow, sword, chariot, siege, support | 6 |
| land\_bronze\_ | spear, sword, bow, chariot, siege, support | 6 |
| land\_iron\_ | heavy\_infantry, spear, bow, cavalry, siege, support | 6 |
| land\_medieval\_ | heavy\_infantry, spear, crossbow, cavalry, siege, support | 6 |
| land\_renaissance\_ | musket, pike, skirmisher, cavalry, cannon, support | 6 |
| land\_industrial\_ | rifle, trench\_infantry, machinegun, artillery, armor, landship, rail\_gun, support | 8 |
| land\_modern\_ | rifle, armor, mechanized, artillery, special\_infantry, dug\_in, support | 7 |
| land\_future\_ | infantry, powered\_infantry, mech, hover\_tank, energy\_artillery, drone, dug\_in, support | 8 |
| naval\_ (oar and sail) | galley, heavy\_galley, medieval\_warship, renaissance\_frigate, ship\_of\_line | 5 |
| naval\_ (steel) | ironclad, destroyer, cruiser, battleship, uboat, submarine, early\_carrier | 7 |
| naval\_ (modern and future) | missile\_cruiser, attack\_sub, carrier, supercarrier, railgun\_cruiser, laser\_frigate, cloaked\_sub, future\_surface\_ship | 8 |
| air\_ (propeller) | early\_biplane, zeppelin, prop\_fighter, prop\_bomber, recon | 5 |
| air\_ (jet and future) | early\_jet, modern\_fighter, multirole\_jet, stealth\_fighter, strategic\_bomber, stealth\_bomber, gunship, ucav, future\_fighter | 9 |
| orbital\_ | interceptor, strike\_craft, escort, cruiser, capital\_ship, carrier, battlestation | 7 |

“Support” means the era’s supply and medical troops: porters and pack animals early, trucks and medics later. “Dug\_in” is infantry firing from a trench or foxhole.

## Map armies

One picture of a four-soldier squad for each people in each era: 8 eras × 6 peoples = 48. Today’s are good in style but only 112 pixels wide, so they go soft when you zoom in. The same art at 512 pixels is all that is needed.

- **Eras:** ancient, bronze, iron, medieval, renaissance, industrial, modern, future
- **Peoples:** woodland, mountain, plains, coastal, desert, arctic
- **Name:** `map_army_ancient_woodland.png` and so on
- **Pose:** four soldiers standing in a diamond, seen from slightly above, facing the viewer. No flags or banners, because the game adds the nation’s own.
