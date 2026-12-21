"""PR-ENG-02: score a new research model on EXACTLY the field-photo test set the baseline was measured on.

The baseline's frozen test photos (eng02_extract.py output) are re-run through the new TFLite model
(the same thing the phone runs). Photos are field photos only; the new model's calibration-chosen
abstention threshold (from its own report.json) is used, so nothing is tuned on test.
Reports, for the baseline's species only and for those photos only: top-1, top-3, answered, precision.
"""
import argparse, json
from pathlib import Path
import numpy as np
import train_genesis_engine as tg
from finetune_genesis_engine import app_input_u8


def labels(model):
    return [l.split("\t")[1] for l in (model / "labels.txt").read_text(encoding="utf8").splitlines() if l.strip() and not l.startswith("#")]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--store", type=Path, required=True); ap.add_argument("--frozen", type=Path, required=True)
    ap.add_argument("--base-model", type=Path, required=True); ap.add_argument("--new-model", type=Path, required=True)
    ap.add_argument("--input-cache", type=Path, required=True); ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    import tensorflow as tf
    props = dict(l.split("=", 1) for l in (a.new_model / "model.properties").read_text().splitlines() if "=" in l and not l.startswith("#"))
    tg.SIZE = int(props["input.width"])
    base_l, new_l = labels(a.base_model), labels(a.new_model)
    ni = {n: i for i, n in enumerate(new_l)}
    te = np.load(a.frozen / "test.npz"); sha = [str(s) for s in te["sha"]]; yb = te["y"]
    rows, _ = tg.collect(a.store, "research"); file = {r["sha256"]: r["file"] for r in rows}
    it = tf.lite.Interpreter(model_path=str(a.new_model / "model.tflite"), num_threads=4); it.allocate_tensors()
    i0 = it.get_input_details()[0]["index"]; o0 = it.get_output_details()[0]["index"]
    def run(shas):
        out = []
        for s in shas:
            x = app_input_u8(file[s], s, a.input_cache).astype(np.float32)[None]
            it.set_tensor(i0, x); it.invoke(); out.append(it.get_tensor(o0)[0].copy())
        return np.stack(out)
    P = run(sha)
    a.out.mkdir(parents=True, exist_ok=True)
    ca = np.load(a.frozen / "calibration.npz")  # saved so ensembles can be tuned on calibration, never on test
    np.savez_compressed(a.out / "new_outputs.npz", test_sha=np.array(sha), test_p=P,
                        cal_sha=ca["sha"], cal_p=run([str(s) for s in ca["sha"]]), labels=np.array(new_l))
    rep = json.loads((a.new_model / "report.json").read_text()); thr = rep["test"]["abstain_threshold"]
    y = np.array([ni.get(base_l[k], -1) for k in yb]); keep = y >= 0
    P, y = P[keep], y[keep]; pred = P.argmax(1); top3 = np.argsort(-P, 1)[:, :3]; am = P.max(1) >= thr; ok = pred == y
    base_rep = json.loads((a.base_model / "report.json").read_text())["test"]
    out = {"photos": int(len(y)), "species_in_new_model": len(new_l), "threshold_from_new_model_calibration": thr,
           "new": {"top1": float(ok.mean()), "top3": float(np.mean([t in r for t, r in zip(y, top3)])), "answered": float(am.mean()),
                   "precision_when_answering": float(ok[am].mean()) if am.any() else None},
           "baseline": {k: base_rep[k] for k in ("top1", "top3", "answered_fraction", "precision_when_answering")}}
    # thin species view: those the baseline had <40 train photos for are reported in per-species csv by the caller
    a.out.mkdir(parents=True, exist_ok=True); (a.out / "eng02_compare.json").write_text(json.dumps(out, indent=1)); print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
