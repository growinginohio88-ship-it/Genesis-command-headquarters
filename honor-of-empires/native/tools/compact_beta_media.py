"""Compact Android staging assets only. Original repository assets are never modified."""
import hashlib, json, os, re, subprocess, tempfile
from pathlib import Path
from PIL import Image

ROOT=Path(__file__).resolve().parent.parent / "www"
ASSETS=ROOT/"src/assets"
AUDIO=ROOT/"src/audio/music"
REPORT=ROOT.parent/"compact-media-report.json"
def total():
    return sum(p.stat().st_size for p in ROOT.rglob("*") if p.is_file())
before=total()
music=ROOT/"src/ui/music.js"
src=music.read_text(encoding="utf8")
# prepare_www.mjs already selects the CEO-approved A08 playlist. Validate the
# identical staged contract instead of replacing it with an older second list.
start=src.index("const GROUP_ANCIENT_IRON")
end=src.index("/** Historically compatible neighboring-era",start)
selected={m.group(1)+".webm" for m in re.finditer(r"\bT\('([a-z0-9_]+)',",src[start:end])}
menu=re.search(r"export const MENU_TRACK = \{ file: '([a-z0-9_]+\.webm)'",src)
packaged={p.name for p in AUDIO.glob("*.webm") if p.is_file()}
if len(selected)!=24 or not menu or packaged!=selected:
    raise ValueError(f"A08 staged playlist mismatch: missing={sorted(selected-packaged)}, extra={sorted(packaged-selected)}")
if any((AUDIO/name).stat().st_size==0 for name in selected) or not (AUDIO.parent/menu.group(1)).is_file() or (AUDIO.parent/menu.group(1)).stat().st_size==0:
    raise ValueError("A08 staged audio missing or empty")
# Staged campaign audio only: keep all tracks, title theme, stereo channels,
# metadata and duration. Originals remain in GitHub. Listening approval required.
def probe(p):
    return json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(p)]))
for name in sorted(selected):
    p=AUDIO/name
    old=probe(p)
    duration=float(old["format"]["duration"])
    old_audio=next(x for x in old["streams"] if x["codec_type"]=="audio")
    if p.stat().st_size<=duration*4000: continue
    tmp=p.with_suffix(".compact.webm")
    try:
        subprocess.run(["ffmpeg","-nostdin","-v","error","-y","-i",str(p),"-map","0:a:0","-map_metadata","0","-c:a","libopus","-b:a","32k","-vbr","on","-compression_level","10","-application","audio",str(tmp)],check=True)
        new=probe(tmp)
        new_audio=next(x for x in new["streams"] if x["codec_type"]=="audio")
        if abs(float(new["format"]["duration"])-duration)>.15 or new_audio["channels"]!=old_audio["channels"]:
            raise ValueError("Audio duration or channel count changed: "+str(p))
        if tmp.stat().st_size<p.stat().st_size:tmp.replace(p)
    finally:
        tmp.unlink(missing_ok=True)
after_music=total()
# Only independent sprites; never rescale coordinate-addressed atlases or terrain maps.
for folder in (ASSETS/"map_sprites/cultures",ASSETS/"map_sprites/towns"):
    for p in folder.rglob("*.webp"):
        with Image.open(p) as im:
            if max(im.size)<=320: continue
            im=im.convert("RGBA")
            im.thumbnail((320,320),Image.Resampling.LANCZOS)
            tmp=p.with_suffix(".compact.webp")
            im.save(tmp,"WEBP",quality=76,method=6,alpha_quality=90)
        if tmp.stat().st_size<p.stat().st_size: tmp.replace(p)
        else: tmp.unlink()
after_sprites=total()
# Small phone UI illustrations: resize only individually addressable image files,
# never coordinate-addressed atlases, packed phase8 bytes, or the combat backgrounds.
for folder,cap,quality in [(ASSETS/"cards/units",320,76),(ASSETS/"cards/ships",320,76),(ASSETS/"tech/icons",192,76),(ASSETS/"emblems/ancient",192,82),(ASSETS/"flags/ancient",192,82)]:
    for p in folder.rglob("*.webp"):
        with Image.open(p) as im:
            if max(im.size)<=cap and p.stat().st_size<12000: continue
            im=im.convert("RGBA" if "A" in im.getbands() else "RGB")
            im.thumbnail((cap,cap),Image.Resampling.LANCZOS)
            tmp=p.with_suffix(".compact.webp")
            im.save(tmp,"WEBP",quality=quality,method=6,alpha_quality=90)
        if tmp.stat().st_size<p.stat().st_size:tmp.replace(p)
        else:tmp.unlink()
after_cards=total()
# Retain every cinematic and its poster. Keep the original timing and dimensions.
def compress_video(p):
    old=probe(p)
    v=next(s for s in old["streams"] if s["codec_type"]=="video")
    duration=float(old["format"]["duration"])
    if p.stat().st_size<=duration*30000:return
    tmp=p.with_suffix(".compact.mp4")
    try:
        subprocess.run(["ffmpeg","-nostdin","-v","error","-y","-i",str(p),"-map","0:v:0","-map","0:a?","-c:v","libx264","-preset","medium","-crf","31","-maxrate","330k","-bufsize","660k","-pix_fmt","yuv420p","-c:a","aac","-b:a","48k","-movflags","+faststart",str(tmp)],check=True)
        new=probe(tmp)
        nv=next(s for s in new["streams"] if s["codec_type"]=="video")
        if (nv["width"],nv["height"])!=(v["width"],v["height"]) or abs(float(new["format"]["duration"])-duration)>.15:
            raise ValueError("Video geometry or duration changed: "+str(p))
        if tmp.stat().st_size<p.stat().st_size:tmp.replace(p)
    finally:
        tmp.unlink(missing_ok=True)
manifest=ASSETS/"cinematics/wo026/manifest.json"
# Validate the original asset hashes before any transformation.
if manifest.exists():
    m=json.loads(manifest.read_text())
    for x in m["clips"]:
        for filename,key in [(x["clip"],"clip_sha256"),(x["poster"],"poster_sha256")]:
            assert hashlib.sha256((manifest.parent/filename).read_bytes()).hexdigest()==x[key],filename
for p in (ASSETS/"cinematics").rglob("*.mp4"):compress_video(p)
if manifest.exists():
    for x in m["clips"]:
        p=manifest.parent/x["clip"]
        x["clip_sha256"]=hashlib.sha256(p.read_bytes()).hexdigest()
        x["bytes"]=p.stat().st_size
    m["profile"]+="; Android compact runtime, unchanged geometry and duration"
    manifest.write_text(json.dumps(m,indent=2)+"\n")
after=total()
report={"profile":"25 offline tracks (campaign Opus 32k candidate), compact phone UI images and H264 cinematics; masters retained; visual/audio acceptance required","music_tracks":25,"staged_bytes_before":before,"after_music":after_music,"after_sprites":after_sprites,"after_cards":after_cards,"staged_bytes_after":after,"saved_bytes":before-after}
REPORT.write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps(report,indent=2))
