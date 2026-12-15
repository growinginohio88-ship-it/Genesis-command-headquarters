#!/usr/bin/env python3
"""Compare paired, offline, independently labelled benchmark observations. No third-party deps."""
import argparse
import csv
import json
import math
import statistics
from collections import defaultdict

FIELDS = ("case_id", "stratum", "truth", "app", "outcome", "prediction", "taps", "seconds")
APPS = ("plant_recon", "plant_detective")
OUTCOMES = ("species", "abstain", "group", "unsupported", "not_plant", "crash")
def compare(rows):
    cases = defaultdict(dict)
    for row in rows:
        if any(k not in row for k in FIELDS):
            raise ValueError("Missing required column")
        case, stratum, truth, app, outcome, prediction = (row[k].strip() for k in FIELDS[:6])
        if not case or not stratum or not truth or app not in APPS or outcome not in OUTCOMES:
            raise ValueError("Invalid case")
        if app in cases[case]:
            raise ValueError("Duplicate app/case")
        taps, seconds = int(row["taps"]), float(row["seconds"])
        if taps < 0 or not math.isfinite(seconds) or seconds < 0 or (outcome == "species" and not prediction):
            raise ValueError("Invalid measurements")
        cases[case][app] = (stratum, truth, outcome, prediction, taps, seconds)
    if not cases:
        raise ValueError("No observations")
    for pair in cases.values():
        if set(pair) != set(APPS) or pair[APPS[0]][:2] != pair[APPS[1]][:2]:
            raise ValueError("Unpaired or mismatched case")
    def metrics(app, selected):
        observations = [pair[app] for pair in selected]
        n = len(observations)
        issued = [x for x in observations if x[2] == "species"]
        correct = sum(x[1] == x[3] for x in issued)
        wrong = len(issued) - correct
        return dict(n=n, species_answers=len(issued), correct=correct, wrong=wrong,
                    coverage=len(issued)/n, correct_per_case=correct/n,
                    wrong_per_answer=wrong/len(issued) if issued else None,
                    crashes=sum(x[2]=="crash" for x in observations),
                    median_taps=statistics.median(x[4] for x in observations),
                    median_seconds=statistics.median(x[5] for x in observations))
    def paired(selected):
        a, b = (metrics(app, selected) for app in APPS)
        eligible = (a["wrong_per_answer"] is not None and b["wrong_per_answer"] is not None
                    and b["wrong_per_answer"] > 0 and a["coverage"] >= b["coverage"]
                    and a["correct_per_case"] >= b["correct_per_case"] and a["crashes"] == 0)
        return {APPS[0]: a, APPS[1]: b,
                "half_error_target_point_estimate": a["wrong_per_answer"] <= b["wrong_per_answer"]/2 if eligible else None,
                "half_taps_point_estimate": a["median_taps"] <= b["median_taps"]/2 if eligible and b["median_taps"] > 0 else None,
                "half_time_point_estimate": a["median_seconds"] <= b["median_seconds"]/2 if eligible and b["median_seconds"] > 0 else None}
    values = list(cases.values())
    strata = sorted({x[APPS[0]][0] for x in values})
    return {"overall": paired(values), "by_stratum": {s: paired([x for x in values if x[APPS[0]][0] == s]) for s in strata},
            "note": "Descriptive estimates only; independent confidence intervals, safety review and representative sampling required before claims."}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("csv")
    args = parser.parse_args()
    with open(args.csv, newline="", encoding="utf-8") as f:
        print(json.dumps(compare(list(csv.DictReader(f))), indent=2, allow_nan=False))
if __name__ == "__main__":
    main()
