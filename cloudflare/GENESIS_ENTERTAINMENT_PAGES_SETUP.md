# Publish the Genesis Entertainment website with GitHub Pages

This is a separate static-site deployment and does not change the Genesis Command Headquarters Cloudflare Worker.

## Site files
Place the standalone Genesis Entertainment website file here:
`website/index.html`

The provided website package is a standalone HTML page with embedded assets, so the HTML file itself is sufficient.

## Enable Pages
In the repository settings, open **Pages** and set **Build and deployment → Source** to **GitHub Actions**.

Then run **Actions → Publish Genesis Entertainment Website → Run workflow**. Future changes to files in `website/` on `main` will deploy automatically.

## Privacy warning
The current repository is private and contains Genesis Command Headquarters project files. **Do not make this repository public just to publish the website.** GitHub Pages availability for a private source repository depends on the GitHub plan. If this repository's plan does not support Pages, create a separate public repository containing only the GE website and this workflow; never publish the headquarters repository or its Cloudflare files.

## Current deployment status
The workflow is prepared, but the actual website file still needs to be placed at `website/index.html`, and Pages must be enabled in repository settings. A successful workflow run and a published Pages URL are required to confirm the site is live.
