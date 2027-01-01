#!/usr/bin/env python3
"""Assemble a local-only unified candidate from exact, previously audited artifacts.

Never modifies the supplied baseline or turns research assets into shipping assets.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil

LIMIT = 1_000_000

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def require(condition, message):
    if not condition:
        raise ValueError(message)

def one(root, name):
    matches = list(root.rglob(name))
    require(len(matches) == 1, "expected exactly one " + name)
    return matches[0]

def prepare(base, audit, output):
    root = one(base, "everyday.json").parent.parent
    spec = json.loads((root / "everyday/everyday.json").read_text())
    require(spec.get("research_only") is True and spec.get("shipping_allowed") is False,
            "baseline not marked research only")
    require(spec.get("input") == 336, "image size mismatch")
    for key in ("embedder", "head", "labels"):
        item = spec["files"][key]
        require(Path(item["name"]).name == item["name"], "unsafe baseline filename")
        require(sha(root / "everyday" / item["name"]) == item["sha256"], "baseline checksum mismatch: " + key)
    metadata = json.loads(one(audit, "mini_gate_metadata.json").read_text())
    report = json.loads(one(audit, "audit.json").read_text())
    comparison = json.loads(one(audit, "comparison.json").read_text())
    require(all(doc.get("research_only") is True and doc.get("shipping_allowed") is False
                for doc in (metadata, report, comparison)), "research policy mismatch")
    require(comparison.get("meets_regression_criteria") is True and
            all(comparison.get("checks", {}).values()) and bool(comparison.get("checks")), "candidate failed regression gate")
    require(report["guarded_phone_validation_B"]["severe_or_everyday_hazard"]["n"] >= 400
            and report["guarded_phone_validation_B"]["severe_or_everyday_hazard"]["rejected"] == 0,
            "phone hazard regression")
    require(report["phone_embedder_sha256"] == spec["files"]["embedder"]["sha256"], "image graph mismatch")
    weights = one(audit, "mini_nonplant_gate.bin")
    require(metadata["feature_dimension"] == 768 and metadata["file"] == weights.name and
            sha(weights) == metadata["sha256"] and 0 < weights.stat().st_size <= LIMIT and
            report["model_bytes"] == weights.stat().st_size, "auxiliary weights mismatch")
    require(metadata["source_mini_sha256"] == report["source_checkpoint_sha256"], "audit source mismatch")
    require(not output.exists(), "output must not exist")
    shutil.copytree(root, output)
    dest = output / "everyday"
    require(not (dest / weights.name).exists() and not (dest / "mini_gate_metadata.json").exists(),
            "baseline already has an auxiliary model")
    shutil.copyfile(weights, dest / weights.name)
    metadata.update(phone_embedder_sha256=report["phone_embedder_sha256"],
                    species_head_sha256=spec["files"]["head"]["sha256"],
                    audit_sha256=sha(one(audit, "audit.json")),
                    comparison_sha256=sha(one(audit, "comparison.json")))
    (dest / "mini_gate_metadata.json").write_text(json.dumps(metadata, indent=2) + "\n")
    print("Integrated research candidate:", weights.stat().st_size, "additional model bytes; baseline graph and labels retained.")

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--base", type=Path, required=True)
    p.add_argument("--audit", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    a = p.parse_args()
    prepare(a.base, a.audit, a.out)

if __name__ == "__main__":
    main()
