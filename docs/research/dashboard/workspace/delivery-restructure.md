# RitM Workspace execution restructure

This record describes the owner-directed delivery restructure. The [delivery manifest](delivery-packages.json) and [delivery ledger](delivery-backlog.md) govern active registration and scheduling. Owner delegated grouping on 2026-12-13; no separate grouping approval required. Do not start legacy WS execution. Apply this plan through the planning-registration change before resuming feature implementation.

Audited main: `f739d5141f5c7a381a3d372fbd2ef68a7b4acf06`.

## 1. Verified baseline and preservation

- Main CI [49079101558](https://github.com/chiriacsergiucs-v2/RitM/actions/runs/49079101558): all ten jobs, including `verify`, returned success. Historical evidence is not a new local test run.
- GitHub reported zero open PRs. PRs #38, #39, #40, #42, #43 and #45 are confirmed merged. All inspected RitM execution and documentation automations were disabled.
- WS-00, WS-01 and WS-06 are recorded Done, with 18 original acceptance/test mappings. Preserve the existing disposition; outstanding deferred criteria are not passed. WS-02 is Partially done; 25 others are ledger Blocked. AUTO authority removes routine package approval requests but not unresolved technical or mandatory gates.
- Comparison against the planning baseline `ac31e4f69e69ba0515c6acf19eeb0f9866d03342` showed 41 commits and 47 changed files. Relevant production changes are source normalization, snapshot decoding, source audit UI, the seventh Workspace route and private owner guard. The Workspace route currently renders SourceAudit; it is not the complete list or operational dashboard. The owner migration creates `workspace_private.owner_binding` and `workspace_private.require_owner()` with the least-privilege `workspace_executor` role. SQL and PostgREST denial tests exist. No complete public owner planning RPCs or synchronized decision store are proven.
- Do not recreate normalization, route, localization shell, authorization guard or existing test infrastructure. Extend them only for a documented integration requirement or verified defect.
- All 65 decision records, 29 original package rows and 182 reciprocal acceptance/test mappings remain the historical requirements baseline (owner-approved matrix revision 1 later added WS-AC-04-05/WS-T-04-05, 183 mappings; see `execution-disposition.md`). Connector-side verification found 29 unique mapped IDs, 182 acceptance and 182 test rows, zero mismatches, and the dependency projection shown below. This verifies planning coverage, not execution of pending tests.

## 2. New implementation units

Each unit has one implementation commit and one PR, including tests and ledger evidence. Do not treat the original WS IDs as separate runnable work. Internal stages are not independent PRs. The 18 historical mappings remain retained; the 164 remaining mappings are assigned below, including already-passed portions of WS-02. Each unit must meet every acceptance and test ID attached to its original records in the pinned manifest, not just the summary in this document. Cross-cutting criteria remain mandatory for affected units irrespective of primary owner. Use original acceptance and test assertions verbatim in package preparation.

### DP-01: Private planning foundation and shared store (28 mappings)

Originals: WS-02, WS-03, WS-04, WS-05. Prerequisites: historical WS-00/01. Own private SQL schema, operation-specific RPCs, dashboard network adapter, planning repository, migration from legacy decisions and shared store. Complete missing authenticated owner, nonowner, anonymous, absent/revoked binding and journal regression cases using the existing guard. Implement additive planning tables and source registry, revision and actor-scoped idempotency receipts, transactional history, typed errors, server-confirmed saves and focus refresh. Provide explicit migration preview; preserve raw legacy records; quarantine ambiguous `order:n` keys; explicit, idempotent import. Original Decisions and Workspace must share one writable store. Preserve offline read-only fallback, no private public data, and no new journal access. No live binding or migration without applicable authorization. Acceptance: SQL, integration, unit and browser tests prove authorization and revocation, actual RPC denial without side effects, journal regression, same-payload retry, changed-payload conflict, stale revision, atomic history, two-session convergence, migration/retry and store parity. Retain private schema and role names already implemented; review proposed physical contract differences instead of creating parallel schema. Rollback: disable private editing, keep original data, forward-fix additive migrations, never edit applied migrations.

### DP-02: Unified read-only Workspace and readiness (22 mappings)

Originals: WS-07, WS-08, WS-09, WS-12. Prerequisites: historical WS-01/06. Own list hierarchy, domain sidebar, grouping, search/filter/sort/URL and detail drawer, source milestone and readiness presentation. Reuse existing route, source audit and normalized identities. Display unique counts, validated capability groups, PF-to-PT expansion and unclassified entities. Support all approved query dimensions, OR within and AND across, visible suspended filters, unknowns, two-level groups, stable multi-sort, reset and URL restoration. Full source context, related stack, history where available, deep links, focus/scroll restoration, all ten source milestones and typed hard/soft/conditional dependencies. All blocker reasons; readiness unknown if evidence absent. Do not infer completion. Acceptance: full revision dataset, counts, link and identity tests, filters and query roundtrip, stable sort/unknowns, keyboard and responsive detail, milestone and dependency/readiness fixtures. Use typed fixtures for private data only; never imply fixture authority. Rollback: retain existing shell and public SourceAudit.

Owner decisions, 2026-12-14: no capability groups are approved, and private evidence on the deployed route moves to DP-03 ([execution disposition](execution-disposition.md#dp-02-closure)).

### DP-03: Complete planning MVP and owner journeys (24 mappings)

Originals: WS-10, WS-11, WS-13, WS-14. Prerequisites: DP-01 and DP-02. Also owns private evidence on the deployed Workspace route, moved from DP-02 (owner decision 2026-12-14). Integrate decision inbox, shared editor, independent business priorities and notes, synchronization states and revision-pinned export across both pages. Decision order, alternatives/rationale and four draft outcomes, confirmed save distinct from governance approval; no execution-state mutation. Export stable keys, source SHA, confirmed revisions and governance metadata without GitHub writes. Acceptance: test complete owner journeys on full dataset, two sessions, explicit conflicts and offline/expired sessions, draft vs authorization, export and note privacy. Verify original six routes and main product, shared decision store, keyboard/focus, screen reader, RO/EN, both themes, 320/390/768/1024/1280/1440 reflow, exact CI and deployment evidence. Retain WS-14 release gate: do not mark it or DP-03 Done without required release evidence; code may be staged under an incomplete state only if governed by existing scope. No production authorization. Rollback: revert UI release or disable private features without losing saved state.

### DP-04: Planning productivity and dependency exploration (14 mappings)

Originals: WS-15, WS-16, WS-17. Prerequisite: DP-03. Own synchronized saved views, preferences, selection and bulk priority/export, readiness board and dependency explorer. Versioned query, grouping, sorting, columns and density restored across devices. Expose hidden selection, show per-item conflicts; bulk only allowed metadata and selected export, no bulk approval, source deletion or status mutation. Readiness board uses computed lanes and graph uses typed edges; no drag-to-change execution state. Acceptance: unit, integration and browser evidence for persistence, concurrency, selection semantics, conflicts, graph reasons and accessibility. Rollback: hide controls, retain saved preferences and baseline read-only list. This productivity unit is accepted full scope but not an operational-first-release prerequisite.

### DP-05: Repository synchronization and verified progress (19 mappings)

Originals: WS-18, WS-19, WS-20. Prerequisite: DP-03 for integrated progress view; WS-18/20 source preparation can start after historical WS-00/01 with no merge before DP-03. Own explicit validated PT-to-WP mapping, evidence projections, repository event intake and repair, immutable validated snapshots and atomic current pointer. No inferred mapping from shared F/T IDs. Separate mapping, sufficient evidence and verified completion; unknown distinct from unmapped, N/A on zero denominator, milestone exit gates, read-only implementation views. Verify signed raw webhooks, allowlists, deduplication, delayed and out-of-order events, force-push reconciliation, missing event repair, pagination/backoff and manual refresh; stale/unknown denies dispatch. Public assets exclude private information. Acceptance: unit/UI/integration/contract tests for mapping provenance, stale and invalid snapshots, signature/replay, atomicity and source SHA, progress metrics, exact ledger evidence, public privacy. Rollback: disable intake, keep last verified read-only snapshot, deny stale dispatch.

Owner decisions, 2026-12-14: build and merge WS-18 and WS-19 from repository files before DP-03 is Done, as an exception to "no merge before DP-03" ("WS-18 + WS-19 now, exception to merge"); WS-20 stays open until live activation and DP-05 ends Partially done; execution plan "B: Batched" ([execution disposition](execution-disposition.md#dp-05-delivery)).

### DP-06: Authorized execution control plane and manual handoff (23 mappings)

Originals: WS-21, WS-22, WS-23. Prerequisites: DP-01, DP-02, DP-05. Own authoritative eligibility checks, context compiler, durable owner intent/receipts, queue, fencing/lease, and provider-neutral dispatch contract. Revalidate exact live main SHA, accepted scope or workspace authorization, AC/tests/ADR, all blockers, owner, provider capability, locks and cost policy before dispatch and publishing. Unknown denies. Versioned deterministic context digest, allowed paths and output contract, pinned trusted instructions, untrusted text handled as data, private notes and secrets excluded. Manual copy is not running. One active live run globally across providers/environments, explicit per-run owner start, no scheduled auto-launch, no lease-expiry takeover without verified terminal state. Budget reservation and lock atomic; ambiguous dispatch reconciled, no blind retry. Acceptance: unit/integration/contract tests for unauthorized proposal, stale revision, missing acceptance, conditional blocker, context injection/privacy, double click, cross-provider locking, dropped ACK, fence, cancellation, retry and budget refusal. Rollback: disable Execute/dispatch; preserve manual read-only preview and reconcile active runs.

### DP-07: Both isolated agent provider integrations (12 mappings)

Originals: WS-24, WS-25. Prerequisite: DP-06. First operational release: unattended Claude Code plus the manual Codex handoff (owner decision 2026-12-13, execution-disposition.md › First operational release providers). Own common provider contract, trusted pinned Claude and Codex runners, isolation and publisher boundary, provider evidence and independent disable switches. Reuse runner infrastructure, test both with one conformance suite. Supported official authentication only, no API fallback or paid calls without approved verified policy. Untrusted runner has no privileged GitHub token, journal/production secrets or merge/deploy permission. Trusted publisher validates paths, artifacts, digest, scope and base and never executes agent-generated scripts. No raw private prompts in public logs. Acceptance: both adapters report actual external identity/status, typed failures and observed/unknown usage, synthetic conformance and negative path/credential/log/privilege tests, exact PR CI event proof when authorized. Missing entitlement or isolation keeps adapter disabled and corresponding criterion open; mocked success is not live proof. Rollback: disable each independently, retain history.

### DP-08: Run lifecycle, evidence reconciliation and operational verification (22 mappings)

Originals: WS-26, WS-27, WS-28. Prerequisites: DP-03, DP-05, DP-06, DP-07. Own owner-only execution activity view and preview/start, next-ready, history, approvals, cost/freshness, cancel/retry/resume capability flags and typed RO/EN states. Cancellation remains pending until externally terminal; resume only supported, revalidate every attempt. Correlate actual run/branch/PR/exact CI SHA/review/deploy/live verification, keep evidence vs ledger Done distinct. Owner-run approval and scope gates remain; no agent self-approval. Complete full operational release suite: both providers, manual path, stale dispatch denial, negative direct API, malicious content/artifacts, credential and log isolation, budget, cancellation, retry/locks, privacy and product/dashboard regression across all required viewport sizes, themes and locales. Preserve WS-28 independent security review as deferred until reinstated; do not claim passed. Require non-deferred owner release approval, activation prerequisites, branch protection and exact CI/deploy/smoke evidence. No release without required gates. Rollback: disable dispatch and operational controls, reconcile running jobs, preserve planning MVP, revoke compromised credentials if needed.

## 3. Complete traceability matrix

The primary acceptance and test ownership below derives from the registered manifest. Original statuses are snapshots of the pinned ledger, not fresh runtime acceptance. Each original row's exact acceptance/test IDs and internal prerequisites remain unchanged. Historical records are not runnable units.

| Original | Deliverable                                       | Status at audit                | Replacement | AC/test pairs |
| -------- | ------------------------------------------------- | ------------------------------ | ----------- | ------------: |
| WS-00    | Architecture approval and impact assessment       | Done (deferred gates retained) | Historical  |             7 |
| WS-01    | Source normalization and stable identities        | Done                           | Historical  |             6 |
| WS-02    | Owner authentication and authorization            | Partially done                 | DP-01       |             8 |
| WS-03    | Planning schema and command contracts             | Blocked                        | DP-01       |             7 |
| WS-04    | Planning repository and synchronization           | Blocked                        | DP-01       |             6 |
| WS-05    | Legacy decision migration                         | Blocked                        | DP-01       |             7 |
| WS-06    | Workspace shell and responsive navigation         | Done                           | Historical  |             5 |
| WS-07    | Unified issue list and epic hierarchy             | Blocked                        | DP-02       |             5 |
| WS-08    | Search, filtering and sorting                     | Blocked                        | DP-02       |             7 |
| WS-09    | Contextual detail and traceability                | Blocked                        | DP-02       |             5 |
| WS-10    | Decision inbox and synchronized editing           | Blocked                        | DP-03       |             5 |
| WS-11    | Business priorities and planning notes            | Blocked                        | DP-03       |             4 |
| WS-12    | Milestones, dependencies and readiness            | Blocked                        | DP-02       |             5 |
| WS-13    | Revision-pinned decision export                   | Blocked                        | DP-03       |             6 |
| WS-14    | MVP integration and release verification          | Blocked                        | DP-03       |             9 |
| WS-15    | Saved views and synchronized preferences          | Blocked                        | DP-04       |             4 |
| WS-16    | Bulk planning operations                          | Blocked                        | DP-04       |             5 |
| WS-17    | Readiness board and dependency explorer           | Blocked                        | DP-04       |             5 |
| WS-18    | Validated execution evidence mapping              | Blocked                        | DP-05       |             5 |
| WS-19    | Verified progress and implementation views        | Blocked                        | DP-05       |             7 |
| WS-20    | Continuous repository synchronization             | Blocked                        | DP-05       |             7 |
| WS-21    | Execution-readiness and authorization engine      | Blocked                        | DP-06       |             8 |
| WS-22    | Agent execution context compiler                  | Blocked                        | DP-06       |             6 |
| WS-23    | Execution orchestrator, queue and locking         | Blocked                        | DP-06       |             9 |
| WS-24    | Claude Code integration                           | Blocked                        | DP-07       |             6 |
| WS-25    | Codex integration                                 | Blocked                        | DP-07       |             6 |
| WS-26    | Execution monitoring and lifecycle controls       | Blocked                        | DP-08       |             6 |
| WS-27    | PR, CI and implementation evidence reconciliation | Blocked                        | DP-08       |             7 |
| WS-28    | End-to-end execution security and verification    | Blocked                        | DP-08       |             9 |

## 4. Dependency and merge order

```mermaid
flowchart TD
  BASE[Preserved WS-00 / 01 / 06] --> A[DP-01 Private planning]
  BASE --> B[DP-02 Unified Workspace]
  A --> C[DP-03 Planning MVP]
  B --> C
  C --> D[DP-04 Productivity]
  C --> E[DP-05 Sync and evidence]
  A --> F[DP-06 Execution control]
  B --> F
  E --> F
  F --> G[DP-07 Providers]
  C --> H[DP-08 Lifecycle and verification]
  E --> H
  F --> H
  G --> H
```

Wave 1: DP-01 and DP-02 after registration; DP-02 is read-only and can use fixtures. Wave 2: DP-03. Wave 3: DP-04 and DP-05 if their changed-file boundaries do not overlap. Wave 4: DP-06; wave 5: DP-07; wave 6: DP-08. DP-04 may run beside subsequent operational work if truly independent, but is not on the operational-first-release dependency chain. The new merge order intentionally groups WS-18/20 with WS-19 and WS-28 with lifecycle verification; do early independent discovery without introducing a micro-PR. Preserve original intra-unit edges as internal test/implementation checkpoints.

Assign one owner to each shared interface: DP-01 private planning/auth and adapter; DP-02 read-only workspace composition/filter models; DP-03 integration and shared editor; DP-04 productivity modules; DP-05 snapshot/evidence model; DP-06 intent/locking/provider contract; DP-07 provider and publisher implementation; DP-08 lifecycle UI and reconciliation. Shared root, router, translations, generated sources, migration order and ledger changes are serialized when they overlap; rebase dependent branches and rerun checks before pushing. Use up to five independent development workstreams under existing authorization, but do not confuse development concurrency with the one-active-live-agent lock. Do not create simultaneous branches for overlapping write sets.

## 5. One consolidated owner-information register

Do not repeat known answers: existing Supabase projects, staging/dev only, public GitHub repository, Supabase Free, Claude Max 5x, owner-only subject binding, cloud/CI runtime, both providers plus manual handoff, explicit start, one active live run, no extra spending, and deferred ADR-023 approval/independent security review. Branch protection is acknowledged and deferred until release. D-WS-02 remains intentionally open; retain ED only unless owner resolves it. No decisions about grouping, routine technical choices or individual implementation steps are requested.

Outstanding owner-only matters, collected together before their respective mandatory gates:

1. Confirm or reject reviewed physical authorization/SQL/API contracts when concrete grant, RPC and session boundaries are available. The previously accepted guard does not approve future physical contracts. Batch required approvals with the introducing unit, not separate design/acceptance PRs. No blanket approval invented.
2. Confirm retention/deletion/export policy and recovery/backup requirements for private planning and operational state, where existing product policies do not determine them; verify backup/recovery before activation.
3. Provision/verify the actual owner account subject through the approved operator path for the intended live environment, not email or client role flags. No credentials in chat.
4. Verify supported unattended Claude entitlement/quota and extra usage disabled, Codex unattended entitlement and billing policy (unknown), provider credential isolation, GitHub App permissions, usage/cost limits and environment controls. Existing no-paid-execution policy remains default. Approve only a verified bounded policy if enabling live dispatch; otherwise disabled/manual path. No new spend or production authorization assumed.
5. Before release, configure and verify branch protection with mandatory `verify`, complete remaining activation evidence, and obtain non-deferred explicit release approval. Independent security review and ADR-023 remain deferred until reinstated; retain them as unresolved, not certified.

Gather provider/environment evidence via authorized read-only access first; ask the owner only for unresolved attestations or decisions. A missing live prerequisite does not block unrelated safe read-only implementation. Never label a gate requiring actual evidence Done based on owner intent or fixture tests.

## 6. Repository registration and execution governance

The existing validator pins the exact 65 decision rows, 29 package rows, manifest content and 182 mappings (digest `2e1b88b9591e3df9ed57c05a5574f8ef7bc91fc92831009224fec9a41563406c`). Owner-approved matrix revision 1 (G-119, `execution-disposition.md`) later added one mapping (183) and re-pinned the digest. Do not modify its pinned baseline digest to bypass preservation. Register a separate active delivery manifest (e.g. `workspace/delivery-packages.json`) and ledger with eight DP IDs, original references, projected dependencies and evidence. Keep `work-packages.json`, acceptance/test matrices and historical WS ledger content; label legacy WS records as superseded for execution in the specification and disposition. The old ledger continues to track requirement-level evidence, not PR scheduling; update historical rows in the consolidated implementation PR as original criteria are met, without separate acceptance PRs. The active delivery ledger owns scheduling and completion. If all criteria cannot be verified, keep the unit incomplete and explicitly record the exact missing evidence.

One planning-registration PR before any feature PR: add manifest/ledger, update workspace specification and execution disposition, extend the existing validator and its negative tests to enforce 5–10 active packages, unique complete ownership of 26 remaining original IDs plus three preserved historical IDs, reciprocal mappings, dependency projection/acyclicity, historical completed evidence retention, no WS dispatch, and Done evidence semantics. Reject unassigned or duplicated rows, unknown IDs, dropped dependency edges, active legacy IDs, historical reimplementation and premature Done. Preserve existing baseline validator and product scope checks, and update any readiness/context compiler references to use active DP IDs while retaining source WS provenance. No additional feature PR just to record approval. Register this plan only after local formatting, lint and all applicable checks succeed and final-head CI is green. The owner subsequently instructed a documentation-only push; this proposal did not itself register the active manifest. Registration merged in PR #47.

Per-unit execution: establish scope and exact acceptance IDs, implement and integrate production code and tests, update documentation and both evidence ledgers, run pinned toolchain formatter and format check, lint, typecheck, docs/workspace and architecture checks, unit/UI/integration/SQL/E2E/build and applicable security checks. Fix and rerun; inspect full diff and shared paths. One commit and PR per unit; additional CI corrective commits only for issues not detected before pushing. Review final head and green `verify`, mandatory approvals, merge under AUTO and verify main. No skipping available local checks or reporting unexecuted checks as passed. Retain D-716 where non-deferred approval applies and all QG/rollback requirements. Retain ADR-023 and independent security review deferred without false certification. No paid dispatch, production changes, live provisioning or unauthorized physical contract changes. No autonomous Dashboard agent starts from repository sync, CI failure, or schedule.

## 7. Efficiency estimate

For the remaining 26 original items, eight delivery PRs rather than a hypothetical one per original item: 18 fewer, 69.23% reduction. Including one necessary registration PR: nine total, 17 fewer than 26, 65.38% reduction. Against a scenario of two or three PRs per original item: 52–78 compared to 9, 82.69–88.46% reduction. These are scenario estimates, not measured historical rates. Assuming one PR CI and one post-merge CI per PR, minimum planned trigger count drops from 52 to 18 including registration; other workflows, retries and required jobs remain. No guarantee of exact run count. Target one consolidated owner intake rather than one per item (26 hypothetical interactions to one, 96.15%); mandatory later evidence/approval decisions cannot be eliminated and actual user interactions are not measured. Track completed acceptance criteria, integrated functionality, first-pass CI, correction loops, CI runs and owner interactions per delivery. Do not optimize line count.

## 8. Blocking condition and validation status

The owner instructed a documentation-only push after disclosure that local checks were unavailable. Repository checkout and dependency installation remain unavailable because GitHub and npm DNS resolution fail; the local Node version is 22, and the required Node >=24, pnpm 10.28.0 and project formatter/linter are unavailable. No local Prettier, lint or repository test pass is claimed. This proposal is not an implemented registration, feature implementation, merge or deployment. Do not start implementation before mechanical registration, mandatory checks and green final-head CI. Registration and the validator extension merged in PR #47. Full symbol-level impact remains a per-unit requirement. No unverified completion claim.

## Source records (pinned)

- [Workspace specification](https://github.com/chiriacsergiucs-v2/RitM/blob/f739d5141f5c7a381a3d372fbd2ef68a7b4acf06/docs/research/dashboard/workspace-specification.md)
- [Manifest](https://github.com/chiriacsergiucs-v2/RitM/blob/f739d5141f5c7a381a3d372fbd2ef68a7b4acf06/docs/research/dashboard/workspace/work-packages.json)
- [Acceptance matrix](https://github.com/chiriacsergiucs-v2/RitM/blob/f739d5141f5c7a381a3d372fbd2ef68a7b4acf06/docs/research/dashboard/workspace/acceptance-matrix.md)
- [Test matrix](https://github.com/chiriacsergiucs-v2/RitM/blob/f739d5141f5c7a381a3d372fbd2ef68a7b4acf06/docs/research/dashboard/workspace/test-matrix.md)
- [Ledger](https://github.com/chiriacsergiucs-v2/RitM/blob/f739d5141f5c7a381a3d372fbd2ef68a7b4acf06/docs/research/dashboard/workspace/backlog.md)
- [Execution disposition](https://github.com/chiriacsergiucs-v2/RitM/blob/f739d5141f5c7a381a3d372fbd2ef68a7b4acf06/docs/research/dashboard/workspace/execution-disposition.md)
- [Infrastructure assessment](https://github.com/chiriacsergiucs-v2/RitM/blob/f739d5141f5c7a381a3d372fbd2ef68a7b4acf06/docs/research/dashboard/workspace/infrastructure-assessment.md)
- [Traceability validator](https://github.com/chiriacsergiucs-v2/RitM/blob/f739d5141f5c7a381a3d372fbd2ef68a7b4acf06/scripts/check-workspace-traceability.mjs)
