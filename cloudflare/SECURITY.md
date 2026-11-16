# Security model and residual risks

## Controls in this build
- No public signup or username enumeration.
- Owner password verified with HMAC-SHA256 using a separate secret pepper.
- Session token signed with a distinct secret; HttpOnly, Secure, SameSite=Strict cookie; eight-hour expiry.
- CSRF token on writes; same-origin check; JSON-only write requests.
- Per-IP login throttling (5 failures → 15-minute block).
- No secrets embedded in Worker code or browser assets.
- CSP, frame denial, MIME sniffing protection, no-referrer policy.
- API responses use `Cache-Control: no-store`.
- Service worker caches only public application shell files.
- Model calls, billing, external communications and background automation disabled.

## Required before storing sensitive data
- Have a security-minded reviewer inspect the code and Cloudflare account settings.
- Verify secrets are configured and inaccessible to repository collaborators.
- Test rate limiting and all authentication/authorization paths on the deployed Worker.
- Establish an encrypted backup/export and recovery procedure.
- Consider Cloudflare Access as an additional perimeter control if it remains within the owner's free-only requirements.
- Review privacy and data retention terms before connecting any AI provider.

## Known limitation
This is a single-owner application. It does not yet support multi-user roles, account recovery, hardware security keys, email-based recovery, or automatic secret rotation. Losing the owner password/pepper may require replacing the verifier secret. Keep a safe, offline record of your recovery procedure.
