# Cloudflare dashboard deployment runbook

This is the deployment path for the v0.7 Cloudflare Worker. Follow it in order. Do not press **Save and Deploy** until the D1 database ID and runtime secrets are ready.

## A. Connect the GitHub repository

In Cloudflare Dashboard → Workers & Pages → Create application → GitHub:

- Repository: `growinginohio88-ship-it/Genesis-command-headquarters`
- Branch: `main`
- Worker name: `genesis-command-headquarters` (must match `name` in `wrangler.jsonc`)
- Root directory: `cloudflare`
- Build command: `npm run build` (checks both JavaScript files and runs the smoke tests, including plan validation and atomic batch tests)
- Deploy command: `npx wrangler deploy`
- API token: allow Cloudflare to create its default token; do not paste a personal API token.

Cloudflare's Workers Builds documentation confirms these settings and that the deploy command defaults to `npx wrangler deploy`. The build command runs the syntax and smoke tests before Wrangler deploys the Worker. Root directory scopes the monorepo project. The Worker name must match the Wrangler `name`.

## B. Create the D1 database before the first deployment

1. In the Cloudflare dashboard, open **Storage & databases → D1 SQL Database** (menu labels may vary).
2. Create a database named `genesis-hq`.
3. Copy its database UUID. It is not a password.
4. In GitHub, open `cloudflare/wrangler.jsonc` and replace only `REPLACE_WITH_DATABASE_ID` with that UUID. Commit the change.

The binding must remain:
- binding: `DB`
- database_name: `genesis-hq`
- database_id: the actual UUID

Do not create a second database if one named `genesis-hq` already exists in this account. Confirm and reuse the existing database ID.

## C. Initialize the database schema

Apply the schema in `cloudflare/schema.sql` to the remote D1 database. The statements use `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`, so rerunning this exact schema is safe for existing tables and indexes; it does not erase existing rows. If you are unsure whether it ran, you may execute the same file again. Use Cloudflare's D1 console and execute the SQL file contents, or use Wrangler:
`npx wrangler d1 execute genesis-hq --remote --file=./schema.sql`

Keep the schema file in the repository as the canonical schema. Do not replace it with destructive DROP or reset statements.

For an existing deployment receiving the agent-run ledger, apply the additive migration once:
`npx wrangler d1 execute genesis-hq --remote --file=./migrations/0002_agent_runs.sql`
Or, from the `cloudflare` directory, run `npm run db:migrate:agent-runs`. This migration creates only the new `agent_runs` table and indexes; it does not modify or erase existing records. The new `/agent-runs` API will return a database error until this migration has been applied.

## D. Configure runtime secrets

The Worker requires three runtime secrets:
- `OWNER_PASSWORD_PEPPER`
- `OWNER_PASSWORD_HASH`
- `SESSION_SECRET`

Generate them locally using `cloudflare/scripts/generate_owner_hash.py` and follow its prompts. Do not send the password or generated values in chat, GitHub, screenshots, or source files. Store each value in the Worker under **Settings → Variables and Secrets → Secrets**. Do not put secrets in build variables; build variables are not runtime secrets.

The owner password must be unique and strong. Keep it in a password manager. Never disable authentication to make deployment easier.

## E. Deploy and verify

Once sections B–D are complete, save the GitHub build settings and deploy. Confirm the build succeeds and the Worker is available at its assigned `workers.dev` URL.

Then verify:
- unauthenticated API requests are rejected;
- owner login works;
- invalid login is throttled;
- authenticated writes require CSRF;
- cross-origin writes are rejected;
- logout invalidates the session;
- the dashboard loads on Android Chrome;
- D1-backed data persists after reload.

Do not store sensitive records or invite other users until the security checklist has been completed.

## Budget and scope guardrails

- Keep Cloudflare on the Free plan.
- Do not add a payment method, enable paid products, or upgrade.
- Stop if Cloudflare warns that a paid service or billing activation is required.
- Model execution and Grok API integration remain disabled; this Worker is an authenticated command/work-queue dashboard, not an always-on autonomous AI agent.
- A successful GitHub build is not proof of security review or complete production readiness.


## F. Workers AI binding — configured but not enabled

The current Wrangler configuration declares the `AI` binding and selects the candidate model `@cf/zai-org/glm-4.7-flash`. This declaration does not itself invoke inference. No model execution endpoint is enabled, and the application currently creates preparation records only.

Before any future owner-approved inference:
1. Confirm the Cloudflare account remains on the **Workers Free** plan. Do not add a payment method or switch the Worker to a paid usage model.
2. Confirm the Workers AI dashboard shows the free daily allocation and monitor usage. The published allowance is 10,000 Neurons/day, resetting at 00:00 UTC; exceeding it on Workers Free causes further calls to fail.
3. Do not configure AI Gateway Unified Billing, prepaid credits, third-party providers, or paid model fallback.
4. Keep `MODEL_EXECUTION_ENABLED=false` and `AI_FREE_PLAN_CONFIRMED=false` until the owner has verified the plan and expressly approved the first controlled task.
5. If the plan, quota, or billing behavior is uncertain, do not invoke the model. No automatic upgrade or fallback is permitted.

The model is listed as available on Workers Free in Cloudflare's July 28, 2026 model-access notice. Recheck the official pricing and model-access pages immediately before enabling, because free-tier allocations and model eligibility can change.


For the first-agent daily call safety ledger, apply `cloudflare/migrations/0003_ai_daily_usage.sql` after migration 0002, using `npx wrangler d1 execute genesis-hq --remote --file=./migrations/0003_ai_daily_usage.sql` from the `cloudflare` directory. This table limits the application to one attempted model call per UTC day. It is a conservative local cap, not a live Neuron counter.


Finally, apply `cloudflare/migrations/0004_agent_run_evidence.sql` to add storage for owner-supplied, approved source evidence. This lets the Research Analyst work as the first stage without requiring a prior completed dependency. The preparation form asks for a source title and excerpt; keep it to material you are authorized to provide. Apply migration 0004 after migrations 0002 and 0003.
