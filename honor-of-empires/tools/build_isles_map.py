"""Builds the British Isles campaign map from isles_geography.py: provinces with shared borders, seas, roads, town sites, rivers and terrain pictures.
Run from any folder: python honor-of-empires/tools/build_isles_map.py [preview.png]"""
import heapq, json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
import isles_geography as G

OUT = Path(__file__).resolve().parent.parent / 'web/src/data'
W, H, K = 560, 428, 4                      # map units, and raster cells per unit
TOP, LON0, KY = 61.2, -4.45, 36.0
KX = KY * math.cos(math.radians(54.9))
xy = lambda la, lo: ((lo - LON0) * KX + W / 2, (TOP - la) * KY)
rng = np.random.default_rng(1300)
gh, gw = H * K, W * K

def noise(scale, seed):
    r = np.random.default_rng(seed); n = r.random((int(H / scale) + 4, int(W / scale) + 4))
    yy, xx = np.mgrid[0:gh, 0:gw] / (K * scale)
    return nd.map_coordinates(n, [yy + 1, xx + 1], order=3, mode='nearest') - .5

def fill(polys):
    im = Image.new('L', (gw, gh)); d = ImageDraw.Draw(im)
    for p in polys: d.polygon([(x * K, y * K) for x, y in (xy(*q) for q in p)], fill=255)
    return np.asarray(im)
yy, xx = np.mgrid[0:gh, 0:gw].astype(float)
dx = noise(5, 1) * 3.4 + noise(2, 2) * 1.8 + noise(.9, 3) * .9; dy = noise(5, 4) * 3.4 + noise(2, 5) * 1.8 + noise(.9, 6) * .9
warp = lambda a: nd.map_coordinates(nd.gaussian_filter(a.astype(float), 1.0), [yy + dy * K * .55, xx + dx * K * .55], order=1) > 127
gb, ie = warp(fill([G.GREAT_BRITAIN])), warp(fill([G.IRELAND]))
isl = {k: warp(fill([p])) for k, p in G.ISLANDS.items()}
land = gb | ie
for m in isl.values(): land |= m

# --- provinces: the nearest seat by land within its own country, with natural-looking borders
ISLAND_OF = {'anglesey': '5024', 'wight': '5017', 'man': '5049', 'arran': '5033', 'bute': '5033', 'islay': '5045', 'jura': '5045', 'mull': '5045', 'coll': '5045', 'rum': '5046',
 'skye': '5046', 'lewis': '5046', 'uist': '5046', 'barra': '5046', 'orkney': '5047', 'hoy': '5047', 'ronaldsay': '5047', 'westray': '5047', 'sanday': '5047', 'rousay': '5047', 'shetland': '5047', 'yell': '5047', 'unst': '5047'}
WALL = {'ES': G.P('54.98 -3.12 55.08 -2.95 55.22 -2.65 55.38 -2.35 55.55 -2.25 55.65 -2.20 55.76 -1.96'),
        'EW': G.P('53.28 -3.12 53.10 -3.00 52.92 -3.12 52.72 -3.05 52.45 -3.10 52.20 -3.12 51.95 -3.05 51.80 -2.72 51.60 -2.66')}
wall = Image.new('L', (gw, gh)); d = ImageDraw.Draw(wall)
for p in WALL.values(): d.line([(x * K, y * K) for x, y in (xy(*q) for q in p)], fill=255, width=3)
wall = warp(np.asarray(wall)) | (np.asarray(wall) > 0)
main = {k for k in [p[0] for p in G.PROVINCES] if k not in ('5045', '5046', '5047', '5049')}
step = 2; lw, lh = gw // step, gh // step
small = (gb | ie)[::step, ::step]; blocked = nd.maximum_filter(wall, 3)[::step, ::step]
high = np.zeros((gh, gw))
for la, lo, r, h in G.HILLS:
    cx, cy = xy(la, lo); high = np.maximum(high, h * np.exp(-(((xx / K - cx) ** 2 + (yy / K - cy) ** 2) / (r * r))))
rough = 1 + 1.1 * high[::step, ::step] + 2.2 * np.clip(noise(6, 9)[::step, ::step] + .1, 0, 1)
START = {'5013': 12, '5041': 4, '5035': 5, '5054': 7}     # a head start in cells given to the others
MORE = {'5053': [(53.86, -9.25)], '5036': [(56.10, -3.45)], '5022': [(52.10, -2.72)], '5010': [(52.15, 1.0)], '5027': [(52.35, -3.95), (51.75, -4.9)], '5012': [(52.15, .2)]}   # second seats of wide provinces
dist = np.full((lh, lw), np.inf); lab = np.zeros((lh, lw), int); heap = []
for p in G.PROVINCES:
    if p[0] not in main: continue
    for la, lo in [(p[5], p[6])] + MORE.get(p[0], []):
        x, y = xy(la, lo); c = (int(y * K / step), int(x * K / step))
        if not small[c]:
            q = np.argwhere(small); c = tuple(q[((q - c) ** 2).sum(1).argmin()])
        heapq.heappush(heap, (START.get(p[0], 0), int(c[0]), int(c[1]), int(p[0])))
while heap:
    q, i, j, k = heapq.heappop(heap)
    if lab[i, j]: continue
    lab[i, j] = k
    for a, b, w in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)):
        y, x = i + a, j + b
        if 0 <= y < lh and 0 <= x < lw and small[y, x] and not lab[y, x] and not blocked[y, x]:
            n = q + w * rough[y, x]
            if n < dist[y, x]: dist[y, x] = n; heapq.heappush(heap, (n, y, x, k))
def spread(L, mask):
    ix = nd.distance_transform_edt(L == 0, return_indices=True)[1]; return np.where(mask, L[ix[0], ix[1]], 0)
L = np.kron(spread(lab, small), np.ones((step, step), int))[:gh, :gw]
L = spread(np.where(gb | ie, L, 0), gb | ie)
for k, m in isl.items(): L[m & ~(gb | ie)] = int(ISLAND_OF[k])
# smooth the stair-steps: majority vote on a blurred one-hot, coast untouched
best = np.zeros((gh, gw)); out = np.zeros_like(L)
for k in np.unique(L)[1:]:
    b = nd.gaussian_filter((L == k).astype(np.float32), 2.0); m = b > best; best[m] = b[m]; out[m] = k
L = np.where(land, out, 0)
for _ in range(3):  # no specks: every small piece joins its neighbour, small islets sink
    for k in np.unique(L)[1:]:
        c, n = nd.label(L == k); sz = nd.sum(np.ones_like(c), c, range(1, n + 1)) if n else []
        for i, s in enumerate(sz, 1):
            if s == max(sz): continue
            piece = c == i; ring = nd.binary_dilation(piece) & ~piece; near = L[ring]; near = near[(near > 0)]
            if near.size: L[piece] = np.bincount(near).argmax()
            elif s < 40: L[piece] = 0
sea_c, n = nd.label(L == 0); big = np.bincount(sea_c.ravel())[1:].argmax() + 1
hole = (L == 0) & (sea_c != big); L = np.where(hole, spread(L, np.ones_like(land)), L)
# no two cells may touch only at a corner (outlines stay simple)
for _ in range(6):
    a, b, c, e = L[:-1, :-1], L[:-1, 1:], L[1:, :-1], L[1:, 1:]
    bad = ((a == e) & (b != a) & (c != a)) | ((b == c) & (a != b) & (e != b))
    if not bad.any(): break
    i, j = np.where(bad)
    for y, x in zip(i, j): L[y, x + 1] = L[y, x]

# --- outlines with shared borders
def rings(M, k):
    m = np.pad(M == k, 1); nxt = {}
    ys, xs = np.where(m)
    for y, x in zip(ys, xs):
        if not m[y - 1, x]: nxt[(x, y)] = (x + 1, y)
        if not m[y, x + 1]: nxt[(x + 1, y)] = (x + 1, y + 1)
        if not m[y + 1, x]: nxt[(x + 1, y + 1)] = (x, y + 1)
        if not m[y, x - 1]: nxt[(x, y + 1)] = (x, y)
    res = []
    while nxt:
        s = min(nxt); r = [s]; p = nxt.pop(s)
        while p != s: r.append(p); p = nxt.pop(p)
        res.append([(x - 1, y - 1) for x, y in r])
    return res
Lp = np.pad(L, 1, constant_values=0)
corner = lambda x, y: len({Lp[y, x], Lp[y, x + 1], Lp[y + 1, x], Lp[y + 1, x + 1]})
def dp(p, tol):
    if len(p) < 3: return p
    a, b = np.array(p[0], float), np.array(p[-1], float); q = np.array(p, float); v = b - a; n = np.hypot(*v)
    e = np.hypot(*(q - a).T) if n == 0 else abs(v[0] * (q[:, 1] - a[1]) - v[1] * (q[:, 0] - a[0])) / n
    i = int(e.argmax())
    return [p[0], p[-1]] if e[i] <= tol else dp(p[:i + 1], tol)[:-1] + dp(p[i:], tol)
def round_off(p, closed=False):
    if len(p) < 4: return p
    o = [p[0]]
    for a, b in zip(p[:-1], p[1:]): o += [(a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75)]
    return o + [p[-1]]
arcs = {}
def arc(p):
    key = tuple(p); back = key[::-1]
    if back < key: return arc(list(back))[::-1]
    if key not in arcs: arcs[key] = [(round(x / K, 2), round(y / K, 2)) for x, y in dp(round_off(dp(p, 1.0)), .22)]
    return arcs[key]
def outline(r):
    nodes = [i for i, (x, y) in enumerate(r) if corner(x, y) > 2]
    if not nodes: i = r.index(min(r)); q = r[i:] + r[:i + 1]; h = len(q) // 2; return arc(q[:h + 1])[:-1] + arc(q[h:])[:-1]
    r = r[nodes[0]:] + r[:nodes[0]]; nodes = [i - nodes[0] for i in nodes] + [len(r)]; r = r + [r[0]]; o = []
    for a, b in zip(nodes[:-1], nodes[1:]): o += arc(r[a:b + 1])[:-1]
    return o
area = lambda p: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2
num = lambda v: ('%.2f' % v).rstrip('0').rstrip('.')
path = lambda R: ''.join('M' + 'L'.join(num(x) + ',' + num(y) for x, y in r) + 'Z' for r in R)

# --- seas: the nearest seed by water
sea = L == 0; cont = fill(G.CONTINENT) > 127
s4 = sea[::K, ::K]; sl = np.zeros(s4.shape, int); heap = []
for n, z in enumerate(G.SEAS, 1):
    for la, lo in z[3]:
        x, y = xy(la, lo); heapq.heappush(heap, (0 if z[2] == 'coastal' else 55, min(H - 1, max(0, int(y))), min(W - 1, max(0, int(x))), n))
while heap:
    q, i, j, k = heapq.heappop(heap)
    if sl[i, j] or not s4[i, j]: continue
    sl[i, j] = k
    for a, b, w in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)):
        y, x = i + a, j + b
        if 0 <= y < H and 0 <= x < W and s4[y, x] and not sl[y, x]: heapq.heappush(heap, (q + w, y, x, k))
SL = np.where(sea, spread(np.kron(sl, np.ones((K, K), int)), np.ones_like(sea)), 0)
from collections import Counter
def pairs(A, B, least):
    c = Counter()
    for a, b in ((A[:-1], B[1:]), (A[1:], B[:-1]), (A[:, :-1], B[:, 1:]), (A[:, 1:], B[:, :-1])):
        m = (a > 0) & (b > 0) & (a != b) if A is B else (a > 0) & (b > 0)
        c.update(zip(a[m].tolist(), b[m].tolist()))
    return {k for k, v in c.items() if v >= least}
adj, znb, coast = pairs(L, L, 6), pairs(SL, SL, 6), pairs(L, SL, 8)

terr, roads, towns, sites = [], [], {}, {}
for p in G.PROVINCES:
    k = int(p[0]); m = L == k
    R = sorted((outline(r) for r in rings(L, k)), key=lambda r: -abs(area(r))); R = [r for r in R if len(r) > 2]
    x, y = xy(p[5], p[6]); depth = nd.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1] / K
    c = np.argwhere(depth >= min(3.2, depth.max() * .75)); c = c[((c / K - (y, x)) ** 2).sum(1).argmin()]; x, y = c[1] / K, c[0] / K   # the seat, a little inland so its walls stand on land
    sites[p[0]] = (x, y)
    terr.append(dict(id=p[0], name=p[1], seat=p[4], country=p[2], region='settled', terrain=p[3], coastal=any(a == k for a, _ in coast), fertility=p[8], pop=p[7], lx=round(x, 1), ly=round(y, 1),
        lon=p[6], lat=p[5], area=round(m.sum() / K / K, 1), adj=sorted({str(b) for a, b in adj if a == k} | {b for a, b in G.FERRIES if a == p[0]} | {a for a, b in G.FERRIES if b == p[0]}), sea=sorted({b for a, b in G.CROSSINGS if a == p[0]} | {a for a, b in G.CROSSINGS if b == p[0]}), d=path(R)))
# --- roads between neighbouring seats
cost = np.where(L > 0, 1 + 5 * high + 1.5 * np.clip(noise(7, 21) + .2, 0, 1), 9e9)[::K, ::K]
cost = np.where(nd.minimum_filter((L > 0)[::K, ::K], 3), cost, cost + 6)
def way(a, b):
    (ax, ay), (bx, by) = sites[a], sites[b]; s, g = (int(ay), int(ax)), (int(by), int(bx)); D = {s: 0}; pr = {}; h = [(0, s)]; ok = (int(a), int(b)); Ls = L[::K, ::K]
    while h:
        q, u = heapq.heappop(h)
        if u == g: break
        if q > D[u]: continue
        for i, j, w in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)):
            v = (u[0] + i, u[1] + j)
            if not (0 <= v[0] < H and 0 <= v[1] < W) or (Ls[v] not in ok and v != g): continue
            n = q + w * cost[v]
            if n < D.get(v, 9e99): D[v] = n; pr[v] = u; heapq.heappush(h, (n, v))
    if g not in pr: return None
    o = [g]
    while o[-1] != s: o.append(pr[o[-1]])
    o = [(x + .5, y + .5) for y, x in o[::-1]]; o[0], o[-1] = (ax, ay), (bx, by); return dp(o, .55)
lines = {}
for a, b in sorted((str(a), str(b)) for a, b in adj if a < b):
    w = way(a, b)
    if not w: print('no road', a, b); continue
    lines[a, b] = w; q = [(round(x * 20), round(y * 20)) for x, y in w]; flat = list(q[0])
    for u, v in zip(q[:-1], q[1:]): flat += [v[0] - u[0], v[1] - u[1]]
    roads.append(dict(a=a, b=b, p=flat))
for p in G.PROVINCES:
    rows = []
    for nme, la, lo in p[9]:
        x, y = xy(la, lo); c = np.argwhere(L == int(p[0])); inner = c[((c / K - (y, x)) ** 2).sum(1).argmin()]; x, y = inner[1] / K, inner[0] / K
        cx, cy = sites[p[0]]; r = math.hypot(x - cx, y - cy)
        if r < 7: f = 7 / max(r, .1); x2, y2 = cx + (x - cx) * f, cy + (y - cy) * f; x, y = (x2, y2) if 0 <= int(y2 * K) < gh and L[int(y2 * K), int(x2 * K)] == int(p[0]) else (x, y)
        near = [(min(math.hypot(x - u, y - v) for u, v in w), b if a == p[0] else a) for (a, b), w in lines.items() if p[0] in (a, b)]
        rows.append(dict(n=nme, x=round(x, 1), y=round(y, 1), k=0, r=min(near)[1] if near else None, h=1))
    towns[p[0]] = rows
zones, tz = [], {}
for n, z in enumerate(G.SEAS, 1):
    c = np.argwhere(sl == n); q = c.mean(0); q = c[((c - q) ** 2).sum(1).argmin()]
    R = [[(round(x / K, 1), round(y / K, 1)) for x, y in dp(r + r[:1], 2.2)[:-1]] for r in rings(SL, n) if len(r) > 60]
    lnd = sorted(str(a) for a, b in coast if b == n)
    for t in lnd: tz.setdefault(t, []).append(z[0])
    zones.append(dict(id=z[0], name=z[1], kind=z[2], cx=round(float(q[1]), 1), cy=round(float(q[0]), 1), nb=sorted(G.SEAS[b - 1][0] for a, b in znb if a == n), wrap=[], land=lnd, inland=False, d=path([r for r in R if len(r) > 2])))
rivers = []
for nme, rank, pts in G.RIVERS:
    q = [xy(*p) for p in pts]
    for it in range(3):   # bends
        o = [q[0]]
        for a, b in zip(q[:-1], q[1:]):
            l = math.hypot(b[0] - a[0], b[1] - a[1]); t = rng.normal() * .10 * l; o += [((a[0] + b[0]) / 2 - (b[1] - a[1]) / max(l, .1) * t, (a[1] + b[1]) / 2 + (b[0] - a[0]) / max(l, .1) * t), b]
        q = o
    q = [(round(x * 20), round(y * 20)) for x, y in q]; flat = list(q[0])
    for u, v in zip(q[:-1], q[1:]): flat += [v[0] - u[0], v[1] - u[1]]
    rivers.append(dict(n=nme, r=rank, w0=.12, w1=.85 if rank > 1 else .55, p=flat))
scenery = path([[(max(-2, min(W + 2, x)), max(-2, min(H + 2, y))) for x, y in (xy(*q) for q in p)] for p in G.CONTINENT])
J = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
(OUT / 'isles_map.js').write_text('/* Generated by tools/build_isles_map.py from tools/isles_geography.py: the British Isles about 1300, for the tutorial campaign. Do not edit by hand. */\n'
  + ''.join(f'export const {n} = {J(v)};\n' for n, v in [('MAP_WIDTH', W), ('MAP_HEIGHT', H), ('LATITUDE', [TOP, KY]), ('TERRITORIES', terr), ('SEA_ZONES', zones), ('TERRITORY_ZONES', tz), ('ROADS', roads), ('RIVERS', rivers), ('TOWN_SITES', towns), ('SCENERY', scenery)]), encoding='utf8', newline='\n')
# --- terrain pictures (same channels as terrain_data.png and terrain_shade.webp)
rel = np.where(land, .10 + .9 * high * (.72 + .9 * np.abs(noise(6, 31)) * 1.4) + .10 * (noise(12, 32) + .5), 0); rel = np.clip(nd.gaussian_filter(rel, 2), 0, 1)
forest = np.zeros((gh, gw)); FOR = {'woodland': .78, 'plains': .24, 'mountains': .34, 'arctic': .05}
for p in G.PROVINCES: forest[L == int(p[0])] = FOR[p[3]]
forest = np.clip(nd.gaussian_filter(forest, 10) + noise(8, 41) * .5, 0, 1); arid = np.clip(.12 + noise(20, 42) * .12, 0, 1)
sd = (nd.distance_transform_edt(L > 0) - nd.distance_transform_edt(L == 0)) / K
gy, gx = np.gradient(nd.gaussian_filter(rel, 3) * 26); light = np.clip(.5 - (gx + gy) * .55, .34, .66)
data = np.dstack([np.clip(np.sqrt(np.clip(rel * .55, 0, 1)) * 205, 0, 255), arid * 255, forest * 255]).astype(np.uint8)
Image.fromarray(data).resize((W * 2, H * 2), Image.LANCZOS).save(OUT / 'isles_terrain_data.png', optimize=True)
shade = np.dstack([light * 255] * 3 + [np.clip(sd * 16 + 128, 0, 255)]).astype(np.uint8)
Image.fromarray(shade[::2, ::2]).save(OUT / 'isles_terrain_shade.webp', lossless=True, exact=True)
print(len(terr), 'provinces', len(roads), 'roads', min((t['area'], t['name']) for t in terr), max((t['area'], t['name']) for t in terr)); print([t['name'] for t in terr if not t['adj'] and not t['sea']])
if len(sys.argv) > 1:
    Z = 3; im = Image.new('RGB', (W * Z, H * Z), (46, 78, 104)); d = ImageDraw.Draw(im); col = {}
    import re
    parse = lambda s: [[tuple(float(v) * Z for v in q.split(',')) for q in r.strip('Z').split('L')] for r in s.split('M') if r]
    for r in parse(scenery): d.polygon(r, fill=(120, 116, 96))
    for z in zones:
        for r in parse(z['d']): d.line(r + r[:1], fill=(80, 116, 140))
    for t in terr:
        c = np.random.default_rng(int(t['id'])).integers(70, 200, 3)
        for r in parse(t['d']): d.polygon(r, fill=tuple(int(v) for v in c), outline=(15, 15, 15))
    for (a, b), w in lines.items(): d.line([(x * Z, y * Z) for x, y in w], fill=(230, 210, 150))
    for t in terr: d.ellipse([t['lx'] * Z - 3, t['ly'] * Z - 3, t['lx'] * Z + 3, t['ly'] * Z + 3], fill=(255, 255, 255)); d.text((t['lx'] * Z + 4, t['ly'] * Z - 5), t['name'], fill=(255, 255, 255))
    im.crop((330, 0, 1230, H * Z)).save(sys.argv[1])
