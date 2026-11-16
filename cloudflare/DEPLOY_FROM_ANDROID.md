# Deploy from an Android phone

The simplest supported route is Cloudflare's dashboard plus a private GitHub repository. Wrangler CLI is easier on a computer; this guide avoids assuming one is available.

## Before starting
1. Sign in to GitHub and create a **private** repository named `genesis-command-headquarters`.
2. Upload the contents of this `cloudflare/` folder to the repository root. Do not upload passwords, secrets, local `.env` files, or database exports.
3. Sign in to Cloudflare and confirm the account is on the Free plan.
4. In Workers & Pages, choose Create application → Connect to Git → select the private repository.
5. Configure the Worker build/deploy settings according to Cloudflare's current dashboard flow. If the dashboard cannot bind D1 or apply `schema.sql`, stop and use Wrangler from a trusted computer rather than deploying an incomplete setup.

## Required dashboard resources
- D1 database: `genesis-hq`
- Worker D1 binding: variable name `DB`
- Static assets binding: `ASSETS`
- Secrets: `OWNER_PASSWORD_PEPPER`, `OWNER_PASSWORD_HASH`, `SESSION_SECRET`
- Database schema: `schema.sql`

## Important
The owner password helper must be run locally in a trusted Python environment. Do not send the password to ChatGPT, Grok, GitHub issues, or a public website. If Android does not have a trusted local Python environment, wait until a trusted computer is available; do not weaken authentication to make setup easier.

The Cloudflare dashboard may change. Follow its current prompts and stop if any step asks to upgrade, add a payment method, enable a paid plan, or accept a charge.
