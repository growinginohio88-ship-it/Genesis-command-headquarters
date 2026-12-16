"""Score reviewed, frozen GF-003 rejection partitions with the existing model.
No retraining; do not use independent evaluation output to tune thresholds.

Manifest CSV: photo_sha256,group_id,truth,file,split,review_status,rights_status.
Use UNKNOWN for reviewed unfamiliar organisms/non-plants. Paths are relative
to the private evidence root. Review and rights fields must reflect real,
traceable decisions; this program verifies integrity, not reviewer authority.
"""
import argparse
import csv
import hashlib
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps
from train_gf003_research import features, D, N
from evaluate_gf003_rejection import HASH, UNKNOWN

def score(model_path, manifest, root, split, output):
    raw = model_path.read_bytes()
    sha = hashlib.sha256(raw).hexdigest()
    lines = raw.decode("utf-8").splitlines()
    header = lines[0].split("\t")
    if len(header) != 4 or header[:3] != ["PRGF003","1",str(D)] or int(header[3]) != len(lines)-1 or not 2 <= len(lines)-1 <= 100:
        raise ValueError("Invalid model")
    rows = [line.split("\t") for line in lines[1:]]
    if any(len(r) != D+3 for r in rows):
        raise ValueError("Invalid model dimensions")
    labels = [r[1] for r in rows]
    if len(set(labels)) != len(labels) or UNKNOWN in labels or len({r[0] for r in rows}) != len(rows):
        raise ValueError("Invalid model labels")
    weights = np.asarray([[float(v) for v in r[2:]] for r in rows],dtype=np.float64)
    if not np.isfinite(weights).all() or np.abs(weights).max() > 10000:
        raise ValueError("Invalid model coefficients")
    root = root.resolve()
    result = []
    seen = set()
    with manifest.open(newline="",encoding="utf-8") as f:
        reader = csv.DictReader(f)
        required = {"photo_sha256","group_id","truth","file","split","review_status","rights_status"}
        if not required.issubset(reader.fieldnames or []):
            raise ValueError("Missing reviewed-manifest fields")
        for r in reader:
            if r["split"] != split or r["rights_status"] != "approved":
                raise ValueError("Unapproved rights or wrong partition")
            allowed = {"independent_review_pass"} if split == "evaluation" else {"independent_review_pass","research_review_pass"}
            if r["review_status"] not in allowed:
                raise ValueError("Missing required review")
            h = r["photo_sha256"]
            if not HASH.fullmatch(h) or h in seen or not r["group_id"].strip() or r["truth"] not in set(labels)|{UNKNOWN}:
                raise ValueError("Invalid photo provenance or label")
            seen.add(h)
            path = (root/r["file"]).resolve()
            if not path.is_relative_to(root) or not path.is_file() or path.stat().st_size > 32_000_000:
                raise ValueError("Invalid image location or size")
            if hashlib.sha256(path.read_bytes()).hexdigest() != h:
                raise ValueError("Photo digest mismatch")
            with Image.open(path) as im:
                if im.width*im.height > 50_000_000 or min(im.size) < N:
                    raise ValueError("Image outside supported dimensions")
                x = features(ImageOps.exif_transpose(im))
            scores = weights[:,0]+weights[:,1:]@x
            order = sorted(range(len(labels)),key=lambda i:(-scores[i],labels[i]))
            top,second = order[:2]
            if not math.isfinite(float(scores[top])) or not math.isfinite(float(scores[second])):
                raise ValueError("Nonfinite model score")
            result.append((h,r["group_id"],sha,r["truth"],labels[top],format(scores[top],".17g"),format(scores[second],".17g")))
    if not result:
        raise ValueError("No reviewed images scored")
    with output.open("x",newline="",encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["photo_sha256","group_id","model_sha256","truth","top1","top_score","runner_up_score"])
        writer.writerows(result)
    print("Scored",len(result),"reviewed",split,"images; no identification or release claim.")

if __name__ == "__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--model",required=True,type=Path)
    p.add_argument("--manifest",required=True,type=Path)
    p.add_argument("--root",required=True,type=Path)
    p.add_argument("--split",required=True,choices=["calibration","evaluation"])
    p.add_argument("--output",required=True,type=Path)
    a=p.parse_args()
    score(a.model,a.manifest,a.root,a.split,a.output)
