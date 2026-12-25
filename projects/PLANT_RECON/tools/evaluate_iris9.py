#!/usr/bin/env python3
"""Evaluation only. Never writes to Android assets or claims real-world accuracy."""
import argparse
import csv
import hashlib
import json
import pathlib
import tempfile
import time
import urllib.request
import urllib.error
from email.utils import parsedate_to_datetime
from datetime import datetime, timezone

REPO = "brunopaiva15/iris"
REVISION = "0d5bd2131f62c7ccbb2af2dbf772e391397ab8b7"
MODEL_SHA = "a919ae6a24f7e7717a36d5213a800a3410f7cee0f694f5014ba8eb07f0a6caa3"
FILES = ("plants.tflite", "labels.txt", "model.json", "README.md")

def fetch_bytes(url, limit, *, timeout=90, attempts=5):
    """Bounded, rate-limit-aware retrieval; callers still verify pinned checksums."""
    request = urllib.request.Request(url, headers={"User-Agent": "PlantRecon-research-validation/1.0"})
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                data = response.read(limit + 1)
            if len(data) > limit:
                raise ValueError("Candidate file exceeds evaluation budget")
            return data
        except urllib.error.HTTPError as exc:
            if exc.code not in (408, 429, 500, 502, 503, 504) or attempt == attempts - 1:
                raise
            delay = 2 ** (attempt + 1)
            header = exc.headers.get("Retry-After") if exc.headers else None
            if header:
                try:
                    wait = int(header)
                except ValueError:
                    try:
                        wait = (parsedate_to_datetime(header) - datetime.now(timezone.utc)).total_seconds()
                    except (TypeError, ValueError, OverflowError):
                        wait = 0
                delay = max(delay, wait)
            if delay > 120:
                raise RuntimeError("Source requested a retry delay beyond the job budget") from exc
            time.sleep(delay)
        except OSError:
            if attempt == attempts - 1:
                raise
            time.sleep(2 ** (attempt + 1))


def download(directory):
    for name in FILES:
        url = f"https://huggingface.co/{REPO}/resolve/{REVISION}/{name}"
        data = fetch_bytes(url, 20_000_000)
        (directory / name).write_bytes(data)
    model = directory / FILES[0]
    if hashlib.sha256(model.read_bytes()).hexdigest() != MODEL_SHA:
        raise ValueError("Published model checksum mismatch")
    if model.stat().st_size != 9_005_584:
        raise ValueError("Unexpected model length")

def evaluate(directory, holdout):
    import numpy as np
    from ai_edge_litert.interpreter import Interpreter
    from PIL import Image, ImageOps
    model = directory / FILES[0]
    ids = (directory / "labels.txt").read_text().split()
    meta = json.loads((directory / "model.json").read_text())
    names = [meta["species"][key] for key in ids]
    if len(ids) != 1569 or len(set(ids)) != len(ids):
        raise ValueError("Unexpected label map")
    it = Interpreter(model_path=str(model), num_threads=4)
    it.allocate_tensors()
    inp, out = it.get_input_details()[0], it.get_output_details()[0]
    if list(inp["shape"]) != [1, 320, 320, 3] or inp["dtype"] != np.float32:
        raise ValueError("Unexpected input signature")
    if list(out["shape"]) != [1, 1569] or out["dtype"] != np.float32:
        raise ValueError("Unexpected output signature")
    def infer(x):
        start = time.perf_counter()
        it.set_tensor(inp["index"], x)
        it.invoke()
        y = it.get_tensor(out["index"])[0].copy()
        elapsed = (time.perf_counter() - start) * 1000
        if not np.isfinite(y).all() or (y < 0).any() or abs(float(y.sum()) - 1) > 0.01:
            raise ValueError("Invalid probability output")
        return y, elapsed
    # Synthetic inputs are runtime integrity checks only, NOT accuracy measurements.
    x = (np.arange(320*320*3, dtype=np.int64) * 7919 % 256).astype(np.float32).reshape(1,320,320,3)
    p, latency = infer(x)
    q, _ = infer(x)
    if not np.allclose(p, q, atol=1e-5, rtol=1e-5):
        raise ValueError("Repeated inference inconsistent")
    report = {"revision": REVISION, "model_sha256": MODEL_SHA, "model_bytes": model.stat().st_size,
              "labels": len(ids), "unique_scientific_names": len(set(names)), "runtime_check": "pass",
              "pattern_inference_ms_host": latency, "published_license": "CC BY 4.0; provenance review outstanding",
              "accuracy_status": "NOT MEASURED", "shipping_status": "EVALUATION ONLY"}
    if holdout:
        rows = list(csv.DictReader(holdout.open(newline="", encoding="utf-8")))
        if not rows:
            raise ValueError("Empty holdout")
        observations = set()
        results = []
        for row in rows:
            # Operator supplies independent observations, rights and taxonomic verification.
            for field in ("observation_id", "path", "scientific_name", "stratum", "source", "license"):
                if not row.get(field, "").strip():
                    raise ValueError("Incomplete holdout provenance: " + field)
            if row["license"] not in ("CC0-1.0", "CC-BY-4.0", "CC-BY-SA-4.0", "public-domain", "owned"):
                raise ValueError("Unapproved image license")
            if row["observation_id"] in observations:
                raise ValueError("Duplicate observation")
            observations.add(row["observation_id"])
            photo_path = (holdout.parent / row["path"]).resolve()
            if not photo_path.is_relative_to(holdout.parent.resolve()):
                raise ValueError("Photo path escapes holdout directory")
            if row.get("sha256") and hashlib.sha256(photo_path.read_bytes()).hexdigest() != row["sha256"]:
                raise ValueError("Holdout photo checksum mismatch")
            with Image.open(photo_path) as raw:
                im = ImageOps.exif_transpose(raw).convert("RGB")
                side = min(im.size)
                left, top = (im.width-side)//2, (im.height-side)//2
                im = im.crop((left,top,left+side,top+side))
                if side > 448:
                    im = im.resize((448,448), Image.Resampling.BOX)
                im = im.resize((366,366), Image.Resampling.BILINEAR).crop((23,23,343,343))
                scores, ms = infer(np.asarray(im,dtype=np.float32)[None])
            # Deterministic alternate view: crop the central 90% and resize. Agreement is a feature, not proof of identity.
            alternate = im.crop((16,16,304,304)).resize((320,320), Image.Resampling.BILINEAR)
            second_scores, _ = infer(np.asarray(alternate,dtype=np.float32)[None])
            ranked = np.argsort(scores)[::-1][:5]
            entropy = float(-np.sum(scores * np.log(np.maximum(scores, 1e-12))) / np.log(len(scores)))
            results.append({"observation_id":row["observation_id"], "truth":row["scientific_name"],
                "split":row.get("split","test"), "crop_agreement":bool(np.argmax(second_scores)==ranked[0]),
                "alternate_top_score":float(second_scores[ranked[0]]), "normalized_entropy":entropy,
                "stratum":row["stratum"], "top5":[{"name":names[i],"score":float(scores[i])} for i in ranked],
                "in_catalog":row["scientific_name"] in names, "inference_ms_host":ms})
        report["holdout_results"] = results
        report["accuracy_status"] = "OBSERVED HOLDOUT ONLY; independence and labels require review"
        def summary(items):
            known = [x for x in items if x["in_catalog"]]
            unknown = [x for x in items if not x["in_catalog"]]
            # Publisher Iris 9 score rule is exploratory only; never a release threshold.
            accepted = [x for x in items if x["top5"][0]["score"] >= .70 and
                        x["top5"][0]["score"] - x["top5"][1]["score"] >= .25]
            correct = lambda x: x["truth"] == x["top5"][0]["name"]
            return {"count":len(items),"in_catalog":len(known),"out_of_catalog":len(unknown),
                    "top1_correct_all":sum(map(correct,items)),
                    "top1_correct_known":sum(map(correct,known)),
                    "top5_correct_known":sum(any(y["name"]==x["truth"] for y in x["top5"]) for x in known),
                    "exploratory_accepted":len(accepted),
                    "exploratory_wrong_accepted":sum(not correct(x) for x in accepted),
                    "exploratory_unknown_accepted":sum(not x["in_catalog"] for x in accepted)}
        report["pilot_summary"] = summary(results)
        report["by_stratum"] = {s:summary([x for x in results if x["stratum"]==s])
                                for s in sorted({x["stratum"] for x in results})}
        report["top1_all"] = sum(x["truth"] == x["top5"][0]["name"] for x in results)/len(results)
    return report

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=pathlib.Path, required=True)
    parser.add_argument("--holdout", type=pathlib.Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="plant-recon-eval-") as tmp:
        directory = pathlib.Path(tmp)
        download(directory)
        report = evaluate(directory, args.holdout)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, indent=2, allow_nan=False)+"\n")
    print(json.dumps({k:v for k,v in report.items() if k!="holdout_results"}, indent=2))
if __name__ == "__main__":
    main()
