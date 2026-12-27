"""CEO-approved status scale and organization rules, shared across views."""
STAGES=["Set up","Prototype","Beta","Alpha","Closed-Testing","Production"]
RED="#d53942"
ORANGE="#d97716"
YELLOW="#b28a00"
GREEN="#18834f"
NEUTRAL="#64748b"
ORDER_COLORS={"Ready":RED,"In progress":ORANGE,"Review":YELLOW,"Blocked":RED,"Approved":GREEN}
STATUS_COLORS={"Not reviewed":RED,"Active":ORANGE,"Testing":YELLOW,"Awaiting approval":YELLOW,"Blocked":RED,"Live":GREEN,"On hold":RED}
STAGE_COLORS=dict(zip(STAGES,[RED,ORANGE,ORANGE,YELLOW,YELLOW,GREEN]))
LEGACY_PHASES=["Concept","Design","Prototype","Production","QA / Polish","Launch"]
LEGACY_MAP={"Concept":"Set up","Design":"Set up","Pre-beta":"Prototype","Early access":"Closed-Testing","Release candidate":"Closed-Testing","Live":"Production","QA / Polish":"Alpha","Launch":"Production","Not reviewed":None,"On hold":None}
BOARD="Full Executive Board"
CEO="Mark / CEO"

def percent_color(value):
    if value is None:return NEUTRAL
    return RED if value<25 else ORANGE if value<50 else YELLOW if value<75 else GREEN

def usage_color(value):
    # Usage consumed: green at low load, red near the allowance limit.
    if value is None:return NEUTRAL
    return GREEN if value<25 else YELLOW if value<50 else ORANGE if value<75 else RED

def migrate_stages(state):
    """Preserve legacy values for audit; do not treat migration as approval."""
    if state.get("stage_schema")==2:return
    for p in state["projects"].values():
        c=p.setdefault("company",{})
        legacy=LEGACY_PHASES[max(0,min(5,int(p.get("phase",0))))]
        old=c.get("watch_stage")
        c["legacy_phase"]=legacy
        if old is not None:c["legacy_watch_stage"]=old
        preferred=old if old not in (None,"Not reviewed","On hold") else legacy
        stage=LEGACY_MAP.get(preferred,preferred)
        if stage not in STAGES:stage="Set up"
        p["phase"]=STAGES.index(stage)
        c["watch_stage"]=stage
        c["watch_stage_suggested"]=True
    state["stage_schema"]=2

def set_stage(project,stage,suggested=False):
    if stage not in STAGES:raise ValueError("Choose one of the six project levels.")
    project["phase"]=STAGES.index(stage)
    c=project.setdefault("company",{})
    c["watch_stage"]=stage;c["watch_stage_suggested"]=bool(suggested)

def team_members(state,name):
    configs=state["agents"]
    if name==BOARD:return [n for n,c in sorted(configs.items(),key=lambda item:item[1]["rank"]) if c["executive"]]
    return [n for n in dict.fromkeys(state["teams"].get(name,[])) if n in configs]

def memberships(state,name):
    return [t for t in state["teams"] if t!=BOARD and name in team_members(state,t)]

def save_team(state,old,name,members,lead="",purpose=""):
    name=name.strip()
    if old==BOARD or not name or len(name)>60 or name.casefold()==BOARD.casefold():
        raise ValueError("Use a unique team name (1–60 characters). The executive board is automatic.")
    teams=state["teams"]
    if any(t!=old and t.casefold()==name.casefold() for t in teams):
        raise ValueError("That team name already exists.")
    members=list(dict.fromkeys(members))
    if any(n not in state["agents"] for n in members):raise ValueError("Choose existing members.")
    if lead and lead not in members:raise ValueError("The team lead must be a member.")
    meta=state.setdefault("company",{}).setdefault("watch",{}).setdefault("team_details",{})
    if old and old!=name:
        teams.pop(old,None);meta.pop(old,None)
    teams[name]=members;meta[name]={"lead":lead,"purpose":purpose.strip()}
    return name

def delete_team(state,name):
    if name==BOARD:raise ValueError("The executive board cannot be removed.")
    state["teams"].pop(name,None)
    state.setdefault("company",{}).setdefault("watch",{}).setdefault("team_details",{}).pop(name,None)

def set_memberships(state,name,selected):
    if name not in state["agents"]:raise ValueError("Unknown member.")
    meta=state.setdefault("company",{}).setdefault("watch",{}).setdefault("team_details",{})
    for team in state["teams"]:
        if team==BOARD:continue
        members=team_members(state,team)
        if team in selected and name not in members:members.append(name)
        elif team not in selected and name in members:members.remove(name)
        state["teams"][team]=members
        if meta.get(team,{}).get("lead") not in members and team in meta:meta[team]["lead"]=""
