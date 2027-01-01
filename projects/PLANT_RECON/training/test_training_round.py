#!/usr/bin/env python3
"""Check source/split isolation before any new data enters training."""
import csv, tempfile
from pathlib import Path
from prepare_training_round import synthetic_rows, botanical_rows

def main():
    rows, images = synthetic_rows(groups=60, variants=2)
    groups = {}
    for row in rows:
        groups.setdefault(row["template_group"], set()).add(row["split"])
    assert all(len(v) == 1 for v in groups.values())
    assert {r["split"] for r in rows} == {"train", "val"}
    assert len({r["photo_id"] for r in rows}) == len(rows)
    assert all(x.shape == (336,336,3) for x in images)
    with tempfile.TemporaryDirectory() as tmp:
        m, f = Path(tmp)/"m", Path(tmp)/"f"; m.mkdir(); f.mkdir()
        fields = "photo_id label observer_id split role license month".split()
        def write(path, fields, rows):
            with path.open("w", newline="") as stream:
                w = csv.DictWriter(stream, fieldnames=fields); w.writeheader(); w.writerows(rows)
        items = [dict(photo_id=str(i),label="100",observer_id=str(i),split=split,role=role,license="cc-by",month="6")
                 for i,(split,role) in enumerate([("train","target"),("val","target"),("test","target"),("train","nonplant"),("train","unsupported")])]
        write(m/"images.csv", fields, items)
        write(m/"attribution.csv", ["photo_id","observer_login","license"],
              [dict(photo_id=str(i),observer_login="photographer",license="cc-by") for i in range(5)])
        write(f/"focus_images.csv", fields, [])
        write(f/"focus_attribution.csv", ["photo_id","observer_login","license"], [])
        selected = botanical_rows(str(m),str(f),10)
        assert len(selected)==1 and selected[0]["photo_id"]=="0"
        write(m/"attribution.csv", ["photo_id","observer_login","license"], [])
        try:
            botanical_rows(str(m),str(f),10)
        except ValueError:
            pass
        else:
            raise AssertionError("missing attribution was accepted")
    print("training round isolation checks passed")

if __name__ == "__main__":
    main()
