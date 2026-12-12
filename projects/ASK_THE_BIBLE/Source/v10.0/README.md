# Ask the Bible v10.0 source snapshot

Exact source recovered from the studio Drive backup. The HTML is split into an editable template and four compressed inline data blocks to fit the transfer limits. The generated standalone file is not separately tracked.

Run `python3 restore.py` from this directory to restore `index.html` and verify its SHA-256 against the original. Edit `index.template.html` for app code changes; `python3 restore.py --allow-edits` assembles intentional edits while checking embedded blocks. To review a dataset, concatenate its numbered gzip parts and decompress them; the resulting line is the original JavaScript declaration. No runtime or app behavior changes have been introduced.

This is the repaired offline HTML, not a complete Android build project. The existing release AAB is not confirmed to include the patch. Do not rebuild or approve a production release without review.
