# Pre-deployment security checklist

- [ ] Create a private GitHub repository; never commit `.env`, passwords, session secrets, tokens, or production database exports.
- [ ] Create Cloudflare D1 database and apply `schema.sql`.
- [ ] Replace `REPLACE_WITH_DATABASE_ID` in `wrangler.jsonc`.
- [ ] Generate a unique owner password hash with `python scripts/generate_owner_hash.py`.
- [ ] Set `OWNER_PASSWORD_HASH` and a separate random `SESSION_SECRET` using `wrangler secret put`.
- [ ] Confirm Workers usage model is Free; do not add a payment method or upgrade.
- [ ] Confirm Worker spending limit / billing settings are not configured to permit paid usage.
- [ ] Deploy to workers.dev first; do not attach a custom domain until reviewed.
- [ ] Test login, logout, session expiry, CSRF rejection, cross-origin rejection, rate limiting, unauthenticated API rejection, and mobile PWA install.
- [ ] Confirm no API secrets or private records are cached by the service worker.
- [ ] Confirm database backup/export procedure and owner-controlled recovery.
- [ ] Run a security review before storing sensitive documents or connecting external AI providers.
