#!/usr/bin/env python3
"""HOE-MAP-BETA-01: audit territory names against real places (feeds tools/territory_name_repair.py).

Needs Natural Earth 1:10m GeoJSON (public domain) from github.com/nvkelso/natural-earth-vector/geojson:
  ne_10m_populated_places_simple.geojson, ne_10m_admin_1_states_provinces.geojson
Usage: python3 tools/territory_name_audit.py <dir with those files> [min distance in map units, default 3]
Prints each territory whose name matches a real place lying outside its outline, the distance, and where it really is.
Map units: x = (lon + 180) * 5, y = (90 - lat) * 5, so 5 units = 1 degree.
"""
import json, re, sys, unicodedata
from pathlib import Path
from shapely.geometry import Point, Polygon, shape
from shapely import STRtree

MAP_JS = Path(__file__).resolve().parents[1] / 'web' / 'src' / 'data' / 'map_data.js'


def outline(d):
    g = None
    for r in d.split('M'):
        pts = [tuple(map(float, p.split(','))) for p in r.replace('Z', '').replace('L', ' ').split() if ',' in p]
        if len(pts) > 2:
            p = Polygon(pts).buffer(0)
            g = p if g is None else g.symmetric_difference(p)
    return g


def norm(s):
    return re.sub(r'[^a-z]', '', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower())


def main():
    ne = Path(sys.argv[1]); min_d = float(sys.argv[2]) if len(sys.argv) > 2 else 3
    T = json.loads(re.search(r'^export const TERRITORIES = (\[.*\]);', MAP_JS.read_text(encoding='utf-8'), re.M).group(1))
    G = {t['id']: outline(t['d']) for t in T}
    ids = list(G); tree = STRtree([G[i] for i in ids])
    name = {t['id']: t['name'] for t in T}

    def where(x, y):
        p = Point(x, y)
        return next((ids[k] for k in tree.query(p) if G[ids[k]].contains(p)), None)
    idx = {}
    for f in json.load(open(ne / 'ne_10m_populated_places_simple.geojson'))['features']:
        pr = f['properties']; lon, lat = f['geometry']['coordinates'][:2]
        for n in {pr.get('name'), pr.get('nameascii'), pr.get('name_en')} - {None}:
            idx.setdefault(norm(n), []).append(('city', pr.get('adm0name'), (lon + 180) * 5, (90 - lat) * 5))
    for f in json.load(open(ne / 'ne_10m_admin_1_states_provinces.geojson'))['features']:
        pr = f['properties']
        try:
            c = shape(f['geometry']).representative_point()
        except Exception:
            continue
        for n in {pr.get('name'), pr.get('name_en'), pr.get('gn_name')} - {None, ''}:
            idx.setdefault(norm(n), []).append(('region', pr.get('admin'), (c.x + 180) * 5, (90 - c.y) * 5))
    rows = []
    for t in T:
        cands = idx.get(norm(t['name']))
        if not cands:
            continue
        g = G[t['id']]
        kind, ctry, x, y = min(cands, key=lambda c: g.distance(Point(c[2], c[3])))
        d = g.distance(Point(x, y))
        if d >= min_d:
            w = where(x, y)
            rows.append((d, t['id'], t['name'], kind, ctry, w and f'{w} {name[w]}'))
    for d, tid, n, kind, ctry, w in sorted(rows, reverse=True):
        print(f'{tid:>5} {n:<28} {kind:<6} {ctry or "":<24} {d:7.1f}  really in: {w}')


if __name__ == '__main__':
    main()
