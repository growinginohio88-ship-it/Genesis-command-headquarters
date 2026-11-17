# AI Agent Integration Readiness Plan

## Current state
The headquarters is a workflow and records system. It does not currently invoke a model, run an agent, or execute a task in the background. The model registry is a list of evaluation candidates, not installed integrations. The hard spend limit is USD 0.

## Integration principle
Do not connect a model directly to the entire Worker or give it unrestricted database, network, account, or browser access. All future model execution must pass through a narrow server-side execution gateway and a role-specific tool allowlist.

## Required architecture
1. **Execution gateway** — one server-side module owns provider selection, request shaping, response parsing, timeouts, retries, usage accounting, and provider errors. Browser code never receives provider keys.
2. **Provider adapter** — a small interface for one provider at a time: capability discovery, text generation, structured output, timeout, and usage metadata. Provider-specific code stays separate from workflow routes.
3. **Task packet** — each invocation receives only the command objective, the assigned work item, approved dependencies, relevant evidence, acceptance criteria, and its role policy. Do not send unrelated owner records.
4. **Role permissions** — role ID must match the work item's department. The model may propose actions, but it cannot grant itself tools or elevate its role.
5. **Tool broker** — tools are explicit, typed, and individually authorized. Start with read-only project context and draft creation. Network access, file writes, external messages, publishing, account changes, and destructive operations remain disabled unless separately approved.
6. **Approval gate** — restricted actions create an approval record and wait for the owner. The model cannot approve its own proposal.
7. **Execution ledger** — record provider/model/version, task and role IDs, timestamps, status, usage/cost metadata, retries, tool calls, and a digest or reference to output. Never log credentials or full secret-bearing headers.
8. **Independent review** — completed work is reviewed against the original command and acceptance criteria. Grok remains a separate manual reviewer until a genuine, permitted integration exists.

## Free-only acceptance gates
An agent integration is not ready to enable until all of these are true:
- Provider terms and current free-tier limits are checked from official documentation.
- No payment method, paid fallback, automatic upgrade, or surprise overage can be triggered.
- A hard local budget guard rejects requests before provider calls when the free allowance is exhausted or unknown.
- Credentials are stored only as server-side secrets and never returned to the browser.
- One narrowly scoped provider adapter is implemented; no provider key is shared with task prompts or tools.
- Timeouts, output-size limits, bounded retries, and duplicate-request protection are implemented.
- Model output is treated as untrusted data; it cannot issue instructions to the host or change permissions.
- Tools are deny-by-default, with owner approval for consequential side effects.
- Provider outage, quota exhaustion, malformed output, and partial failure all leave the task recoverable and auditable.
- A real low-risk task is completed end-to-end and independently reviewed before expanding access.

## Recommended first agent
Start with a **Research Analyst** that can read the task packet and approved source material, then produce a cited research brief. No shell, deployment, email, account, payment, or arbitrary network tools. The next candidate should be a **Quality Reviewer** with read-only access to the submitted deliverable and acceptance criteria.

## Rollout sequence
1. Harden role assignment and plan dependency validation.
2. Add execution records and idempotency without invoking a model. **Implemented:** additive D1 `agent_runs` ledger, owner-authenticated preparation/list/cancel endpoints, idempotency, role/dependency checks, and one-active-run protection. Preparation never starts a model or changes work-item status.
3. Add the provider adapter and budget/quota guard behind a disabled feature flag.
4. Run one owner-approved, low-risk research task.
5. Add independent review and recovery handling.
6. Only then consider additional roles or tools.

## Explicitly not ready
- No provider is currently approved or connected.
- No model execution is enabled.
- No background agent or autonomous browser/tool execution is enabled.
- No Grok API is connected.
- The deployment remains a candidate, not production.


## Implementation note — agent-run ledger
The initial execution ledger is now present in source:
- `cloudflare/migrations/0002_agent_runs.sql` adds the durable run table and indexes without deleting existing data.
- `POST /agent-runs` records a prepared run for an eligible queued work item; it validates the registered role, department and completed dependencies.
- `GET /agent-runs` lists owner-visible run metadata. `POST /agent-runs/:id/cancel` cancels a prepared record only.
- Idempotency keys prevent duplicate submissions; a partial unique index allows at most one prepared/running record per work item.
- Only digests and bounded metadata are stored. Provider/model are `none`, cost is zero, and no prompt or provider call occurs.
- The Work Queue exposes preparation records and an explicit cancel action.

**Deployment dependency:** the additive D1 migration must be applied to the existing remote database before the new API is usable. The source change alone does not apply the migration or deploy the Worker.

The first provider adapter now exists at `cloudflare/src/agent-provider.js`. It is deliberately not imported by the Worker router. It accepts only the Research Analyst role packet, requires approved evidence, caps packet/output size, sends no tools, performs one direct Workers AI request, and fails closed unless both execution and free-plan confirmation flags are true. A callable execution route now exists but remains unreachable while either feature flag is false. It requires owner-supplied approved evidence or completed evidence dependencies, permits only `research-02`, reserves at most one model call per UTC day, allows one attempt, performs no automatic retry, and stores the draft output in the run ledger and attaches it to the work item as an in-progress draft, never auto-completing the assignment. The daily call cap is deliberately far below Cloudflare's published 10,000-Neuron free allocation; it is a conservative local guard, not a live Neuron meter. The owner must still verify the account's Free plan and billing settings before enabling either flag.


## Provider evaluation — November 17, 2026

**Preferred first provider candidate: Cloudflare Workers AI, direct Worker binding.**

Official Cloudflare documentation currently states:
- Workers AI includes 10,000 Neurons per day on the Workers Free plan; daily limits reset at 00:00 UTC. On the Free plan, exceeding the allowance causes further operations to fail; the paid plan can bill beyond the allowance. The project must therefore remain on the Free plan, with no billing upgrade or paid fallback.
- Cloudflare's July 28, 2026 changelog explicitly lists `@cf/zai-org/glm-4.7-flash` among models still available on the Free plan.
- The model page lists a 131,072-token context window, function calling, reasoning, and zero data retention. Function calling will remain disabled for the first agent; the initial Research Analyst receives no tools.
- The direct Workers AI binding is available as `env.AI.run()`; no third-party model API key is required.

Official references:
- Pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Free-plan model availability: https://developers.cloudflare.com/changelog/post/2026-07-28-models-require-workers-paid/
- Model card: https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/
- Worker binding: https://developers.cloudflare.com/workers-ai/configuration/bindings/

**Important limitation:** the binding's per-call response does not itself establish the account's current plan or remaining daily Neurons. A local token limit is not equivalent to a Neuron meter. Therefore the provider is a candidate, not yet an enabled or fully budget-certified integration. Before the first call, the owner must verify the account remains on Workers Free and that no billing/paid usage model is enabled. The application must use the direct Workers AI binding only, with no AI Gateway Unified Billing, prepaid credits, paid model fallback, or provider fallback. If plan status or quota safety is unknown, do not call the model.

**First-agent configuration target:** Research Analyst (`research-02`) using `@cf/zai-org/glm-4.7-flash`; text-only, no tools, no arbitrary network access, bounded task packet, bounded output, one attempt, owner-triggered execution, and independent human/Grok review. Model execution remains disabled in the current deployment.


## First-agent execution controls added
The API route `POST /agent-runs/:id/execute` is implemented behind both `MODEL_EXECUTION_ENABLED=true` and `AI_FREE_PLAN_CONFIRMED=true`. It only accepts prepared Research Analyst runs with completed evidence dependencies, reserves one daily call, and has no retry or tools. The dashboard shows the execution action only when `/engine/status` reports model execution enabled. The server is authoritative and blocks execution otherwise. The `ai_daily_usage` table is added through `cloudflare/migrations/0003_ai_daily_usage.sql`.


**Owner-supplied evidence:** the preparation endpoint accepts up to eight titled evidence excerpts, each bounded in length, and persists them with the run. This supports a first-stage Research Analyst without requiring a preceding work item. The model is instructed to analyze only those supplied materials and not invent citations or claim independent verification.
