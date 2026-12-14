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

WS-17 is built and stays Partially done: the browser half is written and not run (G-124), no source supplies real readiness evidence yet, so every record is Unknown on both routes, and WS-17 cannot be Done before WS-14 (G-125); together G-132.

WS-17 agent readings, not owner decisions (open to owner correction):

- Lanes reuse the WS-12 readiness result (`workspaceReadiness`) unchanged: Ready and Unknown are its `ready` and `unknown` states, so unknown is never counted as ready. A WS-12 `blocked` record is Needs decision when every verified blocker is an unresolved decision, and Blocked when at least one verified blocker is something else. A blocker is a decision when it is the "required decisions" check or a hard or conditional prerequisite whose register edge targets a decision or early-decision record (by target key, never by a text match).
- An item with a verified decision blocker and other unknown reasons is Needs decision; its unknown reasons stay on the card.
- The board and graph are layouts of the same Workspace query (`layout=board`, `layout=graph`), not separate routes, so filters, search and quick views apply to them. A saved view keeps `layout`; the graph's centred record (`focus`) is navigation, like the drawer trail, and is not saved.
- The graph shows one record's direct neighbourhood: the records it depends on (its own hard, soft and conditional register edges) and the records whose edges point at it ("depended on by — may unblock, not guaranteed", FLOW 04). Part-of, milestone, affects and catalogue relationships are not dependencies. The same typed edge recorded in two register sources is drawn once and lists both sources in the edge table; the card keeps the WS-12 reasons as they are, so such an edge appears twice there.
- The board is read-only: no card is draggable and no key moves one; execution status is not shown or held anywhere on it (D-WS-23, D-WS-33).
- Each lane draws 25 cards at a time and each graph side 12 nodes until "Show all"; the lane count and the edge table are always complete.

## Active delivery packages

The [delivery manifest](delivery-packages.json) and [delivery ledger](delivery-backlog.md) govern scheduling. The original WS manifest, matrices and ledger preserve requirements and evidence. Use DP IDs for delivery and retain the original WS references in each implementation PR. Legacy WS IDs are closed to standalone execution.

Complete each delivery package in one implementation PR with tests and updates to both ledgers. Apply the same-PR acceptance rule and final-head CI gate above. Begin DP-01 and DP-02 after registration merges, subject to their own architecture and authorization requirements.
