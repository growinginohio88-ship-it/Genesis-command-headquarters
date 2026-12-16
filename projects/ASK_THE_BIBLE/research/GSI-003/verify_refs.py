import json,re,sys,zipfile,pathlib
d=json.loads((pathlib.Path(__file__).parent/"dataset.json").read_text())
with zipfile.ZipFile(sys.argv[1]) as z: raw=z.read("base/assets/index.html")
data=json.loads(re.search(rb'^const FULL_KJV_DATA = (.+);$',raw,re.M)[1])
assert sum(len(v) for b in data.values() for v in b.values())==31102
n=0
for topic in d["topics"]:
    for ref in topic["refs"]:
        book,loc=ref.rsplit(" ",1)
        chapter,verse=loc.split(":")
        assert data[book][chapter][verse],ref
        n+=1
print(f"Verified {n} curated reference links exist in original 31,102-verse KJV corpus; topical relevance requires human review.")
