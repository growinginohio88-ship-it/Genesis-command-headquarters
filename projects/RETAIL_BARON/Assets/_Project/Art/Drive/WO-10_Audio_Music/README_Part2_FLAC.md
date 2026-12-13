# Retail Baron — WO-10 Audio & Music delivery

**Line items:** SFX-01–06, MUS-01–04 (10 of 10 complete) · **Files:** 35 sounds × 2 formats (OGG Vorbis + M4A/AAC) = 70 game files, plus 24-bit WAV masters.
**Contents:** 24 one-shot SFX, 4 ambience loops, 3 music loops, 4 stings.

Every sound was synthesized from scratch in code: oscillators, noise, filters, and additive, FM and formant synthesis. **No samples, loops or third-party recordings were used**, so there is nothing to clear. All melodies and chord progressions are original. The source scripts in `src/` regenerate the entire pack exactly (fixed random seeds): `python3 src/build.py && python3 src/make_docs.py`.

## Package layout

```
ogg/       game files, Ogg Vorbis 48 kHz (q5 SFX, q6 music)   <- use these for loops
m4a/       game files, AAC-LC in .m4a 48 kHz (128k SFX, 192k music)
wav/       24-bit 48 kHz masters (archive / re-encode)
preview/   audition files + spectrogram sheets (not for shipping)
src/       generator + build scripts (Python 3, numpy, scipy, soundfile, pyloudnorm, ffmpeg)
loudness_report.csv · loop_points.csv · report.json
```

## Spec compliance

| Spec | Target | Result |
|---|---|---|
| Formats | OGG + M4A | ✔ every item in both; decoded and re-measured after encoding |
| Music loudness | ≈ −14 LUFS | ✔ loops −14.0; stings −14.0 to −14.3 LUFS integrated |
| SFX peaks | −1 dBFS | ✔ every one-shot mastered to −1.0 dBTP (true peak, 4× oversampled); encoded files ≤ −1.0 dBTP |
| Music peaks | (no overs) | ✔ all ≤ −1.05 dBTP, including after encoding |
| Ambience | (not specified) | Mastered to **−24 LUFS** so beds sit under music/SFX at 1.0 volume; peaks −5.6 to −7.1 dBTP |
| Seamless loops | incl. MUS-01↔02 | ✔ rendered circularly (note tails, reverb and filters wrap onto the loop start); see seam check below |
| Beep pitches stepped | clearly | ✔ 6 steps on an F-major pentatonic ladder F5–G5–A5–C6–D6–F6 (≥2 semitones apart) |
| Ambience repetition | not obvious | ✔ 40–48 s loops with randomly placed events, no internal repeats |
| Originality | no uncleared samples | ✔ 100% synthesized |

## Loudness report

LUFS = integrated (ITU-R BS.1770-4 via pyloudnorm). Loops are measured as heard (tiled), so the seam is included. TP = true peak in dBTP. Full numbers, including file sizes and sample counts, are in `loudness_report.csv`.

| ID | File | Kind | Ch | Dur (s) | LUFS | TP master | TP .ogg | TP .m4a | Trigger |
|---|---|---|---|---:|---:|---:|---:|---:|---|
| SFX-01 | `RB_SFX_ScanBeep_Step1` | sfx | mono | 0.42 | -10.3 | -1.0 | -1.1 | -1.1 | Item scanned at combo level 1 (pitch F5) |
| SFX-01 | `RB_SFX_ScanBeep_Step2` | sfx | mono | 0.34 | -10.2 | -1.0 | -1.3 | -2.2 | Item scanned at combo level 2 (pitch G5) |
| SFX-01 | `RB_SFX_ScanBeep_Step3` | sfx | mono | 0.42 | -10.1 | -1.0 | -1.4 | -1.4 | Item scanned at combo level 3 (pitch A5) |
| SFX-01 | `RB_SFX_ScanBeep_Step4` | sfx | mono | 0.35 | -9.6 | -1.0 | -1.3 | -3.4 | Item scanned at combo level 4 (pitch C6) |
| SFX-01 | `RB_SFX_ScanBeep_Step5` | sfx | mono | 0.42 | -9.5 | -1.0 | -1.3 | -1.2 | Item scanned at combo level 5 (pitch D6) |
| SFX-01 | `RB_SFX_ScanBeep_Step6` | sfx | mono | 0.36 | -8.9 | -1.0 | -1.2 | -1.5 | Item scanned at combo level 6 (pitch F6) |
| SFX-02 | `RB_SFX_RegisterDrawer_01` | sfx | mono | 1.14 | -13.1 | -1.0 | -1.1 | -1.0 | Sale completed: bell + drawer open |
| SFX-02 | `RB_SFX_CoinDrop_A` | sfx | mono | 0.67 | -17.4 | -1.0 | -1.3 | -1.2 | Small sale (1 coin) |
| SFX-02 | `RB_SFX_CoinDrop_B` | sfx | mono | 0.73 | -16.9 | -1.0 | -1.4 | -1.1 | Medium sale (3 coins) |
| SFX-02 | `RB_SFX_CoinDrop_C` | sfx | mono | 0.86 | -13.0 | -1.0 | -1.2 | -1.0 | Large sale (handful) |
| SFX-03 | `RB_SFX_UI_Tap` | sfx | mono | 0.07 | -20.9 | -1.0 | -1.7 | -1.2 | Any button tap |
| SFX-03 | `RB_SFX_UI_Purchase` | sfx | mono | 1.69 | -12.7 | -1.0 | -1.3 | -1.2 | Upgrade / shelf / item bought |
| SFX-03 | `RB_SFX_UI_Error` | sfx | mono | 0.58 | -9.3 | -1.0 | -1.3 | -1.3 | Can't afford / invalid action |
| SFX-03 | `RB_SFX_UI_SheetOpen` | sfx | mono | 0.27 | -18.0 | -1.0 | -1.7 | -1.3 | Bottom sheet / modal opens |
| SFX-03 | `RB_SFX_UI_SheetClose` | sfx | mono | 0.25 | -15.6 | -1.0 | -1.6 | -1.3 | Bottom sheet / modal closes |
| SFX-04 | `RB_SFX_DoorChime_01` | sfx | mono | 2.63 | -13.1 | -1.0 | -1.2 | -1.0 | Shopper enters (door opens <1m) |
| SFX-04 | `RB_SFX_Footstep_A` | sfx | mono | 0.34 | -22.1 | -1.0 | -1.6 | -1.4 | Walk-cycle foot contact; randomise A/B/C |
| SFX-04 | `RB_SFX_Footstep_B` | sfx | mono | 0.35 | -24.4 | -1.0 | -1.6 | -1.4 | Walk-cycle foot contact; randomise A/B/C |
| SFX-04 | `RB_SFX_Footstep_C` | sfx | mono | 0.32 | -24.4 | -1.0 | -2.1 | -2.5 | Walk-cycle foot contact; randomise A/B/C |
| SFX-04 | `RB_SFX_BasketRattle_01` | sfx | mono | 0.71 | -20.0 | -1.0 | -1.1 | -1.2 | Shopper picks item into basket |
| SFX-04 | `RB_SFX_RestockThud_01` | sfx | mono | 0.44 | -20.8 | -1.0 | -1.2 | -1.9 | Stocker places box / shelf restocked |
| SFX-04 | `RB_SFX_AmbStore_Loop` | ambience | stereo | 48.00 | -24.0 | -5.7 | -5.7 | -5.7 | Player store bed, always on |
| SFX-05 | `RB_SFX_ShopperHappy_MmHm` | sfx | mono | 0.96 | -10.6 | -1.0 | -1.3 | -1.2 | Shopper pays and leaves happy |
| SFX-05 | `RB_SFX_ShopperWalkout_Grumble` | sfx | mono | 1.18 | -16.1 | -1.0 | -1.0 | -1.7 | Shopper walks out (patience 0) |
| SFX-05 | `RB_SFX_Baron_Chuckle` | sfx | mono | 1.45 | -13.8 | -1.0 | -1.3 | -1.1 | Baron celebrate / goal reached |
| SFX-06 | `RB_SFX_AmbVoltage_Loop` | ambience | stereo | 40.00 | -24.0 | -6.8 | -6.8 | -6.7 | Voltage Electronics interior bed |
| SFX-06 | `RB_SFX_AmbPageQuill_Loop` | ambience | stereo | 40.00 | -24.0 | -5.6 | -5.5 | -2.6 | Page & Quill Books interior bed |
| SFX-06 | `RB_SFX_AmbBloomStem_Loop` | ambience | stereo | 44.00 | -24.0 | -7.1 | -6.9 | -6.8 | Bloom & Stem Florist interior bed |
| MUS-01 | `RB_MUS_StoreTheme_Loop` | music | stereo | 144.00 | -14.0 | -1.2 | -1.5 | -1.4 | Main store gameplay loop |
| MUS-02 | `RB_MUS_RushHour_Loop` | music | stereo | 30.00 | -14.0 | -1.7 | -1.8 | -2.2 | Rush hour active; crossfade from/to MUS-01 |
| MUS-03 | `RB_MUS_TownTheme_Loop` | music | stereo | 96.00 | -14.0 | -1.3 | -1.3 | -1.3 | Town map screen |
| MUS-04 | `RB_MUS_Sting_Goal` | sting | stereo | 2.00 | -14.0 | -2.6 | -2.4 | -2.7 | Goal complete (2 s) |
| MUS-04 | `RB_MUS_Sting_TierUp` | sting | stereo | 3.00 | -14.1 | -1.1 | -1.1 | -1.1 | Store tier up (3 s) |
| MUS-04 | `RB_MUS_Sting_Buyout` | sting | stereo | 3.00 | -14.0 | -1.9 | -1.9 | -1.6 | Rival buyout complete (3 s) |
| MUS-04 | `RB_MUS_Sting_Franchise` | sting | stereo | 4.00 | -14.3 | -1.1 | -1.2 | -1.1 | Franchise opened (4 s) |

Very short one-shots (UI tap, footsteps) read low on an integrated LUFS meter by nature. The relative mix is set by design: UI and footsteps are deliberately quieter than the scan and cash sounds.

## Loop points

All loops start at sample 0 and end at the last sample (`LOOPSTART=0` and `LOOPLENGTH=<samples>` are also written as tags in every OGG/M4A). Sample rate 48,000 Hz.

| File | Start | End (samples) | Length (s) | Key | BPM | Bars | Seam jump ratio* |
|---|---:|---:|---:|---|---:|---:|---:|
| `RB_SFX_AmbStore_Loop` | 0 | 2,304,000 | 48.000 | — | — | — | 0.05 |
| `RB_SFX_AmbVoltage_Loop` | 0 | 1,920,000 | 40.000 | — | — | — | 0.60 |
| `RB_SFX_AmbPageQuill_Loop` | 0 | 1,920,000 | 40.000 | — | — | — | 0.07 |
| `RB_SFX_AmbBloomStem_Loop` | 0 | 2,112,000 | 44.000 | — | — | — | 0.25 |
| `RB_MUS_StoreTheme_Loop` | 0 | 6,912,000 | 144.000 | F major | 120 | 72 | 0.01 |
| `RB_MUS_RushHour_Loop` | 0 | 1,440,000 | 30.000 | F major | 144 | 18 | 0.20 |
| `RB_MUS_TownTheme_Loop` | 0 | 4,608,000 | 96.000 | Bb major | 100 | 40 | 0.02 |

\*Sample jump across the seam ÷ 99th-percentile sample-to-sample change in the file. A value below 1 means the seam is smoother than ordinary audio inside the file, so there is no click. The 3 music loops were also checked against their own internal bar lines: the seam jump falls inside the normal range for a downbeat.

**OGG for loops (recommended):** decoded length equals the master to the sample, with zero offset.
**M4A loops:** start is sample-accurate (encoder delay handled by the edit list). AAC pads the final frame, so `RB_MUS_RushHour_Loop.m4a` decodes 768 samples long and `RB_SFX_AmbBloomStem_Loop.m4a` 512 long. Loop on `LOOPLENGTH` (from `loop_points.csv`), not on end-of-file. iOS `AVAudioPlayer`/`AVPlayerLooper` users should set the loop range explicitly.

## Integration notes

**SFX-01 scan beep:** map combo level → `Step1`…`Step6` (cap at 6). Step 1 is the default with no combo.
**SFX-02:** `RegisterDrawer_01` on sale complete, then a coin drop on top. Use `CoinDrop_A` for a small basket, `B` for medium and `C` for large; it pairs with VFX-01's coin count (4–14).
**SFX-03:** Tap / Purchase / Error / SheetOpen / SheetClose.
**SFX-04:** `DoorChime_01` when the door opens (<1 m trigger). `Footstep_A/B/C`: pick randomly per contact, ±5% pitch and −3…0 dB random gain, played only for the nearest 3–4 walkers. `BasketRattle_01` on pick, `RestockThud_01` on restock (≈ the 1.4 s Restock clip's contact frame). `AmbStore_Loop` always on.
**SFX-05:** `ShopperHappy_MmHm` (Pay and leave happy), `ShopperWalkout_Grumble` (Walkout), `Baron_Chuckle` (Baron celebrate). All are non-verbal. ±8% random pitch makes one voice cover many shoppers.
**SFX-06 (P2):** one bed per rival interior. Crossfade 1 s when switching stores.

**MUS-01 ↔ MUS-02 crossfade:** both are in **F major** (MUS-01 120 bpm swing, MUS-02 144 bpm). Recommended: when rush hour starts, begin MUS-02 at sample 0 and run an equal-power crossfade over 1.5 s, starting on the next MUS-01 bar line (every 2.0 s = 96,000 samples). Reverse the same way, resuming MUS-01 from its stored playhead or from any 8-bar boundary (16 s). Audition `preview/RB_TEST_Crossfade_MUS01-MUS02-MUS01.ogg`: 32 s of MUS-01 → MUS-02 (playing through its own loop seam) → back to MUS-01.
**MUS-01 form (72 bars):** A (vibes) · A (flute) · B bridge · A (brass) · C vibes solo · C flute solo · B (brass) · A (full) · tag. Instrument and drum changes every 8–16 bars keep it from wearing thin over long sessions.
**MUS-03 Town (P2):** Bb major, 100 bpm, light pizzicato/glockenspiel stroll, 96 s loop.
**MUS-04 stings:** exact lengths of 2.000 / 3.000 / 3.000 / 4.000 s. Duck music by −8 dB for the sting's length (a 150 ms attack and 600 ms release works well). All stings are in F, so they land well over MUS-01/02.

**Suggested starting mix (engine volume, 0–1):** music 0.7 · ambience 0.6 · scan/cash 0.9 · UI 0.8 · footsteps 0.35 · voices 0.8 · stings 1.0 with music ducked.

## Preview files

- `preview/RB_TEST_SFX_Reel.ogg`: every one-shot in order, 0.5 s apart.
- `preview/RB_TEST_Stings_Reel.ogg`: the 4 stings.
- `preview/RB_TEST_Crossfade_MUS01-MUS02-MUS01.ogg`: crossfade test.
- `preview/RB_TEST_Seam_*.ogg`: the last 6 s plus the first 6 s of each loop; the seam sits at 0:06.
- `preview/RB_WO10_Spectrograms_*.png`: visual check sheets.

## Notes and limits

- These are synthesized sounds with a cartoon-like style that suits the game's look. Voices (SFX-05) are non-verbal formant hums, as the spec asks, not recorded people. Instruments are modelled, not sampled, so MUS-01 sounds like a clean "toy-jazz" combo rather than a recorded band.
- Acceptance was verified with measurements: loudness, true peak, loop-seam continuity, sample-accurate decode length and spectrogram inspection for clicks. A human listening pass on phone speakers is still recommended before lock. Any item can be re-voiced quickly by editing its function in `src/sfx.py` or `src/music.py` and rebuilding.

## Split package

WO-10 is delivered in two zips: Part 1 (game-ready OGG/M4A, previews, sources, reports) and Part 2 (masters).
Part 2 masters are FLAC (lossless, 48 kHz / 24-bit stereo, verified sample-identical to the original WAVs).
Any DAW or `ffmpeg -i file.flac file.wav` restores the WAV exactly. References to `wav/` in this README map to `flac/`.
