"""Read-only full HoE media inventory. No candidate is automatically removed."""
import collections, csv, hashlib, itertools, json, math, os, re, subprocess
from pathlib import Path
from PIL import Image, ImageOps, ImageChops, ImageStat

ROOT=Path(__file__).resolve().parents[3]
SOURCE=ROOT/"honor-of-empires/web"
STAGED=ROOT/"honor-of-empires/native/www"
OUT=ROOT/"media-audit-evidence"
OUT.mkdir(exist_ok=True)
if not STAGED.is_dir(): raise SystemExit("Run native/tools/prepare_www.mjs first")
IMAGE={".webp",".png",".jpg",".jpeg",".gif",".svg",".avif"}
AUDIO={".webm",".ogg",".opus",".mp3",".m4a",".aac",".wav",".flac",".oga"}
VIDEO={".mp4"}
PACK={".bin"}
MEDIA=IMAGE|AUDIO|VIDEO|PACK
TEXT={".js",".mjs",".css",".html",".json"}
def sha(p):
    return hashlib.file_digest(p.open("rb"),"sha256").hexdigest()
def paths(root):
    return {p.relative_to(root).as_posix():p for p in root.rglob("*") if p.is_file() and p.suffix.lower() in MEDIA}
src=paths(SOURCE); staged=paths(STAGED)
# Build actual token and path indexes, plus directory mentions and template
# expressions. A missing literal is never evidence of unreachable dynamic art.
token_files=collections.defaultdict(set)
prefix_files=collections.defaultdict(set)
templates=[]
for f in sorted(SOURCE.rglob("*")):
    if not f.is_file() or f.suffix.lower() not in TEXT: continue
    if "/assets/" in f.as_posix() and f.suffix!=".json": continue
    relative=f.relative_to(SOURCE).as_posix()
    t=f.read_text(encoding="utf8",errors="replace")
    for token in set(re.findall(r"[A-Za-z0-9_-]+(?:\.[A-Za-z0-9]+)?",t)):
        token_files[token].add(relative)
    for folder in {p.split("/")[2] for p in src if p.startswith("src/assets/")}:
        if folder+"/" in t: prefix_files["src/assets/"+folder].add(relative)
    for m in re.finditer(r"\x60[^\x60\n]*\$\{[^\x60\n]*\x60",t):
        if any(x in m.group() for x in (".webp",".png",".svg",".mp4",".webm","assets/")):
            templates.append({"source":relative,"line":t.count("\n",0,m.start())+1,"template":m.group()[:500]})
rows=[]; bytegroups=collections.defaultdict(list); pixelgroups=collections.defaultdict(list)
visual=[]; audiogroups=collections.defaultdict(list); audio_info=[]; errors=[]
def dhash(im):
    pix=list(im.convert("L").resize((9,8),Image.Resampling.LANCZOS).getdata())
    return sum((pix[y*9+x]>pix[y*9+x+1])<<(y*8+x) for y in range(8) for x in range(8))
for name,p in sorted(src.items()):
    sp=staged.get(name); ext=p.suffix.lower(); size=p.stat().st_size
    digest=sha(p); bytegroups[digest].append(name)
    refs=token_files.get(p.name,set())|token_files.get(p.stem,set())
    folder="/".join(name.split("/")[:3])
    folderrefs=prefix_files.get(folder,set())
    status=("excluded_from_android" if not sp else "literal_or_id_hint" if refs else
            "dynamic_directory_hint" if folderrefs else "no_static_hint_review")
    row={"path":name,"kind":"image" if ext in IMAGE else "audio" if ext in AUDIO else "video" if ext in VIDEO else "atlas",
         "source_bytes":size,"staged_bytes":sp.stat().st_size if sp else 0,"status":status,
         "sha256":digest,"token_sources":";".join(sorted(refs)),"directory_sources":";".join(sorted(folderrefs)),
         "width":"","height":"","frames":"","duration_seconds":"","note":""}
    if ext in IMAGE and ext!=".svg":
        try:
            with Image.open(p) as im:
                row["width"],row["height"]=im.size
                row["frames"]=getattr(im,"n_frames",1)
                if row["frames"]==1:
                    rgba=im.convert("RGBA")
                    pixel=hashlib.sha256(str(rgba.size).encode()+rgba.tobytes()).hexdigest()
                    pixelgroups[pixel].append(name)
                    # Composite against neutral backgrounds: transparent silhouettes
                    # must match alpha as well as visible colors. No automatic deletion.
                    base=Image.new("RGBA",rgba.size,(127,127,127,255))
                    base.alpha_composite(rgba)
                    thumb=base.convert("RGB").resize((32,32),Image.Resampling.LANCZOS)
                    alpha=rgba.getchannel("A").resize((32,32),Image.Resampling.LANCZOS)
                    visual.append((name,rgba.width/rgba.height,dhash(thumb),thumb,alpha))
        except Exception as e:
            errors.append({"path":name,"error":str(e)})
    if ext in AUDIO or ext in VIDEO:
        try:
            probe=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(p)],stderr=subprocess.DEVNULL))
            row["duration_seconds"]=float(probe["format"]["duration"])
            if ext in AUDIO:
                result=subprocess.run(["ffmpeg","-nostdin","-v","error","-i",str(p),"-map","0:a:0","-ac","1","-ar","16000","-f","hash","-hash","sha256","-"],capture_output=True,text=True,check=True)
                audiohash=result.stdout.strip()
                audiogroups[audiohash].append(name)
                audio_info.append({"path":name,"duration_seconds":row["duration_seconds"],"decoded_mono16k_sha256":audiohash,"decoder_messages":result.stderr.strip()[:1000]})
        except Exception as e:
            errors.append({"path":name,"error":str(e)})
    rows.append(row)
# 4 disjoint hash bands guarantee candidate discovery for distance <=3.
# Bound comparison to matching aspect ratio and actual thumbnail/alpha distance.
# These are review pairs, not proof that two assets serve the same game role.
buckets=collections.defaultdict(list); pairs=[]
for i,(name,aspect,h,thumb,alpha) in enumerate(visual):
    candidates=set()
    for band in range(4): candidates.update(buckets[(band,(h>>(band*16))&65535)])
    for j in candidates:
        other,ratio,k,t,a=visual[j]
        if abs(math.log(aspect/ratio))>.025 or (h^k).bit_count()>3: continue
        rgb=sum(ImageStat.Stat(ImageChops.difference(thumb,t)).mean)/3
        ad=ImageStat.Stat(ImageChops.difference(alpha,a)).mean[0]
        if rgb<=7 and ad<=5:
            pairs.append({"a":other,"b":name,"hamming":(h^k).bit_count(),"rgb_mean_error":round(rgb,3),"alpha_mean_error":round(ad,3),"both_staged":other in staged and name in staged})
    for band in range(4): buckets[(band,(h>>(band*16))&65535)].append(i)
def groups(data):
    return [{"paths":v,"staged_paths":[n for n in v if n in staged],"source_bytes":sum(src[n].stat().st_size for n in v)} for v in data.values() if len(v)>1]
exact=groups(bytegroups); pixels=groups(pixelgroups); audio=groups(audiogroups)
# Same named recordings across formats and similar durations are also candidates.
audio_versions=[]
for a,b in itertools.combinations(audio_info,2):
    if Path(a["path"]).stem==Path(b["path"]).stem:
        audio_versions.append({"a":a["path"],"b":b["path"],"duration_delta":abs(a["duration_seconds"]-b["duration_seconds"])})
summary=collections.defaultdict(lambda:{"files":0,"source_bytes":0,"staged_bytes":0})
for row in rows:
    v=summary[row["status"]];v["files"]+=1;v["source_bytes"]+=row["source_bytes"];v["staged_bytes"]+=row["staged_bytes"]
report={"source_media":len(src),"android_media":len(staged),"classification":dict(summary),
        "exact_byte_groups":exact,"exact_decoded_pixel_groups":pixels,"near_visual_pairs":pairs,
        "decoded_audio_groups":audio,"same_stem_audio_versions":audio_versions,"audio_probe":audio_info,
        "dynamic_route_templates":templates,"decode_errors":errors,
        "limits":"Pre-compaction Android staging, not APK bytes. Static references and perceptual similarity are review hints only; dynamic paths, save compatibility, and actual game usage require route and device tests."}
(OUT/"media-audit.json").write_text(json.dumps(report,indent=2)+"\n")
with (OUT/"inventory.csv").open("w",newline="",encoding="utf8") as f:
    writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
with (OUT/"review-candidates.csv").open("w",newline="",encoding="utf8") as f:
    writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader()
    writer.writerows(sorted((r for r in rows if r["status"] in {"dynamic_directory_hint","no_static_hint_review"}),key=lambda r:-r["staged_bytes"]))
brief={k:report[k] for k in ("source_media","android_media","classification","limits")}
brief.update({"exact_byte_groups":len(exact),"exact_decoded_pixel_groups":len(pixels),"near_visual_pairs":len(pairs),"near_visual_pairs_both_staged":sum(x["both_staged"] for x in pairs),"decoded_audio_groups":len(audio),"same_stem_audio_versions":len(audio_versions),"dynamic_route_templates":len(templates),"decode_errors":len(errors)})
print(json.dumps(brief,indent=2))
(OUT/"summary.json").write_text(json.dumps(brief,indent=2)+"\n")
if os.getenv("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"],"a") as f:
        f.write("## Media audit (read-only)\n\n"+chr(96)*3+"json\n"+json.dumps(brief,indent=2)+"\n"+chr(96)*3+"\n")
