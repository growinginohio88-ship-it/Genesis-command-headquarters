#!/usr/bin/env python3
"""Store the bundled content catalog without anything the phone can rebuild exactly.

  compact:  full catalog -> compact file.  Drops indexes and the search table, stores taxon references as numbers,
            and leaves out names, ids and generated sentences that follow from other columns.
  expand:   compact file -> the original schema.  The SQL lives in the compact file itself (expand_step), and the app
            (ContentDatabase.kt) runs exactly those statements once, on first launch.
  package:  compact a db/ asset directory in place, only after proving that expanding it restores every row.

Only SQL supported by Android 7's SQLite 3.9 is used.  Standard library only.
"""
import argparse
import hashlib
import os
import shutil
import sqlite3
import tempfile
from pathlib import Path

FORMAT = "compact-1"
LINK = {"taxon_id", "parent_id", "host_taxon_id", "lookalike_taxon_id"}     # columns holding a taxon id
SLUG = "lower(replace(scientific_name,' ','_'))"


def tables(con):
    """Ordinary tables and their columns.  The search table and its shadow tables are rebuilt from taxon_name."""
    names = [r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY rowid")]
    keep = [n for n in names if not n.startswith(("name_fts", "sqlite_"))]
    return {n: [r[1] for r in con.execute(f'PRAGMA table_info("{n}")')] for n in keep}


def has_rowid(con, table):
    return "WITHOUT ROWID" not in con.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name=?", (table,)).fetchone()[0].upper()


def integer_key(con, table):
    keys = [r for r in con.execute(f'PRAGMA table_info("{table}")') if r[5]]
    return keys[0][1] if len(keys) == 1 and keys[0][2].upper() == "INTEGER" else None


def split_sentence(body, name, families):
    """'<name> is <form> in the <family> family.<tail>' -> (form, family, tail), or None when it does not fit."""
    start = name + " is "
    if not body.startswith(start):
        return None
    form, sep, rest = body[len(start):].partition(" in the ")
    family, sep2, tail = rest.partition(" family.")
    return (form, family, tail) if sep and sep2 and family in families else None


def compact(source, target):
    src = sqlite3.connect(source); src.execute("PRAGMA query_only=1")
    Path(target).unlink(missing_ok=True); out = sqlite3.connect(target); out.execute("PRAGMA page_size=8192")
    steps = []
    schema = {n: s for n, s in src.execute("SELECT name, sql FROM sqlite_master WHERE sql IS NOT NULL")}
    row_of = dict(src.execute("SELECT taxon_id, rowid FROM taxon")); name_of = dict(src.execute("SELECT taxon_id, scientific_name FROM taxon"))
    families = {r[0] for r in src.execute("SELECT scientific_name FROM taxon")}
    columns = tables(src)
    order = ["taxon"] + [t for t in columns if t != "taxon"]
    for t in order:
        cols = columns[t]; rowid = has_rowid(src, t); key = integer_key(src, t)
        read = ("rowid, " if rowid else "") + ", ".join(f'"{c}"' for c in cols); data = [c for c in cols if c != key]
        rows = src.execute(f'SELECT {read} FROM "{t}" ORDER BY ' + ("rowid" if rowid else ", ".join(map(str, range(1, len(cols) + 1)))))
        out.execute(f"CREATE TABLE c_{t}(" + ", ".join((["k INTEGER PRIMARY KEY"] if rowid else []) + [f'"{c}"' for c in data]) + ")")
        links = [c for c in data if c in LINK and not (t == "taxon" and c == "taxon_id")]
        put = f"INSERT INTO c_{t} VALUES (" + ",".join("?" * (len(data) + rowid)) + ")"
        generated = []; forms = {}; fams = {}; kept = []
        for r in rows:
            head = r[:1] if rowid else (); v = dict(zip(cols, r[len(head):]))
            if t == "profile_text" and not rowid and v["section"] == "summary":    # a rowid could not be restored
                part = split_sentence(v["body"], name_of[v["taxon_id"]], families)
                if part:
                    form, family, tail = part
                    fid = forms.setdefault((form, tail, v["source_ids"]), len(forms) + 1); gid = fams.setdefault(family, len(fams) + 1)
                    generated.append((row_of[v["taxon_id"]], fid, gid)); continue
            if t == "taxon_name":                       # NULL means "same as the taxon's own name"
                own = src_names[v["taxon_id"]]
                if v["name"] == own[0 if v["kind"] == "accepted" else 1] and v["kind"] in ("accepted", "common"):
                    v["name"] = None
            if t == "taxon" and v["taxon_id"] == v["scientific_name"].translate(LOWER).replace(" ", "_"):
                v["taxon_id"] = None
            for c in links:
                if v[c] is not None:
                    v[c] = row_of[v[c]]                 # KeyError here means a dangling reference: refuse to pack
            kept.append(head + tuple(v[c] for c in data))
        if t == "taxon":
            src_names = {i: (s, p) for i, s, p in src.execute("SELECT taxon_id, scientific_name, primary_common_name FROM taxon")}
        out.executemany(put, kept)

        # How the phone turns this table back into the original.
        steps.append(schema[t]); joins = ""; pick = []
        for i, c in enumerate(data):
            if t == "taxon" and c == "taxon_id":
                pick.append(f"COALESCE(c.taxon_id, {SLUG.replace('scientific_name', 'c.scientific_name')})")
            elif c in links and t != "taxon":
                left = "LEFT JOIN"; joins += f" {left} taxon j{i} ON j{i}.rowid=c.\"{c}\""; pick.append(f"j{i}.taxon_id")
            elif t == "taxon" and c == "parent_id":
                pick.append(f"(SELECT COALESCE(p.taxon_id, {SLUG.replace('scientific_name', 'p.scientific_name')}) FROM c_taxon p WHERE p.k=c.parent_id)")
            elif t == "taxon_name" and c == "name":
                own = f"j{data.index('taxon_id')}"
                pick.append(f"COALESCE(c.name, CASE c.kind WHEN 'accepted' THEN {own}.scientific_name ELSE {own}.primary_common_name END)")
            else:
                pick.append(f'c."{c}"')
        into = ([key] if key else ["rowid"] if rowid else []) + [f'"{c}"' for c in data]
        steps.append(f'INSERT INTO "{t}"({", ".join(into)}) SELECT ' + ", ".join((["c.k"] if rowid else []) + pick)
                     + f" FROM c_{t} c{joins}" + (" ORDER BY c.k" if rowid else ""))
        if generated:
            out.execute("CREATE TABLE c_form(k INTEGER PRIMARY KEY, form, tail, source_ids)"); out.execute("CREATE TABLE c_family(k INTEGER PRIMARY KEY, name)")
            out.execute("CREATE TABLE c_sentence(k INTEGER PRIMARY KEY, form, family)")
            out.executemany("INSERT INTO c_form VALUES (?,?,?,?)", ((i, *f) for f, i in forms.items()))
            out.executemany("INSERT INTO c_family VALUES (?,?)", ((i, f) for f, i in fams.items()))
            out.executemany("INSERT INTO c_sentence VALUES (?,?,?)", sorted(generated))
            steps.append("INSERT INTO profile_text(taxon_id, section, body, source_ids) SELECT t.taxon_id, 'summary', "
                         "t.scientific_name || ' is ' || f.form || ' in the ' || m.name || ' family.' || f.tail, f.source_ids "
                         "FROM c_sentence s JOIN taxon t ON t.rowid=s.k JOIN c_form f ON f.k=s.form JOIN c_family m ON m.k=s.family")
            steps += ["DROP TABLE c_form", "DROP TABLE c_family", "DROP TABLE c_sentence"]
        steps.append(f"DROP TABLE c_{t}")
    # Indexes and search last: building them once over finished tables is quickest.
    steps += [s for n, s in schema.items() if s.upper().startswith("CREATE INDEX")]
    if "name_fts" in schema:
        linked = "content=" in schema["name_fts"]       # the sample catalog keeps its own copy of the names
        steps += [schema["name_fts"], "INSERT INTO name_fts(name_fts) VALUES('rebuild')" if linked else
                  "INSERT INTO name_fts(docid, name) SELECT name_id, name FROM taxon_name ORDER BY name_id"]
    out.execute("CREATE TABLE expand_step(k INTEGER PRIMARY KEY, sql TEXT NOT NULL)")
    out.execute("CREATE TABLE expand_check(name TEXT PRIMARY KEY, rows INTEGER NOT NULL)")
    out.executemany("INSERT INTO expand_step(sql) VALUES (?)", ((s,) for s in steps))
    out.executemany("INSERT INTO expand_check VALUES (?,?)", ((t, src.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]) for t in columns))
    out.commit(); out.execute("VACUUM"); out.close(); src.close()


LOWER = {c: c + 32 for c in range(ord("A"), ord("Z") + 1)}      # SQLite's lower() is ASCII only


def expand(path):
    """What ContentDatabase.kt does, statement for statement."""
    con = sqlite3.connect(path, isolation_level=None)
    checks = con.execute("SELECT name, rows FROM expand_check").fetchall()
    steps = [r[0] for r in con.execute("SELECT sql FROM expand_step ORDER BY k").fetchall()]
    con.execute("BEGIN")
    for s in steps:
        con.execute(s)
    for name, rows in checks:
        if con.execute(f'SELECT COUNT(*) FROM "{name}"').fetchone()[0] != rows:
            raise ValueError(f"{name}: wrong number of rows after expanding")
    con.execute("DROP TABLE expand_step"); con.execute("DROP TABLE expand_check"); con.execute("COMMIT"); con.execute("VACUUM")
    con.close()


def assert_same(a, b):
    """Every table, row, rowid, index, and search result must match."""
    x, y = sqlite3.connect(a), sqlite3.connect(b)
    objects = "SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'name_fts_%' ORDER BY type, name"
    if x.execute(objects).fetchall() != y.execute(objects).fetchall():
        raise ValueError("schema differs")
    for t in tables(x):
        pick = "rowid, *" if has_rowid(x, t) else "*"
        q = f'SELECT {pick} FROM "{t}" ORDER BY ' + ", ".join(str(i + 1) for i in range(len(tables(x)[t])))
        for left, right in zip(x.execute(q), y.execute(q)):
            if left != right or list(map(type, left)) != list(map(type, right)):
                raise ValueError(f"{t}: {left} != {right}")
        if x.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone() != y.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone():
            raise ValueError(f"{t}: row count differs")
    if "name_fts" in {r[1] for r in x.execute(objects)}:
        words = [r[0] for r in x.execute("SELECT name FROM taxon_name WHERE name_id % 97 = 0 LIMIT 400")]
        for w in [w.split()[0].strip("().,'\"-×")[:6] for w in words] + ["poison", "oak", "wild carrot"]:
            if w.isalpha() or " " in w:
                q = "SELECT docid FROM name_fts WHERE name_fts MATCH ? ORDER BY docid"; m = (" ".join(p + "*" for p in w.split()),)
                if x.execute(q, m).fetchall() != y.execute(q, m).fetchall():
                    raise ValueError(f"search differs for {w}")
    if y.execute("PRAGMA integrity_check").fetchone()[0] != "ok" or y.execute("PRAGMA foreign_key_check").fetchone():
        raise ValueError("expanded catalog is damaged")
    x.close(); y.close()


def package(directory):
    props_path = Path(directory) / "db.properties"
    props = dict(line.split("=", 1) for line in props_path.read_text().splitlines() if "=" in line and not line.startswith("#"))
    db = Path(directory) / props["db.file"]
    if props.get("db.format"):
        raise SystemExit("already compact")
    if hashlib.sha256(db.read_bytes()).hexdigest() != props["db.sha256"]:
        raise SystemExit("catalog does not match db.properties")
    with tempfile.TemporaryDirectory() as d:
        small, back = os.path.join(d, "small.db"), os.path.join(d, "back.db")
        compact(db, small); shutil.copyfile(small, back); expand(back); assert_same(db, back)
        before = db.stat().st_size; shutil.copyfile(small, db)
    props["db.format"] = FORMAT; props["db.sha256"] = hashlib.sha256(db.read_bytes()).hexdigest()
    props_path.write_text("".join(f"{k}={v}\n" for k, v in props.items()))
    print(f"catalog {before:,} -> {db.stat().st_size:,} bytes; expanded copy matches the original exactly")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("package", help="db/ asset directory to compact in place"); package(ap.parse_args().package)
