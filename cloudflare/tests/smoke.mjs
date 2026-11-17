import worker from '../src/index.js';
import { readFile } from 'node:fs/promises';
const wranglerConfig=JSON.parse(await readFile(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
const requiredSecrets=wranglerConfig.secrets?.required||[];
for(const name of ['OWNER_PASSWORD_HASH','OWNER_PASSWORD_PEPPER','SESSION_SECRET']){
  if(!requiredSecrets.includes(name))throw new Error('required Worker secret declaration missing: '+name);
}
console.log('PASS required production authentication secrets are declared');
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
