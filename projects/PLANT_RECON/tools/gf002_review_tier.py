"""GF-002-R01 review-tier eligibility; never creates an approval.
CEO-authorized AI review is limited to non-safety-critical research train/calibration."""
import re
HAZARDS={"Conium maculatum","Cicuta maculata","Daucus carota","Toxicodendron radicans","Amanita phalloides","Amanita muscaria"}
CONFLICTS={"Teloschistes chrysophthalmus","Pinus brachyptera","Niorma chrysophthalma"}
EVIDENCE_FIELDS=("rights_evidence_source","rights_evidence_sha256","taxonomy_evidence_source","taxonomy_evidence_sha256","specimen_review_status")
def require_tier(row,research_only=False):
    tier=row.get("review_tier")
    restricted=(row.get("split")=="test" or row.get("scientific_name") in HAZARDS|CONFLICTS or row.get("kind")=="fungus_or_lichen")
    if row.get("research_only")=="yes" and not research_only:raise ValueError("research-only row cannot enter full acceptance")
    if tier=="qualified_specialist":return
    if restricted:raise ValueError("specialist review required for test, hazardous, disputed or fungal label")
    if tier=="trained_reviewer":return
    scoped=tier=="ai_assisted_research"
    if scoped and (not research_only or row.get("research_only")!="yes" or row.get("kind")!="plant"):raise ValueError("invalid limited research tier")
    if tier!="ai_assisted" and not scoped:raise ValueError("review tier missing")
    if row.get("split") not in ("train","calibration"):raise ValueError("AI review limited to research train/calibration")
    if row.get("kind") not in ("plant","unknown","non_target"):raise ValueError("AI review unsupported for kind")
    if "ai-assisted" not in row.get("reviewer","").casefold():raise ValueError("AI reviewer must be identified")
    for k in ("rights_evidence_source","taxonomy_evidence_source"):
        if not row.get(k,"").startswith("https://"):raise ValueError("missing "+k)
    for k in ("rights_evidence_sha256","taxonomy_evidence_sha256"):
        if not re.fullmatch(r"[0-9a-f]{64}",row.get(k,"")):raise ValueError("missing evidence digest "+k)
    required_status="research_observer_and_fingerprint_proxy" if scoped else "reviewed_no_known_cross_split_overlap"
    if row.get("specimen_review_status")!=required_status:raise ValueError("specimen independence review required")
