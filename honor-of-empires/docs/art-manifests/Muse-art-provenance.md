# Honor of Empires — Complete Battle Art Pack (2026-12-21)

Everything from HOE-BATTLE-ART-001 + remaining-miniatures refresh +
era/terrain backgrounds + HOE-BATTLE-ART-002 gap fill, exports only (no masters).

158 runtime files, 7,802,984 bytes (7620 KiB total):
- grounds/ 37 opaque 1280x720 overhead plates (all eras/terrains/theaters)
- miniatures/ 94 transparent 384x96 four-frame sheets (76 bc06 + 18 specialists/dug-in)
- effects/ 10 transparent 384x256 impact sheets
- works/ 17 transparent 256x256 trench/siege pieces (incl. modern/future trench, future gate trio)

Style: bright neutral painterly, 65-75 degree view, no baked team colors/
insignia/text/flags; blue/red, flags, markers stay in the game layer.
Frame 1 of every sheet works as a still; miniatures 8fps, impacts 10fps.
Every file within its per-file target (grounds 200KiB, miniatures 22KiB,
effects 44KiB, works 40KiB). manifest.csv carries bytes + SHA-256.

integration/ is the same art at repo paths — drop honor-of-empires/ over the
Genesis HQ root. Refresh files replace same-name bc06/background assets;
new specialists, dug-in poses, works, grounds and impacts need explicit
selector/state wiring (dug-in only in firing bays; bomber/capital/stealth
only where battle data identifies them). Keep fallbacks until verified.

Provenance: original art for Genesis Entertainment, AI-assisted painting
processed to spec, no third-party source material, commercial use in HoE.
Masters retained by Muse, available on request.
