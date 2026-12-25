import json, tempfile, unittest
from pathlib import Path
import pr_na02_stage3 as s

def cand(pid,author,title="File:A.jpg",cats=()):
    return {"photo_id":pid,"scientific_name":"Quercus alba","license":"CC-BY-4.0","attribution":author,
            "observer_candidate":author,"source":"https://commons.wikimedia.org/x"+pid,
            "evidence":{"title":title,"categories":[{"title":c} for c in cats],"imageinfo":[{"extmetadata":{}}]}}
def ver(pid,sha,dh,status="original_verified_pending_review"):
    return {"photo_id":pid,"status":status,"sha256":sha,"dhash":dh,"reason":"x"}

class Stage3(unittest.TestCase):
    def go(self,cands,vers):
        d=Path(tempfile.mkdtemp())
        (d/"c.jsonl").write_text("\n".join(json.dumps(c) for c in cands))
        (d/"v.jsonl").write_text("\n".join(json.dumps(v) for v in vers))
        cov,q=s.run(d/"c.jsonl",d/"v.jsonl",d/"out",seed="t")
        return d,cov,{x["photo_id"]:x["reason"] for x in q}
    def test_herbarium_and_drawing_quarantined(self):
        d,cov,q=self.go([cand("1","A"),cand("2","B",cats=["Category:Herbarium specimens of Quercus"]),cand("3","C",title="File:Quercus drawing.png")],
                        [ver("1","a"*64,"0"*16),ver("2","b"*64,"f"*16),ver("3","c"*64,"ff00ff00ff00ff00")])
        self.assertNotIn("2",q); self.assertEqual(q["3"],"not_a_photo_of_organism"); self.assertNotIn("1",q)
        herb=(d/"out"/"herbarium_manifest.csv").read_text().splitlines()
        self.assertEqual(len(herb),2); self.assertTrue(herb[1].startswith("2,"))
    def test_gbif_preserved_specimen_routed_to_herbarium(self):
        c=cand("9","A"); c["specimen_hint"]="PRESERVED_SPECIMEN"
        d,cov,q=self.go([c],[ver("9","9"*64,"0"*16)])
        self.assertEqual(len((d/"out"/"herbarium_manifest.csv").read_text().splitlines()),2)
        self.assertEqual(json.loads((d/"out"/"coverage.json").read_text())["herbarium_images"],1)
    def test_near_duplicate_removed(self):
        d,cov,q=self.go([cand("1","A"),cand("2","B")],[ver("1","a"*64,"0000000000000000"),ver("2","b"*64,"0000000000000003")])
        self.assertEqual(len([r for r in q.values() if r.startswith("duplicate_of")]),1)
    def test_author_never_spans_splits_and_nothing_approved(self):
        cs=[cand(str(i),"SameAuthor" if i<8 else f"Other{i}") for i in range(12)]
        vs=[ver(str(i),f"{i:064x}",f"{(1<<(i*5))&(2**64-1):016x}") for i in range(12)]
        d,cov,q=self.go(cs,vs)
        rows=(d/"out"/"proposed_manifest.csv").read_text().splitlines()[1:]
        same={r.split(",")[0]:r for r in rows if "SameAuthor" in r}
        splits={r.split(",")[-2] for r in same.values()}
        self.assertEqual(len(splits),1)
        self.assertTrue(all(r.endswith("false") for r in rows))
        self.assertEqual(json.loads((d/"out"/"coverage.json").read_text())["images_approved"],0)
    def test_failed_verification_is_quarantined_not_dropped(self):
        d,cov,q=self.go([cand("1","A")],[ver("1","","",status="hold")])
        self.assertTrue(q["1"].startswith("hold"))
if __name__=="__main__": unittest.main()