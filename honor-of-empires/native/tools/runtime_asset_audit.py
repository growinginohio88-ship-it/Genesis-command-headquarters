"""Read-only runtime/source audit. Static misses are NOT permission to delete."""
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
import re

MEDIA={".webp",".png",".jpg",".jpeg",".gif",".svg",".mp4",".webm",".ogg",".wav",".bin",".woff",".woff2"}
TEXT={".js",".mjs",".html",".css",".json"}
def files(root):
    return sorted(p for p in root.rglob("*") if p.is_file())
def digest(p):
    h=sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda:f.read(1024*1024),b""):h.update(chunk)
    return h.hexdigest()
def inventory(source,staged):
    src=files(source); dst=files(staged)
    source_names={p.relative_to(source).as_posix():p for p in src}
    staged_names={p.relative_to(staged).as_posix():p for p in dst}
    groups=defaultdict(list); extensions=defaultdict(lambda:{"files":0,"bytes":0})
    for name,p in source_names.items():
        if p.suffix.lower() in MEDIA:groups[digest(p)].append(name)
    for p in dst:
        k=p.suffix.lower() or "(none)"
        extensions[k]["files"]+=1;extensions[k]["bytes"]+=p.stat().st_size
    duplicates=[{"paths":v,"bytes_each":source_names[v[0]].stat().st_size}
                for v in groups.values() if len(v)>1]
    duplicates.sort(key=lambda x:-(len(x["paths"])-1)*x["bytes_each"])
    excluded=[{"path":n,"bytes":p.stat().st_size}
              for n,p in source_names.items() if n not in staged_names]
    # Runtime manifests, template strings, era/culture selectors, saved IDs and
    # canvas atlases can use files without mentioning a literal filename.
    # Token matches are only triage hints, never a reachability proof.
    corpus="\n".join(p.read_text(encoding="utf8",errors="replace") for p in src
                     if p.suffix.lower() in TEXT)
    tokens=set(re.findall(r"[A-Za-z0-9_-]+(?:\.[A-Za-z0-9]+)?",corpus))
    hints=[]
    for n,p in source_names.items():
        if n not in staged_names or p.suffix.lower() not in MEDIA|{".js",".mjs"}:continue
        if p.name not in tokens and p.stem not in tokens:
            hints.append({"path":n,"bytes":p.stat().st_size})
    hints.sort(key=lambda x:-x["bytes"])
    return {"source_bytes":sum(p.stat().st_size for p in src),
            "staged_bytes":sum(p.stat().st_size for p in dst),
            "source_files":len(src),"staged_files":len(dst),
            "excluded_source_files":excluded,
            "excluded_source_bytes":sum(x["bytes"] for x in excluded),
            "staged_extensions":dict(extensions),"exact_duplicate_groups":duplicates,
            "duplicate_bytes_not_necessarily_reclaimable":sum((len(x["paths"])-1)*x["bytes_each"] for x in duplicates),
            "static_reference_hint_count":len(hints),
            "largest_static_reference_hints":hints[:100],
            "warning":"Static filename/stem misses are not unused-file proof. Dynamic paths, save compatibility and runtime coverage require review."}
