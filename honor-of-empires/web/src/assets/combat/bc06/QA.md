# BC-06 QA — Production combat art, VFX and SFX

Date: 2026-12-13. Producer: Muse (Creative Production). Status: Ready for Art Review.
Nothing integrated, pushed, or overwritten in the repo.

## Counts
- Land miniatures 48, naval 12, air 10, orbital 6 (76 strips, 384x96 WebP, 4 frames)
- Tactical symbols 24, command icons 24, UI frames 8 (SVG masters + WebP previews)
- Existing VFX audited 16 — all KEEP/REUSE, zero replacements
- New VFX 8 (384x256 WebP, 6 frames, 3x2)
- Sound cues 40 (Ogg Vorbis 44.1 kHz)
- Total commissioned IDs accounted for: 196. No N/A slots.
- New runtime footprint: 1.30 MiB measured (target <=5 MiB preferred).

## Existing VFX audit
All 16 sheets are 384x256, clean alpha, 6 ordered frames, readable on dark
background, consistent style. Verdict KEEP for every slot; no replacements
produced. Minor note: fx_naval_fire shows faint frame borders on dark
backgrounds — cosmetic, not a readability failure. Audit sheet:
qa_existing_vfx_audit.png.

## Miniatures
Overhead tokens facing right, transparent, 96x96 frames, first frame is the
still. Idle loop is a subtle 1-2px bob (frames at offsets (0,0),(1,-1),(0,-2),
(-1,-1)) — restrained by design; engine movement/loss animation stays
engine-driven. Two paintings arrived facing left (land_modern_support,
naval_submarine) and were flipped in processing. Long hulls/airframes fit the
88px safe box, so naval/air tokens read smaller than land tokens at the same
frame size — silhouettes remain distinct (see qa_miniatures_*.png at true
96px). Faction colour: each token carries a small steel-blue accent; no
separate mask strip was produced — Blue/Red distinction at integration should
come from the accent tint or a UI ring, engineering's call. No baked text,
flags, health bars, bases, or shadows.

## Symbols, commands, UI
Symbols are monochrome white silhouettes for Blue/Red tinting; status overlays
differ by shape, not colour alone. Command icons are aged-gold glyphs; danger
and selected states are UI-applied. All glyphs verified legible at 24px
(qa_symbols_24px.png, qa_commands_24px.png). UI frames are modular SVG;
nine-slice insets (px, all sides): side_panel_frame 18, command_button_frame
14, phase_tab_frame 12, momentum_frame 12, commander_portrait_frame 16;
header_trim, section_divider and selected_glow are fixed-size trims (stretch
horizontally only). No baked text or insignia. Mirror side panels in code.

## New VFX
Six-frame progression sheets (grow, peak, dissipate), transparent, consistent
centre pivot (64,64 per frame). One-shots: fx_arrow_impact, fx_musket_volley,
fx_trench_shellburst, fx_naval_broadside, fx_aircraft_hit, fx_orbital_hull_hit.
Loops: fx_ship_damage_smoke, fx_orbital_engine. Suggested 16 fps. Dark smoke
alpha was boosted after first pass read too transparent on dark backgrounds.

## Audio
40 original procedurally designed cues (layered filtered noise, pitch-drop
booms, metallic partials, UI tones) — no samples, no voice, no music.
Ogg Vorbis 44.1 kHz, mono ~80 kbps (sea ambience stereo ~112 kbps), peak
normalised to <= -2 dBFS, no clipping. Durations and loop flags in
manifest.csv. Honest note: these are designed syntheses, not field recordings;
if the CEO wants recorded realism for headline cues (artillery, naval salvo),
that is a separate licensed-library commission.

## Known minor notes
- air_multirole_jet canards read weakly; tail fin is tall in plan view.
- air_prop_bomber tail reads as single fin in plan view.
- land_iron_bow arrow fletching sits near the tip; silhouette reads clearly.
- Naval carrier angled-deck orientation is ambiguous; bow taper reads right.
