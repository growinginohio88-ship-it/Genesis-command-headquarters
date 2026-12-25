#!/usr/bin/env python3
"""Synthetic end-to-end and unit checks for everyday_answer.py. Not accuracy evidence."""
import csv
import json
import os
import subprocess
import sys
import tempfile
import unittest

import numpy as np
import torch

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import everyday_answer as ea  # noqa: E402


class Units(unittest.TestCase):
    def test_prior_keeps_unknown_mass(self):
        L = torch.randn(6, 5)
        place = (torch.randn(2, 3), torch.tensor([0, 1, 0, 1, 0, 1]))
        P, Q = ea.posterior(L, 3, 1.0), ea.posterior(L, 3, 1.0, place, .8, rows=torch.arange(6))
        self.assertTrue(torch.allclose(P[:, 3:], Q[:, 3:], atol=1e-6))
        self.assertTrue(torch.allclose(Q.sum(1), torch.ones(6), atol=1e-5))

    def test_prior_prefers_local_species(self):
        ny, la = ea.cell_of({"lat": 41, "lon": -74}), ea.cell_of({"lat": 34, "lon": -118})
        p = ea.Prior(np.array([ny] * 20 + [la] * 20), np.zeros(40, int), np.array([0] * 20 + [1] * 20), 2)
        t, inv = p.place(np.array([ny, la, -1]), 1.0)
        z = t[inv]
        self.assertGreater(z[0, 0], z[0, 1]); self.assertGreater(z[1, 1], z[1, 0])
        self.assertEqual(float(z[2].abs().sum()), 0.0)

    def test_pick_meets_floor_or_refuses(self):
        s = np.linspace(0, 1, 1000); good = s > .5
        t = ea.pick(s, good, .95, np.ones(1000, bool))
        self.assertGreaterEqual(good[s >= t].mean(), .95)
        self.assertGreater(ea.pick(s, np.zeros(1000, bool), .95, np.ones(1000, bool)), 1)


class EndToEnd(unittest.TestCase):
    def test_all_heads(self):
        rng = np.random.default_rng(1)
        names = ["Conium maculatum", "Taraxacum officinale"] + [f"Genus{k // 2} species{k}" for k in range(28)]
        n = len(names); centres = rng.normal(size=(n + 2, 768)) * .35
        with tempfile.TemporaryDirectory() as d:
            m, sh = os.path.join(d, "m"), os.path.join(d, "s"); os.makedirs(m); os.makedirs(sh)
            with open(f"{m}/classes.csv", "w", newline="") as f:
                w = csv.writer(f); w.writerow("class_index taxon_id name kingdom group genus_id genus family_id family order eligible_licensed_observations n_train n_val n_test forced".split())
                for i, x in enumerate(names):
                    w.writerow([i, 100 + i, x, "plantae", "g", x.split()[0], x.split()[0], i // 6, "f", "o", 50 + i, 1, 1, 1, 0])
            rows, y = [], []
            for i in range(9000):
                k = int(rng.integers(n + 2)); obs = int(rng.integers(900)); sp = "val" if obs % 5 == 0 else "test" if obs % 5 == 1 else "train"
                role = "target" if k < n else "unsupported" if k == n else "nonplant"
                rows.append([i, "jpg", 100 + k if k < n else role, 100 + k, obs, i, "cc0", sp, role, "plantae", 30 + k % 15, -120 + k, 1 + k % 12, "west" if k % 2 else "east"]); y.append(k)
            with open(f"{m}/images.csv", "w", newline="") as f:
                w = csv.writer(f); w.writerow("photo_id ext label taxon_id observer_id observation_uuid license split role kingdom lat lon month region".split()); w.writerows(rows)
            x = (centres[y] + rng.normal(size=(9000, 768)) * 3).astype(np.float16); tr = np.array([r[7] == "train" for r in rows]); ti = np.flatnonzero(tr)
            np.savez(f"{sh}/shard_000.npz", idx=np.arange(9000), species=x, aug_idx=ti, aug_species=x[ti])
            json.dump({"taxa": [{"name": "Conium", "rank": "genus", "hazards": [{"severity": "potentially_fatal", "affected": ["humans"]}]}]}, open(f"{d}/reg.json", "w"))
            os.makedirs(f"{d}/ck")
            torch.save({"species": {"fc.weight": torch.tensor(centres, dtype=torch.float32), "fc.bias": torch.zeros(n + 2), "mean": torch.zeros(768), "std": torch.ones(768)}}, f"{d}/ck/heads.pt")
            for head in ("existing", "linear", "residual"):
                subprocess.run([sys.executable, f"{HERE}/everyday_answer.py", "--manifest", m, "--shards", sh, "--registry", f"{d}/reg.json", "--checkpoint", f"{d}/ck",
                                "--head", head, "--epochs", "40", "--regression", "--out", f"{d}/{head}"], check=True)
                r = json.load(open(f"{d}/{head}/report.json"))
                self.assertFalse(r["shipping_allowed"])
                self.assertGreater(r["photo_only"]["everyday_95"]["all"]["top1"], .3)
                self.assertGreater(r["photo_only"]["hazard"]["0.98"]["mass"]["caught"], .8)
            os.makedirs(f"{d}/v"); np.savez(f"{d}/v/views_000.npz", idx=np.arange(9000), wide336=x, zoom224=x)
            W = np.zeros((768, 4), np.float32); np.savez(f"{d}/gate.npz", W=W, b=np.array([5., 0, 0, -30], np.float32), minimum=.5, margin=.2)
            for head in ("linear", "residual"):
                subprocess.run([sys.executable, f"{HERE}/everyday_eval.py", "--manifest", m, "--shards", sh, "--registry", f"{d}/reg.json", "--gate", f"{d}/gate.npz",
                                "--head", f"{d}/{head}/head.pt", "--views", f"{d}/v", "--out", f"{d}/eval"], check=True)
                r = json.load(open(f"{d}/eval/eval.json"))
                self.assertFalse(r["shipping_allowed"]); r = r["configurations"]
                self.assertEqual(r["centre224"]["gate_passes_real_plants"], 1.0)
                self.assertGreater(r["centre224"]["recon_guard"]["0.99"]["severe_photos"], 0)
                self.assertEqual(r["wide336"]["top1"], r["centre224"]["top1"])       # identical features, identical answers
                self.assertAlmostEqual(r["centre224_int8"]["top1"], r["centre224"]["top1"], delta=.02)


if __name__ == "__main__":
    unittest.main()
