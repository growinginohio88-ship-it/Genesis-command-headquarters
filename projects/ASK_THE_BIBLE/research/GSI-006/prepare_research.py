#!/usr/bin/env python3
"""Prepare a separate research APK asset, never a Play production bundle."""
import hashlib,pathlib,subprocess,sys,tempfile
root=pathlib.Path(__file__).resolve().parent
update=root.parents[1]/"updates/ATB-UPDATE-001"
android=update/"android"
with tempfile.TemporaryDirectory() as tmp:
    tmp=pathlib.Path(tmp)
    archive=tmp/"source.zip"
    subprocess.run([sys.executable,str(update/"restore_shipped_source.py"),str(archive)],check=True)
    subprocess.run([sys.executable,str(update/"test_precision_audit.py"),str(archive)],check=True)
    for phase,output in [("GSI-002","v2.json"),("GSI-003","v3.json")]:
        subprocess.run(["node",str(root.parent/phase/"train.cjs"),str(tmp/output)],check=True)
    subprocess.run([sys.executable,str(root.parent/"GSI-004/evaluate_and_build.py"),str(archive),str(tmp/"v2.json"),str(tmp/"v3.json"),str(tmp/"gsi")],check=True)
    subprocess.run([sys.executable,str(android/"prepare_qa.py")],check=True)
    data=(tmp/"gsi/GSI-004-EXPERIMENT.html").read_bytes()
    assert b"window.GSI_CONFIG=" in data and len(data)<30_000_000
    assets=android/"app/src/main/assets"
    (assets/"GSI_RESEARCH_ONLY.txt").write_text("Research build only. No production ads or publishing.\n")
    (assets/"index.html").write_bytes(data)
    (root/"research-asset.sha256").write_text(hashlib.sha256(data).hexdigest()+"\n")
print("GSI research asset prepared. Build with -PgsiResearch=true only.")
