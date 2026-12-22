#!/usr/bin/env python3
"""HOE: gives land that the December 2026 border corrections drew out of the sea (New Jersey, Long Island Sound) its place in
the painted terrain. The two baked pictures were made from the old coast, so New Jersey came out pale, like a beach.

  * terrain_data.png (height, dryness, forest): the new land takes the values of the nearest old land, inverse-distance weighted;
  * terrain_shade.webp: only its alpha layer, the signed distance to the coast (128 = shore, 16 steps to a map unit), is worked
    out again around the new coast. The colour layer is lossy, so it is carried over byte for byte: the file's alpha block is
    swapped and nothing else.

    python honor-of-empires/tools/map_border_terrain.py       (numpy, scipy and Pillow; after map_border_redraw.py)
"""
import io, json, re, struct, sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

sys.path.insert(0, str(Path(__file__).parent))
from map_border_core import Q, area2, parse     # noqa: E402

DATA = Path(__file__).resolve().parents[1] / 'web' / 'src' / 'data'
BOX = (508, 222, 562, 268)          # map units: the American coast from Delaware Bay to Maine
NEW_LAND = '1559'


def chunks(b):
    assert b[:4] == b'RIFF' and b[8:12] == b'WEBP'
    i, out = 12, []
    while i < len(b):
        n = struct.unpack('<I', b[i + 4:i + 8])[0]; out.append((b[i:i + 4], b[i + 8:i + 8 + n])); i += 8 + n + (n & 1)
    return out


def join(ch):
    body = b''.join(k + struct.pack('<I', len(v)) + v + (b'\0' if len(v) & 1 else b'') for k, v in ch)
    return b'RIFF' + struct.pack('<I', len(body) + 4) + b'WEBP' + body


def raster(T, k, only=None):
    im = Image.new('L', (1800 * k, 760 * k), 0); d = ImageDraw.Draw(im)
    for t in T:
        if only is None or t['id'] in only:
            for r in parse(t['d']):
                d.polygon([(x / Q * k, y / Q * k) for x, y in r], fill=1 if area2(r) > 0 else 0)
    return np.asarray(im) > 0


def main():
    T = json.loads(re.search(r'^export const TERRITORIES = (\[.*\]);', (DATA / 'map_data.js').read_text(encoding='utf-8'), re.M).group(1))
    assert any(t['id'] == NEW_LAND for t in T), 'run map_border_redraw.py first'
    # height, dryness and forest of the new land
    p = DATA / 'terrain_data.png'; A = np.array(Image.open(p)); new = raster(T, 1, {NEW_LAND}); old = raster(T, 1) & ~new
    ys, xs = np.nonzero(new); oy, ox = np.nonzero(old[BOX[1]:BOX[3], BOX[0]:BOX[2]]); oy, ox = oy + BOX[1], ox + BOX[0]
    src = A[oy, ox].astype(float)
    for x, y in zip(xs, ys):
        w = 1 / ((ox - x) ** 2 + (oy - y) ** 2) ** 1.5; A[y, x] = np.round((src * w[:, None]).sum(0) / w.sum())
    Image.fromarray(A).save(p, optimize=True)
    # distance to the coast
    p = DATA / 'terrain_shade.webp'; raw = p.read_bytes(); ch = chunks(raw); im = Image.open(io.BytesIO(raw)); W, H = im.size; k = W // 1800
    a = np.array(im.convert('RGBA'))[:, :, 3]; f = 4
    land = raster(T, k * f)
    x0, y0, x1, y1 = (v * k * f for v in BOX); pad = 10 * k * f
    win = land[y0 - pad:y1 + pad, x0 - pad:x1 + pad]
    sd = (distance_transform_edt(win) - distance_transform_edt(~win)) / (k * f)
    sd = sd[pad:-pad, pad:-pad]; sd = sd.reshape(sd.shape[0] // f, f, sd.shape[1] // f, f).mean((1, 3))
    val = np.clip(np.round(128 + 16 * sd), 0, 255).astype(np.uint8); X0, Y0 = BOX[0] * k, BOX[1] * k
    was = a[Y0:Y0 + val.shape[0], X0:X0 + val.shape[1]].astype(int); far = np.abs(val.astype(int) - was)
    b = a.copy(); b[Y0:Y0 + val.shape[0], X0:X0 + val.shape[1]] = np.where(far > 6, val, was)        # leave what is already right
    buf = io.BytesIO(); Image.merge('RGBA', [Image.new('L', (W, H))] * 3 + [Image.fromarray(b)]).save(buf, 'WEBP', quality=1, alpha_quality=100, method=6)
    alph = next(v for c, v in chunks(buf.getvalue()) if c == b'ALPH')
    assert any(c == b'ALPH' for c, _ in ch), 'the picture has no separate alpha block'
    out = join([(c, alph if c == b'ALPH' else v) for c, v in ch]); back = np.array(Image.open(io.BytesIO(out)).convert('RGBA'))
    assert (back[:, :, 3] == b).all() and [v for c, v in chunks(out) if c.startswith(b'VP8 ')] == [v for c, v in ch if c.startswith(b'VP8 ')]
    p.write_bytes(out); print(len(xs), 'terrain cells filled;', int((b != a).sum()), 'coast cells reset; median error elsewhere', float(np.median(far)), '; size', len(raw), '->', len(out))


if __name__ == '__main__':
    main()
