"""Fail-closed production eligibility checks for Plant Recon model bundles."""
from __future__ import annotations


def evaluate_release_gate(
    *,
    validation_target_met: bool,
    test_metrics: dict[str, dict],
    dangerous_taxa: list[dict],
    target_precision: float = 0.95,
    max_unsupported_false_accept: float = 0.10,
    max_nonplant_false_accept: float = 0.01,
    min_dangerous_test_images: int = 3,
    license_reviewed: bool = False,
) -> dict:
    """Return an auditable eligibility result; research candidates may still be exported."""
    reasons: list[str] = []
    if not license_reviewed:
        reasons.append("Model, backbone, dataset and derived-metadata rights have not been explicitly cleared for commercial release.")
    if not validation_target_met:
        reasons.append("Validation calibration did not meet the target species precision.")

    for mode, metrics in sorted(test_metrics.items()):
        precision = float(metrics.get("species_precision", 0.0))
        unsupported = float(metrics.get("unsupported_false_accept_rate", 1.0))
        nonplant = float(metrics.get("nonplant_false_accept_rate", 1.0))
        if precision < target_precision:
            reasons.append(f"{mode}: species precision {precision:.3f} is below {target_precision:.3f}.")
        if unsupported > max_unsupported_false_accept:
            reasons.append(
                f"{mode}: unsupported false-accept rate {unsupported:.3f} exceeds {max_unsupported_false_accept:.3f}."
            )
        if nonplant > max_nonplant_false_accept:
            reasons.append(
                f"{mode}: non-plant false-accept rate {nonplant:.3f} exceeds {max_nonplant_false_accept:.3f}."
            )

    under_sampled = []
    wrong_answers = []
    for taxon in dangerous_taxa:
        name = str(taxon.get("name", "unknown taxon"))
        count = int(taxon.get("test_images", 0))
        wrong = int(taxon.get("app_identified_wrong", 0)) + int(taxon.get("app_identified_wrong_with_location", 0))
        if count < min_dangerous_test_images:
            under_sampled.append({"name": name, "test_images": count})
            reasons.append(f"{name}: only {count} held-out photos; at least {min_dangerous_test_images} are required.")
        if wrong > 0:
            wrong_answers.append({"name": name, "wrong_species_answers": wrong})
            reasons.append(f"{name}: {wrong} confidently wrong species answer(s) on dangerous-taxon holdout photos.")

    return {
        "eligible": not reasons,
        "reasons": reasons,
        "dangerous_taxa_under_sampled": under_sampled,
        "dangerous_taxa_wrong_answers": wrong_answers,
        "test_modes": sorted(test_metrics),
        "min_dangerous_test_images": min_dangerous_test_images,
        "license_reviewed": license_reviewed,
    }
