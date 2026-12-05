"""Build reviewable point-to-polity assignments on canonical HOE territory IDs.
Input: pinned Cliopatria GeoJSON zip and canonical map point JSON from the game.
Output is a derived approximate province-centroid crosswalk, not surveyed boundaries.
No source data or live network dependency ships in the mobile game.
"""
import sys, json, zipfile
from collections import defaultdict
import ijson
from shapely.geometry import shape, Point
from shapely import STRtree, make_valid
from shapely.errors import GEOSException
years={'bronze':-3300,'iron':-1200,'medieval':500,'renaissance':1450,'industrial':1760,'modern':1945}
points=json.load(open(sys.argv[1],encoding='utf8'))
polities={e:[] for e in years}
with zipfile.ZipFile(sys.argv[2]) as z:
    files=[n for n in z.namelist() if n.endswith('.geojson') and not n.startswith('__MACOSX')]
    if len(files)!=1: raise ValueError(f'Expected one GeoJSON: {files}')
    with z.open(files[0]) as f:
        for feat in ijson.items(f,'features.item',use_float=True):
            p=feat['properties']
            if p.get('Type')!='POLITY' or not feat.get('geometry'):continue
            a,b=int(p['FromYear']),int(p['ToYear'])
            active=[e for e,y in years.items() if a<=y<=b]
            if not active:continue
            g=shape(feat['geometry'])
            if not g.is_valid:g=make_valid(g)
            if g.is_empty:continue
            for e in active:polities[e].append((p['Name'],g,float(p.get('Area') or g.area)))
result={}
for e,year in years.items():
    rows=polities[e]
    tree=STRtree([x[1] for x in rows])
    owners=defaultdict(list); overlap=0
    for t in points:
        q=Point(t['lon'],t['lat'])
        hits=[]
        for i in tree.query(q):
            try:
                if rows[int(i)][1].covers(q):hits.append(rows[int(i)])
            except GEOSException:continue
        if len(hits)>1:overlap+=1
        if hits:
            # Prefer the most local recorded polity if several entities overlap.
            name,_,_=min(hits,key=lambda x:(x[2],x[0]))
            owners[name].append(t['id'])
    result[e]={'year':year,'sourcePolities':len(set(x[0] for x in rows)),'assigned':sum(map(len,owners.values())),'overlappingPoints':overlap,'polities':dict(sorted(owners.items()))}
    print('HOE_DATED '+e+' '+json.dumps(result[e],ensure_ascii=True,separators=(',',':')),flush=True)
json.dump(result,open(sys.argv[3],'w',encoding='utf8'),ensure_ascii=False,indent=2)
