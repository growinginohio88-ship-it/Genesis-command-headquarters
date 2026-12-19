"""Foreground-only synchronization policy and daily briefing (no network dependencies)."""
from datetime import datetime, timedelta
from time import monotonic

INTERVALS={"github":900,"builds":120,"drive":1800}
BRIEF_HOUR=6
BRIEF_MINUTE=30

def briefing_due(now,last_date):
    return (now.hour,now.minute)>=(BRIEF_HOUR,BRIEF_MINUTE) and last_date!=now.date().isoformat()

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
    def choose(self,drive_ready,active_builds,now=None):
        if self.due("github",now):return "github"
        if drive_ready and self.due("drive",now):return "drive"
        if active_builds and self.due("builds",now):return "builds"
        return None
