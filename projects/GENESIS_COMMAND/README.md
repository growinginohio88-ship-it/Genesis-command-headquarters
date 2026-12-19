# Genesis Command — Windows Desktop Studio
**Version 0.4.0 | Development candidate — not release-certified**

A local executive boardroom for Genesis Entertainment. This is a chat orchestrator, not an autonomous coding or computer-use agent. It does not automatically write to GitHub, run commands, publish apps or access consumer ChatGPT/Muse accounts.

## Genesis Watch — personal CEO control panel (0.4.0)
Open Genesis Watch using the dedicated Windows desktop or Start menu shortcut. It opens at Project Status; HQ reveals the full workspace only when needed.
- Projects: compact editable health bars. Click/drag or use arrow keys; Edit sets stage, status, lead and next step. Manual percentages are CEO estimates, not evidence of completion. Clear the manual percentage to use approved milestone counts automatically. Unknown values remain unset.
- Orders: open, review and blocked counts; add/edit/approve local work orders. The master register and separately labeled recent GitHub issue count are available. Adding an order to a plan does not approve the order.
- Hierarchy: six editable executive seats plus supporting members, roles, current assignments and reporting lines. Create, rename and remove teams; edit team lead, purpose and membership. Teams are shared with the boardroom's team selector; removing a team never deletes its members. Drag AI usage meters: percent USED, red 0–24, orange 25–49, yellow 50–74, green 75–100. Manual estimates, not live quotas or billing.
- Official project levels in order: Set up (outline, standards, organization), Prototype, Beta, Alpha, Closed-Testing, Production. Legacy stages are migrated as suggestions for CEO review, with previous values retained. Project meters use the same four percentage colors; status tags distinguish blocked, active, testing/review and live. Order statuses use red for ready/blocked, orange for in progress, yellow for review and green for approved.
- Installer builds require an explicit CEO request. Normal source commits must never start installer packaging.
- Gameplan: today's editable, reorderable checklist, completion meter, agenda note, morning briefing, add priorities directly from open work orders or personal to-dos, carry unfinished items forward. Existing personal to-dos and prior daily plans are retained. No automatic task assignment.
- Sync remains read-only, foreground-only, rate-limited. GitHub/Drive metadata and milestone counts can refresh automatically; no invented project progress or AI usage. Drive authorization remains required.
- This is a movable desktop window with optional always-on-top pin, not a Windows Widgets-board extension. Existing local records are retained. The installer remains unsigned; physical Windows acceptance is required.

## CEO Edition
The default view is now a bright company dashboard with a permanent eight-page navigation sidebar. The original dark AI Boardroom remains available, and upgrades preserve its local state.
- Dashboard: priorities, counts, project milestone progress, recent synced build activity.
- Projects: edit phase, status, team, next gate, milestones, links to source, files and current build. No invented percentages; no milestone count means undefined progress.
- Work Orders: category/status/priority colors, owner, due date, scope and evidence, copy handoff, and open assigned AI website. CEO makes all assignments and approvals.
- Company: six executive seats and supporting agents, project assignments and work-order counts; edit roles and ranks using existing settings.
- GitHub: read-only public HQ activity; optional fine-grained read-only token for rate limits or private repos. Recent results only, not complete history.
- Google Drive: open project folders in your existing browser account. Import the private Genesis folder map from Settings to avoid putting private folder IDs into this public repo. Metadata refresh uses a manually supplied access token with read-only metadata scope. Access tokens expire; automatic Google OAuth renewal is not implemented. Browser access works without an API token.
- Optional starter work register: import the December 16 public HQ issue #186 summary. Suggested phases and unassigned summaries only; reconcile with actual current evidence, and never reopen finished work blindly. Existing reviewed project details are preserved.
- No external file or issue writes, no automatic AI calls, and no automated consumer chat scraping. Foreground-only scheduled refresh; local records are not a live shared multi-user database.

## Foreground synchronization and company briefing
- App visible: initial catch-up, GitHub full metadata every 15 minutes, active builds every 2 minutes (build endpoint only), connected Drive root every 30 minutes. One worker at a time. Minimized/hidden: timer stopped; no new requests. Restored: refresh subject to the same safety limits. Closed: no service, scheduled task, startup launch or network worker remains. An in-flight request is allowed to return or time out before closing; no subsequent requests start.
- 6:30 AM local PC time: prepare one dated company briefing after eligible refreshes. If the app is closed or minimized, generate it on next visible launch after 6:30. No wake-up or external scheduled service. If throttled/offline, use the last saved information with visible timestamps. Dashboard live task counts remain separate from the dated briefing.
- All manual and automatic refreshes share persistent rolling-hour allowances: at most 40 reserved GitHub REST requests (4 per full refresh; 1 per build refresh) and 12 Drive requests, plus 30-second minimum separation per provider. Allowances are deliberately conservative and persist across app restarts. GitHub anonymous usage is ordinarily 60 requests/hour per IP, shared with other clients; a local allowance is not a guarantee of account-wide quota. Respect Retry-After and X-RateLimit-Reset, stop follow-up requests if throttled or near quota, and apply cooldown to network failures. Never bypass limits by manual refresh or reopen. No paid AI calls are made by synchronization.
- Drive automatic refresh requires a valid configured access token. Expired/missing authorization prevents live metadata refresh; folder shortcuts still work. No automatic OAuth renewal or recursive file scanning. Settings can disable scheduled refresh while keeping manual access and a local briefing.
- GitHub and Drive continue changing independently when Genesis Command is closed. Only local snapshots are cached; all external synchronization is read-only.

## Quick start
1. Install 64-bit Python 3.12 and Inno Setup 6 on Windows 10/11.
2. Open this directory and double-click build_installer.bat.
3. After the checks and build finish, run installer\GenesisCommand_Setup.exe. No administrator rights should be needed for the app.
4. Launch Genesis Command, select a project, double-click or drag executives into the room, and send a message. Demo is the default.
5. Use each executive's gear icon to configure a valid provider API key, model, budget, output cap, rank, title and official HTTPS endpoint. Then enable live API calls and approve the per-round confirmation.

For development: run python -m pip install -r requirements.txt, python -m unittest discover -s tests -v, and python agent_studio.py. On Windows the packaged app uses the Windows Credential Manager backend. Environment keys are optional fallbacks (OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, XAI_API_KEY, MODEL_API_KEY).

## Architecture and safeguards
- One worker thread per round; executives answer in configured rank order. Earlier replies are included in later prompts. Mentions restrict the round to explicitly addressed active executives. Failed live calls stop the chain rather than silently inventing replies.
- Live requests are opt-in on every app launch and confirmed per round. Blank keys yield clearly marked demo output. A key-ready badge indicates configured credentials, not verified provider availability. Manual outputs are marked separately.
- Finite connection/read timeouts; no automatic retry of billable requests. Stop prevents subsequent calls; the current network call may finish and may cost money.
- Each project has a phase, brief, roster, and history. Projects do not automatically share history. Recent room history and project brief are sent to each selected live provider; do not include credentials or sensitive material. Context is bounded by UTF-8 byte count. This may omit older turns.
- Local token budget is cumulative until reset. Reported provider tokens are used where available; missing usage is conservatively estimated. It is NOT a provider quota, rate limit, hard spending limit or balance. No demo/manual charges. Failed or timed-out requests can still incur costs outside local accounting. Set provider-side limits too.
- API credentials never belong in JSON, exports, or GitHub; Windows Credential Manager stores keys. Official HTTPS hosts are accepted; a custom HTTPS host requires explicit approval, and live confirmation lists the destination hosts. Changing an endpoint or protocol requires removing or replacing any configured key. Redirects are disabled and error messages omit raw responses. Removing a stored key does not remove an environment variable.
- State and rolling backup live in %APPDATA%\GenesisCommand. Writes use temporary files, flush and atomic replacement. Corrupt state is preserved; startup recovers from a valid prior backup when possible. Uninstall intentionally retains state. State and Markdown exports are plaintext local documents; protect the Windows account and disk. Single-instance lock prevents concurrent writes.
- Markdown is rendered locally without raw HTML, active links or image/resource loads. Copy/export uses original text. No automatic execution of model outputs.
- No API credentials or private company data are needed in CI. Consumer AI subscriptions do not automatically cover API billing.

## Executive seats and specialist directory
- Five executives are preconfigured; use **+ Executive** to fill the sixth seat. Each executive position (1–6) is unique. Use **Swap executive positions** to reorder occupied seats, or the gear icon to change a title, move to a free seat, or move an executive to the specialist pool.
- Use **+ Agent** for supporting team members, contractors or other AI tools. They do not consume executive seats. Each has its own name, role, priority, provider protocol, model, endpoint, credential and token budget. Names are unique routing identifiers (letters, digits, underscore or hyphen). A specialist may be promoted into a vacant executive seat.
- Executives respond first in seat order; specialists respond afterward in priority order, with name as a deterministic tie-break. The Full Executive Board preset includes every current executive. Custom teams may mix executives and specialists, and mentions address any active agent.
- Supported API shapes: OpenAI-compatible chat completions (either max_tokens or max_completion_tokens), Anthropic Messages, Gemini GenerateContent. Custom HTTPS endpoints require opt-in trust; API formats outside those four adapters are not automatically supported. For a custom agent, enter a credential specifically issued for that endpoint. No arbitrary HTTP, query credentials or automatic redirects.
- This is a configurable directory, not an API discovery service or autonomous tool execution environment.

## Provider compatibility
Defaults are editable. OpenAI gpt-6.1-terra and Claude claude-sonnet-5-5 replace the older handoff defaults. Gemini uses gemini-3.8-flash; Grok uses the requested grok-3 (availability depends on provider access). Muse uses muse-spark-1.3 at https://api.meta.ai/v1/chat/completions with Bearer authentication, as documented by Meta. Model access and token semantics must be verified against actual API accounts before release; no paid provider calls are made by automated tests.

Official references:
- https://developers.openai.com/api/docs/models/gpt-6.1-terra
- https://platform.claude.com/docs/en/models/sonnet-5-5/overview
- https://ai.google.dev/gemini-api/docs
- https://docs.x.ai/
- https://dev.meta.ai/docs/authentication
- https://dev.meta.ai/docs/protocols/chat-completions

## Release gates
- Engine unit tests and offscreen Qt demo smoke test.
- Windows PyInstaller build and Inno Setup compilation.
- Install on a clean Windows account, verify shortcuts, launch, offline demo, resizing, drag/drop, Markdown copy, export, restart and state recovery. Test uninstall/reinstall preservation. Verify encrypted credential storage and no keys in JSON.
- Perform one small approved live call with each configured provider; verify model ID, usage reporting, timeout/429 errors and budget guards. Test cancellation and upstream error handling. Record evidence before certifying.
- Installer is unsigned; Windows may show SmartScreen warnings. Sign releases with a trusted publisher certificate before broad distribution.
- No installer has been certified by this README. CI artifact is a build candidate, not evidence of live API functionality or physical-PC acceptance.
