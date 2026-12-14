# Retired optional music recordings

The CEO requested removal of unused production assets on 2026-12-13. These 45 recordings (38312158 bytes) are not in the approved 24-track campaign playlist or title theme. They were already excluded from Android builds; this change removes them from the active web source tree as well.

Original files and attribution are recoverable from Git at commit 43031b90b90a4a543f2d4e1b217bbb6ba701e450. Restore only if the approved playlist changes. The original credit register remains intact.

- alternate_alt_at_rest.webm
- alternate_alt_black_vortex.webm
- alternate_alt_the_descent.webm
- ancient_peace_ancient_rite.webm
- ancient_peace_gymnopedie_no_1.webm
- ancient_peace_morning.webm
- ancient_peace_temple_of_the_manes.webm
- ancient_war_drums_of_the_deep.webm
- ancient_war_firesong.webm
- ancient_war_stormfront.webm
- bronze_peace_evening.webm
- bronze_peace_ishikari_lore.webm
- bronze_peace_meditation_impromptu_01.webm
- bronze_peace_sovereign.webm
- bronze_war_achaidh_cheide.webm
- bronze_war_curse_of_the_scarab.webm
- bronze_war_interloper.webm
- futuristic_peace_equatorial_complex.webm
- futuristic_peace_lightless_dawn.webm
- futuristic_peace_space_1990_b.webm
- futuristic_war_oppressive_gloom.webm
- futuristic_war_the_complex.webm
- industrial_peace_danse_morialta.webm
- industrial_war_1812_overture.webm
- iron_peace_arcadia.webm
- iron_peace_meditation_impromptu_02.webm
- iron_peace_moorland.webm
- iron_peace_sovereign_quarter.webm
- iron_war_clash_defiant.webm
- iron_war_grave_blow.webm
- iron_war_movement_proposition.webm
- medieval_peace_dreamy_flashback.webm
- medieval_peace_pippin_the_hunchback.webm
- medieval_war_darkest_child.webm
- modern_peace_comfortable_mystery.webm
- modern_peace_impact_prelude.webm
- modern_peace_space_1990.webm
- modern_war_nerves.webm
- modern_war_night_of_chaos.webm
- renaissance_peace_angevin.webm
- renaissance_peace_master_of_the_feast.webm
- renaissance_peace_the_forest_and_the_trees.webm
- renaissance_war_machinations.webm
- renaissance_war_prelude_and_action.webm
- renaissance_war_volatile_reaction.webm

## Previous optional-track notes

# Optional Drop-In Era Music Expansion (Verified CC-BY 4.0)

Build 4.1 already bundles **142+ minutes of music** (38 MP3s) and uses cross-era extended rotation so long eras never repeat back-to-back.
If you want even more native tracks for the thinnest eras, these verified **Kevin MacLeod (incompetech.com, CC-BY 4.0)** pieces fit cleanly (normalize to `-18 LUFS` with `ffmpeg -af loudnorm=I=-18:TP=-1.5:LRA=11` and add to `PLAYLISTS` in `src/ui/music.js` + Credits in `index.html`):

| Thin Era Slot | Recommended Track (Kevin MacLeod, CC-BY 4.0) | Length | Vibe |
| --- | --- | --- | --- |
| `iron:war` / `medieval:war` | **Crusade** (`USUAN1100884`) | 3:19 | Dark epic brass, anvils, marching percussion |
| `medieval:peace` | **Pippin the Hunchback** (`USUAN1400005`) | 3:13 | Lute, flute, drums — classic medieval court |
| `medieval:peace` / `renaissance:peace` | **Teller of the Tales** (`USUAN1400020`) | 3:32 | Plucked lute & guitar, ancient/medieval calm |
| `renaissance:peace` | **Suonatore di Liuto** (`USUAN1400023`) | 2:24 | Solo Renaissance lute |
| `renaissance:peace` | **Master of the Feast** (`USUAN1400019`) | 3:48 | Crumhorns, lute, zither, flute |
| `iron:war` / `renaissance:war` | **Prelude and Action** (`USUAN1100887`) | 1:39 | Driving strings & war percussion |
| `industrial:peace` | **Frost Waltz** (`USUAN1100516`) | 2:15 | Orchestral strings, French horns, celesta |
| `bronze:war` / `iron:war` | **Achaidh Cheide** (`USUAN1100340`) | 2:14 | Dark driving Celtic folk war strings |
