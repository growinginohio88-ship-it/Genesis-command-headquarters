"""Experimental native staging optimizer. Never edits source assets."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity

parser = argparse.ArgumentParser()
parser.add_argument("source", type=Path)
parser.add_argument("staged", type=Path)
parser.add_argument("report", type=Path)
args = parser.parse_args()
source, staged = args.source.resolve(), args.staged.resolve()
if source == staged or source in staged.parents or staged in source.parents:
    raise SystemExit("Refusing to optimize overlapping source and staging directories")

def inventory(root):
    return {p.relative_to(root).as_posix(): (p.stat().st_size, hashlib.sha256(p.read_bytes()).hexdigest())
            for p in root.rglob("*") if p.is_file()}

before = inventory(staged)
master_before = inventory(source)
results = []
allowed = {"cards", "tech", "events", "emblems", "flags", "portraits", "buildings", "wonders", "units", "eras", "keyart", "ships"}
def eligible(name):
    p = Path(name)
    if p.suffix.lower() != ".webp" or p.parts[:2] != ("src", "assets"):
        return False
    # Keep every atlas, cinematic, coordinate-bound terrain image and non-WebP file byte-identical.
    return (len(p.parts) >= 5 and p.parts[2] == "map_sprites" and p.parts[3] in {"cultures", "towns"}) or (len(p.parts) >= 4 and p.parts[2] in allowed)

def fit(im, side):
    result = im.copy()
    result.thumbnail((side,side), Image.Resampling.LANCZOS)
    return result

def score(original, decoded, resize):
    sides = [128, 256, 384] if resize else [128, 384, max(original.size)]
    scores=[]
    for side in sorted(set(sides)):
        a=fit(original,side)
        b=decoded.resize(a.size,Image.Resampling.LANCZOS) if decoded.size != a.size else decoded
        if min(a.size)<7: return 0.
        for bg in ((17,24,39,255),(215,190,135,255)):
            def flatten(im):
                return np.asarray(Image.alpha_composite(Image.new("RGBA",im.size,bg),im).convert("RGB"))
            scores.append(float(structural_similarity(flatten(a),flatten(b),channel_axis=2,data_range=255)))
    return min(scores)

for name, (old_size, old_hash) in sorted(before.items()):
    if not eligible(name) or old_size < 4096: continue
    path=staged/name
    row={"path":name,"before":old_size,"after":old_size,"status":"retained"}
    try:
        with Image.open(path) as im:
            if getattr(im,"n_frames",1)!=1 or im.size[0]<7 or im.size[1]<7:
                results.append(row); continue
            # Preserve ICC, EXIF and XMP metadata; unusual orientation is not re-encoded.
            if im.getexif().get(274,1)!=1:
                results.append(row); continue
            meta={k:im.info[k] for k in ("icc_profile","exif","xmp") if k in im.info}
            original=im.convert("RGBA")
        best=None
        # No resolution change except approved 512px direct culture sprites; towns retain exact dimensions/crop.
        direct_culture=name.startswith("src/assets/map_sprites/cultures/")
        variants=[(original,False,88),(original,False,80)]
        if direct_culture and original.size==(512,512):
            variants.append((fit(original,384),True,88))
        for image,resize,quality in variants:
            buf=io.BytesIO()
            image.save(buf,format="WEBP",quality=quality,method=6,alpha_quality=100,exact=True,**meta)
            data=buf.getvalue()
            if len(data)>=old_size*.98 or (best is not None and len(data)>=len(best[0])): continue
            with Image.open(io.BytesIO(data)) as converted:
                decoded=converted.convert("RGBA")
                if any(converted.info.get(k)!=v for k,v in meta.items()): continue
            if decoded.size!=image.size or decoded.getchannel("A").tobytes()!=image.getchannel("A").tobytes(): continue
            similarity=score(original,decoded,resize)
            if similarity < (.99 if resize else .995): continue
            best=(data,resize,quality,similarity,decoded.size)
        if best:
            data,resize,q,similarity,dimensions=best
            path.write_bytes(data)
            row.update(after=len(data),status="candidate",quality=q,resized=resize,ssim_min=round(similarity,6),original_dimensions=original.size,dimensions=dimensions,alpha_exact_relative_to_encoding_input=True)
    except Exception as exc:
        # Fail closed: if any write or validation failed, restore the exact source.
        path.write_bytes((source/name).read_bytes())
        row.update(status="retained_error",after=old_size,error=str(exc))
    results.append(row)

after=inventory(staged)
assert set(before)==set(after), "A staged file was lost or added"
changed={name for name in before if before[name]!=after[name]}
expected={r["path"] for r in results if r["status"]=="candidate"}
assert changed==expected, "Unexpected staged asset changes"
assert all(eligible(name) and after[name][0]<before[name][0] for name in changed)
assert inventory(source)==master_before, "Source assets modified"
report={"profile":"conservative image candidate; visual phone acceptance required","source_files":len(master_before),"staged_files":len(before),"changed_files":len(changed),"staged_bytes_before":sum(v[0] for v in before.values()),"staged_bytes_after":sum(v[0] for v in after.values()),"saved_bytes":sum(before[n][0]-after[n][0] for n in changed),"all_paths_preserved":True,"masters_unchanged":True,"cinematics_audio_atlases_unchanged":True,"results":results}
args.report.write_text(json.dumps(report,indent=2)+"\n")
print("OPTIMIZATION SUMMARY",json.dumps({k:v for k,v in report.items() if k!="results"}))
