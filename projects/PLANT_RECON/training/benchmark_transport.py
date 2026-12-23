"""Fixed packed candidate, verified against the pinned FP32 pair in both splits."""
import csv
import json
from pathlib import Path
from time import perf_counter
import compression_benchmark as bench
from pack_weights import pack, restore


def find(root, name):
    hit, = Path(root).rglob(name)
    return hit


def main():
    out = Path("results")
    out.mkdir(exist_ok=True)
    sources = {k: find("model", k + ".tflite") for k in bench.EXPECTED}
    for k, path in sources.items():
        assert bench.digest(path) == bench.EXPECTED[k]
    fp16 = find("half", "species_fp16.tflite")
    gate = find("half", "gate_fp16.tflite")
    assert bench.digest(fp16) == bench.FP16_BASELINE["species"]["sha256"]
    assert bench.digest(gate) == "79a25d552d7e1944455b05f215221f94b9ff485c4fcd9c53376281b367f647a0"
    archive = out / "species.pr13"
    archive.write_bytes(pack(fp16.read_bytes()))
    start = perf_counter()
    restored = Path("restored.tflite")
    restored.write_bytes(restore(archive.read_bytes()))
    report = dict(research_only=True, production_eligible=False, target_bytes=45000000,
                  unpack_ms=(perf_counter()-start)*1000, packed_sha256=bench.digest(archive),
                  restored_sha256=bench.digest(restored), gate_sha256=bench.digest(gate),
                  transport_bytes=archive.stat().st_size + gate.stat().st_size,
                  runtime_model_bytes=restored.stat().st_size + gate.stat().st_size)
    print(report)
    classes = list(csv.DictReader(find("manifest", "classes.csv").open()))
    rows = list(csv.DictReader(find("manifest", "images.csv").open()))
    labels = {r["taxon_id"]: int(r["class_index"]) for r in classes}
    forced = {r["taxon_id"] for r in classes if r["forced"] == "1"}
    candidates = {"species": restored, "gate": gate}
    for split, seed in (("val", 127), ("test", 913)):
        requested = bench.sample(rows, split, forced, seed)
        samples = bench.download(requested)
        assert len(samples) >= .9 * len(requested)
        assert all(sum(r["role"] == role for r, _ in samples) >= 100 for role in ("target","unsupported","nonplant"))
        rec = report[split] = {"requested": len(requested), "downloaded": len(samples)}
        ref, pred = {}, {}
        for k, source in sources.items():
            ref[k], baseline = bench.predict(source, samples)
            pred[k], timing = bench.predict(candidates[k], samples)
            metrics = bench.metrics(pred[k], ref[k], samples, labels, k, forced)
            result = rec[k] = dict(validation=metrics, bytes=candidates[k].stat().st_size,
                                    baseline_median_ms=baseline["median_ms"], **timing)
            # Both files are FP16 graphs. Apply the existing FP16 agreement and latency screen.
            result["screen_pass"] = bench.screen_pass(result, source.stat().st_size, "fp16", result["bytes"])
            print(split, k, result)
        for name, probs in (("reference", ref), ("candidate", pred)):
            rec[name] = bench.decision_metrics(probs["species"], probs["gate"], samples, classes, labels)
        rec["both_pass"] = all(rec[k]["screen_pass"] for k in sources)
        (out / "transport.json").write_text(json.dumps(report, indent=2, allow_nan=False))
        if not rec["both_pass"] or report["transport_bytes"] > report["target_bytes"]:
            archive.unlink()
            break


if __name__ == "__main__":
    main()
