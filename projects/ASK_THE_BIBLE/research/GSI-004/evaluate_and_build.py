#!/usr/bin/env python3
"""Build experimental browser asset and evaluate actual maintained search engine."""
import json,pathlib,re,subprocess,sys,tempfile,zipfile,hashlib
root=pathlib.Path(__file__).resolve().parent
update=root.parents[1]/"updates/ATB-UPDATE-001"
sys.path.insert(0,str(update))
from search_integrity import patch_search
from topic_guidance import patch_guidance
from speech_integrity import patch_speech
from precision_audit import patch_precision,restore_continuous_speech
from review_remediation import patch_review
archive,model2,model3,out=map(pathlib.Path,sys.argv[1:])
out.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(archive) as z: raw=z.read("base/assets/index.html")
assert hashlib.sha256(raw).hexdigest()=="cad8445960ed2a2fa865a5e39060621db78eac0fe99d5d83906bed4912d52419"
base_raw=restore_continuous_speech(patch_speech(raw))
patched=patch_review(patch_precision(patch_guidance(patch_search(base_raw))))
lines=patched.decode().splitlines()
base="\n".join([lines[1283],*lines[1354:1507],*lines[1509:1562]])
engine=re.search(r'<script id="v92-search">(.*?)</script>',patched.decode(),re.S)[1]
refs={t["id"]:t["refs"] for t in json.loads((root.parent/"GSI-003/dataset.json").read_text())["topics"]}
config=json.dumps({"refs":refs,"model2":json.loads(model2.read_text()),"model3":json.loads(model3.read_text())},separators=(",",":"))
# Harness captures existing render metadata; the engine itself is unchanged.
prefix="const window=globalThis;const SAMPLE_META=new Map();let captured=null;function renderResults(q,r,m,a){captured=a||null;}function showEmpty(){}\n"
load=(
 "\nconst v2=require("+json.dumps(str(root.parent/"GSI-002/runtime.cjs"))+");"
 "\nconst v3=require("+json.dumps(str(root.parent/"GSI-003/runtime.cjs"))+");"
 "\nconst hybrid=require("+json.dumps(str(root/"hybrid.cjs"))+");"
 "\nconst cfg=Object.assign("+config+",{v2,v3});\n"
)
tests=(root/"evaluate.cjs").read_text()
with tempfile.TemporaryDirectory() as tmp:
    harness=pathlib.Path(tmp)/"test.cjs"
    harness.write_text(prefix+base+"\n"+engine+load+(root/"kjv-source.js").read_text()+"\nconst cases="+(root/"retrieval-evaluation.json").read_text()+";\n"+tests)
    subprocess.run(["node",str(harness),str(out/"report.json")],check=True)
# Browser asset only, never replace production assets. Models are embedded offline.
html=out/"base.html"
subprocess.run([sys.executable,str(update/"apply_reader_patch.py"),str(archive),str(html)],check=True)
raw=html.read_text()
parts=[(root.parent/"GSI-002/runtime.cjs").read_text(),"window.GSI_V2=window.GSI;",
       (root.parent/"GSI-003/runtime.cjs").read_text(),"window.GSI_V3=window.GSI;",
       "window.GSI_CONFIG=Object.assign("+config+",{v2:window.GSI_V2,v3:window.GSI_V3});",
       *[(root/p).read_text() for p in ("hybrid.cjs","kjv-source.js","browser.js")]]
js="\n;\n".join(parts)
assert "</script" not in js.lower()
assert raw.count("</body>")==1
with tempfile.TemporaryDirectory() as tmp:
    f=pathlib.Path(tmp)/"browser-check.js";f.write_text(js)
    subprocess.run(["node","--check",str(f)],check=True)
css="""#gsi-related{padding:12px;margin:10px 0;border:1px solid currentColor;border-radius:8px}
#gsi-related h3{font-size:1rem;margin:0 0 6px}#gsi-related article{margin:8px 0;padding:8px 0;border-top:1px solid #9995}
#gsi-related button{display:inline-block!important;min-height:44px;text-decoration:underline;background:transparent;color:inherit;border:0;padding:0 8px}
#gsi-related p{margin:4px 0}#gsi-related small{display:block}"""
result=raw.replace("</body>","<style>"+css+"</style><script>"+js+"</script></body>")
(out/"GSI-004-EXPERIMENT.html").write_text(result)
html.unlink()
print("GSI4 browser-only experimental HTML bytes:",len(result.encode()),"additional bytes:",len(result.encode())-len(raw.encode()))
