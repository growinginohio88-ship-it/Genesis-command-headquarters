#!/usr/bin/env python3
"""HOE-MAP-BETA-01 (part 2): split oversized coastal sea zones into the real seas a grand strategy player expects.

The Order 3 coastal zones were long bands: one zone (Z061) ran from Galicia round the whole of Great Britain and
Ireland to the Faroes, so a fleet in the English Channel could land troops straight onto the Scottish Highlands. Each
zone listed in SPLITS is cut into named seas by the nearest named seed point (lon, lat); pieces of a sea that end up
on the far side of a headland join the neighbouring sea they touch. Then for every new piece:

  * water only: land is cut out of the zone outline, so a zone no longer encloses Britain;
  * coasts: a territory joins a piece when its outline is within 1.5 map units of that water (the rule
    tools/prune_sea_links.py used), and only territories that were already coastal on the old zone qualify, so no
    inland territory gains sea access and every old coast keeps at least one sea;
  * neighbours: pieces that touch each other, and the old zone's own neighbours that they touch;
  * ids: the first sea keeps the old id (fleets in old saves stay where they were), the others get new ids
    after the highest existing one. Ids are never renumbered.

Zones that are already sensible only get a name. Run from the repository root:
    python3 honor-of-empires/tools/sea_zone_repair.py --report honor-of-empires/docs/map/sea_zone_report.json
"""
import argparse, json, re, sys
from collections import defaultdict

from shapely.geometry import MultiPolygon, Point, Polygon, MultiPoint, box
from shapely.ops import unary_union, voronoi_diagram
from shapely.strtree import STRtree

ZONES_JS = 'honor-of-empires/web/src/data/sea_zones.js'
MAP_JS = 'honor-of-empires/web/src/data/map_data.js'
LL = lambda lon, lat: ((lon + 180) * 5, (90 - lat) * 5)
CONTACT = 1.5

# zone -> [(name, lon, lat)]; the first keeps the zone's id
SPLITS = {
    'Z061': [('Irish Sea', -4.8, 53.8), ('English Channel', -1.5, 50.2), ('Bay of Biscay', -4.5, 45.5), ('Celtic Sea', -7.5, 50.8),
             ('Sea of the Hebrides', -7.2, 57.3), ('Atlantic off Ireland', -10.6, 53.2), ('Northern North Sea', -1.0, 57.8),
             ('Southern North Sea', 1.8, 53.0)],
    'Z053': [('Skagerrak', 9.5, 57.9), ('German Bight', 7.2, 54.4), ('Kattegat', 11.6, 56.6), ('Norwegian Coast', 5.0, 61.0)],
    'Z058': [('Southern Baltic', 16.0, 55.0), ('Central Baltic', 19.5, 58.0), ('Gulf of Bothnia', 20.5, 63.0), ('Gulf of Finland', 26.0, 59.8)],
    'Z088': [('Balearic Sea', 2.5, 40.0), ('Alboran Sea', -3.2, 36.2), ('Algerian Coast', 5.0, 37.2)],
    'Z084': [('Tyrrhenian Sea', 12.8, 39.8), ('Ligurian Sea', 8.5, 43.4), ('Sardinian Sea', 7.4, 39.6), ('Adriatic Sea', 15.5, 43.0), ('Ionian Sea', 18.5, 38.0),
             ('Strait of Sicily', 12.0, 36.5), ('Gulf of Sidra', 18.5, 31.8)],
    'Z094': [('Levantine Sea', 32.5, 34.0), ('Aegean Sea', 25.0, 38.8), ('Libyan Sea', 24.5, 33.8)],
    'Z081': [('Western Black Sea', 30.5, 43.5), ('Eastern Black Sea', 38.5, 42.8)],
    'Z108': [('Northern Red Sea', 35.5, 26.0), ('Southern Red Sea', 40.5, 16.5)],
    'Z110': [('Gulf of Oman', 58.5, 24.5), ('Arabian Sea', 69.5, 19.5), ('Arabian Coast', 55.5, 16.5)],
    'Z124': [('Laccadive Sea', 74.5, 11.0), ('Coromandel Coast', 81.5, 12.0)],
    'Z118': [('Bay of Bengal', 88.5, 18.5), ('Andaman Sea', 96.5, 12.0)],
    'Z136': [('Strait of Malacca', 100.0, 3.8), ('Gulf of Thailand', 101.5, 10.0), ('Sumatran Coast', 97.0, -1.0), ('Karimata Strait', 107.5, -1.5)],
    'Z112': [('South China Sea (Indochina)', 109.8, 13.0), ('Gulf of Tonkin', 107.6, 20.0), ('Pearl River Coast', 114.5, 21.5)],
    'Z114': [('Sulu Sea', 120.0, 8.5), ('Philippine Waters', 123.5, 14.0), ('Celebes Sea', 122.5, 3.5), ('Borneo Coast', 114.0, 5.5),
             ('Luzon Strait', 120.8, 21.0)],
    'Z148': [('Java Sea', 110.0, -5.0), ('Makassar Strait', 118.0, -2.0), ('Flores Sea', 121.0, -7.5), ('Banda Sea', 127.0, -5.5)],
    'Z149': [('Arafura Sea', 135.0, -9.5), ('Gulf of Carpentaria', 139.0, -14.0), ('Timor Sea', 127.0, -11.5), ('Halmahera Sea', 129.5, -0.5)],
    'Z156': [('Coral Sea', 150.0, -13.0), ('Bismarck Sea', 147.5, -4.0)],
    'Z075': [('Sea of Japan', 134.0, 40.0), ('Pacific Coast of Japan', 142.5, 37.0), ('Southern Sea of Okhotsk', 145.0, 46.0)],
    'Z095': [('Yellow Sea', 123.5, 36.0), ('Bohai Sea', 120.0, 39.0), ('East China Sea', 124.0, 30.0)],
    'Z100': [('Gulf of Mexico', -90.0, 25.5), ('Bay of Campeche', -94.0, 20.0), ('Straits of Florida', -80.5, 25.0), ('South Atlantic Bight', -78.5, 32.0)],
    'Z085': [('Mid-Atlantic Coast', -73.5, 38.5), ('Gulf of Maine', -68.5, 43.0)],
    'Z121': [('Western Caribbean', -82.0, 15.0), ('Southern Caribbean', -75.0, 12.0)],
    'Z111': [('Mexican Pacific', -105.0, 18.5), ('Gulf of Tehuantepec', -94.5, 14.5)],
    'Z070': [('Pacific Northwest', -126.0, 46.5), ('Alaskan Panhandle', -134.5, 55.5)],
    'Z145': [('Amazon Mouth', -48.0, 1.0), ('Northeast Brazil Coast', -39.0, -3.0)],
    'Z187': [('Rio de la Plata', -55.5, -35.5), ('Patagonian Shelf', -63.0, -42.0)],
    'Z176': [('Atacama Coast', -71.5, -23.0), ('Central Chile Coast', -74.0, -37.0)],
    'Z147': [('Bight of Benin', 3.0, 4.5), ('Ivory Coast', -6.0, 4.0), ('Congo Coast', 10.0, -4.0)],
    'Z159': [('Angolan Coast', 11.5, -12.0), ('Namib Coast', 13.5, -24.0)],
    'Z144': [('Swahili Coast', 41.0, -5.0), ('Somali Coast', 47.5, 4.0)],
    'Z166': [('Mozambique Channel', 41.0, -18.0), ('Natal Coast', 33.5, -29.0)],
    'Z189': [('Bass Strait', 146.0, -39.5), ('Great Australian Bight', 133.0, -34.5)],
}
# names for zones that keep their shape
NAMES = {
    'Z089': 'Portuguese Coast', 'Z097': 'Moroccan Atlantic', 'Z079': 'Sea of Azov', 'Z105': 'Persian Gulf', 'Z128': 'Gulf of Aden',
    'Z067': 'Sea of Okhotsk', 'Z098': 'Tsushima Strait', 'Z104': 'Taiwan Strait', 'Z107': 'Greater Antilles', 'Z133': 'Venezuelan Coast',
    'Z050': 'Hudson Bay', 'Z180': 'Tasman Coast', 'Z179': 'Western Australian Coast', 'Z167': 'Kimberley Coast', 'Z116': 'Senegambian Coast',
    'Z184': 'Cape of Good Hope', 'Z155': 'Bahian Coast', 'Z178': 'South Brazilian Coast', 'Z153': 'Peruvian Coast', 'Z132': 'Panama Bight',
    'Z087': 'Californian Coast', 'Z103': 'Gulf of California', 'Z073': 'Newfoundland Waters', 'Z076': 'Gulf of St. Lawrence',
    'Z190': 'New Zealand Waters', 'Z192': 'Chilean Fjords', 'Z201': 'Tierra del Fuego Waters', 'Z165': 'Malagasy Coast',
    'Z065': 'Aleutian Waters', 'Z066': 'Gulf of Alaska', 'Z038': 'Bering Strait', 'Z039': 'Davis Strait', 'Z045': 'Denmark Strait',
    'Z046': 'Barents Sea Coast', 'Z042': 'Norwegian Sea Coast', 'Z096': 'Azores Waters', 'Z120': 'Hawaiian Waters', 'Z170': 'Melanesian Waters',
    'Z173': 'Fijian Waters', 'Z157': 'Solomon Sea', 'Z206': 'Falkland Waters', 'Z129': 'Mariana Waters', 'Z150': 'Galapagos Waters',
}


def rings_of(d):
    out = []
    for r in d.split('M'):
        r = r.replace('Z', '').strip()
        if r:
            pts = [tuple(map(float, p.split(','))) for p in r.replace('L', ' ').split() if ',' in p]
            if len(pts) >= 3:
                out.append(pts)
    return out


def evenodd(rings):
    g = None
    for r in rings:
        p = Polygon(r).buffer(0)
        g = p if g is None else g.symmetric_difference(p)
    return g if g is not None else Polygon()


def polys(g):
    return [g] if g.geom_type == 'Polygon' else [p for p in getattr(g, 'geoms', []) if p.geom_type == 'Polygon']


def to_d(g):
    def ring(c):
        return 'M' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in list(c)[:-1]) + 'Z'
    out = []
    for p in sorted(polys(g), key=lambda p: -p.area):
        out.append(ring(p.exterior.coords))
        out += [ring(h.coords) for h in p.interiors]
    return ''.join(out)


# explicit sea links: (zone, zone) pairs joined by a strait narrower than the outlines show
LINKS = [
    ('Z094', 'Z230'),   # Levantine Sea - Aegean Sea, past Rhodes
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--report')
    a = ap.parse_args()
    src = open(ZONES_JS, encoding='utf-8').read()
    m1 = re.search(r'^export const SEA_ZONES = (\[.*\]);$', src, re.M)
    m2 = re.search(r'^export const TERRITORY_ZONES = (\{.*\});$', src, re.M)
    Z = json.loads(m1.group(1))
    if any(z.get('name') == SPLITS['Z061'][1][0] for z in Z):
        sys.exit('sea zones already split')
    byz = {z['id']: z for z in Z}
    msrc = open(MAP_JS, encoding='utf-8').read()
    T = json.loads(re.search(r'^export const TERRITORIES = (\[.*\]);', msrc, re.M).group(1))
    tgeo = {t['id']: evenodd(rings_of(t['d'])) for t in T}
    tids = list(tgeo); ttree = STRtree([tgeo[i] for i in tids])
    zgeo = {z['id']: evenodd(rings_of(z['d'])) for z in Z}
    next_id = max(int(z['id'][1:]) for z in Z) + 1
    report = {'split': [], 'named': [], 'coasts_kept_by_fallback': []}

    def land_near(g):
        return unary_union([tgeo[tids[k]] for k in ttree.query(g.buffer(0.01))])

    new_zones = []
    replaced = {}   # old id -> list of piece ids
    for zid, seeds in SPLITS.items():
        z = byz[zid]
        water = zgeo[zid].difference(land_near(zgeo[zid]))
        pts = [Point(*LL(lon, lat)) for _, lon, lat in seeds]
        cells = voronoi_diagram(MultiPoint(pts), envelope=box(-50, -50, 1850, 810))
        cell_of = []
        for p in pts:
            cell_of.append(next(c for c in cells.geoms if c.contains(p) or c.distance(p) < 1e-9))
        raw = [water.intersection(c) for c in cell_of]
        # main body of each sea = the component nearest its seed; the rest are re-homed to the sea they touch most
        main = []
        loose = []
        for k, g in enumerate(raw):
            comps = sorted(polys(g), key=lambda c: (c.distance(pts[k]), -c.area))
            main.append(comps[0] if comps else Polygon())
            loose += [(c, k) for c in comps[1:]]
        changed = True
        while loose and changed:
            changed = False
            rest = []
            for c, k in loose:
                touch = [(c.buffer(0.05).intersection(main[j]).area, j) for j in range(len(main)) if j != k and not main[j].is_empty]
                touch = [t for t in touch if t[0] > 0]
                if touch:
                    j = max(touch)[1]; main[j] = unary_union([main[j], c]); changed = True
                else:
                    rest.append((c, k))
            loose = rest
        for c, k in loose:   # isolated: keep with its own sea
            main[k] = unary_union([main[k], c])
        ids = []
        for k, (name, lon, lat) in enumerate(seeds):
            g = main[k]
            if g.is_empty or g.area < 0.5:
                continue
            pid = zid if k == 0 else f'Z{next_id:03d}'
            if k:
                next_id += 1
            cx, cy = (z['cx'], z['cy']) if k == 0 and g.contains(Point(z['cx'], z['cy'])) else (None, None)
            if cx is None:
                s = pts[k]
                c = s if g.contains(s) else g.representative_point() if g.geom_type == 'Polygon' else max(polys(g), key=lambda p: p.area).representative_point()
                cx, cy = round(c.x, 1), round(c.y, 1)
            ids.append(pid)
            new_zones.append({'id': pid, 'name': name, 'kind': z['kind'], 'cx': cx, 'cy': cy, 'nb': [], 'wrap': [], 'land': [],
                              'inland': z['inland'], 'd': to_d(g), '_g': g, '_from': zid})
        replaced[zid] = ids

    pieces = {n['id']: n for n in new_zones}
    # coasts
    for zid, ids in replaced.items():
        old = byz[zid]['land']
        for pid in ids:
            g = pieces[pid]['_g']
            pieces[pid]['land'] = sorted([t for t in old if tgeo[t].distance(g) <= CONTACT], key=lambda s: int(s))
        for t in old:
            if not any(t in pieces[p]['land'] for p in ids):
                p = min(ids, key=lambda p: tgeo[t].distance(pieces[p]['_g']))
                pieces[p]['land'] = sorted(pieces[p]['land'] + [t], key=lambda s: int(s))
                report['coasts_kept_by_fallback'].append({'territory': t, 'zone': p})
    # neighbours
    final = {z['id']: dict(z) for z in Z}
    for zid in replaced:
        del final[zid]
    for p in pieces.values():
        final[p['id']] = p
    # adjacency is judged on water only (old outlines may run over land, e.g. across Iberia)
    geom = {i: (pieces[i]['_g'] if i in pieces else zgeo[i].difference(land_near(zgeo[i]))) for i in final}
    for zid, ids in replaced.items():
        old_nb = [n for n in byz[zid]['nb']]
        for pid in ids:
            g = geom[pid]
            nb = [q for q in ids if q != pid and geom[q].distance(g) < 0.3]
            for n in old_nb:
                cands = replaced.get(n, [n])
                nb += [c for c in cands if geom[c].distance(g) < 0.6]
            pieces[pid]['nb'] = nb
        # zones that bordered the old zone now border the pieces they touch (or the piece keeping the id)
    for zid, z in final.items():
        if zid in pieces:
            continue
        nb = []
        for n in z['nb']:
            if n in replaced:
                touch = [p for p in replaced[n] if geom[p].distance(geom[zid]) < 0.6]
                nb += touch or [min(replaced[n], key=lambda p: geom[p].distance(geom[zid]))]
            else:
                nb.append(n)
        z['nb'] = nb
    # symmetric, unique, ordered; every piece reachable
    links = defaultdict(set)
    for zid, z in final.items():
        for n in z['nb']:
            if n in final and n != zid:
                links[zid].add(n); links[n].add(zid)
    # every sea route of the old graph survives: if no piece of A touches a piece of B, the closest pair is linked
    for zid, z in byz.items():
        for n in z['nb']:
            A, B = replaced.get(zid, [zid]), replaced.get(n, [n])
            if any(b in links[x] for x in A for b in B):
                continue
            x, b = min(((x, b) for x in A for b in B), key=lambda q: geom[q[0]].distance(geom[q[1]]))
            links[x].add(b); links[b].add(x)
            report.setdefault('routes_kept', []).append({'old': [zid, n], 'linked': [x, b]})
    for x, b in LINKS:   # narrow passages the 0.6-unit contact test misses
        links[x].add(b); links[b].add(x)
    for pid in pieces:
        if not links[pid]:
            sib = min((q for q in replaced[pieces[pid]['_from']] if q != pid), key=lambda q: geom[q].distance(geom[pid]))
            links[pid].add(sib); links[sib].add(pid)
    key = lambda s: int(s[1:])
    out = []
    for zid in sorted(final, key=key):
        z = final[zid]
        z['nb'] = sorted(links[zid], key=key)
        if zid in NAMES and not z.get('name'):
            z['name'] = NAMES[zid]; report['named'].append({'zone': zid, 'name': NAMES[zid]})
        z.pop('_g', None); frm = z.pop('_from', None)
        if frm:
            report['split'].append({'from': frm, 'zone': zid, 'name': z['name'], 'coasts': len(z['land']), 'nb': z['nb']})
        order = ['id', 'name', 'kind', 'cx', 'cy', 'nb', 'wrap', 'land', 'inland', 'd']
        out.append({k: z[k] for k in order if k in z})
    tz = defaultdict(list)
    for z in out:
        for t in z['land']:
            tz[t].append(z['id'])
    old_tz = json.loads(m2.group(1))
    for t, zs in old_tz.items():   # five split US states carry an empty list; kept as they were
        if not zs:
            tz[t] = []
    tz = {t: tz[t] for t in sorted(tz, key=int)}
    lost = [t for t in old_tz if t not in tz]
    gained = [t for t in tz if t not in old_tz]
    if lost or gained:
        sys.exit(f'coastal status changed: lost {lost} gained {gained}')
    header = src[:m1.start()]
    if 'HOE-MAP-BETA-01' not in header:
        header = header.replace('\n */\n', '\n * HOE-MAP-BETA-01 (Dec 2026, tools/sea_zone_repair.py): %d oversized coastal zones split into %d named seas (English Channel,\n'
                                ' * Irish Sea, North Sea coasts, Bay of Biscay, Baltic gulfs, Adriatic, Aegean, Gulf of Mexico...). The first sea keeps the\n'
                                ' * old id; new ids follow Z208. Zone outlines are water only.\n */\n' % (len(SPLITS), len(pieces)), 1)
    body = ('export const SEA_ZONES = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
            + 'export const TERRITORY_ZONES = ' + json.dumps(tz, separators=(',', ':')) + ';\n')
    rest = src[m2.end():].lstrip('\n')
    open(ZONES_JS, 'w', encoding='utf-8').write(header + body + rest)
    report['summary'] = {'zones_before': len(Z), 'zones_after': len(out), 'split': len(SPLITS), 'pieces': len(pieces), 'named_existing': len(report['named'])}
    print(json.dumps(report['summary']))
    if a.report:
        json.dump(report, open(a.report, 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    main()
