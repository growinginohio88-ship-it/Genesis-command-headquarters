"""Compact Android staging assets only. Original repository assets are never modified."""
import hashlib, json, os, re, subprocess, tempfile
from pathlib import Path
from PIL import Image

ROOT=Path(__file__).resolve().parent.parent / "www"
ASSETS=ROOT/"src/assets"
AUDIO=ROOT/"src/audio/music"
REPORT=ROOT.parent/"compact-media-report.json"
GROUPS={
 "ancient": {
   "peace":["ancient_peace_ancient_rite","bronze_peace_desert_city","iron_peace_arcadia"],
   "war":["ancient_war_rites","bronze_war_achaidh_cheide","iron_war_five_armies"]},
 "medieval":{
   "peace":["medieval_peace_pippin_the_hunchback","renaissance_peace_suonatore_di_liuto","medieval_peace_folk_round"],
   "war":["medieval_war_crusade","renaissance_war_prelude_and_action","renaissance_war_angevin_b"]},
 "industrial":{
   "peace":["industrial_peace_frost_waltz","alternate_alt_at_rest","modern_peace_space_1990"],
   "war":["industrial_war_industrial_revolution","modern_war_night_of_chaos","alternate_alt_black_vortex"]},
 "future":{
   "peace":["futuristic_peace_mesmerizing_galaxy_loop","futuristic_peace_floating_cities","futuristic_peace_space_1990_b"],
   "war":["futuristic_war_brain_dance","futuristic_war_future_gladiator","futuristic_war_oppressive_gloom"]},
}
ERA={"ancient":"ancient","bronze":"ancient","iron":"ancient","medieval":"medieval","renaissance":"medieval","industrial":"industrial","modern":"industrial","future":"future"}
def total():
    return sum(p.stat().st_size for p in ROOT.rglob("*") if p.is_file())
before=total()
music=ROOT/"src/ui/music.js"
src=music.read_text(encoding="utf8")
# Keep original track metadata, attribution and titles, changing only the runtime playlist.
tracks={m.group(1):m.group(0) for m in re.finditer(r"T\('([^']+)',\s*'[^']+'(?:,\s*'[^']+')?\)",src)}
selected={t for g in GROUPS.values() for ts in g.values() for t in ts}
assert len(selected)==24 and all(t in tracks and (AUDIO/(t+".webm")).is_file() for t in selected)
assert (AUDIO.parent/"menu_valkyries.webm").is_file()
start=src.index("export const PLAYLISTS = {")
end=src.index("\n};",start)+3
group_js="const COMPACT_GROUPS = {\n"+",\n".join("  "+g+": {"+", ".join(mood+": ["+", ".join(tracks[t] for t in ts)+"]" for mood,ts in moods.items())+"}" for g,moods in GROUPS.items())+"\n};\n"
group_js+="export const PLAYLISTS = {"+", ".join(era+": COMPACT_GROUPS."+group for era,group in ERA.items())+"};"
music.write_text(src[:start]+group_js+src[end:],encoding="utf8")
for p in AUDIO.glob("*.webm"):
    if p.stem not in selected: p.unlink()
assert len(list(AUDIO.glob("*.webm")))==24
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
# Retain every cinematic and its poster. Keep the original timing and dimensions.
def probe(p):
    return json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(p)]))
def compress_video(p):
    old=probe(p)
    v=next(s for s in old["streams"] if s["codec_type"]=="video")
    duration=float(old["format"]["duration"])
    if p.stat().st_size<=duration*42000:return
    tmp=p.with_suffix(".compact.mp4")
    try:
        subprocess.run(["ffmpeg","-nostdin","-v","error","-y","-i",str(p),"-map","0:v:0","-map","0:a?","-c:v","libx264","-preset","medium","-crf","29","-maxrate","450k","-bufsize","900k","-pix_fmt","yuv420p","-c:a","aac","-b:a","48k","-movflags","+faststart",str(tmp)],check=True)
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
report={"profile":"25 offline tracks, 320px independent map sprites, compact H264 cinematics; masters retained","music_tracks":25,"staged_bytes_before":before,"after_music":after_music,"after_sprites":after_sprites,"staged_bytes_after":after,"saved_bytes":before-after}
REPORT.write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps(report,indent=2))
