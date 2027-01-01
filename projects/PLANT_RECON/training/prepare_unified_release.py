#!/usr/bin/env python3
"""Owner-approved promotion of the exact previously validated 0.3.4 pair only."""
import argparse, hashlib, json
from pathlib import Path
from prepare_unified_research import prepare

APPROVAL = "CEO-2027-01-01-PLANT-RECON-034"
PINNED = {
    "embedder.tflite": "4b82214e22e505be4e0f40b7981d5967c210ea7ab4b0752b05f9a1c21a91c823",
    "everyday_head.bin": "46b3d7f72d45d2ea0d1aa4862edb5654fc9e4bef853a32b8d24773f198b14e66",
    "labels.txt": "5c048694301dafc302aade15b047b3a343b532759547acf79a4e33b81577d9a7",
    "mini_nonplant_gate.bin": "fd19fe251f8c39696b97c736efccb46afb703965cae68317222122aaa17dc0d4",
}
def promote(base, audit, out):
    prepare(base, audit, out)  # full existing checksum, audit and regression gates
    folder = out / "everyday"
    for name, expected in PINNED.items():
        if hashlib.sha256((folder / name).read_bytes()).hexdigest() != expected:
            raise ValueError("unapproved model identity: " + name)
    for name in ("everyday.json", "mini_gate_metadata.json"):
        path = folder / name
        metadata = json.loads(path.read_text())
        metadata.update(research_only=False, shipping_allowed=True, release_approval=APPROVAL)
        path.write_text(json.dumps(metadata, indent=2) + "\n")
    print("Owner-approved release: exact tested models; no weights changed.")

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    for name in ("base", "audit", "out"):
        p.add_argument("--"+name, required=True, type=Path)
    a = p.parse_args()
    promote(a.base, a.audit, a.out)
