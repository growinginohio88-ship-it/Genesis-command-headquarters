"""CEO-approved Rev 3 license eligibility. Eligibility is not a rights signoff."""
import re
from urllib.parse import urlsplit
LICENSES={"CC0-1.0","CC-BY-4.0","CC-BY-2.0","owned","public-domain"}

def require_license(row):
    if row.get("license") not in LICENSES:
        raise ValueError("unsupported image license")
    # New license version must retain exact per-image source and verified evidence.
    # A dataset-wide license claim cannot substitute for an actual individual review.
    if row["license"]!="CC-BY-2.0":
        return
    p=urlsplit(row.get("license_url",""))
    if p.scheme!="https" or p.netloc not in {"creativecommons.org","www.creativecommons.org"} or p.path.rstrip("/")!="/licenses/by/2.0" or p.query or p.fragment:
        raise ValueError("CC BY 2.0 exact license URL required")
    for field in ("rights_approved","license_version_verified"):
        if row.get(field)!="yes":raise ValueError("CC BY 2.0 individual rights/version signoff required")
    for field in ("source","photo_source","rights_evidence_source"):
        u=urlsplit(row.get(field,""))
        if u.scheme!="https" or not u.hostname or u.username or u.password:
            raise ValueError("CC BY 2.0 missing individual source evidence")
    if not row.get("attribution","").strip() or not re.fullmatch(r"[0-9a-f]{64}",row.get("rights_evidence_sha256","")):
        raise ValueError("CC BY 2.0 attribution or evidence digest missing")
