#!/usr/bin/env python3
"""Synthetic end-to-end check of everyday_336.py: joins, isolation of sealed photos, train then final."""
import csv, json, os, subprocess, sys, tempfile
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    rng = np.random.default_rng(3); names = ["Conium maculatum", "Phytolacca americana"] + [f"Genus{k // 2} species{k}" for k in range(18)]; n = len(names)
    centres = rng.normal(size=(n + 2, 768)) * .5
    with tempfile.TemporaryDirectory() as d:
        for x in ("m", "f", "s", "e", "es"): os.mkdir(f"{d}/{x}")
        with open(f"{d}/m/classes.csv", "w", newline="") as f:
            w = csv.writer(f); w.writerow("class_index taxon_id name kingdom genus_id".split()); w.writerows([i, 100 + i, x, "plantae" if i < 15 else "fungi", x.split()[0]] for i, x in enumerate(names))
        base, focus, sealed, ids, emb = [], [], [], [], []
        for i in range(12000):
            k = int(rng.integers(n + 2)); obs = int(rng.integers(1500)); where = "base" if i < 8000 or k >= n else "focus" if i < 10500 else "sealed"
            sp = "sealed" if where == "sealed" else "val" if obs % 4 == 0 else "test" if obs % 4 == 1 and where == "base" else "train"
            place = [30 + k % 9, -120 + k, 1 + k % 12]
            if where == "base": base.append([i, 100 + k if k < n else "x", obs, sp, "target" if k < n else "unsupported" if k == n else "nonplant", *place])
            else: (focus if where == "focus" else sealed).append([i, 100 + k, obs if where == "focus" else obs + 9000, sp, "danger" if k < 2 else "common", *place])
            if i % 50: ids.append(i); emb.append(centres[k] + rng.normal(size=768) * 2)      # one in fifty failed to download
        ids, emb = np.array(ids), np.array(emb, np.float16); head = "photo_id label observer_id split role lat lon month license".split()
        for path, rows in ((f"{d}/m/images.csv", base), (f"{d}/f/focus_images.csv", focus + sealed[:50]), (f"{d}/s/focus_images.csv", sealed)):
            with open(path, "w", newline="") as f: w = csv.writer(f); w.writerow(head); w.writerows([*r, "cc-by"] for r in rows)
            with open(path.replace("images", "attribution"), "w", newline="") as f: w = csv.writer(f); w.writerow(["photo_id", "license", "observer_login"]); w.writerows([r[0], "CC-BY", f"user{r[2]}"] for r in rows)
        o = rng.permutation(len(ids)); half = len(o) // 2
        for j, part in enumerate((o[:half], o[half:])): np.savez(f"{d}/e/e336_{j:03d}.npz", photo_id=ids[part], emb=emb[part])
        json.dump({"taxa": [{"name": "Conium", "rank": "genus", "hazards": [{"severity": "potentially_fatal", "affected": ["humans"]}]}]}, open(f"{d}/reg.json", "w"))
        with open(f"{d}/credits.txt", "w") as f: f.write("\n".join(f"user{i}" for i in range(12000)))
        with open(f"{d}/few.txt", "w") as f: f.write("user1\n")
        run = lambda mode, focus, *x: subprocess.run([sys.executable, f"{HERE}/everyday_336.py", mode, "--manifest", f"{d}/m", "--focus", focus, "--embeddings", f"{d}/e", "--registry", f"{d}/reg.json", *x])
        assert run("train", f"{d}/f", "--out", f"{d}/w", "--credits", f"{d}/few.txt").returncode != 0      # uncredited photographers
        assert run("train", f"{d}/f", "--out", f"{d}/c", "--credits", f"{d}/credits.txt", "--epochs", "25", "--hidden", "64", "--rank", "16").returncode == 0
        r = json.load(open(f"{d}/c/train.json"))["results"]; print(json.dumps(r["everything"])[:900])
        assert r["base_roster"]["top1"] > .8 and r["focus_danger"]["warn_0.99"]["everyday_dangerous_warned"]["rate"] > .9
        assert r["everything"]["photos"] < 2000                                                   # half B only
        assert run("final", f"{d}/f", "--out", f"{d}/x", "--candidate", f"{d}/c").returncode != 0   # refuses non-sealed rows
        assert run("final", f"{d}/s", "--out", f"{d}/y", "--candidate", f"{d}/c").returncode == 0
        z = json.load(open(f"{d}/y/final.json")); c = json.load(open(f"{d}/c/config.json"))
        assert c["photo_rights"]["photographers"] > 1000
        assert z["config"] == c and abs(z["results"]["everything"]["top1"] - r["everything"]["top1"]) < .1 and not z["shipping_allowed"]
        print("everyday_336: all checks passed")


if __name__ == "__main__":
    main()
