"""Private desktop watch view. Uses the same local state and sync controller as HQ."""
from datetime import date,datetime
from functools import partial
from PySide6.QtCore import Qt, QTimer, QRectF
from PySide6.QtGui import QPainter, QColor, QPen
from PySide6.QtWidgets import (QWidget,QVBoxLayout,QHBoxLayout,QGridLayout,QFrame,QLabel,
    QPushButton,QScrollArea,QProgressBar,QComboBox,QLineEdit,QDialog,QDialogButtonBox,
    QFormLayout,QPlainTextEdit,QMessageBox,QCheckBox,QSlider,QInputDialog,QApplication,QSizePolicy)
import company as co
from engine import PHASES,agent_order,new_agent,validate_agent_name,check_seat,MAX_EXECUTIVES
from watch_rules import (STAGES, RED, ORANGE, YELLOW, GREEN, NEUTRAL, ORDER_COLORS, STATUS_COLORS, STAGE_COLORS, percent_color, usage_color, set_stage, BOARD, CEO, team_members, memberships, save_team, delete_team, set_memberships)
from ceo import lbl,btn,row,clear,combo,field,open_link

STYLE="""
QWidget {background:#f1f5fb;color:#172b46;font: 13px 'Segoe UI';}
QFrame#watchHeader {background:#173761;border-radius:12px;}
QFrame#watchHeader QLabel {background:transparent;color:white;}
QLabel#watchTitle {font-size:19px;font-weight:700;}
QLabel#watchNumber {font-size:25px;font-weight:700;}
QLabel#watchSection {font-size:14px;font-weight:700;}
QLabel#watchMuted {color:#536780;font-size:12px;}
QLabel#watchMuted {color:#536780;font-size:12px;}
QFrame#watchCard {background:white;border:1px solid #dce5f1;border-radius:8px;}
QFrame#watchCard QLabel,QFrame#watchCard QCheckBox {background:transparent;}
QPushButton {background:white;color:#234266;border:1px solid #c4d3e6;border-radius:7px;padding:5px 7px;font-weight:600;}
QPushButton:hover {background:#e1eeff;}
QPushButton:checked,QPushButton#ceoprimary {background:#225eb2;color:white;border-color:#225eb2;}
QComboBox,QLineEdit,QPlainTextEdit {background:white;color:#172b46;border:1px solid #bbcadc;border-radius:6px;padding:7px;}
QPushButton#watchName {text-align:left;background:transparent;border:0;padding:3px 2px;color:#172b46;}
QPushButton#watchName:hover {background:#e6eef8;color:#225eb2;}
QPushButton#watchPlus {background:#e7effb;color:#225eb2;border:0;padding:2px;font-size:17px;font-weight:700;}
QPushButton#watchPlus:hover {background:#cddff7;}
QPushButton#watchTab {background:#e2eaf5;color:#405776;border:1px solid #cdd9e8;border-radius:7px;font-weight:700;padding:7px 4px;}
QPushButton#watchTab:checked {background:#173761;color:white;border:1px solid #173761;}
QPushButton#watchLock {background:#f0f4f9;border:1px solid #d6e0ec;border-radius:5px;padding:1px;font: 12px "Segoe UI Emoji";}
QPushButton#watchLock:checked {background:#fff1cf;color:#815500;border-color:#d8a62c;}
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
    """Compact game-style meter; no exposed slider handle. Commit on release."""
    def __init__(self,value,color,changed,caption,unknown="Set %"):
        super().__init__(Qt.Orientation.Horizontal)
        self.setRange(0,100);self.setValue(value if value is not None else 0)
        self.setAccessibleName(caption);self.setToolTip("Click or drag to update. Arrow keys also work.")
        self.setFixedHeight(17);self.setMinimumWidth(54);self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.changed=changed;self.dragging=False;self.known=value is not None;self.color=color;self.locked=True
        self.setFocusPolicy(Qt.FocusPolicy.NoFocus);self.setCursor(Qt.CursorShape.ArrowCursor)
        self.setToolTip("Locked. Use the lock button to edit.")
        self.lock_button=None
        self.sliderReleased.connect(self.commit);self.valueChanged.connect(lambda _value:self.update())
    def set_locked(self,locked):
        self.locked=bool(locked);self.dragging=False
        self.setFocusPolicy(Qt.FocusPolicy.NoFocus if locked else Qt.FocusPolicy.StrongFocus)
        self.setCursor(Qt.CursorShape.ArrowCursor if locked else Qt.CursorShape.PointingHandCursor)
        self.setToolTip("Locked. Use the lock button to edit." if locked else "Unlocked. Click or drag to update; automatically locks after editing.")
        if locked:self.clearFocus()
        if self.lock_button:self.lock_button.show_locked(locked)
        self.update()
    def set_color(self,color):
        self.color=color;self.update()
    def paintEvent(self,event):
        painter=QPainter(self);painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        rect=QRectF(1,3,max(1,self.width()-2),max(1,self.height()-6))
        painter.setPen(Qt.PenStyle.NoPen);painter.setBrush(QColor("#dce5ef"));painter.drawRoundedRect(rect,3,3)
        if self.value()>0:
            fill=QRectF(rect);fill.setWidth(rect.width()*self.value()/100)
            painter.setBrush(QColor(self.color));painter.drawRoundedRect(fill,3,3)
        if self.hasFocus():
            painter.setBrush(Qt.BrushStyle.NoBrush);painter.setPen(QPen(QColor("#24589b"),1));painter.drawRoundedRect(rect,3,3)
        painter.end()
    def commit(self):
        if self.locked:return
        self.known=True;self.changed(self.value());self.set_locked(True)
    def pointer(self,event):
        self.setValue(max(0,min(100,round(100*event.position().x()/max(1,self.width()-1)))))
    def mousePressEvent(self,event):
        if self.locked:event.ignore();return
        if event.button()==Qt.MouseButton.LeftButton:
            self.dragging=True;self.setFocus();self.pointer(event);event.accept()
        else:super().mousePressEvent(event)
    def mouseMoveEvent(self,event):
        if self.locked:event.ignore();return
        if self.dragging:self.pointer(event);event.accept()
        else:super().mouseMoveEvent(event)
    def mouseReleaseEvent(self,event):
        if self.locked:event.ignore();return
        if self.dragging:
            self.pointer(event);self.dragging=False;self.commit();event.accept()
        else:super().mouseReleaseEvent(event)
    def keyPressEvent(self,event):
        if self.locked:event.ignore();return
        before=self.value();super().keyPressEvent(event)
        if self.value()!=before:self.commit()
    def wheelEvent(self,event):
        event.ignore()

class PhaseBar(HealthBar):
    """Six actual project levels, not an estimated completion percentage."""
    def __init__(self,phase,changed,caption):
        super().__init__(phase,STAGE_COLORS[STAGES[phase]],changed,caption)
        self.setRange(0,len(STAGES)-1);self.setValue(phase);self.setSingleStep(1);self.setPageStep(1)
        self.setMinimumWidth(86)
        self.setToolTip("Locked project level. Unlock to select: "+ " → ".join(STAGES))
    def pointer(self,event):
        self.setValue(max(0,min(len(STAGES)-1,int(len(STAGES)*event.position().x()/max(1,self.width())))))
    def paintEvent(self,event):
        painter=QPainter(self);painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        gap=2;unit=max(1,(self.width()-2-gap*(len(STAGES)-1))/len(STAGES))
        painter.setPen(Qt.PenStyle.NoPen)
        for i,stage in enumerate(STAGES):
            painter.setBrush(QColor(STAGE_COLORS[STAGES[self.value()]] if i<=self.value() else "#dce5ef"))
            painter.drawRoundedRect(QRectF(1+i*(unit+gap),3,unit,max(1,self.height()-6)),2,2)
        if self.hasFocus():
            painter.setBrush(Qt.BrushStyle.NoBrush);painter.setPen(QPen(QColor("#24589b"),1))
            painter.drawRoundedRect(QRectF(0,1,self.width()-1,self.height()-2),3,3)
        painter.end()

class NameButton(QPushButton):
    """Clickable label, elided to stay inside a narrow widget."""
    def __init__(self,name,action,tip=None):
        super().__init__(name);self.full=name
        self.setObjectName("watchName");self.setToolTip(tip or name);self.setAccessibleName(name)
        self.setMinimumWidth(0);self.setSizePolicy(QSizePolicy.Policy.Ignored,QSizePolicy.Policy.Fixed)
        self.clicked.connect(lambda checked=False:action())
    def resizeEvent(self,event):
        super().resizeEvent(event)
        self.setText(self.fontMetrics().elidedText(self.full,Qt.TextElideMode.ElideRight,max(0,self.width()-7)))

def plus(action,tip):
    b=btn("+",action);b.setObjectName("watchPlus");b.setFixedSize(26,25)
    b.setAccessibleName(tip);b.setToolTip(tip);return b

class EditLock(QPushButton):
    """Unlocks only the adjacent control; no global editing mode."""
    def __init__(self,change,caption):
        super().__init__();self.change=change;self.caption=caption
        self.setObjectName("watchLock");self.setCheckable(True);self.setFixedSize(25,25)
        self.clicked.connect(lambda checked:self.toggle(checked));self.show_locked(True)
    def show_locked(self,locked):
        self.setChecked(not locked);self.setText("🔒" if locked else "🔓")
        text=("Unlock " if locked else "Lock ")+self.caption
        self.setToolTip(text);self.setAccessibleName(text)
    def toggle(self,unlocked):
        self.show_locked(not unlocked);self.change(not unlocked)

def meter_lock(bar,caption):
    lock=EditLock(bar.set_locked,caption);bar.lock_button=lock;return lock

def control_lock(widgets,caption):
    """Quick checklist and reorder actions also require an explicit unlock."""
    def set_locked(locked):
        for widget in widgets:widget.setEnabled(not locked)
    set_locked(True)
    return EditLock(set_locked,caption)

def compact_row():
    h=QHBoxLayout();h.setContentsMargins(0,0,0,0);h.setSpacing(5);return h

def totals(tasks):
    return {k:sum(t.get("status")==k for t in tasks) for k in co.STATUSES}

def box():
    w=QFrame();w.setObjectName("watchCard");v=QVBoxLayout(w);v.setContentsMargins(8,5,8,5);v.setSpacing(2);return w,v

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
        self.setStyleSheet(STYLE);self.scope="Company";self.show_done=False;self.tab="Projects";self.expanded_teams=set();self.active_project=None
        self.plan_date=date.today().isoformat()
        v=QVBoxLayout(self);v.setContentsMargins(8,8,8,7);v.setSpacing(5)
        head=QFrame();head.setObjectName("watchHeader");hb=QVBoxLayout(head);hb.setContentsMargins(10,6,10,6);hb.setSpacing(2)
        h=row();h.addWidget(lbl("GENESIS  /  WATCH","watchTitle"),1)
        self.pin=btn("Pin",self.toggle_pin);self.pin.setCheckable(True);self.pin.setChecked(self.data["pin"]);self.pin.setToolTip("Keep this window above other windows");h.addWidget(self.pin)
        h.addWidget(btn("HQ ↗",lambda:self.host.show_hq()));hb.addLayout(h)
        self.subtitle=lbl("CEO DESKTOP  •  "+date.today().strftime("%a, %b %d"));hb.addWidget(self.subtitle);v.addWidget(head)
        nav=row();self.tabs={}
        for t,caption in (("Projects","Projects"),("Agenda","Agenda"),("Orders","Orders"),("Hierarchy","Hierarchy")):
            x=btn(caption,partial(self.change_tab,t));x.setObjectName("watchTab");x.setCheckable(True);x.setMinimumHeight(38);self.tabs[t]=x;nav.addWidget(x,1)
        self.scroll=QScrollArea();self.scroll.setWidgetResizable(True);self.scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.body=QWidget();self.content=QVBoxLayout(self.body);self.content.setContentsMargins(2,0,2,0);self.content.setSpacing(5);self.scroll.setWidget(self.body);v.addWidget(self.scroll,1)
        foot=row();self.sync_text=lbl("Sync paused","watchMuted");foot.addWidget(self.sync_text,1)
        foot.addWidget(btn("Refresh",self.refresh_remote));v.addLayout(foot)
        v.addLayout(nav)
        self.refresh()
    def toggle_pin(self):
        self.data["pin"]=not self.data["pin"];self.pin.setChecked(self.data["pin"]);self.host.persist();self.host.apply_watch_pin()
    def refresh_remote(self):
        self.host.ceo.refresh_all();self.refresh()
    def change_tab(self,t):
        self.active_project=None
        self.tab={"Overview":"Projects","Gameplan":"Agenda"}.get(t,t);self.data["tab"]=self.tab;self.host.persist();self.refresh();self.scroll.verticalScrollBar().setValue(0)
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
        if self.tab=="Projects" and self.active_project in self.state["projects"]:self.project_page(self.active_project)
        else:{"Projects":self.projects,"Agenda":self.gameplan,"Orders":self.orders,"Hierarchy":self.team}[self.tab]()
        self.content.addStretch();self.scroll.verticalScrollBar().setValue(pos)
    def section(self,t,action=None):
        h=row();h.addWidget(lbl(t,"watchSection"),1)
        if action:h.addWidget(plus(action[1],action[0]))
        self.content.addLayout(h)
    def panel(self,title,action,tip,destination=None):
        w,v=box();h=compact_row()
        if destination:h.addWidget(NameButton(title+"  ›",lambda:self.change_tab(destination),title),1)
        else:h.addWidget(lbl(title,"watchSection"),1)
        h.addWidget(plus(action,tip));v.addLayout(h);self.content.addWidget(w);return v
    def overview(self):
        work=self.company["tasks"];counts=totals(work)
        self.plan_date=date.today().isoformat();items=self.plan_items()
        v=self.panel("Projects · "+str(len(self.state["projects"])),self.add_project,"Add project","Projects")
        for name,p in self.state["projects"].items():self.project_row(v,name,p)
        v=self.panel("Orders · "+str(len(co.priority_tasks(work)))+" open",self.add_company,"Add work order","Orders")
        h=compact_row()
        for name,color in [("Ready",RED),("In progress",ORANGE),("Review",YELLOW),("Blocked",RED),("Approved",GREEN)]:
            h.addWidget(tag(str(counts[name])+" "+({"In progress":"working","Approved":"done"}.get(name,name.lower())),color),1)
        v.addLayout(h);v.addWidget(segmented(counts))
        top=co.priority_tasks(work)
        if top:
            t=top[0];h=compact_row();h.addWidget(NameButton(t["title"],partial(self.edit_task,t,False),t["project"]+" — "+t["title"]),1);h.addWidget(tag(t["status"],ORDER_COLORS.get(t["status"],NEUTRAL)));v.addLayout(h)
        v=self.panel("Hierarchy · AI usage",self.add_hierarchy,"Add team or member","Hierarchy")
        for n in team_members(self.state,BOARD):self.member_line(v,n)
        teams=sum(t!=BOARD for t in self.state["teams"])
        support=sum(not c["executive"] for c in self.state["agents"].values())
        h=compact_row();h.addWidget(NameButton(f"{teams} teams • {support} supporting",lambda:self.change_tab("Hierarchy")),1);v.addLayout(h)
        done=sum(x["done"] for x in items)
        v=self.panel(f"Gameplan · {done}/{len(items)} done",self.add_plan_menu,"Add today's priority","Gameplan")
        v.addWidget(meter(done,len(items),GREEN))
        for item in [x for x in items if not x["done"]][:2]:
            h=compact_row();check=QCheckBox();check.setChecked(item["done"]);check.clicked.connect(lambda checked,x=item:self.finish_plan(x,checked));h.addWidget(check)
            h.addWidget(NameButton(item["title"],partial(self.edit_plan,item)),1);h.addWidget(control_lock([check],"priority completion"));v.addLayout(h)
        if not items:v.addWidget(lbl("Add a priority from your agenda.","watchMuted"))
    def orders(self):
        work=self.company["tasks"];counts=totals(work)
        v=self.panel(f"{len(co.priority_tasks(work))} open · {counts['Review']} review · {counts['Blocked']} blocked",self.add_company,"Add work order")
        v.addWidget(segmented(counts))
        h=compact_row();h.addWidget(btn("Agenda",lambda:open_link(co.HQ+"/issues/186")))
        if not self.company.get("baseline_imported"):h.addWidget(btn("Load starter orders",self.load_baseline))
        h.addStretch();v.addLayout(h)
        done=QCheckBox("Show approved");done.setChecked(self.show_done);done.toggled.connect(self.toggle_done);v.addWidget(done)
        tasks=co.priority_tasks(work)
        if self.show_done:tasks += [t for t in work if t["status"]=="Approved"]
        if not tasks:v.addWidget(lbl("No local orders. Use + to add one.","watchMuted"))
        for t in tasks:self.task_line(v,t)
    def task_line(self,v,t):
        h=compact_row();check=QCheckBox();check.setChecked(t["status"]=="Approved")
        check.setToolTip("Approve verified work");check.clicked.connect(lambda value,t=t:self.complete(t,False,value));h.addWidget(check)
        title=t["title"];tip=title+"\n"+t["project"]+" • "+(t.get("owner") or "Unassigned")+"\n"+t["priority"]+" • "+t["status"]
        h.addWidget(NameButton(title,partial(self.edit_task,t,False),tip),1)
        status=tag(t["status"],ORDER_COLORS.get(t["status"],NEUTRAL));status.setToolTip(t["project"]);h.addWidget(status)
        if t["status"]!="Approved":h.addWidget(plus(partial(self.plan_from_order,t),"Add to today's gameplan"))
        h.addWidget(control_lock([check],"work order approval"));v.addLayout(h)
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
        v=self.panel(f"Today’s agenda · {done}/{len(items)}",self.add_plan_menu,"Add a daily priority")
        v.addWidget(meter(done,len(items),GREEN))
        for i,item in enumerate(items):
            h=compact_row();check=QCheckBox();check.setChecked(item["done"]);check.clicked.connect(lambda checked,x=item:self.finish_plan(x,checked));h.addWidget(check)
            h.addWidget(NameButton(item["title"],partial(self.edit_plan,item)),1)
            up=btn("↑",partial(self.move_plan,i,-1));up.setFixedWidth(25);up.setEnabled(i>0);h.addWidget(up)
            down=btn("↓",partial(self.move_plan,i,1));down.setFixedWidth(25);down.setEnabled(i<len(items)-1);h.addWidget(down)
            controls=[check]+([up] if i>0 else [])+([down] if i<len(items)-1 else [])
            h.addWidget(control_lock(controls,"priority completion and order"));v.addLayout(h)
        if not items:v.addWidget(lbl("Use + to choose from the agenda or add your own task.","watchMuted"))
        earlier=sorted(d for d in self.data["plans"] if d<self.plan_date and any(not x["done"] for x in self.data["plans"][d]))
        if earlier:v.addWidget(btn("Bring forward unfinished tasks",partial(self.carry_plan,earlier[-1])))
        w,v=box();h=compact_row();h.addWidget(NameButton("Company priorities ›",self.edit_agenda),1);h.addWidget(plus(self.add_plan_menu,"Pick an agenda task"));v.addLayout(h)
        note=self.data.get("agenda_note","")
        if note:v.addWidget(lbl(note))
        else:v.addWidget(lbl("Tap to set the company’s priorities.","watchMuted"))
        b=self.company.get("briefing",{})
        if b:v.addWidget(lbl("Briefing: "+str(b.get("overdue",0))+" overdue • "+str(b.get("recent_failures",0))+" recent failed runs","watchMuted"))
        h=compact_row();h.addWidget(btn("Master register",lambda:open_link(co.HQ+"/issues/186")));h.addWidget(btn("Edit agenda",self.edit_agenda));v.addLayout(h);self.content.addWidget(w)
        self.section("Personal to-dos",("+ Personal task",lambda:self.edit_task(co.new_task("Personal","","Business"),True,True)))
        for t in co.priority_tasks(self.data["personal"]):
            h=compact_row();h.addWidget(NameButton(t["title"],partial(self.edit_task,t,True)),1);h.addWidget(plus(lambda t=t:self.add_plan(t["title"],"personal:"+t["id"]),"Add to gameplan"));self.content.addLayout(h)
    def add_plan_menu(self):
        options=["New priority","From open work order","From personal to-do","New personal to-do"]
        choice,ok=QInputDialog.getItem(self,"Add to gameplan","Choose",options,0,False)
        if not ok:return
        if choice==options[0]:self.quick_plan();return
        if choice==options[3]:self.edit_task(co.new_task("Personal","","Business"),True,True);return
        personal=choice==options[2]
        tasks=co.priority_tasks(self.data["personal"] if personal else self.company["tasks"])
        if not tasks:QMessageBox.information(self,"Gameplan","No open tasks on this list.");return
        d,f=form(self,"Pick a priority");pick=QComboBox()
        for t in tasks:pick.addItem(("" if personal else t["project"]+" — ")+t["title"],t["id"])
        f.addRow("Task",pick)
        if d.exec():
            t=next(t for t in tasks if t["id"]==pick.currentData())
            if personal:self.add_plan(t["title"],"personal:"+t["id"])
            else:self.plan_from_order(t)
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
        v=self.panel("Projects · "+str(len(self.state["projects"])),self.add_project,"Add project")
        for name,p in self.state["projects"].items():self.project_row(v,name,p)
        work=self.company["tasks"];counts=totals(work)
        v=self.panel("Open orders · "+str(len(co.priority_tasks(work))),self.add_company,"Add work order","Orders")
        h=compact_row();h.addWidget(tag(str(counts["Ready"])+" ready",RED),1);h.addWidget(tag(str(counts["In progress"])+" working",ORANGE),1);h.addWidget(tag(str(counts["Review"])+" review",YELLOW),1);h.addWidget(tag(str(counts["Blocked"])+" blocked",RED),1);v.addLayout(h);v.addWidget(segmented(counts))
        self.plan_date=date.today().isoformat();items=self.plan_items();done=sum(x["done"] for x in items)
        v=self.panel(f"Today’s agenda · {done}/{len(items)}",self.add_plan_menu,"Add daily priority","Agenda");v.addWidget(meter(done,len(items),GREEN))
        legend=lbl("Unlock to change level • Tap a name for notes","watchMuted");legend.setWordWrap(True);v.addWidget(legend)
        if not self.company.get("baseline_imported"):v.addWidget(btn("Load starter agenda",self.load_baseline))
        snapshot=self.company["sync"].get("github",{})
        builds=snapshot.get("sections",{}).get("builds",[])
        if builds:v.addWidget(lbl("GitHub: "+str(sum(b["detail"]=="in_progress" for b in builds))+" active • "+str(sum(b["detail"]=="failure" for b in builds))+" recent failed runs","watchMuted"))
    def project_row(self,v,name,p,details=False):
        c=p["company"];phase=STAGES[p["phase"]];color=STAGE_COLORS[phase]
        h=compact_row();dot=tag("●",STATUS_COLORS.get(c["status"],RED));dot.setToolTip(c["status"]);h.addWidget(dot)
        info=name+"\n"+phase+" • "+c["status"]+"\n"+(c["next"] or "No next step")
        h.addWidget(NameButton(name,partial(self.open_project,name),info+"\nOpen project notes"),1)
        stage=tag(phase,color);stage.setFixedWidth(105);stage.setWordWrap(False)
        if c.get("watch_stage_suggested"):stage.setToolTip("Suggested stage — click or drag bar to confirm.")
        bar=PhaseBar(p["phase"],lambda n:None,name+" project level");bar.setFixedWidth(86)
        bar.changed=lambda n,p=p,stage=stage:self.change_project_level(p,n,stage)
        bar.valueChanged.connect(lambda n,stage=stage:self.preview_phase(n,stage))
        h.addWidget(bar);h.addWidget(stage);h.addWidget(meter_lock(bar,name+" project level"));v.addLayout(h)
        if details:
            n=len(co.priority_tasks([t for t in self.company["tasks"] if t["project"]==name]))
            v.addWidget(lbl(c["status"]+" • "+str(n)+" open"+(" • "+c["next"] if c["next"] else ""),"watchMuted"))
    def open_project(self,name):
        if name not in self.state["projects"]:return
        self.active_project=name;self.tab="Projects";self.refresh();self.scroll.verticalScrollBar().setValue(0)
    def project_page(self,name):
        p=self.state["projects"][name];c=p["company"]
        h=compact_row();h.addWidget(btn("‹ Projects",lambda:self.change_tab("Projects")));h.addStretch();self.content.addLayout(h)
        w,v=box();title=lbl(name,"watchTitle");title.setWordWrap(True);v.addWidget(title)
        phase=STAGES[p["phase"]];v.addWidget(tag(c["status"],STATUS_COLORS.get(c["status"],NEUTRAL)))
        bar=PhaseBar(p["phase"],lambda n:None,name+" project level");stage=tag(phase,STAGE_COLORS[phase])
        bar.changed=lambda n,p=p,stage=stage:self.change_project_level(p,n,stage)
        bar.valueChanged.connect(lambda n,stage=stage:self.preview_phase(n,stage))
        h=compact_row();h.addWidget(bar,1);h.addWidget(stage);h.addWidget(meter_lock(bar,name+" project level"));v.addLayout(h)
        orders=[t for t in self.company["tasks"] if t["project"]==name]
        v.addWidget(lbl("Lead: "+(c.get("lead") or "Unassigned")+" • "+str(len(co.priority_tasks(orders)))+" open orders","watchMuted"))
        self.content.addWidget(w)
        w,v=box();h=compact_row();h.addWidget(lbl("Important information","watchSection"),1);h.addWidget(btn("Edit",partial(self.edit_project_notes,name)));v.addLayout(h)
        important=c.get("watch_important","");next_step=c.get("next","")
        if important:
            information=lbl(important);information.setWordWrap(True);v.addWidget(information)
        elif next_step:
            information=lbl(next_step);information.setWordWrap(True);v.addWidget(information)
        else:v.addWidget(lbl("Nothing recorded yet.","watchMuted"))
        if important and next_step and important!=next_step:
            nxt=lbl("Next: "+next_step,"watchMuted");nxt.setWordWrap(True);v.addWidget(nxt)
        self.content.addWidget(w)
        w,v=box();h=compact_row();h.addWidget(lbl("Notes","watchSection"),1);h.addWidget(plus(partial(self.edit_project_notes,name),"Add or edit project notes"));v.addLayout(h)
        notes=QPlainTextEdit(c.get("watch_notes",""));notes.setReadOnly(True);notes.setPlaceholderText("Add notes about this project with +.");notes.setMinimumHeight(140);notes.setMaximumHeight(240);v.addWidget(notes)
        if c.get("watch_notes_updated"):v.addWidget(lbl("Updated: "+c["watch_notes_updated"],"watchMuted"))
        self.content.addWidget(w)
        h=compact_row();h.addWidget(btn("Settings",partial(self.edit_project,name)));h.addWidget(btn("＋ Order",lambda:self.edit_task(co.new_task(name,"","Code"),False,True)));h.addStretch();self.content.addLayout(h)
    def save_project_notes(self,name,important,notes):
        c=self.state["projects"][name]["company"]
        c["watch_important"]=important.strip();c["watch_notes"]=notes
        c["watch_notes_updated"]=date.today().isoformat()
        return self.host.persist()
    def edit_project_notes(self,name):
        c=self.state["projects"][name]["company"];d,f=form(self,"Project notes")
        important=QPlainTextEdit(c.get("watch_important",""));important.setPlaceholderText("Key information, reminders or blockers");important.setFixedHeight(72)
        notes=QPlainTextEdit(c.get("watch_notes",""));notes.setPlaceholderText("Your notes");notes.setMinimumHeight(170)
        f.addRow("Important",important);f.addRow("Notes",notes)
        if d.exec():
            self.save_project_notes(name,important.toPlainText(),notes.toPlainText());self.refresh()
    def preview_phase(self,n,stage):
        phase=STAGES[n];stage.setText(phase);stage.setToolTip(phase);stage.setStyleSheet("QLabel {color:"+STAGE_COLORS[phase]+";font-weight:700;font-size:12px;}")
    def change_project_level(self,p,n,stage):
        set_stage(p,STAGES[n]);self.preview_phase(n,stage);self.host.persist();self.host.render_phases()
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
        f.addRow("Project level",stage);f.addRow("Status",status);f.addRow("Lead",lead);f.addRow("Next step",nxt)
        extra=QCheckBox("More details");f.addRow(extra)
        advanced=QWidget();af=QFormLayout(advanced);af.setContentsMargins(0,0,0,0);af.addRow("Estimate %",progress);af.addRow(lbl("Milestones: [x] means approved.","watchMuted"));af.addRow(milestones)
        af.addRow(lbl("File links and full settings are in HQ → Projects.","watchMuted"));f.addRow(advanced);advanced.hide();extra.toggled.connect(advanced.setVisible)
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
    def add_hierarchy(self):
        choices=["Executive","Team","Supporting member"]
        choice,ok=QInputDialog.getItem(self,"Add to hierarchy","Choose",choices,0,False)
        if not ok:return
        if choice=="Team":self.edit_team()
        elif choice=="Executive":self.add_executive()
        else:self.add_member()
    def add_executive(self):
        occupied={a["rank"] for a in self.state["agents"].values() if a["executive"]}
        seat=next((i for i in range(1,7) if i not in occupied),None)
        if seat is None:
            QMessageBox.information(self,"Executive board","All six seats are filled. Edit an existing member to change positions.");return
        self.add_member(seat)
    def team(self):
        v=self.panel("Mark · Founder & CEO",self.add_hierarchy,"Add team or member")
        v.addWidget(lbl("Executive board • usage consumed • low green / high red","watchMuted"))
        for n in team_members(self.state,BOARD):self.member_line(v,n,True)
        vacant=6-len(team_members(self.state,BOARD))
        if vacant:
            h=compact_row();h.addWidget(lbl(str(vacant)+" open executive seat"+("s" if vacant!=1 else ""),"watchMuted"),1);h.addWidget(plus(self.add_executive,"Add executive"));v.addLayout(h)
        v=self.panel("Teams",self.edit_team,"Create team")
        for name in self.state["teams"]:
            if name!=BOARD:self.team_line(v,name)
        v=self.panel("Supporting members",self.add_member,"Add supporting member")
        for n in sorted((n for n,c in self.state["agents"].items() if not c["executive"]),key=lambda n:agent_order(n,self.state["agents"])):self.member_line(v,n,True)
    def member_line(self,v,n,details=False):
        c=self.state["agents"][n];meta=self.data["members"].setdefault(n,{})
        value=usage_percent(self.data,n);color=usage_color(value)
        h=compact_row();name=(str(c["rank"])+". " if c["executive"] else "")+n
        info=n+" • "+c["role"]+"\n"+(meta.get("working_on") or "No current assignment")+"\n"+", ".join(memberships(self.state,n))
        h.addWidget(NameButton(name,partial(self.edit_member,n),info),1)
        pct=tag(f"{value}%" if value is not None else "Set %",color);pct.setFixedWidth(48)
        bar=HealthBar(value,color,lambda x:None,n+" usage consumed");bar.setFixedWidth(95)
        bar.changed=lambda x,n=n,pct=pct,bar=bar:self.set_usage(n,x,pct,bar)
        bar.valueChanged.connect(lambda x,bar=bar,pct=pct:self.preview_usage(x,bar,pct))
        h.addWidget(bar);h.addWidget(pct);h.addWidget(meter_lock(bar,n+" usage"));v.addLayout(h)
        if details:
            role=c["role"]+(" • Reports to "+meta["reports_to"] if not c["executive"] and meta.get("reports_to") else "")
            subtitle=lbl(role,"watchMuted");subtitle.setWordWrap(True);v.addWidget(subtitle)
    def member_row(self,n):
        w,v=box();self.member_line(v,n,True);self.content.addWidget(w)
    def toggle_team(self,name):
        if name in self.expanded_teams:self.expanded_teams.remove(name)
        else:self.expanded_teams.add(name)
        self.refresh()
    def team_line(self,v,name):
        members=team_members(self.state,name);meta=self.data["team_details"].get(name,{})
        h=compact_row();h.addWidget(NameButton(("▾ " if name in self.expanded_teams else "› ")+name,partial(self.toggle_team,name),name),1)
        h.addWidget(lbl(str(len(members)),"watchMuted"));h.addWidget(btn("Edit",partial(self.edit_team,name)));h.addWidget(plus(partial(self.add_team_member,name),"Add team member"));v.addLayout(h)
        if name in self.expanded_teams:
            lead=meta.get("lead") or "Unassigned";v.addWidget(lbl("Lead: "+lead,"watchMuted"))
            for n in members:self.member_line(v,n)
    def add_team_member(self,name):
        available=[n for n in self.state["agents"] if n not in team_members(self.state,name)]
        choices=["New member"]+available
        choice,ok=QInputDialog.getItem(self,"Add to "+name,"Member",choices,0,False)
        if not ok:return
        if choice=="New member":self.expanded_teams.add(name);self.add_member(team=name);return
        meta=self.data["team_details"].get(name,{})
        save_team(self.state,name,name,team_members(self.state,name)+[choice],meta.get("lead",""),meta.get("purpose",""))
        self.host.persist();self.host.refresh_teams();self.expanded_teams.add(name);self.refresh()
    def preview_usage(self,value,bar,pct):
        color=usage_color(value);bar.set_color(color);pct.setText(f"{value}%");pct.setStyleSheet("QLabel {color:"+color+";font-weight:700;font-size:12px;}")
    def set_usage(self,n,value,pct,bar=None):
        self.data["members"].setdefault(n,{})["usage"]=value;pct.setText(f"{value}%");self.host.persist()
        color=usage_color(value)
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
    def add_member(self,seat=None,team=None):
        if self.host.worker:return
        name,ok=QInputDialog.getText(self,"Add member","Name (letters, digits, hyphen or underscore)")
        if not ok:return
        name=name.strip()
        try:validate_agent_name(name,self.state["agents"])
        except ValueError as e:QMessageBox.warning(self,"Name",str(e));return
        cfg=new_agent(seat if seat else 7,bool(seat))
        self.edit_member(name,cfg,team)
    def edit_member(self,n,creating_cfg=None,team=None):
        if self.host.worker:return
        configs=self.state["agents"];c=creating_cfg if creating_cfg is not None else configs[n];meta=dict(self.data["members"].get(n,{}))
        d,f=form(self,n);role=field(c["role"]);position=combo(["Supporting team"]+[f"Executive {i}" for i in range(1,7)],f'Executive {c["rank"]}' if c["executive"] else "Supporting team")
        report=combo(["Mark / CEO"]+[x for x,a in configs.items() if x!=n and a["executive"]],meta.get("reports_to","Mark / CEO"))
        task=field(meta.get("working_on",""));usage=field(str(meta.get("usage","")));usage.setPlaceholderText("0–100; blank = unknown")
        for k,x in [("Role",role),("Position",position),("Reports to (support)",report),("Working on",task),("Usage %",usage)]:f.addRow(k,x)
        team_checks={};current=memberships(self.state,n)
        groups=QScrollArea();groups.setWidgetResizable(True);groups.setMaximumHeight(135);groups.setMinimumHeight(65)
        inner=QWidget();group_layout=QVBoxLayout(inner);group_layout.setContentsMargins(3,3,3,3)
        for name in self.state["teams"]:
            if name==BOARD:continue
            check=QCheckBox(name);check.setChecked(name in current or name==team);team_checks[name]=check;group_layout.addWidget(check)
        group_layout.addStretch();groups.setWidget(inner)
        if team_checks:f.addRow("Teams",groups)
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
