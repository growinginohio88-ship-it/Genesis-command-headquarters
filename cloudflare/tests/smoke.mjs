import worker from '../src/index.js';
import { buildResearchAnalystMessages } from '../src/agent-provider.js';
import { readFile } from 'node:fs/promises';
const wranglerConfig=JSON.parse(await readFile(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
const requiredSecrets=wranglerConfig.secrets?.required||[];
for(const name of ['OWNER_PASSWORD_HASH','OWNER_PASSWORD_PEPPER','SESSION_SECRET']){
  if(!requiredSecrets.includes(name))throw new Error('required Worker secret declaration missing: '+name);
}
console.log('PASS required production authentication secrets are declared');
const packet={command_title:'Research test',command_objective:'Study the approved source evidence.',work_item_title:'Prepare a research brief',work_item_objective:'Summarize evidence and uncertainties.',approved_evidence:[{title:'Approved note',evidence:'A supplied evidence statement.'}]};
const messages=buildResearchAnalystMessages(packet);
if(messages.length!==2||!messages[0].content.includes('Research Analyst')||!messages[1].content.includes('approved_evidence'))throw new Error('Research Analyst task packet was not constrained correctly');
let rejected=false;try{buildResearchAnalystMessages({...packet,approved_evidence:[]})}catch(e){rejected=e.message==='APPROVED_EVIDENCE_REQUIRED'}
if(!rejected)throw new Error('Research Analyst accepted a packet without approved evidence');
console.log('PASS Research Analyst task packet is role-scoped and requires approved evidence');

if(wranglerConfig.ai?.binding!=='AI'||wranglerConfig.vars?.AI_PROVIDER!=='cloudflare_workers_ai'||wranglerConfig.vars?.AI_MODEL!=='@cf/zai-org/glm-4.7-flash'||wranglerConfig.vars?.AI_FREE_PLAN_CONFIRMED!=='false'||wranglerConfig.vars?.MODEL_EXECUTION_ENABLED!=='false')throw new Error('Workers AI must remain configured behind disabled execution and unconfirmed free-plan gates');
console.log('PASS Workers AI binding is configured but both execution and free-plan confirmation remain disabled');
const workerSource=await readFile(new URL('../src/index.js',import.meta.url),'utf8');
if(!workerSource.includes('path==="/agent-runs"&&method==="POST"')||!workerSource.includes('Only queued work items can be prepared')||!workerSource.includes('model_execution:false'))throw new Error('agent-run preparation safety boundary missing');
if(!workerSource.includes('startsWith("/agent-runs")'))throw new Error('agent-run API is not routed through the authenticated API handler');
console.log('PASS agent-run ledger is owner-routed and model execution remains disabled');
const providerSource=await readFile(new URL('../src/agent-provider.js',import.meta.url),'utf8');
if(!providerSource.includes('MODEL_EXECUTION_DISABLED')||!providerSource.includes('FREE_PLAN_NOT_CONFIRMED')||!providerSource.includes('APPROVED_EVIDENCE_REQUIRED')||!providerSource.includes('max_completion_tokens: MAX_OUTPUT_TOKENS'))throw new Error('Research Analyst provider safety gates missing');
if(providerSource.includes('tools:')||providerSource.includes('gateway:'))throw new Error('first agent must not expose tools or paid gateway billing');
console.log('PASS Research Analyst adapter fails closed and exposes no tools or gateway billing');
if(!workerSource.includes('AI_FREE_PLAN_CONFIRMED')||!workerSource.includes('DAILY_CALL_LIMIT')||!workerSource.includes('attempt_count=1')||!workerSource.includes('owner-supplied approved evidence'))throw new Error('Research Analyst execution safety controls missing');
console.log('PASS execution route has free-plan, daily-call, one-attempt and evidence gates');
if(!workerSource.includes('approved_evidence_json')||!workerSource.includes('input.approved_evidence'))throw new Error('owner-approved evidence is not persisted with the agent run');
console.log('PASS owner-approved evidence is persisted in the agent run packet');
import { createHmac } from 'node:crypto';
const password='correct horse battery staple 2026';
const pepper='test-only-pepper-do-not-use-in-production';
const hash=createHmac('sha256',pepper).update(password).digest('base64url');
const DB={prepare(sql){const statement={
  first:async()=>null,
  run:async()=>({success:true,meta:{changes:1}}),
  all:async()=>({results:[]})
};return {...statement,bind(...args){return statement}}}};
const env={DB,SESSION_SECRET:'test-session-secret-should-be-long-and-random-0123456789',OWNER_PASSWORD_HASH:hash,OWNER_PASSWORD_PEPPER:pepper,ASSETS:{fetch:async()=>new Response('asset')}};
const origin='https://genesis-test.workers.dev';
async function call(path,opts={}){return worker.fetch(new Request(origin+path,opts),env)}
let r=await call('/health'); if(r.status!==200)throw new Error('health failed');
const health=await r.json();if(health.budget_usd!==0||health.model_execution_enabled!==false)throw new Error('policy guard failed');
r=await call('/diagnostics');if(r.status!==200)throw new Error('diagnostics endpoint failed');
const diagnostics=await r.json();
if(!diagnostics.secrets?.owner_password_hash||!diagnostics.secrets?.owner_password_pepper||!diagnostics.secrets?.session_secret||!diagnostics.database?.login_attempts_table||diagnostics.password_values_exposed!==false)throw new Error('safe diagnostics did not report configured test bindings');
r=await call('/overview');if(r.status!==401)throw new Error('unauthenticated API was not blocked');
r=await call('/auth/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'127.0.0.1'},body:JSON.stringify({password})});
if(r.status!==200)throw new Error('owner login failed: '+r.status+' '+await r.text());
const setCookie=r.headers.get('set-cookie');const login=await r.json();if(!setCookie||!login.csrf_token)throw new Error('session cookie or csrf missing');
const cookie=setCookie.split(';')[0];
r=await call('/auth/session',{headers:{Cookie:cookie}});if(!(await r.json()).authenticated)throw new Error('session check failed');
r=await call('/commands',{method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({title:'Test command',objective:'Verify secure owner command creation',priority:'normal'})});
if(r.status!==403)throw new Error('CSRF was not enforced');
r=await call('/commands',{method:'POST',headers:{Origin:origin,Cookie:cookie,'X-CSRF-Token':login.csrf_token,'Content-Type':'application/json'},body:JSON.stringify({title:'Test command',objective:'Verify secure owner command creation',priority:'normal'})});
if(r.status!==201)throw new Error('authenticated command create failed: '+r.status+' '+await r.text());
const command=await r.json();if(command.status!=='awaiting_executive_plan')throw new Error('command status unexpected');
// Exercise plan validation and atomic D1 batch behavior with an isolated test double.
let planBatchCalls=0,planBatchStatements=[];
const planDb={prepare(sql){return {sql,args:[],bind(...args){this.args=args;return this},first:async()=>({id:'test-command-id',status:'awaiting_executive_plan'}),run:async()=>({success:true}),all:async()=>({results:[]})}},async batch(statements){planBatchCalls++;planBatchStatements=statements;return statements.map(()=>({success:true}))}};
const planEnv={...env,DB:planDb};
async function planCall(payload){return worker.fetch(new Request(origin+'/commands/test-command-id/plan',{method:'POST',headers:{Origin:origin,Cookie:cookie,'X-CSRF-Token':login.csrf_token,'Content-Type':'application/json'},body:JSON.stringify(payload)}),planEnv)}
r=await planCall({rationale:'A valid staged plan',steps:[{title:'Bad department',objective:'This objective is long enough for validation.',department:'unknown',depends_on:[]}]});
if(r.status!==400||planBatchCalls!==0)throw new Error('invalid plan was not rejected before database writes');
r=await planCall({rationale:'A valid staged plan',steps:[{title:'Wrong role',objective:'This objective is long enough for validation.',department:'research',assignee_role:'engineering-01',priority:'high',depends_on:[]}]});
if(r.status!==400||planBatchCalls!==0)throw new Error('department-role mismatch was not rejected');
r=await planCall({rationale:'A valid staged plan',steps:[{title:'Research requirements',objective:'Identify requirements, constraints and acceptance criteria.',department:'research',assignee_role:'research-02',priority:'high',depends_on:[]},{title:'Build solution',objective:'Implement the approved solution and record evidence.',department:'engineering',assignee_role:'engineering-01',priority:'normal',depends_on:[0,0]}]});
if(r.status!==400||planBatchCalls!==0)throw new Error('duplicate dependencies were not rejected');
r=await planCall({rationale:'A valid staged plan',steps:[{title:'Research requirements',objective:'Identify requirements, constraints and acceptance criteria.',department:'research',assignee_role:'research-02',priority:'high',depends_on:[]},{title:'Build solution',objective:'Implement the approved solution and record evidence.',department:'engineering',assignee_role:'engineering-01',priority:'normal',depends_on:[0]}]});
if(r.status!==201||planBatchCalls!==1||planBatchStatements.length!==4)throw new Error('valid plan was not committed as one atomic D1 batch');
console.log('PASS invalid execution plans rejected before writes');
console.log('PASS valid execution plan committed in one atomic batch');
r=await call('/organization',{headers:{Cookie:cookie}});if(r.status!==200)throw new Error('protected organization route failed');
console.log('PASS health and $0 guard');
console.log('PASS unauthenticated API blocked');
console.log('PASS owner login and signed session');
console.log('PASS CSRF rejection');
console.log('PASS authenticated command creation');
console.log('PASS protected organization data');
r=await call('/commands',{method:'POST',headers:{Origin:'https://attacker.example',Cookie:cookie,'X-CSRF-Token':login.csrf_token,'Content-Type':'application/json'},body:JSON.stringify({title:'Bad origin',objective:'Must be rejected due to cross origin'})});
if(r.status!==403)throw new Error('cross-origin write was not rejected');
r=await call('/auth/logout',{method:'POST',headers:{Origin:origin,Cookie:cookie,'X-CSRF-Token':login.csrf_token,'Content-Type':'application/json'},body:'{}'});
if(r.status!==200||!(r.headers.get('set-cookie')||'').includes('Max-Age=0'))throw new Error('logout did not clear session');
r=await call('/',{headers:{Accept:'text/html'}});if(r.status!==200||!r.headers.get('content-security-policy')?.includes("script-src 'self'"))throw new Error('static shell security headers missing');
console.log('PASS cross-origin write rejected');
console.log('PASS logout clears secure session cookie');
console.log('PASS static shell receives security headers');
