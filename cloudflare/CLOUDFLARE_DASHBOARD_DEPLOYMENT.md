# Cloudflare dashboard deployment runbook

This is the deployment path for the v0.7 Cloudflare Worker. Follow it in order. Do not press **Save and Deploy** until the D1 database ID and runtime secrets are ready.

## A. Connect the GitHub repository

In Cloudflare Dashboard → Workers & Pages → Create application → GitHub:

- Repository: `growinginohio88-ship-it/Genesis-command-headquarters`
- Branch: `main`
- Worker name: `genesis-command-headquarters` (must match `name` in `wrangler.jsonc`)
- Root directory: `cloudflare`
- Build command: `npm run check && npm test` (runs the syntax check and smoke tests)
- Deploy command: `npx wrangler deploy`
- API token: allow Cloudflare to create its default token; do not paste a personal API token.

Cloudflare's Workers Builds documentation confirms these settings and that the deploy command defaults to `npx wrangler deploy`. Run the syntax and smoke tests in the build command, then let the deploy command run Wrangler. The package's `deploy` script invokes Wrangler only; it does not run tests. Root directory scopes the monorepo project. The Worker name must match the Wrangler `name`.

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

After the first deployment configuration is ready, the schema in `cloudflare/schema.sql` must be applied to the remote D1 database exactly once for a new database. Use Cloudflare's D1 console and execute the SQL file contents, or use Wrangler:
`npx wrangler d1 execute genesis-hq --remote --file=./schema.sql`

Do not repeatedly run the schema blindly; inspect whether tables already exist first. Keep the schema file in the repository as the canonical schema.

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
