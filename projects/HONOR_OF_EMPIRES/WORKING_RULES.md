# Honor of Empires — Working Rules

## Authority and ownership
- CEO owns product vision, priorities, and approval for material design/scope changes.
- ChatGPT is the central architect, integration lead, and repository coordinator. The CEO has delegated routine repository operations and compliant merges to ChatGPT.
- Claude/Gemini execute engineering work orders as assigned and return complete PRs.
- Muse owns creative direction and art production.
- Grok performs independent review and quality assurance.

## Source of truth
- GitHub main is the permanent source of truth for approved work.
- Every source change must be traceable to a branch, PR, and merge commit.
- Do not treat temporary chat attachments or agent workspaces as the permanent source.
- Keep project status, changelog, version register, and manifests current.

## One-file lock
- One active write owner per exact file path.
- Parallel agents may read shared files but may not write the same path simultaneously.
- Shared integration hotspots are reserved to ChatGPT unless a specific subtask is explicitly assigned: sim/orders.js, sim/systems.js, core/game_core_shell.js, and ui/art.js.
- UI files, save files, map renderer files, and simulation-domain files must be assigned to one owner per batch.

## Protected decisions
- The 807-territory map is frozen. No changes to map geometry, IDs, borders, adjacency, coordinates, or canonical map data.
- compareOrders and deterministic order tie-break policy remain deferred for CEO decision. Do not implement a policy change.
- The approved save design is 3 rotating autosaves, 10 manual slots, protected era milestone saves, and crash recovery.
- Do not commit Play upload keys, passwords, signing secrets, or private credentials.
- Tactical battles are not a blocker for core campaign completion.

## Agent delivery standard
Every engineering delivery must include:
1. Branch and PR URL.
2. Exact file manifest.
3. Complete implementation, not snippets.
4. Tests and exact results.
5. Manual verification steps.
6. Known limitations and unresolved defects.
7. Confirmation that protected map and order-comparison decisions were not changed.

Art deliveries must include editable source files, optimized final assets, exact filenames, a manifest, and a contact sheet.

## Integration and merge policy
- Agents do not commit directly to main.
- ChatGPT reviews architecture, tests, compatibility, file ownership, map freeze, and scope.
- ChatGPT may merge routine, compliant work under the CEO's standing delegation.
- Major feature, balance, map, or product-scope decisions go to the CEO.
- Never silently overwrite approved assets or source. Preserve versions and archive superseded artifacts.
- If a PR fails tests, fix the cause or return it to the owner; do not waive tests to accelerate delivery.
