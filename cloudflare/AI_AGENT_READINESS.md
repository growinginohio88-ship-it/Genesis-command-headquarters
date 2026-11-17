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
