"""Reviewed public register baseline. Local import only; never assigns or approves work."""
import company as co
from watch_rules import STAGES, set_stage

SOURCE=co.HQ+"/issues/186"
REVIEWED="2026-12-16"
# Source: GMWO-001 Rev 2. Summary, not a replacement for the authoritative register.
BASELINE={
"Ask the Bible (KJV)":(4,"Awaiting approval","Verify update device acceptance and release approval","Testing","Confirm current update and complete device/release checks","Critical"),
"Harvest Ready":(4,"Testing","Confirm Play testing and physical device acceptance","Testing","Complete release acceptance and independent photo-accuracy evaluation","High"),
"Honor of Empires":(3,"Testing","Verify current alpha and Battle Lab on phone","Testing","Run current alpha acceptance and confirm remaining documented defects","High"),
"Retail Baron":(1,"Active","Verify Unity compile/device gate and current prototype","Code","Reconcile latest Unity prototype and RB-01 technical baseline","High"),
"The California Trail: 1849":(1,"Active","Review current source and physical prototype acceptance","Testing","Reconcile current CT/P-CODE delivery and remaining acceptance gates","High"),
"Plant Recon":(1,"Active","Validate offline recognition and research integration","Code","Reconcile GF-001/002/003 branches and independent recognition gates","High"),
"Genesis HQ":(0,"Active","Confirm current master builds and backups","Business","Verify Drive master backups and current source/build integrity","Normal"),
"Gold Baron":(0,"On hold","CEO authorization required for activation","","","Low"),
"Genesis Cultivator":(0,"Not reviewed","Review current content and promotion priorities","","","Normal"),
"Genesis Command":(1,"Testing","CEO dashboard and installer acceptance","","","Normal"),
}
def import_baseline(state):
    co.setup(state)
    company=state["company"]
    if company.get("baseline_imported"):
        return 0
    added=0
    for name,(phase,status,nxt,category,title,priority) in BASELINE.items():
        if name not in state["projects"]:continue
        p=state["projects"][name];c=p["company"]
        # Do not overwrite existing CEO changes. Phase is a suggested classification.
        if c["status"]=="Not reviewed" and not c["next"]:
            if p["phase"]==0 and not p["messages"]:set_stage(p,STAGES[phase],True)
            c["status"]=status;c["next"]=nxt
        if title and not any(t["title"]==title and t["project"]==name for t in company["tasks"]):
            t=co.new_task(name,title,category,priority)
            t["notes"]="Imported summary of public GMWO-001 Rev 2, reviewed "+REVIEWED+". Reconcile current status before assigning or reopening completed work. No assignment or release approval implied."
            t["evidence"]=SOURCE
            company["tasks"].append(t);added+=1
    company["baseline_imported"]=REVIEWED
    return added
