"""CEO Edition: independent local company records and read-only synchronization."""
from datetime import date, datetime, timezone
from urllib.parse import urlsplit
import re
import uuid
from time import time
from email.utils import parsedate_to_datetime
import requests
from watch_rules import STAGES, migrate_stages

REPO="growinginohio88-ship-it/Genesis-command-headquarters"
HQ="https://github.com/"+REPO
STATUSES=["Ready","In progress","Review","Blocked","Approved"]
PRIORITIES=["Critical","High","Normal","Low"]
CATEGORIES=["Code","Art","Content","Testing","Publishing","Business"]
PHASE_NAMES=STAGES
PROJECT_TYPES={"Genesis HQ":"Business","Genesis Command":"Internal","Honor of Empires":"Game",
"Retail Baron":"Game","Gold Baron":"Game","The California Trail: 1849":"Game","Ask the Bible (KJV)":"App",
"Harvest Ready":"App","Plant Recon":"App","Genesis Cultivator":"Media"}
SOURCE_PATHS={"Honor of Empires":"honor-of-empires","Ask the Bible (KJV)":"projects/ASK_THE_BIBLE",
"Harvest Ready":"projects/HARVEST_READY","Retail Baron":"projects/RETAIL_BARON",
"Genesis Command":"projects/GENESIS_COMMAND","Genesis HQ":"projects/GENESIS_ENTERTAINMENT"}
def stamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")
def setup(state):
    migrate_stages(state)
    state["projects"].setdefault("Genesis Command",{"phase":1,"agents":[],"messages":[],"brief":""})
    company=state.setdefault("company",{})
    company.setdefault("tasks",[])
    company.setdefault("repo",REPO)
    company.setdefault("sync",{})
    company.setdefault("drive_root","")
    company.setdefault("auto_sync",True)
    company.setdefault("briefing",{})
    company.setdefault("rate_guard",{})
    for name,p in state["projects"].items():
        p.setdefault("company",{})
        cfg=p["company"]
        cfg.setdefault("type",PROJECT_TYPES.get(name,"Other"))
        cfg.setdefault("status","Not reviewed")
        cfg.setdefault("lead","")
        cfg.setdefault("members",[])
        cfg.setdefault("next","")
        cfg.setdefault("github",HQ+"/tree/main/"+SOURCE_PATHS[name] if name in SOURCE_PATHS else HQ)
        cfg.setdefault("drive","")
        cfg.setdefault("build","")
        cfg.setdefault("milestones",[])
    return company
def new_task(project,title,category="Code",priority="Normal"):
    return {"id":uuid.uuid4().hex,"title":title,"project":project,"category":category,
            "priority":priority,"status":"Ready","owner":"","due":"","notes":"","evidence":"",
            "updated":stamp()}
def progress(project):
    ms=project.get("company",{}).get("milestones",[])
    return (sum(bool(m.get("done")) for m in ms),len(ms))
def due_state(task):
    due=task.get("due","")
    if due and task["status"]!="Approved":
        try:
            if date.fromisoformat(due)<date.today():return "Overdue"
        except ValueError:pass
    return ""
def priority_tasks(tasks):
    return sorted((t for t in tasks if t["status"]!="Approved"),
      key=lambda t:(PRIORITIES.index(t["priority"]) if t["priority"] in PRIORITIES else 9,
                    not bool(due_state(t)),t.get("due") or "9999",t["title"].casefold()))
def valid_link(url):
    if not url:return True
    p=urlsplit(url)
    return p.scheme=="https" and bool(p.hostname) and not p.username and not p.password
def folder_id(value):
    value=value.strip()
    if value.startswith("https://"):
        u=urlsplit(value)
        if u.hostname!="drive.google.com":raise ValueError("Use a Google Drive folder link.")
        value=u.path.rstrip("/").split("/")[-1]
    if not re.fullmatch(r"[A-Za-z0-9_-]{10,200}",value):
        raise ValueError("Enter a Google Drive folder link or folder ID.")
    return value
class SyncError(RuntimeError):
    def __init__(self,message,until=0):
        super().__init__(message);self.until=until

def cooldown(headers,status,now=None):
    now=time() if now is None else now
    until=0
    try:
        raw=headers.get("Retry-After","")
        if raw:
            try:until=max(until,now+float(raw))
            except ValueError:until=max(until,parsedate_to_datetime(raw).timestamp())
    except (ValueError,TypeError,OverflowError):pass
    try:
        if int(headers.get("X-RateLimit-Remaining","999"))<=5:
            until=max(until,float(headers.get("X-RateLimit-Reset",now+3600)))
    except (ValueError,TypeError):pass
    if status in (403,429):until=max(until,now+900)
    if status==401:until=max(until,now+1800)
    if status>=500:until=max(until,now+300)
    return until

def get_json(url,headers=None,params=None,meta=None):
    try:response=requests.get(url,headers=headers or {},params=params,timeout=(8,20),allow_redirects=False)
    except requests.RequestException as e:raise SyncError("Network unavailable; cached data retained.",time()+300) from e
    until=cooldown(response.headers,response.status_code)
    if meta is not None:meta["cooldown"]=max(meta.get("cooldown",0),until)
    if response.status_code!=200:
        raise SyncError("HTTP "+str(response.status_code)+" — check access, credentials or rate limits.",until)
    return response.json()
def github_snapshot(repo,token="",builds_only=False,stop=None):
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+",repo):raise ValueError("Use owner/repository.")
    h={"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"}
    if token:h["Authorization"]="Bearer "+token
    base="https://api.github.com/repos/"+repo
    result={"time":stamp(),"sections":{},"errors":{},"section_times":{}}
    for key,path,params in [("commits","/commits",{"per_page":12}),("pulls","/pulls",{"state":"open","per_page":20}),
        ("issues","/issues",{"state":"open","per_page":30}),("builds","/actions/runs",{"per_page":20})]:
        if builds_only and key!="builds":continue
        if stop is not None and stop.is_set():break
        try:
            data=get_json(base+path,h,params,meta=result)
            if key=="commits":
                items=[{"title":x["commit"]["message"].split("\n")[0],"url":x["html_url"],"detail":x["commit"]["author"]["date"][:10]} for x in data]
            elif key=="builds":
                items=[{"title":x["name"],"url":x["html_url"],"detail":x.get("conclusion") or x["status"]} for x in data["workflow_runs"]]
            else:
                items=[{"title":x["title"],"url":x["html_url"],"detail":"#"+str(x["number"])} for x in data if key!="issues" or "pull_request" not in x]
            result["sections"][key]=items
            result["section_times"][key]=stamp()
        except Exception as exc:
            result["errors"][key]=str(exc) if isinstance(exc,RuntimeError) else "Network or response error."
            result["cooldown"]=max(result.get("cooldown",0),getattr(exc,"until",0) or time()+300)
        if result.get("cooldown",0)>time():break
    return result
def drive_snapshot(root,token,stop=None):
    if not token:raise ValueError("Drive metadata access token required. Browser links work without one.")
    fid=folder_id(root)
    if stop is not None and stop.is_set():return {"cancelled":True}
    meta={}
    data=get_json("https://www.googleapis.com/drive/v3/files",{"Authorization":"Bearer "+token},
       {"q":"'"+fid+"' in parents and trashed=false","fields":"nextPageToken,files(id,name,mimeType,modifiedTime,webViewLink)","page_size":100,
        "orderBy":"modifiedTime desc"},meta=meta)
    return {"time":stamp(),"cooldown":meta.get("cooldown",0),"more":bool(data.get("nextPageToken")),"items":[
      {"title":f["name"],"url":f.get("webViewLink") or ("https://drive.google.com/open?id="+f["id"]),
       "detail":f.get("modifiedTime","")[:10]} for f in data.get("files",[])]}
def handoff(task,project):
    c=project["company"]
    return "\n".join(["# CEO WORK ORDER",task["title"],"Project: "+task["project"],"Assigned to: "+(task["owner"] or "Unassigned"),
     "Priority: "+task["priority"],"Category: "+task["category"],"Due: "+(task["due"] or "Not set"),
     "## Scope / notes",task["notes"] or "Confirm scope with CEO.","## Project context",project.get("brief",""),
     "Next gate: "+c["next"],"Source: "+c["github"],"Drive: "+c["drive"],
     "## Delivery requirements","Preserve approved layout and assets. Report exact changes, tests, evidence and remaining blockers. Do not claim completion without evidence. CEO approval is required before release."])

def import_drive_links(state, payload):
    """Import only known project folder URLs. Never import credentials or overwrite existing links."""
    if not isinstance(payload,dict) or payload.get("schema")!=1 or not isinstance(payload.get("folders"),dict):
        raise ValueError("Invalid Genesis Drive links file.")
    root=payload.get("root","")
    clean_root="https://drive.google.com/drive/folders/"+folder_id(root) if root else ""
    clean={}
    for name,url in payload["folders"].items():
        if name in state["projects"]:
            clean[name]="https://drive.google.com/drive/folders/"+folder_id(url)
    company=setup(state)
    if clean_root and not company["drive_root"]:company["drive_root"]=clean_root
    count=0
    for name,url in clean.items():
        c=state["projects"][name]["company"]
        if not c["drive"]:c["drive"]=url;count+=1
    return count


def merge_snapshot(previous,new):
    """Keep last known data if a refresh fails; record every attempt separately."""
    if new.get("cancelled"):return previous
    result=dict(previous)
    result["attempt"]=new.get("time",stamp())
    if "error" in new:
        result["error"]=new["error"]
        return result
    result.pop("error",None)
    if "sections" in new:
        result["sections"]={**previous.get("sections",{}),**new["sections"]}
        result["section_times"]={**previous.get("section_times",{}),**new.get("section_times",{})}
        errors=dict(previous.get("errors",{}))
        for key in new["sections"]:errors.pop(key,None)
        errors.update(new.get("errors",{}))
        result["errors"]=errors
        if new["sections"]:result["time"]=new["time"]
    else:
        result.update(new)
    return result

def active_builds(snapshot):
    return any(item["detail"] in ("in_progress","queued","pending","requested","waiting")
        for item in snapshot.get("sections",{}).get("builds",[]))

def make_briefing(state,now):
    company=state["company"]
    tasks=priority_tasks(company["tasks"])
    github=company["sync"].get("github",{})
    drive=company["sync"].get("drive",{})
    builds=github.get("sections",{}).get("builds",[])
    failures=[b for b in builds if b["detail"]=="failure"]
    return {"date":now.date().isoformat(),"generated":now.isoformat(timespec="minutes"),
        "open":len(tasks),"review":sum(t["status"]=="Review" for t in tasks),
        "blocked":sum(t["status"]=="Blocked" for t in tasks),
        "overdue":sum(bool(due_state(t)) for t in tasks),
        "priorities":[{"title":t["title"],"project":t["project"],"priority":t["priority"]} for t in tasks[:5]],
        "builds":builds[:5],"recent_failures":len(failures),
        "github_time":github.get("time","Not synced"),
        "drive_time":drive.get("time","Not synced"),
        "github_warning":bool(github.get("error") or github.get("errors") or not github.get("time")),
        "drive_warning":bool(drive.get("error") or not drive.get("time")),
        "projects":[{"name":name,"phase":PHASE_NAMES[p["phase"]],"next":p["company"]["next"]} for name,p in state["projects"].items()]}
