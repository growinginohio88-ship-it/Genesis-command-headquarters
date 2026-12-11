"""Flying aircraft sprites for the animated air cover over fronts (map_view drawAirPatrols).

The map's aircraft art shows planes parked or posed: some stand on a plinth or carry a painted ground shadow,
and noses point either way. This tool cuts each one free of its ground, turns every nose to face RIGHT,
and writes small runtime copies:  web/src/assets/map_sprites/flight/<culture>_<kind>.webp  (kind: prop, jet, orbital)

Run from honor-of-empires/:  python3 tools/build_flight_sprites.py
Needs Pillow, numpy and scipy (offline tool only; the game loads the generated WebP files).
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = 'web/src/assets/map_sprites/cultures'
OUT = 'web/src/assets/map_sprites/flight'
SIZE = 160   # longest side of the runtime sprite

# culture -> {kind: (source file, nose faces 'L' or 'R', keep: share of the plane's height to keep from the top)}
F = {'early': 'era_06_industrial_ww2_aircraft_early', 'jet': 'era_07_modern_aircraft_jet', 'orb': 'era_08_future_orbital_craft'}
X = {'early': 'exp_05_air_orbital_units_aircraft_early', 'jet': 'exp_05_air_orbital_units_aircraft_jet', 'orb': 'exp_05_air_orbital_units_orbital_craft'}
TABLE = {
    'arctic':   {'prop': (F['early'], 'R', 1), 'jet': (F['jet'], 'R', 1), 'orbital': (F['orb'], 'R', .62)},
    'coastal':  {'prop': (F['early'], 'R', 1), 'jet': (F['jet'], 'R', 1), 'orbital': (F['orb'], 'L', 1)},
    'desert':   {'prop': (F['early'], 'L', 1), 'jet': (F['jet'], 'R', 1), 'orbital': (F['orb'], 'R', .8)},
    'mountain': {'prop': (F['early'], 'R', 1), 'jet': (F['jet'], 'R', .42), 'orbital': (F['orb'], 'R', .5)},
    'plains':   {'prop': (F['early'], 'L', .82), 'jet': (F['jet'], 'L', 1), 'orbital': (F['orb'], 'R', .8)},
    'woodland': {'prop': (F['early'], 'L', 1), 'jet': (F['jet'], 'R', 1), 'orbital': (F['orb'], 'R', .6)},
}
for c in ['andean', 'austronesian_pacific', 'circumpolar', 'first_nations', 'slavic', 'south_asian', 'steppe', 'sub_saharan']:
    TABLE[c] = {'prop': (X['early'], 'L', 1), 'jet': (X['jet'], 'L', 1), 'orbital': (X['orb'], 'L', 1)}


def free_of_ground(a, keep):
    """Keep the plane: the biggest solid piece and what sits inside its box; drop plinths, snow and painted shadows below it."""
    al = a[..., 3]
    lab, n = ndimage.label(al > 200)
    if n == 0:
        return a
    sizes = ndimage.sum(al > 200, lab, range(1, n + 1))
    if keep < 1:   # cut the base off first, so the plane (not the plinth) is the biggest piece
        ys = np.where(al > 24)[0]; cut = int(ys.min() + (ys.max() - ys.min()) * keep)
        a = a.copy(); a[cut:, :, 3] = 0; al = a[..., 3]
        lab, n = ndimage.label(al > 200); sizes = ndimage.sum(al > 200, lab, range(1, n + 1))
    big = int(np.argmax(sizes)) + 1
    ys, xs = np.where(lab == big); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    keepm = np.zeros(al.shape, bool)
    for i in range(1, n + 1):
        if sizes[i - 1] < sizes[big - 1] * 0.002:
            continue
        yy, xx = np.where(lab == i)
        if yy.min() >= y0 - 6 and yy.max() <= y1 + 3 and xx.min() >= x0 - 12 and xx.max() <= x1 + 12:
            keepm |= lab == i
    keepm = ndimage.binary_dilation(keepm, iterations=2)
    out = a.copy(); out[..., 3] = np.where(keepm, al, 0)
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    n = 0
    for culture, kinds in TABLE.items():
        for kind, (stem, nose, keep) in kinds.items():
            src = os.path.join(SRC, culture, stem + '.webp')
            if not os.path.exists(src):
                continue
            a = np.array(Image.open(src).convert('RGBA'))
            im = Image.fromarray(free_of_ground(a, keep))
            im = im.crop(im.getbbox())
            if nose == 'L':
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            s = SIZE / max(im.size)
            im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
            im.save(os.path.join(OUT, f'{culture}_{kind}.webp'), 'WEBP', quality=88, method=6)
            n += 1
    print(n, 'flight sprites written to', OUT)


if __name__ == '__main__':
    main()
