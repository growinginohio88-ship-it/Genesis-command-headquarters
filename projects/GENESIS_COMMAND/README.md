# Genesis Command — Windows Desktop Studio
**Version 0.1.0 | Development candidate — not release-certified**

A local executive boardroom for Genesis Entertainment. This is a chat orchestrator, not an autonomous coding or computer-use agent. It does not automatically write to GitHub, run commands, publish apps or access consumer ChatGPT/Muse accounts.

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
- API credentials never belong in JSON, exports, or GitHub; Windows Credential Manager stores keys. Only official HTTPS hosts are accepted. Redirects are disabled and error messages omit raw responses. Removing a stored key does not remove an environment variable.
- State and rolling backup live in %APPDATA%\GenesisCommand. Writes use temporary files, flush and atomic replacement. Corrupt state is preserved; startup recovers from a valid prior backup when possible. Uninstall intentionally retains state. State and Markdown exports are plaintext local documents; protect the Windows account and disk. Single-instance lock prevents concurrent writes.
- Markdown is rendered locally without raw HTML, active links or image/resource loads. Copy/export uses original text. No automatic execution of model outputs.
- No API credentials or private company data are needed in CI. Consumer AI subscriptions do not automatically cover API billing.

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
