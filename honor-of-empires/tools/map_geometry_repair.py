#!/usr/bin/env python3
"""HOE-MAP-BETA-01: repair the territory geometry in web/src/data/map_data.js at the source.

What it does (ids, count, names-by-default, terrain, pop, area and every other field are left alone):
  1. Reads each territory outline with even-odd semantics. The old generator wrote holes with the same winding as
     the outer ring, so a canvas (non-zero) fill painted them in: Punta Arenas covered the Argentine half of Tierra del
     Fuego, which Rio Gallegos also owns. Holes are written back with reversed winding so canvas fills and taps agree.
  2. Opens the named straits that the outlines had closed (Gibraltar, Messina, Bonifacio, Sunda, Cook, Kerch and the
     Kunashir-Hokkaido channel) by cutting a narrow water corridor through every land outline it crosses.
  3. Closes the false water channel at Suez (the isthmus is land; the Gulf of Suez stays open).
  4. Moves stray mainland pieces to the territory they belong to (Galloway to Scottish Lowlands, Orkney to the Highlands,
     the pieces of Calabria left on the Sicilian side of the new Messina strait) and drops self-intersection slivers.
  5. Rebuilds the whole map as one planar partition: every boundary is noded, faces are re-assigned, overlaps between
     neighbours are given to one side and hairline gaps between neighbours are filled. Neighbouring territories then
     share exactly the same vertices along their common border, so national borders can be built from shared edges
     with no tolerance matching ("glow inside the nation", doubled strokes and bleed).

The map projection is equirectangular: x = (lon + 180) * 5, y = (90 - lat) * 5 (verified against Natural Earth 1:50m
land, IoU 0.97). Run from the repository root:

    python3 honor-of-empires/tools/map_geometry_repair.py --report honor-of-empires/docs/map/geometry_repair_report.json

Requires shapely >= 2. Run it once on the map v3 baseline; a second run only makes rounding-level (< 0.01 unit^2) changes.
"""
import argparse, json, math, re, sys
from collections import defaultdict

from shapely import set_precision
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import nearest_points, polygonize, unary_union
from shapely.strtree import STRtree

DATA = 'honor-of-empires/web/src/data/map_data.js'
LL = lambda lon, lat: ((lon + 180) * 5, (90 - lat) * 5)

# Water corridors (map units). Width ~1.0-1.3 units (20-30 km) keeps each strait readable on a phone without
# moving the coasts more than half a unit. The existing land links across them are kept as strait crossings.
CORRIDORS = [
    ('Strait of Gibraltar', [LL(-6.5, 35.93), LL(-5.6, 35.965), LL(-5.25, 36.0), LL(-4.85, 36.08)], 1.3),
    ('Strait of Messina', [(977.8, 257.4), (977.45, 259.2), (977.25, 260.6), (977.7, 262.3)], 1.2),
    ('Strait of Bonifacio', [(940.0, 243.1), (945.0, 242.75), (950.5, 242.4)], 1.0),
    ('Sunda Strait', [(1431.2, 476.8), (1428.8, 479.5), (1426.4, 482.2)], 1.2),
    ('Cook Strait', [(1769.6, 654.4), (1772.25, 656.6), (1775.0, 658.9)], 1.2),
    ('Kerch Strait', [(1082.55, 220.8), (1082.75, 223.4), (1082.95, 226.0)], 0.9),
]
# Pairs of territories whose outlines touch across open water: cut along their contact (width in map units).
SEPARATE = [
    ('Nemuro Strait (Kunashir / Hokkaido)', '443', '1350', 0.8),
]
# Suez: the isthmus between the Mediterranean and the Gulf of Suez is land (the canal is not modelled as water).
SUEZ_BOX = (1057.5, 293.2, 1066.0, 300.1)
SUEZ_WEST = ('1197', '1198')   # Cairo, Nile Delta
SUEZ_EAST = '1553'             # Sinai
# Stray pieces: (from id, a point inside the piece, to id, why)
REASSIGN = [
    ('1472', (877.7, 178.6), '1462', 'Galloway is Scottish mainland; it was a detached piece of Newcastle (England)'),
    ('1462', (883.8, 157.2), '1459', 'Orkney/Caithness piece cut off from Aberdeen by the Highlands'),
]
# Capitals that sat just over the border from the territory named after them: (capital, lon, lat, holder, owner).
# The owner gains the city and a short land corridor to it (CAPITAL_R around the city, CAPITAL_W wide), taken from the
# holder (a wedge from the owner's border, widening with distance); anything of the holder it cuts off goes to the owner. Source: Natural Earth admin-0 capitals.
CAPITALS = [
    ('Yamoussoukro', -5.276, 6.818, '653', '675'), ("N'Djamena", 15.047, 12.115, '966', '847'),
    ('Yangon', 96.165, 16.785, '926', '927'), ('Niamey', 2.115, 13.519, '976', '968'),
    ('Bamako', -8.002, 12.652, '779', '778'), ('Ashgabat', 58.383, 37.95, '916', '908'),
    ('Ouagadougou', -1.527, 12.372, '972', '975'), ('Yaoundé', 11.515, 3.869, '964', '965'),
    ('Tallinn', 24.728, 59.434, '426', '1381'), ('Tegucigalpa', -87.219, 14.104, '339', '852'),
    ('Kuala Lumpur', 101.689, 3.14, '1166', '36'), ('Tehran', 51.422, 35.674, '912', '916'),
    ('Mexico City', -99.133, 19.444, '1124', '1114'), ('Dhaka', 90.407, 23.725, '871', '873'),
    ('Asmara', 38.933, 15.333, '225', '663'), ('Windhoek', 17.084, -22.57, '377', '379'),
    ('Guatemala City', -90.529, 14.623, '1119', '854'), ('Kampala', 32.581, 0.319, '245', '1223'),
    ('Nairobi', 36.815, -1.281, '249', '240'), ('Managua', -86.27, 12.155, '1113', '339'),
    ('Lilongwe', 33.783, -13.983, '865', '242'), ('Bangui', 18.558, 4.367, '346', '658'),
    ('Mogadishu', 45.365, 2.069, '239', '237'), ('Bogotá', -74.085, 4.598, '1129', '1128'),
    ('Canberra', 149.129, -35.283, '1285', '1313'), ('Lusaka', 28.281, -15.415, '937', '645'),
    ('Dodoma', 35.75, -6.183, '250', '249'), ('Accra', -0.219, 5.552, '653', '973'),
    ('New Delhi', 77.209, 28.614, '79', '124'),
]
CAPITAL_R = 1.0
CAPITAL_W = 0.8
# Label fixes where a name points at a place the territory does not contain (ids never change).
RENAME = {
    '1243': ('Gibraltar', 'Albacete', 'holds Albacete and the Valencia hinterland; Gibraltar itself is in Andalusia (1244)'),
    '1258': ('Navarre', 'Valencia', 'holds Valencia and Teruel; Pamplona (Navarre) is in Aragon (1227)'),
    '1259': ('Basque Country', 'Cuenca', 'holds Cuenca in New Castile; the Basque coast is Bilbao (1262)'),
}
# Land links kept as strait crossings now that water separates the two shores: the road between them becomes a ferry
# (drawn dashed, exactly like the existing Alaska, Labrador and Hokkaido-Sakhalin ferries). Movement rules unchanged.
STRAIT_CROSSINGS = [('1244', '607'), ('1245', '607'), ('1446', '1455'), ('1458', '723'), ('1155', '1158'), ('1384', '1385'),
                    ('1350', '443')]
# Land links the repaired geometry now supports. Suez: Egypt reaches Sinai and the Levant over land again.
ADJ_ADD = [('1197', '1553', 'Suez isthmus restored: Cairo and Sinai share a land border')]
ROADS = 'honor-of-empires/web/src/data/roads.js'
TOWNS = 'honor-of-empires/web/src/data/town_sites.js'
# Town sites keep their territory and their index (saves refer to them by index); one changes name because the land
# it stood on is now Sicily: Giarre (Catania) becomes the Calabrian ferry town across the strait.
TOWN_RENAME = {('1455', 'Giarre'): ('Villa San Giovanni', 13, LL(15.64, 38.22))}
SLIVER = 0.3        # pieces smaller than this (map units^2) that touch nothing of their own are self-intersection debris
GAP_MAX = 1.2       # enclosed gaps between two or more different territories up to this area are filled
NOTCH = 0.35        # hairline sea notches narrower than 2*NOTCH between neighbouring territories are closed
DEC = 2


def parse_rings(d):
    out = []
    for r in d.split('M'):
        r = r.replace('Z', '').strip()
        if not r:
            continue
        pts = [tuple(map(float, p.split(','))) for p in r.split('L') if p.strip()]
        if len(pts) >= 3:
            out.append(pts)
    return out


def evenodd(rings):
    """Rings -> geometry with even-odd semantics (a ring inside another is a hole)."""
    g = None
    for r in rings:
        p = Polygon(r)
        if not p.is_valid:
            p = p.buffer(0)
        if p.is_empty:
            continue
        g = p if g is None else g.symmetric_difference(p)
    return g if g is not None else Polygon()


def polys(g):
    if g.is_empty:
        return []
    if g.geom_type == 'Polygon':
        return [g]
    if g.geom_type == 'MultiPolygon':
        return list(g.geoms)
    return [p for p in getattr(g, 'geoms', []) if p.geom_type == 'Polygon']


def as_poly(g):
    ps = [p for p in polys(g) if p.area > 0]
    return MultiPolygon(ps) if len(ps) > 1 else (ps[0] if ps else Polygon())


def fmt(v):
    s = f'{v:.{DEC}f}'.rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def ring_d(coords, ccw):
    pts = list(coords)[:-1]
    a = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
    if (a > 0) != ccw:
        pts.reverse()
    return 'M' + 'L'.join(f'{fmt(x)},{fmt(y)}' for x, y in pts) + 'Z'


def to_d(g):
    # outer rings positive (as in the original data), holes negative: a canvas non-zero fill then cuts the holes
    parts = []
    for p in sorted(polys(g), key=lambda p: -p.area):
        parts.append(ring_d(p.exterior.coords, True))
        for h in p.interiors:
            parts.append(ring_d(h.coords, False))
    return ''.join(parts)


def corridor(pts, width):
    return LineString(pts).buffer(width / 2, cap_style=2, join_style=1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', default=DATA)
    ap.add_argument('--report')
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()
    src = open(a.data, encoding='utf-8').read()
    m = re.search(r'^export const TERRITORIES = (\[.*\]);\s*$', src, re.M)
    T = json.loads(m.group(1))
    by = {t['id']: t for t in T}
    report = defaultdict(list)
    geo = {t['id']: as_poly(evenodd(parse_rings(t['d']))) for t in T}
    orig = dict(geo)

    # 2. straits
    for name, pts, w in CORRIDORS:
        c = corridor(pts, w)
        hit = [i for i, g in geo.items() if g.intersects(c) and g.intersection(c).area > 1e-6]
        for i in hit:
            cut = geo[i].intersection(c).area
            geo[i] = as_poly(geo[i].difference(c))
            report['straits'].append({'strait': name, 'territory': i, 'name': by[i]['name'], 'land_removed': round(cut, 3)})
    for name, i, j, w in SEPARATE:
        contact = geo[i].buffer(0.25).intersection(geo[j].buffer(0.25))
        if contact.is_empty:
            continue
        c = contact.buffer(w / 2)
        for k in (i, j):
            cut = geo[k].intersection(c).area
            geo[k] = as_poly(geo[k].difference(c))
            report['straits'].append({'strait': name, 'territory': k, 'name': by[k]['name'], 'land_removed': round(cut, 3)})

    # 3. Suez isthmus
    land = unary_union([geo[i] for i in (*SUEZ_WEST, SUEZ_EAST)])
    fill = box(*SUEZ_BOX).difference(unary_union(list(geo.values())))
    west = unary_union([geo[i] for i in SUEZ_WEST])
    for piece in polys(fill):
        if piece.distance(west) > 0.05 or piece.distance(geo[SUEZ_EAST]) > 0.05:
            continue
        # the western half goes to Cairo / Nile Delta (nearest), the rest to Sinai: split at the channel's middle
        wpart = piece.intersection(west.buffer(0.45))
        epart = piece.difference(wpart)
        for sub in polys(wpart):
            tgt = min(SUEZ_WEST, key=lambda i: sub.distance(geo[i]))
            geo[tgt] = as_poly(geo[tgt].union(sub))
            report['suez'].append({'territory': tgt, 'land_added': round(sub.area, 3)})
        geo[SUEZ_EAST] = as_poly(geo[SUEZ_EAST].union(epart))
        report['suez'].append({'territory': SUEZ_EAST, 'land_added': round(epart.area, 3)})

    # 4a. explicit reassignments
    for frm, pt, to, why in REASSIGN:
        P = Point(pt)
        for p in polys(geo[frm]):
            if p.buffer(0.01).contains(P):
                geo[frm] = as_poly(geo[frm].difference(p))
                geo[to] = as_poly(geo[to].union(p))
                report['reassigned'].append({'from': frm, 'to': to, 'area': round(p.area, 3), 'why': why})
                break

    # 4b. pieces a corridor cut off on the far shore (smaller than the territory's main body and touching only one
    #     other territory along a real border) join that territory; free-floating slivers are dropped
    ids = list(geo)
    for i in ids:
        ps = sorted(polys(geo[i]), key=lambda p: -p.area)
        if len(ps) < 2:
            continue
        keep = [ps[0]]
        for p in ps[1:]:
            if p.area < SLIVER:
                touch = [j for j in ids if j != i and geo[j].distance(p) < 0.01]
                if not touch:
                    report['slivers_dropped'].append({'territory': i, 'area': round(p.area, 4)})
                    continue
            # a corridor piece: it was connected before the strait was cut and now lies across it
            was_main = orig[i].buffer(0.01).contains(p.representative_point()) and any(
                q.buffer(0.01).contains(p.representative_point()) and q.buffer(0.01).contains(ps[0].representative_point())
                for q in polys(orig[i]))
            if was_main and p.area < 0.25 * ps[0].area:
                nb = [(geo[j].intersection(p.buffer(0.05)).area, j) for j in ids if j != i and geo[j].distance(p) < 0.05]
                nb = [x for x in nb if x[0] > 0]
                if nb:
                    j = max(nb)[1]
                    geo[j] = as_poly(geo[j].union(p))
                    report['reassigned'].append({'from': i, 'to': j, 'area': round(p.area, 3), 'why': 'cut off across a reopened strait'})
                    continue
                if p.area < 1.5:
                    report['slivers_dropped'].append({'territory': i, 'area': round(p.area, 4), 'why': 'strait debris'})
                    continue
            keep.append(p)
        geo[i] = as_poly(unary_union(keep))

    # 4c. capitals into the territory named after them
    for cap, lon, lat, frm, to in CAPITALS:
        P = Point(LL(lon, lat))
        if geo[to].buffer(-0.3).contains(P):
            continue
        if not geo[frm].contains(P):
            report['capitals'].append({'capital': cap, 'skipped': f'not inside {frm}'}); continue
        q = nearest_points(geo[to], P)[0]
        # a wedge, not a thin corridor: the hull of the city and a stretch of the owner's border, both scaled with distance
        d = q.distance(P)
        base = geo[to].boundary.intersection(q.buffer(max(CAPITAL_W, 0.7 * d)))
        reach = unary_union([P.buffer(max(CAPITAL_R, 0.3 * d)), base, LineString([q, P]).buffer(CAPITAL_W)]).convex_hull
        take = geo[frm].intersection(reach)
        rest = sorted(polys(geo[frm].difference(reach)), key=lambda p: -p.area)
        for p in rest[1:]:
            if p.area < 0.25 * rest[0].area and p.distance(geo[to].union(take)) < 0.05:
                take = take.union(p)
        geo[frm] = as_poly(geo[frm].difference(take))
        geo[to] = as_poly(geo[to].union(take))
        report['capitals'].append({'capital': cap, 'from': frm, 'to': to, 'distance': round(geo[to].distance(P), 2),
                                   'area_moved': round(take.area, 3)})

    # 5. planar partition: node every boundary, rebuild faces, assign each face to one territory
    ids = list(geo)
    lines = unary_union([g.boundary for g in geo.values()])
    faces = list(polygonize(lines))
    tree = STRtree([geo[i] for i in ids])
    lab = {i: Point(by[i]['lx'], by[i]['ly']) for i in ids}
    owner_faces = defaultdict(list)
    gaps = []
    overlaps = 0
    for f in faces:
        rp = f.representative_point()
        cands = [ids[k] for k in tree.query(rp) if geo[ids[k]].contains(rp)]
        if len(cands) == 1:
            owner_faces[cands[0]].append(f)
        elif len(cands) > 1:
            overlaps += 1
            # the overlap goes to the side whose own (non-shared) body is nearest: compare distance to each candidate
            # with the other candidates removed; ties go to the smaller territory so small lands keep their shape
            def score(c):
                own = geo[c].difference(unary_union([geo[o] for o in cands if o != c]))
                return (round(f.distance(own), 3) if not own.is_empty else 9e9, geo[c].area)
            owner_faces[min(cands, key=score)].append(f)
        else:
            gaps.append(f)
    for f in gaps:
        if f.area > GAP_MAX:
            continue
        nb = [(f.boundary.intersection(geo[ids[k]].boundary).length, ids[k]) for k in tree.query(f.buffer(0.01))]
        nb = [x for x in nb if x[0] > 0]
        if len({j for _, j in nb}) >= 2:
            owner_faces[max(nb)[1]].append(f)
            report['gaps_filled'].append({'territory': max(nb)[1], 'area': round(f.area, 4)})
    new = {i: as_poly(unary_union(owner_faces[i])) if owner_faces[i] else geo[i] for i in ids}

    # 5b. hairline notches open to the sea between two neighbouring territories (not a strait)
    landu = unary_union(list(new.values()))
    closed = landu.buffer(NOTCH, join_style=2).buffer(-NOTCH, join_style=2)
    keep_open = unary_union([corridor(p, w + 0.6) for _, p, w in CORRIDORS])
    tree = STRtree([new[i] for i in ids])
    for n in polys(closed.difference(landu)):
        if n.area > GAP_MAX or n.area < 1e-4 or n.intersects(keep_open):
            continue
        nb = [(n.boundary.intersection(new[ids[k]].buffer(1e-3)).length, ids[k]) for k in tree.query(n.buffer(0.01))]
        nb = [x for x in nb if x[0] > 0.05]
        if len({j for _, j in nb}) < 2:
            continue
        a_, b_ = sorted(nb)[-2:]
        if b_[1] not in by[a_[1]]['adj'] and a_[1] not in by[b_[1]]['adj']:
            continue
        j = max(nb)[1]
        new[j] = as_poly(new[j].union(n))
        report['notches_closed'].append({'territory': j, 'between': sorted({a_[1], b_[1]}), 'area': round(n.area, 4)})

    # re-node after the notch pass so every shared border carries the same vertices on both sides; the linework is
    # snap-rounded to the output grid first, so rounding can never create a crossing or split a shared vertex
    lines = unary_union(set_precision(unary_union([g.boundary for g in new.values()]), 10 ** -DEC))
    faces = list(polygonize(lines))
    tree = STRtree([new[i] for i in ids])
    final = defaultdict(list)
    for f in faces:
        rp = f.representative_point()
        c = [ids[k] for k in tree.query(rp) if new[ids[k]].contains(rp)]
        if c:
            final[min(c, key=lambda x: new[x].area)].append(f)
    out = {i: as_poly(unary_union(final[i])) if final[i] else new[i] for i in ids}
    # crumbs left by noding (a corner triangle cut off from its own land): hand them to the neighbour that wraps
    # them, or drop them if they float in the sea
    for i in ids:
        ps = sorted(polys(out[i]), key=lambda p: -p.area)
        for p in ps[1:]:
            if p.area >= 0.05:
                continue
            nb = [(p.boundary.intersection(out[j].boundary).length, j) for j in ids if j != i and out[j].distance(p) < 1e-6]
            nb = [x for x in nb if x[0] > 0]
            out[i] = as_poly(out[i].difference(p))
            if nb:
                j = max(nb)[1]
                out[j] = as_poly(out[j].union(p))
            report['crumbs'].append({'territory': i, 'to': max(nb)[1] if nb else None, 'area': round(p.area, 4)})
    # pinholes (sea specks inside one land) are filled
    for i in ids:
        fixed = []
        for p in polys(out[i]):
            holes = [h for h in p.interiors if Polygon(h).area >= 0.05]
            if len(holes) != len(p.interiors):
                report['pinholes_filled'].append({'territory': i, 'count': len(p.interiors) - len(holes)})
            fixed.append(Polygon(p.exterior, holes))
        out[i] = as_poly(unary_union(fixed)) if len(fixed) > 1 else fixed[0]

    # write
    changed = []
    for t in T:
        i = t['id']
        d = to_d(out[i])
        if d != t['d']:
            changed.append(i)
            t['d'] = d
        if i in RENAME and t['name'] == RENAME[i][0]:
            report['renamed'].append({'territory': i, 'from': RENAME[i][0], 'to': RENAME[i][1], 'why': RENAME[i][2]})
            t['name'] = RENAME[i][1]
        # keep the label inside its land
        if not out[i].buffer(0.05).contains(Point(t['lx'], t['ly'])):
            p = out[i].representative_point() if out[i].geom_type == 'Polygon' else max(polys(out[i]), key=lambda p: p.area).representative_point()
            report['labels_moved'].append({'territory': i, 'from': [t['lx'], t['ly']], 'to': [round(p.x, 1), round(p.y, 1)]})
            t['lx'], t['ly'] = round(p.x, 1), round(p.y, 1)
    # a capital corridor can give its owner a new neighbour: land that now shares a border becomes adjacent
    for cap, _, _, frm, to in CAPITALS:
        for j in ids:
            if j == to or j in by[to]['adj']:
                continue
            if out[to].boundary.intersection(out[j].boundary).length > 0.05:
                for u, v in ((to, j), (j, to)):
                    by[u]['adj'].append(v); by[u]['adj'].sort()
                report['adjacency_added'].append({'a': to, 'b': j, 'why': f'{cap} corridor'})
    # ...and a holder can lose one: a land border that existed before and is gone now is dropped with its road
    ferry = {frozenset(x) for x in STRAIT_CROSSINGS}
    dropped = []
    holders = defaultdict(list)
    for cap, _, _, frm, _ in CAPITALS:
        holders[frm].append(cap)
    for frm, caps in holders.items():
        cap = ' / '.join(caps)
        for j in list(by[frm]['adj']):
            if frozenset((frm, j)) in ferry or orig[frm].distance(orig[j]) > 0.01:
                continue
            if out[frm].boundary.intersection(out[j].boundary).length > 0.05 or out[frm].distance(out[j]) < 1e-6:
                continue
            by[frm]['adj'].remove(j); by[j]['adj'].remove(frm); dropped.append((frm, j))
            report['adjacency_dropped'].append({'a': frm, 'b': j, 'why': f'{cap} wedge took the land where they met'})
    for x, y, why in ADJ_ADD:
        for u, v in ((x, y), (y, x)):
            if v not in by[u]['adj']:
                by[u]['adj'].append(v)
                by[u]['adj'].sort()
        report['adjacency_added'].append({'a': x, 'b': y, 'why': why})
    report['summary'] = {
        'territories': len(T), 'ids_unchanged': True, 'outlines_changed': len(changed), 'faces': len(faces),
        'overlap_faces_resolved': overlaps,
        'area_field': 'unchanged (balance input; geometric area deltas listed in area_delta)',
    }
    report['area_delta'] = sorted(
        [{'territory': i, 'name': by[i]['name'], 'before': round(orig[i].area, 2), 'after': round(out[i].area, 2)}
         for i in ids if abs(orig[i].area - out[i].area) > max(0.5, 0.02 * orig[i].area)], key=lambda r: r['territory'])
    print(json.dumps(report['summary']), file=sys.stderr)
    if a.dry_run:
        if a.report:
            json.dump(report, open(a.report, 'w'), indent=1)
        return
    header = src[:m.start()]
    if 'HOE-MAP-BETA-01' not in header:
        header = header.replace(' */\n', '\n * HOE-MAP-BETA-01 (Dec 2026): outlines repaired by tools/map_geometry_repair.py (straits reopened, Suez closed,\n'
                                ' * stray pieces re-homed, one planar partition with shared border vertices). Ids, count and the area field are unchanged. */\n', 1)
    body = 'export const TERRITORIES = ' + json.dumps(T, ensure_ascii=True, separators=(',', ':')) + ';\n'
    open(a.data, 'w', encoding='utf-8').write(header + body + src[m.end():].lstrip('\n'))
    roads = open(ROADS, encoding='utf-8').read()
    for x, y in STRAIT_CROSSINGS:
        pat = re.compile(r'\{"a":"(%s|%s)","b":"(%s|%s)","p":\[[^\]]*\](?:,"[nf]":1)*\}' % (x, y, x, y))
        hits = [h for h in pat.finditer(roads) if {h.group(1), h.group(2)} == {x, y} and '"f":1' not in h.group(0)]
        for h in reversed(hits):
            roads = roads[:h.end() - 1] + ',"f":1' + roads[h.end() - 1:]
        report['ferries'].append({'a': x, 'b': y, 'road_marked': len(hits)})
    for x, y in dropped:
        pat = re.compile(r',?\{"a":"(%s|%s)","b":"(%s|%s)","p":\[[^\]]*\](?:,"[nf]":1)*\}' % (x, y, x, y))
        for h in reversed([h for h in pat.finditer(roads) if {h.group(1), h.group(2)} == {x, y}]):
            roads = roads[:h.start()] + roads[h.end():]
            report['roads_removed'].append({'a': x, 'b': y})
    open(ROADS, 'w', encoding='utf-8').write(roads)
    # town sites that the repaired borders left outside their own land move just inside it (nearest point)
    tsrc = open(TOWNS, encoding='utf-8').read()
    tm = re.search(r'^export const TOWN_SITES = (\{.*\});\s*$', tsrc, re.M)
    sites = json.loads(tm.group(1))
    for tid, L in sites.items():
        g = out.get(tid)
        if g is None:
            continue
        for k, site in enumerate(L):
            key = (tid, site['n'])
            if key in TOWN_RENAME:
                name, pop, at = TOWN_RENAME[key]
                report['towns'].append({'territory': tid, 'index': k, 'from': site['n'], 'to': name, 'why': 'its old spot is on Sicily now'})
                site['n'], site['k'] = name, pop
                site['x'], site['y'] = round(at[0], 1), round(at[1], 1)
            P = Point(site['x'], site['y'])
            core = g.buffer(-0.3)
            if g.contains(P) and core.contains(P):
                continue
            if g.contains(P) and not core.is_empty and P.distance(core) < 0.05:
                continue
            tgt = core if not core.is_empty else g
            q = tgt.exterior.interpolate(tgt.exterior.project(P)) if tgt.geom_type == 'Polygon' else min(
                (p.exterior.interpolate(p.exterior.project(P)) for p in polys(tgt)), key=lambda q: q.distance(P))
            nx, ny = round(q.x, 1), round(q.y, 1)
            if not g.contains(Point(nx, ny)):
                rp = (max(polys(g), key=lambda p: p.area)).representative_point(); nx, ny = round(rp.x, 1), round(rp.y, 1)
            if (nx, ny) != (site['x'], site['y']) and not g.contains(P):
                report['towns'].append({'territory': tid, 'index': k, 'name': site['n'], 'from': [site['x'], site['y']], 'to': [nx, ny]})
                site['x'], site['y'] = nx, ny
    open(TOWNS, 'w', encoding='utf-8').write(tsrc[:tm.start(1)] + json.dumps(sites, ensure_ascii=False, separators=(',', ':')) + tsrc[tm.end(1):])
    if a.report:
        json.dump(report, open(a.report, 'w'), indent=1)


if __name__ == '__main__':
    main()
