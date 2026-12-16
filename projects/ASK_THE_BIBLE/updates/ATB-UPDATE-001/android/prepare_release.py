#!/usr/bin/env python3
"""Recover the exact shipped Bible asset and original launcher art from the backup AAB."""
import argparse, hashlib, pathlib, subprocess, sys, tempfile, zipfile
p = argparse.ArgumentParser()
p.add_argument("aab", type=pathlib.Path)
a = p.parse_args()
root = pathlib.Path(__file__).resolve().parent
expected = "720337517a50b96322d38f1670ffc49a7af4b621f3b839d2cdd1132d00c4511b"
if hashlib.sha256(a.aab.read_bytes()).hexdigest() != expected:
    raise SystemExit("Unexpected AAB hash. Review the source before continuing.")
with tempfile.TemporaryDirectory() as temp:
    target = pathlib.Path(temp)/"index.html"
    subprocess.run([sys.executable, str(root.parent/"apply_reader_patch.py"), str(a.aab), str(target)], check=True)
    with zipfile.ZipFile(a.aab) as z:
        icons = {}
        for dpi in ("mdpi","hdpi","xhdpi","xxhdpi","xxxhdpi"):
            icons[dpi] = z.read(f"base/res/mipmap-{dpi}-v4/ic_launcher.png")
        for dpi, data in icons.items():
            path = root/f"app/src/main/res/mipmap-{dpi}/ic_launcher.png"
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    output = root/"app/src/main/assets/index.html"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(target.read_bytes())
    (output.parent/"QA_ONLY.txt").unlink(missing_ok=True)
print("Verified source and original launcher resources prepared.")
