"""GF-002-R01 review-tier eligibility; never creates an approval.
CEO-authorized AI review is limited to non-safety-critical research train/calibration."""
import re
HAZARDS={"Conium maculatum","Cicuta maculata","Daucus carota","Toxicodendron radicans","Amanita phalloides","Amanita muscaria"}
CONFLICTS={"Teloschistes chrysophthalmus","Pinus brachyptera","Niorma chrysophthalma"}
EVIDENCE_FIELDS=("rights_evidence_source","rights_evidence_sha256","taxonomy_evidence_source","taxonomy_evidence_sha256","specimen_review_status")
def require_tier(row):
    tier=row.get("review_tier")
    restricted=(row.get("split")=="test" or row.get("scientific_name") in HAZARDS|CONFLICTS or row.get("kind")=="fungus_or_lichen")
    if tier=="qualified_specialist":return
    if restricted:raise ValueError("specialist review required for test, hazardous, disputed or fungal label")
    if tier=="trained_reviewer":return
    if tier!="ai_assisted":raise ValueError("review tier missing")
    if row.get("split") not in ("train","calibration"):raise ValueError("AI review limited to research train/calibration")
    if row.get("kind") not in ("plant","unknown","non_target"):raise ValueError("AI review unsupported for kind")
    if "ai-assisted" not in row.get("reviewer","").casefold():raise ValueError("AI reviewer must be identified")
    for k in ("rights_evidence_source","taxonomy_evidence_source"):
        if not row.get(k,"").startswith("https://"):raise ValueError("missing "+k)
    for k in ("rights_evidence_sha256","taxonomy_evidence_sha256"):
        if not re.fullmatch(r"[0-9a-f]{64}",row.get(k,"")):raise ValueError("missing evidence digest "+k)
    if row.get("specimen_review_status")!="reviewed_no_known_cross_split_overlap":raise ValueError("specimen independence review required")
