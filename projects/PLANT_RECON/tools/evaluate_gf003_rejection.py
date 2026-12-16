"""GF-003 offline rejection experiment. No production approval or model fitting.

Input CSV columns: photo_sha256,group_id,model_sha256,truth,top1,top_score,runner_up_score.
truth is a model label for known examples or UNKNOWN for independently labeled
unfamiliar plants/non-plants. Group IDs must represent the frozen observer/specimen
grouping. Run with --self-test for synthetic contract checks.
"""
import argparse
import csv
import hashlib
import json
import math
import re
from pathlib import Path

HASH = re.compile(r"[a-f0-9]{64}")
UNKNOWN = "UNKNOWN"
MIN_KNOWN = 20
MIN_UNKNOWN = 20

def load(path, model_sha, labels):
    with Path(path).open(newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        needed = {"photo_sha256", "group_id", "model_sha256", "truth", "top1", "top_score", "runner_up_score"}
        if not needed.issubset(reader.fieldnames or []):
            raise ValueError("Missing score manifest columns")
        rows = []
        for r in reader:
            if not HASH.fullmatch(r["photo_sha256"]) or r["model_sha256"] != model_sha or not r["group_id"].strip():
                raise ValueError("Invalid provenance or model digest")
            if r["truth"] not in labels | {UNKNOWN} or r["top1"] not in labels:
                raise ValueError("Unknown label; use UNKNOWN only for ground truth")
            s, runner = float(r["top_score"]), float(r["runner_up_score"])
            if not math.isfinite(s) or not math.isfinite(runner) or s < runner:
                raise ValueError("Invalid ranked scores")
            rows.append((r["photo_sha256"], r["group_id"], r["truth"], r["top1"], s, s-runner))
    if len({r[0] for r in rows}) != len(rows):
        raise ValueError("Duplicate photo digest")
    return rows

def metrics(rows, rule):
    known = [r for r in rows if r[2] != UNKNOWN]
    unknown = [r for r in rows if r[2] == UNKNOWN]
    accepted = [r for r in rows if rule is not None and r[4] >= rule[0] and r[5] >= rule[1]]
    correct = sum(r[2] == r[3] for r in accepted)
    wrong_known = sum(r[2] != UNKNOWN and r[2] != r[3] for r in accepted)
    wrong_unknown = sum(r[2] == UNKNOWN for r in accepted)
    return {"known": len(known), "unknown": len(unknown), "accepted": len(accepted),
            "correct_accepted": correct, "wrong_known_accepted": wrong_known,
            "unknown_accepted": wrong_unknown,
            "known_correct_acceptance": correct/len(known) if known else None,
            "unknown_false_acceptance": wrong_unknown/len(unknown) if unknown else None,
            "accepted_precision": correct/len(accepted) if accepted else None}

def grid(values):
    v = sorted(set(values))
    if len(v) <= 32:
        return v
    return [v[i*(len(v)-1)//31] for i in range(32)]

def calibrate(rows):
    counts = metrics(rows, None)
    if counts["known"] < MIN_KNOWN or counts["unknown"] < MIN_UNKNOWN:
        return None
    best = None
    best_key = None
    for score in grid(r[4] for r in rows):
        for margin in grid(r[5] for r in rows):
            m = metrics(rows, (score, margin))
            if m["wrong_known_accepted"] or m["unknown_accepted"] or not m["correct_accepted"]:
                continue
            key = (m["correct_accepted"], margin, score)
            if best_key is None or key > best_key:
                best_key, best = key, (score, margin)
    return best

def evaluate(cal, test):
    if {r[0] for r in cal} & {r[0] for r in test} or {r[1] for r in cal} & {r[1] for r in test}:
        raise ValueError("Calibration/evaluation leakage")
    rule = calibrate(cal)
    cm, tm = metrics(cal, rule), metrics(test, rule)
    return {"scope": "research only; no production approval",
            "thresholds": None if rule is None else {"min_score": rule[0], "min_margin": rule[1]},
            "calibration": cm, "locked_evaluation": tm,
            "evaluation_minimum_met": tm["known"] >= MIN_KNOWN and tm["unknown"] >= MIN_UNKNOWN,
            "shipping_allowed": False,
            "note": "Thresholds selected on calibration only. Zero observed errors is not proof of safety. Source review and frozen partition integrity require independent verification."}

def self_test():
    import unittest
    class Tests(unittest.TestCase):
        def rows(self, prefix, n=20):
            return [(prefix+str(i),prefix+str(i),"A","A",.8,.4) for i in range(n)] + [
                (prefix+"u"+str(i),prefix+"u"+str(i),UNKNOWN,"A",.3,.01) for i in range(n)]
        def test_separate(self):
            a,b=self.rows("c"),self.rows("t")
            r=evaluate(a,b)
            self.assertEqual(r["locked_evaluation"]["correct_accepted"],20)
            self.assertEqual(r["locked_evaluation"]["unknown_accepted"],0)
            self.assertFalse(r["shipping_allowed"])
        def test_fail_closed(self):
            self.assertIsNone(calibrate(self.rows("c", 2)))
            a=self.rows("c")
            self.assertIsNone(calibrate([(x,y,t,p,.8,.4) for x,y,t,p,s,m in a]))
        def test_leakage(self):
            with self.assertRaises(ValueError):
                evaluate(self.rows("a"),self.rows("a"))
        def test_test_not_used_for_selection(self):
            a,b=self.rows("c"),self.rows("t")
            b=[(x,y,t,p,.99,.9) for x,y,t,p,s,m in b]
            r=evaluate(a,b)
            self.assertEqual(r["thresholds"],evaluate(a,self.rows("q"))["thresholds"])
            self.assertEqual(r["locked_evaluation"]["unknown_accepted"],20)
        def test_wrong_known(self):
            a=self.rows("c")
            a[0]=(a[0][0],a[0][1],"B","A",.9,.5)
            self.assertIsNone(calibrate(a))
    if not unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(Tests)).wasSuccessful():
        raise SystemExit(1)

if __name__ == "__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--self-test",action="store_true")
    p.add_argument("--model",type=Path)
    p.add_argument("--calibration",type=Path)
    p.add_argument("--evaluation",type=Path)
    p.add_argument("--output",type=Path)
    a=p.parse_args()
    if a.self_test:
        self_test()
    else:
        if not all((a.model,a.calibration,a.evaluation,a.output)):
            p.error("Supply model, calibration, evaluation, and output")
        raw=a.model.read_bytes()
        sha=hashlib.sha256(raw).hexdigest()
        lines=raw.decode("utf-8").splitlines()
        header=lines[0].split("\t")
        if len(header)!=4 or header[:3]!=["PRGF003","1","88"] or int(header[3])!=len(lines)-1:
            raise ValueError("Invalid model header")
        labels={line.split("\t")[1] for line in lines[1:]}
        if len(labels)!=len(lines)-1 or UNKNOWN in labels:
            raise ValueError("Invalid label inventory")
        report=evaluate(load(a.calibration,sha,labels),load(a.evaluation,sha,labels))
        report["model_sha256"]=sha
        report["calibration_sha256"]=hashlib.sha256(a.calibration.read_bytes()).hexdigest()
        report["evaluation_sha256"]=hashlib.sha256(a.evaluation.read_bytes()).hexdigest()
        with a.output.open("x",encoding="utf-8") as f:
            json.dump(report,f,indent=2,allow_nan=False)
            f.write("\n")
