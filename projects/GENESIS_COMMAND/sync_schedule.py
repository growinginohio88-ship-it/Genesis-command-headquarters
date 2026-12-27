"""Foreground-only schedule; persisted conservative request allowances."""
from time import monotonic, time

INTERVALS={"github":900,"builds":120,"drive":1800}
# GitHub anonymous REST limit is normally 60/hour; leave headroom for other clients.
CAPS={"github":40,"drive":12}
COSTS={"github":4,"builds":1,"drive":1}
BRIEF_HOUR=6
BRIEF_MINUTE=30

def briefing_due(now,last_date):
    return (now.hour,now.minute)>=(BRIEF_HOUR,BRIEF_MINUTE) and last_date!=now.date().isoformat()

def provider(kind):
    return "drive" if kind=="drive" else "github"

def guard(state,kind,now=None):
    """Return reason or empty string. Includes manual refresh and restart."""
    now=time() if now is None else now
    p=provider(kind)
    until=float(state.setdefault("backoff",{}).get(p,0))
    if until>now:return "Provider cooldown until "+__import__("datetime").datetime.fromtimestamp(until).strftime("%H:%M")
    ledger=state.setdefault("ledger",{}).setdefault(p,[])
    ledger[:]=[t for t in ledger if t>now-3600]
    if ledger and now-max(ledger)<30:return "Please allow 30 seconds between refreshes."
    if len(ledger)+COSTS[kind]>CAPS[p]:return "Local hourly request allowance reached."
    return ""

def reserve(state,kind,now=None):
    now=time() if now is None else now
    reason=guard(state,kind,now)
    if reason:return reason
    state["ledger"][provider(kind)].extend([now]*COSTS[kind])
    return ""

def set_backoff(state,kind,until):
    if until:
        p=provider(kind)
        d=state.setdefault("backoff",{})
        d[p]=max(float(d.get(p,0)),float(until))

class Schedule:
    def __init__(self):
        self.last={}
        self.visible=False
    def activate(self):
        self.visible=True
        self.last.clear()
    def pause(self):
        self.visible=False
    def due(self,kind,now=None):
        now=monotonic() if now is None else now
        return self.visible and (kind not in self.last or now-self.last[kind]>=INTERVALS[kind])
    def mark(self,kind,now=None):
        self.last[kind]=monotonic() if now is None else now
        if kind=="github":self.last["builds"]=self.last[kind]
    def choose(self,drive_ready,active_builds,now=None,allowed=lambda k:True):
        if self.due("github",now) and allowed("github"):return "github"
        if drive_ready and self.due("drive",now) and allowed("drive"):return "drive"
        if active_builds and self.due("builds",now) and allowed("builds"):return "builds"
        return None
