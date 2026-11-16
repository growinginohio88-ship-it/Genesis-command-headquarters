# QA Report — v0.7 Cloudflare Deployment Candidate

## Passed
- Worker JavaScript syntax check (`node --check`).
- Android dashboard JavaScript syntax check (`node --check`).
- Owner HMAC verifier and signed session smoke test.
- Unauthenticated API request rejected with HTTP 401.
- CSRF-less write rejected with HTTP 403.
- Authenticated command creation accepted with HTTP 201.
- Authenticated organization endpoint returns private configuration.
- Health endpoint confirms `$0` spending cap and disabled model execution.
- D1 schema executes in SQLite compatibility smoke check.
- No inline HTML event-handler attributes remain; CSP uses `script-src 'self'`.
- Public service-worker shell caches only the root app shell and static assets; arbitrary navigation/API responses are never cached.
- `wrangler.jsonc` and `package.json` parse as JSON.

## Not tested / not claimed
- No live Cloudflare account or D1 database was available.
- No deployment, production TLS, Cloudflare secret storage, real D1 binding, or Android installation was tested.
- No external penetration test has been performed.
- No AI model or Grok API has been connected.
- The owner must replace the D1 database ID placeholder and configure three secrets before deployment.
