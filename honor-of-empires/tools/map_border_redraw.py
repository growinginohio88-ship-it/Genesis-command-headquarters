#!/usr/bin/env python3
"""HOE map border corrections, December 2026: applies tools/map_border_cuts.py to the game's map data.

What changes for the territories a cut touches (every other territory stays byte for byte the same):
  * outline, area, coast, neighbours, city position, name (NAMES) and starting population. Population follows the land
    that moves, so the world total only grows by New Jersey, which was open sea before;
  * sea links: a coast joins a sea it lies within 1.5 map units of (the rule of tools/sea_zone_repair.py);
  * roads between neighbours whose old path left their land, or that are new neighbours;
  * town sites: a site that is no longer on its land is replaced by a real town of the new shape (TOWNS), slot by slot,
    because saves refer to towns by their place in the list.
Ids never change meaning. The seven new states get ids after the highest existing one, and data/territory_splits.js
tells old saves which land each was cut from.

    python honor-of-empires/tools/map_border_redraw.py [--report FILE]      (numpy and Pillow; run once on the old map)
"""
import argparse, heapq, json, math, re, sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
from map_border_core import Partition, Q, area2, bbox, in_rings, rings_area, rough     # noqa: E402
import importlib      # noqa: E402

# --cuts NAME picks another set of corrections in the same format (map_border_cuts_2.py); the first set is the default
CUTS = importlib.import_module(sys.argv[sys.argv.index('--cuts') + 1] if '--cuts' in sys.argv else 'map_border_cuts')
CITY, FERTILITY, MOVES, NAMES, NEW, POP_SHARE, STATES, TOWNS = (getattr(CUTS, n) for n in ('CITY', 'FERTILITY', 'MOVES', 'NAMES', 'NEW', 'POP_SHARE', 'STATES', 'TOWNS'))

DATA = Path(__file__).resolve().parents[1] / 'web' / 'src' / 'data'
XY = lambda la, lo: ((lo + 180) * 5, (90 - la) * 5)
grid = lambda p: tuple(round(v * Q) for v in XY(*p))
CONTACT = 1.5


def read(name, const):
    src = (DATA / name).read_text(encoding='utf-8')
    m = re.search(r'^export const %s = ([\[{].*[\]}]);[ \t]*$' % const, src, re.M)
    return src, m, json.loads(m.group(1))


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L)) if L else 0
    return math.hypot(ax + t * dx - px, ay + t * dy - py)


def edge_dist(rs, x, y):
    """distance in map units from a point (map units) to the outline"""
    return min(seg_dist(x * Q, y * Q, *r[i], *r[(i + 1) % len(r)]) for r in rs for i in range(len(r))) / Q


def inside(rs, x, y):
    return in_rings(rs, x * Q, y * Q)


def deepest(rs):
    """the point furthest from the outline of the largest piece"""
    main = max(rs, key=area2); x0, y0, x1, y1 = (v / Q for v in bbox([main])); step = max(x1 - x0, y1 - y0) / 24; best = (-1, 0, 0)
    for _ in range(3):
        cand = []
        gx = np.arange(x0, x1, step); gy = np.arange(y0, y1, step)
        for x in gx:
            for y in gy:
                if inside(rs, x, y):
                    cand.append((edge_dist([main], x, y), x, y))
        if cand:
            best = max(best, max(cand))
        _, bx, by = best; x0, x1, y0, y1 = bx - step, bx + step, by - step, by + step; step /= 5
    return round(best[1], 1), round(best[2], 1), best[0]


class Roads:
    """Shortest easy path between two cities over the land of both, on a grid of three cells per map unit."""
    K = 3

    def __init__(self, P):
        self.P = P; self.box = {i: bbox(rs) for i, rs in P.rings.items()}
        self.h = np.asarray(Image.open(DATA / 'terrain_data.png'))[:, :, 0].astype(float)

    def path(self, a, b, A, B):
        K = self.K; ra, rb = self.P.rings[a], self.P.rings[b]
        x0, y0, x1, y1 = bbox(ra + rb); x0, y0, x1, y1 = x0 / Q - 2, y0 / Q - 2, x1 / Q + 2, y1 / Q + 2
        W, H = int((x1 - x0) * K) + 2, int((y1 - y0) * K) + 2
        im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
        for rs in (ra, rb):
            for r in rs:
                d.polygon([((x / Q - x0) * K, (y / Q - y0) * K) for x, y in r], fill=1 if area2(r) > 0 else 0)
        land = np.asarray(im) > 0
        im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
        for i, rs in self.P.rings.items():
            bx = self.box[i]
            if bx[0] / Q < x1 and bx[2] / Q > x0 and bx[1] / Q < y1 and bx[3] / Q > y0:
                for r in rs:
                    if area2(r) > 0:
                        d.polygon([((x / Q - x0) * K, (y / Q - y0) * K) for x, y in r], fill=1)
        dry = land | (np.asarray(im) > 0)
        depth = land.copy(); cost = np.where(land, 1.0, np.where(dry, 5.0, 60.0))
        for add in (1.2, 0.6):          # keep off the coast and the border where there is room
            e = depth.copy(); e[1:] &= depth[:-1]; e[:-1] &= depth[1:]; e[:, 1:] &= depth[:, :-1]; e[:, :-1] &= depth[:, 1:]
            cost[depth & ~e] += add; depth = e
        s = (int((A[0] - x0) * K), int((A[1] - y0) * K)); g = (int((B[0] - x0) * K), int((B[1] - y0) * K))
        hx = lambda c: min(self.h.shape[1] - 1, max(0, int(x0 + c[0] / K))); hy = lambda c: min(self.h.shape[0] - 1, max(0, int(y0 + c[1] / K)))
        dist = {s: 0}; prev = {}; q = [(0, s)]
        while q:
            dd, c = heapq.heappop(q)
            if c == g:
                break
            if dd > dist[c]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                n = (c[0] + dx, c[1] + dy)
                if not (0 <= n[0] < W and 0 <= n[1] < H):
                    continue
                slope = abs(self.h[hy(n), hx(n)] - self.h[hy(c), hx(c)]) / 12
                nd = dd + math.hypot(dx, dy) * (cost[n[1], n[0]] + slope)
                if nd < dist.get(n, 1e18):
                    dist[n] = nd; prev[n] = c; heapq.heappush(q, (nd, n))
        cells = [g]
        while cells[-1] != s:
            cells.append(prev[cells[-1]])
        cells.reverse()
        wet = sum(not dry[y, x] for x, y in cells)
        pts = [(round(A[0] * 20), round(A[1] * 20))]
        for i, c in enumerate(cells[1:-1], 1):
            p, n = cells[i - 1], cells[i + 1]
            if (c[0] - p[0], c[1] - p[1]) != (n[0] - c[0], n[1] - c[1]):
                pts.append((round((x0 + (c[0] + .5) / K) * 20), round((y0 + (c[1] + .5) / K) * 20)))
        pts.append((round(B[0] * 20), round(B[1] * 20)))
        flat = list(pts[0])
        for (px, py), (nx, ny) in zip(pts, pts[1:]):
            if (px, py) != (nx, ny):
                flat += [nx - px, ny - py]
        return flat, wet


def road_points(p):
    x, y = p[0], p[1]; out = [(x / 20, y / 20)]
    for i in range(2, len(p), 2):
        x += p[i]; y += p[i + 1]; out.append((x / 20, y / 20))
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--report'); ap.add_argument('--cuts', default='map_border_cuts'); args = ap.parse_args()
    msrc, mm, T = read('map_data.js', 'TERRITORIES'); by = {t['id']: t for t in T}
    if NEW and NEW[0]['id'] in by or getattr(CUTS, 'MARK', None) and CUTS.MARK in msrc:
        sys.exit('the corrections are already in the map')
    zsrc, zm, Z = read('sea_zones.js', 'SEA_ZONES'); _, tzm, TZ = read('sea_zones.js', 'TERRITORY_ZONES'); zone = {z['id']: z for z in Z}
    rsrc, rm, R = read('roads.js', 'ROADS'); wsrc, wm, W = read('town_sites.js', 'TOWN_SITES')
    rep = defaultdict(list)

    # 1. outlines
    P = Partition({t['id']: t['d'] for t in T}); before = {i: rs for i, rs in P.rings.items()}
    shared0 = P.shared(); changed = set(); groups = []
    for m in MOVES:
        if groups and groups[-1][0][0] == m[0]:
            groups[-1].append(m)
        else:
            groups.append([m])
    for g in groups + ([STATES] if STATES else []):
        changed |= P.apply([(a, b, rough([grid(q) for q in poly])) for a, b, poly in g])
    assert not P.check(), 'borders cross'
    area = {i: rings_area(rs) for i, rs in P.rings.items()}; area0 = {i: rings_area(rs) for i, rs in before.items()}
    moved = {i for i in changed if i not in area0 or abs(area[i] - area0[i]) > 0.05}
    if getattr(CUTS, 'MARK', None):
        moved |= set(CITY)               # a city may move without a border

    # 2. population goes with the land: how much of each territory went where (counted on a grid of four cells per unit)
    ids = sorted(by.keys() | P.rings.keys(), key=int); num = {i: k + 1 for k, i in enumerate(ids)}

    def raster(rings):
        im = Image.new('I', (7200, 3040), 0); d = ImageDraw.Draw(im)
        for i in moved:
            for r in sorted(rings.get(i, []), key=lambda r: -abs(area2(r))):
                d.polygon([(x / Q * 4, y / Q * 4) for x, y in r], fill=num[i] if area2(r) > 0 else 0)
        return np.asarray(im)
    ra, rb = raster(before), raster(P.rings); flow = defaultdict(dict)
    for i in moved & set(before):
        n = np.bincount(rb[ra == num[i]], minlength=len(ids) + 1); tot = n.sum()
        for k in np.nonzero(n)[0]:
            if k and ids[k - 1] != i and n[k] / tot > 0.003:
                flow[i][ids[k - 1]] = float(n[k] / tot)
    pop = {i: by[i]['pop'] for i in by}; pop1 = defaultdict(float)
    for i in by:
        out = sum(flow[i].values()) if i in flow else 0
        pop1[i] += pop[i] * (1 - out)
        for j, f in (flow.get(i) or {}).items():
            pop1[j] += pop[i] * f
    for group in POP_SHARE:          # the states of one old land share its people as they really do
        tot = group['total'] if 'total' in group else sum(pop1[i] for i in group['share']); s = sum(group['share'].values())
        for i, v in group['share'].items():
            pop1[i] = tot * v / s

    # 3. the territory records
    for n in NEW:
        par = by[n['like']]; t = {k: par[k] for k in par}
        t.update(id=n['id'], name=n['name'], country=n['country'], terrain=n['terrain'], fertility=n['fertility'], sea=[], adj=[]); T.append(t); by[n['id']] = t
    ratio = lambda i: by[i]['area'] / area0[i] if i in area0 else 1.03
    k_area = {i: ratio(i) for i in moved}
    for i in sorted(changed):
        t = by[i]; t['d'] = P.d[i]
        if i in moved:
            t['area'] = round(area[i] * min(1.1, max(0.95, k_area[i])), 1); t['pop'] = round(pop1[i], 1)
    for i, (old, new) in NAMES.items():
        assert by[i]['name'] == old, (i, by[i]['name'], old); by[i]['name'] = new
    for i, v in FERTILITY.items():
        by[i]['fertility'] = v
    for i in sorted(moved, key=int):
        t = by[i]; at = CITY.get(i); was = (t['lx'], t['ly'])
        if at:
            x, y = (round(v, 1) for v in XY(*at)); assert inside(P.rings[i], x, y), f'{i} {t["name"]}: city outside its land'
            assert edge_dist(P.rings[i], x, y) >= 0.35, f'{i} {t["name"]}: city only {edge_dist(P.rings[i], x, y):.2f} from the border'
            t['lx'], t['ly'] = x, y
        elif i not in area0 or not inside(P.rings[i], *was) or edge_dist(P.rings[i], *was) < 1.0:
            x, y, _ = deepest(P.rings[i]); t['lx'], t['ly'] = x, y
        if (t['lx'], t['ly']) != was:
            rep['cities'].append([i, t['name'], list(was), [t['lx'], t['ly']]])

    # 4. neighbours: whoever shares a border. Links that never needed one (straits, corners, the map seam) stay.
    shared = P.shared(); nb = defaultdict(set)
    for (a, b), L in shared.items():
        nb[a].add(b)
    pairs0 = {(a, b) for a in by for b in by[a]['adj']}
    for i in changed:
        t = by[i]; keep = set()
        for n in t['adj']:
            if n in nb[i] or n not in by:
                continue
            if (i, n) not in shared0 and min(edge_dist(P.rings[i], x / Q, y / Q) for r in P.rings[n] for x, y in r) < 0.02 or (i, n) not in shared0 and not any(q in moved for q in (i, n)):
                keep.add(n)
        t['adj'] = sorted(nb[i] | keep)
    for i in list(by):
        for n in list(by[i]['adj']):
            if i not in by[n]['adj']:
                (by[n]['adj'].append(i), by[n]['adj'].sort()) if n not in changed else by[i]['adj'].remove(n)
    pairs1 = {(a, b) for a in by for b in by[a]['adj']}
    rep['new neighbours'] = sorted([a, b, by[a]['name'], by[b]['name'], round(shared.get((a, b), 0), 2)] for a, b in pairs1 - pairs0 if a < b)
    rep['no longer neighbours'] = sorted([a, b, by[a]['name'], by[b]['name']] for a, b in pairs0 - pairs1 if a < b)
    for t in T:
        t['sea'] = [n for n in t['sea'] if n not in t['adj']]

    # 5. sea links: coast edges of a changed land that lie within reach of a sea its old land, or the land it grew from, already touched
    E = P.edges(); coast = defaultdict(list)
    for (a, b), (l, r) in E.items():
        if (l is None) != (r is None):
            coast[l or r].append((a, b))
    zr = {z['id']: [[tuple(map(float, p.split(','))) for p in q.replace('Z', '').replace('L', ' ').split()] for q in z['d'].split('M') if q.strip()] for z in Z}

    def zdist(zid, x, y):
        rs = zr[zid]
        if in_rings(rs, x, y):
            return 0
        return min(seg_dist(x, y, *r[k], *r[(k + 1) % len(r)]) for r in rs for k in range(len(r)))
    src_of = defaultdict(set)
    for i, to in flow.items():
        for j in to:
            src_of[j].add(i)
    for n in NEW:
        src_of[n['id']] |= {n['like'], *n.get('near', [])}
    tz1 = {i: list(v) for i, v in TZ.items()}
    E0 = Partition({k: '' for k in ()}); E0.rings = before; coast0 = defaultdict(set)
    for (a, b), (l, r) in E0.edges().items():
        if (l is None) != (r is None):
            coast0[l or r].add((a, b))
    for i in sorted(moved, key=int):
        if i in before and coast0[i] == set(coast[i]):
            continue                     # its own shore did not change
        cand = set(TZ.get(i, [])) | {z for j in src_of[i] for z in TZ.get(j, [])}; got = []
        for z in sorted(cand):
            L = 0
            for a, b in coast[i]:
                mx, my = (a[0] + b[0]) / 2 / Q, (a[1] + b[1]) / 2 / Q
                if zdist(z, mx, my) <= CONTACT:
                    L += math.hypot(a[0] - b[0], a[1] - b[1]) / Q
            if L >= 0.7:
                got.append(z)
        if i in KEEP_COAST:
            got = sorted(set(got) | set(TZ.get(i, [])))
        if got != sorted(TZ.get(i, [])):
            rep['seas'].append([i, by[i]['name'], TZ.get(i, []), got])
        if got:
            tz1[i] = got
        else:
            tz1.pop(i, None)
        by[i]['coastal'] = bool(got)
    for z in Z:
        z['land'] = [t for t in z['land'] if z['id'] in tz1.get(t, [])] + sorted((t for t in moved if z['id'] in tz1.get(t, []) and t not in z['land']), key=int)
    tz1 = dict(sorted(tz1.items(), key=lambda kv: int(kv[0])))

    # 6. roads
    city = lambda i: (by[i]['lx'], by[i]['ly']); RD = Roads(P); keep = []; redo = set()
    have = set()
    for r in R:
        a, b = r['a'], r['b']
        if (a, b) not in pairs1:
            rep['roads gone'].append([a, b]); continue
        have |= {(a, b), (b, a)}
        if a in moved or b in moved:
            pts = road_points(r['p']); bad = math.dist(pts[0], city(a)) > 0.2 or math.dist(pts[-1], city(b)) > 0.2
            if not bad and not r.get('f'):
                bad = any(not (inside(P.rings[a], x, y) or inside(P.rings[b], x, y)) and min(edge_dist(P.rings[a], x, y), edge_dist(P.rings[b], x, y)) > 0.15 for x, y in pts)
            if bad:
                redo.add((a, b)); continue
        keep.append(r)
    for a, b in sorted(pairs1 - have):
        if a < b and (a, b) not in pairs0:
            redo.add((a, b))
    for a, b in sorted(redo):
        p, wet = RD.path(a, b, city(a), city(b)); r = {'a': a, 'b': b, 'p': p}
        if wet > 2:
            r['f'] = 1; rep['roads over water'].append([a, b, by[a]['name'], by[b]['name'], wet])
        keep.append(r)
    rep['roads drawn'] = len(redo)

    # 7. towns stand still while the border moves
    lines = defaultdict(list)
    for r in keep:
        if not r.get('f'):
            pts = road_points(r['p'])
            for a, b in ((r['a'], r['b']), (r['b'], r['a'])):
                lines[a].append((b, pts))

    def snap(i, x, y, reach=1.2):
        """the nearest road point on own land, and the neighbour that road leads to"""
        best = (reach, x, y, None); far = (1e9, None)
        for n, pts in lines[i]:
            for (ax, ay), (bx, by_) in zip(pts, pts[1:]):
                m = max(1, int(math.hypot(bx - ax, by_ - ay) / 0.3))
                for k in range(m + 1):
                    qx, qy = ax + (bx - ax) * k / m, ay + (by_ - ay) * k / m; dd = math.hypot(qx - x, qy - y)
                    if dd < far[0]:
                        far = (dd, n)
                    if dd < best[0] and inside(P.rings[i], qx, qy) and edge_dist(P.rings[i], qx, qy) > 0.15:
                        best = (dd, qx, qy, n)
        return round(best[1], 1), round(best[2], 1), best[3] or far[1]
    spare = defaultdict(list); lost = defaultdict(list)      # spare: real towns of the new shape, from TOWNS
    renamed = {new for _, new in NAMES.values()}; todo = set(moved)
    claimed = {n: i for i, L in TOWNS.items() for n, *_ in L} if getattr(CUTS, 'MARK', None) else {}      # a town stands in one land only
    lost_to = lambda i, s: claimed.get(s['n'], i) != i and claimed[s['n']] in by[i]['adj']
    for i in W:                      # neighbours that kept their shape: a road that is gone, or a town that is now a city next door
        for k, s in enumerate(W[i]):
            if i not in moved and (s['n'] in renamed or lost_to(i, s)):
                lost[i].append(k); todo.add(i)
            elif i not in moved and s['r'] and s['r'] not in by[i]['adj']:
                s['r'] = snap(i, s['x'], s['y'])[2]
    for i in sorted(moved & set(W), key=int):
        for k, s in enumerate(W[i]):
            if s['n'] in renamed and s['n'] != by[i]['name'] or lost_to(i, s):
                lost[i].append(k); continue
            if inside(P.rings[i], s['x'], s['y']):
                if s['r'] not in by[i]['adj']:
                    s['r'] = snap(i, s['x'], s['y'])[2]
                continue
            lost[i].append(k)
    for i, L in TOWNS.items():       # real towns for the lands that need some
        for n, la, lo, k in L:
            x, y = XY(la, lo)
            if not inside(P.rings[i], x, y):
                rep['town outside its land'].append([n, i, by[i]['name'], round(edge_dist(P.rings[i], x, y), 2)]); continue
            spare[i].append({'n': n, 'x': x, 'y': y, 'k': k, 'r': None, 'h': 1})
    for i in sorted(todo, key=int):
        own = W.setdefault(i, []); names = {s['n'] for k, s in enumerate(own) if k not in lost[i]} | {by[i]['name']}
        pool = [s for s in sorted(spare[i], key=lambda s: -s['k']) if s['n'] not in names]
        placed = [(s['x'], s['y']) for k, s in enumerate(own) if k not in lost[i]] + [city(i)]

        def take():
            while pool:
                s = pool.pop(0)
                if s['n'] in names:
                    continue
                x, y, r = snap(i, s['x'], s['y'])
                if not inside(P.rings[i], x, y):
                    x, y, r = snap(i, s['x'], s['y'], 3)
                if not inside(P.rings[i], x, y) or min(math.dist((x, y), p) for p in placed) < 0.9:
                    continue
                placed.append((x, y)); names.add(s['n']); return {'n': s['n'], 'x': x, 'y': y, 'k': s['k'], 'r': r, 'h': 1}
            return None
        for k in lost[i]:
            s = take(); old = own[k]
            if not s:                  # nobody real left: a waystation on the road, as the generator names them
                best = None; name = next(n for n in (f'{by[i]["name"]} {w}' for w in ('Crossing', 'Ford', 'Market', 'Post', 'Bridge')) if n not in names); names.add(name)
                for n, pts in lines[i]:
                    for q in pts[1:-1]:
                        if inside(P.rings[i], *q) and edge_dist(P.rings[i], *q) > 0.3:
                            dd = min(math.dist(q, p) for p in placed)
                            if dd > 0.9 and (best is None or dd > best[0]):
                                best = (dd, q, n)
                if best:
                    s = {'n': name, 'x': round(best[1][0], 1), 'y': round(best[1][1], 1), 'k': 0, 'r': best[2], 'h': 0}; placed.append(best[1])
                else:
                    x, y, _ = deepest(P.rings[i]); s = {'n': name, 'x': x, 'y': y, 'k': 0, 'r': by[i]['adj'][0] if by[i]['adj'] else None, 'h': 0}
            own[k] = s; rep['towns'].append([i, by[i]['name'], old['n'], s['n']])
        while len(own) < 4:
            s = take()
            if not s:
                break
            own.append(s); rep['towns'].append([i, by[i]['name'], None, s['n']])
        if not own:
            del W[i]

    # 8. landmarks must still stand where their card says
    lm = (DATA / 'landmarks.js').read_text(encoding='utf-8')
    for x, y, tid, name in ((float(a), float(b), c, n) for n, a, b, c in re.findall(r'"name":"([^"]+)","x":([\d.]+),"y":([\d.]+),"tid":"(\d+)"', lm)):
        if tid in moved and not inside(P.rings[tid], x, y):
            rep['landmark left its land'].append([name, tid, next((j for j in moved if inside(P.rings[j], x, y)), None)])

    # write
    J = lambda v, a=False: json.dumps(v, ensure_ascii=a, separators=(',', ':'))
    head = msrc[:mm.start(1)].replace('map v3 (807 territories)', f'map v3 (807 territories, {len(T)} since December 2026)')
    head = head.replace(' Ids, count and the area field are unchanged. */', ' Ids, count and the area field are unchanged.\n * December 2026, tools/map_border_redraw.py: 28 borders redrawn along the real ones and seven US states added. */')
    if getattr(CUTS, 'MARK', None):
        at = head.index('*/', head.index('Ids, count and the area field')); head = head[:at].rstrip() + '\n * ' + CUTS.MARK + ' ' + head[at:]
    (DATA / 'map_data.js').write_text(head + J(T, True) + msrc[mm.end(1):], encoding='utf-8', newline='\n')
    s = zsrc[:zm.start(1)] + J(Z) + zsrc[zm.end(1):]; m2 = re.search(r'^export const TERRITORY_ZONES = (\{.*\});[ \t]*$', s, re.M)
    (DATA / 'sea_zones.js').write_text(s[:m2.start(1)] + J(tz1) + s[m2.end(1):], encoding='utf-8', newline='\n')
    (DATA / 'roads.js').write_text(rsrc[:rm.start(1)] + J(keep) + rsrc[rm.end(1):], encoding='utf-8', newline='\n')
    n = sum(map(len, W.values())); s = wsrc[:wm.start(1)] + J(W) + wsrc[wm.end(1):]
    s = re.sub(r'TOWN_SITE_COUNT = \d+', f'TOWN_SITE_COUNT = {n}', s); s = re.sub(r'\d+ sites, \d+ named after real towns', f'{n} sites, {sum(t["h"] == 1 for L in W.values() for t in L)} named after real towns', s)
    (DATA / 'town_sites.js').write_text(s, encoding='utf-8', newline='\n')
    rep['changed'] = sorted(([i, by[i]['name'], round(area0.get(i, 0), 1), round(area[i], 1), pop.get(i, 0), by[i]['pop']] for i in moved), key=lambda r: int(r[0]))
    rep['small pieces joined'] = getattr(P, 'crumbs', [])
    rep['territories'] = len(T)
    if args.report:
        Path(args.report).write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding='utf-8', newline='\n')
    print(len(T), 'territories;', len(moved), 'reshaped;', len(redo), 'roads drawn;', n, 'towns')


KEEP_COAST = {'1059', '1083'}   # Philadelphia and Baltimore are ports on bays the map does not draw
if __name__ == '__main__':
    main()
