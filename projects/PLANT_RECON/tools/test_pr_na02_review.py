import hashlib
import csv, http.client, io, json, tempfile, threading, unittest
from pathlib import Path
from http.server import ThreadingHTTPServer
from PIL import Image
import pr_na02_review as rv

def store_with(rows):
    s=Path(tempfile.mkdtemp()); src=s/"runs"/"r1"/"gbif"; (src/"stage3").mkdir(parents=True); (src/"originals").mkdir()
    with (src/"stage3"/"proposed_manifest.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=["photo_id","scientific_name","license","attribution","observer_candidate","source","sha256","dhash","specimen_type","organs","proposed_split","training_approved"]); w.writeheader()
        for pid,name,sha in rows:
            w.writerow({"photo_id":pid,"scientific_name":name,"license":"CC0-1.0","attribution":"<b>x</b>","observer_candidate":"x","source":"javascript:alert(1)","sha256":sha,"dhash":"0"*16,
                        "specimen_type":"live_unconfirmed","organs":"leaf","proposed_split":"train","training_approved":"false"})
            b=io.BytesIO(); Image.new("RGB",(10,10),color=(ord(pid[-1]),0,0)).save(b,"JPEG")
            (src/"originals"/(sha+".jpg")).write_bytes(b.getvalue())
            with (src/"verified.jsonl").open("a",encoding="utf-8") as log:
                log.write(json.dumps(dict(photo_id=pid, scientific_name=name, sha256=sha,
                    source="javascript:alert(1)", status="original_verified_pending_review",
                    stored="derivative", stored_sha256=hashlib.sha256(b.getvalue()).hexdigest()))+"\n")
    return s
class Review(unittest.TestCase):
    def setUp(self):
        self.s=store_with([("p1","Quercus alba","a"*64),("p2","Toxicodendron radicans","b"*64)])
        items=rv.load_items(self.s); by={r["sha256"]:r for r in items}; (self.s/"review").mkdir()
        self.dec=self.s/"review"/"review_decisions.csv"
        self.srv=ThreadingHTTPServer(("127.0.0.1",0),rv.make_handler(items,by,self.dec,{},"Tester",threading.Lock(),[]))
        self.port=self.srv.server_port; threading.Thread(target=self.srv.serve_forever,daemon=True).start()
    def tearDown(self): self.srv.shutdown(); self.srv.server_close()
    def req(self,method,path,body=None,host=None,origin=None):
        c=http.client.HTTPConnection("127.0.0.1",self.port); h={"Host":host or f"127.0.0.1:{self.port}"}
        if body is not None: h["Content-Type"]="application/json"
        if origin: h["Origin"]=origin
        c.request(method,path,json.dumps(body) if body is not None else None,h); r=c.getresponse(); return r.status,r.read()
    def test_unbound_proof_and_changed_bytes_are_held(self):
        src=self.s/"runs"/"r1"/"gbif"
        proof=src/"verified.jsonl"
        proof.write_text(proof.read_text().replace("Quercus alba","Other name"))
        self.assertEqual(len(rv.load_items(self.s)),1)
        (src/"originals"/("a"*64+".jpg")).write_bytes(b"changed")
        self.assertEqual(self.req("GET","/img/"+"a"*64)[0],409)
        self.assertEqual(self.req("POST","/api/decide",{"sha256":"a"*64,"decision":"approve"})[0],409)
        self.assertFalse(self.dec.exists())

    def test_conflicting_proofs_are_held(self):
        log=self.s/"runs"/"r1"/"gbif"/"verified.jsonl"
        row=json.loads(log.read_text().splitlines()[0])
        row["stored_sha256"]="0"*64
        with log.open("a") as f: f.write(json.dumps(row)+"\n")
        self.assertEqual(len(rv.load_items(self.s)),1)

    def test_flow_and_csv(self):
        st,b=self.req("GET","/api/next"); it=json.loads(b)["item"]
        self.assertEqual(it["scientific_name"],"Quercus alba"); self.assertNotIn("<b>",it["attribution_html"]); self.assertEqual(it["source_safe"],"about:blank")
        self.assertEqual(self.req("POST","/api/decide",{"sha256":"a"*64,"decision":"approve"})[0],200)
        with self.dec.open(encoding="utf-8") as f: rows=list(csv.DictReader(f))
        item=rv.load_items(self.s)[0]
        self.assertTrue(rv.applies(rows[0],item))
        self.assertFalse(rv.applies(rows[0],dict(item,stored_sha256="0"*64)))
        self.assertEqual((rows[0]["decision"],rows[0]["reviewer"]),("approve","Tester"))
    def test_specialist_cannot_be_approved(self):
        self.assertEqual(self.req("POST","/api/decide",{"sha256":"b"*64,"decision":"approve"})[0],409)
        self.assertEqual(self.req("POST","/api/decide",{"sha256":"b"*64,"decision":"wrong"})[0],200)
    def test_dns_rebinding_and_cross_origin_refused(self):
        self.assertEqual(self.req("GET","/api/next",host="evil.example")[0],403)
        self.assertEqual(self.req("POST","/api/decide",{"sha256":"a"*64,"decision":"approve"},origin="https://evil.example")[0],403)
    def test_unknown_image_and_bad_decision(self):
        self.assertEqual(self.req("GET","/img/"+"c"*64)[0],404); self.assertEqual(self.req("GET","/img/../../x")[0],404)
        self.assertEqual(self.req("POST","/api/decide",{"sha256":"a"*64,"decision":"ship_it"})[0],400)
class SpecialistPolicy(unittest.TestCase):
    def test_registry_expands_specialist_coverage(self):
        policy = rv.specialist_names()
        for name in ("Kalmia latifolia", "Daucus carota", "Pastinaca sativa", "Taxus canadensis"):
            self.assertTrue(rv.requires_specialist(name, "gbif", policy), name)
        self.assertFalse(rv.requires_specialist("Quercus alba", "gbif", policy))
        self.assertTrue(rv.requires_specialist("Unlisted fungus", "fungi", policy))
if __name__=="__main__": unittest.main()
