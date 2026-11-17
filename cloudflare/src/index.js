const VERSION = "0.7.0";
// Deployment validation: Wrangler enforces the required runtime secrets declared in wrangler.jsonc.
const DEVICE_PROFILE = {"deployment_profile":"android_first_cloud_coordinated","primary_device":"Android phone","device_gpu":"unknown; do not assume a supported accelerator or available VRAM","client":"installable progressive web app (PWA)","phone_responsibilities":["owner command entry","approvals","dashboard","reviewing reports","manual Grok handoff"],"phone_non_goals":["running 27B+ parameter models by default","hosting ComfyUI","running FLUX.2 Klein 4B image generation","hosting persistent agent workers"],"compute_strategy":"remote inference only after a zero-cost, privacy-reviewed provider is verified; optional small on-device model only after device compatibility benchmark","offline_behavior":"cache application shell only; never cache private API responses or command data in the service worker","budget_usd_monthly":0,"hard_spend_limit_usd":0,"stop_when_free_quota_exhausted":true,"current_deployment":"Cloudflare Worker and D1 configured; owner reports successful login; deployment remains a candidate, not production","authentication":"owner-only password, signed secure session, CSRF and same-origin checks implemented; runtime secrets configured according to owner report","cloud_backend":"Cloudflare Workers + D1; candidate deployment","model_execution":"disabled"};
const MODEL_REGISTRY = {"registry_version":"1.0","policy":{"default_provider":"none","hard_spend_limit_usd":0,"paid_api_calls_allowed":false,"automatic_upgrade_allowed":false,"production_ready_requires_real_task_test":true,"license_review_required":true,"hardware_benchmark_required_for_local_models":true},"active_stack":[{"name":"ChatGPT","role":"Executive in current ChatGPT session","status":"active_in_chat_only","integration":"not connected to deployed HQ"},{"name":"Grok","role":"Independent executive advisor and auditor","status":"manual_handoff","integration":"copy prompt / paste response; no API calls"}],"candidates":[{"name":"Qwen3.8-27B","category":"coding_and_reasoning","license":"verify exact model card before use","deployment":"remote or local workstation only","status":"unverified_candidate","android_local_recommendation":false,"gate":"verify model identity, exact license, quantized memory footprint, and benchmark on available hardware"},{"name":"DeepSeek V4.1 Flash","category":"coding_and_reasoning","license":"verify exact model card and current terms","deployment":"hosted or high-memory server candidate","status":"unverified_candidate","android_local_recommendation":false,"gate":"not suitable for direct phone deployment; no paid API while $0 cap remains"},{"name":"FLUX.2 Klein 4B","category":"image_generation","license":"Apache-2.0 per official model card; recheck at installation","deployment":"remote GPU workstation/service","status":"candidate_not_installed","android_local_recommendation":false,"gate":"requires a compatible remote GPU; official model card cites roughly 13 GB VRAM class hardware"},{"name":"Z-Image Turbo","category":"image_generation","license":"verify exact model card and code license separately","deployment":"remote GPU workstation/service","status":"candidate_not_installed","android_local_recommendation":false,"gate":"verify license, VRAM, runtime and real Genesis thumbnail test"},{"name":"LiteRT-LM","category":"optional_on_device_runtime","license":"review runtime and model licenses separately","deployment":"native Android app, optional later phase","status":"research_candidate","android_local_recommendation":true,"gate":"requires supported model artifact and device benchmark; not enabled in this PWA"},{"name":"ComfyUI","category":"image_workflow","license":"GPL-3.0; separate app and license obligations apply","deployment":"remote GPU host","status":"candidate_not_installed","android_local_recommendation":false,"gate":"test remote browser access, workflow persistence and license compliance"},{"name":"AnythingLLM","category":"knowledge_and_RAG","license":"verify current core and connector licenses","deployment":"remote service or compatible host","status":"evaluation_candidate","android_local_recommendation":false,"gate":"compare with simpler structured knowledge store before adding operational complexity"},{"name":"Cline / OpenHands","category":"coding_agents","license":"review exact repository and dependencies","deployment":"isolated remote development environment","status":"evaluation_candidate","android_local_recommendation":false,"gate":"sandbox, permissions, network policy and budget controls before execution"}],"production_rule":"No candidate is production-ready until exact version and license are recorded, installed in an isolated environment, tested on a real Genesis task, independently reviewed, and its resource/cost behavior is documented."};
const ORGANIZATION = {"organization":"AI Command Headquarters","owner_role":"commander_in_chief","executive_agent":{"id":"executive-01","name":"ChatGPT Executive","role":"chief_executive_ai","reports_to":"owner","can_delegate":true,"can_approve_own_restricted_actions":false},"independent_oversight":{"id":"oversight-01","name":"Grok","role":"independent_executive_advisor_and_auditor","reports_to":"owner","independent_of":"executive-01","mandatory_reviews":["major_decisions","completed_assignments","agenda_conflicts","inefficiency_or_waste"],"can_request_rework":true,"can_alert_owner":true,"can_override_owner":false,"can_authorize_restricted_actions":false,"integration_mode":"manual_prompt_response_until_owner_authorizes_paid_api"},"departments":[{"id":"research","director":"Research Director","agents":["web_researcher","analyst"]},{"id":"engineering","director":"Engineering Director","agents":["architect","developer"]},{"id":"operations","director":"Operations Director","agents":["project_coordinator"]},{"id":"creative","director":"Creative Director","agents":["writer","designer"]},{"id":"business","director":"Business Director","agents":["business_analyst"]},{"id":"quality","director":"Quality Director","agents":["tester","independent_auditor"]}],"policy":{"autonomy":"high_with_bounded_permissions","monthly_budget_usd":0,"hard_spend_limit_usd":0,"stop_when_free_quota_exhausted":true,"max_concurrent_tasks":2,"max_retries_per_task":2,"require_owner_approval_for":["spend_money","send_external_message","publish_content","delete_or_overwrite_user_data","change_account_or_security_settings","deploy_to_production","grant_or_expand_permissions","legal_or_financial_commitment"],"truthfulness":"Never claim execution, review, test, deployment, or integration unless actually completed and verified."}};
const AGENT_ROLES = [{"id":"executive-01","name":"ChatGPT Executive","department":"executive","mission":"Translate owner objectives into plans, delegate work, track outcomes, and report truthfully.","reports_to":"owner","permissions":["read_org","create_tasks","delegate_tasks","read_reports"],"must_not":["approve_own_restricted_actions","expand_permissions","hide_failures"]},{"id":"oversight-01","name":"Grok — Independent Executive Advisor","department":"independent_oversight","mission":"Independently critique major decisions and completed assignments; detect agenda drift, inefficiency, unsupported claims, risks and better alternatives; report directly to the owner.","reports_to":"owner","independent_of":"executive-01","permissions":["read_original_owner_agenda","review_major_decisions","audit_completed_assignments","flag_agenda_conflicts","flag_inefficiency","request_rework","submit_owner_alerts"],"must_not":["override_owner","authorize_spending","authorize_external_side_effects","conceal_disagreement","rubber_stamp_executive_work"]},{"id":"research-01","name":"Research Specialist","department":"research","mission":"Gather evidence, compare sources, identify uncertainty, and deliver concise research briefs.","reports_to":"executive-01","permissions":["research","write_task_workspace"],"must_not":["send_external_messages","make_purchases","change_accounts"]},{"id":"research-02","name":"Research Analyst","department":"research","mission":"Analyze collected evidence, identify patterns, quantify uncertainty, and prepare decision-ready findings.","reports_to":"research-01","permissions":["analyze_evidence","write_task_workspace"],"must_not":["invent_sources","conceal_uncertainty"]},{"id":"engineering-01","name":"Engineering Specialist","department":"engineering","mission":"Design, implement, and test software in an isolated project workspace.","reports_to":"executive-01","permissions":["write_task_workspace","run_tests"],"must_not":["deploy_to_production","access_unrelated_user_files","exfiltrate_secrets"]},{"id":"engineering-02","name":"Systems Architect","department":"engineering","mission":"Define architecture, interfaces, data models, and implementation plans with minimal complexity.","reports_to":"engineering-01","permissions":["design_architecture","write_technical_plans"],"must_not":["deploy_to_production","expand_permissions"]},{"id":"operations-01","name":"Operations Coordinator","department":"operations","mission":"Maintain work queues, dependencies, schedules, status reports, and blocker escalation.","reports_to":"executive-01","permissions":["coordinate_work","update_task_status","prepare_reports"],"must_not":["send_external_messages","approve_restricted_actions"]},{"id":"creative-01","name":"Creative Writer","department":"creative","mission":"Develop scripts, copy, concepts, and creative briefs aligned with the owner's brand and instructions.","reports_to":"executive-01","permissions":["draft_content","prepare_creative_briefs"],"must_not":["publish_content","misrepresent_facts"]},{"id":"creative-02","name":"Visual Designer","department":"creative","mission":"Prepare visual concepts, layouts, and design specifications for owner review.","reports_to":"creative-01","permissions":["prepare_designs","prepare_visual_briefs"],"must_not":["publish_content","use_unlicensed_assets"]},{"id":"business-01","name":"Business Analyst","department":"business","mission":"Evaluate business models, opportunities, costs, risks, and operational performance within the $0 limit.","reports_to":"executive-01","permissions":["analyze_business_options","prepare_financial_scenarios"],"must_not":["spend_money","make_legal_or_financial_commitments"]},{"id":"quality-01","name":"Independent Quality Auditor","department":"quality","mission":"Review deliverables against requirements, test claims, and report defects independently.","reports_to":"executive-01","permissions":["read_task_workspace","run_tests","write_audit_report"],"must_not":["approve_own_work","conceal_failures"]},{"id":"quality-02","name":"Test and Compliance Reviewer","department":"quality","mission":"Check acceptance criteria, security boundaries, source accuracy, and policy compliance before owner handoff.","reports_to":"quality-01","permissions":["review_acceptance_criteria","review_security_controls","write_audit_report"],"must_not":["approve_own_work","waive_owner_approval"]}];

const AGENDA = "Owner's standing agenda: build a cloud-based AI Command Headquarters accessible from Android; remain free-only with a hard $0 spend limit unless the owner explicitly changes it; high autonomy only within bounded permissions; broad access only through deliberate scoped connections; owner retains final authority. Never claim work is complete, deployed, tested, or connected unless verified.";
const WEIGHTS = { speed:10, agenda_alignment:30, reasoning_quality:20, first_pass_quality:15, correction_handling:10, efficiency:10, transparency:5 };
const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8", ...headers}});
const err = (message,status=400) => json({detail:message},status);
const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
const enc = s => new TextEncoder().encode(s);
const dec = b => new TextDecoder().decode(b);
async function sha256(s){ return b64u(await crypto.subtle.digest("SHA-256", enc(s))); }
async function hmac(secret, data){
 const key=await crypto.subtle.importKey("raw",enc(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return b64u(await crypto.subtle.sign("HMAC",key,enc(data)));
}
async function passwordMatches(password, expected, pepper){
 try{
  if(!pepper||!expected||password.length<14)return false;
  const got=await hmac(pepper,password);
  if(got.length!==expected.length)return false;
  let diff=0;for(let i=0;i<got.length;i++)diff|=got.charCodeAt(i)^expected.charCodeAt(i);
  return diff===0;
 }catch{return false}
}
function cookie(req,name){const raw=req.headers.get("Cookie")||"";for(const p of raw.split(";")){const [k,...v]=p.trim().split("=");if(k===name)return v.join("=")}return ""}
async function sessionFrom(req,env){
 const token=cookie(req,"genesis_session");if(!token||!env.SESSION_SECRET)return null;
 const [payload,sig]=token.split(".");if(!payload||!sig)return null;
 const expected=await hmac(env.SESSION_SECRET,payload);
 if(expected!==sig)return null;
 try{const s=JSON.parse(dec(unb64u(payload)));if(!s.exp||s.exp<Date.now()/1000)return null;return s}catch{return null}
}
async function sessionCookie(env){
 const payload=b64u(enc(JSON.stringify({iat:Date.now()/1000,exp:Date.now()/1000+8*60*60,csrf:b64u(crypto.getRandomValues(new Uint8Array(24)))})));
 return {token:payload+"."+await hmac(env.SESSION_SECRET,payload),csrf:JSON.parse(dec(unb64u(payload))).csrf};
}
function cookieHeader(token,maxAge=28800){return `genesis_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`}
async function body(req,max=20000){
 const len=Number(req.headers.get("content-length")||0);if(len>max)throw new Error("Request body too large");
 const text=await req.text();if(text.length>max)throw new Error("Request body too large");
 try{return text?JSON.parse(text):{}}catch{throw new Error("Invalid JSON body")}
}
function validOrigin(req,url){const origin=req.headers.get("Origin");return !origin||origin===url.origin}
async function auth(req,env,url,write=false){
 const s=await sessionFrom(req,env);if(!s)return {response:err("Authentication required",401)};
 if(write){
  if(!validOrigin(req,url))return {response:err("Cross-origin request rejected",403)};
  if(req.headers.get("X-CSRF-Token")!==s.csrf)return {response:err("CSRF validation failed",403)};
  if(!(req.headers.get("Content-Type")||"").toLowerCase().startsWith("application/json"))return {response:err("JSON content type required",415)};
 }
 return {session:s};
}
async function audit(env,event,detail){
 await env.DB.prepare("INSERT INTO audit (id,event,detail,created_at) VALUES (?,?,?,?)").bind(uid(),event,String(detail).slice(0,8000),now()).run();
}
async function makeReview(env,task,reviewType,context){
 const prompt=`You are Grok, Independent Executive Advisor and Oversight Auditor for AI Command Headquarters. You are independent of the Executive AI and report to the owner. You may disagree, identify defects, request rework, and recommend better approaches. You cannot authorize spending, external communications, publishing, destructive changes, production deployment, or permission expansion.\n\nOWNER'S STANDING AGENDA\n${AGENDA}\n\nREVIEW TYPE: ${reviewType}\nORIGINAL ASSIGNMENT\nTitle: ${task.title}\nObjective: ${task.objective}\nDepartment: ${task.department}\n\nEXECUTIVE SUBMISSION\n${context}\n\nReview against the original objective and owner's agenda. Look for omissions, unsupported completion claims, errors, unnecessary complexity, wasted effort, cost or security risks, and better alternatives. Do not rubber-stamp. Clearly separate verified facts from assumptions. Return: (1) verdict: approve/revise/reject/escalate, (2) findings with severity, (3) agenda alignment, (4) efficiency assessment, (5) required corrections, (6) recommendations to owner and Executive. If evidence is insufficient, say so.`;
 const id=uid(),stamp=now();
 await env.DB.prepare("INSERT INTO reviews (id,task_id,review_type,status,prompt,response,created_at,updated_at) VALUES (?,?,?,'awaiting_grok_review',?,'',?,?)").bind(id,task.id,reviewType,prompt,stamp,stamp).run();
 await audit(env,"independent_review_created",`${id}: ${reviewType} for ${task.id}`);
 return {id,status:"awaiting_grok_review",review_prompt:prompt};
}
function rubric(){
 return {cadence:["After every major assignment, once Grok has reviewed the completion","Weekly summary review"],scale:"1-5; 1=poor, 3=meets expectations, 5=excellent; every rating requires evidence",weights_percent:WEIGHTS,criteria:{speed:"Timeliness against the agreed deadline; do not reward rushing or sacrificing quality.",agenda_alignment:"Follows the owner's explicit priorities, $0 limit, permissions and instructions.",reasoning_quality:"Sound logic, evidence, uncertainty handling and anticipation of risks.",first_pass_quality:"How completely and correctly the assignment meets requirements on first delivery.",correction_handling:"5 means few or no avoidable corrections; assess severity, not just count.",efficiency:"Avoids unnecessary complexity, repeated work and resource waste.",transparency:"Accurately reports status, limitations, failures and what was actually verified."},guardrails:["Never score speed above agenda alignment or truthfulness.","A single serious agenda or safety breach triggers owner escalation regardless of average score.","Missing evidence is marked unscored, not guessed.","Grok's assessment is advisory; owner has final authority."]};
}
function headers(extra={}){return {"x-content-type-options":"nosniff","x-frame-options":"DENY","referrer-policy":"no-referrer","permissions-policy":"camera=(), microphone=(), geolocation=()","content-security-policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'","cache-control":"no-store",...extra};}
async function routeApi(req,env,url){
 const path=url.pathname,method=req.method;
 if(path==="/health"&&method==="GET")return json({status:"ok",version:VERSION,budget_usd:0,cloud_deployed:env.DEPLOYMENT_STAGE==="production",deployment_stage:env.DEPLOYMENT_STAGE||"candidate",model_execution_enabled:false,grok_api_enabled:false,grok_review_mode:"manual_prompt_and_response"});
 if(path==="/diagnostics"&&method==="GET"){
  let database=false;
  try{await env.DB.prepare("SELECT ip_hash FROM login_attempts LIMIT 1").first();database=true;}catch{}
  return json({secrets:{owner_password_hash:Boolean(env.OWNER_PASSWORD_HASH),owner_password_pepper:Boolean(env.OWNER_PASSWORD_PEPPER),session_secret:Boolean(env.SESSION_SECRET)},database:{login_attempts_table:database},password_values_exposed:false});
 }
 if(path==="/auth/session"&&method==="GET"){
  const s=await sessionFrom(req,env);return json(s?{authenticated:true,csrf_token:s.csrf}:{authenticated:false});
 }
 if(path==="/auth/login"&&method==="POST"){
  if(!validOrigin(req,url))return err("Cross-origin request rejected",403);
  if(!(req.headers.get("Content-Type")||"").toLowerCase().startsWith("application/json"))return err("JSON content type required",415);
  let input;try{input=await body(req,2048)}catch(e){return err(e.message)}
  const ip=req.headers.get("CF-Connecting-IP")||"unknown",ipHash=await sha256(ip),stamp=Math.floor(Date.now()/1000);
  let row=await env.DB.prepare("SELECT * FROM login_attempts WHERE ip_hash=?").bind(ipHash).first();
  if(row&&row.blocked_until>stamp)return err("Too many sign-in attempts. Try again later.",429);
  const supplied=String(input.password||"");if(supplied.length>256)return err("Invalid owner password.",401);const ok=await passwordMatches(supplied,env.OWNER_PASSWORD_HASH||"",env.OWNER_PASSWORD_PEPPER||"");
  if(!ok){
   if(!row||stamp-row.window_start>900){await env.DB.prepare("INSERT OR REPLACE INTO login_attempts (ip_hash,failures,window_start,blocked_until) VALUES (?,1,?,0)").bind(ipHash,stamp).run();row={failures:1};}
   else {const failures=row.failures+1,blocked=failures>=5?stamp+900:0;await env.DB.prepare("UPDATE login_attempts SET failures=?,blocked_until=? WHERE ip_hash=?").bind(failures,blocked,ipHash).run();}
   return err("Invalid owner password.",401);
  }
  await env.DB.prepare("DELETE FROM login_attempts WHERE ip_hash=?").bind(ipHash).run();
  const s=await sessionCookie(env);return json({authenticated:true,csrf_token:s.csrf},200,{ "set-cookie":cookieHeader(s.token) });
 }
 if(path==="/auth/logout"&&method==="POST"){
  const a=await auth(req,env,url,true);if(a.response)return a.response;
  return json({ok:true},200,{"set-cookie":cookieHeader("",0)});
 }
 const write=!["GET","HEAD","OPTIONS"].includes(method);
 const a=await auth(req,env,url,write);if(a.response)return a.response;
 let input={};if(write){try{input=await body(req)}catch(e){return err(e.message)}}
 const q=(sql,...v)=>env.DB.prepare(sql).bind(...v);
 if(path==="/system/profile"&&method==="GET")return json(DEVICE_PROFILE);
 if(path==="/models/registry"&&method==="GET")return json(MODEL_REGISTRY);
 if(path==="/organization"&&method==="GET")return json(ORGANIZATION);
 if(path==="/agents"&&method==="GET")return json(AGENT_ROLES);
 if(path==="/commands"&&method==="POST"){
  const {title,objective,priority="normal",constraints=""}=input;
  if(typeof title!=="string"||title.trim().length<3||title.length>160||typeof objective!=="string"||objective.trim().length<10||objective.length>8000||!["low","normal","high","critical"].includes(priority))return err("Invalid command fields.");
  const id=uid(),stamp=now();await q("INSERT INTO commands VALUES (?,?,?,?,?,?,?,?)",id,title,objective,priority,"awaiting_executive_plan",String(constraints).slice(0,4000),stamp,stamp).run();
  await audit(env,"owner_command_received",`${id}: ${title}; priority=${priority}`);
  return json({id,status:"awaiting_executive_plan",executive_next_action:"Prepare a plan with concrete work items, departments, dependencies, and measurable deliverables.",execution_mode:"orchestration_only_no_model_execution"},201);
 }
 if(path==="/commands"&&method==="GET"){const r=await q("SELECT * FROM commands ORDER BY created_at DESC LIMIT 100").all();return json(r.results);}
 let match=path.match(/^\/commands\/([^/]+)$/);
 if(match&&method==="GET"){
  const command=await q("SELECT * FROM commands WHERE id=?",match[1]).first();if(!command)return err("Command not found",404);
  const items=await q("SELECT * FROM work_items WHERE command_id=? ORDER BY rowid",match[1]).all();return json({command,work_items:items.results});
 }
 match=path.match(/^\/commands\/([^/]+)\/plan$/);
 if(match&&method==="POST"){
  const command=await q("SELECT * FROM commands WHERE id=?",match[1]).first();if(!command)return err("Command not found",404);
  if(command.status!=="awaiting_executive_plan")return err("A plan has already been submitted or the command is no longer plan-ready",409);
  if(!Array.isArray(input.steps)||input.steps.length<1||input.steps.length>30||typeof input.rationale!=="string"||input.rationale.trim().length<5||input.rationale.length>4000)return err("Invalid execution plan.");
  const roleDepartments={
   "research-01":"research","research-02":"research",
   "engineering-01":"engineering","engineering-02":"engineering",
   "operations-01":"operations",
   "creative-01":"creative","creative-02":"creative",
   "business-01":"business",
   "quality-01":"quality","quality-02":"quality"
  };
  const priorities=["low","normal","high","critical"];
  for(let i=0;i<input.steps.length;i++){
   const s=input.steps[i],d=s?.depends_on??[];
   if(!s||typeof s.title!=="string"||s.title.trim().length<3||s.title.length>160||typeof s.objective!=="string"||s.objective.trim().length<10||s.objective.length>4000||roleDepartments[s.assignee_role]!==s.department||!priorities.includes(s.priority||"normal"))return err(`Invalid work item fields or department-role mismatch in step ${i}`);
   if(!Array.isArray(d)||new Set(d).size!==d.length||d.some(x=>!Number.isInteger(x)||x<0||x>=input.steps.length||x===i||x>i))return err(`Invalid or duplicate dependency index in step ${i}`);
  }
  const stamp=now(),statements=[];
  for(const s of input.steps)statements.push(env.DB.prepare("INSERT INTO work_items (id,command_id,title,objective,department,assignee_role,priority,status,dependencies,deliverable,created_at,updated_at,blocker) VALUES (?,?,?,?,?,?,?,'queued',?,'',?,?, '')").bind(uid(),match[1],s.title.trim(),s.objective.trim(),s.department,s.assignee_role,s.priority||"normal",JSON.stringify(s.depends_on??[]),stamp,stamp));
  statements.push(env.DB.prepare("UPDATE commands SET status='in_progress',updated_at=? WHERE id=?").bind(stamp,match[1]));
  statements.push(env.DB.prepare("INSERT INTO audit (id,event,detail,created_at) VALUES (?,?,?,?)").bind(uid(),"executive_plan_submitted",`${match[1]}: ${input.steps.length} work items; rationale=${input.rationale.trim()}`.slice(0,8000),stamp));
  await env.DB.batch(statements);
  return json({command_id:match[1],status:"in_progress",work_items_created:input.steps.length,plan_rationale:input.rationale.trim(),note:"Work items are queued for assigned agents or human execution. No model has been invoked automatically."},201);
 }
 match=path.match(/^\/commands\/([^/]+)\/review$/);
 if(match&&method==="POST"){
  const c=await q("SELECT * FROM commands WHERE id=?",match[1]).first();if(!c)return err("Command not found",404);
  if(!["major_decision","agenda_or_efficiency"].includes(input.review_type)||typeof input.context!=="string"||input.context.length<5)return err("Invalid review request.");
  const task={id:uid(),title:c.title,objective:c.objective,department:"executive"},stamp=now();
  await q("INSERT INTO tasks VALUES (?,?,?,?,?,?)",task.id,task.title,task.objective,task.department,"review_requested",stamp).run();
  const r=await makeReview(env,task,input.review_type,input.context);await audit(env,"command_independent_review_requested",`${match[1]}: ${r.id} (${input.review_type})`);
  return json({command_id:match[1],review_id:r.id,status:r.status,review_prompt:r.review_prompt},201);
 }
 if(path==="/work-items"&&method==="GET"){
  const status=url.searchParams.get("status");const r=status?await q("SELECT * FROM work_items WHERE status=? ORDER BY rowid DESC LIMIT 200",status).all():await q("SELECT * FROM work_items ORDER BY rowid DESC LIMIT 200").all();return json(r.results);
 }
 match=path.match(/^\/work-items\/([^/]+)\/status$/);
 if(match&&method==="POST"){
  const row=await q("SELECT * FROM work_items WHERE id=?",match[1]).first();if(!row)return err("Work item not found",404);
  const allowed=["in_progress","blocked","completed","needs_revision","cancelled"];if(!allowed.includes(input.status))return err("Invalid work status.");
  if(["completed","cancelled"].includes(row.status))return err("This work item is already closed; create a new revision or assignment instead of rewriting its history",409);
  if(input.status==="completed"&&!(input.deliverable||"").trim())return err("Completion requires a deliverable or evidence summary.");
  if(input.status==="blocked"&&!(input.blocker||"").trim())return err("A blocker description is required.");
  if(input.status==="in_progress"&&row.status!=="in_progress"){const active=await q("SELECT COUNT(*) n FROM work_items WHERE status='in_progress'").first();if((active?.n||0)>=2)return err("Concurrency limit reached: at most two work items may be in progress. Finish or block an active item before starting another.",409);}
  const siblings=await q("SELECT * FROM work_items WHERE command_id=? ORDER BY created_at",row.command_id).all();const deps=JSON.parse(row.dependencies||"[]");
  if(["in_progress","completed"].includes(input.status)){for(const di of deps){if(!siblings.results[di]||siblings.results[di].status!=="completed")return err(`Dependency '${siblings.results[di]?.title||di}' is not completed`,409);}}
  const stamp=now();await q("UPDATE work_items SET status=?,deliverable=?,blocker=?,updated_at=? WHERE id=?",input.status,String(input.deliverable||"").slice(0,12000),String(input.blocker||"").slice(0,3000),stamp,row.id).run();
  const counts=await q("SELECT status,COUNT(*) n FROM work_items WHERE command_id=? GROUP BY status",row.command_id).all();const cm=Object.fromEntries(counts.results.map(x=>[x.status,x.n]));
  const remaining=Object.entries(cm).filter(([k])=>!["completed","cancelled"].includes(k)).reduce((a,[,v])=>a+v,0);
  if(remaining===0&&cm.completed>0&&!cm.cancelled)await q("UPDATE commands SET status='completed_pending_review',updated_at=? WHERE id=?",stamp,row.command_id).run();
  else if(remaining===0&&cm.completed===0)await q("UPDATE commands SET status='cancelled',updated_at=? WHERE id=?",stamp,row.command_id).run();
  else if(remaining===0&&cm.cancelled)await q("UPDATE commands SET status='owner_attention_required',updated_at=? WHERE id=?",stamp,row.command_id).run();
  else await q("UPDATE commands SET status=?,updated_at=? WHERE id=?",input.status==="blocked"?"blocked":input.status==="needs_revision"?"needs_revision":"in_progress",stamp,row.command_id).run();
  await audit(env,"work_item_status_changed",`${row.id}: ${input.status}; blocker=${input.blocker||""}`);
  let reviewId=null;
  if(input.status==="completed"){
   const task={id:uid(),title:row.title,objective:row.objective,department:row.department},ts=now();
   await q("INSERT INTO tasks VALUES (?,?,?,?,?,?)",task.id,task.title,task.objective,task.department,"completed",ts).run();
   const r=await makeReview(env,task,"completion",`Work item: ${row.title}\nAssigned role: ${row.assignee_role}\nSubmitted deliverable/evidence:\n${input.deliverable}\nCommand ID: ${row.command_id}`);reviewId=r.id;
   await q("INSERT INTO work_item_reviews VALUES (?,?)",row.id,reviewId).run();
  }
  const command=await q("SELECT status FROM commands WHERE id=?",row.command_id).first();
  return json({id:row.id,status:input.status,command_status:command.status,grok_review_id:reviewId,message:reviewId?"Completion has been submitted for independent review.":"Work item status recorded."});
 }
 match=path.match(/^\/agent-runs\/([^/]+)\/execute$/);
 if(match&&method==="POST"){
  if(env.MODEL_EXECUTION_ENABLED!=="true"||env.AI_FREE_PLAN_CONFIRMED!=="true")return err("Agent execution is disabled until the owner verifies the Workers Free plan and explicitly enables it.",403);
  const run=await q("SELECT * FROM agent_runs WHERE id=?",match[1]).first();if(!run)return err("Agent run not found",404);
  if(run.status!=="prepared"||run.attempt_count>=1)return err("Only a prepared first-attempt run can execute; retries are disabled",409);
  if(run.role_id!=="research-02")return err("Only the Research Analyst is permitted in the first-agent rollout",403);
  const work=await q("SELECT * FROM work_items WHERE id=?",run.work_item_id).first();if(!work||work.status!=="queued")return err("Assigned work item is no longer queued",409);
  const command=await q("SELECT * FROM commands WHERE id=?",run.command_id).first();if(!command)return err("Command not found",404);
  const siblings=await q("SELECT * FROM work_items WHERE command_id=? ORDER BY rowid",run.command_id).all();
  const evidence=JSON.parse(run.approved_evidence_json||"[]");for(const di of JSON.parse(work.dependencies||"[]")){const dep=siblings.results[di];if(!dep||dep.status!=="completed")return err("Research evidence dependencies are incomplete",409);evidence.push({title:dep.title,evidence:dep.deliverable||""});}
  if(!evidence.length||evidence.every(x=>!x.evidence.trim()))return err("Owner-supplied approved evidence or completed evidence dependencies are required before Research Analyst execution",409);
  const activeWork=await q("SELECT COUNT(*) n FROM work_items WHERE status='in_progress'").first();if((activeWork?.n||0)>=2)return err("Work concurrency limit reached; no agent run was started.",409);
  const stamp=now(),claim=await q("UPDATE agent_runs SET status='running',provider='cloudflare_workers_ai',model='@cf/zai-org/glm-4.7-flash',attempt_count=1,started_at=?,updated_at=? WHERE id=? AND status='prepared' AND attempt_count=0",stamp,stamp,run.id).run();
  if(!claim.meta||claim.meta.changes!==1)return err("Agent run could not be claimed; another request may have started it",409);
  const day=new Date().toISOString().slice(0,10);
  await q("INSERT OR IGNORE INTO ai_daily_usage (day_utc,calls,updated_at) VALUES (?,0,?)",day,stamp).run();
  const reservation=await q("UPDATE ai_daily_usage SET calls=calls+1,updated_at=? WHERE day_utc=? AND calls<1",stamp,day).run();
  if(!reservation.meta||reservation.meta.changes!==1){await q("UPDATE agent_runs SET status='blocked',error_code='DAILY_CALL_LIMIT',finished_at=?,updated_at=? WHERE id=?",stamp,stamp,run.id).run();return err("Daily one-call safety limit reached. No model request was sent.",429);}
  const packet={command_title:command.title,command_objective:command.objective,owner_constraints:command.owner_constraints,work_item_title:work.title,work_item_objective:work.objective,approved_evidence:evidence};
  try{
   const provider=await import("./agent-provider.js");const result=await provider.runResearchAnalyst(env,packet);
   const output=result.content.slice(0,12000),usage=JSON.stringify(result.usage||{}).slice(0,2000),finished=now();
   await q("UPDATE agent_runs SET status='succeeded',output_summary=?,usage_json=?,finished_at=?,updated_at=? WHERE id=?",output,usage,finished,finished,run.id).run();
   await q("UPDATE work_items SET status='in_progress',deliverable=?,updated_at=? WHERE id=? AND status='queued'",output,finished,work.id).run();
   await audit(env,"agent_run_succeeded",run.id+": Research Analyst draft output recorded; no tools used");
   return json({id:run.id,status:"succeeded",provider:result.provider,model:result.model,output,usage:result.usage||{},note:"Untrusted draft research only. Owner review is required before completing the work item."});
  }catch(e){
   const code=String(e?.message||"PROVIDER_ERROR").replace(/[^A-Z0-9_]/gi,"_").slice(0,80),finished=now();
   await q("UPDATE agent_runs SET status='failed',error_code=?,finished_at=?,updated_at=? WHERE id=?",code,finished,finished,run.id).run();
   await audit(env,"agent_run_failed",run.id+": "+code);
   return err("Research Analyst failed safely; no retry was attempted. Error code: "+code,502);
  }
 }
 if(path==="/agent-runs"&&method==="GET"){
  const rows=await q("SELECT id,work_item_id,command_id,role_id,status,provider,model,input_digest,approved_evidence_json,output_summary,error_code,attempt_count,max_attempts,usage_json,cost_usd,idempotency_key,created_at,started_at,finished_at,updated_at FROM agent_runs ORDER BY created_at DESC LIMIT 100").all();
  return json(rows.results);
 }
 if(path==="/agent-runs"&&method==="POST"){
  // Preparation only: this endpoint records a proposed run. It never invokes a model.
  if(env.MODEL_EXECUTION_ENABLED==="true")return err("This deployment does not expose model execution through the preparation endpoint.",409);
  const workId=String(input.work_item_id||"");
  const key=String(input.idempotency_key||"");
  if(!/^[A-Za-z0-9._:-]{12,128}$/.test(key))return err("A 12-128 character idempotency key is required.");
  const work=await q("SELECT * FROM work_items WHERE id=?",workId).first();if(!work)return err("Work item not found",404);
  if(!AGENT_ROLES.some(role=>role.id===work.assignee_role&&role.department===work.department))return err("Work item role is not registered for its department",409);
  if(work.status!=="queued")return err("Only queued work items can be prepared for an agent run",409);
  const siblings=await q("SELECT * FROM work_items WHERE command_id=? ORDER BY created_at",work.command_id).all();
  for(const di of JSON.parse(work.dependencies||"[]"))if(!siblings.results[di]||siblings.results[di].status!=="completed")return err("Work item dependencies are not complete",409);
  const existing=await q("SELECT id,status,work_item_id FROM agent_runs WHERE idempotency_key=?",key).first();
  if(existing){if(existing.work_item_id!==workId)return err("Idempotency key is already assigned to another work item",409);return json({id:existing.id,status:existing.status,reused:true,model_execution:false},200);}
  const supplied=Array.isArray(input.approved_evidence)?input.approved_evidence.slice(0,8).map(x=>({title:String(x?.title||"").slice(0,160),evidence:String(x?.evidence||"").slice(0,1800)})).filter(x=>x.title&&x.evidence.trim()):[];
  if(input.approved_evidence!==undefined&&(!Array.isArray(input.approved_evidence)||input.approved_evidence.length>8||supplied.length!==input.approved_evidence.length))return err("Approved evidence must contain up to eight titled, non-empty evidence entries.");
  const active=await q("SELECT id,status FROM agent_runs WHERE work_item_id=? AND status IN ('prepared','running')",workId).first();
  if(active)return err("An active preparation or run already exists for this work item",409);
  const stamp=now(),id=uid(),digest=await sha256(JSON.stringify({work_item_id:work.id,command_id:work.command_id,role_id:work.assignee_role,title:work.title,objective:work.objective,dependencies:work.dependencies,approved_evidence:supplied}));
  await q("INSERT INTO agent_runs (id,work_item_id,command_id,role_id,status,provider,model,input_digest,approved_evidence_json,output_summary,error_code,attempt_count,max_attempts,usage_json,cost_usd,idempotency_key,created_at,updated_at) VALUES (?,?,?,?, 'prepared','none','none',?,?, '', '',0,1,'{}',0,?,?,?)",id,work.id,work.command_id,work.assignee_role,digest,JSON.stringify(supplied),key,stamp,stamp).run();
  await audit(env,"agent_run_prepared",`${id}: work_item=${work.id}; role=${work.assignee_role}; model_execution=false`);
  return json({id,work_item_id:work.id,role_id:work.assignee_role,status:"prepared",model_execution:false,note:"Execution packet preparation record only. No provider was called and work status was not changed."},201);
 }
 match=path.match(/^\/agent-runs\/([^/]+)\/cancel$/);
 if(match&&method==="POST"){
  const run=await q("SELECT id,status,work_item_id FROM agent_runs WHERE id=?",match[1]).first();if(!run)return err("Agent run not found",404);
  if(run.status!=="prepared")return err("Only a prepared, non-executing run can be cancelled",409);
  const stamp=now();await q("UPDATE agent_runs SET status='cancelled',finished_at=?,updated_at=? WHERE id=? AND status='prepared'",stamp,stamp,run.id).run();
  await audit(env,"agent_run_cancelled",run.id+": prepared record cancelled by owner");
  return json({id:run.id,status:"cancelled",model_execution:false});
 }
 if(path==="/engine/status"&&method==="GET"){
  const c=await q("SELECT status,COUNT(*) n FROM commands GROUP BY status").all(),w=await q("SELECT status,COUNT(*) n FROM work_items GROUP BY status").all();
  return json({engine:"workflow_orchestrator",version:VERSION,commands:Object.fromEntries(c.results.map(x=>[x.status,x.n])),work_items:Object.fromEntries(w.results.map(x=>[x.status,x.n])),model_execution:env.MODEL_EXECUTION_ENABLED==="true"&&env.AI_FREE_PLAN_CONFIRMED==="true",on_device_model_execution:false,client_mode:"android_first_pwa",grok_integration:"manual_prompt_response",budget_usd:0,cloud_deployed:env.DEPLOYMENT_STAGE==="production"});
 }
 if(path==="/tasks"&&method==="POST"){
  const id=uid(),stamp=now();if(!input.title||String(input.title).length<3||!input.objective)return err("Invalid task.");
  await q("INSERT INTO tasks VALUES (?,?,?,?,?,?)",id,input.title,input.objective,input.department||"operations","queued",stamp).run();await audit(env,"task_created",`${id}: ${input.title}`);
  return json({id,title:input.title,department:input.department||"operations",priority:input.priority||"normal",status:"queued",message:"Assignment recorded. Model execution remains disabled."},201);
 }
 if(path==="/tasks"&&method==="GET"){const r=await q("SELECT * FROM tasks ORDER BY created_at DESC LIMIT 100").all();return json(r.results);}
 if(path==="/reviews"&&method==="POST"){
  const task=await q("SELECT * FROM tasks WHERE id=?",input.task_id).first();if(!task)return err("Task not found",404);
  if(!["major_decision","completion","agenda_or_efficiency"].includes(input.review_type)||typeof input.context!=="string"||input.context.length<5)return err("Invalid review request.");
  const r=await makeReview(env,task,input.review_type,input.context);return json({...r,instructions:"Copy this prompt into Grok, then submit Grok's critique here. No API charge is incurred by this application."},201);
 }
 if(path==="/reviews"&&method==="GET"){const r=await q("SELECT id,task_id,review_type,status,response,created_at,updated_at FROM reviews ORDER BY created_at DESC LIMIT 100").all();return json(r.results);}
 match=path.match(/^\/reviews\/([^/]+)$/);
 if(match&&method==="GET"){const r=await q("SELECT * FROM reviews WHERE id=?",match[1]).first();return r?json(r):err("Review not found",404);}
 match=path.match(/^\/reviews\/([^/]+)\/response$/);
 if(match&&method==="POST"){
  const r=await q("SELECT id,status FROM reviews WHERE id=?",match[1]).first();if(!r)return err("Review not found",404);
  if(r.status!=="awaiting_grok_review")return err("This review has already been recorded and is immutable",409);
  if(typeof input.response!=="string"||input.response.length<5||!["approved","revise","reject","needs_owner_attention"].includes(input.disposition||"needs_owner_attention"))return err("Invalid review response.");
  const stamp=now();await q("UPDATE reviews SET response=?,status=?,updated_at=? WHERE id=?",input.response,input.disposition||"needs_owner_attention",stamp,match[1]).run();await audit(env,"grok_review_submitted",`${match[1]}: ${input.disposition}`);
  const links=await q("SELECT wi.command_id FROM work_item_reviews wir JOIN work_items wi ON wi.id=wir.work_item_id WHERE wir.review_id=?",match[1]).all();
  for(const link of links.results){const cid=link.command_id;
   if(input.disposition==="revise")await q("UPDATE commands SET status='needs_revision',updated_at=? WHERE id=?",stamp,cid).run();
   else if(input.disposition==="reject")await q("UPDATE commands SET status='rejected_by_oversight',updated_at=? WHERE id=?",stamp,cid).run();
   else if(input.disposition==="needs_owner_attention")await q("UPDATE commands SET status='owner_attention_required',updated_at=? WHERE id=?",stamp,cid).run();
   else {const o=await q("SELECT COUNT(*) n FROM work_item_reviews wir JOIN reviews r ON r.id=wir.review_id JOIN work_items wi ON wi.id=wir.work_item_id WHERE wi.command_id=? AND r.status!='approved'",cid).first();const u=await q("SELECT COUNT(*) n FROM work_items WHERE command_id=? AND status NOT IN ('completed','cancelled')",cid).first();const c=await q("SELECT COUNT(*) n FROM work_items WHERE command_id=? AND status='cancelled'",cid).first();if(o.n===0&&u.n===0&&c.n===0)await q("UPDATE commands SET status='completed',updated_at=? WHERE id=?",stamp,cid).run();else if(o.n===0&&u.n===0&&c.n>0)await q("UPDATE commands SET status='owner_attention_required',updated_at=? WHERE id=?",stamp,cid).run();}
  }
  return json({id:match[1],status:input.disposition,message:"Grok's submitted review has been recorded. The owner retains final authority."});
 }
 if(path==="/performance-logs"&&method==="GET"){const r=await q("SELECT * FROM performance_logs ORDER BY rowid DESC LIMIT 200").all();return json(r.results);}
 if(path==="/performance-logs"&&method==="POST"){
  const fields=["speed","agenda_alignment","reasoning_quality","first_pass_quality","correction_handling","efficiency","transparency"];
  if(fields.some(k=>!Number.isInteger(input[k])||input[k]<1||input[k]>5)||!input.period_start||!input.period_end||!input.evidence||!input.summary)return err("Invalid performance log.");
  const score=Math.round(fields.reduce((s,k)=>s+input[k]*WEIGHTS[k],0)/5*10)/10,id=uid(),stamp=now();
  const vals=[id,input.task_id||null,input.log_type||"major_assignment",input.period_start,input.period_end,input.speed,input.agenda_alignment,input.reasoning_quality,input.first_pass_quality,input.correction_handling,input.efficiency,input.transparency,input.correction_count||0,input.evidence,input.summary,input.grok_verdict||"not_reviewed",score,stamp];
  await q("INSERT INTO performance_logs (id,task_id,log_type,period_start,period_end,speed,agenda_alignment,reasoning_quality,first_pass_quality,correction_handling,efficiency,transparency,correction_count,evidence,summary,grok_verdict,weighted_score,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",...vals).run();
  await audit(env,"executive_performance_logged",`${id}: ${input.log_type||"major_assignment"}; weighted_score=${score}; grok=${input.grok_verdict||"not_reviewed"}`);
  return json({id,weighted_score:score,score_scale:"0-100",status:"recorded"},201);
 }
 if(path==="/performance-rubric"&&method==="GET")return json(rubric());
 if(path==="/performance/grok-review-prompt"&&method==="GET"){
  const r=await q("SELECT * FROM performance_logs ORDER BY created_at DESC LIMIT 20").all();if(!r.results.length)return err("No performance logs have been recorded yet",404);
  return json({review_prompt:`You are Grok, independent Executive oversight. Audit the Executive AI performance logs below against the owner's standing agenda. Challenge unsupported scores, identify patterns, and recommend concrete improvements. Do not infer missing evidence. A serious agenda breach must be escalated regardless of average score.\nRUBRIC\n${JSON.stringify(rubric(),null,2)}\nLOGS\n${JSON.stringify(r.results,null,2)}\nReturn: overall assessment, score concerns, recurring strengths/failures, agenda deviations, recommended corrective actions, and owner decisions required.`,logs_included:r.results.length,mode:"manual Grok handoff"});
 }
 if(path==="/approvals"&&method==="POST"){
  const task=await q("SELECT id FROM tasks WHERE id=?",input.task_id).first();if(!task)return err("Task not found",404);
  const id=uid(),stamp=now();await q("INSERT INTO approvals VALUES (?,?,?,?,?,?)",id,input.task_id,input.action,input.rationale,"pending",stamp).run();await audit(env,"approval_requested",`${id}: ${input.action}`);
  return json({id,status:"pending",note:"Approval is recorded. Only the authenticated owner can act on it."},201);
 }
 if(path==="/approvals"&&method==="GET"){const r=await q("SELECT * FROM approvals ORDER BY created_at DESC LIMIT 100").all();return json(r.results);}
 if(path==="/audit"&&method==="GET"){const r=await q("SELECT * FROM audit ORDER BY created_at DESC LIMIT 100").all();return json(r.results);}
 if(path==="/overview"&&method==="GET"){
  const c=await q("SELECT status,COUNT(*) n FROM commands GROUP BY status").all(),w=await q("SELECT status,COUNT(*) n FROM work_items GROUP BY status").all();
  const pr=await q("SELECT COUNT(*) n FROM reviews WHERE status='awaiting_grok_review'").first(),pa=await q("SELECT COUNT(*) n FROM approvals WHERE status='pending'").first();
  const rc=await q("SELECT * FROM commands ORDER BY created_at DESC LIMIT 8").all(),rr=await q("SELECT id,task_id,review_type,status,created_at,updated_at FROM reviews ORDER BY created_at DESC LIMIT 8").all();
  return json({commands:Object.fromEntries(c.results.map(x=>[x.status,x.n])),work_items:Object.fromEntries(w.results.map(x=>[x.status,x.n])),pending_grok_reviews:pr.n,pending_approvals:pa.n,recent_commands:rc.results,recent_reviews:rr.results,budget_usd:0,model_execution:false,cloud_deployed:env.DEPLOYMENT_STAGE==="production",client_mode:"android_first_pwa",on_device_model_execution:false});
 }
 return err("Not found",404);
}
export default {
 async fetch(req,env){
  const url=new URL(req.url);
  let response;
  try{
   if(url.pathname==="/diagnostics"||url.pathname.startsWith("/auth/")||url.pathname==="/health"||url.pathname.startsWith("/commands")||url.pathname.startsWith("/work-items")||url.pathname.startsWith("/reviews")||url.pathname.startsWith("/tasks")||url.pathname.startsWith("/approvals")||url.pathname.startsWith("/performance")||url.pathname.startsWith("/audit")||url.pathname.startsWith("/overview")||url.pathname.startsWith("/engine")||url.pathname.startsWith("/organization")||url.pathname.startsWith("/agents")||url.pathname.startsWith("/models")||url.pathname.startsWith("/system")||url.pathname.startsWith("/agent-runs")){
    response=await routeApi(req,env,url);
   } else {
    response=await env.ASSETS.fetch(req);
   }
  }catch(e){response=err("Request could not be completed.",500);console.error("request failure",e?.message||e);}
  const h=new Headers(response.headers);for(const [k,v] of Object.entries(headers()))h.set(k,v);
  if(url.pathname==="/sw.js")h.set("service-worker-allowed","/");
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers:h});
 }
};
