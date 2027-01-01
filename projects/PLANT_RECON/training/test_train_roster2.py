#!/usr/bin/env python3
"""Synthetic end-to-end check of train_roster2.py: joins, isolation of sealed photos, train, final, then the app's file."""
import csv, json, os, subprocess, sys, tempfile
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))


def table(path, head, rows):
    with open(path, "w", newline="") as f:
        w = csv.writer(f); w.writerow(head.split()); w.writerows(rows)


def main():
    rng = np.random.default_rng(3); names = ["Conium maculatum", "Phytolacca americana"] + [f"Genus{k // 2} species{k}" for k in range(18)]; n = len(names)
    centres = rng.normal(size=(n + 3, 768)) * .5; twin = {5: 4, 7: 6, 9: 8, 11: 10}      # genera whose two species look alike
    for k, j in twin.items(): centres[k] = centres[j] + rng.normal(size=768) * .05
    with tempfile.TemporaryDirectory() as d:
        for x in ("m", "f", "r", "r/sealed", "e"): os.mkdir(f"{d}/{x}")
        genus = [x.split()[0] for x in names]
        table(f"{d}/r/classes.csv", "class_index taxon_id name kingdom genus_id", [[i, 100 + i, x, "plantae" if i < 15 else "fungi", genus[i]] for i, x in enumerate(names)])
        base, focus, new, sealed, ids, emb = [], [], [], [], [], []
        for i in range(56000):
            k = int(rng.integers(n + 2)); obs = int(rng.integers(5000)); where = ("base", "focus", "new", "sealed")[int(rng.integers(4))]
            if k >= n: where = "base"
            sp = "test" if where == "sealed" else "val" if obs % 3 == 0 else "test" if obs % 3 == 1 and where == "base" else "train"; j = twin.get(k, k); place = [30 + j % 9, -120 + j, 1 + j % 12]
            if where == "base": base.append([i, 100 + k if k < n else 999, obs, sp, "target" if k < n else "unsupported" if k == n else "nonplant", *place])
            elif where == "focus": focus.append([i, 100 + k, obs, sp, "danger", *place])
            elif where == "new" and i % 7 == 0: new.append([i, genus[k], obs, sp, "garden_genus", *place])
            elif where == "new": new.append([i, 100 + k, obs, sp, ("natural", "garden")[i % 2] if sp == "val" else "target", *place])
            else: sealed.append([i, 100 + k, obs + 9000, sp, ("wild", "garden", "danger", "each")[i % 4], *place])
            if i % 50: ids.append(i); emb.append(centres[k] + rng.normal(size=768) * 1.5)      # one in fifty failed to download
        head = "photo_id taxon_id observer_id split role lat lon month"
        for path, rows, h in ((f"{d}/m/images.csv", base, head), (f"{d}/f/focus_images.csv", focus, head.replace("taxon_id", "label")), (f"{d}/r/images.csv", new, head), (f"{d}/r/sealed/images.csv", sealed, head)):
            table(path, h, rows)
        same = [(k, twin.get(k, k)) for k in range(n)]                                # ... and grow in the same place at the same time
        table(f"{d}/r/prior.csv", "taxon_id cell n", [[100 + k, (120 + j % 9) // 2 * 180 + (60 + j) // 2, 40] for k, j in same])
        table(f"{d}/r/month.csv", "taxon_id month n", [[100 + k, j % 12, 40] for k, j in same]); table(f"{d}/r/abundance.csv", "taxon_id wild planted", [[100 + k, 40, k] for k in range(n)])
        with open(f"{d}/genera.csv", "w") as f: f.writelines(f"{100 + k},{genus[k]}\n" for k in range(n))
        ids, emb = np.array(ids), np.array(emb, np.float16); o = rng.permutation(len(ids)); half = len(o) // 2
        for j, part in enumerate((o[:half], o[half:])): np.savez(f"{d}/e/e336_{j:03d}.npz", photo_id=ids[part], emb=emb[part])
        json.dump({"taxa": [{"name": "Conium", "rank": "genus", "hazards": [{"severity": "potentially_fatal", "affected": ["humans"]}]}]}, open(f"{d}/reg.json", "w"))
        def run(mode, *x, roster=f"{d}/r"):
            return subprocess.run([sys.executable, f"{HERE}/train_roster2.py", mode, "--roster", roster, "--registry", f"{d}/reg.json", "--genera", f"{d}/genera.csv", "--embeddings", f"{d}/e", *x]).returncode
        assert run("train", "--manifest", f"{d}/m", "--focus", f"{d}/f", "--out", f"{d}/c", "--epochs", "20", "--hidden", "64", "--rank", "16") == 0
        r = json.load(open(f"{d}/c/train.json")); b = r["half_b"]; c = r["config"]; print(json.dumps(b["everything"]))
        assert b["everything"]["top1"] > .6 and b["warned_ishigh"]["rate"] > .95 and c["alarm"]["hold"] >= c["alarm"]["warn"]
        assert b["everything"]["named_right"]["rate"] > .95 and b["everything"]["genus"] > .02 and b["everything"]["genus_right"]["rate"] > .9
        assert b["everything"]["photos"] < 9000                                                   # half B only
        assert b["garden_genus"]["photos"] > 100 and b["garden_genus"]["best_guess_genus"] > .9
        assert run("evaluate", "--manifest", f"{d}/m", "--focus", f"{d}/f", "--candidate", f"{d}/c", "--out", f"{d}/evaluated") == 0
        frozen = json.load(open(f"{d}/evaluated/evaluate.json"))
        assert frozen["config"] == c and frozen["half_b"] == b, "evaluation must preserve the frozen configuration and results"
        assert run("tune", "--manifest", f"{d}/m", "--focus", f"{d}/f", "--candidate", f"{d}/c", "--out", f"{d}/t") == 0
        again = json.load(open(f"{d}/t/config.json")); assert again == c, "tuning a finished head must give the same settings"
        assert run("final", "--out", f"{d}/y", "--candidate", f"{d}/c") == 0
        z = json.load(open(f"{d}/y/final.json"))["location_on"]; assert abs(z["everything"]["top1"] - b["everything"]["top1"]) < .1
        os.rename(f"{d}/r/sealed/images.csv", f"{d}/keep.csv"); table(f"{d}/r/sealed/images.csv", head, new)
        assert run("final", "--out", f"{d}/x", "--candidate", f"{d}/c") != 0                       # refuses photos that are not sealed
        assert subprocess.run([sys.executable, f"{HERE}/export_everyday.py", "head", "--candidate", f"{d}/c", "--roster", f"{d}/r", "--registry", f"{d}/reg.json", "--out", f"{d}/h.bin"]).returncode == 0
        print("train_roster2: all checks passed")


if __name__ == "__main__":
    main()
