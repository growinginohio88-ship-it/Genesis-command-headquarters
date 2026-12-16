#!/usr/bin/env python3
import json,pathlib,re,subprocess,sys,tempfile,zipfile
root=pathlib.Path(__file__).resolve().parent
update=root.parents[1]/"updates/ATB-UPDATE-001"
sys.path.insert(0,str(update))
from search_integrity import patch_search
from topic_guidance import patch_guidance
from speech_integrity import patch_speech
from precision_audit import patch_precision,restore_continuous_speech
from review_remediation import patch_review
from rank_trial import patch_rank
with zipfile.ZipFile(sys.argv[1]) as z:raw=z.read("base/assets/index.html")
raw=patch_rank(patch_review(patch_precision(patch_guidance(patch_search(restore_continuous_speech(patch_speech(raw)))))))
lines=raw.decode().splitlines()
base="\n".join([lines[1283],*lines[1354:1507],*lines[1509:1562]])
engine=re.search(r'<script id="v92-search">(.*?)</script>',raw.decode(),re.S)[1]
cases=(root.parent/"GSI-004/retrieval-evaluation.json").read_text()
tests=(root/"rank-evaluation.cjs").read_text()
with tempfile.TemporaryDirectory() as tmp:
    f=pathlib.Path(tmp)/"rank.cjs"
    f.write_text("const window=globalThis;const SAMPLE_META=new Map();function renderResults(){}function showEmpty(){}\n"+base+"\n"+engine+"\nconst cases="+cases+";\n"+tests)
    subprocess.run(["node",str(f),sys.argv[2]],check=True)
