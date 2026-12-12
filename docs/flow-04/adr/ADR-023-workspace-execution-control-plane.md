# ADR-023: Workspace execution control plane

Status: Proposed — mandatory C4 human approval and independent security review outstanding. Product direction approved in D-WS-01–65; this ADR does not authorize implementation, spend, merge or deployment. Independent internal release, frozen V1 unchanged.

## Problem
Synchronize the existing research dashboard with repository execution truth and allow the owner to launch ready approved work through Claude Code or Codex.

## Constraints
Existing Supabase, public Pages, GitHub-hosted CI, owner-only access, one active run, no extra spending, no new product scope. Existing repository acceptance, review and release rules apply. Planning decisions export only. Unknown readiness denies execution.

## Alternatives
GitHub-hosted ephemeral runners plus existing Supabase control plane (selected direction); managed provider cloud agents (not selected, different entitlement/visibility); dedicated workers (extra operations); browser/local only (does not meet cloud execution requirement).

## Decision and rationale
Separate trusted dispatcher/publisher from untrusted model execution. Private planning schema and explicit verified subject binding; narrow allowlisted commands, no new journal access. Dedicated dashboard network adapter mechanically enforced. GitHub webhooks and periodic reconciliation publish immutable validated snapshots and atomic current pointer. Global transactional execution slot, explicit owner intent, idempotency, fences and reconciliation of ambiguous dispatch. Preview pinned context, revalidate live main and scope at dispatch/publish. Only approved canonical work packages can execute. No agent merge/deploy privilege. Publisher never executes generated scripts; validate patch paths/digest and evidence. Use supported provider authentication only, subscription path preferred where verified, no paid fallback. Manual handoff does not imply active run. Existing review gates and exact CI sha required.

## Consequences and risks
Additional private state, security boundaries, trusted workflows, operational maintenance and account prerequisites. Public logs/PRs must not disclose secrets or private notes. Free-tier outages and limits may disable execution. Subscription entitlement, budget and credential isolation unverified. No hard freshness or zero-cost guarantee. Full contracts in ../../research/dashboard/workspace-specification.md; threat assessment and account checklist in its workspace directory.

## Reversibility
Disable dispatch, reconcile active runs, revoke execution credentials, retain private history, restore last verified read-only dashboard. Forward-fix migrations only. No weakening product authorization.

## Verification
All proposed workspace package and cross-cutting acceptance/test mappings; negative authorization, concurrency, injection, credential leakage, stale evidence, cost limits and regression tests; independent security review. Standalone ADR remains proposed until accepted through governance.

## Dependencies
Existing backend, API, authentication, authorization, sync, deployment, backup and repository-boundary ADRs. Review privacy decision before real sensitive data; synthetic only until applicable gates cleared.
