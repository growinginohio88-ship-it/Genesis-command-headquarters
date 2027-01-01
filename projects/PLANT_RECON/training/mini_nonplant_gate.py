#!/usr/bin/env python3
"""Tiny research non-plant head on existing 768-dimensional image features.
No second image network; calibration preserves 99.5% botanical validation-A recall.
"""
import argparse, csv, hashlib, json, os
from pathlib import Path
import numpy as np
import torch
import torch.nn.functional as F
import everyday_answer as ea
import train_roster2 as tr

def load(a):
    roster = tr.Roster(a.roster, a.registry)
    rows = []
    for r in ea.read_csv(os.path.join(a.manifest, "images.csv")):
        if r["split"] in ("train", "val"):
            rows.append((r, "nonplant" if r["role"] == "nonplant" else "target" if r["taxon_id"] in roster.index else "unsupported"))
    for r in ea.read_csv(os.path.join(a.focus, "focus_images.csv")):
        if r["split"] in ("train", "val"):
            rows.append(({**r, "taxon_id": r["label"]}, "target"))
    for folder in [*a.more, a.roster]:
        rows.extend((r, r["role"]) for r in ea.read_csv(os.path.join(folder, "images.csv")) if r["split"] in ("train", "val"))
    return roster, tr.Photos(roster, rows, a.embeddings)

def main():
    ap = argparse.ArgumentParser()
    for key in ("roster", "manifest", "focus", "registry", "out"):
        ap.add_argument("--" + key, required=True)
    ap.add_argument("--more", nargs="*", default=[])
    ap.add_argument("--embeddings", nargs="+", required=True)
    a = ap.parse_args(); out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    torch.set_num_threads(min(4, os.cpu_count() or 2)); torch.manual_seed(20261231)
    roster, p = load(a)
    train = np.flatnonzero(p.split == "train")
    A = np.flatnonzero((p.split == "val") & (p.half == 0))
    B = np.flatnonzero((p.split == "val") & (p.half == 1))
    assert not set(p.observer[train]) & set(p.observer[A]) and not set(p.observer[train]) & set(p.observer[B])
    y = (p.y == roster.n + 1).astype(np.float32)
    assert y[train].sum() > 100 and (y[train] == 0).sum() > 100
    rng = np.random.default_rng(20261231)
    probe = p.x[rng.choice(train, min(30000, len(train)), replace=False)].astype(np.float32)
    mean, std = probe.mean(0), probe.std(0) + 1e-4
    net = torch.nn.Linear(768, 1)
    optimizer = torch.optim.AdamW(net.parameters(), lr=.003, weight_decay=.001)
    positive_weight = torch.tensor(float((y[train] == 0).sum() / y[train].sum()))
    # Keep the small real-object strata useful beside the much larger animal corpus.
    counts = {str(k): int(((p.stratum[train] == k) & (y[train] == 1)).sum()) for k in np.unique(p.stratum[train][y[train] == 1])}
    sample_weight = np.ones(len(y), np.float32)
    for key, count in counts.items():
        sample_weight[(p.stratum == key) & (y == 1)] = np.clip(float(y[train].sum()) / (len(counts) * count), .25, 30.)
    for epoch in range(12):
        order = rng.permutation(train)
        for at in range(0, len(order), 4096):
            j = order[at:at+4096]
            x = torch.from_numpy((p.x[j].astype(np.float32) - mean) / std)
            losses = F.binary_cross_entropy_with_logits(net(x).squeeze(1), torch.from_numpy(y[j]), pos_weight=positive_weight, reduction="none")
            weights = torch.from_numpy(sample_weight[j])
            loss = (losses * weights).sum() / weights.sum()
            optimizer.zero_grad(set_to_none=True); loss.backward(); optimizer.step()
        print("mini gate epoch", epoch + 1, "loss", float(loss), flush=True)
    def predict(rows):
        scores = []
        with torch.inference_mode():
            for at in range(0, len(rows), 4096):
                x = (p.x[rows[at:at+4096]].astype(np.float32) - mean) / std
                scores.extend(torch.sigmoid(net(torch.from_numpy(x))).squeeze(1).numpy().tolist())
        return np.asarray(scores)
    pa = predict(A); botanical = pa[y[A] == 0]
    assert len(botanical) >= 100
    # Strictly greater avoids losing a block of tied plant scores.
    threshold = float(np.quantile(botanical, .995, method="higher"))
    pb = predict(B); rejected = pb > threshold
    def metric(mask):
        count = int(mask.sum())
        return dict(n=count, rejected=int((mask & rejected).sum()), rate=float(rejected[mask].mean()) if count else None)
    report = dict(research_only=True, shipping_allowed=False, kind="linear_nonplant_gate_on_shared_768_features",
        train_rows=len(train), nonplant_train_strata=counts, weighting="inverse nonplant stratum frequency capped at 30x; train counts only",
        calibration="validation A only; botanical rejection target <=0.5%",
        threshold=threshold, validation_b=dict(botanical=metric(y[B] == 0), nonplant=metric(y[B] == 1)),
        strata={str(k):metric((p.stratum[B] == k) & (y[B] == 1)) for k in np.unique(p.stratum[B][y[B] == 1])},
        limitation="Synthetic-screen results do not establish real-screen or real-inanimate accuracy.")
    path = out / "mini_nonplant_gate.npz"
    np.savez_compressed(path, mean=mean, std=std, weight=net.weight.detach().numpy()[0], bias=net.bias.detach().numpy(), threshold=np.array(threshold))
    report["file_bytes"] = path.stat().st_size
    report["sha256"] = hashlib.sha256(path.read_bytes()).hexdigest()
    assert report["file_bytes"] < 20000
    (out / "mini_gate_report.json").write_text(json.dumps(report, indent=2))
    print(json.dumps(report), flush=True)

if __name__ == "__main__":
    main()
