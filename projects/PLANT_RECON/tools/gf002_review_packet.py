#!/usr/bin/env python3
"""Produce a portable visual-review packet from the actual audited pending corpus.
Thumbnails are navigation aids, not sufficient for expert review of ambiguous specimens.
No approval is created, and original attribution and checksums are preserved."""
import argparse,csv,hashlib,html,json,pathlib,sys
from collections import Counter
from PIL import Image,ImageOps
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import read_csv,write_csv
from gf002_review_tier import EVIDENCE_FIELDS
REVIEW_FIELDS=("canonical_id","specimen_group","organ","region","habitat","season","difficulty","reviewer","review_date",
 "rights_approved","visual_label_verified","taxon_verified","license_version_verified","quality_notes","review_tier","review")+EVIDENCE_FIELDS
def build(root,index,out):
    if out.exists():raise ValueError("output must be new")
    out.mkdir(parents=True);(out/"thumbs").mkdir()
    rows=read_csv(index)
    if not rows:raise ValueError("empty review queue")
    rows.sort(key=lambda r:(r["scientific_name"],r["split"],r["observation_id"]))
    ids=set();manifest=[];cards=[];source_registry={}
    for row in rows:
        oid=row["observation_id"];digest=row["sha256"]
        if oid in ids or row["review"]!="pending":raise ValueError("duplicate or unexpectedly approved row")
        ids.add(oid)
        source_manifest=(root/row["source_manifest"]).resolve()
        if not source_manifest.is_relative_to(root.resolve()) or not source_manifest.is_file():raise ValueError("invalid manifest")
        raw_path=(source_manifest.parent/row["path"]).resolve()
        if not raw_path.is_relative_to(source_manifest.parent) or hashlib.sha256(raw_path.read_bytes()).hexdigest()!=digest:raise ValueError("image checksum mismatch")
        with Image.open(raw_path) as image:
            im=ImageOps.exif_transpose(image).convert("RGB");im.thumbnail((320,320))
            im.save(out/"thumbs"/(digest+".jpg"),"JPEG",quality=82)
        merged=dict(row)
        for key in REVIEW_FIELDS:merged.setdefault(key,"")
        merged["review"]="pending";manifest.append(merged)
        e=lambda x:html.escape(str(x),quote=True)
        cards.append('<article><img loading="lazy" src="thumbs/'+e(digest)+'.jpg" alt="Pending photo">'
            '<p><strong>'+e(row["scientific_name"])+'</strong> · '+e(row["split"])+'</p><p>ID '+e(oid)+' · '+e(row["kind"])
            +'</p><p>'+e(row["license"])+' · '+e(row["attribution"])+'</p><p><a href="'+e(row["source"])+'">Original source</a> · '
            +'<a href="'+e(row.get("photo_url",""))+'">Photo</a></p><small>'+e(digest[:16])+'</small></article>')
        host=row["source"].split("/")[2] if row["source"].startswith("https://") else "unresolved"
        key=(host,row["license"])
        source_registry.setdefault(key,dict(source_host=host,license=row["license"],source_example=row["source"],
            allowed_use="pending individual rights review",count=0))
        source_registry[key]["count"]+=1
    keys=sorted({k for r in manifest for k in r})
    write_csv(out/"review_decisions.csv",manifest,keys)
    write_csv(out/"source_registry.csv",list(source_registry.values()),list(next(iter(source_registry.values()))))
    pages=[]
    for start in range(0,len(cards),100):
        name=f"page-{start//100+1:03d}.html";pages.append(name)
        (out/name).write_text('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>Plant Recon pending review</title><style>body{font:16px system-ui;background:#faf8f2;color:#183c2c;margin:20px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}article{padding:12px;border:1px solid #b8c6bd;border-radius:8px;overflow-wrap:anywhere}img{width:100%;height:220px;object-fit:contain;background:#eee}p{margin:5px 0}a{color:#174c36}</style>'
            '<h1>Plant Recon — pending photo review</h1><p>Compare the original source and full-resolution image. Record explicit review decisions in review_decisions.csv. Never approve an ambiguous or hazardous label without the required qualified reviewer.</p><p><a href="index.html">All pages</a></p><main>'+''.join(cards[start:start+100])+'</main>',encoding="utf-8")
    (out/"index.html").write_text('<!doctype html><meta charset="utf-8"><h1>Plant Recon GF-002 review packet</h1><p>'+str(len(rows))
        +' pending actual photos. No approvals. Review full-resolution original and label evidence before changing review fields.</p><ul>'
        +''.join('<li><a href="'+p+'">'+p+'</a></li>' for p in pages)+'</ul>',encoding="utf-8")
    report={"pending_photos":len(rows),"approved":0,"pages":len(pages),"by_kind":dict(Counter(r["kind"] for r in rows)),
        "index_sha256":hashlib.sha256(index.read_bytes()).hexdigest(),"decisions_sha256":hashlib.sha256((out/"review_decisions.csv").read_bytes()).hexdigest()}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--root",type=pathlib.Path,required=True);p.add_argument("--index",type=pathlib.Path,required=True)
    p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args();build(a.root,a.index,a.out)
