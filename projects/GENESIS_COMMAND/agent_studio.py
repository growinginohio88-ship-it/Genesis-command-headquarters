"""Genesis Command desktop boardroom."""
from __future__ import annotations
import copy
import sys
import threading
from pathlib import Path
from urllib.parse import urlsplit

from PySide6.QtCore import Qt, QThread, Signal, QLockFile, QTimer, QMimeData, QEvent
from PySide6.QtGui import QDrag, QTextDocument
from PySide6.QtWidgets import (QApplication, QMainWindow, QWidget, QVBoxLayout,
    QHBoxLayout, QFormLayout, QLabel, QPushButton, QListWidget, QListWidgetItem,
    QScrollArea, QTextBrowser, QPlainTextEdit, QLineEdit, QComboBox, QDialog,
    QDialogButtonBox, QCheckBox, QSpinBox, QMessageBox, QFileDialog,
    QInputDialog, QProgressBar, QFrame, QSplitter, QStackedWidget, QSizePolicy)

from ceo import CEO
from watch import Watch
from watch_rules import set_stage, save_team, team_members, percent_color, usage_color, RED, GREEN, STAGES
from engine import (VERSION, ROSTER, PHASES, MAX_PROMPT_BYTES, data_dir, load_state,
    save_state, new_project, message, remaining, route, secret, write_secret,
    endpoint_for, run_round, PROTOCOLS, MAX_EXECUTIVES, new_agent, agent_order, validate_agent_name, check_seat)

STYLE = """
QWidget { background:#161a22; color:#e6eaf0; font-family:'Segoe UI'; font-size:14px; }
QMainWindow, QScrollArea { background:#11151c; }
QLabel#heading { font-size:21px; font-weight:700; color:#f2d99a; }
QLabel#muted { color:#aab6c7; }
QLabel#section { color:#f2d99a; font-weight:700; padding-top:9px; }
QPushButton { background:#263342; border:1px solid #44566d; border-radius:7px; padding:7px 10px; }
QPushButton:hover { background:#35465a; }
QPushButton:checked { background:#c49d50; color:#111820; font-weight:700; }
QPushButton:disabled { color:#7b8595; background:#222731; }
QPushButton#primary { background:#c49d50; color:#101820; font-weight:700; }
QPlainTextEdit,QLineEdit,QComboBox,QSpinBox,QListWidget,QTextBrowser {
 background:#10151d; border:1px solid #344252; border-radius:6px; padding:6px; selection-background-color:#435b79; }
QListWidget::item:selected { background:#34475d; }
QListWidget::item { padding:5px; }
QFrame#card { background:#202734; border:1px solid #344252; border-radius:10px; }
QProgressBar { border:0; background:#343e4d; border-radius:3px; max-height:7px; }
QProgressBar::chunk { background:#5da983; border-radius:3px; }
QCheckBox { spacing:7px; }
QSplitter::handle { background:#2b3544; width:5px; }
"""
def label(text, name=None):
    x=QLabel(text)
    if name: x.setObjectName(name)
    x.setTextFormat(Qt.TextFormat.PlainText)
    return x

def button(text, fn, primary=False):
    x=QPushButton(text)
    if primary: x.setObjectName("primary")
    x.clicked.connect(fn)
    return x

def clear(layout):
    while layout.count():
        item=layout.takeAt(0)
        if item.widget(): item.widget().deleteLater()
        elif item.layout(): clear(item.layout())

class AgentCard(QFrame):
    def __init__(self,name,cfg,configured,live,add,settings):
        super().__init__()
        self.name=name
        self.add=add
        self.setObjectName("card")
        self.setCursor(Qt.CursorShape.OpenHandCursor)
        box=QVBoxLayout(self)
        row=QHBoxLayout()
        row.addWidget(label(("Seat " if cfg["executive"] else "Priority ")+str(cfg["rank"])+"  "+name))
        row.addStretch()
        row.addWidget(button("+",lambda: add(name)))
        row.addWidget(button("⚙",lambda: settings(name)))
        box.addLayout(row)
        role=label(cfg["role"],"muted")
        role.setWordWrap(True)
        box.addWidget(role)
        pct=max(0,min(100,round(100*cfg['used']/cfg['budget'])))
        status="LIVE READY" if configured and live else "DEMO • KEY SET" if configured else "DEMO"
        usage=label(status+"  •  "+str(pct)+"% API budget used"+(" ~" if cfg.get("estimated_usage") else ""))
        box.addWidget(usage)
        bar=QProgressBar()
        bar.setRange(0,100); bar.setValue(pct); bar.setTextVisible(False)
        color=usage_color(pct)
        bar.setStyleSheet("QProgressBar::chunk { background:"+color+"; border-radius:3px; }")
        box.addWidget(bar)

    def mouseDoubleClickEvent(self,event):
        self.add(self.name)
    def mousePressEvent(self,event):
        if event.button()==Qt.MouseButton.LeftButton:
            self.start=event.position().toPoint()
        super().mousePressEvent(event)
    def mouseMoveEvent(self,event):
        if hasattr(self,"start") and event.buttons() & Qt.MouseButton.LeftButton and (event.position().toPoint()-self.start).manhattanLength()>QApplication.startDragDistance():
            mime=QMimeData(); mime.setData("application/x-genesis-executive",self.name.encode())
            drag=QDrag(self); drag.setMimeData(mime); drag.exec(Qt.DropAction.CopyAction)

class Room(QWidget):
    dropped=Signal(str)
    def __init__(self):
        super().__init__(); self.setAcceptDrops(True)
    def dragEnterEvent(self,event):
        if event.mimeData().hasFormat("application/x-genesis-executive"):
            event.acceptProposedAction()
    def dropEvent(self,event):
        name=bytes(event.mimeData().data("application/x-genesis-executive")).decode("utf-8","replace")
        self.dropped.emit(name); event.acceptProposedAction()

class SafeMarkdown(QTextBrowser):
    def __init__(self,text):
        super().__init__()
        self.setOpenLinks(False); self.setOpenExternalLinks(False)
        self.document().setMarkdown(text, QTextDocument.MarkdownFeature.MarkdownDialectGitHub | QTextDocument.MarkdownFeature.MarkdownNoHTML)
        self.setMinimumHeight(65)
        self.setMaximumHeight(360)
        self.document().documentLayout().documentSizeChanged.connect(self.resize_document)
        QTimer.singleShot(0,self.resize_document)
    def resize_document(self,*_):
        height=int(self.document().size().height())+24
        self.setFixedHeight(max(65,min(360,height)))
    def loadResource(self,typ,url):
        # Never fetch remote images or load local files from provider-generated Markdown.
        return None

class RoundThread(QThread):
    result=Signal(object,int,bool)
    failure=Signal(str)
    def __init__(self,args):
        super().__init__()
        self.args=args
        self.stop=threading.Event()
    def run(self):
        try:
            run_round(*self.args,self.stop,self.result.emit)
        except Exception:
            self.failure.emit("Unexpected round error. No automatic retry; check provider usage.")

class AgentSettings(QDialog):
    def __init__(self,parent,name,cfg):
        super().__init__(parent)
        self.setWindowTitle(name+" settings"); self.resize(590,370)
        box=QVBoxLayout(self)
        note=label("Keys are stored in Windows Credential Manager. Models must be available to your API account. A blank key uses Demo Mode unless an environment key is set.","muted");note.setWordWrap(True);box.addWidget(note)
        form=QFormLayout(); box.addLayout(form)
        self.role=QLineEdit(cfg["role"]);form.addRow("Executive title",self.role)
        self.executive=QCheckBox("Executive seat (maximum six)");self.executive.setChecked(cfg["executive"]);form.addRow(self.executive)
        self.rank=QSpinBox(); self.rank.setRange(1,99); self.rank.setValue(cfg["rank"]);form.addRow("Seat / priority",self.rank)
        self.protocol=QComboBox();self.protocol.addItems(list(PROTOCOLS));self.protocol.setCurrentText(next(k for k,v in PROTOCOLS.items() if v==cfg["protocol"]));form.addRow("API protocol",self.protocol)
        self.model=QLineEdit(cfg["model"]);form.addRow("Model ID",self.model)
        self.endpoint=QLineEdit(cfg["endpoint"]);form.addRow("API endpoint",self.endpoint)
        self.custom=QCheckBox("Allow this custom HTTPS provider host");self.custom.setChecked(cfg.get("custom_endpoint",False));form.addRow(self.custom)
        self.budget=QSpinBox();self.budget.setRange(1000,2000000000);self.budget.setValue(cfg["budget"]);form.addRow("Local token budget",self.budget)
        self.cap=QSpinBox();self.cap.setRange(64,16384);self.cap.setValue(cfg["output_limit"]);form.addRow("Max output tokens",self.cap)
        self.key=QLineEdit();self.key.setEchoMode(QLineEdit.EchoMode.Password);self.key.setPlaceholderText("Leave blank to keep existing key");form.addRow("New API key",self.key)
        self.remove=QCheckBox("Remove stored key");form.addRow(self.remove)
        self.reset=QCheckBox("Reset local usage counter");form.addRow(self.reset)
        self.note=label("");box.addWidget(self.note)
        bb=QDialogButtonBox(QDialogButtonBox.StandardButton.Ok|QDialogButtonBox.StandardButton.Cancel)
        bb.accepted.connect(self.accept);bb.rejected.connect(self.reject);box.addWidget(bb)
    def values(self,cfg):
        out=dict(cfg,role=self.role.text().strip(),rank=self.rank.value(),model=self.model.text().strip(),
                 endpoint=self.endpoint.text().strip(),budget=self.budget.value(),output_limit=self.cap.value(),
                 executive=self.executive.isChecked(),protocol=PROTOCOLS[self.protocol.currentText()],custom_endpoint=self.custom.isChecked())
        if not out["role"]: raise ValueError("Enter an executive title.")
        if self.reset.isChecked(): out.update(used=0,estimated_usage=False)
        return out

class Main(QMainWindow):
    def __init__(self,state,path,warning="",widget_mode=False):
        super().__init__()
        self.state=state;self.path=path;self.worker=None;self.round_project=None
        self.keys={}; self.key_errors=[]
        for n,cfg in self.state["agents"].items():
            try:self.keys[n]=secret(n,cfg)
            except Exception:self.keys[n]="";self.key_errors.append(n)
        self.setWindowTitle("Genesis Command  •  "+VERSION)
        self.resize(1450,930);self.setMinimumSize(900,620)
        split=QSplitter();self.setCentralWidget(split)
        left=QWidget();lb=QVBoxLayout(left);lb.setContentsMargins(12,12,12,12)
        lb.addWidget(label("GENESIS COMMAND","heading"))
        lb.addWidget(label("Executive production studio","muted"))
        lb.addWidget(label("PROJECTS","section"))
        self.projects=QListWidget();self.projects.setMaximumHeight(225);lb.addWidget(self.projects)
        self.projects.currentTextChanged.connect(self.select_project)
        self.new_button=button("+ Project",self.add_project);lb.addWidget(self.new_button)
        lb.addWidget(label("AGENT DIRECTORY","section"))
        addrow=QHBoxLayout();addrow.addWidget(button("+ Executive",lambda:self.create_agent(True)));addrow.addWidget(button("+ Agent",lambda:self.create_agent(False)));lb.addLayout(addrow)
        lb.addWidget(button("Swap executive positions",self.swap_positions))
        scroll=QScrollArea();scroll.setWidgetResizable(True);scroll.setMinimumHeight(180)
        agents=QWidget();self.agent_box=QVBoxLayout(agents);self.agent_box.setContentsMargins(0,0,0,0)
        scroll.setWidget(agents);lb.addWidget(scroll,1)
        lb.addWidget(label("SUB-TEAMS","section"))
        self.team_combo=QComboBox();lb.addWidget(self.team_combo)
        tr=QHBoxLayout();tr.addWidget(button("Deploy team",self.deploy_team));tr.addWidget(button("+ Team",self.add_team));lb.addLayout(tr)
        left.setMinimumWidth(270);left.setMaximumWidth(400)
        split.addWidget(left)
        self.room=Room();self.room.dropped.connect(self.add_agent);split.addWidget(self.room);split.setSizes([320,1130])
        vb=QVBoxLayout(self.room);vb.setContentsMargins(20,16,20,16)
        header=QHBoxLayout();self.title=label("","heading");header.addWidget(self.title);header.addStretch()
        header.addWidget(button("Project brief",self.edit_brief));header.addWidget(button("Export .md",self.export));vb.addLayout(header)
        vb.addWidget(label("PRODUCTION PHASE","section"))
        self.phases=QHBoxLayout();vb.addLayout(self.phases)
        self.pills=QHBoxLayout();vb.addLayout(self.pills)
        self.chat_scroll=QScrollArea();self.chat_scroll.setWidgetResizable(True)
        self.chat_inner=QWidget();outer=QHBoxLayout(self.chat_inner);outer.setContentsMargins(10,4,10,4)
        outer.addStretch(1);column=QWidget();column.setMaximumWidth(860);self.chat_box=QVBoxLayout(column)
        self.chat_box.setContentsMargins(0,8,0,8);outer.addWidget(column,8);outer.addStretch(1)
        self.chat_scroll.setWidget(self.chat_inner);vb.addWidget(self.chat_scroll,1)
        self.status=label("","muted");self.status.setWordWrap(True);vb.addWidget(self.status)
        self.input=QPlainTextEdit();self.input.setPlaceholderText("CEO message…  Use @Claude to address one executive.");self.input.setMaximumHeight(120);vb.addWidget(self.input)
        tools=QHBoxLayout()
        self.directive=QPushButton("Directive");self.directive.setCheckable(True);tools.addWidget(self.directive)
        self.live=QCheckBox("Enable live API calls");self.live.setToolTip("Off = demo only. On = selected providers receive the room transcript and may charge.")
        tools.addWidget(self.live);self.live.toggled.connect(self.refresh_agents)
        tools.addWidget(button("+ Log Output",self.manual));tools.addStretch()
        self.cancel=button("Stop",self.stop_round);self.cancel.setEnabled(False);tools.addWidget(self.cancel)
        self.send_button=button("Send",self.send,True);tools.addWidget(self.send_button);vb.addLayout(tools)
        self.refresh_projects();self.refresh_teams();self.refresh_agents();self.render()
        board=self.takeCentralWidget()
        self.ceo=CEO(self,board,STYLE)
        self.watch=Watch(self)
        self.views=QStackedWidget()
        for view in (self.ceo,self.watch):
            view.setSizePolicy(QSizePolicy.Policy.Ignored,QSizePolicy.Policy.Ignored)
            self.views.addWidget(view)
        self.setCentralWidget(self.views)
        self.widget_mode=False
        self.refresh_projects()
        if widget_mode:self.show_watch()
        if warning:QMessageBox.warning(self,"Recovered state",warning)
        if self.key_errors:self.status.setText("Credential storage unavailable for: "+", ".join(self.key_errors)+". Demo mode available.")
    def remember_watch(self):
        if self.widget_mode and not self.isMinimized() and not self.isMaximized():
            g=self.geometry();self.watch.data["geometry"]=[g.x(),g.y(),g.width(),g.height()]
    def show_watch(self):
        if self.widget_mode:return
        self.widget_mode=True;self.views.setCurrentWidget(self.watch)
        self.setWindowTitle("Genesis Watch • CEO Desktop")
        self.setMinimumSize(400,420);self.resize(440,650)
        if not self.watch.data.get("compact_geometry_v1"):
            old=self.watch.data.get("geometry",[])
            if isinstance(old,list) and len(old)==4 and all(isinstance(x,int) for x in old):
                self.watch.data["geometry"]=[old[0],old[1],min(old[2],440),min(old[3],650)]
            self.watch.data["compact_geometry_v1"]=True
        g=self.watch.data.get("geometry",[])
        if isinstance(g,list) and len(g)==4 and all(isinstance(x,int) for x in g):
            x,y,w,h=g
            self.resize(max(400,min(w,1100)),max(420,min(h,1100)))
            from PySide6.QtCore import QPoint
            if any(s.availableGeometry().contains(QPoint(x+40,y+40)) for s in QApplication.screens()):
                self.move(x,y)
        else:
            screen=QApplication.primaryScreen()
            if screen:
                rect=screen.availableGeometry();self.resize(440,min(650,max(420,rect.height()-40)))
                self.move(rect.right()-self.width()-18,rect.top()+20)
        self.apply_watch_pin();self.watch.refresh()
    def show_hq(self,page=None):
        self.remember_watch()
        self.widget_mode=False
        if self.windowFlags() & Qt.WindowType.WindowStaysOnTopHint:
            visible=self.isVisible();self.setWindowFlag(Qt.WindowType.WindowStaysOnTopHint,False)
            if visible:self.show()
        self.views.setCurrentWidget(self.ceo)
        self.setWindowTitle("Genesis Command  •  "+VERSION);self.setMinimumSize(900,620);self.resize(1320,850)
        screen=self.screen() or QApplication.primaryScreen()
        if screen:
            rect=screen.availableGeometry();self.resize(min(1320,max(900,rect.width()-40)),min(850,max(620,rect.height()-40)));self.move(rect.center()-self.rect().center())
        if page:self.ceo.go(page)
        else:self.ceo.refresh()
        self.persist()
    def apply_watch_pin(self):
        pin=self.widget_mode and self.watch.data["pin"]
        if bool(self.windowFlags() & Qt.WindowType.WindowStaysOnTopHint)!=pin:
            visible=self.isVisible();self.setWindowFlag(Qt.WindowType.WindowStaysOnTopHint,pin)
            if visible:self.show()
    def p(self):return self.state["projects"][self.state["selected"]]
    def persist(self):
        try:save_state(self.path,self.state);return True
        except Exception:
            QMessageBox.critical(self,"Save failed","Could not save local state. Keep the app open and check disk space/permissions; export the conversation.")
            return False
    def refresh_projects(self):
        self.projects.blockSignals(True);self.projects.clear();self.projects.addItems(list(self.state["projects"]))
        self.projects.setCurrentRow(list(self.state["projects"]).index(self.state["selected"]));self.projects.blockSignals(False)
    def refresh_teams(self):
        self.team_combo.clear();self.team_combo.addItems(list(self.state["teams"]))
    def refresh_agents(self):
        clear(self.agent_box)
        configs=self.state["agents"]
        executives=[n for n in configs if configs[n]["executive"]]
        self.agent_box.addWidget(label("EXECUTIVES  "+str(len(executives))+"/6","section"))
        for n in sorted(executives,key=lambda n:agent_order(n,configs)):
            self.agent_box.addWidget(AgentCard(n,configs[n],bool(self.keys.get(n)),self.live.isChecked(),self.add_agent,self.settings))
        self.agent_box.addWidget(label("TEAM MEMBERS & SPECIALISTS","section"))
        for n in sorted((n for n in configs if not configs[n]["executive"]),key=lambda n:agent_order(n,configs)):
            self.agent_box.addWidget(AgentCard(n,configs[n],bool(self.keys.get(n)),self.live.isChecked(),self.add_agent,self.settings))
        self.agent_box.addStretch()
    def select_project(self,name):
        if name not in self.state["projects"]:return
        if self.worker:
            self.refresh_projects();return
        self.state["selected"]=name;self.persist();self.render()
    def add_project(self):
        if self.worker:return
        name,ok=QInputDialog.getText(self,"New project","Project name")
        name=name.strip()
        if ok and name and name not in self.state["projects"]:
            self.state["projects"][name]=new_project();self.state["selected"]=name;self.persist();self.refresh_projects();self.render()
        elif ok:QMessageBox.warning(self,"Project","Use a unique, non-empty name.")
    def add_agent(self,n):
        if self.worker or n not in self.state["agents"]:return
        if n not in self.p()["agents"]:self.p()["agents"].append(n);self.persist();self.render_pills()
    def remove_agent(self,n):
        if not self.worker and n in self.p()["agents"]:
            self.p()["agents"].remove(n);self.persist();self.render_pills()
    def deploy_team(self):
        if self.worker:return
        names=self.state["teams"].get(self.team_combo.currentText(),[])
        if self.team_combo.currentText()=="Full Executive Board":names=[n for n,cfg in self.state["agents"].items() if cfg["executive"]]
        self.p()["agents"]=[n for n in names if n in self.state["agents"]];self.persist();self.render_pills()
    def add_team(self):
        if self.worker:return
        d=QDialog(self);d.setWindowTitle("Create a team");v=QVBoxLayout(d)
        name=QLineEdit();name.setPlaceholderText("Team name");v.addWidget(name)
        checks={n:QCheckBox(n) for n in self.state["agents"]}
        scroll=QScrollArea();scroll.setWidgetResizable(True);scroll.setMinimumHeight(220);members_widget=QWidget();members_box=QVBoxLayout(members_widget)
        for c in checks.values():members_box.addWidget(c)
        scroll.setWidget(members_widget);v.addWidget(scroll)
        bb=QDialogButtonBox(QDialogButtonBox.StandardButton.Ok|QDialogButtonBox.StandardButton.Cancel)
        bb.accepted.connect(d.accept);bb.rejected.connect(d.reject);v.addWidget(bb)
        if d.exec():
            title=name.text().strip();members=[n for n,c in checks.items() if c.isChecked()]
            if not title or title in self.state["teams"] or not members:
                QMessageBox.warning(self,"Team","Use a unique name and select at least one executive.");return
            self.state["teams"][title]=members;self.persist();self.refresh_teams()
    def create_agent(self,executive):
        if self.worker:return
        configs=self.state["agents"]
        occupied={a["rank"] for a in configs.values() if a["executive"]}
        vacant=next((i for i in range(1,MAX_EXECUTIVES+1) if i not in occupied),None)
        if executive and vacant is None:
            QMessageBox.warning(self,"Executive seats","All six seats are filled. Move an executive to the specialist pool first.");return
        name,ok=QInputDialog.getText(self,"New executive" if executive else "New specialist","Unique agent name (letters, digits, _ or -)")
        if not ok:return
        name=name.strip()
        try:validate_agent_name(name,configs)
        except ValueError as exc:QMessageBox.warning(self,"Agent name",str(exc));return
        cfg=new_agent(vacant if executive else 7,executive)
        self.configure_agent(name,cfg,True)
    def swap_positions(self):
        if self.worker:return
        configs=self.state["agents"]
        names=sorted((n for n in configs if configs[n]["executive"]),key=lambda n:configs[n]["rank"])
        if len(names)<2:return
        first,ok=QInputDialog.getItem(self,"Swap positions","First executive",names,0,False)
        if not ok:return
        second,ok=QInputDialog.getItem(self,"Swap positions","Second executive",[n for n in names if n!=first],0,False)
        if ok:
            configs[first]["rank"],configs[second]["rank"]=configs[second]["rank"],configs[first]["rank"]
            self.persist();self.refresh_agents();self.render_pills()
    def settings(self,n):
        if self.worker:return
        self.configure_agent(n,self.state["agents"][n],False)
    def configure_agent(self,n,cfg,creating):
        d=AgentSettings(self,n,cfg)
        while d.exec():
            try:
                out=d.values(cfg);url=endpoint_for(n,out);check_seat(n,out,self.state["agents"])
                changed=(cfg["endpoint"]!=out["endpoint"] or cfg["protocol"]!=out["protocol"])
                if not creating and changed and self.keys.get(n) and not (d.remove.isChecked() or d.key.text().strip()):
                    raise ValueError("For a different endpoint or protocol, remove the old key or enter a new key.")
                if (creating or changed or not cfg.get("custom_endpoint")) and out.get("custom_endpoint"):
                    if QMessageBox.question(self,"Approve provider","Trust "+str(urlsplit(url).hostname)+" with this agent API key and project history? Only approve providers you recognize.")!=QMessageBox.StandardButton.Yes:continue
                if d.remove.isChecked() and d.key.text().strip():raise ValueError("Choose remove or replace key, not both.")
                if d.remove.isChecked():write_secret(n,"")
                elif d.key.text().strip():write_secret(n,d.key.text().strip())
                self.keys[n]=secret(n,out);self.state["agents"][n]=out;self.persist();self.refresh_agents();self.render_pills();return
            except ValueError as exc:QMessageBox.warning(self,"Settings",str(exc))
            except Exception:QMessageBox.warning(self,"Settings","Credential storage failed. Key was not written to JSON.")
    def edit_brief(self):
        if self.worker:return
        value,ok=QInputDialog.getMultiLineText(self,"Project brief","Shared context sent with live requests",self.p()["brief"])
        if ok:self.p()["brief"]=value[:4000];self.persist()
    def set_phase(self,i):
        if not self.worker:set_stage(self.p(),PHASES[i]);self.persist();self.render_phases()
    def render_phases(self):
        clear(self.phases)
        for i,n in enumerate(PHASES):
            x=button(n,lambda checked=False,i=i:self.set_phase(i))
            x.setCheckable(True);x.setChecked(i==self.p()["phase"]);self.phases.addWidget(x)
    def render_pills(self):
        clear(self.pills)
        if not self.p()["agents"]:self.pills.addWidget(label("Drag executives here, or choose a team.","muted"))
        for n in sorted(self.p()["agents"],key=lambda n:agent_order(n,self.state["agents"])):
            self.pills.addWidget(button(n+"  ×",lambda checked=False,n=n:self.remove_agent(n)))
        self.pills.addStretch()
    def render(self):
        self.title.setText(self.state["selected"]);self.render_phases();self.render_pills();clear(self.chat_box)
        if not self.p()["messages"]:
            empty=label("Your boardroom is ready.\nAdd executives to start a conversation.","muted");empty.setAlignment(Qt.AlignmentFlag.AlignCenter);self.chat_box.addWidget(empty)
        for m in self.p()["messages"]:self.add_card(m)
        self.chat_box.addStretch();self.scroll_bottom()
    def add_card(self,m):
        card=QFrame();card.setObjectName("card");v=QVBoxLayout(card)
        top=QHBoxLayout();top.addWidget(label(m["author"]+"  •  "+m.get("kind","manual").upper()+"  •  "+m.get("time","")[:16].replace("T"," ")))
        top.addStretch();top.addWidget(button("Copy",lambda checked=False,t=m["text"]:QApplication.clipboard().setText(t)));v.addLayout(top)
        v.addWidget(SafeMarkdown(m["text"]));self.chat_box.addWidget(card)
    def scroll_bottom(self):
        QTimer.singleShot(50,lambda:self.chat_scroll.verticalScrollBar().setValue(self.chat_scroll.verticalScrollBar().maximum()))
    def manual(self):
        if self.worker:return
        who,ok=QInputDialog.getItem(self,"Manual output","Executive",list(self.state["agents"]),0,False)
        if not ok:return
        txt,ok=QInputDialog.getMultiLineText(self,"Log external output","Paste deliverable (not an API call)")
        if ok and txt.strip():
            self.p()["messages"].append(message(who,txt,"manual"));self.persist();self.render()
    def export(self):
        out,ok=QFileDialog.getSaveFileName(self,"Export project",self.state["selected"].replace(":","")+".md","Markdown (*.md)")
        if not out:return
        if not out.lower().endswith(".md"):out+=".md"
        try:
            lines=["# "+self.state["selected"],"Phase: "+PHASES[self.p()["phase"]],""]
            for m in self.p()["messages"]:lines.extend(["## "+m["author"]+" — "+m.get("kind","manual"),m.get("time",""),"",m["text"],""])
            Path(out).write_text("\n".join(lines),encoding="utf-8")
        except OSError:QMessageBox.critical(self,"Export failed","Could not write the selected file.")
    def send(self):
        if self.worker:return
        prompt=self.input.toPlainText().strip()
        if not prompt:return
        if len(prompt.encode("utf-8"))>MAX_PROMPT_BYTES:
            QMessageBox.warning(self,"Prompt too long","Shorten the prompt to less than 24,000 UTF-8 bytes.");return
        try:ordered=route(prompt,self.p()["agents"],self.state["agents"])
        except ValueError as exc:QMessageBox.warning(self,"Routing",str(exc));return
        live=self.live.isChecked();paid=[n for n in ordered if live and self.keys.get(n)]
        if paid:
            destinations="\n".join(n+" → "+str(urlsplit(self.state["agents"][n]["endpoint"]).hostname) for n in paid)
            if QMessageBox.question(self,"Confirm live requests","Send recent room history and project brief to:\n"+destinations+"\n\nAPI calls may incur charges. Other selected agents run in Demo Mode.")!=QMessageBox.StandardButton.Yes:return
        if self.directive.isChecked():prompt="[CEO DIRECTIVE]\n"+prompt
        self.p()["messages"].append(message("CEO",prompt,"directive" if self.directive.isChecked() else "ceo"))
        if not self.persist():self.p()["messages"].pop();return
        self.input.clear();self.render()
        self.round_project=self.state["selected"]
        args=(self.round_project,PHASES[self.p()["phase"]],self.p()["brief"],copy.deepcopy(self.p()["messages"]),ordered,copy.deepcopy(self.state["agents"]),dict(self.keys),live)
        self.worker=RoundThread(args);self.worker.result.connect(self.accept_result);self.worker.failure.connect(self.status.setText);self.worker.finished.connect(self.finished)
        self.send_button.setEnabled(False);self.cancel.setEnabled(True);self.projects.setEnabled(False);self.status.setText("Board responding in rank order…");self.worker.start()
    def accept_result(self,m,used,estimated):
        self.state["projects"][self.round_project]["messages"].append(m)
        if m["author"] in self.state["agents"]:
            cfg=self.state["agents"][m["author"]];cfg["used"]+=used;cfg["estimated_usage"]|=estimated
        if not self.persist() and self.worker:self.worker.stop.set()
        self.refresh_agents();self.render()
        self.status.setText(m["author"]+" • "+m["kind"]+" • "+str(used)+" tokens"+(" (estimated)" if estimated else ""))
    def stop_round(self):
        if self.worker:self.worker.stop.set();self.status.setText("Stopping after the current request returns; an in-flight request may still be billed.")
    def finished(self):
        w=self.worker;self.worker=None;self.round_project=None
        if w:w.deleteLater()
        self.send_button.setEnabled(True);self.cancel.setEnabled(False);self.projects.setEnabled(True)
        self.status.setText(self.status.text()+"  |  Round finished.")
        if self.ceo.closing:QTimer.singleShot(0,self.close)
    def showEvent(self,event):
        super().showEvent(event)
        if hasattr(self,"ceo"):QTimer.singleShot(0,self.ceo.activate)
    def hideEvent(self,event):
        if hasattr(self,"ceo"):self.ceo.pause()
        super().hideEvent(event)
    def changeEvent(self,event):
        super().changeEvent(event)
        if event.type()==QEvent.Type.WindowStateChange and hasattr(self,"ceo"):
            if self.isMinimized():self.ceo.pause()
            else:QTimer.singleShot(0,self.ceo.activate)
    def closeEvent(self,event):
        self.remember_watch()
        self.ceo.closing=True;self.ceo.pause()
        if self.worker:self.stop_round()
        if self.ceo.sync or self.worker:
            self.ceo.sync_label.setText("Closing: finishing current request…")
            event.ignore();return
        if self.persist():event.accept()
        else:
            self.ceo.closing=False;self.ceo.activate();event.ignore()

def main():
    app=QApplication(sys.argv);app.setStyleSheet(STYLE)
    if "--smoke-test" in sys.argv:
        from tempfile import TemporaryDirectory
        from engine import defaults
        with TemporaryDirectory() as d:
            win=Main(defaults(),Path(d)/"test.json")
            win.ceo.company["auto_sync"]=False
            win.show_watch();win.show();app.processEvents()
            assert win.width()<=540, "Watch must open at compact desktop width"
            assert win.widget_mode and win.views.currentWidget() is win.watch
            from company import new_task
            personal=new_task("Personal","Smoke task","Business")
            win.watch.data["personal"].append(personal)
            win.watch.complete(personal,True,True)
            assert personal["status"]=="Approved"
            assert win.watch.tab=="Projects"
            assert list(win.watch.tabs)==["Projects","Agenda","Orders","Hierarchy"]
            win.watch.open_project("Genesis HQ");app.processEvents()
            assert win.watch.active_project=="Genesis HQ" and win.watch.tab=="Projects"
            assert win.watch.save_project_notes("Genesis HQ","Review next step","CEO note")
            saved,_=load_state(win.path)
            assert saved["projects"]["Genesis HQ"]["company"]["watch_notes"]=="CEO note"
            assert saved["projects"]["Genesis HQ"]["company"]["watch_important"]=="Review next step"
            win.watch.change_tab("Projects");assert win.watch.active_project is None
            for tab in ("Projects","Agenda","Orders","Hierarchy"):win.watch.change_tab(tab);app.processEvents()
            from watch import project_percent,usage_percent,PhaseBar,HealthBar,meter_lock
            from PySide6.QtTest import QTest
            from PySide6.QtCore import QPoint
            commits=[]
            bar=PhaseBar(0,commits.append,"Test phase");bar.resize(120,20);lock=meter_lock(bar,"Test phase")
            QTest.mouseClick(bar,Qt.MouseButton.LeftButton,pos=QPoint(110,10))
            assert bar.value()==0 and not commits and bar.locked
            lock.click();assert not bar.locked
            QTest.mouseClick(bar,Qt.MouseButton.LeftButton,pos=QPoint(110,10))
            assert bar.value()==5 and commits==[5] and bar.locked
            QTest.keyClick(bar,Qt.Key.Key_Left);assert bar.value()==5
            usage=HealthBar(20,RED,commits.append,"Usage");usage.resize(100,20);usage_lock=meter_lock(usage,"Usage")
            QTest.mouseClick(usage,Qt.MouseButton.LeftButton,pos=QPoint(90,10));assert usage.value()==20
            usage_lock.click();QTest.mouseClick(usage,Qt.MouseButton.LeftButton,pos=QPoint(90,10));assert usage.value()>=90 and usage.locked
            from PySide6.QtWidgets import QLabel
            win.watch.set_progress(win.state["projects"]["Genesis HQ"],42,QLabel())
            assert project_percent(win.state["projects"]["Genesis HQ"])==(42,"CEO estimate")
            win.watch.set_usage("Claude",87,QLabel())
            assert usage_percent(win.watch.data,"Claude")==87
            assert percent_color(10)==RED and percent_color(90)==GREEN
            assert usage_color(10)==GREEN and usage_color(90)==RED
            save_team(win.state,None,"Smoke Team",["Claude"],"Claude","Review")
            assert team_members(win.state,"Smoke Team")==["Claude"]
            win.watch.change_tab("Hierarchy");app.processEvents()
            set_stage(win.state["projects"]["Genesis HQ"],"Closed-Testing")
            assert STAGES[win.state["projects"]["Genesis HQ"]["phase"]]=="Closed-Testing"
            win.watch.add_plan("Test daily priority")
            assert win.watch.plan_items()[0]["title"]=="Test daily priority"
            win.watch.finish_plan(win.watch.plan_items()[0],True)
            assert win.watch.plan_items()[0]["done"]
            win.show_hq("Dashboard")
            assert not win.widget_mode
            assert win.ceo.page=="Dashboard"
            for page in ["Projects","Work Orders","Company","GitHub","Google Drive","Settings","AI Boardroom"]:
                win.ceo.go(page)
            win.add_agent("ChatGPT");win.add_agent("Claude")
            win.input.setPlainText("Check demo sequence")
            win.send()
            def check():
                if win.worker:return
                assert [m["author"] for m in win.p()["messages"]]==["CEO","ChatGPT","Claude"]
                assert win.p()["messages"][1]["kind"]=="demo"
                app.exit(0)
            timer=QTimer();timer.timeout.connect(check);timer.start(30)
            QTimer.singleShot(15000,lambda:app.exit(1))
            return app.exec()
    try:
        folder=data_dir();folder.mkdir(parents=True,exist_ok=True)
        lock=QLockFile(str(folder/"instance.lock"));lock.setStaleLockTime(0)
        if not lock.tryLock(0):
            QMessageBox.warning(None,"Genesis Command","Another instance is running, or the lock cannot be acquired.");return 1
        path=folder/"agent_studio_state.json";state,warning=load_state(path)
        win=Main(state,path,warning,widget_mode="--widget" in sys.argv);win.show();return app.exec()
    except Exception as exc:
        QMessageBox.critical(None,"Startup failed",str(exc));return 1

if __name__=="__main__":
    sys.exit(main())
