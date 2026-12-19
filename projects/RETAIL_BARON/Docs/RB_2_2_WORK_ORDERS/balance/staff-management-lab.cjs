// C05 employee reference model; separate from Unity runtime. All money is integer cents.
// Proposed hire/training costs and work rates are tuning assumptions, not market quotes.
const {wages}=require('./realistic-economy-lab.cjs');
const roles={
  "cashier": {
    "hire": 3000,
    "training": 4000,
    "rate": 30
  },
  "stocker": {
    "hire": 3500,
    "training": 4500,
    "rate": 48
  },
  "supervisor": {
    "hire": 7500,
    "training": 0,
    "rate": 0
  },
  "manager": {
    "hire": 10000,
    "training": 0,
    "rate": 0
  }
};
const trainingMinutes=60;
function safe(n,label){if(!Number.isSafeInteger(n)||n<0)throw Error("Invalid "+label);return n;}

function createStaff(cash,reserve=0){return {openingCash:safe(cash,"cash"),cash,reserve:safe(reserve,"reserve"),clock:0,nextId:1,employees:[],hireSpent:0,trainingSpent:0,payrollNumerator:0,payrollPaid:0,work:{cashier:0,stocker:0},mode:"manual"};}

function hourly(e){return Math.round(wages[e.role]*(100+5*e.level)/100);}

function payrollDue(s){return Math.round(s.payrollNumerator/60);}

function payrollOutstanding(s){return payrollDue(s)-s.payrollPaid;}

function available(s){return Math.max(0,s.cash-s.reserve-payrollOutstanding(s));}

function hire(s,role,{approved=false}={}){if(!approved||!Object.hasOwn(roles,role)||roles[role].hire>available(s))return null;const id=s.nextId++;s.cash-=roles[role].hire;s.hireSpent+=roles[role].hire;s.employees.push({id,role,level:0,onDuty:false,active:true,trainingLeft:0,experienceMinutes:0,paidMinutes:0});return id;}

function setDuty(s,id,on){const e=s.employees.find(e=>e.id===id&&e.active);if(!e||typeof on!=="boolean")return false;e.onDuty=on;return true;}

function dismiss(s,id,approved=false){const e=s.employees.find(e=>e.id===id&&e.active);if(!approved||!e)return false;e.active=false;e.onDuty=false;e.trainingLeft=0;return true;}

function beginTraining(s,id,approved=false){const e=s.employees.find(e=>e.id===id&&e.active);if(!approved||!e||!e.onDuty||e.level>=2||e.trainingLeft||!roles[e.role].training||roles[e.role].training>available(s))return false;const fee=roles[e.role].training;s.cash-=fee;s.trainingSpent+=fee;e.trainingLeft=trainingMinutes;return true;}

function advance(s,minutes){safe(minutes,"minutes");if(minutes>10080)throw Error("advance at most one week");for(let i=0;i<minutes;i++){for(const e of s.employees){if(!e.active||!e.onDuty)continue;s.payrollNumerator+=hourly(e);e.paidMinutes++;if(e.trainingLeft>0){e.trainingLeft--;if(e.trainingLeft===0)e.level++;continue;}e.experienceMinutes++;if(Object.hasOwn(s.work,e.role))s.work[e.role]+=roles[e.role].rate*(100+15*e.level);}s.clock++;}}

function settlePayroll(s){const paid=Math.min(s.cash,payrollOutstanding(s));s.cash-=paid;s.payrollPaid+=paid;return paid;}

function summary(s){return {cash:s.cash,hired:s.employees.filter(e=>e.active).length,working:s.employees.filter(e=>e.active&&e.onDuty).length,payroll:payrollDue(s),paid:s.payrollPaid,unpaid:payrollOutstanding(s),hireSpent:s.hireSpent,trainingSpent:s.trainingSpent,checkoutCapacity:Math.floor(s.work.cashier/6000),restockCapacity:Math.floor(s.work.stocker/6000)};}

function setManagement(s,mode){if(!["manual","balanced","growth"].includes(mode))return false;if(mode!=="manual"&&!s.employees.some(e=>e.active&&e.onDuty&&e.role==="manager"))return false;s.mode=mode;return true;}

function recommend(s,{role,demandPerHour,existingCapacity,marginPerTask,shiftMinutes=480}){for(const [n,k] of [[demandPerHour,"demand"],[existingCapacity,"capacity"],[marginPerTask,"margin"],[shiftMinutes,"shift"]])safe(n,k);if(!["cashier","stocker"].includes(role)||shiftMinutes===0||shiftMinutes>480)return null;if(s.mode==="manual"||!s.employees.some(e=>e.active&&e.onDuty&&e.role==="manager"))return null;const extraTasks=Math.floor(Math.min(Math.max(0,demandPerHour-existingCapacity),roles[role].rate)*shiftMinutes/60);const payroll=Math.round(wages[role]*shiftMinutes/60),benefit=extraTasks*marginPerTask,payback=benefit-payroll-roles[role].hire;const buffer=s.mode==="balanced"?Math.round(payroll*.25):0;return {role,extraTasks,payroll,benefit,firstShiftNet:payback,affordable:available(s)>=roles[role].hire+payroll,worthwhile:payback>buffer,requiresApproval:true};}

function test(){
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 const s=createStaff(100000,25000);check(hire(s,"cashier")===null,"approval");
 const id=hire(s,"cashier",{approved:true});check(id===1&&s.cash===97000,"hire charge");
 advance(s,60);check(payrollDue(s)===0&&summary(s).checkoutCapacity===0,"off duty");
 check(setDuty(s,id,true),"schedule");advance(s,480);
 check(payrollDue(s)===13200&&summary(s).checkoutCapacity===240,"eight hour shift");
 check(settlePayroll(s)===13200&&settlePayroll(s)===0,"exactly once payroll");
 const t=createStaff(100000);const tid=hire(t,"cashier",{approved:true});setDuty(t,tid,true);
 check(!beginTraining(t,tid),"training approval");check(beginTraining(t,tid,true),"paid training");
 check(!beginTraining(t,tid,true),"no duplicate course");
 advance(t,30);check(t.employees[0].level===0&&summary(t).checkoutCapacity===0,"training not productive");
 setDuty(t,tid,false);advance(t,30);check(t.employees[0].trainingLeft===30,"off duty no free training");
 setDuty(t,tid,true);advance(t,30);check(t.employees[0].level===1&&payrollDue(t)===1650,"training completed, original wage");
 advance(t,420);check(summary(t).checkoutCapacity===241&&payrollDue(t)===13781,"trained capacity and wage");
 const trainingDay=summary(t);
 const copy=JSON.parse(JSON.stringify(t));advance(copy,60);advance(t,60);check(JSON.stringify(copy)===JSON.stringify(t),"save continuity");
 check(!dismiss(t,tid)&&dismiss(t,tid,true),"dismiss confirmation");
 const due=payrollDue(t);advance(t,60);check(payrollDue(t)===due,"no dismissed wages");check(payrollOutstanding(t)===due,"prior wages preserved");
 const limited=createStaff(5000,2500);check(hire(limited,"cashier",{approved:true})===null,"reserve");
 const broke=createStaff(3100);const bid=hire(broke,"cashier",{approved:true});setDuty(broke,bid,true);advance(broke,60);
 check(settlePayroll(broke)===100&&payrollOutstanding(broke)===1550&&broke.cash===0,"unpaid payroll");
 check(hire(broke,"stocker",{approved:true})===null,"unpaid commitments block discretionary spending");
 const m=createStaff(200000,50000);check(!setManagement(m,"balanced"),"no unstaffed delegation");
 const mid=hire(m,"manager",{approved:true});setDuty(m,mid,true);check(setManagement(m,"balanced"),"manager available");
 const low=recommend(m,{role:"cashier",demandPerHour:20,existingCapacity:30,marginPerTask:100});
 const high=recommend(m,{role:"cashier",demandPerHour:80,existingCapacity:30,marginPerTask:200});
 check(!low.worthwhile&&high.worthwhile&&high.affordable&&high.requiresApproval,"meaningful recommendation");
 check(m.employees.length===1,"recommendation never hires");setDuty(m,mid,false);
 check(recommend(m,{role:"cashier",demandPerHour:80,existingCapacity:30,marginPerTask:200})===null,"off duty manager");
 setManagement(m,"manual");setDuty(m,mid,true);check(recommend(m,{role:"cashier",demandPerHour:80,existingCapacity:30,marginPerTask:200})===null,"manual override");
 const trained=createStaff(100000);const xid=hire(trained,"cashier",{approved:true});setDuty(trained,xid,true);beginTraining(trained,xid,true);advance(trained,60);beginTraining(trained,xid,true);advance(trained,60);check(!beginTraining(trained,xid,true)&&trained.employees[0].level===2,"level cap");
 const stock=createStaff(100000);const sid=hire(stock,"stocker",{approved:true});setDuty(stock,sid,true);advance(stock,480);check(summary(stock).restockCapacity===384&&payrollDue(stock)===13800,"stocker wage and capacity");
 const partitionA=createStaff(100000),partitionB=createStaff(100000);for(const x of [partitionA,partitionB]){const e=hire(x,"stocker",{approved:true});setDuty(x,e,true);}
 advance(partitionA,480);for(let i=0;i<480;i++){advance(partitionB,1);settlePayroll(partitionB);}settlePayroll(partitionA);check(JSON.stringify(partitionA)===JSON.stringify(partitionB),"tick and payroll settlement invariance");
 for(const x of [s,t,copy,broke,m,trained,stock,partitionA,partitionB]){check(x.openingCash-x.hireSpent-x.trainingSpent-x.payrollPaid===x.cash,"cash identity");check(payrollDue(x)===x.payrollPaid+payrollOutstanding(x),"payroll identity");}
 return {checks,baseShift:summary(s),trainingDay,stockShift:summary(stock),low,high,level2Hourly:hourly(trained.employees[0])};
}
if(require.main===module) console.log(JSON.stringify(test(),null,2));
module.exports={roles,createStaff,hourly,payrollDue,payrollOutstanding,available,hire,setDuty,dismiss,beginTraining,advance,settlePayroll,summary,setManagement,recommend,test};
