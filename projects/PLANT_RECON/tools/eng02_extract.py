"""PR-ENG-02 stage 0: freeze the baseline engine's outputs for offline experiments.

Runs the shipped research TFLite model (exactly what the phone runs) over the fixed
train / calibration / test photo partitions and saves, per photo and per view:
  - raw logits (the app applies softmax(logits / T), T from report.json)
  - the 1280-value pooled image embedding (read from inside the same TFLite graph)

Views: c = the app's centre crop, f = mirror image, z = tighter centre zoom (80%).
Only the calibration partition may be used to choose settings; the test partition
is read once for the report (PR-ENG-02 Â§8: never train on locked test data).

Output: <out>/<split>.npz with keys logit_<view>, emb_<view>, y, sha, observer, source.
"""
import argparse, json, time
from pathlib import Path
import numpy as np
import train_genesis_engine as tg
from finetune_genesis_engine import app_input_u8

VIEWS = {"c": lambda x: x, "f": lambda x: x[:, ::-1], "z": None}


def zoom(x, frac=0.8):
    import tensorflow as tf
    s = x.shape[0]; h = int(round(s * frac)); o = (s - h) // 2
    return tf.image.resize(x[o:o + h, o:o + h].astype(np.float32), [s, s]).numpy()


def runner(model_path, batch):
    import tensorflow as tf
    it = tf.lite.Interpreter(model_path=str(model_path), num_threads=4, experimental_preserve_all_tensors=True)
    inp = it.get_input_details()[0]
    it.resize_tensor_input(inp["index"], [batch] + list(inp["shape"][1:])); it.allocate_tensors()
    out = it.get_output_details()[0]["index"]
    # pooled embedding and raw (pre-temperature) logits, by their layer names inside the graph
    det = it.get_tensor_details()
    def find(key):
        hits = [d["index"] for d in det if key in d["name"]]
        if not hits: raise SystemExit(f"tensor {key} not found")
        return hits[-1]
    emb = find("avg_pool/Mean"); out = find("species_logits/MatMul")
    def run(X):
        n = len(X); P = []; E = []
        for i in range(0, n, batch):
            b = X[i:i + batch]; k = len(b)
            if k < batch: b = np.concatenate([b, np.zeros((batch - k,) + b.shape[1:], b.dtype)])
            it.set_tensor(inp["index"], b.astype(np.float32)); it.invoke()
            P.append(it.get_tensor(out)[:k].copy()); E.append(it.get_tensor(emb)[:k].astype(np.float16))
        return np.concatenate(P).astype(np.float32), np.concatenate(E)
    return run


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--store", type=Path, required=True); p.add_argument("--model", type=Path, required=True)
    p.add_argument("--input-cache", type=Path, required=True); p.add_argument("--out", type=Path, required=True)
    p.add_argument("--splits", default="calibration,test,train"); p.add_argument("--batch", type=int, default=16)
    p.add_argument("--limit", type=int, default=0, help="smoke test: only this many photos per split")
    a = p.parse_args()
    props = dict(l.split("=", 1) for l in (a.model / "model.properties").read_text().splitlines() if "=" in l and not l.startswith("#"))
    tg.SIZE = int(props["input.width"])
    classes = [l.split("\t")[1] for l in (a.model / "labels.txt").read_text().splitlines() if l.strip() and not l.startswith("#")]
    idx = {c: i for i, c in enumerate(classes)}
    rows, _ = tg.collect(a.store, "research")
    run = runner(a.model / "model.tflite", a.batch)
    a.out.mkdir(parents=True, exist_ok=True)
    for split in a.splits.split(","):
        rs = [r for r in rows if r["split"] == split and r["scientific_name"] in idx]
        if a.limit: rs = rs[:a.limit]
        X, keep = [], []
        for r in rs:
            try: X.append(app_input_u8(r["file"], r["sha256"], a.input_cache)); keep.append(r)
            except Exception: pass
        X = np.stack(X); t = time.time(); res = {}
        views = "c" if split == "train" else "cfz"
        for v in views:
            Xv = X if v == "c" else (X[:, :, ::-1] if v == "f" else np.stack([zoom(x) for x in X]))
            res[f"logit_{v}"], res[f"emb_{v}"] = run(Xv)
            print(f"{split} view {v}: {len(X)} photos, {time.time() - t:.0f}s", flush=True)
        np.savez(a.out / f"{split}.npz", y=np.array([idx[r["scientific_name"]] for r in keep]),
                 sha=np.array([r["sha256"] for r in keep]),
                 observer=np.array([r["observer_candidate"].strip().casefold() for r in keep]),
                 source=np.array([r.get("source", "") for r in keep]), **res)
    (a.out / "classes.json").write_text(json.dumps(classes))


if __name__ == "__main__":
    main()
