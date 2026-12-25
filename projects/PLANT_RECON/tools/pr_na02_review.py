#!/usr/bin/env python3
"""PR-NA-02 human review tool. Local only (127.0.0.1). A person looks at each
proposed photo and records a decision; nothing is approved automatically.

  python pr_na02_review.py --store "G:/My Drive/Plant Recon - Private Photo Store" --reviewer "Name"

Opens http://127.0.0.1:8765 . Keys: A approve, W wrong species, N not a plant or
not this organism, Q poor quality, D duplicate, L licence/credit problem,
S skip, U undo last. Decisions are appended to <store>/review/review_decisions.csv
(one row per decision, newest row wins). Hazardous, lookalike and fungi photos are
flagged for a specialist and cannot be approved here.
"""
import hashlib
import argparse, csv, datetime, html, json, mimetypes, re, threading, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

REASONS={"approve":"approved","wrong":"wrong species","notplant":"not a plant / not this organism","quality":"poor quality",
         "duplicate":"duplicate","licence":"licence or credit problem","skip":"skipped"}
SPECIALIST=re.compile(r"Toxicodendron|Cicuta|Conium|Aconitum|Datura|Ricinus|Nerium|Heracleum|Amanita|Galerina|Lepiota|Gyromitra|Veratrum|Digitalis|Phytolacca|Atropa|Hippomane",re.I)
# Include the maintained safety registry rather than relying on the legacy name list alone.
HAZARD_REGISTRY = Path(__file__).resolve().parent.parent / "data" / "safety" / "na_hazards.json"
def specialist_names():
    data = json.loads(HAZARD_REGISTRY.read_text(encoding="utf-8"))
    genera = {t["name"].casefold() for t in data["taxa"] if t["rank"] == "genus"}
    species = {t["name"].casefold() for t in data["taxa"] if t["rank"] == "species"}
    for t in data["taxa"]:
        for lookalike in t.get("lookalikes", []):
            if lookalike.get("taxon_name"):
                species.add(lookalike["taxon_name"].casefold())
    return genera, species

def requires_specialist(name, source_group, policy):
    parts = name.strip().casefold().split()
    genera, species = policy
    return bool(not parts or SPECIALIST.search(name) or "fungi" in source_group.casefold()
                or parts[0] in genera or " ".join(parts[:2]) in species)

FIELDS=["photo_id","sha256","scientific_name","decision","reason","reviewer","reviewed_at","source_run","specialist_required"]

def derivative_records(src):
    records = {}
    report = src / "verified.jsonl"
    if not report.is_file():
        return records
    with report.open(encoding="utf-8") as stream:
        for line in stream:
            v = json.loads(line)
            if (v.get("status") == "original_verified_pending_review"
                    and v.get("stored") == "derivative"
                    and re.fullmatch("[a-f0-9]{64}", v.get("stored_sha256") or "")):
                key = tuple(str(v.get(k, "")) for k in ("sha256", "photo_id", "scientific_name", "source"))
                records.setdefault(key, set()).add(v["stored_sha256"])
    return records


def read_photo(item):
    try:
        return Path(item["file"]).read_bytes()
    except OSError:
        return b""


def verified_bytes(item):
    data = read_photo(item)
    if data and hashlib.sha256(data).hexdigest() == item["stored_sha256"]:
        return data
    return None


def load_items(store, invalid=None):
    if invalid is None:
        invalid = {}
    rejected = set()
    items=[]; seen=set(); policy=specialist_names()
    for man in sorted(store.glob("runs/*/*/stage3/proposed_manifest.csv")):
        src=man.parent.parent; run=src.parent.name
        records = derivative_records(src)
        originals={p.stem:p for p in (src/"originals").glob("*")} if (src/"originals").exists() else {}
        with man.open(encoding="utf-8",newline="") as f:
            for r in csv.DictReader(f):
                if r["sha256"] in seen or r["sha256"] not in originals: continue
                sha = r["sha256"]
                r["file"] = str(originals[sha])
                r["run"] = run + "/" + src.name
                key = tuple(r[k] for k in ("sha256", "photo_id", "scientific_name", "source"))
                proofs = records.get(key, set())
                data = read_photo(r)
                digest = hashlib.sha256(data).hexdigest()
                if not data or (digest != sha and proofs != {digest}):
                    rejected.add(sha)
                    continue
                r["stored_sha256"] = digest
                r["storage"] = "original" if digest == sha else "derivative"
                seen.add(sha)
                r["specialist_required"]="yes" if requires_specialist(r["scientific_name"], src.name, policy) else "no"
                items.append(r)
    invalid["checksum_mismatch_or_unreadable"] = len(rejected - seen)
    items.sort(key=lambda r:(r["scientific_name"],r["sha256"]))
    return items
def review_reason(item, decision):
    if decision == "approve" and item["storage"] == "derivative":
        return "approved derivative " + item["stored_sha256"]
    return REASONS[decision]


def applies(row, item):
    return (row.get("photo_id") == item["photo_id"]
            and row.get("source_run") == item["run"]
            and row.get("scientific_name") == item["scientific_name"]
            and (row.get("decision") != "approve"
                 or row.get("reason") == review_reason(item, "approve")))


def load_decisions(path):
    d={}
    if path.exists():
        with path.open(encoding="utf-8",newline="") as f:
            for r in csv.DictReader(f): d[r["sha256"]]=r
    return d

PAGE="""<!doctype html><meta charset=utf-8><title>Plant Recon photo review</title>
<style>body{font:15px system-ui;margin:0;background:#111;color:#eee}#w{display:flex;gap:16px;padding:12px}
img{max-height:82vh;max-width:62vw;object-fit:contain;background:#000}#m{flex:1}b{color:#9f9}.k{display:inline-block;margin:3px;padding:6px 10px;background:#333;border-radius:6px;cursor:pointer}
.warn{color:#fc6;font-weight:bold}#p{color:#aaa}a{color:#8cf}</style>
<div id=w><img id=i><div id=m><div id=p></div><h2 id=n></h2><div id=d></div><p id=s class=warn></p>
<div><span class=k onclick="go('approve')">A approve</span><span class=k onclick="go('wrong')">W wrong species</span><span class=k onclick="go('notplant')">N not a plant</span>
<span class=k onclick="go('quality')">Q poor quality</span><span class=k onclick="go('duplicate')">D duplicate</span><span class=k onclick="go('licence')">L licence problem</span>
<span class=k onclick="go('skip')">S skip</span><span class=k onclick="undo()">U undo</span></div>
<p>Approve only if the photo clearly shows a real, living example of the named species, and the credit and licence look right. When unsure, use W or skip.</p></div></div>
<script>
let cur=null;async function load(){let r=await fetch('/api/next');cur=await r.json();if(!cur.item){document.body.innerHTML='<h2 style=padding:20px>All photos reviewed. Thank you.</h2>';return}
let it=cur.item;document.getElementById('i').src='/img/'+it.sha256;document.getElementById('n').textContent=it.scientific_name;
document.getElementById('p').textContent=cur.done+' reviewed, '+cur.left+' left';
document.getElementById('d').innerHTML='Licence: <b>'+it.license+'</b><br>Credit: '+it.attribution_html+'<br>Organs: '+it.organs+'<br><a target=_blank rel=noopener href="'+it.source_safe+'">source page</a>';
document.getElementById('s').textContent=it.specialist_required=='yes'?'Specialist species: approval here is disabled (hazardous or lookalike).':''}
async function go(d){if(!cur||!cur.item)return;if(d=='approve'&&cur.item.specialist_required=='yes')return alert('Needs a specialist reviewer.');
let response=await fetch('/api/decide',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sha256:cur.item.sha256,decision:d})});if(!response.ok)return alert("Decision was not saved. Check the file and reload.");load()}
async function undo(){await fetch('/api/undo',{method:'POST'});load()}
document.onkeydown=e=>{const m={a:'approve',w:'wrong',n:'notplant',q:'quality',d:'duplicate',l:'licence',s:'skip'};const k=e.key.toLowerCase();if(m[k])go(m[k]);if(k=='u')undo()};load()
</script>"""

def make_handler(items,by_sha,dec_path,decisions,reviewer,lock,history):
    class H(BaseHTTPRequestHandler):
        def log_message(self,*a): pass
        def send(self,code,body,ctype="application/json"):
            b=body if isinstance(body,bytes) else body.encode(); self.send_response(code)
            self.send_header("Content-Type",ctype); self.send_header("Content-Length",str(len(b)))
            self.send_header("X-Content-Type-Options","nosniff"); self.send_header("Content-Security-Policy","default-src 'self'; img-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'")
            self.end_headers(); self.wfile.write(b)
        def local_only(self):
            host=(self.headers.get("Host") or "").split(":")[0]
            if host not in ("127.0.0.1","localhost"): self.send(403,"forbidden","text/plain"); return False
            return True
        def do_GET(self):
            if not self.local_only(): return
            path=urlsplit(self.path).path
            if path=="/": return self.send(200,PAGE,"text/html; charset=utf-8")
            if path=="/api/next":
                with lock:
                    left=[r for r in items if r["sha256"] not in decisions or decisions[r["sha256"]]["decision"]=="skip"]
                    nxt=next((r for r in left if r["sha256"] not in decisions),None) or (left[0] if left else None)
                    out={"done":sum(1 for r in items if r["sha256"] in decisions and decisions[r["sha256"]]["decision"]!="skip"),"left":len(left),"item":None}
                    if nxt:
                        src=nxt["source"] if nxt["source"].startswith("https://") else "about:blank"
                        out["item"]={k:nxt[k] for k in ("sha256","scientific_name","license","organs","specialist_required")}
                        out["item"].update(attribution_html=html.escape(nxt["attribution"]),source_safe=html.escape(src,quote=True))
                return self.send(200,json.dumps(out))
            m=re.fullmatch(r"/img/([0-9a-f]{64})",path)
            if m and m.group(1) in by_sha:
                item = by_sha[m.group(1)]
                data = verified_bytes(item)
                if data is None: return self.send(409, "changed image", "text/plain")
                return self.send(200, data, mimetypes.guess_type(item["file"])[0] or "image/jpeg")
            self.send(404,"not found","text/plain")
        def do_POST(self):
            if not self.local_only(): return
            if self.headers.get("Origin") not in (None,"http://127.0.0.1:%d"%self.server.server_port,"http://localhost:%d"%self.server.server_port):
                return self.send(403,"forbidden","text/plain")
            path=urlsplit(self.path).path
            if path=="/api/decide":
                body=json.loads(self.rfile.read(min(int(self.headers.get("Content-Length",0)),4096)) or b"{}")
                sha=body.get("sha256",""); d=body.get("decision","")
                if sha not in by_sha or d not in REASONS: return self.send(400,'{"error":"bad request"}')
                it=by_sha[sha]
                if d=="approve" and it["specialist_required"]=="yes": return self.send(409,'{"error":"specialist required"}')
                if d=="approve" and verified_bytes(it) is None: return self.send(409,'{"error":"changed image"}')
                row={"photo_id":it["photo_id"],"sha256":sha,"scientific_name":it["scientific_name"],"decision":d,"reason":review_reason(it,d),"reviewer":reviewer,
                     "reviewed_at":datetime.datetime.now(datetime.timezone.utc).isoformat(),"source_run":it["run"],"specialist_required":it["specialist_required"]}
                with lock:
                    new=not dec_path.exists()
                    with dec_path.open("a",newline="",encoding="utf-8") as f:
                        w=csv.DictWriter(f,fieldnames=FIELDS)
                        if new: w.writeheader()
                        w.writerow(row)
                    history.append((sha,decisions.get(sha))); decisions[sha]=row
                return self.send(200,'{"ok":true}')
            if path=="/api/undo":
                with lock:
                    if history:
                        sha,prev=history.pop()
                        if prev: decisions[sha]=prev
                        else: decisions.pop(sha,None)
                        undo={"photo_id":by_sha[sha]["photo_id"],"sha256":sha,"scientific_name":by_sha[sha]["scientific_name"],"decision":"undone",
                              "reason":"undo","reviewer":reviewer,"reviewed_at":datetime.datetime.now(datetime.timezone.utc).isoformat(),
                              "source_run":by_sha[sha]["run"],"specialist_required":by_sha[sha]["specialist_required"]}
                        with dec_path.open("a",newline="",encoding="utf-8") as f: csv.DictWriter(f,fieldnames=FIELDS).writerow(undo)
                        if prev:
                            with dec_path.open("a",newline="",encoding="utf-8") as f: csv.DictWriter(f,fieldnames=FIELDS).writerow(prev)
                return self.send(200,'{"ok":true}')
            self.send(404,"not found","text/plain")
    return H

def main():
    p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--store",type=Path,required=True); p.add_argument("--reviewer",required=True); p.add_argument("--port",type=int,default=8765)
    a=p.parse_args()
    invalid = {}
    items=load_items(a.store, invalid); by_sha={r["sha256"]:r for r in items}
    print("Held out of review:",invalid)
    (a.store/"review").mkdir(exist_ok=True); dec=a.store/"review"/"review_decisions.csv"
    decisions={k:v for k,v in load_decisions(dec).items() if v["decision"]!="undone" and k in by_sha and applies(v,by_sha[k])}
    srv=ThreadingHTTPServer(("127.0.0.1",a.port),make_handler(items,by_sha,dec,decisions,a.reviewer.strip()[:80],threading.Lock(),[]))
    print(f"{len(items)} photos to review; {len(decisions)} already decided. Open http://127.0.0.1:{a.port}  (Ctrl+C to stop)")
    webbrowser.open(f"http://127.0.0.1:{a.port}"); srv.serve_forever()
if __name__=="__main__": main()
