# Publish the Genesis Entertainment website with GitHub Pages

## Site files staged for publication

The standalone Genesis Entertainment site is in `website/index.html`. It is based on the approved single-file website package in the Markortolani Drive and retains its embedded artwork as local WebP assets.

The website output also contains:
- `website/plant-recon-privacy.html` — public Plant Recon privacy policy.
- `website/app-ads.txt` — the publisher declaration required by Google.
- `website/CNAME` — `www.genesis-entertainment.com`.

Expected public URLs:
- Home: https://www.genesis-entertainment.com/
- Plant Recon privacy policy: https://www.genesis-entertainment.com/plant-recon-privacy.html
- App ads declaration: https://www.genesis-entertainment.com/app-ads.txt

## Required GitHub Pages setting

The previous deployment attempt (run 45450652697) failed at `actions/configure-pages` because this repository did not yet have a GitHub Pages site enabled.

Before merging the website publication PR:
1. Open repository **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Save.

The workflow already exists at `.github/workflows/deploy-genesis-website.yml` and deploys only the `website/` directory. It does not publish the rest of the repository as the site artifact.

The repository is currently public, and GitHub Pages is available for public repositories on GitHub Free. Do not add private project files, app models, photos, secrets, or headquarters data under `website/`.

## Cloudflare DNS

The domain is registered with Cloudflare. Add this DNS record in the genesis-entertainment.com zone:

| Type | Name | Target | Proxy |
|---|---|---|---|
| CNAME | www | growinginohio88-ship-it.github.io | DNS only |

Keep existing unrelated DNS records. The CNAME file in `website/` tells GitHub Pages which custom hostname to serve. Start with DNS-only so GitHub can validate the custom domain and issue its HTTPS certificate. Do not change nameservers or add paid Cloudflare products.

## Verification after deployment

Confirm all three URLs load over HTTPS:
- `https://www.genesis-entertainment.com/`
- `https://www.genesis-entertainment.com/plant-recon-privacy.html`
- `https://www.genesis-entertainment.com/app-ads.txt`

The app-ads response must be plain text and contain exactly:
`google.com, pub-7877504044311288, DIRECT, f08c47fec0942fa0`

Do not enter the privacy-policy URL in Google Play or claim app-ads verification until the public URLs have been checked successfully.

## Deployment status

The website files are staged in a review branch. They are not live until the PR is approved/merged, GitHub Pages is enabled, and the Cloudflare DNS CNAME is in place. No headquarters Worker, D1 database, app release, or production app signing is changed by this website package.
