"""PR-027 research: which species carry a warning, and the dangerous ones people meet most often."""
import numpy as np

# Dangerous plants people are likely to meet in US and Canadian yards, trails and gardens.
# An engineering shortlist for stress testing, not a reviewed ranking.
EVERYDAY_DANGERS = ("Toxicodendron radicans", "Toxicodendron rydbergii", "Toxicodendron diversilobum", "Toxicodendron vernix",
                    "Conium maculatum", "Cicuta maculata", "Cicuta douglasii", "Digitalis purpurea", "Robinia pseudoacacia",
                    "Phytolacca americana", "Datura stramonium", "Datura wrightii", "Nerium oleander", "Ricinus communis",
                    "Convallaria majalis", "Taxus baccata", "Taxus canadensis", "Taxus brevifolia", "Podophyllum peltatum",
                    "Heracleum mantegazzianum", "Heracleum maximum", "Pastinaca sativa", "Ageratina altissima", "Actaea pachypoda", "Actaea rubra",
                    "Solanum dulcamara", "Solanum americanum", "Kalmia latifolia", "Gelsemium sempervirens", "Lantana camara",
                    "Euphorbia myrsinites", "Aconitum columbianum", "Veratrum viride", "Veratrum californicum", "Nicotiana glauca")
STRONG = {"severe", "potentially_fatal"}


def hazard_levels(classes, registry):
    """(any documented hazard, severe or fatal to people). Species records override genus records."""
    by = {(t["name"], t["rank"]): t for t in registry["taxa"]}

    def strong(t):
        if t.get("same_as_genus"):
            t = by[(t["name"].split()[0], "genus")]
        return any(h["severity"] in STRONG and "humans" in h["affected"] for h in t["hazards"])
    listed, high = [], []
    for c in classes:
        t = by.get((c["name"], "species")) or by.get((c["name"].split()[0], "genus"))
        listed.append(t is not None); high.append(t is not None and strong(t))
    return np.array(listed), np.array(high)
