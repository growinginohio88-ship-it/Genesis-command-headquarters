#!/usr/bin/env python3
"""Genesis Compute Link 0.1 — short trusted-LAN browser CPU benchmark."""
import argparse, ipaddress, json, secrets, threading, time, uuid, socket, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PAGE = r"""<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Genesis Compute Link</title><style>body{font:16px system-ui;max-width:700px;margin:32px auto;padding:0 16px;background:#111827;color:#eee}button{padding:12px;margin:4px;font:inherit}pre{white-space:pre-wrap;overflow-wrap:anywhere}small{color:#ccc}</style>
<h1>Genesis Compute Link 0.1</h1><p id="role"></p><p>Keep this tab open and visible. Stop if the phone becomes hot. One CPU worker per device; no RAM sharing.</p>
<div id="controls" hidden><button id="solo">1. Laptop only</button><button id="pair">2. Laptop + phone</button><button id="stop">Stop test</button></div>
<button id="pause">Pause worker</button><pre id="status">Connecting...</pre>
<script>
const p=new URLSearchParams(location.hash.slice(1)), token=p.get('key'), admin=p.get('admin'), id=crypto.randomUUID?crypto.randomUUID():Math.random().toString(36).slice(2)+Date.now();
const role=admin?'laptop':'phone'; let paused=false, busy=false, stopped=false;
const workerCode='onmessage=e=>{let {job,rounds}=e.data;let x=(job+1)>>>0;for(let i=0;i<rounds;i++){x=Math.imul(x^ (x>>>13),0x5bd1e995)>>>0;x=(x+0x9e3779b9)>>>0;}postMessage(x)}';
let worker;
function initWorker(){worker=new Worker(URL.createObjectURL(new Blob([workerCode],{type:'text/javascript'})))}
initWorker();
async function api(action, extra={}){const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token,'X-Admin':admin||''},body:JSON.stringify({id,...extra})});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
document.getElementById('role').textContent=role==='laptop'?'Laptop controller':'Phone worker';
document.getElementById('controls').hidden=!admin;
async function start(mode){try{await api('start',{mode});}catch(e){alert(e.message)}}
document.getElementById('solo').onclick=()=>start('solo');
document.getElementById('pair').onclick=()=>start('pair');
document.getElementById('stop').onclick=()=>api('stop').catch(e=>alert(e.message));
document.getElementById('pause').onclick=()=>{paused=!paused;if(paused){worker.terminate();busy=false;}else{initWorker()}document.getElementById('pause').textContent=paused?'Resume worker':'Pause worker'};
async function loop(){try{
 if(!paused&&!busy){const job=await api('claim');if(job.job!==undefined&&!paused){busy=true;worker.onmessage=async e=>{try{await api('result',{run:job.run,job:job.job,value:e.data})}catch(_){}finally{busy=false}};worker.postMessage(job)}}
 const s=await api('status',{paused});document.getElementById('status').textContent=JSON.stringify(s,null,2);
 }catch(e){document.getElementById('status').textContent='Connection error: '+e.message}finally{setTimeout(loop,350)}}
loop();
</script></html>"""

class State:
    def __init__(self, rounds, jobs):
        self.lock=threading.Lock(); self.rounds=rounds; self.jobs=jobs
        self.run=None; self.baseline=None; self.workers={}
    def dispatch(self, action, data, admin):
        now=time.monotonic(); ident=data.get("id")
        if not isinstance(ident,str) or not 1<=len(ident)<=100: raise ValueError("bad worker ID")
        self.workers={k:v for k,v in self.workers.items() if now-v["seen"]<15}
        role="laptop" if admin else "phone"
        self.workers[ident]={"role":role,"seen":now,"paused":bool(data.get("paused",False)) if action=="status" else self.workers.get(ident,{}).get("paused",False)}
        if self.run and self.run["finished"] is None and now-self.run["start"]>120:
            self.run["finished"]=now; self.run["error"]="120-second safety limit"
        if action=="start":
            if not admin: raise PermissionError()
            mode=data.get("mode")
            if mode not in ("solo","pair"): raise ValueError("bad mode")
            if self.run and self.run["finished"] is None: raise ValueError("stop or finish current test")
            if mode=="pair" and self.baseline is None: raise ValueError("finish baseline first")
            if mode=="pair" and not any(v["role"]=="phone" and not v["paused"] for v in self.workers.values()): raise ValueError("connect phone first")
            self.run={"id":uuid.uuid4().hex,"mode":mode,"start":now,"finished":None,"error":None,"done":{},"leases":{},"counts":{}}
            return {"started":mode}
        r=self.run
        if action=="stop":
            if not admin: raise PermissionError()
            if r and r["finished"] is None: r["finished"]=now; r["error"]="stopped"
            return {"stopped":True}
        if action=="claim":
            if not r or r["finished"] is not None or (r["mode"]=="solo" and not admin): return {}
            if any(owner==ident and now-t<15 for owner,t in r["leases"].values()): return {}
            for j in range(self.jobs):
                if j not in r["done"] and (j not in r["leases"] or now-r["leases"][j][1]>=15):
                    r["leases"][j]=(ident,now); return {"run":r["id"],"job":j,"rounds":self.rounds}
            return {}
        if action=="result":
            j=data.get("job"); value=data.get("value")
            if not r or r["finished"] is not None or data.get("run")!=r["id"]: return {"accepted":False}
            if type(j)!=int or not 0<=j<self.jobs or type(value)!=int or not 0<=value<2**32: raise ValueError("bad result")
            if r["leases"].get(j,(None,))[0]!=ident or j in r["done"]: return {"accepted":False}
            r["done"][j]=value; r["counts"][role]=r["counts"].get(role,0)+1
            if len(r["done"])==self.jobs:
                r["finished"]=now
                if r["mode"]=="solo": self.baseline=(now-r["start"],dict(r["done"]))
            return {"accepted":True}
        if action!="status": raise ValueError("unknown action")
        out={"connected":[{"role":v["role"],"paused":v["paused"]} for v in self.workers.values()],"baseline_seconds":round(self.baseline[0],2) if self.baseline else None}
        if r:
            elapsed=(r["finished"] or now)-r["start"]
            out.update(mode=r["mode"],completed=len(r["done"]),total=self.jobs,seconds=round(elapsed,2),jobs_by_device=r["counts"],finished=r["finished"] is not None,error=r["error"])
            if r["mode"]=="pair" and r["finished"] and not r["error"] and self.baseline:
                match=r["done"]==self.baseline[1]; out["results_match_baseline"]=match
                if match and r["counts"].get("phone",0)>0 and r["counts"].get("laptop",0)>0: out["speedup"]=round(self.baseline[0]/max(elapsed,0.001),3)
        return out

def main():
    parser=argparse.ArgumentParser(); parser.add_argument("--ip",help="Laptop's private IPv4 address"); parser.add_argument("--open-browser",action="store_true"); parser.add_argument("--port",type=int,default=8765); parser.add_argument("--rounds",type=int,default=12000000); parser.add_argument("--jobs",type=int,default=48); args=parser.parse_args()
    if not args.ip:
        suggested=""
        try:
            with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as probe:
                probe.connect(("192.0.2.1",9))  # Route lookup only; no data sent.
                candidate=ipaddress.ip_address(probe.getsockname()[0])
                if any(candidate in ipaddress.ip_network(n) for n in ("10.0.0.0/8","172.16.0.0/12","192.168.0.0/16")): suggested=str(candidate)
        except OSError: pass
        print("Use a trusted private Wi-Fi network only. Check ipconfig if the suggested IP is not your Wi-Fi adapter.")
        args.ip=input("Laptop private IPv4 address"+(" ["+suggested+"]" if suggested else "")+": ").strip() or suggested
    try: ip=ipaddress.ip_address(args.ip)
    except ValueError: parser.error("enter a valid private IPv4 address")
    if ip.version!=4 or not (ip.is_loopback or any(ip in ipaddress.ip_network(n) for n in ("10.0.0.0/8","172.16.0.0/12","192.168.0.0/16"))): parser.error("use a private LAN IPv4 address")
    if not 100000<=args.rounds<=50000000 or not 4<=args.jobs<=100: parser.error("rounds or jobs outside safe test bounds")
    token=secrets.token_urlsafe(24); admin_key=secrets.token_urlsafe(24); state=State(args.rounds,args.jobs)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def send(self,code,body,typ="application/json"):
            b=body.encode(); self.send_response(code); self.send_header("Content-Type",typ); self.send_header("Content-Length",str(len(b))); self.send_header("Cache-Control","no-store"); self.send_header("Referrer-Policy","no-referrer"); self.end_headers(); self.wfile.write(b)
        def do_GET(self):
            if self.path=="/": self.send(200,PAGE,"text/html; charset=utf-8")
            else: self.send(404,"{}")
        def do_POST(self):
            if not self.path.startswith("/api/") or not secrets.compare_digest(self.headers.get("Authorization",""),"Bearer "+token): return self.send(403,"{}")
            try:
                n=int(self.headers.get("Content-Length","0"))
                if not 0<n<=4096: raise ValueError("invalid length")
                self.connection.settimeout(5); data=json.loads(self.rfile.read(n)); admin=secrets.compare_digest(self.headers.get("X-Admin",""),admin_key)
                if not isinstance(data,dict): raise ValueError("invalid body")
                with state.lock: result=state.dispatch(self.path[5:],data,admin)
                self.send(200,json.dumps(result))
            except PermissionError: self.send(403,"{}")
            except (ValueError,TypeError,TimeoutError): self.send(400,"{}")
    server=ThreadingHTTPServer((args.ip,args.port),Handler)
    base=f"http://{args.ip}:{args.port}/#key={token}"
    print("Laptop only (keep private): "+base+"&admin="+admin_key,flush=True)
    print("Phone URL: "+base,flush=True)
    print("Trusted private Wi-Fi only; no port forwarding. Ctrl+C stops server.",flush=True)
    if args.open_browser:
        try: webbrowser.open(base+"&admin="+admin_key)
        except Exception: print("Open the printed laptop URL manually.",flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()

if __name__=="__main__": main()
