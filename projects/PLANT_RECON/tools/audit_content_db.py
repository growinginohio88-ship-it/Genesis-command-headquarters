#!/usr/bin/env python3
"""Run a read-only integrity and coverage audit on the bundled Plant Recon SQLite DB."""
import argparse
import importlib.util
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("pr_ct02_manifest", HERE / "pr_ct02_build_coverage_manifest.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--db", type=Path, required=True)
    p.add_argument("--out", type=Path)
    a = p.parse_args()
    report = module.audit_database(a.db)
    print(json.dumps(report, indent=2))
    if a.out:
        a.out.parent.mkdir(parents=True, exist_ok=True)
        a.out.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    if report["integrity_check"] != "ok" or report["foreign_key_violations"] != 0:
        raise SystemExit(1)

if __name__ == "__main__":
    main()
