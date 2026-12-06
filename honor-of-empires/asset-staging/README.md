# WO-026 asset staging

Upload the exact approved `Honor-of-Empires-WO026-Complete-Runtime.zip` here on main (22,437,662 bytes; SHA-256 `7c697c8d08ab4adf231c04615c5899badcdf4a7f9265c059c9999d269aeefea8`).

The installer checks the archive and each media file, then commits all 30 videos, 30 posters and registry together. It removes the staging copy from the working tree, preserving Git history. It requests internal Android and source-review artifacts; it does not publish a release. A different archive is refused. If repository permissions block the workflow push, use the same installer in a checkout and commit the generated files normally.
