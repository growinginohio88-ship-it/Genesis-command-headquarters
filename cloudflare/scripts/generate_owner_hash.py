#!/usr/bin/env python3
"""Generate a high-entropy owner password and server-side HMAC verifier locally."""
import base64, getpass, hashlib, hmac, secrets
def b64u(b): return base64.urlsafe_b64encode(b).decode().rstrip("=")
p=getpass.getpass("Choose owner password (minimum 16 characters recommended; 14 minimum): ")
if len(p)<14: raise SystemExit("Password must be at least 14 characters.")
confirm=getpass.getpass("Confirm owner password: ")
if p!=confirm: raise SystemExit("Passwords did not match.")
pepper=secrets.token_urlsafe(48)
digest=hmac.new(pepper.encode(),p.encode(),hashlib.sha256).digest()
print("\nStore these as Cloudflare Worker secrets. Do not commit them.")
print("\n1) npx wrangler secret put OWNER_PASSWORD_PEPPER")
print("Paste this value:\n"+pepper)
print("\n2) npx wrangler secret put OWNER_PASSWORD_HASH")
print("Paste this value:\n"+b64u(digest))
print("\n3) Generate a separate session signing secret:")
print("python -c \"import secrets; print(secrets.token_urlsafe(48))\"")
print("Then: npx wrangler secret put SESSION_SECRET")
