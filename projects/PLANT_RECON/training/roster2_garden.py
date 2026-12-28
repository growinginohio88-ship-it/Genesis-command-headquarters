#!/usr/bin/env python3
"""Add what gardens hold and the species roster cannot: hybrids with their own name, and photos known only to genus.

iNaturalist files garden strawberry, petunia, pansy and saucer magnolia as hybrids, not species, so roster2.py never
saw them. And most garden roses, hostas, tulips and hydrangeas are labelled "Rosa" or "Hosta" and nothing finer. Those
photos cannot teach a species, but they can teach the genus, which is the honest answer for them.

    roster2_garden.py --cache DIR --roster DIR --manifest DIR --focus DIR --opened DIR --registry F --out DIR

--cache holds the tables of `roster2.py filter`; --roster is the output of `roster2.py select`. The output is a complete
roster (classes, prior, month, abundance, sealed photos) whose images.csv lists only the photos added here:
role target for hybrids, garden_genus for photos labelled with a genus (taxon_id is then the genus).
The same rules hold: CC0/CC BY only, one photo per observation, a cap per person, splits by observer, sealed photos closed.
"""
import argparse
import csv
import hashlib
import json
import os

import inat_manifest as im
from hazard_roster import EVERYDAY_DANGERS, hazard_levels
from roster2 import PHOTOS_MIN, PLANTED_MIN, USCA, WILD_MIN, fraction, im_csv

HYBRID = dict(train=350, val=12, sealed=4)
GENUS = dict(train=300, val=0, planted=200)                    # genera with at least this many genus-only garden sightings
NATURAL_GENUS, SEALED_GENUS = 5000, 5000                       # plain random draws of genus-only garden photos


def main():
    import duckdb
    ap = argparse.ArgumentParser()
    for k in ("cache", "roster", "manifest", "focus", "opened", "registry", "out"):
        ap.add_argument("--" + k, required=True)
    ap.add_argument("--memory", default="11GB"); a = ap.parse_args(); os.makedirs(os.path.join(a.out, "sealed"), exist_ok=True)
    con = duckdb.connect(); con.execute(f"set memory_limit='{a.memory}'; set preserve_insertion_order=false; set temp_directory='{a.cache}/tmp3'")
    q = lambda s: con.execute(s).fetchall(); path = lambda f: os.path.join(a.cache, f)
    old = im_csv(os.path.join(a.roster, "classes.csv")); index = {int(c["taxon_id"]): int(c["class_index"]) for c in old}; genera = {int(c["genus_id"]) for c in old if c["genus_id"]}
    con.execute(f"""create table taxa as select * from read_csv('{path('taxa.csv.gz')}', delim='\t', header=true, quote='', columns={{'taxon_id':'INTEGER','ancestry':'VARCHAR','rank_level':'DOUBLE','rank':'VARCHAR','name':'VARCHAR','active':'VARCHAR'}})""")
    con.execute("""create table want as select taxon_id s, name, rank, ancestry from taxa where active='true' and rank in ('hybrid','genus') and ('/'||ancestry||'/' like '%/47126/%' or '/'||ancestry||'/' like '%/47170/%')""")
    con.execute(f"""create table obs as select uuid, observer, try_cast(lat as float) lat, try_cast(lon as float) lon, taxon s, q, try_cast(substr(d,6,2) as tinyint) mo
      from read_csv('{path('obs.tsv.gz')}', delim='\t', header=true, quote='', columns={{'uuid':'UUID','observer':'INTEGER','lat':'VARCHAR','lon':'VARCHAR','acc':'VARCHAR','taxon':'INTEGER','q':'VARCHAR','d':'VARCHAR'}})
      where taxon in (select s from want) and (q='c' or taxon in (select s from want where rank='hybrid'))""")
    con.execute(f"""create table pho as select uuid, arg_min(photo,pos) photo, arg_min(ext,pos) ext, arg_min(lic,pos) lic from read_csv('{path('pho.tsv.gz')}', delim='\t', header=true, quote='',
      columns={{'photo':'BIGINT','uuid':'UUID','ext':'VARCHAR','lic':'VARCHAR','pos':'INTEGER','w':'VARCHAR','h':'VARCHAR'}}) where uuid in (select uuid from obs) group by uuid""")
    con.execute(f"create table joined as select o.*, photo, ext, lic, coalesce({USCA}, false) us, rank from obs o join pho using(uuid) join want using(s)")

    read = lambda d, f: f"read_csv('{os.path.join(d, f)}', all_varchar=true, header=true)"
    con.execute("create table used as " + " union all ".join(f"select photo_id::bigint photo, observation_uuid::uuid uuid, observer_id::int observer from {read(d, f)}"
                for d, f in ((a.manifest, "images.csv"), (a.focus, "focus_images.csv"), (a.opened, "focus_images.csv"), (a.roster, "images.csv"), (a.roster, "sealed/images.csv"))))
    first = {r[0] for d, f in ((a.manifest, "images.csv"), (a.focus, "focus_images.csv"), (a.opened, "focus_images.csv")) for r in q(f"select distinct observer_id::int from {read(d, f)}")}
    reserved = lambda o: int(hashlib.sha256(("backyard-supplement-v1:" + str(o)).encode()).hexdigest()[:12], 16) % 10 < 3
    part = os.path.join(a.out, "observers.tmp.csv")
    with open(part, "w", newline="") as f:
        w = csv.writer(f); w.writerow(["observer", "split"]); w.writerows((o, im.split_for(str(o))) for o, in q("select distinct observer from joined") if o in first or not reserved(o))
    con.execute(f"create table who as select observer::int observer, split from {read(a.out, 'observers.tmp.csv')}"); os.remove(part)
    con.execute("""create table fresh as select j.*, who.split from joined j join who using(observer)
      where uuid not in (select uuid from used) and photo not in (select photo from used) and photo not in (select photo from joined group by photo having count(*)>1)""")

    # ---- hybrids that are plants in their own right: "Fragaria × ananassa", not "Rhus integrifolia × ovata"
    con.execute(f"""create table seen as select s, count(*) filter(q='r' and {USCA}) wild, count(*) filter(q='c' and {USCA}) planted from obs group by s""")
    found = q(f"""select s, name, wild, planted, ancestry from seen join want using(s) join (select s, count(*) n, count(*) filter(q='r' and us) wild_us from joined where q in ('r','c') group by s) using(s)
      where rank='hybrid' and n>={PHOTOS_MIN} and (wild_us>={WILD_MIN} or planted>={PLANTED_MIN}) order by name""")
    ranks = {t: (r, n) for t, r, n in q("select taxon_id, rank, name from taxa where rank in ('genus','family','order')")}; new = {}
    for s, name, wild, planted, anc in found:
        words = name.split(); up = {ranks[int(t)][0]: (t, ranks[int(t)][1]) for t in anc.split("/") if int(t) in ranks}
        if len(words) == 3 and words[1] == "×" and words[2].islower() and "genus" in up and s not in index:
            new[s] = dict(name=name, wild=wild, planted=planted, up=up, groups=set(anc.split("/")))
    _, high = hazard_levels([{"name": c["name"]} for c in new.values()], json.load(open(a.registry)))
    ids = ",".join(map(str, new)); known = genera | {int(c["up"]["genus"][0]) for c in new.values()}
    con.execute(f"""create table pick as with r as (select *, case when us and q='r' then 0 when us then 1 when q='r' then 2 else 3 end tier, row_number() over (partition by s, observer order by {fraction('garden-person')}) turn, {fraction('garden')} x from fresh where s in ({ids}) and q in ('r','c')),
      m as (select *, row_number() over (partition by s, split order by tier>=2, x) place from r where turn<=4 and split in ('train','val'))
      select *, 'target' role from m where place <= case split when 'train' then {HYBRID['train']} else {HYBRID['val']} end""")
    con.execute(f"""create table gen as with g as (select *, row_number() over (partition by s, observer order by {fraction('genus-person')}) turn, {fraction('genus')} x from fresh where rank='genus' and us and s in ({','.join(map(str, known))})),
      t as (select *, row_number() over (partition by s order by x) place from g where split='train' and turn<=3 and s in (select s from seen where planted>={GENUS['planted']})),
      v as (select *, row_number() over (order by x) place from g where split='val' and turn<=2), z as (select *, row_number() over (order by x) place from g where split='test' and turn<=2)
      select * exclude (place, x, turn) from t where place<={GENUS['train']} union all select * exclude (place, x, turn) from v where place<={NATURAL_GENUS} union all select * exclude (place, x, turn) from z where place<={SEALED_GENUS}""")
    con.execute(f"""create table shut as with r as (select *, row_number() over (partition by s order by us desc, {fraction('sealed-hybrid')}) place from fresh where s in ({ids}) and split='test' and q in ('r','c')) select * from r where place<={HYBRID['sealed']}""")

    # ---- write a complete roster
    count = {(s, sp): n for s, sp, n in q("select s, split, count(*) from pick group by 1,2")}; rows = [list(c.values()) for c in old]
    for (s, c), danger in zip(new.items(), high):
        up = c["up"]; group = next((g for g, gid in im.GROUPS if gid in c["groups"]), "other")
        rows.append([len(rows), s, c["name"], "fungi" if im.FUNGI in c["groups"] else "plantae", group, *up["genus"], *up.get("family", ("", "")), up.get("order", ("", ""))[1], c["wild"], c["planted"], int(danger or c["name"] in EVERYDAY_DANGERS), count.get((s, "train"), 0), count.get((s, "val"), 0), 0])
    with open(os.path.join(a.out, "classes.csv"), "w", newline="") as f:
        w = csv.writer(f); w.writerow(old[0]); w.writerows(rows)
    cols = "photo photo_id, ext, s::varchar \"label\", s taxon_id, observer observer_id, uuid observation_uuid, lic license, split, {} \"role\", round(lat,2) lat, round(lon,2) lon, coalesce(mo,0) \"month\""
    con.execute(f"create table final as select {cols.format('role')} from pick union all select {cols.format(chr(39) + 'garden_genus' + chr(39))} from gen where split<>'test'")
    con.execute(f"create table login as select observer_id::int observer_id, login from read_csv('{path('observers.csv.gz')}', delim='\t', header=true, quote='', all_varchar=true)")
    put = lambda sql, name: con.execute(f"copy ({sql}) to '{os.path.join(a.out, name)}' (header, delimiter ',')")
    put("select * from final order by photo_id", "images.csv")
    put("select photo_id, login observer_login, license from final left join login using(observer_id) order by photo_id", "attribution.csv")
    put(f"select * from (select * from {read(a.roster, 'sealed/images.csv')} union all select columns(*)::varchar from (select {cols.format(chr(39) + 'each' + chr(39))} from shut union all select {cols.format(chr(39) + 'garden_genus' + chr(39))} from gen where split='test')) order by photo_id::bigint", "sealed/images.csv")
    train = f"joined join who using(observer) where split='train' and s in ({ids}) and q='r' and lat is not null and lon is not null"
    more = {"prior.csv": f"select s taxon_id, least(89, greatest(0, floor((lat+90)/2)))::int*180 + least(179, greatest(0, floor((lon+180)/2)))::int cell, count(*) n from {train} group by 1,2",
            "month.csv": f"select s taxon_id, mo-1 \"month\", count(*) n from {train} and mo between 1 and 12 and lat>12 group by 1,2",
            "abundance.csv": f"select t.s taxon_id, count(*) filter(q='r') wild, count(*) filter(q='c') planted from (select unnest([{ids}]) s) t left join (select j.s, j.q from joined j join who using(observer) where split='train' and us) using(s) group by 1"}
    for name, sql in more.items():
        put(f"select * from (select columns(*)::bigint from {read(a.roster, name)} union all select columns(*)::bigint from ({sql})) order by all", name)
    stats = {"species": len(rows), "hybrids": len(new), "dangerous_hybrids": [c["name"] for c, d in zip(new.values(), high) if d], "genera_taught": q("select count(distinct s) from gen where split='train'")[0][0],
             "photos": {f"{r}/{s}": n for r, s, n in q("select role, split, count(*) from final group by 1,2 order by 1,2")}, "sealed_added": q("select (select count(*) from shut), (select count(*) from gen where split='test')")[0],
             "images_sha256": hashlib.sha256(open(os.path.join(a.out, "images.csv"), "rb").read()).hexdigest()}
    json.dump(stats, open(os.path.join(a.out, "stats.json"), "w"), indent=1); print(json.dumps(stats, indent=1))


if __name__ == "__main__":
    main()
