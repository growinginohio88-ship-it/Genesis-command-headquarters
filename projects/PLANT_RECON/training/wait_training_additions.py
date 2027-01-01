#!/usr/bin/env python3
"""Wait for the already-running screen/plant preparation artifact, without rerunning it."""
import json,os,time,urllib.request
BASE="https://api.github.com/repos/growinginohio88-ship-it/Genesis-command-headquarters/actions/runs/53075244045"
def get(path):
    request=urllib.request.Request(BASE+path,headers={"Authorization":"Bearer "+os.environ["GH_TOKEN"],"Accept":"application/vnd.github+json","User-Agent":"PlantRecon-Training-Supplement"})
    with urllib.request.urlopen(request,timeout=25) as response:return json.load(response)
def main():
    deadline=time.monotonic()+7200
    while time.monotonic()<deadline:
        artifacts=get("/artifacts?per_page=100").get("artifacts",[])
        if any(x["name"]=="plant-recon-expanded-training-additions" and not x["expired"] for x in artifacts):
            print("Original training additions are ready",flush=True);return
        jobs=get("/jobs").get("jobs",[])
        prep=next((j for j in jobs if j["name"]=="prepare"),None)
        if prep and prep["status"]=="completed" and prep["conclusion"]!="success":
            raise SystemExit("Original preparation finished without its required artifact; inspect run 53075244045.")
        print("Waiting for original screen/plant features; no duplicate feature run started",flush=True)
        time.sleep(60)
    raise SystemExit("Original additions were not ready within the two-hour wait bound")
if __name__=="__main__":main()
