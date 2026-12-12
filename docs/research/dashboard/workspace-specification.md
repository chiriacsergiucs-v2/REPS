# Ritm Workspace — consolidated planning baseline and WS-00 preparation

Status: PROPOSED architecture; owner accepted product decisions in FLOW 02–07, including independent internal release. Not authorized for implementation or merge. Source revision `ac31e4f69e69ba0515c6acf19eeb0f9866d03342` (main identical at preparation). Prepared 2026-12-12. This document consolidates the conversation's design specification; it is not a replacement for the frozen product baseline. No code, schema, deployment or existing authoritative ledger changes in this draft.

## FLOW 01 — evidence and limitations

Existing public research dashboard at /RitM/dashboard/plan/ has six sections (Home, Competitors, Proposals, Roadmap, Decisions, Trust), React 19/Vite, hash routing, RO/EN labels, Observatory dark/light, generated plan.json and lazy research.json. Existing exporter reads research, proposals, implementation plan, traceability, raw features and goal state. CI run 48956484048 at source revision: eight jobs successful, 297 unit tests including six dashboard data tests, plan build passed (job 150575626564). JS 311.43 kB/93.15 gzip; CSS 15.12/3.90; HTML .79/.40; total 327.34/97.45 excluding JSON. Counts: 7 apps, 318 RAW, 96 CAT, 143 PF, 461 PT, 175 hard and 359 soft edges, 15 ED, 22 PA, 65 PO, 20 PRK, 10 PM, 604 approval sheet item rows, 88 decision queue rows; effort sums 5052 PF and 5046 PT, relative not time. Counts are revision-specific, not constants. 27 selected F and 66 WP are separate authoritative scope population. Source audit bounded: live rendering, exhaustive research/skill inspection and full accessibility unverified; owner accepted this limitation. Existing queue uses order:n storage keys with no saved revision; browser-only decisions, narrow search, single-value filters, no unified work list, no authoritative proposed-task progress, no canonical epics. Preserve public research and existing pages. No historical CI establishes new functionality.

## FLOW 02 — information architecture

One additional Workspace (Spațiu de lucru) route. List-first with collapsible domain epic navigation, optional validated capability subgroups, PF parent of PT, cross-epic milestones, decision/risk links rather than duplicated records. Types: all, decisions, tasks, ED early decisions, proposals, risks. D-WS-02 remains unresolved: do not infer early tasks, rare or recurring tasks. Distinguish item type, outcome, scope, readiness, implementation status, priority, effort, timing. Quick views are queries, not separate routes. Domain categories are research classifications, not new product domain boundaries. No new sprint/initiative/assignee/deadline semantics. Desktop sidebar and contextual drawer; mobile sheets and compact list. Existing detail routes accessible.

## FLOW 03 — data and authority

Typed discriminated union Proposal/Task/Decision/EarlyDecision/Risk, stable namespaced source key, title, source description, provenance path+source ID+revision+fingerprint, epic/milestone IDs, typed relationships, VERIFY flags. PM, CAT, RAW, F, WP, tests and queue projection are linked supporting records. PF→PT one-to-many; PM→PF one-to-many, PT inherits PM; PA/PO/ED may affect many items; F→WP many-to-many; PT→WP requires explicit validated mapping. Hard/soft/conditional edges distinct, no inferred blockers from mere text matches. Queue order is presentation not identity; scope-wide decision gets explicit stable key. Source fields read-only: title, descriptions, scope class (selected/mixed/nearest selected/not selected/not in register), register IDs, implemented text, effort 1–100 or unknown, ADR requirement, layer, dependencies, tests, gates, acceptance fields, milestone. Preserve raw provenance, conditional markers, missing fields. No duplicate research records in backend. Unknown is not false/zero/not started. Material fingerprint change requires reconciliation; removed items archive planning state; never reuse IDs for new meanings. PF/PT/PA/PO/ED/PRK IDs provisional, distinct from product-governed identifiers. Queue overlaps decision entities: do not sum counts indiscriminately.

Backend holds private planning priority, outcome, rationale, notes, saved views, revision history. Repository owns approved scope, accepted ADRs, ledger status, implementation evidence. Outcome undecided/approve/defer/reject/discuss; persistence unsaved/saving/confirmed/conflict/failed/unconfirmed; governance draft/owner-confirmed/repository-recorded/superseded. Export only, no automatic GitHub mutation. Planning confirmation never changes product authorization. Business priority critical/high/medium/low/unassigned, no default assigned; dependency order independent. Readiness: authorization, unresolved decisions, hard prerequisites, validated evidence mapping and stop conditions; report all reasons, unknown when insufficient. Ledger statuses Not started/In progress/Partially done/Blocked/Done only with evidence. Related F/WP or common T IDs do not prove PT completion.

Metrics: confirmed recorded outcomes / eligible decision records; repository-confirmed / applicable decisions; validated mappings / proposed tasks; sufficient evidence / mapped tasks; verified completed tasks / all proposed tasks (lower bound, not actual completion rate); unknown status separate from unmapped. Zero denominator N/A. Defer/discuss not automatically resolved. PM complete only with authorized requirements and exit criteria/gates satisfied. Relative effort never hours or weighted completion without justification.

## FLOW 04 — interaction design

Default list, type switch, quick views (all, decisions, tasks, ED, proposals, needs approval, blocked, within/outside scope, high priority, high decision impact, recently updated, risks). List, milestones MVP; readiness board and graph next; execution Kanban read-only conditional. Global filters type/epic/capability/milestone/scope/priority/readiness/outcome/governance/VERIFY; advanced effort, layer, ADR, register, dependencies, affected items, evidence. OR within, AND across; unknown filterable; incompatible filters visibly suspended on type switch. URL state; chips/count/reset; grouping primary + secondary, stable multi-sort with unknown last; decision default source order then impact then ID, task default dependency order then milestone then ID. Search source IDs/title/indexed content. Expanding sidebar not selecting; collapse groups; related-item drawer stack, close restores focus/scroll; deep links and original pages. Decision journey inspect alternatives/evidence/impact, record draft + rationale, confirm server save, export, reconcile through repository, refresh evidence. Show potential unblocking not guaranteed readiness. Bulk priority/clear/export only after MVP; hidden selection disclosed, individual conflicts; no bulk approval, move source milestone, delete source or mark done. Saved views versioned filters/sorts/groups/columns/density/preferences backend (WS-15). Backend unavailable: public read-only; offline refuses authoritative save; uncertain retry same operation; conflict explicit latest value; expired auth reauthenticate; revocation denied; source change reconcile. No silent success.

## FLOW 05 — visual specification

Existing theme.css runtime tokens: dark ground #070b14, panel rgba(13,21,34,.85), raised #121c2b, line #1c2a3e, text #e6edf7, muted #8a9bb4, accent #38e0ff, warn #ffb347, pass #6ee7b7; light ground #f4f6fa, panel rgba(255,255,255,.86), raised #e8edf5, line #d3dbe8, text #121a28, muted #5b6b85, accent #0a7fa3, warn #8a4b00, pass #0f6a46. Reuse actual runtime tokens, no second theme. Inter/system body, mono IDs, heading 28–32, section 18–20, issue 14, metadata 12–13, target ≥44px, radii 12/8, spacing 4/8/12/16/24. Desktop sidebar 224px, compact 190px, drawer 460px, desktop padding 24 mobile 16. 1440 full list/optional master-detail; 1280 full columns/overlay; 1024 reduced columns; 768 collapsible nav; 390 stacked rows/full width drawer; 320 reflow. Compact/comfortable density, long titles wrap, visible focus, semantic controls, keyboard, screen reader updates, reduced motion; drawer 210ms enter/150ms exit optional opacity/transform. Loading/empty/offline/conflict/auth/source change/saved states. No decorative marketing effects or animation framework. Components: shell/header/summary/sidebar/type/view/filter toolbar+sheet/sort builder/list/group/row/drawer/decision editor/priority/notes/evidence/sync/conflict/saved view selector. Reuse Table, useSort, existing chips, links, search, DecideBar extracted. Prototype was standalone HTML seven illustrative records, reported Chromium smoke at five widths; not production code, full dataset or backend proof. Prototype file not included in this branch; specification above is authoritative design handoff. Apply repository feature/review skills, composition-patterns, react-best-practices, web-design-guidelines, writing-guidelines, taste-skill only applicable dashboard guidance, react-view-transitions if actual transition specified; no generic marketing scenes or Next.js guidance.

## Accepted decision register

Decision IDs are workspace-local, not repository-governed D IDs. D-WS-02 intentionally open. D-WS-16 revised from local to backend; D-WS-19/20/21 and 56 explicitly selected by owner. Other reversible choices accepted with respective flow. No authorization to implement from this register alone.

| ID | Resolution |
| --- | --- |
| D-WS-01 | Domain epics, optional validated capability groups, PF→PT hierarchy |
| D-WS-02 | OPEN: meaning of rarly to do; ED only until owner resolves |
| D-WS-03 | Workspace / Spațiu de lucru |
| D-WS-04 | Collapsible epic sidebar |
| D-WS-05 | Sortable issue list |
| D-WS-06 | Contextual detail drawer |
| D-WS-07 | Independent cross-epic milestones |
| D-WS-08 | OR within filter dimensions, AND across |
| D-WS-09 | URL query state |
| D-WS-10 | Mobile compact list and navigation/filter sheets |
| D-WS-11 | Derived work-item model |
| D-WS-12 | Reuse dashboard components and tokens |
| D-WS-13 | Preserve RO/EN and dark/light |
| D-WS-14 | Explicit unknown values |
| D-WS-15 | Kanban secondary and conditional on verified status |
| D-WS-16 | Shared synchronized backend (supersedes browser-local) |
| D-WS-17 | Implementation progress exclusively repository evidence |
| D-WS-18 | Manual business priority independent of dependency order |
| D-WS-19 | Existing Supabase projects, isolated planning schema |
| D-WS-20 | Owner only, no team administration |
| D-WS-21 | Export for controlled repository reconciliation; no automatic PR |
| D-WS-22 | List-first workspace |
| D-WS-23 | Derived readiness board; no editable execution Kanban |
| D-WS-24 | Quick views are reusable queries |
| D-WS-25 | Saved views synchronized, after MVP |
| D-WS-26 | Detail drawer with related-item stack |
| D-WS-27 | Maximum two grouping levels initially |
| D-WS-28 | Stable multi-sort, unknown last |
| D-WS-29 | Preserve compatible filters; suspend incompatible visibly |
| D-WS-30 | Bulk mutations limited to planning metadata |
| D-WS-31 | Server-confirmed saves and explicit conflicts |
| D-WS-32 | Owner-only authenticated controls |
| D-WS-33 | No manual execution status transitions |
| D-WS-34 | Public research usable during backend failure |
| D-WS-35 | Observatory visual identity |
| D-WS-36 | Reuse light/dark runtime tokens |
| D-WS-37 | Backlog-first with contextual inspection |
| D-WS-38 | Responsive sidebar/drawer dimensions |
| D-WS-39 | Minimum 44px interactive targets |
| D-WS-40 | Compact and comfortable density |
| D-WS-41 | No decorative animation framework |
| D-WS-42 | Explicit loading/empty/offline/conflict states |
| D-WS-43 | Original identifiers and evidence navigation |
| D-WS-44 | Five viewport widths plus QG reflow |
| D-WS-45 | Independently verified vertical slices |
| D-WS-46 | Separate workspace delivery milestones |
| D-WS-47 | Secure foundation before authenticated integration |
| D-WS-48 | Prefer existing dependencies |
| D-WS-49 | One explicit owner binding per environment |
| D-WS-50 | UI may use typed contract-compatible fixtures |
| D-WS-51 | Provisional package identifiers pending formal allocation |
| D-WS-52 | Evidence mapping independent of UI |
| D-WS-53 | No invented performance budgets |
| D-WS-54 | Forward-compatible additive persistence |
| D-WS-55 | Package tests, review and rollback evidence |
| D-WS-56 | Independent internal release; frozen V1 unchanged |

## FLOW 06 — work-package register and test mappings

Provisional IDs WS-00..19; WSM-01 foundation 00–05; WSM-02 MVP 06–14; WSM-03 productivity 15–17; WSM-04 evidence 18–19. 20 total, MVP 15. 7 L and 13 M; not schedule or approved sizes. Each package includes acceptance and proposed test identity below; these are workspace-local candidate mappings, NOT formal repository AC/T/WP allocation. Existing product validators bind AC to F and packages to eligible features; adding new entries would affect frozen inputs. Formal allocation requires approval of independent-release governance and validator scope. No bypass or weakening. Each test must be specified at its level, failing first where applicable; package-specific tests then full CI.

| Package | Deliverable | Dependencies | Size | Candidate acceptance / test mapping | Test level |
| --- | --- | --- | --- | --- | --- |
| WS-00 | Architecture approval and impact assessment | None | M | WS-AC-00 → WS-T-00: C4 approval; separate scope disposition; formal traceability and environment readiness | document review |
| WS-01 | Source normalization and stable identities | WS-00 | M | WS-AC-01 → WS-T-01: Every source entity traceable; queue reorder preserves stable identity; conditional edges and VERIFY retained | unit + UI |
| WS-02 | Owner authentication and authorization | WS-00 | L | WS-AC-02 → WS-T-02: Anonymous and non-owner direct API denied; owner has no additional journal access | SQL + integration |
| WS-03 | Planning schema and command contracts | WS-01, WS-02 | L | WS-AC-03 → WS-T-03: Additive schema, transactional history, operation receipts and revision checks | SQL + integration |
| WS-04 | Planning repository and synchronization | WS-03 | L | WS-AC-04 → WS-T-04: Typed server-confirmed saves, stale conflict, retry same operation, focus refresh | unit + integration + browser |
| WS-05 | Legacy decision migration | WS-04 | M | WS-AC-05 → WS-T-05: Preview, preserve source data, quarantine ambiguous order keys, explicit import, idempotent retry; one store for both pages | unit + integration + browser |
| WS-06 | Workspace shell and responsive navigation | WS-01 | M | WS-AC-06 → WS-T-06: Seventh route, six preserved pages, RO/EN, dark/light, responsive shell | unit + UI |
| WS-07 | Unified issue list and epic hierarchy | WS-06 | M | WS-AC-07 → WS-T-07: Unique counts, domain groups, optional mapped capabilities, PF→PT expansion, unclassified records | unit + UI |
| WS-08 | Search, filtering and sorting | WS-07 | M | WS-AC-08 → WS-T-08: Multi-value filters, URL restoration, stable multi-sort, visible suspended filters, reset and counts | unit + UI |
| WS-09 | Contextual detail and traceability | WS-07 | M | WS-AC-09 → WS-T-09: Drawer, related-item history, source links, full fields, restore focus and list context | unit + UI |
| WS-10 | Decision inbox and synchronized editing | WS-05, WS-08, WS-09 | M | WS-AC-10 → WS-T-10: Ordered decisions, four draft outcomes, rationale, confirmed save distinct from authorization | unit + integration + browser |
| WS-11 | Business priorities and planning notes | WS-04, WS-09 | M | WS-AC-11 → WS-T-11: Independent priority and notes, synchronization, no execution-state mutation | unit + integration + browser |
| WS-12 | Milestones, dependencies and readiness | WS-01, WS-08, WS-09 | M | WS-AC-12 → WS-T-12: Ten source milestones, hard/soft/conditional distinction, all blocker reasons, unknown if no evidence | unit + UI |
| WS-13 | Revision-pinned decision export | WS-10, WS-11 | M | WS-AC-13 → WS-T-13: Stable keys, source revision, rationale and governance metadata; no GitHub write | unit + integration + browser |
| WS-14 | MVP integration and release verification | WS-12, WS-13 | L | WS-AC-14 → WS-T-14: Full dataset, all owner journeys, six-page and app regression, exact CI and deployment evidence | unit + integration + browser |
| WS-15 | Saved views and synchronized preferences | WS-14 | M | WS-AC-15 → WS-T-15: Versioned filters, grouping, sorts, columns and density restored across devices | unit + integration + browser |
| WS-16 | Bulk planning operations | WS-14 | M | WS-AC-16 → WS-T-16: Priority updates only, disclose hidden selections, per-record conflicts, selected export | unit + integration + browser |
| WS-17 | Readiness board and dependency explorer | WS-14 | L | WS-AC-17 → WS-T-17: Computed lanes, all blocker reasons, typed graph edges; no drag to change execution status | unit + UI |
| WS-18 | Validated execution evidence mapping | WS-00, WS-01 | L | WS-AC-18 → WS-T-18: Explicit PT→WP mapping and provenance, never infer from shared F/T references | unit + UI |
| WS-19 | Verified progress and implementation views | WS-14, WS-18 | L | WS-AC-19 → WS-T-19: Separate mapping/evidence/verified completion; milestone exit gates; read-only implementation Kanban | unit + UI |

Dependency register authoritative, not earlier incomplete graph. WS-18 can proceed after 00/01 in parallel. UI 06–09 after normalization can use typed fixtures, not production authority. Backend 02→03→04→05; integrate both tracks before release. WS-14 gate requires WS-12 and 13 and their transitive deps. No invented durations. Relative value: all foundation/MVP packages very high except priorities/notes high; saved views and readiness explorer high, bulk medium; evidence mapping very high, execution views high. Security mandatory not ranked against usability. For size L compare sequential/batched/parallel cost/benefit per operating model §7.3; normal mode owner choice when required. Reuse existing dependencies, no new framework.

### Cross-cutting acceptance matrix (candidate)

| Requirement | Candidate test | Expected result |
| --- | --- | --- |
| WS-AC-SEC-01 | WS-T-SEC-01 SQL direct API | Anonymous/nonowner cannot read private planning data or mutate; owner only, no journal privilege expansion |
| WS-AC-SEC-02 | WS-T-SEC-02 SQL regression | Existing four-state journal authorization and API allowlist remain correct; planning schema coverage included |
| WS-AC-CMD-01 | WS-T-CMD-01 integration | Same op+payload returns same result; different payload conflict; stale revision cannot overwrite; mutation+event atomic |
| WS-AC-MIG-01 | WS-T-MIG-01 unit/browser | Legacy order keys with unproven provenance quarantined; original kept; explicit import, retries no duplicates |
| WS-AC-SYNC-01 | WS-T-SYNC-01 two sessions | Confirmed changes visible on focus refresh; stale update rejected; offline/unconfirmed distinct |
| WS-AC-ID-01 | WS-T-ID-01 unit | Queue reorder preserves decision identity; changed semantics require reconciliation |
| WS-AC-FILTER-01 | WS-T-FILTER-01 unit/UI | Multi-value AND/OR, missing values, stable sort, URL restore and suspended filter states |
| WS-AC-PROG-01 | WS-T-PROG-01 unit | Unmapped or insufficient evidence unknown; mapped ≠ complete; zero denominator N/A |
| WS-AC-EXPORT-01 | WS-T-EXPORT-01 unit/browser | Confirmed export includes stable identity, source revision and rationale; no GitHub mutation |
| WS-AC-UI-01 | WS-T-UI-01 Playwright/axe | 320/390/768/1024/1280/1440 reflow, full dataset, RO/EN, both themes, keyboard/focus/status announcements |
| WS-AC-REG-01 | WS-T-REG-01 CI/browser | Six original pages and application unchanged in function; same decision store; main product authorization regression |
| WS-AC-REL-01 | WS-T-REL-01 release | Exact sha, CI/deploy/approval/smoke evidence; no claim of release otherwise |

## FLOW 07 — consolidation corrections

RV-WS-01 saved views WS-15 not MVP; 02 full dataset WS-14; 03 dependency table overrides incomplete graph; 04 owner-only binding; 05 mapping vs evidence vs completion; 06 separate outcome/governance/sync; 07 export not approval; 08 shared infrastructure regression despite independent release; 09 derive runtime counts; 10 privacy, retention, recovery planning. No independent reviewer available; in-context review only. Earlier accepted bounded audit remains. D-WS-56 independent internal planning release, no V1 scope expansion; shared infrastructure C4 review mandatory. No change to frozen inputs in this draft.

## WS-00 — proposed ADR (candidate next number 023; not registered or accepted)

Problem: shared owner-only planning state, independent internal dashboard, existing Supabase projects; do not extend journal access or product scope. Alternatives: existing projects isolated schema (owner selected), separate projects (rejected for current design), custom backend (extra complexity), browser-local only (superseded), GitHub writes (export only). Proposed mechanism: private planning schema, explicit per-environment owner binding keyed to verified auth subject, not client email or flag; owner provisioning via privileged controlled procedure, no account assumed. Reuse passwordless OTP subject/session with approved app/dashboard boundary; server checks owner on every protected read/command; no journal grants. Prefer private tables not exposed via PostgREST and narrow allowlisted public RPCs checking auth.uid, using least privilege, fixed search_path and qualified names; RLS on planning tables as defense-in-depth, no direct client mutation. Physical design and grants require approval; no broad schema exposure. Source registry keys/revision/fingerprint validated against trusted revision publication, not user-supplied arbitrary records; propose CI/operator-controlled manifest ingestion with explicit authority, no private data in CI. One approved network door for dashboard, extend enforcement to dashboard code (existing test scans src only), distinguish static same-origin JSON fetch from backend calls. Do not copy credentials or privileged key into client, docs or CI. Public publishable URL/key only approved config. Verify environment association: existing Pages currently points main app to staging and builds plan dashboard separately; do not assume production backend exists or change deployment. Separate independent release acceptance, coordinate shared migrations and static publication; do not change app feature registry or scope.

Logical entities: workspace, owner binding, source registry, item priority, decision draft/rationale/governance reference, notes, saved views, append-only planning events, operation receipts. No team membership administration. Composite workspace/source identity; revisions monotonic; operation id unique per actor/workspace, payload fingerprint and result; validate source revision; atomic transaction includes event and receipt. Explicit conflict, denied, offline, unconfirmed, source mismatch errors; online-first, refetch on focus, no realtime dependency initially; no offline collaborative editing. Notes private, no content in logs, no public datasets, export restricted to owner; retention/delete/export and backup restoration policy unresolved owner operational approval. Migration from local store explicit preview, original retained, ambiguous order:n without revision never autoassigned. Shared abstraction for original Decisions page and new workspace; no independent writable stores. Forward-only additive migrations, prior client compatibility, no changes to applied files. On authorization incident disable planning access, existing incident procedure; restore previous verified frontend, forward-fix schema. Supabase changes require independent second security review (QG-25), not satisfied by this in-context pass. Proposed ADR needs owner/human reviewer approval and next free number confirmed against main when registered.

## WS-00 — impact assessment (bounded file/identifier inventory)

Current tree inspected, main unchanged. Rows identify concrete affected surfaces; complete symbol-level impact and final authoritative ID allocation remain blocked by C4 design acceptance and full file inspection. Do not mark this as complete impact analysis.

| Surface | Existing paths / governing IDs | Disposition |
| --- | --- | --- |
| Dashboard entry and route | docs/research/dashboard/app/src/App.tsx, router.ts, copy.ts, ctx.tsx, theme.css, main.tsx, app/index.html, app/vite.config.ts | Extend route, typed labels, theme, approved config; preserve other routes |
| Dashboard data | docs/research/dashboard/build-data.mjs, app/src/data.ts, components/Search.tsx, components/ui.tsx | Extend exporter/indexes, search, tables; retain current entities and lazy research |
| Existing views | docs/research/dashboard/app/src/views/Decisions.tsx, decisions-store.ts, Home.tsx, Proposals.tsx, Roadmap.tsx, Competitors.tsx, Research.tsx, Trust.tsx | Shared decision abstraction; other views regressions; no duplicate sources |
| New module | docs/research/dashboard/app/src/workspace/{model,data,state,ui,index.ts} | Proposed cohesion boundaries; no direct UI network |
| Source authority | docs/research/ritm-feature-proposals.md, ritm-implementation-plan.md, ritm-execution-traceability.md §4, competitor-research.md, chain-of-thought-guide.md, goals/ritm-feature-plan.state.json | Read-only; no rewrite research or generated JSON |
| Frozen scope | docs/flow-10/scope-manifest.md/json, selection.json, docs/flow-02/features.json, docs/flow-03/functional-specs.md, docs/flow-07/work-packages.json, docs/apf/Ritm-V1-APF.md, docs/baseline/Ritm-baseline.md | Unchanged; if shared change affects frozen baseline apply C5 disposition; avoid automatic adding product F/WP |
| Execution evidence | docs/backlog.md, docs/gaps.md, docs/flow-07/work-packages.json, docs/flow-06/test-matrix.md | Read-only source; explicit mappings and provenance, no automatic status edits |
| Architecture | docs/flow-04/adr/ADR-000-index.md, domains.md, data-model.md, contracts.md; existing ADR-005/006/007/009/010/012/015/017/018/019/020/021/022 | Proposed new ADR; update affected owner artifacts after approval; do not alter accepted ADRs silently |
| Network/config | src/platform/backend/index.ts, src/platform/config.ts, src/platform/commands/index.ts, src/platform/device-store/index.ts, src/platform/logger.ts, tests/architecture/network.test.ts, rules.ts, source.ts | Review reuse vs separate approved adapter; extend EN-5 coverage to dashboard rather than bypass |
| SQL | supabase/config.toml, migrations/ (22 existing), tests/api_surface.sql, rls_everywhere.sql, data_paths.json, authorization_four_states.sql, authorization_cross_domain.sql, denied_bodies.sql, query_plans.sql | Additive migrations only after approval; existing API tests explicit allowlist; current RLS test targets public/graphql_public so extend to planning private schema; T-017/018/020/186/226 and authorization regression |
| CI/deploy | .github/workflows/ci.yml, pages.yml, db-migrate.yml, deploy.yml, scripts/check-env.mjs, package.json, pnpm-lock.yaml | Plan build already S4; add dashboard browser tests, exact env config, public key only; no new dependencies unless justified; independent release coordination |
| Test and governance | tests/research/plan-dashboard-data.test.ts, e2e/, docs/flow-06/{test-matrix.md,quality-gates.md,threat-model.md,environments-and-operations.md}, docs/flow-07/{operating-model.md,change-management.md,roadmap.md}, scripts/check-{refs,ids,coverage,work-packages,ledgers,docs}.mjs | Existing validators scan docs/ and product IDs; formal independent-release acceptance namespace needs approved enforcement, do not insert invented F/WP/T or weaken checks |
| Main product | WP-020/022/024/025/026/070/071/072/073/084 and relevant identity, consent, platform and deployment packages | Candidate regression impact; final exact package set and current status must be confirmed from ledger and contracts; no product behavior change intended |

## Verification and release

Node ≥24, pnpm 10.28.0. Commands confirmed: pnpm install --frozen-lockfile; pnpm lint; pnpm format:check; pnpm typecheck; pnpm docs:check; pnpm check:ids; pnpm check:refs; pnpm check:coverage; pnpm plan:data; pnpm plan:build; pnpm plan:dev (manual development); pnpm test:unit; pnpm test:ui; pnpm test:build; pnpm test:integration; pnpm test:e2e; pnpm exec supabase start then pnpm test:sql; pnpm check:licences; pnpm audit; pnpm check:workflows; pnpm check:quarantine; pnpm test:ci-matchers. Related tests locally, exact commit CI otherwise; full required verify, no skipped authorization or weakened gates, QG-01..27 as applicable, no invented timing threshold. 320 reflow plus five viewport widths; contrast, keyboard, reduced motion, full dataset, all six pages and product regression. Bundle baseline report only. Review with independent security reviewer mandatory; disclose in-context fallback for non-security review. Release evidence exact sha, CI, deployment, approval, smoke. No implementation or deployment here.

## Stop gate and unresolved approval

WS-00 preparation PARTIAL: source synchronized, consolidated baseline, proposed ADR, package dependency and candidate acceptance/test mappings, bounded impact inventory. Not complete: formal independent-release identifier/validator strategy, exact physical contracts, full symbol/file impact, owner-binding provisioning and trusted source manifest publication, actual environment availability, retention/recovery requirements, independent architecture/security review. Owner approval of C4 and separate-release governance needed before implementation. D-WS-02 remains open by explicit instruction; no additional semantics. No merge or production implementation authorized. Current document must be reviewed as a draft, not an accepted ADR or executable backlog.
