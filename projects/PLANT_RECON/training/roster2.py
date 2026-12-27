#!/usr/bin/env python3
"""Second photo roster: teach the photo ID the backyard, garden and dangerous plants the first roster left out.

The first roster (inat_manifest.py) kept 5,000 species ranked by a count that was capped at 320 candidate
observations, so thousands of common species tied and were dropped: white clover, English ivy, saguaro, lilac,
tomato, hosta. This one ranks nothing. A species is in when enough licensed photos exist and it grows wild or is
planted in the US or Canada, or when it is dangerous.

    roster2.py filter  --cache DIR                    stream the iNaturalist Open Data tables into DIR (about 8 GB)
    roster2.py select  --cache DIR --manifest DIR --focus DIR --sealed DIR --registry F --out DIR

Rules carried over from the first roster: CC0/CC BY photos from the AWS open dataset only, one photo per
observation, a cap per observer, and train/val/test decided by observer, never by photo.
Cultivated ("casual") observations are used for species people plant; their names are less reliable, so they are
only added where wild, research-grade photos do not already fill the quota, or to show the planted form.

Outputs in --out:
  classes.csv       every species; the first roster's species keep their class_index
  images.csv        new train/val rows only (role target, natural, garden or unsupported)
  attribution.csv   photographer for every new row
  prior.csv         place counts from all licensed observations by train observers
  month.csv, abundance.csv
  sealed/           final-test photos by test observers. Never fit, tune or choose anything on these.
"""
import argparse
import csv
import hashlib
import json
import os
import subprocess

import inat_manifest as im
from hazard_roster import EVERYDAY_DANGERS, hazard_levels

BASE = "https://inaturalist-open-data.s3.amazonaws.com"
USCA = """((lat between 24.4 and 49.5 and lon between -125 and -66.5) or (lat between 41.6 and 84 and lon between -141 and -52)
 or (lat between 51 and 72 and lon between -179.9 and -129.9) or (lat between 18.5 and 22.5 and lon between -161 and -154))"""
WILD_MIN, PLANTED_MIN, PHOTOS_MIN, DANGER_MIN, DANGER_SEEN = 5, 40, 40, 12, 20     # licensed wild photos, plantings seen, licensed photos, and the dangerous-species floor
QUOTA = dict(train=150, common=350, garden=300, danger=700, val=12, unsupported=8, unsupported_species=6000)
NATURAL = dict(wild=16000, garden=8000)                                          # validation photos as people really take them
SEALED = dict(wild=25000, garden=12000, danger=40, each=2)


def filter_tables(cache):
    os.makedirs(cache, exist_ok=True)
    script = r"""
set -euo pipefail; cd "$1"; export LC_ALL=C
curl -sS --retry 5 -o taxa.csv.gz $2/taxa.csv.gz; curl -sS --retry 5 -o observers.csv.gz $2/observers.csv.gz
gzip -dc taxa.csv.gz | awk -F'\t' 'NR>1 && $2 ~ /(^|\/)(47126|47170)(\/|$)/{print $1}' > pf.txt
curl -sS --retry 5 $2/observations.csv.gz | gzip -dc | awk -F'\t' 'FNR==NR{k[$1]=1;next} FNR==1{for(i=1;i<=NF;i++)c[$i]=i;OFS="\t";print "uuid","observer","lat","lon","acc","taxon","q","d";next} ($(c["taxon_id"]) in k){print $(c["observation_uuid"]),$(c["observer_id"]),$(c["latitude"]),$(c["longitude"]),$(c["positional_accuracy"]),$(c["taxon_id"]),substr($(c["quality_grade"]),1,1),$(c["observed_on"])}' pf.txt - | gzip -1 > obs.tsv.gz &
o=$!
curl -sS --retry 5 $2/photos.csv.gz | gzip -dc | awk -F'\t' 'NR==1{for(i=1;i<=NF;i++)c[$i]=i;OFS="\t";print "photo","uuid","ext","lic","pos","w","h";next} {l=tolower($(c["license"]));gsub(/[ _]/,"-",l);if(l=="cc0"||l=="cc-by")print $(c["photo_id"]),$(c["observation_uuid"]),$(c["extension"]),l,$(c["position"]),$(c["width"]),$(c["height"])}' | gzip -1 > pho.tsv.gz
wait $o
"""
    subprocess.run(["bash", "-c", script, "filter", cache, BASE], check=True)


def tables(con, cache):
    """taxa, species roll-up, first licensed photo per observation, and their join."""
    path = lambda f: os.path.join(cache, f)
    con.execute(f"create table taxa as select * from read_csv('{path('taxa.csv.gz')}', delim='\t', header=true, quote='', columns={{'taxon_id':'INTEGER','ancestry':'VARCHAR','rank_level':'DOUBLE','rank':'VARCHAR','name':'VARCHAR','active':'VARCHAR'}})")
    con.execute("""create table roll as select t.taxon_id, case when t.rank='species' then t.taxon_id when p.rank='species' then p.taxon_id end s
      from taxa t left join taxa p on p.taxon_id=try_cast(list_extract(string_split(t.ancestry,'/'),-1) as integer) and t.rank in ('subspecies','variety','form','hybrid')
      where '/'||t.ancestry||'/' like '%/47126/%' or '/'||t.ancestry||'/' like '%/47170/%'""")
    con.execute(f"""create table pho as select uuid, arg_min(photo,pos) photo, arg_min(ext,pos) ext, arg_min(lic,pos) lic from read_csv('{path('pho.tsv.gz')}', delim='\t', header=true, quote='',
      columns={{'photo':'BIGINT','uuid':'UUID','ext':'VARCHAR','lic':'VARCHAR','pos':'INTEGER','w':'VARCHAR','h':'VARCHAR'}}) group by uuid""")
    con.execute(f"""create table obs as select uuid, observer, try_cast(lat as float) lat, try_cast(lon as float) lon, s, q, try_cast(substr(d,6,2) as tinyint) mo
      from read_csv('{path('obs.tsv.gz')}', delim='\t', header=true, quote='', columns={{'uuid':'UUID','observer':'INTEGER','lat':'VARCHAR','lon':'VARCHAR','acc':'VARCHAR','taxon':'INTEGER','q':'VARCHAR','d':'VARCHAR'}}) o
      join roll on roll.taxon_id=o.taxon where s is not null""")
    con.execute(f"create table joined as select o.*, photo, ext, lic, coalesce({USCA}, false) us from obs o join pho using(uuid)")


def fraction(salt, col="uuid"):
    """Stable pseudo-random number in 0..1, so a choice never depends on file order."""
    return f"(hash({col}::varchar || '{salt}') / 18446744073709551615.0)"


def select(a):
    import duckdb
    os.makedirs(os.path.join(a.out, "sealed"), exist_ok=True)
    con = duckdb.connect(a.db or os.path.join(a.cache, "roster2.duckdb")); con.execute(f"set memory_limit='{a.memory}'; set preserve_insertion_order=false; set temp_directory='{a.cache}/tmp'")
    if not con.execute("select count(*) from information_schema.tables where table_name='joined'").fetchone()[0]:
        tables(con, a.cache)
    q = lambda s, *p: con.execute(s, *p).fetchall()
    read = lambda d, f: f"read_csv('{os.path.join(d, f)}', all_varchar=true, header=true)"

    # Every photo and observer that was already used, by any earlier roster.
    con.execute(f"""create or replace table used as select photo_id::bigint photo, observation_uuid::uuid uuid, observer_id::int observer, split, case when role='target' then label::int end s from {read(a.manifest, 'images.csv')}
      union all select photo_id::bigint, observation_uuid::uuid, observer_id::int, split, label::int from {read(a.focus, 'focus_images.csv')}
      union all select photo_id::bigint, observation_uuid::uuid, observer_id::int, 'opened', null from {read(a.sealed, 'focus_images.csv')}""")
    people = [r[0] for r in q("select distinct observer from joined")]; known = {r[0] for r in q("select distinct observer from used")}
    # collect_focus.py's published rule: an earlier reserved holdout could have drawn on these new observers.
    reserved = lambda o: int(hashlib.sha256(("backyard-supplement-v1:" + str(o)).encode()).hexdigest()[:12], 16) % 10 < 3
    part = os.path.join(a.out, "observers.tmp.csv")
    with open(part, "w", newline="") as f:
        w = csv.writer(f); w.writerow(["observer", "split"])
        w.writerows((o, im.split_for(str(o))) for o in people if o in known or not reserved(o))
    con.execute(f"create or replace table who as select observer::int observer, split from {read(a.out, 'observers.tmp.csv')}"); os.remove(part)
    # A photo attached to several observations has no single label.
    con.execute("""create or replace table fresh as select j.*, who.split from joined j join who using(observer)
      where uuid not in (select uuid from used) and photo not in (select photo from used) and photo not in (select photo from joined group by photo having count(*)>1)""")

    # ---- which species
    con.execute(f"""create or replace table seen as select s, count(*) filter(q='r' and {USCA}) wild, count(*) filter(q='c' and {USCA}) planted, count(*) filter({USCA}) usca from obs group by s""")
    con.execute("""create or replace table have as select s, count(*) filter(q='r' and us) wild_us, count(*) filter(q='r') wild_all, count(*) filter(q='c') casual from joined group by s""")
    old = im_csv(os.path.join(a.manifest, "classes.csv")); index = {int(c["taxon_id"]): c for c in old}
    registry = json.load(open(a.registry)); rows = q("select s, name, wild, planted, usca, wild_us, wild_all, casual, ancestry from seen join have using(s) join taxa on taxa.taxon_id=s where active='true'")
    _, high = hazard_levels([{"name": r[1]} for r in rows], registry)
    chosen = {}
    for (s, name, wild, planted, usca, wild_us, wild_all, casual, _), danger in zip(rows, high):
        if s not in index and ("'" in name or " sp. " in name):
            continue                                          # provisional names nobody can look up
        total = wild_all + casual; danger = bool(danger) or name in EVERYDAY_DANGERS
        if s in index or (total >= PHOTOS_MIN and (wild_us >= WILD_MIN or planted >= PLANTED_MIN)) or (danger and total >= DANGER_MIN and usca >= DANGER_SEEN):
            chosen[s] = dict(name=name, wild=wild, planted=planted, danger=danger)
    rank_name = {t: (r, n) for t, r, n in q("select taxon_id, rank, name from taxa where rank in ('genus','family','order')")}
    lineage = {s: [int(x) for x in anc.split("/")] for s, *_, anc in rows if s in chosen}

    def group(s):
        lin = set(map(str, lineage[s] + [s])); return next((g for g, gid in im.GROUPS if gid in lin), "other")

    def up(s, rank):
        return next(((str(t), rank_name[t][1]) for t in reversed(lineage[s]) if rank_name.get(t, ("",))[0] == rank), ("", ""))
    order = [int(c["taxon_id"]) for c in old] + sorted((s for s in chosen if s not in index), key=lambda s: chosen[s]["name"])
    missing = [s for s in order if s not in chosen]
    if missing:
        raise SystemExit(f"{len(missing)} species of the first roster are gone from the taxonomy: {missing[:5]}")
    con.execute("create or replace table cls (s int, danger boolean, wild int, planted int)")
    con.executemany("insert into cls values (?,?,?,?)", [(s, c["danger"], c["wild"], c["planted"]) for s, c in chosen.items()])

    # ---- new train and validation photos
    con.execute(f"""create or replace table need as select cls.s, danger, planted,
        greatest(0, case when danger then {QUOTA['danger']} when wild>=5000 then {QUOTA['common']} when planted>=1000 then {QUOTA['garden']} else {QUOTA['train']} end - coalesce(t,0)) train,
        greatest(0, {QUOTA['val']} - coalesce(v,0)) val
      from cls left join (select s, count(*) filter(split='train') t, count(*) filter(split='val') v from used group by s) u on u.s=cls.s""")
    # US/Canada wild photos first, then planted ones, then the rest of the world; at most four a person per species.
    con.execute(f"""create or replace table pick as with r as (select f.*, need.train nt, need.val nv,
          case when us and q='r' then 0 when us and q='c' and need.planted>={PLANTED_MIN} then 1 when q='r' and lon<-30 then 2 when q='r' then 3 when q='c' and need.planted>={PLANTED_MIN} then 4 end tier,
          row_number() over (partition by f.s, f.observer order by {fraction('roster2-person')}) turn, {fraction('roster2')} x
        from fresh f join need using(s) where f.split in ('train','val')),
      k as (select *, row_number() over (partition by s, split, tier order by x) n from r where tier is not null and turn<=4),
      -- a planted species learns from its planted form too: every third place goes to a garden photo
      m as (select *, row_number() over (partition by s, split order by case tier when 0 then n*1.5 when 1 then n*3.0 else 1e7*tier+n end, x) place from k)
      select * from m where place <= case split when 'train' then nt else nv end""")
    # Validation as people really take photos: a plain random draw of wild plants and of garden plants, in or out of the roster.
    con.execute(f"""create or replace table natural_val as with r as (select *, {fraction('natural')} x from fresh where split='val' and us and q in ('r','c') and uuid not in (select uuid from pick)),
      k as (select *, row_number() over (partition by q order by x) n, row_number() over (partition by q, s, observer order by x) same from r)
      select * from k where same<=2 and n <= case q when 'r' then {NATURAL['wild']} else {NATURAL['garden']} end""")
    con.execute(f"""create or replace table others as with o as (select s, sum(us::int) u, count(*) n from fresh where q='r' and s not in (select s from cls) group by s having n>=3 order by u desc, n desc, s limit {QUOTA['unsupported_species']}),
      r as (select f.*, row_number() over (partition by f.s order by us desc, {fraction('others')}) n from fresh f join o using(s) where f.split in ('train','val') and f.q='r')
      select * from r where n<={QUOTA['unsupported']}""")
    con.execute(f"""create or replace table shut as with r as (select f.*, coalesce(cls.danger,false) danger, cls.s is not null known, {fraction('sealed2')} x from fresh f left join cls using(s) where f.split='test' and us and q in ('r','c')),
      k as (select *, row_number() over (partition by q order by x) nq, row_number() over (partition by s order by x) ns, row_number() over (partition by s, observer order by x) same from r)
      select *, case when q='r' and nq<={SEALED['wild']} then 'wild' when q='c' and nq<={SEALED['garden']} then 'garden' when danger and ns<={SEALED['danger']} then 'danger' else 'each' end role from k
      where same<=2 and ((q='r' and nq<={SEALED['wild']}) or (q='c' and nq<={SEALED['garden']}) or (q='r' and danger and ns<={SEALED['danger']}) or (q='r' and known and ns<={SEALED['each']}))""")

    # ---- write
    kingdom = lambda s: "fungi" if int(im.FUNGI) in lineage[s] else "plantae"
    count = {(s, sp): n for s, sp, n in q("select s, split, count(*) from pick group by 1,2")}
    with open(os.path.join(a.out, "classes.csv"), "w", newline="") as f:
        w = csv.writer(f); w.writerow("class_index taxon_id name kingdom group genus_id genus family_id family order wild_us planted_us danger n_train n_val first_roster".split())
        for i, s in enumerate(order):
            c = chosen[s]; w.writerow([i, s, c["name"], kingdom(s), group(s), *up(s, "genus"), *up(s, "family"), up(s, "order")[1], c["wild"], c["planted"], int(c["danger"]), count.get((s, "train"), 0), count.get((s, "val"), 0), int(s in index)])
    cols = "photo photo_id, ext, case when s in (select s from cls) then s::varchar else 'unsupported' end \"label\", s taxon_id, observer observer_id, uuid observation_uuid, lic license, split, {role} \"role\", round(lat,2) lat, round(lon,2) lon, coalesce(mo,0) \"month\""
    con.execute(f"""create or replace table final as select {cols.format(role="'target'")} from pick union all select {cols.format(role="case q when 'r' then 'natural' else 'garden' end")} from natural_val
      union all select {cols.format(role="'unsupported'")} from others where uuid not in (select uuid from natural_val)""")
    login = os.path.join(a.cache, "observers.csv.gz"); con.execute(f"create or replace table login as select observer_id::int observer_id, login from read_csv('{login}', delim='\t', header=true, quote='', all_varchar=true)")
    put = lambda sql, name: con.execute(f"copy ({sql}) to '{os.path.join(a.out, name)}' (header, delimiter ',')")
    put("select * from final order by photo_id", "images.csv")
    put("select photo_id, login observer_login, license from final left join login using(observer_id) order by photo_id", "attribution.csv")
    put(f"select {cols.format(role=chr(34) + 'role' + chr(34))} from shut order by photo_id", "sealed/images.csv")
    # Place, month and abundance come from every licensed wild observation by a train observer, not only the photos used.
    train = "joined join who using(observer) join cls using(s) where split='train' and q='r' and lat is not null and lon is not null"
    put(f"select s taxon_id, least(89, greatest(0, floor((lat+90)/2)))::int*180 + least(179, greatest(0, floor((lon+180)/2)))::int cell, count(*) n from {train} group by 1,2 order by 1,2", "prior.csv")
    put(f"select s taxon_id, mo-1 \"month\", count(*) n from {train} and mo between 1 and 12 and lat>12 group by 1,2 order by 1,2", "month.csv")
    put(f"select cls.s taxon_id, count(*) filter(q='r') wild, count(*) filter(q='c') planted from cls left join (select j.s, j.q from joined j join who using(observer) where split='train' and us) using(s) group by 1 order by 1", "abundance.csv")
    stats = {"species": len(order), "new_species": len(order) - len(old), "danger_species": sum(c["danger"] for c in chosen.values()),
             "photos": {f"{r}/{s}": n for r, s, n in q("select role, split, count(*) from final group by 1,2 order by 1,2")},
             "sealed": dict(q("select role, count(*) from shut group by 1 order by 1")), "species_with_under_20_new_or_old_photos": q("select count(*) from (select cls.s, (select count(*) from pick p where p.s=cls.s)+(select count(*) from used u where u.s=cls.s) n from cls) where n<20")[0][0],
             "images_sha256": hashlib.sha256(open(os.path.join(a.out, "images.csv"), "rb").read()).hexdigest()}
    wild = q("select sum(usca), sum(usca) filter(s in (select s from cls)), sum(planted), sum(planted) filter(s in (select s from cls)) from seen")[0]
    stats["share_of_us_canada_observations_covered"] = round(wild[1] / wild[0], 4); stats["share_of_planted_covered"] = round(wild[3] / wild[2], 4)
    json.dump(stats, open(os.path.join(a.out, "stats.json"), "w"), indent=1); print(json.dumps(stats, indent=1))


def genera(cache, out):
    """taxon_id,genus_id for every plant and fungus species, so a genus answer can be checked for any photo."""
    import gzip
    rank, parent = {}, {}
    with gzip.open(os.path.join(cache, "taxa.csv.gz"), "rt", encoding="utf-8") as f:
        for row in csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE):
            if row[3] == "genus":
                rank[row[0]] = True
            elif row[3] == "species":
                parent[row[0]] = row[1].split("/")
    with open(out, "w", newline="") as f:
        w = csv.writer(f)
        for s, up in parent.items():
            if im.PLANTAE in up or im.FUNGI in up:
                w.writerow([s, next((x for x in reversed(up) if x in rank), "")])


def im_csv(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("mode", choices=["filter", "select", "genera"]); ap.add_argument("--cache", required=True); ap.add_argument("--db", default=""); ap.add_argument("--memory", default="11GB")
    for k in ("manifest", "focus", "sealed", "registry", "out"):
        ap.add_argument("--" + k)
    a = ap.parse_args()
    filter_tables(a.cache) if a.mode == "filter" else genera(a.cache, a.out) if a.mode == "genera" else select(a)
