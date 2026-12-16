#!/usr/bin/env python3
"""Extract and patch the exact release asset, without modifying the signed AAB."""
import argparse, hashlib, pathlib, zipfile
from search_integrity import patch_search
from topic_guidance import patch_guidance
from speech_integrity import patch_speech
from precision_audit import patch_precision,restore_continuous_speech
from review_remediation import patch_review
p=argparse.ArgumentParser()
p.add_argument("aab",type=pathlib.Path)
p.add_argument("output",type=pathlib.Path)
a=p.parse_args()
with zipfile.ZipFile(a.aab) as z:
    raw=z.read("base/assets/index.html")
expected="cad8445960ed2a2fa865a5e39060621db78eac0fe99d5d83906bed4912d52419"
if hashlib.sha256(raw).hexdigest()!=expected:
    raise SystemExit("Unexpected release asset: review before applying patch.")
raw=patch_review(patch_precision(patch_guidance(patch_search(restore_continuous_speech(patch_speech(raw))))))
root=pathlib.Path(__file__).resolve().parent
js=(root/"reader-maintenance.js").read_bytes()
css=(root/"reader-maintenance.css").read_bytes()
marker=b"</body>"
if raw.count(marker)!=1 or b'id="atb-update-001-reader"' in raw:
    raise SystemExit("HTML structure changed; refusing to patch.")
patched=raw.replace(marker,b'<style id="atb-update-001-style">'+css+b'</style>\n<script id="atb-update-001-reader">'+js+b'</script>\n'+marker)
if a.output.exists():
    raise SystemExit("Refusing to overwrite existing output.")
a.output.parent.mkdir(parents=True,exist_ok=True)
a.output.write_bytes(patched)
print("Patched asset SHA-256:",hashlib.sha256(patched).hexdigest())
