from pathlib import Path
import base64, hashlib, re, json, collections
root=Path(".")
prefix="honor-of-empires/web/src/assets/phase102/"
batches=sorted(Path(".phase102-transfer").glob("batch-*.txt"))
assert len(batches)==19, len(batches)
files={}
for batch in batches:
    for rec in re.split(r"^FILE ",batch.read_text(),flags=re.M)[1:]:
        header,*lines=rec.splitlines()
        path,size,expected=header.split()
        assert path.startswith(prefix) and re.fullmatch(r"[a-zA-Z0-9_./-]+\.webp",path) and ".." not in Path(path).parts,path
        assert path not in files,path
        data=base64.b64decode("".join(lines),validate=True)
        assert len(data)==int(size),path
        assert data[:4]==b"RIFF" and data[8:12]==b"WEBP",path
        assert hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()==expected,path
        files[path]=data
    print("Verified",batch,len(files),"files")
assert len(files)==604
assert sum(map(len,files.values()))==7500044
digest=hashlib.sha256("".join(p+" "+hashlib.sha256(files[p]).hexdigest()+"\n" for p in sorted(files)).encode()).hexdigest()
assert digest=="1bc1ff8d294255ae3049bdf2adbd2f2f7d77fec545ba1e0f9cdceb0d0412db9a",digest
for path,data in files.items():
    p=root/path
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_bytes(data)
index=root/"honor-of-empires/web/src/ui/phase102_asset_index.js"
index.write_text("// Verified original Work Order A production assets.\nexport const phase102Assets = new Set("+json.dumps(sorted(p[len(prefix):] for p in files),separators=(",",":"))+");\n")
print("All 604 files and source inventory verified against independent archive digest",digest)
