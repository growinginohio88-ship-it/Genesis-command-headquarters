# Headquarters Operating Guide

## Purpose
Genesis Entertainment — AI Command Headquarters is the owner's private Android-first command console. It records commands, breaks approved plans into work items, tracks deliverables and blockers, records independent Grok reviews, and maintains an audit trail.

## Authority and safeguards
- The owner is Commander-in-Chief and retains final authority.
- ChatGPT is the Executive role in the current ChatGPT conversation; it is not automatically connected to this Worker.
- Grok is independent oversight through a manual prompt-and-response handoff.
- The hard spending limit is $0. Paid model calls, automatic upgrades, and background model execution are disabled.
- Owner approval is required before spending, sending external messages, publishing, deleting or overwriting data, changing security settings, deploying to production, expanding permissions, or making legal/financial commitments.
- Stop when free service quotas are exhausted. Do not add billing to bypass a quota.
- The organization and department specialists are role definitions in the app, not continuously running AI agents.

## Normal operating cycle
1. In **Headquarters**, enter a command with a clear desired outcome, priority, and constraints.
2. In **Commands**, open the new command and prepare its execution plan. The plan should have measurable deliverables, a department, an assignee role, priority, and dependencies.
3. Submit the plan. The work items are recorded in **Work queue**.
4. Start no more than two work items at a time. Record progress, blockers, and evidence. Completion requires an evidence summary and creates a Grok review.
5. In **Grok oversight**, copy the review prompt into Grok. Paste Grok's complete response back into the review and record its disposition.
6. Use **Reports & audit** to review status counts and the event history.

## Department directory
- Research: evidence gathering, source comparison, analysis.
- Engineering: architecture, implementation, technical delivery.
- Operations: coordination, dependencies, schedules, blockers.
- Creative: writing, scripts, concepts, visual briefs.
- Business: business analysis, cost and opportunity assessment.
- Quality: independent review, testing, acceptance and compliance checks.

## Current integration boundaries
- The Cloudflare Worker and D1 backend are configured. The owner has reported successful login and runtime secrets configured.
- Deployment remains marked as a candidate, not production.
- The owner-facing app is a Progressive Web App intended for Android.
- ChatGPT is available in the current ChatGPT session, not wired into the deployed app as an execution API.
- Grok is manual copy/paste; no xAI API is connected.
- No unattended agent workers, email, external publishing, or external app actions are enabled.

## Deployment and recovery
- Keep the Cloudflare account on its free plan; do not enable billing or paid upgrades.
- Keep the owner password and runtime secrets private. Never put them in GitHub source files, issues, or chat.
- The database contains commands, work items, reviews, approvals, and audit records. Maintain an owner-controlled backup before any schema or data migration.
- The deployment runbook is in `cloudflare/CLOUDFLARE_DASHBOARD_DEPLOYMENT.md`.
- The security checklist is in `cloudflare/SECURITY.md`.
