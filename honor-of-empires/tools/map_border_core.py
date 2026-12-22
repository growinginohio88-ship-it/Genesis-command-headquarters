"""Planar border editing for web/src/data/map_data.js, standard library only (used by tools/map_border_redraw.py).

The map is one planar partition: neighbours share exactly the same vertices. An edit is a list of moves
(from, to, polygon): the part of `from` inside the polygon goes to `to`. `from` None draws new land out of open water,
`to` None opens water. Every edit works on the shared edges, never on two outlines apart from each other, so the result
is again one partition. Coordinates are whole hundredths of a map unit, the precision of the data file.
"""
import math, random
from collections import defaultdict

Q = 100   # grid steps per map unit


def parse(d):
    return [[tuple(int(round(float(v) * Q)) for v in p.split(',')) for p in r.strip('Z').split('L')] for r in d.split('M') if r.strip('Z')]


def fmt(v):
    s = f'{v / Q:.2f}'.rstrip('0').rstrip('.')
    return s or '0'


def area2(r):
    return sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r)))


def rings_area(rs):
    return sum(area2(r) for r in rs) / 2 / Q / Q


def to_d(rs):
    outer = sorted([r for r in rs if area2(r) > 0], key=lambda r: -area2(r)); holes = [r for r in rs if area2(r) < 0]
    return ''.join('M' + 'L'.join(f'{fmt(x)},{fmt(y)}' for x, y in r) + 'Z' for r in outer + holes)


def in_rings(rs, x, y):
    c = False
    for r in rs:
        j = len(r) - 1
        for i in range(len(r)):
            xi, yi = r[i]; xj, yj = r[j]
            if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
                c = not c
            j = i
    return c


def bbox(rs):
    X = [p[0] for r in rs for p in r]; Y = [p[1] for r in rs for p in r]
    return min(X), min(Y), max(X), max(Y)


def rough(pts, straight=False, step=60, amp=0.13, closed=True):
    """A hand-drawn line gets the small bends the rest of the map has. The bends depend only on the two end points,
    so two moves that use the same line get the same bends."""
    out = []
    n = len(pts) if closed else len(pts) - 1
    for i in range(n):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        out.append(a)
        if straight:
            continue
        lo, hi = sorted((a, b)); rnd = random.Random(f'{lo}|{hi}')

        def split(p, q):
            L = math.hypot(q[0] - p[0], q[1] - p[1])
            if L <= step * 1.5 or L > 2500:   # very long sides are the loose outer sides of a move, not a border
                return []
            k = rnd.uniform(-amp, amp); t = rnd.uniform(0.42, 0.58)
            m = (round(p[0] + (q[0] - p[0]) * t - (q[1] - p[1]) * k), round(p[1] + (q[1] - p[1]) * t + (q[0] - p[0]) * k))
            return split(p, m) + [m] + split(m, q)
        mid = split(lo, hi)
        out += mid if (lo, hi) == (a, b) else mid[::-1]
    if not closed:
        out.append(pts[-1])
    return out


def _cross_param(a, b, c, d):
    """Proper or touching intersection of ab with cd as a point, or None. Collinear overlaps are handled by end points."""
    rx, ry = b[0] - a[0], b[1] - a[1]; sx, sy = d[0] - c[0], d[1] - c[1]
    den = rx * sy - ry * sx
    if den == 0:
        return None
    qx, qy = c[0] - a[0], c[1] - a[1]
    t = (qx * sy - qy * sx) / den; u = (qx * ry - qy * rx) / den
    if -1e-12 <= t <= 1 + 1e-12 and -1e-12 <= u <= 1 + 1e-12:
        return a[0] + t * rx, a[1] + t * ry
    return None


def _near_seg(p, a, b, tol):
    dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy
    t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L if L else 0
    return 0 < t < 1 and math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]) <= tol


class Partition:
    def __init__(self, shapes):
        """shapes: id -> path string"""
        self.d = dict(shapes)
        self.rings = {i: parse(d) for i, d in shapes.items()}

    def edges(self):
        E = {}
        for i, rs in self.rings.items():
            for r in rs:
                for k in range(len(r)):
                    a, b = r[k], r[(k + 1) % len(r)]
                    if a == b:
                        continue
                    key, side = ((a, b), 0) if a < b else ((b, a), 1)
                    e = E.setdefault(key, [None, None])
                    if e[side] is not None:
                        raise ValueError(f'two lands on one side of {key}: {e[side]} and {i}')
                    e[side] = i          # side 0 = the interior side of travel a -> b
        return E

    def apply(self, moves, snap=8, crumb=0.6, keep_crumbs=()):
        """moves: [(from, to, [points in grid steps])]. Returns the set of changed ids."""
        old = {i: rs for i, rs in self.rings.items()}
        boxes = {i: bbox(rs) for i, rs in old.items()}
        E = self.edges()
        cuts = [m[2] for m in moves]
        cbox = [bbox([c]) for c in cuts]
        # snap cut vertices onto near map vertices
        cell = 50; grid = defaultdict(list)
        for i, rs in old.items():
            for r in rs:
                for p in r:
                    grid[p[0] // cell, p[1] // cell].append(p)

        def snapped(p):
            best, bd = p, snap + 1e-9
            for gx in (-1, 0, 1):
                for gy in (-1, 0, 1):
                    for q in grid.get((p[0] // cell + gx, p[1] // cell + gy), ()):
                        dd = math.hypot(p[0] - q[0], p[1] - q[1])
                        if dd < bd:
                            best, bd = q, dd
            return best
        cuts = [[snapped(p) for p in c] for c in cuts]
        key_of = lambda p, q: (p, q) if p < q else (q, p)
        live = set(E); is_cut = set()
        for c in cuts:
            for i in range(len(c)):
                a, b = c[i], c[(i + 1) % len(c)]
                if a != b:
                    is_cut.add(key_of(a, b)); live.add(key_of(a, b))
        child = {}        # a split segment -> its points in order, first to last
        G = 400

        def cells(k):
            (ax, ay), (bx, by) = k
            return [(gx, gy) for gx in range(min(ax, bx) // G, max(ax, bx) // G + 1) for gy in range(min(ay, by) // G, max(ay, by) // G + 1)]
        for _ in range(30):
            gridc = defaultdict(list)
            for k in is_cut:
                for g in cells(k):
                    gridc[g].append(k)
            split = defaultdict(set)
            for k in live:
                seen = set()
                for g in cells(k):
                    for c in gridc.get(g, ()):
                        if c == k or c in seen:
                            continue
                        seen.add(c)
                        touch = False
                        for p in c:
                            if p not in k and _near_seg(p, k[0], k[1], 1.0):
                                split[k].add(p); touch = True
                        for p in k:
                            if p not in c and _near_seg(p, c[0], c[1], 1.0):
                                split[c].add(p); touch = True
                        if touch or k[0] in c or k[1] in c:
                            continue
                        x = _cross_param(k[0], k[1], c[0], c[1])
                        if x is not None:
                            p = (round(x[0]), round(x[1]))
                            for e in (c, k):      # prefer an existing end point close by, a map vertex first
                                for q in e:
                                    if math.hypot(q[0] - x[0], q[1] - x[1]) <= 2:
                                        p = q
                            for e in (k, c):
                                if p not in e:
                                    split[e].add(p)
            if not split:
                break
            for k, ps in split.items():
                a, b = k
                chain = [a] + sorted(ps, key=lambda p: (p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) + [b]
                child[k] = chain; live.discard(k); cut = k in is_cut; is_cut.discard(k)
                for p, q in zip(chain, chain[1:]):
                    live.add(key_of(p, q))
                    if cut:
                        is_cut.add(key_of(p, q))
        else:
            raise ValueError('noding did not settle')

        def expand(p, q, depth=0):
            k = key_of(p, q)
            if k not in child:
                return [q]
            if depth > 40:
                raise ValueError(f'endless split at {k}')
            chain = child[k] if k == (p, q) else child[k][::-1]
            return [z for u, v in zip(chain, chain[1:]) for z in expand(u, v, depth + 1)]
        cuts = [[z for i in range(len(c)) if c[i] != c[(i + 1) % len(c)] for z in expand(c[i], c[(i + 1) % len(c)])] for c in cuts]
        cbox = [bbox([c]) for c in cuts]
        along = defaultdict(dict); segs = {}
        for ci, c in enumerate(cuts):
            pos = area2(c) > 0
            for i in range(len(c)):
                a, b = c[i], c[(i + 1) % len(c)]
                along[key_of(a, b)][ci] = (0 if a < b else 1) if pos else (1 if a < b else 0)   # the side that lies inside cut ci
                segs[key_of(a, b)] = ('c',)
        for (a, b), (L, R) in E.items():
            p = a
            for q in expand(a, b):
                k = key_of(p, q); v = ('t', (a, b), not p < q)
                if k in segs and segs[k][0] == 't':
                    raise ValueError(f'two borders fell together at {k}')
                segs[k] = v; p = q
        # owners on both sides
        ids = list(old)

        def owner_at(x, y):
            for i in ids:
                bx = boxes[i]
                if bx[0] <= x <= bx[2] and bx[1] <= y <= bx[3] and in_rings(old[i], x, y):
                    return i
            return None
        kept = {}
        for k, src in segs.items():
            mx, my = (k[0][0] + k[1][0]) / 2, (k[0][1] + k[1][1]) / 2
            if src[0] == 't':
                o = E[src[1]]
                L, R = (o[1], o[0]) if len(src) > 2 and src[2] else (o[0], o[1])
            else:
                L = R = owner_at(mx, my)
            res = []
            for side, o in ((0, L), (1, R)):
                for ci, (frm, to, _) in enumerate(moves):
                    if o != frm:
                        continue
                    if ci in along.get(k, ()):
                        ins = along[k][ci] == side
                    else:
                        b = cbox[ci]
                        ins = b[0] - 20 <= mx <= b[2] + 20 and b[1] - 20 <= my <= b[3] + 20 and in_rings([cuts[ci]], mx, my)
                    if ins:
                        o = to
                res.append(o)
            if res[0] != res[1]:
                kept[k] = [res[0], res[1], src]
        self._settle(kept, old, crumb, set(keep_crumbs))
        return self.changed

    # ---- from edges back to rings ----
    @staticmethod
    def trace(kept):
        out = defaultdict(lambda: defaultdict(list))
        for (a, b), (L, R, *_) in kept.items():
            if L is not None:
                out[L][a].append(b)
            if R is not None:
                out[R][b].append(a)
        rings = {}
        for i, nx in out.items():
            rs = []; used = set()
            for s in sorted(nx):
                for t in list(nx[s]):
                    if (s, t) in used:
                        continue
                    r = [s]; a, b = s, t; used.add((a, b))
                    while b != s or len([q for q in nx[b] if (b, q) not in used]) and False:
                        r.append(b)
                        opts = [q for q in nx[b] if (b, q) not in used]
                        if not opts:
                            raise ValueError(f'open ring in {i} at {b}')
                        if len(opts) > 1:
                            back = math.atan2(a[1] - b[1], a[0] - b[0])
                            # interior lies on the cross > 0 side of travel: sweep from the way back towards it
                            opts.sort(key=lambda q: (back - math.atan2(q[1] - b[1], q[0] - b[0])) % (2 * math.pi) or 2 * math.pi)
                        a, b = b, opts[0]; used.add((a, b))
                    rs.append(r)
            rings[i] = rs
        return rings

    def _settle(self, kept, old, crumb, keep_crumbs):
        orig_pts = {p for rs in old.values() for r in rs for p in r}
        for _ in range(12):
            rings = self.trace(kept)
            # crumbs: small pieces a cut left behind join the neighbour they touch most
            todo = {}
            for i, rs in rings.items():
                if i in keep_crumbs:
                    continue
                was = {frozenset(r) for r in old.get(i, [])}
                pos = [r for r in rs if area2(r) > 0]
                for r in pos:
                    if len(pos) > 1 and area2(r) / 2 / Q / Q < crumb and frozenset(r) not in was and not any(frozenset(r) <= w for w in was if len(r) == len(w)):
                        n = defaultdict(float)
                        for k in range(len(r)):
                            a, b = r[k], r[(k + 1) % len(r)]; key = (a, b) if a < b else (b, a); e = kept[key]
                            o = e[1] if e[0] == i and a < b else e[0]
                            n[o] += math.hypot(a[0] - b[0], a[1] - b[1])
                        n.pop(i, None)
                        best = max(((v, str(o)) for o, v in n.items() if o is not None), default=None)
                        todo[i, tuple(r)] = best[1] if best else None
            if not todo:
                break
            for (i, r), to in todo.items():
                for k in range(len(r)):
                    a, b = r[k], r[(k + 1) % len(r)]; key, side = ((a, b), 0) if a < b else ((b, a), 1)
                    if key in kept and kept[key][side] == i:
                        kept[key][side] = to
                        if kept[key][0] == kept[key][1]:
                            del kept[key]
            self.crumbs = getattr(self, 'crumbs', []) + [(i, to, round(area2(list(r)) / 2 / Q / Q, 3)) for (i, r), to in todo.items()]
        # split points that no longer separate anything go away again
        inc = defaultdict(list)
        for k in kept:
            inc[k[0]].append(k); inc[k[1]].append(k)
        for p in list(inc):
            if p in orig_pts or len(inc[p]) != 2:
                continue
            k1, k2 = inc[p]; s1, s2 = kept[k1][2], kept[k2][2]
            if s1[0] == 't' and s2[0] == 't' and s1[1] == s2[1]:
                a = k1[0] if k1[1] == p else k1[1]; b = k2[0] if k2[1] == p else k2[1]
                if a == b:
                    continue
                v = kept.pop(k1); kept.pop(k2)
                fwd1 = (k1[0] == a)                     # travel a -> p equals key order
                L, R = (v[0], v[1]) if fwd1 else (v[1], v[0])
                nk = (a, b) if a < b else (b, a)
                kept[nk] = [L, R, v[2]] if a < b else [R, L, v[2]]
                inc[a].remove(k1); inc[b].remove(k2); inc[a].append(nk); inc[b].append(nk); inc[p] = []
        rings = self.trace(kept)
        self.changed = set()
        es = lambda rs: {(r[k], r[(k + 1) % len(r)]) for r in rs for k in range(len(r)) if r[k] != r[(k + 1) % len(r)]}
        for i in set(rings) | set(old):
            if i not in rings:
                raise ValueError(f'{i} lost all its land')
            if i not in old or es(rings[i]) != es(old[i]):
                self.changed.add(i); self.rings[i] = rings[i]; self.d[i] = to_d(rings[i])
        self.kept = kept

    def shared(self):
        """(a, b) -> length of the common border in map units, both orders"""
        out = defaultdict(float)
        for (p, q), (l, r) in self.edges().items():
            if l and r:
                L = math.hypot(p[0] - q[0], p[1] - q[1]) / Q; out[l, r] += L; out[r, l] += L
        return out

    def check(self):
        """No two edges may cross away from their ends."""
        E = list(self.edges()); G = 300; grid = defaultdict(list); bad = []
        for k in E:
            (ax, ay), (bx, by) = k
            for gx in range(min(ax, bx) // G, max(ax, bx) // G + 1):
                for gy in range(min(ay, by) // G, max(ay, by) // G + 1):
                    grid[gx, gy].append(k)
        seen = set()
        for L in grid.values():
            for i in range(len(L)):
                for j in range(i):
                    a, b = L[i], L[j]
                    if a[0] in b or a[1] in b:
                        continue
                    if min(a[0][0], a[1][0]) > max(b[0][0], b[1][0]) or max(a[0][0], a[1][0]) < min(b[0][0], b[1][0]) or min(a[0][1], a[1][1]) > max(b[0][1], b[1][1]) or max(a[0][1], a[1][1]) < min(b[0][1], b[1][1]):
                        continue
                    if _cross_param(*a, *b) is not None and (min(a, b), max(a, b)) not in seen:
                        seen.add((min(a, b), max(a, b))); bad.append((a, b))
        return bad
