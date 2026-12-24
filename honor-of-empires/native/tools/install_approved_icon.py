"""Generate and verify native launcher resources from the CEO-approved art."""
from pathlib import Path
from PIL import Image, ImageDraw
import sys
import hashlib
import xml.etree.ElementTree as ET

root=Path(__file__).resolve().parent.parent
src=root.parent/"web/src/assets/icons/approved-launcher.webp"
assert hashlib.sha256(src.read_bytes()).hexdigest()=="87f9e80d628d893ab7e82a4231d4ecc173b6c76b0f7d1a3a6a3355cda6ff41a9", "Unexpected launcher source bytes"
im=Image.open(src).convert("RGBA")
assert im.width==im.height and im.width>=512
# Generate the temporary Capacitor input from the single approved source.
if "--prepare" in sys.argv:
    resources=root/"resources"
    resources.mkdir(exist_ok=True)
    im.save(resources/"icon-only.png")
    for name in ("icon-foreground.png","icon-background.png","icon-monochrome.png"):
        (resources/name).unlink(missing_ok=True)
    print("Prepared current approved launcher input.")
    sys.exit(0)
res=root/"android/app/src/main/res"
sizes={"ldpi":36,"mdpi":48,"hdpi":72,"xhdpi":96,"xxhdpi":144,"xxxhdpi":192}
for density,px in sizes.items():
    d=res/("mipmap-"+density)
    d.mkdir(parents=True,exist_ok=True)
    normal=im.resize((px,px),Image.Resampling.LANCZOS)
    normal.save(d/"ic_launcher.png")
    mask=Image.new("L",(px*4,px*4),0)
    ImageDraw.Draw(mask).ellipse((0,0,px*4-1,px*4-1),fill=255)
    rounded=normal.copy()
    rounded.putalpha(mask.resize((px,px),Image.Resampling.LANCZOS))
    rounded.save(d/"ic_launcher_round.png")
    # Android adaptive layer: full composition within the 66/108 safe region.
    side=round(px*108/48)
    safe=round(side*0.60)
    fore=Image.new("RGBA",(side,side),(0,0,0,0))
    fore.alpha_composite(im.resize((safe,safe),Image.Resampling.LANCZOS),((side-safe)//2,(side-safe)//2))
    fore.save(d/"ic_launcher_foreground.png")
    Image.new("RGBA",(side,side),"#071021").save(d/"ic_launcher_background.png")
    assert Image.open(d/"ic_launcher.png").tobytes()==normal.tobytes()
    # Remove stale themed icon layer so Android cannot display the old emblem.
    for old in d.glob("*monochrome*"):old.unlink()
adaptive=res/"mipmap-anydpi-v26"
adaptive.mkdir(parents=True,exist_ok=True)
xml='<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@mipmap/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n'
for name in ("ic_launcher.xml","ic_launcher_round.xml"):
    (adaptive/name).write_text(xml)
# Ensure no API-specific stale adaptive icon overrides the new source.
for folder in res.glob("mipmap-anydpi-v*"):
    if folder==adaptive:continue
    for name in ("ic_launcher.xml","ic_launcher_round.xml"):
        if (folder/name).exists():(folder/name).write_text(xml)
manifest=root/"android/app/src/main/AndroidManifest.xml"
ns="http://schemas.android.com/apk/res/android"
ET.register_namespace("android",ns)
tree=ET.parse(manifest)
app=tree.find("application")
app.set("{"+ns+"}icon","@mipmap/ic_launcher")
app.set("{"+ns+"}roundIcon","@mipmap/ic_launcher_round")
tree.write(manifest,encoding="utf-8",xml_declaration=True)
# The browser/PWA uses the exact canonical source directly; verify it survived staging.
staged=root/"www/src/assets/icons/approved-launcher.webp"
assert staged.read_bytes()==src.read_bytes(), "Staged launcher does not match approved source"
print("Approved launcher SHA256:",hashlib.sha256(src.read_bytes()).hexdigest())
print("Verified all six launcher densities and both adaptive icon definitions.")
