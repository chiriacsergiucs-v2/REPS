# Temporary workspace execution disposition

Owner instructions, 2026-12-13: AUTO mode activated for authorized implementation, corrections, testing, commits, pull requests and eligible merging. ADR-023 approval and independent security review are deferred as execution prerequisites until explicitly reinstated. Up to five independent workstreams may execute concurrently; dependencies and non-deferred gates remain mandatory.

This record does not approve ADR-023, certify security review, accept unverified criteria or change the 65 decisions, 29 packages, 182 mappings, or frozen V1 scope; the only mapping change is the owner-approved revision 1 below. The workspace manifest stayed proposed until the formal registration below (PR #36); the validator now accepts Done only with recorded evidence.

WS-00 evidence: traceability validator merged in PR #24 (d70f6109bdb25a5091bd06a84f25c4c73cb1cb28); successful main CI run 49035106596. CI optimization PR #25 merged at 8a23188597962c61881b1dc98e1bac739a634581; main CI run 49048352022 succeeded. Account/environment prerequisites remain unresolved. No additional spending or production release authorized by this disposition.

Implementation may proceed for reversible, non-production source normalization under the owner exception. WS-00 remained partially done until the owner acceptance below; acceptance and dependency evidence are not fabricated. Owner authentication, live provisioning, credential use, migrations and dispatch remain subject to their own non-deferred authorization and technical prerequisites. The five-workstream development limit does not alter the proposed single active live agent-run lock in D-WS-64.

Separate internal release: no product feature or package is added to the frozen V1 scope. Record actual implementation and test evidence in the ledger without claiming Done prematurely.

## Implementation batching

Owner instruction: consolidate coherent deliverables into a single PR with implementation, regression coverage and ledger updates. Audit affected modules before pushing; run Prettier, lint and applicable tests, and resolve failures within the same PR. Parallelize up to five independent workstreams, not dependent changes. Keep required CI and release gates intact. Report PR and CI links together; do not require owner intervention for routine corrections or eligible merges.

## Formal manifest registration

Owner instruction, 2026-12-13: approve the formal workspace manifest and CI enforcement. Register the existing 29 packages and 182 acceptance/test mappings without changing their content or dependencies. The validator retains the original content digest and enforces the approved status separately. Registration does not certify unresolved acceptance criteria, approve ADR-023 or authorize live provisioning, spend or dispatch.

## Workspace activation gate

Owner decision, 2026-12-13: move live application owner binding, unattended agent entitlement and credential isolation, and backup and recovery verification from WS-00 acceptance to Workspace activation. Require evidence for all three before live activation. This deferral does not waive existing product backup policy or authorize provisioning, spend, or dispatch.

## WS-00 package acceptance

Owner decision, 2026-12-13: accept WS-00 as Done with the existing bounded impact assessment. No future physical contracts are currently approved. Assess proposed contracts in the packages that introduce them. ADR-023 approval and independent security review remain deferred. The live Workspace activation gate remains in effect.

## Acceptance in the implementation PR

Owner decision, 2026-12-13. Accept a complete Workspace package in its implementation PR. Include the acceptance criteria, test results, and any applicable approvals in that PR. Once the package is complete, update the ledger to Done in the same diff. Use `PR #123 — <evidence summary>` in the ledger to link the implementation PR and summarize the evidence. Open the PR before the final ledger commit if its number is needed. Existing SHA and CI run references remain valid historical evidence.

Require green `verify` on the final PR head before merge. The PR checks provide the final CI evidence, and Done takes effect on `main` when the PR merges. A separate acceptance PR or routine owner sign-off is unnecessary. Existing mandatory approvals, dependency checks and activation requirements still apply. Keep incomplete packages open and record what remains in the implementation PR. Never claim planned or skipped checks passed.

## Post-merge evidence

Owner decision, 2026-12-13: criteria that need evidence only available after merge (deploy, smoke or live checks, such as WS-AC-14-05, WS-AC-REL-01 and the WS-28 release criteria) are recorded in a documentation-only evidence PR after deployment. The implementation PR keeps the package In progress and lists the post-merge criteria still open. The evidence PR cites the run ids, marks the package Done in both ledgers and needs green `verify` like any other PR.

## First operational release providers

Owner decision, 2026-12-13: for the first operational release, the manual Codex handoff satisfies WS-25 (D-WS-60). DP-07 delivers unattended Claude Code and the manual Codex handoff. Unattended Codex stays disabled until its entitlement and billing are verified under the existing no-paid-execution policy; until then it is an open item, not a release blocker.

## Drawer close and browser Back

Owner decision, 2026-12-13 (G-120): WS-AC-09-04 "close restores" means Close and Escape return through browser history. Opening a record from the list adds one history entry; related records and Previous record replace it; Close and Escape go back one entry, so a later browser Back leaves the list as on any page and Forward reopens the last record. A drawer opened from a shared link has no entry of its own to return to, so Close there removes the record from the address without leaving the Workspace.

## Matrix revision 1: dashboard network adapter

Owner approval, 2026-12-13 (G-119), in this session's decision prompt "G-119: the D-WS-59 dashboard network adapter has no acceptance criterion or test. Fixing it means adding new ids to the digest-pinned matrices, which needs your approval. Approve that matrix revision?", answered "Approve": D-WS-59 (dedicated dashboard network adapter with equivalent mechanical enforcement) had no mapped acceptance or test. Revision 1 adds WS-AC-04-05 and WS-T-04-05 to WS-04, raising the reciprocal mappings from 182 to 183, and re-pins the validator digest (`scripts/check-workspace-traceability.mjs` keeps the original digest in a comment). This is reviewed change control, not a bypass of the preserved baseline: every earlier row is unchanged. The adapter is `docs/research/dashboard/app/src/network.ts`; ESLint and `tests/architecture/dashboard-network.test.ts` confine every request and the backend SDK to it, as EN-5 does for `src/platform/backend`.

## DP-02 closure

Owner decisions, 2026-12-14, in this session's decision prompts:

- "DP-02's open item 'private evidence on the deployed route' needs DP-03, but DP-03 needs DP-02 done, so they wait on each other. How do I resolve it?", answered "Move it to DP-03": private evidence on the deployed route moves from DP-02 to DP-03, so DP-02 can close.
- "No approved capability-group mapping exists, and WS-AC-07-02 calls capability groups 'optional'. How should DP-02 handle them?", answered "None approved: AC met by absence": no capability groups are approved; every record keeps its validated domain and capability stays unclassified (WS-T-07-02). A later mapping needs its own owner approval.

Agent reading, not an owner decision (open to owner correction): "history where available" in DP-02 is the related-record history of WS-AC-09 and WS-AC-09-02 (Previous record in the drawer). Private planning value history is DP-01 data that appears only on the private route; this reading places it with the private evidence that DP-03 now owns.

## DP-03 delivery

Owner decisions, 2026-12-14, relayed to the session that built DP-03:

- Execution plan "B: Batched": one branch, built in order WS-10, WS-11, WS-13, WS-14, tests per part, ledgers in one pass at the end.
- Deliver DP-03 as Partially done: build and test everything that needs no live activation; WS-AC-14-05 and the live and private-route evidence stay open. DP-03, WS-13 or WS-14 is never marked Done while any of its criteria is unproven; WS-10 and WS-11 may be Done only when every criterion is proven by a test. This supersedes "keeps the package In progress" in Post-merge evidence for DP-03.
- Private evidence on the deployed Workspace route stays with DP-03 and needs live activation (G-125).
- Browser E2E stays paused in CI (G-124): the DP-03 Playwright tests are written and run locally.

Owner decision, 2026-12-14, in this session's decision prompt (converts the earlier agent reading on the export):

- "WS-13 export is marked Done on the agent's reading that the export is built in the browser from the owner's own data and exports everything. The spec's export contract WS-C-13 takes 'selected keys, source SHA, format version'. How should WS-13 be handled?", answered "Add key selection, keep Done": the export lets the owner select which confirmed records to export, all selected by default, so the build matches WS-C-13's "selected keys"; the file carries only the selected records with the source SHA and format version. WS-C-13 stays a pure browser-side projection of the owner-authorized planning read (WS-C-04), with no new backend operation; this is now an owner decision, not an agent reading.

Agent reading, not an owner decision (open to owner correction): private notes are not exported: WS-AC-13-02 names rationale and governance metadata, and DP-03 asks for note privacy.

## DP-05 delivery

Owner decisions, 2026-12-14, relayed to the session that built DP-05:

- Asked: "DP-05 can't merge before DP-03 is Done (which needs the prod release), and its WS-20 webhooks need live activation and secrets. How do I start DP-05?" Answered: "WS-18 + WS-19 now, exception to merge": build and merge the explicit PT→WP mapping (WS-18) and the read-only verified-progress view (WS-19) from repository files, with no webhooks. WS-20 sync stays open until activation. DP-05 ends Partially done. This is an owner exception to the DP-05 prerequisite DP-03 and to "no merge before DP-03" in the [delivery restructure](delivery-restructure.md).
- Asked: "DP-05 is size L. Execution plan?" Answered: "B: Batched": one branch, WS-18 then WS-19, docs in one batched pass at the end.

Agent readings, not owner decisions (open to owner correction):

- The four mapping entries come from the one repository statement that names a PT and a WP as the same work (`docs/research/ritm-execution-traceability.md`, "PT-046 to WP-044, PT-047 and PT-048 to WP-046, PT-050 to WP-047"). That statement is itself a proposal to the owner (its Q16), so each entry carries `approval: pending`; mapping coverage counts them, and owner-approved mappings are shown as a separate measure (0). A WP named only in a task's Dependencies line is not a mapping (G-127).
- Sufficient evidence for a mapped task: its package's ledger row has a known status and evidence with a verifiable reference (pull request number, commit sha or CI run id). Verified completion: that row is Done with such a reference and the task's mapping is owner-approved; while a mapping is pending, the task's completion is unknown (independent review of PR #71). A ledger row marked Done without one is shown as "Done, unverified", never as Done.
- Milestone exit gates: a plan milestone is complete only when every task is verified and its exit-gate evidence exists; the repository holds no such evidence, so milestones are unknown or not complete (G-128).
- WS-19 stays Partially done although its criteria pass: the validator forbids Done before its dependency WS-14 (G-125).

Owner decisions, 2026-12-14, in this session's decision prompt (after PR #71 merged):

- Asked: "G-127: four proposed links between plan tasks and work packages are still pending: PT-046→WP-044, PT-047→WP-046, PT-048→WP-046, PT-050→WP-047 (from ritm-execution-traceability.md Q16). Until you approve them, these tasks count toward mapping coverage but never toward completion. Approve them?" Answered: "Approve all 4": each entry in `pt-wp-mapping.json` is `owner-approved`, dated 2026-12-14 (mapping revision 2).
- Asked: "G-128: no file records evidence that a plan milestone's exit criteria are met, so every milestone shows unknown or incomplete. Where should that evidence live?" Answered: "New milestone file": `milestone-evidence.json` next to the mapping, one entry per milestone with a verifiable reference for its exit criteria and for each quality gate the plan lists, and an approval.

Agent reading, not an owner decision (open to owner correction): like the mapping, a milestone entry feeds the progress view only once it is owner-approved; a pending entry is validated but ignored.

## DP-04 delivery

Owner decisions, 2026-12-14, recorded in `goals/workspace-next5.md` › Owner answers and relayed to the session that built WS-15:

- DP-04 gate: "owner exception, the same as DP-05, 'exception to merge'. Build and merge DP-04 although DP-03 is only Partially done (G-125). Criteria that need production, deployment or live activation stay open."
- WS-15: "an additive, forward-only migration is approved. It adds a saved-view table and its RPC in the private planning schema, owner-only RLS, with SQL tests. Live activation stays separate (G-117)."

WS-15 is built as `supabase/migrations/20261214090000_workspace_saved_views.sql` and stays Partially done: the browser half is written and not run (G-124), restore across devices on the deployed backend needs live activation (G-117), and WS-15 cannot be Done before WS-14 (G-125); together G-130.

Agent readings, not owner decisions (open to owner correction):

- "Its RPC" is one read and one command: `workspace_list_views` and `workspace_save_view` (create, replace and delete through one receipt-backed command), in the style of the planning read and mutate pair. No other backend operation is added.
- The owner's synchronized preferences (density) live in the same saved-view table as one `preferences` row per owner, next to the named views; no second table.
- Deleting a view marks it deleted: the executor deletes nothing from private planning tables (WS-T-SEC-01).
- Rows are scoped to the calling subject as well as the owner guard, so an owner bound later sees none of an earlier owner's views.
- "Columns" are optional row fields (type, domain, milestone, priority, readiness, effort) chosen in the toolbar and kept in the URL as `col`, the same way filters, sorts and groups are.
- Obsolete query fields (WS-AC-15-03): the server stores the query as sent with its query version; this client applies only the fields its version knows, lists every other field with its values and reason as not applied, and refuses to overwrite such a view in place, so nothing saved is dropped.

WS-16 owner decisions, 2026-12-14 (`goals/workspace-next5.md` › Owner answers): bulk "clear" sets priority to unassigned; bulk operations never touch outcome, notes, milestone, source fields or execution status (D-WS-30); no bulk approval, delete or mark done. No migration was approved for WS-16, and none is added.

WS-16 is built on the existing planning mutation and stays Partially done: the browser half is written and not run (G-124), bulk changes on the deployed backend need live activation (G-117), and WS-16 cannot be Done before WS-14 (G-125); together G-131.

WS-16 agent readings, not owner decisions (open to owner correction):

- A bulk change is N individual commands through `workspace_mutate_planning`, one fresh operation id and the record's read revision per record, sent one after another. There is no batch command, so there is no all-or-nothing: each record is confirmed, in conflict, failed or unconfirmed on its own (WS-AC-16-03).
- "Records the owner may edit" (WS-AC-16-01): records of the pinned source revision that do not wait on reconciliation and were not archived. Every other selected record is listed with its reason and not sent. The server still decides each command (owner guard, source and revision checks).
- A conflict is the server's `stale_revision`; its latest value is the priority from the planning read that follows the run. An uncertain answer (`unconfirmed`, or offline during the run) stays unconfirmed, and retry repeats the same operation id, base revision and patch, so the server's receipt replays rather than applying twice. `denied`, `stale_source`, `invalid_request` and `operation_conflict` are failed.
- Offline refuses before the first command; nothing is sent.
- "Hidden" (WS-AC-16-02) means a selected record the list does not show: excluded by the current filters or search, or a task inside its proposal's collapsed task group. The selection survives filter changes. Before applying, the owner sees the count of each kind, can list them, expand the collapsed groups or remove the hidden records, and the confirmation step repeats how many of the records to change are not visible.
- "Select all matching" replaces the selection with every record the current filters match, collapsed tasks included.
- Selected export (WS-AC-16-04) passes the selected keys that are server-confirmed and not waiting on reconciliation to the WS-13 export (`buildPlanningExport`, WS-C-13 "selected keys"); selected records without a confirmed record are counted as not exported.

WS-17 owner decisions, 2026-12-14 (`goals/workspace-next5.md` › Owner answers): four computed lanes, Ready, Blocked, Needs decision and Unknown; every item lists all of its blocker reasons; the dependency graph is hand-written SVG with typed hard, soft and conditional edges; no new dependency; dragging never changes status. Execution plan for this size L item (operating model §7.3): "B: Batched", one branch (`claude/ws-17-readiness-board`). No migration, SQL change or ADR was approved for WS-17, and none is added.

WS-17 owner decisions, 2026-12-14, in the WS-17 session's decision prompts (they convert two earlier agent readings):

- Asked: "a record goes to 'Needs decision' when every confirmed blocker is an unresolved decision; if any confirmed blocker is something else, it goes to 'Blocked'. A record with a decision blocker plus unknown reasons goes to 'Needs decision', and the unknown reasons stay on its card. Confirm this rule?" Answered: "Confirm". The lane rule is now an owner decision, not an agent reading.
- Asked: "No source supplies real readiness evidence today ... What should feed them?" Answered: "Repo ledgers at build time: use backlog statuses and register edges at data-build time, like the WS-19 progress view; only on records whose evidence is resolved."
- Asked: "Swap in the saved-views screenshot?" Answered: "Swap in saved views": the DP-04 UI evidence shows saved views, the board and the graph (`ui-evidence/dp-04/2026-12-14-5feec3b/`); the bulk-planning screenshot is no longer published.
- Asked: "A proposal whose scope says 'not selected' fails authorization. 55 proposals marked 'not in register' stay Unknown, although PO-010 counts them as not selected by the approved scope. Should they also fail?" Answered: "Stay Unknown": no source marks those records themselves as not selected, and PO-010 is a summary count, so failing them would be inferred.

Readiness evidence from repository files (`workspace/model/readiness-evidence.mjs`, built by `build-data.mjs` into `plan.json` › `readiness` at the snapshot revision, the same way as the WS-19 progress projection). A check becomes a verified pass or fail only where a repository source states it for that record, or through the owner-approved PT→WP mapping; nothing is inferred from shared ids or text (D-WS-17), and every value carries the paths that state it, shown on the card. The evidence is public repository data; no private planning data enters it. What the sources supply:

- Authorization: proposals (PF) only, from the proposal table's Scope cell (`docs/research/reps-feature-proposals.md`) checked against the approved scope manifest (`docs/flow-10/scope-manifest.json`). An entry that is wholly one register row ("in register") marked "selected", whose rows the manifest selects, passes (11); a cell that starts "not selected" fails (71), unless the manifest selects every row of a plain "not selected" entry (sources disagree: unknown; none today). Partly covered, mixed and not-in-register proposals (61) and every other kind stay unknown: no source states authorization for a task, decision or other record.
- Unresolved decisions: the 88 decision records (PA, PO and the scope gate) listed in the owner approval sheet's "Order of owner decisions" (`docs/research/ritm-execution-traceability.md` S32, "Proposals only. Nothing below is approved.") fail the check; no source records any of them as resolved. No source states that every decision of any other record is resolved, so that check stays unknown elsewhere.
- Hard and conditional prerequisites, by target: a queued decision is unresolved (fail, same source); a task with an owner-approved mapping is met when the WS-19 projection verifies its completion and unmet when its package's ledger row is not Done (`workspace/pt-wp-mapping.json`, `docs/backlog.md`; today PT-046, PT-047, PT-048 and PT-050 are unmet, their packages Partially done). Every other target (tasks without an approved mapping, proposals, early decisions, OD, OPEN and OA ids) stays unknown.
- Validated evidence mapping: the four tasks with an owner-approved mapping pass (`workspace/pt-wp-mapping.json`); an unmapped record stays unknown.
- Stop conditions: no repository source states them for any record, so the check is unknown everywhere and no record can be Ready from repository evidence today.
- The WS and DP ledgers (`workspace/backlog.md`, `workspace/delivery-backlog.md`) describe Workspace packages, which are not records of the plan snapshot, so they feed no readiness check.

On the full published dataset (1,151 records) the lanes move from Unknown 1,151 and 0 elsewhere to Ready 0, Blocked 72, Needs decision 396 and Unknown 683 (tasks: Ready 0, Blocked 1, Needs decision 245, Unknown 215). A caller's revision-matched evidence fills only checks the repository leaves unknown; it never overrides a repository value.

WS-17 is built and stays Partially done: the browser half is written and not run (G-124), stop conditions and most authorization, decision and mapping checks have no repository source, so no record is Ready, and WS-17 cannot be Done before WS-14 (G-125); together G-138.

WS-17 agent readings, not owner decisions (open to owner correction):

- Lanes reuse the WS-12 readiness result (`workspaceReadiness`): Ready and Unknown are its `ready` and `unknown` states, so unknown is never counted as ready; the Needs decision and Blocked split is the owner-confirmed rule above. A blocker is a decision when it is the "required decisions" check or a hard or conditional prerequisite whose register edge targets a decision or early-decision record (by target key, never by a text match).
- The board and graph are layouts of the same Workspace query (`layout=board`, `layout=graph`), not separate routes, so filters, search and quick views apply to them. A saved view keeps `layout`; the graph's centred record (`focus`) is navigation, like the drawer trail, and is not saved.
- The graph shows one record's direct neighbourhood: the records it depends on (its own hard, soft and conditional register edges) and the records whose edges point at it ("depended on by — may unblock, not guaranteed", FLOW 04). Part-of, milestone, affects and catalogue relationships are not dependencies. The same typed edge recorded in two register sources is drawn once and lists both sources in the edge table; on a card it is one reason that lists both register sources (review of PR #92: PT-001 showed "Reasons: 8", now 6).
- The board is read-only: no card is draggable and no key moves one; execution status is not shown or held anywhere on it (D-WS-23, D-WS-33).
- Each lane draws 25 cards at a time and each graph side 12 nodes until "Show all"; the lane count and the edge table are always complete.

## DP-06 delivery

Owner decisions, 2026-12-14, recorded in `goals/workspace-next5.md` › Owner answers and relayed to the session that built WS-21:

- WS-21: "build them as a pure, fixture-driven engine ... When an input is missing (WS-20 snapshot, provider entitlement, budget limit, lock), the result is a denial ('unknown denies', WS-AC-21-06). No dispatch, no provider call, no secrets, no live provisioning. Criteria that need live data stay open. This is the owner exception for the WS-20 and DP-05 dependencies." The relay adds current main sha and owner intent to the missing inputs that deny, and no network and no workflow.
- G-116 (ADR-023 and the security review before dispatch) still gates any real dispatch; the engine never dispatches.
- No migration was approved for WS-21. A server-side (SQL) eligibility function is not written; the criterion that needs one stays open.
- Execution plan for this size L item (operating model §7.3): "B: Batched", sequential, one branch (`claude/ws-21-readiness-engine`).

WS-21 is built as `workspace/model/dispatch-eligibility.ts` and stays Partially done: none of its live inputs exists, so nothing is allowed; the server eligibility of WS-T-OPS-02 and the integration level of the WS-21 tests need a server check no approved migration provides; and WS-21 cannot be Done before WS-20; together G-139.

WS-21 agent readings, not owner decisions (open to owner correction):

- Placement: next to the repository evidence models it consumes (WS-17 readiness, WS-18 mapping, WS-19 ledger records), not in the browser bundle (`app/src`), because the decision is for a trusted server-side caller (WS-C-06 preview_execution, WS-C-07 start_execution). It is erasable TypeScript, so Node and a later server can load it without a build step. It adds a TypeScript type only; no physical contract, table, function or RPC.
- The request carries the operation id, package key, provider and base sha, and the WS-C-07 bindings (preview digest, budget policy id, plan reference), and nothing else; a client-side readiness, lane or Ready flag is never an input, so it cannot override the evaluation (WS-AC-OPS-02).
- Checks, each a verified pass, a fail or unknown with the sources that state it; any fail or unknown denies, and every reason is reported in check order, then by id: request shape; revision (the base sha and the evidence revision equal live main, `stale_revision` and `stale_source` as in the WS-C-07 error union); package (a WP or WS id in its manifest; PF, PT, PA, PO, ED and PRK records are research items and name the package of an owner-approved WS-18 mapping; any other id is not canonical); status (a package whose own ledger row is Done is not run again, Blocked fails, a status other than Not started, In progress or Partially done is unknown); authorization (a WP the approved scope manifest selects; a WS needs a separate authorization, for which no repository source exists, so it is unknown); blockers (the scope manifest's blocker map: listed blockers fail, its unblocked packages pass, others unknown); dependencies (each Done with a verifiable reference in the WS-19 ledger records; Done without one is unknown); acceptance (the package names acceptance and test ids, each defined in its register; a package naming none fails, 33 product packages today); owner intent (one receipt for the operation naming the same package, provider and base, bound to the request's preview digest, budget policy id and plan reference, not consumed and not expired; an absent binding, flag or expiry is unknown); owner identity (the receipt's subject is the bound owner subject, D-WS-58); entitlement (the provider is configured and its entitlement verified); budget (an approved policy covering the provider, a run's cap left, not expired, the policy the request names; the engine compares amounts and holds none and no unit, D-WS-53, D-WS-65; a policy without an expiry does not expire); lock (the single global lock is free, D-WS-64); approvals (the required gates WS-AC-00-03 and WS-AC-00-04 listed and passed, and every listed gate passed, G-116; an empty list is unknown). Every evidence field is shape-checked at run time: a malformed one is unknown (`invalid_evidence`) and any exception is a typed deny (`evaluation_failed`), never an allow (review of PR #100).
- Reused, not duplicated: the WS-19 ledger statuses and ledger records (`model/progress.mjs`, through `plan.json` › `progress`), the WS-18 mapping path and its owner-approved entries, and the WS-17 evidence revision (`plan.json` › `readiness.revision`). WS-12 readiness is not an input; the tests use it to show a client Ready changes nothing.
- Branch conflicts, accepted ADR references and next-ready selection (spec Execution-ready contract) are not checked: no repository source states them per package, and they are listed open in G-139. Agent reading, not an owner decision: they may belong with the publisher (WS-C-12) and WS-22 rather than WS-21.
- On the full published dataset every one of the 66 product and 29 Workspace packages and every plan record is denied; with the live inputs and the required gates filled by passing fixtures, 6 product packages (WP-022, WP-044, WP-046, WP-048, WP-060, WP-061; recomputed on the tree of the review fixes, unchanged from 8836194, and pinned in the test) would be allowed.

WS-22 is built by the same owner exception ("WS-21 and WS-22: build them as a pure, fixture-driven engine and compiler"; a missing input is a denial; no dispatch, provider call, secrets or live provisioning; no migration, no new dependency) as `workspace/model/context-compiler.ts` (PR #105) and stays Partially done: no repository source states the applicable skills, allowed paths, stop conditions or forbidden actions per package and no loader reads them from pinned main, so a live compile denies; the manual handoff preview and copy, the owner-confirmed external reference and the contract level stay open; together G-140.

WS-22 agent readings, not owner decisions (open to owner correction):

- Input: the WS-21 request and the evidence to evaluate it on are required; the compiler runs the WS-21 engine itself and needs an allow for the same package key and base sha. A decision handed in is never read, so a hand-built allow cannot authorize a context (review of PR #105). Every list it places in the manifest comes from the input with its sources; it states no repository fact of its own.
- Manifest, version 1: source sha, package (id, sorted acceptance and test ids, sources), authorization (engine WS-21, package, base sha, the checks' sources), allowed paths and skills (sorted, repeats dropped), stop conditions and forbidden actions (input order kept: the order is content; exact repeats dropped), untrusted data under a fixed policy, and `sha256:` over the canonical JSON (keys sorted at every depth; a value JSON would change or drop, such as `undefined`, a Map or -0, throws) of all other fields, computed with `node:crypto` as `model/normalize.mjs` already does. Spec fields not in the acceptance (required checks, ADRs, branch naming, output contract, dependency conditions) are not built (G-140).
- Exclusion: a value in any field that enters the manifest and matches a secret shape on the pattern list refuses the whole context (`secret_detected` with the field, never the value) rather than redacting it. The list follows `scripts/scan-secrets.mjs` and adds common provider token shapes (Google, Stripe, npm, Slack, `sk-`), credential assignments and upper-case `*_KEY`, `*_TOKEN`, `*_PASSWORD` or `*SECRET*` names assigned a value; a bare name such as `PRIMARY_KEY` is not refused. It is a pattern list, not exhaustive (G-140). An allowed path must be repository-relative, start with a literal segment (a leading wildcard would cover secret stores) and never be a secret store (`.env*`, key and certificate files, `id_*` keys, `credentials*`, `.npmrc`, `.netrc`, `.pgpass`).
- Untrusted text is kept verbatim as data, except control, zero-width, line-separator and bidirectional override characters, which are removed; it never changes a skill, path, rule or the handoff instructions. List entries and source labels must be one plain line: such characters there are refused, not removed. In the handoff text, untrusted text appears only inside the manifest JSON, with `<`, `>`, backticks and the block markers escaped.
- Handoff: `renderHandoff` re-checks the full manifest shape (version, sha, package id, every list and entry, the fixed policy, no extra field) and the digest, so a forged manifest with a recomputed digest is refused before any field is written into the text; it gives text only when the source sha equals the live main sha it is given; a stale or unknown sha gives no text (rather than a stale-marked one). The text is English: it is for an agent, not the Romanian product UI.

WS-23 is built by the same owner exception (`goals/workspace-next5.md` › Owner answers: WS-23 as pure logic like WS-21 and WS-22; an additive, forward-only migration approved for owner intent receipts, the unique active package lock, lease and fence records and owner-only RLS, with SQL tests; an exception to G-116 for this build only: no dispatch, workflow trigger, provider call, secret or scheduled start) as `workspace/model/execution-orchestrator.ts` and `supabase/migrations/20261214140000_workspace_execution_control.sql` (PR #118), and stays Partially done: nothing real is dispatched, so the criteria that need a real dispatch or provider stay open (G-142). ADR-023 and the security review (G-116) still gate any real dispatch.

WS-23 agent readings, not owner decisions (open to owner correction):

- A "start" is a state transition on a value or a row (`starting`, fence 1, receipt consumed); no function calls out, and the model imports only the WS-21 engine. The orchestrator state, not the caller, supplies the owner intents and the global lock to the WS-21 engine, so a caller cannot claim a free lock or an unused receipt; the engine's other evidence is the caller's.
- Lock: every status other than succeeded, failed and cancelled holds the single global lock (starting, ambiguous, running, cancel pending), on any provider and for any package; in the database a unique partial index with a constant key enforces it, so a second active row fails whoever writes it. A refused start does not consume its receipt.
- Idempotency: a repeated operation id returns the run it made; the same id with a different request is `operation_conflict`; a receipt recorded again does not re-open a consumed one.
- Ambiguous acknowledgement: only a reconciliation event (`reconciled_running`, `reconciled_not_started`) resolves it; until then it holds the lock and `retryRun` returns `reconcile_required`.
- Fence and lease: a new lease or a retry takes the next fence; a lower fence is a delayed callback (`stale_fence`), a higher one was never issued (`invalid_fence`), an expired lease is `lease_expired`. The lease length (30 to 3600 seconds in the database) and the attempt bound are approved limits the caller passes; their values are an owner decision, open (G-142).
- Cancellation: `cancel_requested` leaves the run `cancel_pending` and the lock held; only `cancel_confirmed` yields `cancelled`; a run that ends on its own while cancel is pending is recorded as succeeded or failed.
- Retry: only a failed run, bounded by the approved attempt limit, with the operation's own receipt revalidated (still bound and unexpired) by the WS-21 engine on fresh evidence; one receipt covers the first start and its bounded retries, and a retry does not consume it again; the retry reuses the run record with the next fence. The database has no retry RPC and does not re-run WS-21 eligibility (G-142).
- Sync, snapshot, schedule and webhook triggers never start a run: `startRun` accepts only the explicit `owner_start` trigger, and there is no run event for a sync.
- State integrity: a state with more than one active run, a repeated run or operation id, or a receipt and run out of step is `invalid_state`; the database unique index is the final guard. Times must be strict ISO 8601 with `Z` or a numeric offset, and the lease range mirrors the database (30 to 3600 seconds).
- Database limits, open (G-142): a claim replay is keyed on the operation id only (a retry with another run id or lease length gets the old run, not `operation_conflict`); a late event on a closed run with an expired lease gets `lease_expired` rather than `invalid_transition`; fence monotonicity is enforced through the RPCs only, not by a trigger on a direct update; a receipt's expiry has no upper bound; there is no lease heartbeat or extension, the new lease holder's fence must reach the reconciler or provider callbacks get `stale_fence`, and there is no operator unlock; `workspace_apply_execution_event` has no event id, so a re-sent event is `invalid_transition`, not a replay.

WS-20 is built by owner decision 2026-12-14 (`goals/workspace-next5.md` › Owner answers: logic only, with an additive, forward-only migration approved for source snapshots, webhook receipts, sync attempts and the current pointer, owner-only access and SQL tests; no live webhook, GitHub App, real secret or deployed function) as `workspace/model/repository-sync.ts` and `supabase/migrations/20261215090000_workspace_repository_sync.sql` (PR #124), and stays Partially done: the live criteria stay open in G-129.

WS-20 agent readings, not owner decisions (open to owner correction):

- Secret: the model takes the signing secret as a parameter and never reads an environment variable or file; a secret shorter than 32 bytes (`MIN_SECRET_LENGTH`, the HMAC-SHA256 output size, RFC 2104 §3) is `secret_weak`, and the exact minimum is an owner decision, open (G-129); the tests assemble a clearly fake value in the test. No database column holds a secret, token or signature, and the signature is checked before any RPC is called, outside the database.
- Allowlist and events: only `push` events to `refs/heads/main` of an exactly matching `owner/name` repository are accepted; an empty or missing allowlist denies; the signature is checked over the raw body before the body is parsed.
- Ordering rule: the pointer version is `(epoch, sequence)`; the caller supplies the sequence (first-parent depth of the sha on main) and the relation of the candidate to the current pointer sha (same, ancestor, descendant, diverged) from verified history, never from arrival order. Duplicate and older never move the pointer; a diverged head (force push) is `reconcile_required` and moves only through an explicit approved reconcile into a new epoch. Out-of-order delivery therefore ends on the newest snapshot in every order (tested over all 120 orders of five commits). That test derives `relation` from the same sequence the model orders by, so it proves the model correct given truthful caller facts; it is not an independent ancestry check, which needs the live repository (G-129). A push with `forced: true` claimed as a descendant is treated as diverged and needs reconciliation; a deleted or created branch (all-zero sha) is refused.
- Snapshot: keyed by the exact 40-hex sha, holds only the public projection and its sha-256 digest, is never replaced (a different digest under a stored sha is `snapshot_immutable`). The public item allowlist is `id`, `title`, `status` and `phase`; an item is kept only when it says `visibility: 'public'` exactly (no marker, another value, another key case or a `private` or `confidential` flag drops the whole item) and any other field is stripped, reported by name only; one snapshot holds at most 5000 items (`MAX_ITEMS`, an agent reading). The allowlist is an agent reading: the owner should confirm which fields may be public.
- Stale: freshness is the age since the pointer was last verified (a repair or delivery that confirms the same sha refreshes it); the stale-after threshold is required input with no default, an owner decision open in G-129. A `now` before the last verification is an error, not a clamped zero.
- Repository: the model pins the tracked repository in its state at the first snapshot (which must come from an allowlisted repository) and `processDelivery`, `repairSync` and `ingestSnapshot` deny a repository that is not on the given allowlist or differs from the pinned one. The database does not bind a repository (no repository column on the pointer): the model does, so a caller that bypasses the model could store a snapshot of another repository; the attempt rows also have no repository column, so an attempt id can be replayed across repositories in the database (G-129).
- Time and ids: a `now` before the pointer's last verification is `clock_before_verification` on every pointer path; an attempt id reused for another head, repository or kind is `attempt_id_in_use`; a calendar date that does not exist is not a time. The webhook body is verified as raw bytes (a string is read as its UTF-8 bytes); a signature must be lowercase hex. "All or nothing" means pure functions that return a new state or a failure, not a transaction test; the SQL tests do not exercise concurrency or locking (only `prosrc` checks of the advisory and row locks).
- Repair: the periodic repair takes the main head it was given and applies it like a delivery, so a lost delivery is recovered by the next repair; a crash between a receipt and its snapshot is also recovered by repair, not by replay (the receipt has no outcome column).
- Database limits, open (G-129): the database cannot read the repository, so it trusts the owner caller's `p_relation` and `p_sequence` (the owner-only guard and the monotone trigger bound the harm: the version never decreases); the pointer is one row for the one owner and does not carry a repository (one allowlisted repository is assumed); snapshots cannot be deleted by any role (no retention or erasure path); there is no read RPC or service-only caller, so nothing reads the tables yet; a reconciliation records the new epoch but not who approved it beyond the owner subject; attempts are not linked to receipts; reconcile can target any stored snapshot and sequence, is not gated on an earlier `reconcile_required`, and a retry of a successful reconcile returns `invalid_request` rather than a replay; the model's `approvedBy` is free text and the model's reconcile can move the pointer to any stored snapshot (a rollback power for the owner by design, to be confirmed).

## Active delivery packages

The [delivery manifest](delivery-packages.json) and [delivery ledger](delivery-backlog.md) govern scheduling. The original WS manifest, matrices and ledger preserve requirements and evidence. Use DP IDs for delivery and retain the original WS references in each implementation PR. Legacy WS IDs are closed to standalone execution.

Complete each delivery package in one implementation PR with tests and updates to both ledgers. Apply the same-PR acceptance rule and final-head CI gate above. Begin DP-01 and DP-02 after registration merges, subject to their own architecture and authorization requirements.
