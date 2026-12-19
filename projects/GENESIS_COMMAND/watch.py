"""Private desktop watch view. Uses the same local state and sync controller as HQ."""
from datetime import date,datetime
from functools import partial
from PySide6.QtCore import Qt, QTimer
from PySide6.QtWidgets import (QWidget,QVBoxLayout,QHBoxLayout,QGridLayout,QFrame,QLabel,
    QPushButton,QScrollArea,QProgressBar,QComboBox,QLineEdit,QDialog,QDialogButtonBox,
    QFormLayout,QPlainTextEdit,QMessageBox,QCheckBox,QSlider,QInputDialog,QApplication)
import company as co
from engine import PHASES,agent_order,new_agent,validate_agent_name,check_seat,MAX_EXECUTIVES
from watch_rules import (STAGES, RED, ORANGE, YELLOW, GREEN, NEUTRAL, ORDER_COLORS, STATUS_COLORS, STAGE_COLORS, percent_color, set_stage, BOARD, CEO, team_members, memberships, save_team, delete_team, set_memberships)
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
PALETTE=ORDER_COLORS

def setup_watch(state):
    company=co.setup(state);w=company.setdefault("watch",{})
    w.setdefault("personal",[]);w.setdefault("pin",False);w.setdefault("tab","Projects")
    w.setdefault("plans",{});w.setdefault("members",{});w.setdefault("agenda_note","")
    w.setdefault("team_details",{})
    for p in state["projects"].values():p["company"]["watch_stage"]=STAGES[p["phase"]]
    return w

def project_percent(project):
    c=project["company"];manual=c.get("watch_progress")
    if isinstance(manual,int) and 0<=manual<=100:return manual,"CEO estimate"
    n,total=co.progress(project)
    if total:return round(100*n/total),"Approved milestones"
    return None,"Not set"

def usage_percent(data,name):
    n=data["members"].get(name,{}).get("usage")
    return n if isinstance(n,int) and 0<=n<=100 else None

class HealthBar(QSlider):
    """Direct click/drag, keyboard-accessible percentage control."""
    def __init__(self,value,color,changed,caption,unknown="Set %"):
        super().__init__(Qt.Orientation.Horizontal)
        self.setRange(0,100);self.setValue(value if value is not None else 0)
        self.setAccessibleName(caption);self.setToolTip("Click or drag to set the percentage. Arrow keys also work.")
        self.setFixedHeight(22);self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.set_color(color)
        self.changed=changed;self.dragging=False;self.known=value is not None
        self.sliderReleased.connect(self.commit)
    def set_color(self,color):
        self.setStyleSheet("QSlider::groove:horizontal {height:16px;background:#dce5ef;border-radius:7px;} QSlider::sub-page:horizontal {background:"+color+";border-radius:7px;} QSlider::handle:horizontal {background:white;border:2px solid "+color+";width:10px;margin:-1px 0;border-radius:5px;} QSlider::add-page:horizontal {background:#dce5ef;border-radius:7px;}")
    def commit(self):
        self.known=True;self.changed(self.value())
    def pointer(self,event):
        self.setValue(max(0,min(100,round(100*event.position().x()/max(1,self.width()-1)))))
    def mousePressEvent(self,event):
        if event.button()==Qt.MouseButton.LeftButton:
            self.dragging=True;self.setFocus();self.pointer(event);event.accept()
        else:super().mousePressEvent(event)
    def mouseMoveEvent(self,event):
        if self.dragging:self.pointer(event);event.accept()
        else:super().mouseMoveEvent(event)
    def mouseReleaseEvent(self,event):
        if self.dragging:
            self.pointer(event);self.dragging=False;self.commit();event.accept()
        else:super().mouseReleaseEvent(event)
    def keyPressEvent(self,event):
        before=self.value();super().keyPressEvent(event)
        if self.value()!=before:self.commit()

def totals(tasks):
    return {k:sum(t.get("status")==k for t in tasks) for k in co.STATUSES}

def box():
    w=QFrame();w.setObjectName("watchCard");v=QVBoxLayout(w);v.setContentsMargins(10,7,10,7);v.setSpacing(3);return w,v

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
        self.setStyleSheet(STYLE);self.scope="Company";self.show_done=False;self.tab="Projects"
        self.plan_date=date.today().isoformat()
        v=QVBoxLayout(self);v.setContentsMargins(10,10,10,9);v.setSpacing(8)
        head=QFrame();head.setObjectName("watchHeader");hb=QVBoxLayout(head);hb.setContentsMargins(12,10,12,10)
        h=row();h.addWidget(lbl("GENESIS  /  WATCH","watchTitle"),1)
        self.pin=btn("Pin",self.toggle_pin);self.pin.setCheckable(True);self.pin.setChecked(self.data["pin"]);self.pin.setToolTip("Keep this window above other windows");h.addWidget(self.pin)
        h.addWidget(btn("HQ ↗",lambda:self.host.show_hq()));hb.addLayout(h)
        self.subtitle=lbl("CEO DESKTOP  •  "+date.today().strftime("%a, %b %d"));hb.addWidget(self.subtitle);v.addWidget(head)
        nav=row();self.tabs={}
        for t in ("Projects","Orders","Hierarchy","Gameplan"):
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
        {"Projects":self.projects,"Orders":self.orders,"Hierarchy":self.team,"Gameplan":self.gameplan}[self.tab]()
        self.content.addStretch();self.scroll.verticalScrollBar().setValue(pos)
    def section(self,t,action=None):
        h=row();h.addWidget(lbl(t,"watchSection"),1)
        if action:h.addWidget(btn(action[0],action[1],True))
        self.content.addLayout(h)
    def orders(self):
        work=self.company["tasks"];counts=totals(work)
        h=row()
        for label,n,color in [("Open",len(co.priority_tasks(work)),ORANGE),("Review",counts["Review"],YELLOW),("Blocked",counts["Blocked"],RED)]:
            w,v=box();a=lbl(n,"watchNumber");a.setStyleSheet("color:"+color);v.addWidget(a);v.addWidget(lbl(label,"watchMuted"));h.addWidget(w,1)
        self.content.addLayout(h)
        self.section("Open work orders",("+ Add",self.add_company))
        w,v=box();v.addWidget(segmented(counts));v.addWidget(lbl("Ready / blocked: red  •  Working: orange  •  Review: yellow  •  Approved: green","watchMuted"));self.content.addWidget(w)
        remote=self.company["sync"].get("github",{})
        if "issues" in remote.get("sections",{}):
            self.content.addWidget(lbl("GitHub: "+str(len(remote["sections"]["issues"]))+" recent open issues (separate from local orders)","watchMuted"))
        h=row();h.addWidget(btn("HQ agenda",lambda:open_link(co.HQ+"/issues/186")))
        if not self.company.get("baseline_imported"):h.addWidget(btn("Load starter orders",self.load_baseline))
        h.addStretch();self.content.addLayout(h)
        done=QCheckBox("Show approved");done.setChecked(self.show_done);done.toggled.connect(self.toggle_done);self.content.addWidget(done)
        tasks=co.priority_tasks(work)
        if self.show_done:tasks += [t for t in work if t["status"]=="Approved"]
        if not tasks:self.content.addWidget(lbl("No local orders. Add an order or load the starter agenda.","watchMuted"))
        for t in tasks:self.task_row(t,False)
    def add_company(self):
        self.edit_task(co.new_task(self.state["selected"],"","Code"),False,True)
    def plan_items(self):
        return self.data["plans"].setdefault(self.plan_date,[])
    def add_plan(self,title,source=None):
        import uuid
        title=title.strip()
        if not title:return
        self.plan_date=date.today().isoformat()
        items=self.plan_items()
        if source and any(x.get("source")==source for x in items):return
        items.append({"id":uuid.uuid4().hex,"title":title,"done":False,"source":source})
        self.host.persist();self.refresh()
    def plan_from_order(self,t):
        self.add_plan(t["project"]+" — "+t["title"],t["id"])
    def gameplan(self):
        self.plan_date=date.today().isoformat()
        items=self.plan_items();done=sum(x["done"] for x in items)
        w,v=box();h=row();h.addWidget(lbl("Today's gameplan","watchSection"),1);h.addWidget(tag(f"{done}/{len(items)} done","#19845e"));v.addLayout(h)
        v.addWidget(meter(done,len(items),"#19845e"))
        self.content.addWidget(w)
        b=self.company.get("briefing",{})
        self.section("My priorities",("+ Add",self.quick_plan))
        for i,item in enumerate(items):
            w,v=box();h=row();check=QCheckBox();check.setChecked(item["done"]);check.clicked.connect(lambda checked,x=item:self.finish_plan(x,checked));h.addWidget(check);h.addWidget(lbl(item["title"]),1)
            h.addWidget(btn("↑",partial(self.move_plan,i,-1)));h.addWidget(btn("↓",partial(self.move_plan,i,1)));h.addWidget(btn("Edit",partial(self.edit_plan,item)));v.addLayout(h);self.content.addWidget(w)
        if not items:self.content.addWidget(lbl("Add your priorities or pick an open order below.","watchMuted"))
        earlier=sorted(d for d in self.data["plans"] if d<self.plan_date)
        if earlier and any(not x["done"] for x in self.data["plans"][earlier[-1]]):
            self.content.addWidget(btn("Bring forward unfinished tasks",partial(self.carry_plan,earlier[-1])))
        self.section("Agenda",("Edit note",self.edit_agenda))
        note=self.data.get("agenda_note","")
        if note:self.content.addWidget(lbl(note))
        if b:
            self.content.addWidget(lbl("6:30 briefing • "+str(b.get("overdue",0))+" overdue • "+str(b.get("recent_failures",0))+" recent failed runs","watchMuted"))
        self.content.addWidget(btn("Open master work register",lambda:open_link(co.HQ+"/issues/186")))
        for t in co.priority_tasks(self.company["tasks"])[:12]:
            w,v=box();h=row();h.addWidget(lbl(t["project"]+" — "+t["title"]),1);h.addWidget(btn("+ Plan",partial(self.plan_from_order,t)));v.addLayout(h);self.content.addWidget(w)
        self.section("Personal to-dos",("+ Add",lambda:self.edit_task(co.new_task("Personal","","Business"),True,True)))
        for t in co.priority_tasks(self.data["personal"]):
            w,v=box();h=row();h.addWidget(lbl(t["title"]),1);h.addWidget(btn("+ Plan",lambda t=t:self.add_plan(t["title"],"personal:"+t["id"])));h.addWidget(btn("Edit",partial(self.edit_task,t,True)));v.addLayout(h);self.content.addWidget(w)
    def quick_plan(self):
        value,ok=QInputDialog.getText(self,"Add priority","What needs doing?")
        if ok:self.add_plan(value)
    def edit_agenda(self):
        value,ok=QInputDialog.getMultiLineText(self,"Agenda","Company agenda / priorities",self.data["agenda_note"])
        if ok:self.data["agenda_note"]=value;self.host.persist();self.refresh()
    def finish_plan(self,item,value):
        item["done"]=value;self.host.persist();self.refresh()
    def move_plan(self,i,delta):
        items=self.plan_items();j=i+delta
        if 0<=j<len(items):items[i],items[j]=items[j],items[i];self.host.persist();self.refresh()
    def edit_plan(self,item):
        d,f=form(self,"Edit priority");title=field(item["title"]);f.addRow("Task",title)
        def remove():
            if QMessageBox.question(d,"Remove","Remove from today's plan?") == QMessageBox.StandardButton.Yes:
                self.plan_items().remove(item);self.host.persist();d.reject();self.refresh()
        f.addRow(btn("Remove",remove))
        if d.exec() and title.text().strip():item["title"]=title.text().strip();self.host.persist();self.refresh()
    def carry_plan(self,day):
        import uuid
        items=self.plan_items()
        for x in self.data["plans"][day]:
            if not x["done"] and not any(y["title"]==x["title"] for y in items):
                items.append(dict(x,id=uuid.uuid4().hex))
        self.host.persist();self.refresh()
    def load_baseline(self):
        self.host.ceo.load_baseline();self.refresh()
    def task_row(self,t,personal):
        w,v=box();h=row()
        check=QCheckBox();check.setChecked(t["status"]=="Approved");check.setToolTip("Mark complete" if personal else "CEO approval")
        check.clicked.connect(lambda value,task=t,p=personal:self.complete(task,p,value));h.addWidget(check)
        title=lbl(t["title"]);title.setStyleSheet("font-weight:600;");h.addWidget(title,1)
        h.addWidget(btn("Edit",partial(self.edit_task,t,personal)));v.addLayout(h)
        h=row();h.addWidget(lbl("Personal" if personal else t["project"],"watchMuted"),1)
        h.addWidget(tag(t["status"],PALETTE.get(t["status"],NEUTRAL)));v.addLayout(h)
        extra=[t["category"],t["priority"]]
        if t.get("owner"):extra.append(t["owner"])
        if t.get("due"):extra.append(("Overdue " if co.due_state(t) else "Due ")+t["due"])
        v.addWidget(lbl(" • ".join(extra),"watchMuted"))
        if not personal and t["status"]!="Approved":v.addWidget(btn("+ Today\u0027s gameplan",partial(self.plan_from_order,t)))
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
        ps=self.state["projects"];work=self.company["tasks"];counts=totals(work)
        h=row()
        for title,value,color in [("Projects",len(ps),NEUTRAL),("Open orders",len(co.priority_tasks(work)),ORANGE),("Blocked",counts["Blocked"],RED)]:
            w,v=box();a=lbl(value,"watchNumber");a.setStyleSheet("color:"+color);v.addWidget(a);v.addWidget(lbl(title,"watchMuted"));h.addWidget(w,1)
        self.content.addLayout(h)
        self.section("Project status",("+ Project",self.add_project))
        if not self.company.get("baseline_imported"):self.content.addWidget(btn("Load starter agenda",self.load_baseline))
        self.content.addWidget(lbl("Drag health bars to update • Edit for stage and status • * Confirm suggested stage","watchMuted"))
        for name,p in ps.items():
            c=p["company"];w,v=box();h=row();h.addWidget(lbl(name,"watchSection"),1)
            phase=STAGES[p["phase"]];status_color=STATUS_COLORS.get(c["status"],RED)
            h.addWidget(btn("Edit",partial(self.edit_project,name)));v.addLayout(h)
            value,source=project_percent(p);color=percent_color(value)
            h=row();pct=tag(f"{value}%" if value is not None else "Set %",color)
            orders=[t for t in work if t["project"]==name]
            detail=" • "+str(len(co.priority_tasks(orders)))+" open"
            info=lbl(source+detail,"watchMuted")
            bar=HealthBar(value,color,lambda n:None,name+" progress");bar.changed=lambda n,p=p,pct=pct,info=info,detail=detail,bar=bar:self.set_progress(p,n,pct,info,detail,bar)
            bar.valueChanged.connect(lambda n,bar=bar,pct=pct:self.preview_meter(n,bar,pct,""))
            h.addWidget(bar,1);h.addWidget(pct);v.addLayout(h)
            h=row();h.addWidget(tag(str(p["phase"]+1)+". "+phase+(" *" if c.get("watch_stage_suggested") else ""),STAGE_COLORS[phase]),1);h.addWidget(tag(c["status"],status_color));v.addLayout(h)
            v.addWidget(info)
            self.content.addWidget(w)
        snapshot=self.company["sync"].get("github",{})
        builds=snapshot.get("sections",{}).get("builds",[])
        if builds:
            w,v=box();v.addWidget(lbl("GitHub activity","watchSection"))
            v.addWidget(lbl(str(sum(b["detail"]=="in_progress" for b in builds))+" active builds • "+str(sum(b["detail"]=="failure" for b in builds))+" recent failed runs","watchMuted"))
            v.addWidget(lbl("Last update: "+snapshot.get("time","Not synced"),"watchMuted"));self.content.addWidget(w)
    def preview_meter(self,value,bar,pct,suffix):
        color=percent_color(value);bar.set_color(color);pct.setText(str(value)+"%"+suffix);pct.setStyleSheet("QLabel {color:"+color+";font-weight:700;font-size:12px;}")
    def set_progress(self,p,value,pct,info=None,detail="",bar=None):
        p["company"]["watch_progress"]=value;pct.setText(str(value)+"%")
        if bar:self.preview_meter(value,bar,pct,"")
        if info:info.setText("CEO estimate"+detail)
        self.host.persist()
    def add_project(self):
        self.host.ceo.new_project();setup_watch(self.state);self.refresh()
    def edit_project(self,name):
        p=self.state["projects"][name];c=p["company"];d,f=form(self,name)
        stage=combo(STAGES,STAGES[p["phase"]]);status=combo(["Not reviewed","Active","Testing","Awaiting approval","Blocked","Live","On hold"],c["status"])
        nxt=field(c["next"]);lead=combo(["Unassigned"]+list(self.state["agents"]),c["lead"] or "Unassigned")
        milestones=QPlainTextEdit("\n".join(("[x] " if m["done"] else "[ ] ")+m["title"] for m in c["milestones"]));milestones.setMinimumHeight(100)
        progress=field(str(c.get("watch_progress","")));progress.setPlaceholderText("0–100; blank = milestones")
        f.addRow("Project level",stage);f.addRow(lbl("Set up = outline, standards and organization.","watchMuted"));f.addRow("Status",status);f.addRow("Progress %",progress);f.addRow("Next step",nxt);f.addRow("Lead",lead)
        f.addRow(lbl("Milestones: one per line. [x] means approved.","watchMuted"));f.addRow(milestones)
        f.addRow(lbl("For file links and detailed settings, open HQ → Projects.","watchMuted"))
        while d.exec():
            raw=progress.text().strip()
            if raw and (not raw.isdigit() or not 0<=int(raw)<=100):QMessageBox.warning(d,"Progress","Enter 0–100 or leave blank.");continue
            if raw:c["watch_progress"]=int(raw)
            else:c.pop("watch_progress",None)
            set_stage(p,stage.currentText())
            c.update(status=status.currentText(),next=nxt.text().strip(),lead="" if lead.currentText()=="Unassigned" else lead.currentText())
            c["milestones"]=[{"title":s[4:].strip() if s.startswith(("[x] ","[ ] ")) else s.strip(),"done":s.startswith("[x] ")} for s in milestones.toPlainText().splitlines() if s.strip()]
            self.host.persist();break
        self.host.render_phases();self.refresh()
    def team(self):
        self.section("Company hierarchy",("+ Member",self.add_member))
        w,v=box();v.addWidget(lbl("Mark • Founder & CEO","watchSection"));v.addWidget(lbl("Executive board","watchMuted"));self.content.addWidget(w)
        configs=self.state["agents"]
        self.content.addWidget(lbl("AI usage: amount USED. Red = low • orange • yellow • green = high. Manual estimates.","watchMuted"))
        for i in range(1,7):
            n=next((n for n,c in configs.items() if c["executive"] and c["rank"]==i),None)
            if n:self.member_row(n)
            else:
                w,v=box();h=row();h.addWidget(lbl(f"Seat {i} — Vacant","watchMuted"),1);h.addWidget(btn("+",partial(self.add_member,i)));v.addLayout(h);self.content.addWidget(w)
        self.section("Teams",("+ Team",self.edit_team))
        for name in self.state["teams"]:
            if name==BOARD:continue
            self.team_card(name)
        self.section("Supporting members",("+ Member",self.add_member))
        for n in sorted((n for n,c in configs.items() if not c["executive"]),key=lambda n:agent_order(n,configs)):self.member_row(n)
    def member_row(self,n):
        c=self.state["agents"][n];meta=self.data["members"].setdefault(n,{})
        w,v=box();h=row();h.addWidget(lbl((f'{c["rank"]}. ' if c["executive"] else "")+n,"watchSection"),1);h.addWidget(btn("Edit",partial(self.edit_member,n)));v.addLayout(h)
        v.addWidget(lbl(c["role"]+(" • Reports to "+meta["reports_to"] if not c["executive"] and meta.get("reports_to") else ""),"watchMuted"))
        value=usage_percent(self.data,n);color=percent_color(value)
        h=row();pct=tag(f"{value}% used" if value is not None else "Set %",color)
        bar=HealthBar(value,color,lambda x:None,n+" manual usage");bar.changed=lambda x,n=n,pct=pct,bar=bar:self.set_usage(n,x,pct,bar)
        bar.valueChanged.connect(lambda x,bar=bar,pct=pct:self.preview_meter(x,bar,pct," used"))
        h.addWidget(bar,1);h.addWidget(pct);v.addLayout(h)
        work=meta.get("working_on","");orders=[t for t in self.company["tasks"] if t["owner"]==n]
        v.addWidget(lbl((work+" • " if work else "")+str(len(co.priority_tasks(orders)))+" open orders","watchMuted"))
        groups=memberships(self.state,n)
        if groups:v.addWidget(lbl("Teams: "+", ".join(groups),"watchMuted"))
        self.content.addWidget(w)
    def set_usage(self,n,value,pct,bar=None):
        self.data["members"].setdefault(n,{})["usage"]=value;pct.setText(f"{value}% used");self.host.persist()
        color=percent_color(value)
        pct.setStyleSheet("QLabel {color:"+color+";font-weight:700;font-size:12px;}")
        if bar:bar.set_color(color)
    def team_card(self,name):
        members=team_members(self.state,name);details=self.data["team_details"].get(name,{})
        w,v=box();h=row();h.addWidget(lbl(name,"watchSection"),1);h.addWidget(btn("Edit",partial(self.edit_team,name)));v.addLayout(h)
        lead=details.get("lead","");v.addWidget(lbl(str(len(members))+" members • Lead: "+(lead if lead in members else "Unassigned"),"watchMuted"))
        if members:v.addWidget(lbl(", ".join(members)))
        if details.get("purpose"):v.addWidget(lbl(details["purpose"],"watchMuted"))
        self.content.addWidget(w)
    def edit_team(self,old=None):
        if self.host.worker:return
        if old==BOARD:return
        d,f=form(self,"Edit team" if old else "New team");details=self.data["team_details"].get(old,{})
        name=field(old or "");purpose=field(details.get("purpose",""));lead=combo(["Unassigned"]+list(self.state["agents"]),details.get("lead") or "Unassigned")
        f.addRow("Team name",name);f.addRow("Purpose",purpose);f.addRow("Lead",lead)
        current=team_members(self.state,old) if old else [];checks={}
        members_box=QScrollArea();members_box.setWidgetResizable(True);members_box.setMinimumHeight(140);members_box.setMaximumHeight(240)
        inner=QWidget();layout=QVBoxLayout(inner)
        for n in sorted(self.state["agents"],key=lambda n:agent_order(n,self.state["agents"])):
            check=QCheckBox(n);check.setChecked(n in current);checks[n]=check;layout.addWidget(check)
        layout.addStretch();members_box.setWidget(inner);f.addRow("Members",members_box)
        if old:
            def remove():
                if QMessageBox.question(d,"Remove team","Remove this team? Members and work orders are kept.")==QMessageBox.StandardButton.Yes:
                    delete_team(self.state,old);self.host.persist();self.host.refresh_teams();d.reject();self.refresh()
            f.addRow(btn("Remove team",remove))
        while d.exec():
            try:save_team(self.state,old,name.text(),[n for n,x in checks.items() if x.isChecked()],"" if lead.currentText()=="Unassigned" else lead.currentText(),purpose.text())
            except ValueError as e:QMessageBox.warning(d,"Check team",str(e));continue
            self.host.persist();self.host.refresh_teams();self.refresh();return
    def add_member(self,seat=None):
        if self.host.worker:return
        name,ok=QInputDialog.getText(self,"Add member","Name (letters, digits, hyphen or underscore)")
        if not ok:return
        name=name.strip()
        try:validate_agent_name(name,self.state["agents"])
        except ValueError as e:QMessageBox.warning(self,"Name",str(e));return
        cfg=new_agent(seat if seat else 7,bool(seat))
        self.edit_member(name,cfg)
    def edit_member(self,n,creating_cfg=None):
        if self.host.worker:return
        configs=self.state["agents"];c=creating_cfg if creating_cfg is not None else configs[n];meta=dict(self.data["members"].get(n,{}))
        d,f=form(self,n);role=field(c["role"]);position=combo(["Supporting team"]+[f"Executive {i}" for i in range(1,7)],f'Executive {c["rank"]}' if c["executive"] else "Supporting team")
        report=combo(["Mark / CEO"]+[x for x,a in configs.items() if x!=n and a["executive"]],meta.get("reports_to","Mark / CEO"))
        task=field(meta.get("working_on",""));usage=field(str(meta.get("usage","")));usage.setPlaceholderText("0–100; blank = unknown")
        for k,x in [("Role",role),("Position",position),("Reports to (support)",report),("Working on",task),("Usage %",usage)]:f.addRow(k,x)
        team_checks={}
        current=memberships(self.state,n)
        for name in self.state["teams"]:
            if name==BOARD:continue
            check=QCheckBox(name);check.setChecked(name in current);team_checks[name]=check;f.addRow(check)
        while d.exec():
            raw=usage.text().strip()
            if not role.text().strip() or (raw and (not raw.isdigit() or not 0<=int(raw)<=100)):
                QMessageBox.warning(d,"Check member","Enter a role and usage between 0 and 100, or leave usage blank.");continue
            executive=position.currentIndex()>0;rank=position.currentIndex() if executive else 7
            occupied=next((x for x,a in configs.items() if x!=n and a["executive"] and a["rank"]==rank),None) if executive else None
            if occupied and QMessageBox.question(d,"Move seat",f"Move {occupied} to {'seat '+str(c['rank']) if c['executive'] and creating_cfg is None else 'the supporting team'}?")!=QMessageBox.StandardButton.Yes:continue
            if occupied:
                configs[occupied]["executive"]=c["executive"] and creating_cfg is None
                configs[occupied]["rank"]=c["rank"] if configs[occupied]["executive"] else 7
            c.update(role=role.text().strip(),executive=executive,rank=rank);configs[n]=c
            # Supporting members always report to CEO or a currently seated executive.
            for name,m in self.data["members"].items():
                if m.get("reports_to") not in ["Mark / CEO",""] and not configs.get(m.get("reports_to"),{}).get("executive"):
                    m["reports_to"]="Mark / CEO"
            meta.update(reports_to="" if executive else report.currentText() if configs.get(report.currentText(),{}).get("executive") else "Mark / CEO",working_on=task.text().strip())
            if raw:meta["usage"]=int(raw)
            else:meta.pop("usage",None)
            self.data["members"][n]=meta
            set_memberships(self.state,n,[name for name,check in team_checks.items() if check.isChecked()])
            if creating_cfg is not None:self.host.keys[n]=""
            self.host.persist();self.host.refresh_agents();self.host.refresh_teams();self.host.render_pills();self.refresh();return
