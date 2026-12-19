"""Private desktop watch view. Uses the same local state and sync controller as HQ."""
from datetime import date,datetime
from functools import partial
from PySide6.QtCore import Qt
from PySide6.QtWidgets import (QWidget,QVBoxLayout,QHBoxLayout,QGridLayout,QFrame,QLabel,
    QPushButton,QScrollArea,QProgressBar,QComboBox,QLineEdit,QDialog,QDialogButtonBox,
    QFormLayout,QPlainTextEdit,QMessageBox,QCheckBox)
import company as co
from engine import PHASES,agent_order
from ceo import lbl,btn,row,clear,combo,field,open_link

STYLE="""
QWidget {background:#f1f5fb;color:#172b46;font: 13px 'Segoe UI';}
QFrame#watchHeader {background:#173761;border-radius:12px;}
QFrame#watchHeader QLabel {background:transparent;color:white;}
QLabel#watchTitle {font-size:21px;font-weight:700;}
QLabel#watchNumber {font-size:25px;font-weight:700;}
QLabel#watchSection {font-size:16px;font-weight:700;}
QLabel#watchMuted {color:#536780;font-size:12px;}
QFrame#watchCard {background:white;border:1px solid #dce5f1;border-radius:10px;}
QFrame#watchCard QLabel,QFrame#watchCard QCheckBox {background:transparent;}
QPushButton {background:white;color:#234266;border:1px solid #c4d3e6;border-radius:7px;padding:7px 10px;font-weight:600;}
QPushButton:hover {background:#e1eeff;}
QPushButton:checked,QPushButton#ceoprimary {background:#225eb2;color:white;border-color:#225eb2;}
QComboBox,QLineEdit,QPlainTextEdit {background:white;color:#172b46;border:1px solid #bbcadc;border-radius:6px;padding:7px;}
QScrollArea {border:0;}
QCheckBox {spacing:7px;}
QCheckBox::indicator {width:19px;height:19px;}
QProgressBar {background:#e7edf6;border:0;border-radius:4px;min-height:9px;max-height:9px;}
"""
PALETTE={"Ready":"#71849c","In progress":"#2366c4","Review":"#8851bd","Blocked":"#ce3c50","Approved":"#19845e",
"Code":"#2366c4","Art":"#8851bd","Content":"#0b8893","Testing":"#b87909","Publishing":"#19845e","Business":"#607792",
"Critical":"#ce3c50","High":"#b87909","Normal":"#2366c4","Low":"#71849c"}
STAGES=["Not reviewed","Concept","Design","Prototype","Pre-beta","Alpha","Beta","Release candidate","Early access","Live","On hold"]
PROJECT_COLORS={"Game":"#2366c4","App":"#0b8893","Media":"#8851bd","Business":"#607792","Internal":"#b87909","Other":"#71849c"}

def setup_watch(state):
    company=co.setup(state);w=company.setdefault("watch",{})
    w.setdefault("personal",[]);w.setdefault("pin",False);w.setdefault("tab","Today")
    for p in state["projects"].values():p["company"].setdefault("watch_stage","Not reviewed")
    return w

def totals(tasks):
    return {k:sum(t.get("status")==k for t in tasks) for k in co.STATUSES}

def box():
    w=QFrame();w.setObjectName("watchCard");v=QVBoxLayout(w);v.setContentsMargins(11,9,11,9);v.setSpacing(5);return w,v

def tag(t,color):
    l=lbl(t);l.setStyleSheet("QLabel {color:"+color+";font-weight:700;font-size:12px;}");return l

def meter(done,total,color):
    b=QProgressBar();b.setRange(0,max(1,total));b.setValue(min(done,max(1,total)));b.setTextVisible(False)
    b.setStyleSheet("QProgressBar::chunk {background:"+color+";border-radius:4px;}");return b

def segmented(counts):
    w=QWidget();w.setFixedHeight(10);h=QHBoxLayout(w);h.setContentsMargins(0,0,0,0);h.setSpacing(2)
    for k in co.STATUSES:
        n=counts.get(k,0)
        if n:
            f=QFrame();f.setStyleSheet("background:"+PALETTE[k]+";border-radius:3px;");f.setToolTip(k+": "+str(n));h.addWidget(f,n)
    if not sum(counts.values()):
        f=QFrame();f.setStyleSheet("background:#e7edf6;border-radius:3px;");h.addWidget(f)
    return w

def form(parent,title):
    d=QDialog(parent);d.setWindowTitle(title);d.setStyleSheet(STYLE);d.setMinimumWidth(370)
    v=QVBoxLayout(d);f=QFormLayout();v.addLayout(f)
    bb=QDialogButtonBox(QDialogButtonBox.StandardButton.Save|QDialogButtonBox.StandardButton.Cancel)
    bb.accepted.connect(d.accept);bb.rejected.connect(d.reject);v.addWidget(bb)
    return d,f

class Watch(QWidget):
    def __init__(self,host):
        super().__init__();self.host=host;self.state=host.state;self.company=co.setup(self.state);self.data=setup_watch(self.state)
        self.setStyleSheet(STYLE);self.scope="All";self.show_done=False;self.tab=self.data.get("tab","Today")
        if self.tab not in ("Today","Projects","Team"):self.tab="Today"
        v=QVBoxLayout(self);v.setContentsMargins(10,10,10,9);v.setSpacing(8)
        head=QFrame();head.setObjectName("watchHeader");hb=QVBoxLayout(head);hb.setContentsMargins(12,10,12,10)
        h=row();h.addWidget(lbl("GENESIS  /  WATCH","watchTitle"),1)
        self.pin=btn("Pin",self.toggle_pin);self.pin.setCheckable(True);self.pin.setChecked(self.data["pin"]);self.pin.setToolTip("Keep this window above other windows");h.addWidget(self.pin)
        h.addWidget(btn("HQ ↗",lambda:self.host.show_hq()));hb.addLayout(h)
        self.subtitle=lbl("CEO DESKTOP  •  "+date.today().strftime("%a, %b %d"));hb.addWidget(self.subtitle);v.addWidget(head)
        nav=row();self.tabs={}
        for t in ("Today","Projects","Team"):
            x=btn(t,partial(self.change_tab,t));x.setCheckable(True);self.tabs[t]=x;nav.addWidget(x,1)
        v.addLayout(nav)
        self.scroll=QScrollArea();self.scroll.setWidgetResizable(True);self.scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.body=QWidget();self.content=QVBoxLayout(self.body);self.content.setContentsMargins(2,0,2,0);self.content.setSpacing(8);self.scroll.setWidget(self.body);v.addWidget(self.scroll,1)
        foot=row();self.sync_text=lbl("Sync paused","watchMuted");foot.addWidget(self.sync_text,1)
        foot.addWidget(btn("Refresh",self.refresh_remote));v.addLayout(foot)
        self.refresh()
    def toggle_pin(self):
        self.data["pin"]=not self.data["pin"];self.pin.setChecked(self.data["pin"]);self.host.persist();self.host.apply_watch_pin()
    def refresh_remote(self):
        self.host.ceo.refresh_all();self.refresh()
    def change_tab(self,t):
        self.tab=t;self.data["tab"]=t;self.host.persist();self.refresh();self.scroll.verticalScrollBar().setValue(0)
    def set_scope(self,t):
        self.scope=t;self.refresh()
    def toggle_done(self,value):
        self.show_done=value;self.refresh()
    def refresh(self):
        setup_watch(self.state)
        self.subtitle.setText("CEO DESKTOP  •  "+date.today().strftime("%a, %b %d"))
        self.sync_text.setText(self.host.ceo.sync_label.text())
        for t,b in self.tabs.items():b.setChecked(self.tab==t)
        pos=self.scroll.verticalScrollBar().value();clear(self.content)
        {"Today":self.today,"Projects":self.projects,"Team":self.team}[self.tab]()
        self.content.addStretch();self.scroll.verticalScrollBar().setValue(pos)
    def section(self,t,action=None):
        h=row();h.addWidget(lbl(t,"watchSection"),1)
        if action:h.addWidget(btn(action[0],action[1],True))
        self.content.addLayout(h)
    def today(self):
        work=self.company["tasks"];personal=self.data["personal"];counts=totals(work)
        h=row()
        for name,n,color in [("Company",len(co.priority_tasks(work)),"#2366c4"),("Personal",len(co.priority_tasks(personal)),"#0b8893"),("Review",counts["Review"],"#8851bd"),("Blocked",counts["Blocked"],"#ce3c50")]:
            w,v=box();nlabel=lbl(n,"watchNumber");nlabel.setStyleSheet("color:"+color);v.addWidget(nlabel);v.addWidget(lbl(name,"watchMuted"));h.addWidget(w,1)
        self.content.addLayout(h)
        w,v=box();h=row();h.addWidget(lbl("Company work","watchSection"),1);h.addWidget(tag(str(counts["Approved"])+"/"+str(len(work))+" approved","#19845e"));v.addLayout(h)
        v.addWidget(segmented(counts))
        v.addWidget(lbl("  •  ".join(k+" "+str(counts[k]) for k in co.STATUSES),"watchMuted"))
        self.content.addWidget(w)
        w,v=box();v.addWidget(lbl("Open work by category","watchSection"))
        open_work=co.priority_tasks(work)
        if not open_work:v.addWidget(lbl("No open company work recorded","watchMuted"))
        else:
            grid=QGridLayout();grid.setContentsMargins(0,0,0,0);grid.setHorizontalSpacing(8);grid.setVerticalSpacing(5)
            for i,k in enumerate(co.CATEGORIES):
                n=sum(t["category"]==k for t in open_work)
                grid.addWidget(tag(k,PALETTE[k]),i,0);grid.addWidget(meter(n,len(open_work),PALETTE[k]),i,1);grid.addWidget(lbl(n,"watchMuted"),i,2)
            grid.setColumnStretch(1,1);v.addLayout(grid)
        self.content.addWidget(w)
        b=self.company.get("briefing",{});w,v=box();h=row();h.addWidget(lbl("Morning briefing","watchSection"),1);h.addWidget(btn("Details",lambda:self.host.show_hq("Dashboard")));v.addLayout(h)
        if b:
            v.addWidget(lbl(b["date"]+"  •  "+str(b["overdue"])+" overdue  •  "+str(b["recent_failures"])+" recent failed runs","watchMuted"))
            if b.get("github_warning") or b.get("drive_warning"):v.addWidget(tag("Some source data is cached or unavailable","#b87909"))
        else:v.addWidget(lbl("6:30 AM or next launch after 6:30","watchMuted"))
        self.content.addWidget(w)
        self.section("To-do list",("+ Add",self.add_task))
        h=row()
        for s in ("All","Company","Personal"):
            b=btn(s,partial(self.set_scope,s));b.setCheckable(True);b.setChecked(s==self.scope);h.addWidget(b,1)
        self.content.addLayout(h)
        done=QCheckBox("Show completed");done.setChecked(self.show_done);done.toggled.connect(self.toggle_done);self.content.addWidget(done)
        items=(work if self.scope!="Personal" else [])+(personal if self.scope!="Company" else [])
        ordered=co.priority_tasks(items)
        if self.show_done:ordered+=list(reversed([t for t in items if t["status"]=="Approved"]))
        if not ordered:
            self.content.addWidget(lbl("Nothing on this list yet. Add a task or load the starter register.","watchMuted"))
            if not self.company.get("baseline_imported"):self.content.addWidget(btn("Load company starter tasks",self.load_baseline))
        for t in ordered:self.task_row(t,t in personal)
        self.section("Project snapshot",("All projects",lambda:self.change_tab("Projects")))
        projects=self.state["projects"]
        w,v=box()
        for name,p in projects.items():
            c=p["company"];h=row();h.addWidget(lbl(name),1);h.addWidget(tag(c["watch_stage"]+(" *" if c.get("watch_stage_suggested") else ""),PROJECT_COLORS.get(c["type"],"#71849c")));v.addLayout(h)
            n,total=co.progress(p)
            if total:
                h=row();h.addWidget(meter(n,total,PROJECT_COLORS.get(c["type"],"#71849c")),1);h.addWidget(lbl(f"{n}/{total}","watchMuted"));v.addLayout(h)
        self.content.addWidget(w)
    def load_baseline(self):
        self.host.ceo.load_baseline()
        if self.company.get("baseline_imported"):
            # Existing approval state is never overwritten; stage suggestions are labeled by source.
            stages={"Ask the Bible (KJV)":"Early access","Honor of Empires":"Alpha",
                "Retail Baron":"Prototype","The California Trail: 1849":"Prototype","Plant Recon":"Prototype",
                "Gold Baron":"On hold","Genesis Command":"Prototype"}
            for name,stage in stages.items():
                if name in self.state["projects"]:
                    cfg=self.state["projects"][name]["company"]
                    if cfg["watch_stage"]=="Not reviewed":
                        cfg["watch_stage"]=stage;cfg["watch_stage_suggested"]=True
            self.host.persist()
        self.refresh()
    def task_row(self,t,personal):
        w,v=box();h=row()
        check=QCheckBox();check.setChecked(t["status"]=="Approved");check.setToolTip("Mark complete" if personal else "CEO approval")
        check.clicked.connect(lambda value,task=t,p=personal:self.complete(task,p,value));h.addWidget(check)
        title=lbl(t["title"]);title.setStyleSheet("font-weight:600;");h.addWidget(title,1)
        h.addWidget(btn("Edit",partial(self.edit_task,t,personal)));v.addLayout(h)
        h=row();h.addWidget(tag("Personal" if personal else t["project"],"#0b8893" if personal else "#2366c4"),1)
        h.addWidget(tag(t["status"],PALETTE.get(t["status"],"#71849c")));v.addLayout(h)
        extra=[t["category"],t["priority"]]
        if t.get("owner"):extra.append(t["owner"])
        if t.get("due"):extra.append(("Overdue " if co.due_state(t) else "Due ")+t["due"])
        v.addWidget(lbl(" • ".join(extra),"watchMuted"))
        self.content.addWidget(w)
    def complete(self,t,personal,value):
        if value and not personal:
            if QMessageBox.question(self,"Approve company work","Mark this work order approved? Only approve work you have verified.")!=QMessageBox.StandardButton.Yes:self.refresh();return
            t["notes"]=(t.get("notes","")+"\nCEO manually approved "+date.today().isoformat()).strip()
        t["status"]="Approved" if value else "Ready";t["updated"]=co.stamp();self.host.persist();self.refresh()
    def add_task(self):
        personal=self.scope=="Personal"
        if self.scope=="All":
            from PySide6.QtWidgets import QInputDialog
            choice,ok=QInputDialog.getItem(self,"New to-do","List",["Personal","Company"],0,False)
            if not ok:return
            personal=choice=="Personal"
        self.edit_task(co.new_task("Personal" if personal else self.state["selected"],"","Business"),personal,True)
    def edit_task(self,t,personal,creating=False):
        d,f=form(self,"Personal to-do" if personal else "Company work order")
        title=field(t["title"]);proj=combo(list(self.state["projects"]),t["project"]);priority=combo(co.PRIORITIES,t["priority"])
        category=combo(co.CATEGORIES,t["category"]);status=combo(co.STATUSES,t["status"]);due=field(t["due"]);due.setPlaceholderText("YYYY-MM-DD (optional)")
        owner=combo(["Unassigned"]+list(self.state["agents"]),t["owner"] or "Unassigned")
        notes=QPlainTextEdit(t["notes"]);notes.setMaximumHeight(95)
        f.addRow("Task",title)
        if not personal:f.addRow("Project",proj);f.addRow("Assigned to",owner)
        for label,x in [("Category",category),("Priority",priority),("Status",status),("Due date",due),("Notes",notes)]:f.addRow(label,x)
        if not creating:
            delete=btn("Remove task",lambda:self.remove_task(t,personal,d));f.addRow(delete)
        while d.exec():
            try:
                if not title.text().strip():raise ValueError("Enter a task.")
                if due.text().strip():date.fromisoformat(due.text().strip())
            except ValueError as e:QMessageBox.warning(d,"Check task",str(e));continue
            if not personal and status.currentText()=="Approved" and t["status"]!="Approved":
                if QMessageBox.question(d,"Approval","Confirm verified completion?")!=QMessageBox.StandardButton.Yes:continue
            t.update(title=title.text().strip(),project="Personal" if personal else proj.currentText(),category=category.currentText(),priority=priority.currentText(),status=status.currentText(),due=due.text().strip(),owner="" if personal or owner.currentText()=="Unassigned" else owner.currentText(),notes=notes.toPlainText(),updated=co.stamp())
            if not personal and t["status"]=="Approved" and not (t.get("notes") or t.get("evidence")):t["notes"]="CEO manually approved "+date.today().isoformat()
            if creating:(self.data["personal"] if personal else self.company["tasks"]).append(t)
            self.host.persist();self.refresh();return
    def remove_task(self,t,personal,d):
        if QMessageBox.question(d,"Remove task","Remove this local task? No GitHub or Drive files will be changed.")!=QMessageBox.StandardButton.Yes:return
        (self.data["personal"] if personal else self.company["tasks"]).remove(t);self.host.persist();d.reject();self.refresh()
    def projects(self):
        self.section("Production watch",("+ Project",self.add_project))
        ps=self.state["projects"];defined=[co.progress(p) for p in ps.values()];done=sum(a for a,b in defined);total=sum(b for a,b in defined)
        w,v=box();v.addWidget(lbl(str(len(ps))+" projects  •  "+str(sum(p["company"]["watch_stage"]=="Live" for p in ps.values()))+" live","watchSection"))
        v.addWidget(meter(done,total,"#19845e"));v.addWidget(lbl(str(done)+"/"+str(total)+" approved milestones" if total else "No milestones defined yet","watchMuted"));self.content.addWidget(w)
        if any(p["company"].get("watch_stage_suggested") for p in ps.values()):self.content.addWidget(lbl("* Starter stage from older register; edit to confirm.","watchMuted"))
        for name,p in ps.items():
            c=p["company"];w,v=box();h=row();h.addWidget(lbl(name,"watchSection"),1);h.addWidget(btn("Edit",partial(self.edit_project,name)));v.addLayout(h)
            stage=c["watch_stage"]+(" *" if c.get("watch_stage_suggested") else "");color=PROJECT_COLORS.get(c["type"],"#71849c")
            h=row();h.addWidget(tag(c["type"],color));h.addWidget(tag(stage, "#19845e" if stage=="Live" else "#b87909" if stage in ("On hold","Not reviewed") else color),1);v.addLayout(h)
            done,total=co.progress(p);v.addWidget(meter(done,total,color))
            orders=[t for t in self.company["tasks"] if t["project"]==name]
            v.addWidget(lbl((str(done)+"/"+str(total)+" milestones" if total else "Milestones not set")+" • "+str(len(co.priority_tasks(orders)))+" open tasks","watchMuted"))
            if c["next"]:v.addWidget(lbl(c["next"]))
            self.content.addWidget(w)
    def add_project(self):
        self.host.ceo.new_project();setup_watch(self.state);self.refresh()
    def edit_project(self,name):
        p=self.state["projects"][name];c=p["company"];d,f=form(self,name)
        stage=combo(STAGES,c["watch_stage"]);status=combo(["Not reviewed","Active","Testing","Awaiting approval","Blocked","Live","On hold"],c["status"])
        nxt=field(c["next"]);lead=combo(["Unassigned"]+list(self.state["agents"]),c["lead"] or "Unassigned")
        milestones=QPlainTextEdit("\n".join(("[x] " if m["done"] else "[ ] ")+m["title"] for m in c["milestones"]));milestones.setMinimumHeight(100)
        f.addRow("Release stage",stage);f.addRow("Status",status);f.addRow("Next step",nxt);f.addRow("Lead",lead)
        f.addRow(lbl("Milestones: one per line. [x] means approved.","watchMuted"));f.addRow(milestones)
        f.addRow(lbl("For file links and detailed settings, open HQ → Projects.","watchMuted"))
        if d.exec():
            c.update(watch_stage=stage.currentText(),watch_stage_suggested=False,status=status.currentText(),next=nxt.text().strip(),lead="" if lead.currentText()=="Unassigned" else lead.currentText())
            c["milestones"]=[{"title":s[4:].strip() if s.startswith(("[x] ","[ ] ")) else s.strip(),"done":s.startswith("[x] ")} for s in milestones.toPlainText().splitlines() if s.strip()]
            self.host.persist()
        self.refresh()
    def team(self):
        self.section("Executive board",("Manage",lambda:self.host.show_hq("Company")))
        configs=self.state["agents"]
        for n in sorted(configs,key=lambda n:agent_order(n,configs)):
            c=configs[n];w,v=box();h=row();h.addWidget(lbl(n,"watchSection"),1);h.addWidget(btn("Edit",partial(self.edit_member,n)));v.addLayout(h)
            v.addWidget(lbl(c["role"],"watchMuted"))
            tasks=[t for t in self.company["tasks"] if t["owner"]==n];counts=totals(tasks)
            v.addWidget(segmented(counts));v.addWidget(lbl(str(counts["Approved"])+"/"+str(len(tasks))+" approved • "+str(len(co.priority_tasks(tasks)))+" open • "+str(counts["Blocked"])+" blocked","watchMuted"))
            self.content.addWidget(w)
        w,v=box();v.addWidget(lbl(str(sum(c["executive"] for c in configs.values()))+"/6 executive positions filled","watchMuted"));self.content.addWidget(w)
    def edit_member(self,n):
        self.host.ceo.edit_member(n);self.refresh()
