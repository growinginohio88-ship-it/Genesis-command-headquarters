"""A bright, uncluttered CEO workspace. The boardroom remains a separate page."""
from datetime import date, datetime
import threading
from time import time
import json
from pathlib import Path
from urllib.parse import urlsplit
from PySide6.QtCore import Qt, QThread, Signal, QUrl, QTimer
from PySide6.QtGui import QDesktopServices
from PySide6.QtWidgets import (QWidget,QVBoxLayout,QHBoxLayout,QGridLayout,QLabel,QPushButton,
 QScrollArea,QFrame,QStackedWidget,QDialog,QDialogButtonBox,QFormLayout,QLineEdit,
 QComboBox,QPlainTextEdit,QMessageBox,QInputDialog,QCheckBox,QProgressBar,QFileDialog,QApplication)
import company as co
from baseline import import_baseline
from sync_schedule import Schedule, briefing_due, guard, reserve, set_backoff
from engine import PHASES, agent_order, secret, write_secret
from watch_rules import set_stage, STAGE_COLORS, STATUS_COLORS, ORDER_COLORS, RED, ORANGE, YELLOW, GREEN
from functools import partial

BRIGHT="""
QWidget { background:#f5f7fb;color:#182b43;font-family:'Segoe UI';font-size:14px; }
QFrame#ceocard { background:white;border:1px solid #dce4ef;border-radius:12px; }
QLabel#ceotitle { font-size:28px;font-weight:700;color:#142b4c; }
QLabel#ceosection { font-size:18px;font-weight:700;color:#233c5d; }
QLabel#ceomuted { color:#50647e; }
QLabel#ceobig { font-size:27px;font-weight:700; }
QPushButton { background:white;color:#1c3657;border:1px solid #cad7e6;border-radius:7px;padding:9px 13px; }
QPushButton:hover { background:#e7f1ff; }
QPushButton:checked,QPushButton#ceoprimary { background:#2262b5;color:white;border:1px solid #2262b5;font-weight:700; }
QPushButton:disabled { color:#77889b;background:#e8edf4; }
QLineEdit,QPlainTextEdit,QComboBox { background:white;color:#182b43;border:1px solid #bdccde;border-radius:6px;padding:7px; }
QScrollArea { border:0; }
QProgressBar { background:#e0e7f0;border:0;border-radius:4px;min-height:10px;max-height:10px; }
QProgressBar::chunk { background:#27835d;border-radius:4px; }
"""
COLORS={"Code":"#2563ba","Art":"#8546b5","Content":"#087e86","Testing":"#ba750d",
 "Publishing":"#218356","Business":"#546b87","Critical":"#bd3645","High":"#b66b08",
 "Ready":"#526b88","In progress":"#2563ba","Review":"#8546b5","Blocked":"#bd3645","Approved":"#218356",
 "success":"#218356","failure":"#bd3645","in_progress":"#2563ba","queued":"#ba750d","cancelled":"#64748b","Concept":"#64748b","Design":"#8546b5","Prototype":"#087e86","Production":"#2563ba","QA / Polish":"#ba750d","Launch":"#218356"}
COLORS.update(STAGE_COLORS);COLORS.update(STATUS_COLORS);COLORS.update(ORDER_COLORS)
COLORS.update({"Critical":RED,"High":ORANGE,"Normal":YELLOW,"Low":GREEN})
SITES={"ChatGPT":"https://chatgpt.com/","Claude":"https://claude.ai/","Gemini":"https://gemini.google.com/",
"Grok":"https://grok.com/","Muse":"https://www.meta.ai/"}
def lbl(t,style=None):
    x=QLabel(str(t));x.setTextFormat(Qt.TextFormat.PlainText);x.setWordWrap(True)
    if style:x.setObjectName(style)
    return x
def btn(t,fn,primary=False):
    x=QPushButton(t)
    if primary:x.setObjectName("ceoprimary")
    x.clicked.connect(lambda checked=False:fn());return x
def badge(t):
    x=lbl(t);color=COLORS.get(t,"#50647e")
    x.setStyleSheet("QLabel { background:white;color:"+color+";border:1px solid "+color+";border-radius:6px;padding:4px 8px;font-weight:600; }")
    return x
def card():
    w=QFrame();w.setObjectName("ceocard");v=QVBoxLayout(w);v.setContentsMargins(16,13,16,13);return w,v
def row():
    h=QHBoxLayout();h.setSpacing(9);return h
def clear(layout):
    while layout.count():
        item=layout.takeAt(0)
        if item.widget():item.widget().deleteLater()
        elif item.layout():clear(item.layout())
def open_link(url):
    if url and co.valid_link(url):QDesktopServices.openUrl(QUrl(url))
def combo(items,current):
    w=QComboBox();w.addItems(items)
    if current in items:w.setCurrentText(current)
    return w
def field(text=""):
    return QLineEdit(text)
def form_dialog(parent,title):
    d=QDialog(parent);d.setStyleSheet(BRIGHT);d.setWindowTitle(title);d.setMinimumWidth(540)
    box=QVBoxLayout(d);f=QFormLayout();box.addLayout(f)
    bb=QDialogButtonBox(QDialogButtonBox.StandardButton.Ok|QDialogButtonBox.StandardButton.Cancel)
    bb.accepted.connect(d.accept);bb.rejected.connect(d.reject);box.addWidget(bb)
    return d,f
class SyncThread(QThread):
    result=Signal(str,object)
    def __init__(self,kind,args):
        super().__init__();self.kind=kind;self.args=args;self.stop=threading.Event()
    def run(self):
        try:
            data=co.drive_snapshot(*self.args,stop=self.stop) if self.kind=="drive" else co.github_snapshot(*self.args,builds_only=self.kind=="builds",stop=self.stop)
        except Exception as e:data={"error":str(e) if isinstance(e,(ValueError,RuntimeError)) else "Network or authorization error.","cooldown":getattr(e,"until",0) or time()+300}
        # Emit cooldown even if paused during a request; caller will discard cancelled data.
        if self.stop.is_set():data={"cancelled":True,"cooldown":data.get("cooldown",0)}
        self.result.emit(self.kind,data)

class CEO(QWidget):
    def __init__(self,host,board,board_style):
        super().__init__();self.host=host;self.state=host.state;self.company=co.setup(self.state);self.sync=None
        self.schedule=Schedule();self.closing=False;self.brief_pending=False
        self.drive_ready=False;self.manual_pending=set()
        self.timer=QTimer(self);self.timer.setInterval(15000);self.timer.timeout.connect(self.tick)
        self.page="Dashboard";self.filter="All";self.setStyleSheet(BRIGHT)
        outer=QHBoxLayout(self);outer.setContentsMargins(0,0,0,0)
        nav=QFrame();nav.setStyleSheet("QFrame {background:#e9eff8;}");nav.setFixedWidth(205)
        n=QVBoxLayout(nav);n.setContentsMargins(14,20,14,18);n.addWidget(lbl("GENESIS\nCOMMAND","ceosection"));n.addWidget(lbl("CEO EDITION","ceomuted"))
        self.nav={}
        for name in ["Dashboard","Projects","Work Orders","Company","GitHub","Google Drive","AI Boardroom","Settings"]:
            x=btn(name,partial(self.go,name));x.setCheckable(True);self.nav[name]=x;n.addWidget(x)
        n.addWidget(btn("Desktop Watch",lambda:self.host.show_watch(),True))
        n.addStretch();self.sync_label=lbl("Sync paused","ceomuted");n.addWidget(self.sync_label);n.addWidget(lbl("Mark • Founder & CEO","ceomuted"));outer.addWidget(nav)
        self.stack=QStackedWidget();outer.addWidget(self.stack,1)
        self.scroll=QScrollArea();self.scroll.setWidgetResizable(True);self.body=QWidget();self.layout=QVBoxLayout(self.body)
        self.layout.setContentsMargins(25,22,25,25);self.layout.setSpacing(14);self.scroll.setWidget(self.body);self.stack.addWidget(self.scroll)
        board.setStyleSheet(board_style);self.stack.addWidget(board)
        self.go("Dashboard")
    def foreground(self):
        return self.host.isVisible() and not self.host.isMinimized() and not self.closing
    def activate(self):
        if not self.foreground() or self.schedule.visible:return
        self.schedule.activate();self.drive_ready=self.has_drive_token()
        self.timer.start();QTimer.singleShot(0,self.tick)
    def pause(self):
        self.timer.stop();self.schedule.pause();self.brief_pending=False;self.manual_pending.clear()
        if self.sync:self.sync.stop.set()
        self.sync_label.setText("Sync paused");self.update_watch_status()
    def update_watch_status(self,refresh=False):
        if hasattr(self.host,"watch"):
            self.host.watch.sync_text.setText(self.sync_label.text())
            if refresh and getattr(self.host,"widget_mode",False) and QApplication.mouseButtons()==Qt.MouseButton.NoButton and QApplication.activeModalWidget() is None:self.host.watch.refresh()
    def has_drive_token(self):
        try:return bool(self.company["drive_root"] and secret("company-drive"))
        except Exception:return False
    def allowed(self,kind):
        return not guard(self.company["rate_guard"],kind)
    def tick(self):
        if not self.foreground():self.pause();return
        if self.sync:return
        now=datetime.now().astimezone()
        enabled=self.company["auto_sync"]
        if briefing_due(now,self.company["briefing"].get("date")) and not self.brief_pending:
            self.brief_pending=True
            if enabled:self.schedule.last.clear()
        for kind in ("github","drive"):
            if kind in self.manual_pending:
                self.manual_pending.discard(kind)
                if self.allowed(kind) and self.start_sync(kind,automatic=True):return
        kind=self.schedule.choose(self.drive_ready,co.active_builds(self.company["sync"].get("github",{})),allowed=self.allowed) if enabled else None
        if kind and self.start_sync(kind,automatic=True):return
        if self.brief_pending:
            self.company["briefing"]=co.make_briefing(self.state,now);self.brief_pending=False;self.save()
            if self.page=="Dashboard":self.refresh()
            self.update_watch_status(True)
        reasons=[guard(self.company["rate_guard"],k) for k in ("github","drive") if k!="drive" or self.drive_ready]
        reason=next((x for x in reasons if x and not x.startswith("Please allow")), "")
        self.sync_label.setText(reason or ("Auto sync on" if enabled else "Manual sync only"));self.update_watch_status()
    def save(self):
        self.host.persist()
    def go(self,page):
        self.page=page
        for n,b in self.nav.items():b.setChecked(n==page)
        if page=="AI Boardroom":
            self.stack.setCurrentIndex(1);return
        self.stack.setCurrentIndex(0);self.refresh()
        self.scroll.verticalScrollBar().setValue(0)
    def refresh(self):
        if self.page=="AI Boardroom":return
        co.setup(self.state)
        clear(self.layout);self.layout.addWidget(lbl(self.page,"ceotitle"))
        {"Dashboard":self.dashboard,"Projects":self.projects,"Work Orders":self.tasks,"Company":self.people,
         "GitHub":self.github,"Google Drive":self.drive,"Settings":self.settings}[self.page]()
        self.layout.addStretch()
    def heading(self,t,desc=""):
        self.layout.addWidget(lbl(t,"ceosection"))
        if desc:self.layout.addWidget(lbl(desc,"ceomuted"))
    def dashboard(self):
        self.layout.addWidget(lbl("Your company at a glance. Only recorded approvals count as finished.","ceomuted"))
        self.briefing_card()
        tasks=self.company["tasks"]
        metrics=row()
        for title,value,detail in [("Projects",len(self.state["projects"]),"Company portfolio"),("Open work",len(co.priority_tasks(tasks)),"Not approved"),
             ("Needs review",sum(t["status"]=="Review" for t in tasks),"CEO decisions"),("Blocked",sum(t["status"]=="Blocked" for t in tasks),"Needs attention")]:
            w,v=card();v.addWidget(lbl(title,"ceomuted"));v.addWidget(lbl(value,"ceobig"));v.addWidget(lbl(detail,"ceomuted"));metrics.addWidget(w,1)
        self.layout.addLayout(metrics)
        self.heading("Today's priorities")
        pending=co.priority_tasks(tasks)[:5]
        if not pending:self.layout.addWidget(lbl("No work orders entered yet. Add work or open the master register.","ceomuted"))
        for t in pending:self.task_card(t)
        h=row();h.addWidget(btn("+ Work order",self.new_task,True));h.addWidget(btn("Master work register",lambda:open_link(co.HQ+"/issues/186")))
        if not self.company.get("baseline_imported"):h.addWidget(btn("Load starter work register",self.load_baseline))
        h.addStretch();self.layout.addLayout(h)
        self.heading("Production overview","Open a project to manage milestones, links and next steps.")
        for name,p in self.state["projects"].items():self.project_card(name,p)
        self.heading("Repository activity")
        snapshot=self.company["sync"].get("github",{})
        self.layout.addWidget(lbl("Last refresh: "+snapshot.get("time","Not synced"),"ceomuted"))
        for item in snapshot.get("sections",{}).get("builds",[])[:3]:self.item(item)
        self.layout.addWidget(btn("Open GitHub activity",lambda:self.go("GitHub")))
    def briefing_card(self):
        w,v=card();h=row();h.addWidget(lbl("6:30 AM • Company briefing","ceosection"),1)
        h.addWidget(btn("Refresh now",self.refresh_all));v.addLayout(h)
        b=self.company["briefing"]
        if not b:v.addWidget(lbl("Prepared at 6:30 AM while open, or when you next open the app after that time.","ceomuted"))
        else:
            v.addWidget(lbl("Prepared "+b["generated"]+" • "+str(b["open"])+" open orders • "+str(b["review"])+" awaiting review • "+str(b["blocked"])+" blocked • "+str(b["overdue"])+" overdue"))
            for t in b["priorities"]:v.addWidget(lbl(t["priority"]+" • "+t["project"]+" — "+t["title"]))
            v.addWidget(lbl("GitHub: "+b["github_time"]+(" (cached / incomplete)" if b["github_warning"] else "")+"  |  Drive: "+b["drive_time"]+(" (cached / not connected)" if b["drive_warning"] else ""),"ceomuted"))
            v.addWidget(lbl(str(b["recent_failures"])+" failed recent runs (may be superseded; see GitHub).","ceomuted"))
        self.layout.addWidget(w)
    def refresh_all(self):
        if self.sync or not self.foreground():return
        self.drive_ready=self.has_drive_token()
        self.manual_pending={"github"}|({"drive"} if self.drive_ready else set())
        self.brief_pending=(datetime.now().hour,datetime.now().minute)>=(6,30)
        self.tick()
    def load_baseline(self):
        if self.host.worker:return
        if QMessageBox.question(self,"Load starter register","Load the December 16 public HQ work summary? These are proposed, unassigned work orders and suggested project phases. Check current status before assigning. Existing reviewed project details will not be replaced.")!=QMessageBox.StandardButton.Yes:return
        count=import_baseline(self.state);self.save();self.host.render();self.refresh()
        QMessageBox.information(self,"Starter register",str(count)+" unassigned work summaries added. The original GitHub register remains authoritative.")
    def project_card(self,name,p):
        w,v=card();c=p["company"];h=row();h.addWidget(lbl(name,"ceosection"),1);h.addWidget(badge(c["type"]));h.addWidget(badge(PHASES[p["phase"]]));h.addWidget(btn("Open",partial(self.project_edit,name)));v.addLayout(h)
        done,total=co.progress(p)
        v.addWidget(lbl((f"{done}/{total} milestones approved" if total else "Milestones not defined")+"  •  "+c["status"]+"  •  Lead: "+(c["lead"] or "Unassigned"),"ceomuted"))
        if total:
            bar=QProgressBar();bar.setRange(0,total);bar.setValue(done);bar.setTextVisible(False);v.addWidget(bar)
        if c["next"]:v.addWidget(lbl("Next: "+c["next"]))
        links=row()
        for title,key in [("Source","github"),("Files","drive"),("Current build","build")]:
            if c[key]:links.addWidget(btn(title,lambda url=c[key]:open_link(url)))
        links.addStretch();v.addLayout(links)
        self.layout.addWidget(w)
    def projects(self):
        h=row();h.addWidget(btn("+ Project",self.new_project,True));h.addStretch();self.layout.addLayout(h)
        for name,p in self.state["projects"].items():self.project_card(name,p)
    def new_project(self):
        if self.host.worker:return
        self.host.add_project();co.setup(self.state);self.save();self.refresh()
    def project_edit(self,name):
        if self.host.worker:
            QMessageBox.information(self,"Boardroom busy","Finish the current AI round before editing projects.");return
        p=self.state["projects"][name];c=p["company"];d,f=form_dialog(self,name)
        phase=combo(PHASES,PHASES[p["phase"]]);kind=combo(["Game","App","Media","Business","Internal","Other"],c["type"])
        status=combo(["Not reviewed","Active","Testing","Awaiting approval","Blocked","Live","On hold"],c["status"])
        lead=combo(["Unassigned"]+list(self.state["agents"]),c["lead"] or "Unassigned")
        nxt=field(c["next"]);gh=field(c["github"]);drive=field(c["drive"]);build=field(c["build"])
        brief=QPlainTextEdit(p.get("brief",""));brief.setMaximumHeight(85)
        for k,x in [("Production phase",phase),("Type",kind),("Status",status),("Project lead",lead),("Next gate",nxt),("GitHub link",gh),("Drive folder",drive),("Current build link",build),("Project brief",brief)]:f.addRow(k,x)
        for title,edit in [("Open source",gh),("Open folder",drive),("Open build",build)]:f.addRow(btn(title,lambda e=edit:open_link(e.text().strip())))
        f.addRow(btn("Manage milestones",partial(self.milestones,name)));f.addRow(btn("Manage assigned team",partial(self.project_members,name)))
        while d.exec():
            if not all(co.valid_link(x.text().strip()) for x in [gh,drive,build]):
                QMessageBox.warning(d,"Links","Use HTTPS links only.");continue
            set_stage(p,phase.currentText());p["brief"]=brief.toPlainText()[:4000]
            c.update(type=kind.currentText(),status=status.currentText(),lead="" if lead.currentText()=="Unassigned" else lead.currentText(),next=nxt.text(),github=gh.text().strip(),drive=drive.text().strip(),build=build.text().strip())
            self.save();self.host.render();self.refresh();return
    def project_members(self,name):
        c=self.state["projects"][name]["company"];d,f=form_dialog(self,"Assigned project team")
        checks={n:QCheckBox(n) for n in self.state["agents"]}
        for n,x in checks.items():x.setChecked(n in c["members"]);f.addRow(x)
        if d.exec():c["members"]=[n for n,x in checks.items() if x.isChecked()];self.save()
    def milestones(self,name):
        c=self.state["projects"][name]["company"];d,f=form_dialog(self,"Milestones — "+name)
        note=lbl("One milestone per line. Prefix an approved milestone with [x]. All others remain open.","ceomuted");f.addRow(note)
        edit=QPlainTextEdit("\n".join(("[x] " if m["done"] else "[ ] ")+m["title"] for m in c["milestones"]));edit.setMinimumHeight(220);f.addRow(edit)
        if d.exec():
            c["milestones"]=[{"title":line[4:].strip() if line.startswith(("[x] ","[ ] ")) else line.strip(),"done":line.startswith("[x] ")} for line in edit.toPlainText().splitlines() if line.strip()]
            self.save();self.refresh()
    def tasks(self):
        h=row();h.addWidget(btn("+ Work order",self.new_task,True))
        f=combo(["All"]+co.STATUSES,self.filter);f.currentTextChanged.connect(self.set_filter);h.addWidget(f);h.addStretch()
        h.addWidget(btn("Master register",lambda:open_link(co.HQ+"/issues/186")))
        if not self.company.get("baseline_imported"):h.addWidget(btn("Load starter register",self.load_baseline))
        self.layout.addLayout(h)
        tasks=self.company["tasks"];items=co.priority_tasks(tasks)+[t for t in tasks if t["status"]=="Approved"]
        for t in items:
            if self.filter=="All" or self.filter==t["status"]:self.task_card(t)
        if not items:self.layout.addWidget(lbl("No local work orders. Add an order when you are ready to assign work.","ceomuted"))
    def set_filter(self,value):self.filter=value;self.refresh()
    def task_card(self,t):
        w,v=card();h=row();h.addWidget(lbl(t["title"],"ceosection"),1);h.addWidget(badge(t["category"]));h.addWidget(badge(t["status"]))
        if t["priority"] in ("Critical","High"):h.addWidget(badge(t["priority"]))
        h.addWidget(btn("Edit",partial(self.task_edit,t)));v.addLayout(h)
        v.addWidget(lbl(t["project"]+"  •  "+(t["owner"] or "Unassigned")+"  •  "+("Due "+t["due"] if t["due"] else "No deadline")+(("  •  "+co.due_state(t)) if co.due_state(t) else ""),"ceomuted"))
        h=row();h.addWidget(btn("Copy handoff",partial(self.copy_handoff,t)))
        if t["owner"] in SITES:h.addWidget(btn("Open assigned AI",lambda:open_link(SITES[t["owner"]])))
        h.addStretch()
        if t["evidence"]:h.addWidget(btn("Evidence",lambda:open_link(t["evidence"])))
        v.addLayout(h);self.layout.addWidget(w)
    def new_task(self):
        self.task_edit(co.new_task(self.state["selected"],""),True)
    def task_edit(self,t,creating=False):
        d,f=form_dialog(self,"Work order")
        title=field(t["title"]);project=combo(list(self.state["projects"]),t["project"]);category=combo(co.CATEGORIES,t["category"])
        priority=combo(co.PRIORITIES,t["priority"]);status=combo(co.STATUSES,t["status"])
        owner=combo(["Unassigned"]+list(self.state["agents"]),t["owner"] or "Unassigned")
        due=field(t["due"]);due.setPlaceholderText("YYYY-MM-DD (optional)");evidence=field(t["evidence"]);notes=QPlainTextEdit(t["notes"])
        for k,x in [("Title",title),("Project",project),("Category",category),("Priority",priority),("Status",status),("Assigned to",owner),("Due date",due),("Evidence link",evidence),("Scope / notes",notes)]:f.addRow(k,x)
        while d.exec():
            try:
                if not title.text().strip():raise ValueError("Enter a work order title.")
                if due.text().strip():date.fromisoformat(due.text().strip())
                if not co.valid_link(evidence.text().strip()):raise ValueError("Evidence must be an HTTPS link.")
                if status.currentText()=="Approved" and not (evidence.text().strip() or notes.toPlainText().strip()):raise ValueError("Record approval evidence or notes first.")
            except ValueError as e:QMessageBox.warning(d,"Check work order",str(e));continue
            t.update(title=title.text().strip(),project=project.currentText(),category=category.currentText(),priority=priority.currentText(),status=status.currentText(),owner="" if owner.currentText()=="Unassigned" else owner.currentText(),due=due.text().strip(),notes=notes.toPlainText(),evidence=evidence.text().strip(),updated=co.stamp())
            if creating:self.company["tasks"].append(t)
            self.save();self.refresh();return
    def copy_handoff(self,t):
        from PySide6.QtWidgets import QApplication
        QApplication.clipboard().setText(co.handoff(t,self.state["projects"][t["project"]]))
        QMessageBox.information(self,"Handoff copied","Paste the work order into the assigned executive's AI chat.")
    def people(self):
        w,v=card();v.addWidget(lbl("Mark — Founder & CEO","ceosection"));v.addWidget(lbl("Appointments and work assignments are controlled by you.","ceomuted"));self.layout.addWidget(w)
        h=row();h.addWidget(btn("+ Executive",lambda:self.edit_member(None,True)));h.addWidget(btn("+ Agent",lambda:self.edit_member(None,False)));h.addWidget(btn("Swap positions",self.swap));h.addStretch();self.layout.addLayout(h)
        self.heading("Executive board")
        configs=self.state["agents"]
        for i in range(1,7):
            n=next((n for n,c in configs.items() if c["executive"] and c["rank"]==i),None)
            if n:self.member_card(n)
            else:
                w,v=card();v.addWidget(lbl(f"Seat {i} — Vacant","ceomuted"));self.layout.addWidget(w)
        self.heading("Supporting team")
        for n in sorted((n for n,c in configs.items() if not c["executive"]),key=lambda n:agent_order(n,configs)):self.member_card(n)
    def member_card(self,n):
        c=self.state["agents"][n];w,v=card();h=row();h.addWidget(lbl(n+"  •  "+c["role"],"ceosection"),1);h.addWidget(btn("Edit",partial(self.edit_member,n)))
        if n in SITES:h.addWidget(btn("Open AI chat",lambda:open_link(SITES[n])))
        v.addLayout(h)
        orders=[t for t in self.company["tasks"] if t["owner"]==n]
        projects=[name for name,p in self.state["projects"].items() if n==p["company"]["lead"] or n in p["company"]["members"]]
        v.addWidget(lbl(("Executive seat " if c["executive"] else "Specialist priority ")+str(c["rank"])+"  •  "+str(len(co.priority_tasks(orders)))+" open orders  •  "+str(sum(t["status"]=="Approved" for t in orders))+" approved","ceomuted"))
        v.addWidget(lbl("Projects: "+(", ".join(projects) if projects else "Not assigned"),"ceomuted"));self.layout.addWidget(w)
    def edit_member(self,n,executive=False):
        if self.host.worker:return
        if n:self.host.settings(n)
        else:self.host.create_agent(executive)
        self.refresh()
    def swap(self):
        self.host.swap_positions();self.refresh()
    def item(self,item):
        w,v=card();h=row();h.addWidget(lbl(item["title"]),1);h.addWidget(badge(item["detail"]) if item["detail"] in COLORS else lbl(item["detail"],"ceomuted"));h.addWidget(btn("Open",lambda:open_link(item["url"])));v.addLayout(h);self.layout.addWidget(w)
    def github(self):
        repo=self.company["repo"];h=row();h.addWidget(lbl(repo,"ceomuted"),1);h.addWidget(btn("Open repository",lambda:open_link("https://github.com/"+repo)));h.addWidget(btn("Refresh",lambda:self.start_sync("github"),True));self.layout.addLayout(h)
        self.layout.addWidget(lbl("Read-only recent activity from the configured repository. Older runs may be superseded.","ceomuted"))
        data=self.company["sync"].get("github",{});self.layout.addWidget(lbl("Last refresh: "+data.get("time","Not synced"),"ceomuted"))
        if data.get("error"):self.layout.addWidget(lbl(data["error"]))
        for key,title in [("builds","Recent builds"),("pulls","Open pull requests"),("issues","Open issues"),("commits","Recent commits")]:
            self.heading(title,"Last successful update: "+data.get("section_times",{}).get(key,"Not synced"))
            if key in data.get("errors",{}):self.layout.addWidget(lbl(data["errors"][key]))
            for item in data.get("sections",{}).get(key,[]):self.item(item)
            if key in data.get("sections",{}) and not data["sections"][key]:self.layout.addWidget(lbl("None in this result.","ceomuted"))
    def open_drive(self):
        root=self.company["drive_root"]
        try:url="https://drive.google.com/drive/folders/"+co.folder_id(root) if root else "https://drive.google.com/drive/my-drive"
        except ValueError:url="https://drive.google.com/drive/my-drive"
        open_link(url)
    def drive(self):
        h=row();h.addWidget(btn("Open Drive",self.open_drive));h.addWidget(btn("Refresh folder",lambda:self.start_sync("drive"),True));h.addStretch();self.layout.addLayout(h)
        self.layout.addWidget(lbl("Open project folders with your normal Google login. Metadata sync uses a separate read-only access token, configured in Settings.","ceomuted"))
        for name,p in self.state["projects"].items():
            if p["company"]["drive"]:self.item({"title":name,"detail":"Project folder","url":p["company"]["drive"]})
        data=self.company["sync"].get("drive",{});self.heading("Synced root folder","Last refresh: "+data.get("time","Not synced"))
        if data.get("error"):self.layout.addWidget(lbl(data["error"]))
        if data.get("more"):self.layout.addWidget(lbl("Showing first 100 items; more in Drive.","ceomuted"))
        for item in data.get("items",[]):self.item(item)
    def settings(self):
        self.heading("Synchronization","Only while the app is visible. Pauses when minimized or closed; catches up when restored.")
        auto=QCheckBox("Automatic refresh while open");auto.setChecked(self.company["auto_sync"]);auto.toggled.connect(self.set_auto);self.layout.addWidget(auto)
        self.layout.addWidget(lbl("GitHub: 15 minutes; active builds: 2 minutes; Drive: 30 minutes. A conservative hourly request allowance and provider cooldown apply to all refreshes, including manual ones.","ceomuted"))
        self.heading("Connections","The company dashboard does not require AI API credits.")
        self.layout.addWidget(btn("GitHub repository / optional read-only token",lambda:self.connection("github")))
        self.layout.addWidget(btn("Google Drive root / read-only access token",lambda:self.connection("drive")))
        self.layout.addWidget(btn("Import private Drive folder links",self.import_links))
        self.layout.addWidget(lbl("Tokens are stored in the Windows credential vault. Drive access tokens expire; renew manually. No Google OAuth client ID is bundled yet. GitHub public repository reads work without a token within rate limits.","ceomuted"))
        self.layout.addWidget(btn("GitHub token settings",lambda:open_link("https://github.com/settings/personal-access-tokens")))
        self.layout.addWidget(btn("Google OAuth Playground",lambda:open_link("https://developers.google.com/oauthplayground")))
    def set_auto(self,value):
        self.company["auto_sync"]=bool(value);self.save()
        if value:self.schedule.last.clear();QTimer.singleShot(0,self.tick)
        elif self.sync and not self.manual_pending:self.sync.stop.set()
    def import_links(self):
        filename,_=QFileDialog.getOpenFileName(self,"Import private Genesis folder links","","JSON (*.json)")
        if not filename:return
        try:
            path=Path(filename)
            if path.stat().st_size>100000:raise ValueError("Folder links file is too large.")
            payload=json.loads(path.read_text(encoding="utf-8"))
            count=co.import_drive_links(self.state,payload);self.drive_ready=self.has_drive_token();self.save();self.refresh()
            QMessageBox.information(self,"Folder links",str(count)+" project folders linked. Existing links retained; no credentials imported.")
        except (OSError,ValueError,TypeError,AttributeError) as e:QMessageBox.warning(self,"Import failed",str(e))
    def connection(self,kind):
        if self.sync:
            QMessageBox.information(self,"Sync","Finish the current refresh before changing the connection.");return
        d,f=form_dialog(self,kind.title()+" connection");value=field(self.company["repo" if kind=="github" else "drive_root"]);token=QLineEdit();token.setEchoMode(QLineEdit.EchoMode.Password);token.setPlaceholderText("Leave blank to keep saved token")
        remove=QCheckBox("Remove saved token");f.addRow("Repository" if kind=="github" else "Folder URL / ID",value);f.addRow("Access token",token);f.addRow(remove)
        while d.exec():
            try:
                val=value.text().strip()
                if kind=="github":
                    import re
                    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+",val):raise ValueError("Use owner/repository.")
                elif val:co.folder_id(val)
                if remove.isChecked() and token.text():raise ValueError("Choose remove or replace.")
                if remove.isChecked():write_secret("company-"+kind,"")
                elif token.text().strip():write_secret("company-"+kind,token.text().strip())
                self.company["repo" if kind=="github" else "drive_root"]=val;self.company["sync"].pop(kind,None);self.schedule.last.pop(kind,None);self.drive_ready=self.has_drive_token();self.save();self.refresh();return
            except ValueError as e:QMessageBox.warning(d,"Connection",str(e))
            except Exception:QMessageBox.warning(d,"Connection","Credential storage unavailable. No token was written to local JSON.")
    def start_sync(self,kind,automatic=False):
        if self.sync or not self.foreground():
            if not automatic:QMessageBox.information(self,"Sync","A refresh is already running or the app is paused.")
            return False
        source="drive" if kind=="drive" else "github"
        try:token=secret("company-"+source)
        except Exception:token=""
        target=self.company["repo" if source=="github" else "drive_root"]
        if source=="drive" and (not target or not token):
            if not automatic:self.connection("drive")
            self.drive_ready=False;return False
        reason=reserve(self.company["rate_guard"],kind)
        if reason:
            self.sync_label.setText(reason)
            if not automatic:QMessageBox.information(self,"Refresh paused",reason+" Cached information remains available.")
            return False
        # Persist allowance BEFORE starting the worker; restart cannot bypass budget.
        if not self.host.persist():return False
        self.schedule.mark(kind)
        self.sync=SyncThread(kind,(target,token));self.sync.result.connect(self.synced);self.sync.finished.connect(self.sync_finished);self.sync.start()
        self.sync_label.setText("Refreshing "+source+"…");self.update_watch_status()
        return True
    def synced(self,kind,data):
        set_backoff(self.company["rate_guard"],kind,data.get("cooldown",0))
        source="drive" if kind=="drive" else "github"
        if not data.get("cancelled"):
            self.company["sync"][source]=co.merge_snapshot(self.company["sync"].get(source,{}),data)
        self.save()
        if self.foreground() and self.page in ("Dashboard","GitHub","Google Drive"):
            self.refresh()
        if self.foreground():self.update_watch_status(True)
    def sync_finished(self):
        if self.sync:self.sync.deleteLater();self.sync=None
        if self.closing:
            QTimer.singleShot(0,self.host.close)
        elif self.foreground():QTimer.singleShot(0,self.tick)
