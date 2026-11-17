# Genesis Entertainment — AI Command Headquarters v0.7 Cloudflare Edition

This package runs the Android-first headquarters on Cloudflare Workers + D1. The owner reports that the Worker is accessible, login succeeded, and runtime secrets are configured. The deployment remains marked as a *candidate*, not production; the latest GitHub changes are not independently confirmed live.

## Included
- Cloudflare Worker API with D1 persistence.
- Owner-only sign-in; no public registration.
- HMAC-signed, eight-hour HttpOnly/Secure/SameSite=Strict session cookie.
- CSRF token required for authenticated write requests.
- Same-origin enforcement, JSON-only writes, request size caps and login throttling.
- CSP and browser security headers.
- Private API responses are never cached by the service worker.
- Android PWA client with login gate.
- Existing command, plan, work queue, Grok review, performance log, approvals and audit APIs.
- Hard $0 budget policy; model execution and paid API calls remain disabled.

## Free-only Cloudflare configuration
- Workers Free currently lists 100,000 requests/day and 10 ms CPU time per invocation.
- D1 Free currently lists 5 million rows read/day, 100,000 rows written/day and 5 GB total storage across the account.
- D1 queries fail closed when free daily row limits are exceeded; stored data remains intact and query access resumes after reset.
- Do not upgrade, add billing, or enable paid services. If a quota is reached, pause and wait for reset.
- Free quotas and provider terms can change; check the official pricing pages before deployment and periodically afterward.

## Prerequisites
- A Cloudflare account on the Free plan.
- A private GitHub repository if using Git integration, or Wrangler CLI on a trusted computer.
- Node.js 20+ and npm if using Wrangler CLI.
- A strong unique owner password and secrets generated locally.

## Deployment steps (Wrangler CLI)
Run these commands from this `cloudflare/` directory:

1. Install tools: `npm install`
2. Authenticate: `npx wrangler login`
3. Create the D1 database: `npx wrangler d1 create genesis-hq`
4. Copy the returned database UUID into `wrangler.jsonc`, replacing `REPLACE_WITH_DATABASE_ID`.
5. Initialize schema: `npx wrangler d1 execute genesis-hq --remote --file=./schema.sql`
6. Generate secrets locally: `python scripts/generate_owner_hash.py`
7. Store each generated value using `npx wrangler secret put OWNER_PASSWORD_PEPPER`, `OWNER_PASSWORD_HASH`, and `SESSION_SECRET`. The helper prints exact values and commands; never paste secrets into GitHub, source files or chat.
8. Verify account usage is Workers Free and no paid upgrade or billing is enabled.
9. Deploy: `npx wrangler deploy`
10. Open the resulting `https://<worker>.<subdomain>.workers.dev` URL on Android Chrome and sign in.
11. Install: Chrome menu → Add to Home screen / Install app.

## Important first deployment checklist
- The placeholder database ID must be replaced.
- All three secrets must be configured before login can work.
- The schema must be applied before any login attempt (login throttling uses D1).
- Test login/logout, invalid password throttling, expired session, CSRF rejection, cross-origin rejection, unauthenticated API denial, PWA installation and command workflow.
- Do not attach a custom domain or store confidential records until the security checklist is complete.
- D1 backups/exports are owner-managed; keep an encrypted offline backup in a safe location.

## Current operating state\n- Worker URL: `https://genesis-command-headquarters.growinginohio88.workers.dev`\n- D1 database: `genesis-hq` (database ID is configured in `wrangler.jsonc`).\n- Runtime secrets: owner reports all three required secrets are present in Worker runtime settings. Never copy their values into this repository.\n- The owner has reported successful login. This repository cannot independently verify the live Worker from the GitHub connection.\n- The dashboard includes department and agent role directories, operating status, command planning, work queue, manual Grok review, reports, and audit history.\n- Operating instructions: see [`OPERATING_GUIDE.md`](./OPERATING_GUIDE.md).
- Agent integration gates and architecture: see [`AI_AGENT_READINESS.md`](./AI_AGENT_READINESS.md).\n\n## Current limitations
- The Worker stores and coordinates work; it does not autonomously invoke AI models.
- Grok reviews remain manual copy/paste; no xAI API is called.
- Model execution, external app access, background agents and automatic email are disabled.
- The local FastAPI/SQLite prototype remains in the parent project as a rollback/reference copy.
- Deployment is still labeled candidate and has not been independently verified against the latest GitHub commit or penetration-tested.

## Commands
- `npm run check` — syntax check.
- `npm run dev` — local Wrangler preview (requires D1 local setup).
- `npm run deploy` — deploy Worker and static assets.
- `npm run db:create` — create D1 database.
- `npm run db:init` — apply schema remotely.
