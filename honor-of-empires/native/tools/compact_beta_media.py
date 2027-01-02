"""Compact Android staging assets only. Original repository assets are never modified."""
import hashlib, json, os, re, subprocess, tempfile
from pathlib import Path
from PIL import Image, features

# AVIF stills: ~40% smaller than WebP at the same look (CEO-approved size prototype, Dec 2026).
# The bytes keep their .webp filenames: AVIF-capable Android WebView decodes images by content,
# so no runtime path changes. Without AVIF support in this Pillow the build stays on WebP.
AVIF=features.check("avif")
if not AVIF: print("::warning::Pillow has no AVIF support; staged stills stay WebP")
def smallest(im,webp_kw,avif_q):
    """Encode a staged image as WebP and, where supported, AVIF; return the smaller bytes."""
    import io
    out=io.BytesIO(); im.save(out,"WEBP",**webp_kw); best=out.getvalue()
    if AVIF:
        a=io.BytesIO(); im.save(a,"AVIF",quality=avif_q,speed=6); a=a.getvalue()
        if len(a)<len(best): best=a
    return best

ROOT=Path(__file__).resolve().parent.parent / "www"
ASSETS=ROOT/"src/assets"
AUDIO=ROOT/"src/audio/music"
REPORT=ROOT.parent/"compact-media-report.json"
def total():
    return sum(p.stat().st_size for p in ROOT.rglob("*") if p.is_file())
before=total()
LAB=os.environ.get("HOE_BATTLE_LAB")=="1"
# CEO, 27 Dec 2026: the campaign limit is 150 MB, and the room goes into quality.
# Music and cinematics at or under these rates ship exactly as approved, without a second encode.
# The Battle Lab keeps its own settings and its own limit. Never modify Git source masters.
MUSIC_KBPS=32 if LAB else 48
SPRITE_MAX=320
BANNER_BOUNDS=(768,432)
VIDEO_WIDTH=640
VIDEO_MAXRATE=240
music=ROOT/"src/ui/music.js"
src=music.read_text(encoding="utf8")
# prepare_www.mjs already stages the approved A08 playlist. Validate that exact
# selection; do not introduce a second playlist or rewrite runtime music.
music_start=src.index("const GROUP_ANCIENT_IRON")
music_end=src.index("/** Historically compatible neighboring-era",music_start)
selected=set(re.findall(r"\bT\('([a-z0-9_]+)',",src[music_start:music_end]))
menu=re.search(r"export const MENU_TRACK = \{ file: '([a-z0-9_]+\.webm)'",src)
recordings={p.name for p in AUDIO.iterdir() if p.is_file() and p.suffix.lower() in {".webm",".ogg",".opus",".mp3",".m4a",".aac",".wav",".flac",".oga"}}
actual={p.stem for p in AUDIO.glob("*.webm") if p.is_file() and p.stat().st_size>0}
if recordings!={name+".webm" for name in actual}:
    raise ValueError("Unapproved or empty recordings leaked into staging")
if not LAB and (len(selected)!=24 or actual!=selected or not menu or not (AUDIO.parent/menu.group(1)).is_file()):
    raise ValueError("Staged music does not match the approved A08 playlist")
# Preserve the full approved playlist, stereo and duration; only re-encode staged copies.
def probe(p):
    return json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(p)]))
def compress_music(p):
    old=probe(p)
    duration=float(old["format"]["duration"])
    if p.stat().st_size<=duration*MUSIC_KBPS*125:return
    tmp=p.with_name(p.stem+".compact.webm")
    try:
        subprocess.run(["ffmpeg","-nostdin","-v","error","-y","-i",str(p),"-map","0:a:0","-c:a","libopus","-b:a",f"{MUSIC_KBPS}k","-vbr","on" if LAB else "constrained","-compression_level","10",str(tmp)],check=True)
        new=probe(tmp)
        old_audio=next(x for x in old["streams"] if x["codec_type"]=="audio")
        new_audio=next(x for x in new["streams"] if x["codec_type"]=="audio")
        if new_audio["channels"]!=old_audio["channels"] or abs(float(new["format"]["duration"])-duration)>.15:
            raise ValueError("Music duration or channels changed: "+str(p))
        if tmp.stat().st_size<p.stat().st_size:tmp.replace(p)
    finally:
        tmp.unlink(missing_ok=True)
if not LAB:
    for p in sorted(AUDIO.glob("*.webm"))+[AUDIO.parent/menu.group(1)]:compress_music(p)
elif actual or (menu and (AUDIO.parent/menu.group(1)).exists()):
    raise ValueError("Battle Lab campaign soundtrack was not isolated before compaction")
after_music=total()
# Only independent sprites; never rescale coordinate-addressed atlases or terrain maps.
for folder in (ASSETS/"map_sprites/cultures",ASSETS/"map_sprites/towns"):
    for p in folder.rglob("*.webp"):
        with Image.open(p) as im:
            if max(im.size)<=SPRITE_MAX and not AVIF: continue
            im=im.convert("RGBA")
            im.thumbnail((SPRITE_MAX,SPRITE_MAX),Image.Resampling.LANCZOS)
            data=smallest(im,dict(quality=76,method=6,alpha_quality=90 if LAB else 95),55)
        if len(data)<p.stat().st_size: p.write_bytes(data)
after_sprites=total()
# Individually addressed artwork only. Keep original pixel dimensions, alpha,
# filenames, and all atlas/advisor/WO-026 manifest-verified assets untouched.
def compact_still(p,min_bytes=12000,bounds=None,quality=71,avif_q=50):
    if p.stat().st_size<min_bytes:return
    tmp=p.with_name(p.stem+".compact.webp")
    try:
        with Image.open(p) as im:
            if getattr(im,"n_frames",1)!=1:return
            im=im.convert("RGBA") if "A" in im.getbands() else im.convert("RGB")
            if bounds is not None:
                im.thumbnail(bounds,Image.Resampling.LANCZOS)
            size=im.size
            tmp.write_bytes(smallest(im,dict(quality=quality,method=6,alpha_quality=90 if LAB else 95),avif_q))
        with Image.open(tmp) as check:
            if check.size!=size:raise ValueError("Still geometry changed: "+str(p))
            check.load()
        if tmp.stat().st_size<p.stat().st_size:tmp.replace(p)
    finally:
        tmp.unlink(missing_ok=True)
# Cards, research tiles and event images are independent images, not atlases.
# Use phone display-sized copies, without changing any artwork identity or path.
# The preceding game CSS uses 76-92 px card heights. Bounds retain headroom
# for high-density screens; the visual acceptance gates still apply.
display_bounds={"cards":(480,480),"tech":(256,256),"events":(800,800),
                "portraits":(256,320),"buildings":(640,640),
                "wonders":(640,640),"combat":(768,768),"space":(960,540)}
for folder,bounds in display_bounds.items():
    for p in sorted((ASSETS/folder).rglob("*.webp")):
        # Four-pose strips share one coordinate system. Compress without resizing.
        miniature = p.is_relative_to(ASSETS/"combat/bc06/miniatures")
        compact_still(p,min_bytes=12000 if LAB else 3000,
                      bounds=None if LAB or miniature else bounds,
                      quality=71 if LAB else 76,avif_q=50 if LAB else (44 if folder=="events" else 50))
# Display-sized copies of individually addressed city panoramas and cultural
# banners. Preserve every image, its aspect ratio and runtime path; never resize atlases.
# Full resolution originals remain in the repo. These are phone-sized headers.
def compact_display_still(p, bounds, quality=66, avif_q=45):
    with Image.open(p) as im:
        if getattr(im,"n_frames",1)!=1:return
        im=im.convert("RGBA") if "A" in im.getbands() else im.convert("RGB")
        im.thumbnail(bounds,Image.Resampling.LANCZOS)
        size=im.size
        data=smallest(im,dict(quality=quality,method=6,alpha_quality=95),avif_q)
    import io
    with Image.open(io.BytesIO(data)) as check:
        check.load()
        if check.size!=size:raise ValueError("Display still geometry changed: "+str(p))
    if len(data)<p.stat().st_size:p.write_bytes(data)
for p in sorted((ASSETS/"city_banners").glob("*.webp")):
    compact_display_still(p,BANNER_BOUNDS,quality=66 if LAB else 74,avif_q=45 if LAB else 42)
for p in sorted((ASSETS/"phase102/culture").glob("*.webp")):
    compact_display_still(p,BANNER_BOUNDS,quality=66 if LAB else 74,avif_q=45 if LAB else 42)
# Great People portraits (1,700+ small RGB stills, most under 12 KB) were outside the
# allowlist. Same AVIF/WebP smaller-wins profile as other stills; dimensions are verified.
for p in sorted((ASSETS/"great_people").rglob("*.webp")):
    # The normal roster portrait is 48 x 64 CSS pixels; preserve >3x headroom.
    compact_still(p,min_bytes=4000 if LAB else 1500,
                  bounds=None if LAB else (176,235),
                  quality=71 if LAB else 76,avif_q=50 if LAB else 47)
# Flags and emblems are small in-game. Lossless PNG optimization first,
# followed by indexed PNG only for the staged copies if it actually saves bytes.
for folder in ("flags",):
    for p in sorted((ASSETS/folder).rglob("*.png")):
        tmp=p.with_name(p.stem+".compact.png")
        try:
            with Image.open(p) as im:
                im=im.convert("RGBA")
                # Each of these is a single national flag or emblem, displayed
                # in small HUD badges, not a coordinate-addressed atlas.
                im.thumbnail((256,256),Image.Resampling.LANCZOS)
                size=im.size
                im.quantize(colors=256,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).save(tmp,"PNG",optimize=True)
            with Image.open(tmp) as check:
                if check.size!=size:raise ValueError("PNG geometry changed: "+str(p))
                check.load()
            if tmp.stat().st_size<p.stat().st_size:tmp.replace(p)
        finally:
            tmp.unlink(missing_ok=True)
# The package audit found that the PNG-only national badge pass missed WebP
# flags/emblems, and title keyart was outside the still allowlist. Apply the
# existing display-size profile to independently addressed badges only.
# Keep all source masters, filenames, and every national identity.
for folder in ("flags",):
    for p in sorted((ASSETS/folder).rglob("*.webp")):
        compact_display_still(p,(256,256),quality=82,avif_q=60)
# Full-screen title/event keyart and era illustrations retain their original
# dimensions. Do not touch coordinate-addressed atlases or native launcher art.
for folder in ("keyart","eras"):
    for p in sorted((ASSETS/folder).rglob("*.webp")):
        compact_still(p)

# Additional Phase 10 artwork was missed by the original compaction allowlist.
# No dimensions, transparency, original source files or runtime paths may change.
# Protect sharp UI emblems/headers and portrait replacements from aggressive recoding.
import io
from PIL import ImageChops
extra_optimizations=[]
def accept_extra(p, data, original, method, exact_pixels=False):
    if len(data)>=p.stat().st_size:return
    with Image.open(io.BytesIO(data)) as check:
        if check.size!=original.size or getattr(check,"n_frames",1)!=1:return
        decoded=check.convert("RGBA")
        if ImageChops.difference(original.getchannel("A"),decoded.getchannel("A")).getbbox():return
        if exact_pixels and any(channel.getbbox() for channel in ImageChops.difference(original,decoded).split()):return
    old=p.stat().st_size
    p.write_bytes(data)
    extra_optimizations.append({"path":p.relative_to(ROOT).as_posix(),"before":old,"after":len(data),"method":method})

# Large illustrated page heroes only; retain original sharp small symbols and
# all Phase 10.4 portraits until the new Great People rollout is verified.
for p in sorted((ASSETS/"phase102/heroes").rglob("*.webp")) + sorted((ASSETS/"phase102/headers").rglob("*.webp")):
    if p.stat().st_size<12000:continue
    with Image.open(p) as im:
        if getattr(im,"n_frames",1)!=1:continue
        rgba=im.convert("RGBA")
        # The council halls and faith banners are 2560 px wide masters; 1600 px is sharp on every phone.
        rgba.thumbnail((1600,600),Image.Resampling.LANCZOS)
        data=smallest(rgba,dict(quality=76,method=6,alpha_quality=100),55 if LAB else 48)
        accept_extra(p,data,rgba,"illustrated page still; exact alpha")
# Preserve every decoded pixel for small PNG sprites; never quantize these.
for folder in ("map_armies","map_ships"):
    for p in sorted((ASSETS/folder).rglob("*.png")):
        with Image.open(p) as im:
            if getattr(im,"n_frames",1)!=1:continue
            rgba=im.convert("RGBA")
            if im.info.get("icc_profile") or im.info.get("gamma") or im.info.get("srgb") is not None:continue
            out=io.BytesIO();im.save(out,"PNG",optimize=True)
            accept_extra(p,out.getvalue(),rgba,"pixel-identical PNG",exact_pixels=True)
after_stills=total()
# Retain every cinematic and its poster and keep the original timing. Clips play in small panels,
# so anything wider than 640 px is scaled to 640 px wide at the same aspect (CEO-approved prototype).
def compress_video(p):
    old=probe(p)
    v=next(s for s in old["streams"] if s["codec_type"]=="video")
    duration=float(old["format"]["duration"])
    # Already compact, compatible H264 replacements must not be encoded a second time.
    if v["width"]<=VIDEO_WIDTH and v.get("codec_name")=="h264" and v.get("pix_fmt")=="yuv420p" and p.stat().st_size<=duration*(40000 if LAB else 30000):return
    tmp=p.with_suffix(".compact.mp4")
    scale=["-vf",f"scale={VIDEO_WIDTH}:-2"] if v["width"]>VIDEO_WIDTH else []
    want=(VIDEO_WIDTH,round(v["height"]*VIDEO_WIDTH/v["width"]/2)*2) if scale else (v["width"],v["height"])
    try:
        subprocess.run(["ffmpeg","-nostdin","-v","error","-y","-i",str(p),"-map","0:v:0","-map","0:a?",*scale,"-c:v","libx264","-preset","slow","-crf","32" if LAB else "31","-maxrate",f"{VIDEO_MAXRATE}k","-bufsize",f"{2*VIDEO_MAXRATE}k","-pix_fmt","yuv420p","-c:a","aac","-b:a","48k","-movflags","+faststart",str(tmp)],check=True)
        new=probe(tmp)
        nv=next(s for s in new["streams"] if s["codec_type"]=="video")
        if (nv["width"],nv["height"])!=want or abs(float(new["format"]["duration"])-duration)>.15:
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
# Cinematic posters are ordinary stills. Compact them only after the original hashes were
# verified above; the manifest below records the staged poster hashes.
for p in sorted((ASSETS/"cinematics").rglob("*.webp")):compact_still(p)
if manifest.exists():
    for x in m["clips"]:
        p=manifest.parent/x["clip"]
        x["clip_sha256"]=hashlib.sha256(p.read_bytes()).hexdigest()
        x["bytes"]=p.stat().st_size
        nv=next(s for s in probe(p)["streams"] if s["codec_type"]=="video"); x["width"],x["height"]=nv["width"],nv["height"]
        if (ASSETS/"cinematics/wo026"/x["poster"]).exists(): x["poster_sha256"]=hashlib.sha256((manifest.parent/x["poster"]).read_bytes()).hexdigest()
    m["profile"]+=f"; Android compact runtime: clips at most {VIDEO_WIDTH} px wide, unchanged duration"
    manifest.write_text(json.dumps(m,indent=2)+"\n")
# Probe a real staged AVIF with the same filename extension and MIME path as game images.
# Source builds and packages containing only WebP retain the null marker.
def is_avif(p):
    with p.open("rb") as f:
        header=f.read(12)
    return header[4:8]==b"ftyp" and header[8:12] in (b"avif",b"avis")
avif_paths=[p for p in ASSETS.rglob("*.webp") if is_avif(p)]
guard=ROOT/"src/ui/media_compatibility.js"
guard_text=guard.read_text(encoding="utf8")
marker="var probe = null; // HOE_AVIF_PROBE"
if marker not in guard_text: raise ValueError("Missing media compatibility source marker")
if avif_paths:
    sample=min(avif_paths,key=lambda p:(p.stat().st_size,str(p)))
    guard.write_text(guard_text.replace(marker,"var probe = "+json.dumps("./"+sample.relative_to(ROOT).as_posix())+"; // HOE_AVIF_PROBE"),encoding="utf8")
after=total()
report={"profile":f"display-sized city/culture banners {BANNER_BOUNDS}, individual flags/emblems (256px), {SPRITE_MAX}px independent sprites, AVIF/WebP stills, 25 offline tracks at {MUSIC_KBPS} kbps target for campaign only, H264 cinematics at most {VIDEO_WIDTH}px wide; masters retained; visual and listening acceptance required","music_tracks":0 if LAB else 25,"staged_bytes_before":before,"after_music":after_music,"after_sprites":after_sprites,"after_stills":after_stills,"staged_bytes_after":after,"saved_bytes":before-after}
# Per-folder byte inventory makes any remaining packaging bottleneck measurable.
report["staged_asset_bytes"]={p.name:sum(f.stat().st_size for f in p.rglob("*") if f.is_file()) for p in sorted(ASSETS.iterdir()) if p.is_dir()}
report["staged_avif_images"]=len(avif_paths)
report["staged_audio_bytes"]=sum(p.stat().st_size for p in (ROOT/"src/audio").rglob("*") if p.is_file())
# Auditable source/staged inventory, with conservative reference hints only.
from runtime_asset_audit import inventory
report["extra_optimizations"]=extra_optimizations
report["extra_saved_bytes"]=sum(x["before"]-x["after"] for x in extra_optimizations)
report["inventory"]=inventory(ROOT.parent.parent/"web",ROOT)
REPORT.write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps(report,indent=2))
