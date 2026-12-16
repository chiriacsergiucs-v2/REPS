# ADR-023: Workspace execution control plane

Status: Accepted by the owner 2026-12-15 (C4 approval, verbatim: "Accept ADR-023 in full"; PR #147). The independent security review is still outstanding (G-116). Product direction approved in D-WS-01–65. Independent internal release, frozen V1 unchanged.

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

## Acceptance (owner, 2026-12-15)
The owner accepted this ADR in full while asking for an on-click action in the plan dashboard that turns an approved plan task (PT-###) into a work package (PR #147, WS-24). The owner's choices for that first use, given in this session: a backend function triggered by one click (not a prefilled GitHub issue), a draft pull request carrying the section 4 procedure of `docs/research/ritm-execution-traceability.md`, a new button separate from the browser-only approve, one batched pull request, and a function deployed by the agent through the Supabase connector. How it applies the decision above:
- Trusted dispatcher: one Supabase Edge Function, `supabase/functions/workspace-approve`, for the Workspace only; the V1 app keeps no edge function (ADR-006). It acts with the caller's token, so the database owner guard decides access; it holds the only GitHub credential (a fine-grained token with Actions write on this repository), as a function secret.
- Owner intent and idempotency: `workspace_private.wp_request` keeps the owner's verbatim text, one live request per task and one record per operation id (`20261215120000_workspace_wp_request.sql`).
- Untrusted model execution apart from the publisher: `.github/workflows/workspace-approve.yml` runs Claude Code (exact npm version) with a read-only token and the owner's subscription token (`CLAUDE_CODE_OAUTH_TOKEN`; no paid API key), hands over a patch limited to `docs/`, and a separate job without the model applies it and re-checks every changed path (renames split) and file mode before it opens a draft pull request. The model may edit only under `docs/`. No merge or deploy privilege.
- One active run: one concurrency group for the whole repository. A pending run GitHub replaces, or a run that fails, opens no pull request; the owner releases that request in the dashboard and sends it again under the same operation id, and a pull request from the request's branch makes any repeat a no-op.
- Open: the security review (G-116), the live activation (G-117, G-149) and the subscription entitlement for unattended use (unverified).
