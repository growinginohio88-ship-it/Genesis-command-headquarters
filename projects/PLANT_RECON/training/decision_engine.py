#!/usr/bin/env python3
"""App decision rules and validation-only calibration for Plant Recon.

These functions mirror EngineRecognizer.quickScan + AbstentionPolicy. Calibration
uses the validation split only and enforces the same unsupported / non-plant
limits as the release gate, including genus and family answers.
"""
from __future__ import annotations

import numpy as np

# Defaults preserve historical behaviour when a shipped manifest lacks the new keys.
THRESHOLD_DEFAULTS = {
    "nonPlantRejectScore": 0.5,
    "possibilityMinScore": 0.05,
    "groupMinScore": 0.99,
    "groupMinMargin": 0.0,
    "groupMinTopScore": 0.0,
    "groupMaxUnknownMass": 1.0,
}

STRICTER_MAX_KEYS = (
    "identifyMinScore",
    "identifyMinMargin",
    "closeMatchMinScore",
    "groupMinScore",
    "groupMinMargin",
    "groupMinTopScore",
    "nonPlantRejectScore",
)
STRICTER_MIN_KEYS = ("groupMaxUnknownMass",)

_BATCH = 4096
_ONEHOT_CACHE = {}


def threshold(th, key):
    if key in th and th[key] is not None:
        return float(th[key])
    return float(THRESHOLD_DEFAULTS[key])


def gate_kind(gp, minimum, margin):
    """Mirror LoadedOrganismGate.classify (4 ordered softmax classes)."""
    gp = np.asarray(gp, dtype=np.float64)
    order = np.argsort(-gp, axis=1)
    top_i = order[:, 0]
    second_i = order[:, 1]
    rows = np.arange(len(gp))
    ok = (gp[rows, top_i] >= minimum) & ((gp[rows, top_i] - gp[rows, second_i]) >= margin)
    return np.where(ok, top_i, 3).astype(np.int64)


def _onehot(mapping):
    mapping = np.asarray(mapping, dtype=np.int64)
    key = (mapping.shape, mapping.tobytes())
    cached = _ONEHOT_CACHE.get(key)
    if cached is not None:
        return cached
    n_groups = int(mapping.max()) + 1 if mapping.size else 1
    onehot = np.zeros((mapping.size, n_groups), dtype=np.float64)
    if mapping.size:
        onehot[np.arange(mapping.size), mapping] = 1.0
    _ONEHOT_CACHE[key] = onehot
    return onehot


def _group_scores(species_probs, mapping):
    return np.asarray(species_probs, dtype=np.float64) @ _onehot(mapping)


def _top2(species_probs):
    sp = np.asarray(species_probs, dtype=np.float64)
    rows = np.arange(sp.shape[0])
    topi = sp.argmax(axis=1)
    top = sp[rows, topi]
    masked = sp.copy()
    masked[rows, topi] = -1.0
    second_i = masked.argmax(axis=1)
    second_sp = masked[rows, second_i]
    return topi, top, second_sp


def _group_features(species_probs, mapping):
    sp = np.asarray(species_probs, dtype=np.float64)
    mapping = np.asarray(mapping, dtype=np.int64)
    grouped = _group_scores(sp, mapping)
    rows = np.arange(sp.shape[0])
    gi = grouped.argmax(axis=1)
    gs = grouped[rows, gi]
    runner = grouped.copy()
    runner[rows, gi] = -1.0
    second_g = runner.max(axis=1) if grouped.shape[1] > 1 else np.zeros(sp.shape[0], dtype=np.float64)
    in_group = mapping[None, :] == gi[:, None]
    top_in_group = np.where(in_group, sp, -1.0).max(axis=1)
    return gs, gi, second_g, top_in_group


def prepare_rows(P, gk, n, genus_of, family_of, kingdom_of, use_gate=True):
    """Cache threshold-independent scores so calibration can rescore quickly."""
    P = np.asarray(P, dtype=np.float64)
    gk = np.asarray(gk, dtype=np.int64)
    genus_of = np.asarray(genus_of, dtype=np.int64)
    family_of = np.asarray(family_of, dtype=np.int64)
    kingdom_of = np.asarray(kingdom_of, dtype=np.int64)
    if len(P) > _BATCH:
        parts = [
            prepare_rows(P[i:i + _BATCH], gk[i:i + _BATCH], n, genus_of, family_of, kingdom_of, use_gate)
            for i in range(0, len(P), _BATCH)
        ]
        merged = {}
        for key in parts[0]:
            if key in ("kingdom_of", "use_gate"):
                merged[key] = parts[0][key]
            else:
                merged[key] = np.concatenate([part[key] for part in parts])
        return merged

    sp = P[:, :n]
    topi, top, second_sp = _top2(sp)
    uns, nonp = P[:, n], P[:, n + 1]
    genus_gs, genus_gi, genus_second, genus_top = _group_features(sp, genus_of)
    family_gs, family_gi, family_second, family_top = _group_features(sp, family_of)
    return {
        "gk": gk,
        "topi": topi,
        "top": top,
        "second_sp": second_sp,
        "uns": uns,
        "nonp": nonp,
        "unknown": uns + nonp,
        "genus_gs": genus_gs,
        "genus_gi": genus_gi,
        "genus_second": genus_second,
        "genus_top": genus_top,
        "family_gs": family_gs,
        "family_gi": family_gi,
        "family_second": family_second,
        "family_top": family_top,
        "kingdom_of": kingdom_of,
        "use_gate": np.array([1 if use_gate else 0], dtype=np.int64),
    }


def decide_prepared(cache, th):
    """Apply abstention thresholds to cached row features."""
    m = len(cache["top"])
    kind = np.full(m, 3, dtype=np.int64)
    pick = np.full(m, -1, dtype=np.int64)
    gk = cache["gk"]
    top = cache["top"]
    topi = cache["topi"]
    uns, nonp, unknown = cache["uns"], cache["nonp"], cache["unknown"]
    undecided = np.ones(m, dtype=bool)
    use_gate = bool(cache["use_gate"][0])

    if use_gate:
        rej_np = gk == 2
        rej_unk = gk == 3
        kind[rej_np] = 4
        undecided &= ~(rej_np | rej_unk)

    r = undecided & (nonp >= threshold(th, "nonPlantRejectScore")) & (nonp >= top)
    kind[r] = 4
    undecided &= ~r
    r = undecided & (uns > top) & (uns >= threshold(th, "possibilityMinScore"))
    kind[r] = 5
    undecided &= ~r
    r = undecided & (unknown >= top) & (unknown >= threshold(th, "possibilityMinScore"))
    kind[r] = 3
    undecided &= ~r

    second = np.maximum(cache["second_sp"], np.maximum(nonp, uns))
    r = (
        undecided
        & (top >= threshold(th, "identifyMinScore"))
        & ((top - second) >= threshold(th, "identifyMinMargin"))
    )
    kind[r] = 0
    pick[r] = topi[r]
    undecided &= ~r

    group_min = threshold(th, "groupMinScore")
    group_margin = threshold(th, "groupMinMargin")
    group_top = threshold(th, "groupMinTopScore")
    max_unknown = threshold(th, "groupMaxUnknownMass")
    if group_min <= 1.0:
        for level, prefix in ((1, "genus"), (2, "family")):
            if not undecided.any():
                break
            gs = cache[f"{prefix}_gs"]
            gi = cache[f"{prefix}_gi"]
            second_g = cache[f"{prefix}_second"]
            top_in_group = cache[f"{prefix}_top"]
            r = (
                undecided
                & (gs >= group_min)
                & ((gs - second_g) >= group_margin)
                & (top_in_group >= group_top)
                & (unknown <= max_unknown)
                & (unknown < gs)
            )
            kind[r] = level
            pick[r] = gi[r]
            undecided &= ~r

    if use_gate:
        kingdom_of = cache["kingdom_of"]
        k_pred = np.where(kind == 0, kingdom_of[np.clip(pick, 0, None)], -1)
        bad = (kind == 0) & (k_pred != gk)
        grp = (kind == 1) | (kind == 2)
        bad |= grp & (kingdom_of[topi] != gk)
        kind[bad] = 3
        pick[bad] = -1
    return kind, pick


def simulate(P, gk, th, n, genus_of, family_of, kingdom_of, use_gate=True):
    """Return (kind, species_or_group index) per row.

    kind: 0 identified, 1 genus, 2 family, 3 inconclusive, 4 not-a-plant, 5 unsupported.
    Group answers require concentrated genus/family mass, a leading species score,
    a margin over the runner-up group, and unknown mass below the calibrated cap.
    """
    cache = prepare_rows(P, gk, n, genus_of, family_of, kingdom_of, use_gate)
    return decide_prepared(cache, th)


def outcome_metrics(kind, pick, y, n, genus_of, family_of, role):
    kind = np.asarray(kind)
    pick = np.asarray(pick)
    y = np.asarray(y)
    genus_of = np.asarray(genus_of)
    family_of = np.asarray(family_of)
    role = np.asarray(role)
    tgt = role == "target"
    unk = role == "unsupported"
    nonp = role == "nonplant"
    ident = kind == 0
    gen = kind == 1
    fam = kind == 2
    ycl = np.clip(y, 0, n - 1)
    ident_any = int((ident & tgt).sum())
    d = {
        "target_images": int(tgt.sum()),
        "species_answered": ident_any,
        "species_correct": int((ident & tgt & (pick == y)).sum()),
        "species_wrong": int((ident & tgt & (pick != y)).sum()),
        "species_precision": float((ident & tgt & (pick == y)).sum()) / max(1, ident_any),
        "species_coverage": ident_any / max(1, int(tgt.sum())),
        "genus_answered": int((gen & tgt).sum()),
        "genus_correct": int((gen & tgt & (pick == genus_of[ycl])).sum()),
        "family_answered": int((fam & tgt).sum()),
        "family_correct": int((fam & tgt & (pick == family_of[ycl])).sum()),
        "target_abstained": int(((kind >= 3) & tgt).sum()),
        "unsupported_images": int(unk.sum()),
        "unsupported_species_accepted": int((ident & unk).sum()),
        "unsupported_group_accepted": int(((gen | fam) & unk).sum()),
        "nonplant_images": int(nonp.sum()),
        "nonplant_species_accepted": int((ident & nonp).sum()),
        "nonplant_group_accepted": int(((gen | fam) & nonp).sum()),
        "nonplant_rejected": int(((kind == 4) & nonp).sum()),
    }
    answered = d["species_answered"] + d["genus_answered"] + d["family_answered"]
    d["any_answer_precision"] = (
        d["species_correct"] + d["genus_correct"] + d["family_correct"]
    ) / max(1, answered)
    d["unsupported_false_accept_rate"] = (
        d["unsupported_species_accepted"] + d["unsupported_group_accepted"]
    ) / max(1, d["unsupported_images"])
    d["nonplant_false_accept_rate"] = (
        d["nonplant_species_accepted"] + d["nonplant_group_accepted"]
    ) / max(1, d["nonplant_images"])
    group_answered = d["genus_answered"] + d["family_answered"]
    d["group_precision"] = (
        (d["genus_correct"] + d["family_correct"]) / group_answered if group_answered else 1.0
    )
    d["useful_coverage"] = (
        d["species_coverage"]
        + 0.5 * d["genus_answered"] / max(1, d["target_images"])
        + 0.25 * d["family_answered"] / max(1, d["target_images"])
    )
    return d


def _meets_release_limits(met, target_precision, max_unknown_fa, max_nonplant_fa):
    return (
        met["species_precision"] >= target_precision
        and met["unsupported_false_accept_rate"] <= max_unknown_fa
        and met["nonplant_false_accept_rate"] <= max_nonplant_fa
        and met["group_precision"] >= target_precision
    )


def _dangerous_wrong(kind, pick, y, dangerous_labels):
    if not dangerous_labels:
        return 0
    y = np.asarray(y)
    kind = np.asarray(kind)
    pick = np.asarray(pick)
    forced = np.isin(y, list(dangerous_labels))
    return int(((kind == 0) & forced & (pick != y)).sum())


def merge_location_thresholds(without_location, with_location):
    """Keep one threshold set that cannot loosen when location is enabled."""
    merged = dict(without_location)
    for key in STRICTER_MAX_KEYS:
        if key in with_location:
            merged[key] = max(float(merged.get(key, with_location[key])), float(with_location[key]))
    for key in STRICTER_MIN_KEYS:
        if key in with_location:
            merged[key] = min(float(merged.get(key, with_location[key])), float(with_location[key]))
    merged["targetMetOnValidation"] = bool(without_location.get("targetMetOnValidation")) and bool(
        with_location.get("targetMetOnValidation")
    )
    return merged


def calibrate(P, gk, y, n, genus_of, family_of, kingdom_of, role, target_precision, max_unknown_fa, max_nonplant_fa,
              selection_precision=0.99, dangerous_labels=None):
    """Choose thresholds on validation only. Never loosen a release limit to raise coverage.

    The formal floor remains target_precision (0.95). Selection prefers the 99% target
    whenever that target can be met together with the rejection limits.
    """
    cache = prepare_rows(P, gk, n, genus_of, family_of, kingdom_of)
    base = dict(THRESHOLD_DEFAULTS)
    # Species identification is calibrated with group fallback essentially disabled so
    # coverage gains cannot hide unsupported or non-plant group accepts.
    species_grid = [
        (reject, idm, mg)
        for reject in (0.50, 0.55, 0.60, 0.70)
        for idm in [x / 100 for x in range(30, 96, 5)]
        for mg in (0.0, 0.05, 0.1, 0.2, 0.3)
    ]
    print(f"calibrate species grid: {len(species_grid)} candidates on {len(cache['top']):,} validation rows", flush=True)

    def search_species(precision_floor):
        best = None
        for i, (reject, idm, mg) in enumerate(species_grid, 1):
            th = dict(base, nonPlantRejectScore=reject, identifyMinScore=idm, identifyMinMargin=mg, groupMinScore=1.01)
            k, p = decide_prepared(cache, th)
            met = outcome_metrics(k, p, y, n, genus_of, family_of, role)
            if _meets_release_limits(met, precision_floor, max_unknown_fa, max_nonplant_fa):
                if dangerous_labels and _dangerous_wrong(k, p, y, dangerous_labels):
                    continue
                if best is None or met["species_coverage"] > best[1]["species_coverage"]:
                    best = (th, met)
            if i % 40 == 0 or i == len(species_grid):
                print(f"  species candidate {i}/{len(species_grid)} @ {precision_floor:.2f}", flush=True)
        return best

    best = search_species(selection_precision)
    selected_precision = selection_precision
    if best is None:
        print(f"WARNING: no species threshold met the {selection_precision:.2f} precision target; falling back to {target_precision:.2f}", flush=True)
        best = search_species(target_precision)
        selected_precision = target_precision
    if best is None:
        print("WARNING: no threshold met the precision and rejection targets on validation; using strictest settings", flush=True)
        strict = dict(base, identifyMinScore=0.95, identifyMinMargin=0.3, nonPlantRejectScore=0.70,
                      groupMinScore=1.01, groupMinMargin=0.20, groupMinTopScore=0.25, groupMaxUnknownMass=0.10,
                      targetMet=False)
        best = (strict, None)
        selected_precision = target_precision
    th = dict(best[0])
    met_flag = th.pop("targetMet", True)

    th["closeMatchMinScore"] = th["identifyMinScore"]
    for cm in [x / 100 for x in range(int(th["identifyMinScore"] * 100), 100, 2)]:
        k, p = decide_prepared(cache, dict(th, identifyMinScore=cm, groupMinScore=1.01))
        met = outcome_metrics(k, p, y, n, genus_of, family_of, role)
        if met["species_answered"] >= 50 and met["species_precision"] >= 0.98:
            th["closeMatchMinScore"] = cm
            break
    else:
        th["closeMatchMinScore"] = 0.99

    group_grid = [
        (gm, margin, top_min, unk_max)
        for gm in [x / 100 for x in range(50, 100, 2)]
        for margin in (0.0, 0.05, 0.10, 0.15, 0.20)
        for top_min in (0.05, 0.10, 0.15, 0.20, 0.25)
        for unk_max in (0.10, 0.15, 0.20, 0.30, 0.40, 1.00)
    ]
    print(f"calibrate group grid: {len(group_grid)} candidates", flush=True)

    def search_group(precision_floor):
        group_best = None
        for i, (gm, margin, top_min, unk_max) in enumerate(group_grid, 1):
            cand = dict(th, groupMinScore=gm, groupMinMargin=margin,
                        groupMinTopScore=top_min, groupMaxUnknownMass=unk_max)
            k, p = decide_prepared(cache, cand)
            met = outcome_metrics(k, p, y, n, genus_of, family_of, role)
            if (i % 250 == 0 or i == len(group_grid)):
                print(f"  group candidate {i}/{len(group_grid)} @ {precision_floor:.2f}", flush=True)
            if not _meets_release_limits(met, precision_floor, max_unknown_fa, max_nonplant_fa):
                continue
            if dangerous_labels and _dangerous_wrong(k, p, y, dangerous_labels):
                continue
            if group_best is None or met["useful_coverage"] > group_best[1]["useful_coverage"]:
                group_best = (cand, met)
        return group_best

    group_best = search_group(selected_precision)
    if group_best is None and selected_precision > target_precision:
        print(f"WARNING: no group fallback kept the {selected_precision:.2f} precision target; retrying at {target_precision:.2f}", flush=True)
        group_best = search_group(target_precision)
        selected_precision = target_precision
    if group_best is None:
        th.update(groupMinScore=1.01, groupMinMargin=0.20, groupMinTopScore=0.25, groupMaxUnknownMass=0.10)
        met_flag = False
        print("WARNING: no group fallback kept validation rejection limits; disabling group answers", flush=True)
    else:
        th = dict(group_best[0])
    th["targetMetOnValidation"] = bool(met_flag) and selected_precision >= target_precision
    th["selectionPrecision"] = selected_precision
    return th


def calibrate_gate_rows(gate_probs, species_probs, y, n, genus_of, family_of, class_kingdom, row_kingdom, role,
                        thresholds, max_unknown_fa, max_nonplant_fa, min_organism_pass=0.98):
    gate_probs = np.asarray(gate_probs)
    row_kingdom = np.asarray(row_kingdom)
    organism = row_kingdom < 2
    best = None
    rejection_only = None
    fallback = {"minimum": 0.95, "margin": 0.30, "organism_pass": None, "selection": "strictest_fallback"}
    print("calibrate organism gate on validation rows", flush=True)
    cache = prepare_rows(species_probs, np.zeros(len(np.asarray(species_probs)), dtype=np.int64),
                         n, genus_of, family_of, class_kingdom)
    for minimum in [x / 100 for x in range(95, 49, -5)]:
        for margin in (0.20, 0.25, 0.30):
            gk = gate_kind(gate_probs, minimum, margin)
            if organism.any():
                organism_pass = float((gk[organism] == row_kingdom[organism]).mean())
            else:
                organism_pass = 1.0
            cache["gk"] = gk
            kind, pick = decide_prepared(cache, thresholds)
            met = outcome_metrics(kind, pick, y, n, genus_of, family_of, role)
            candidate = {
                "minimum": minimum,
                "margin": margin,
                "organism_pass": organism_pass,
                "nonplant_false_accept_rate": met["nonplant_false_accept_rate"],
                "unsupported_false_accept_rate": met["unsupported_false_accept_rate"],
            }
            rejection_ok = (
                met["nonplant_false_accept_rate"] <= max_nonplant_fa
                and met["unsupported_false_accept_rate"] <= max_unknown_fa
            )
            if rejection_ok:
                rejection_score = (organism_pass, minimum, margin)
                if rejection_only is None or rejection_score > rejection_only[0]:
                    rejection_only = (rejection_score, candidate)
            ok = rejection_ok and organism_pass >= min_organism_pass
            if not ok:
                continue
            score = (minimum, margin, organism_pass)
            if best is None or score > best[0]:
                best = (score, candidate)
    if best is None and rejection_only is not None:
        chosen = rejection_only[1]
        print("WARNING: no gate setting kept 98% organism pass; using the highest-pass setting that still meets rejection limits", flush=True)
        return {"minimum": chosen["minimum"], "margin": chosen["margin"],
                "organism_pass": chosen["organism_pass"], "selection": "rejection_limits_only"}
    if best is None:
        print("WARNING: no gate setting met validation rejection limits; using strictest gate", flush=True)
        return fallback
    chosen = best[1]
    return {"minimum": chosen["minimum"], "margin": chosen["margin"],
            "organism_pass": chosen["organism_pass"], "selection": "organism_pass_and_rejection"}
