#!/usr/bin/env python3
"""Prepare verified source, regressions and original launcher artwork from GitHub."""
import base64,pathlib,subprocess,sys,tempfile,hashlib,json
root=pathlib.Path(__file__).resolve().parent
pack=(root/"launcher-source.json").read_bytes()
assert hashlib.sha256(pack).hexdigest()=="7075f98b3b633c9fb03323217c14201c92fa7551b929ecf29dfd8bb5fec51a3c","Launcher source archive hash mismatch"
data=json.loads(pack)
expected={f"mipmap-{d}/ic_launcher.png" for d in ("mdpi","hdpi","xhdpi","xxhdpi","xxxhdpi")}
expected.update({"drawable-xxxhdpi/ic_launcher_foreground.png","mipmap-anydpi-v26/ic_launcher.xml","mipmap-anydpi-v26/ic_launcher_round.xml","values/launcher_colors.xml"})
assert len(data["items"])==9 and {x["path"] for x in data["items"]}==expected
with tempfile.TemporaryDirectory() as tmp:
    archive=pathlib.Path(tmp)/"source.zip"
    subprocess.run([sys.executable,str(root.parent/"restore_shipped_source.py"),str(archive)],check=True)
    for test in ("test_search_integrity.py","test_topic_guidance.py","test_precision_audit.py"):
        subprocess.run([sys.executable,str(root.parent/test),str(archive)],check=True)
    out=root/"app/src/main/assets/index.html"
    out.parent.mkdir(parents=True,exist_ok=True)
    if out.exists():out.unlink()
    subprocess.run([sys.executable,str(root.parent/"apply_reader_patch.py"),str(archive),str(out)],check=True)
    for item in data["items"]:
        raw=base64.b64decode(item["base64"],validate=True)
        assert hashlib.sha256(raw).hexdigest()==item["sha256"], item["path"]
        target=root/"app/src/main/res"/item["path"]
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_bytes(raw)
    (out.parent/"QA_ONLY.txt").unlink(missing_ok=True)
print("Prepared verified v10.2 maintenance source and original launcher assets.")
