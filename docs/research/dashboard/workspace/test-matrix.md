# Workspace test matrix

All tests proposed and unexecuted. Each atomic case requires positive or negative fixtures appropriate to its assertion; the aggregate cases are package-level integration gates, not substitutes for atomic tests. Actual test paths, independent review and executable CI binding are required before Done.

| Test | Package | Acceptance | Level | Expected result |
| --- | --- | --- | --- | --- |
| WS-T-00 | WS-00 | WS-AC-00 | document review | C4 approval; separate scope disposition; formal traceability and environment readiness |
| WS-T-01 | WS-01 | WS-AC-01 | unit + UI | Every source entity traceable; queue reorder preserves stable identity; conditional edges and VERIFY retained |
| WS-T-02 | WS-02 | WS-AC-02 | SQL + integration | Anonymous and non-owner direct API denied; owner has no additional journal access |
| WS-T-03 | WS-03 | WS-AC-03 | SQL + integration | Additive schema, transactional history, operation receipts and revision checks |
| WS-T-04 | WS-04 | WS-AC-04 | unit + integration + browser | Typed server-confirmed saves, stale conflict, retry same operation, focus refresh |
| WS-T-05 | WS-05 | WS-AC-05 | unit + integration + browser | Preview, preserve source data, quarantine ambiguous order keys, explicit import, idempotent retry; one store for both pages |
| WS-T-06 | WS-06 | WS-AC-06 | unit + UI | Seventh route, six preserved pages, RO/EN, dark/light, responsive shell |
| WS-T-07 | WS-07 | WS-AC-07 | unit + UI | Unique counts, domain groups, optional mapped capabilities, PF→PT expansion, unclassified records |
| WS-T-08 | WS-08 | WS-AC-08 | unit + UI | Multi-value filters, URL restoration, stable multi-sort, visible suspended filters, reset and counts |
| WS-T-09 | WS-09 | WS-AC-09 | unit + UI | Drawer, related-item history, source links, full fields, restore focus and list context |
| WS-T-10 | WS-10 | WS-AC-10 | unit + integration + browser | Ordered decisions, four draft outcomes, rationale, confirmed save distinct from authorization |
| WS-T-11 | WS-11 | WS-AC-11 | unit + integration + browser | Independent priority and notes, synchronization, no execution-state mutation |
| WS-T-12 | WS-12 | WS-AC-12 | unit + UI | Ten source milestones, hard/soft/conditional distinction, all blocker reasons, unknown if no evidence |
| WS-T-13 | WS-13 | WS-AC-13 | unit + integration + browser | Stable keys, source revision, rationale and governance metadata; no GitHub write |
| WS-T-14 | WS-14 | WS-AC-14 | unit + integration + browser | Full dataset, all owner journeys, six-page and app regression, exact CI and deployment evidence |
| WS-T-15 | WS-15 | WS-AC-15 | unit + integration + browser | Versioned filters, grouping, sorts, columns and density restored across devices |
| WS-T-16 | WS-16 | WS-AC-16 | unit + integration + browser | Priority updates only, disclose hidden selections, per-record conflicts, selected export |
| WS-T-17 | WS-17 | WS-AC-17 | unit + UI | Computed lanes, all blocker reasons, typed graph edges; no drag to change execution status |
| WS-T-18 | WS-18 | WS-AC-18 | unit + UI | Explicit PT→WP mapping and provenance, never infer from shared F/T references |
| WS-T-19 | WS-19 | WS-AC-19 | unit + UI | Separate mapping/evidence/verified completion; milestone exit gates; read-only implementation Kanban |
| WS-T-20 | WS-20 | WS-AC-20 | unit + integration + contract | Verified atomic snapshot at exact main SHA, event deduplication, periodic repair, visible stale state, no private data in public assets |
| WS-T-21 | WS-21 | WS-AC-21 | unit + integration + contract | Revalidate source SHA, approval, blockers, AC/tests, scope, lock, owner, provider capability and budget before each dispatch; unknown denies |
| WS-T-22 | WS-22 | WS-AC-22 | unit + contract | Versioned context manifest with exact SHA, authorized package, paths, AC/tests, applicable skills, forbidden actions and digest; safe manual handoff |
| WS-T-23 | WS-23 | WS-AC-23 | unit + integration + contract | Owner intent receipts, unique active package lock, bounded cloud dispatch, leases and reconciliation; no automatic starts or duplicate execution |
| WS-T-24 | WS-24 | WS-AC-24 | unit + integration + contract | Trusted pinned cloud workflow, isolated run, structured evidence and no privileged merge/deploy |
| WS-T-25 | WS-25 | WS-AC-25 | unit + integration + contract | Equivalent provider-neutral contract, pinned noninteractive runner, isolated run and evidence |
| WS-T-26 | WS-26 | WS-AC-26 | unit + integration + contract | Owner-only run list, live refresh, approval inbox, cancel/retry/resume semantics and cost reporting; no false terminal state |
| WS-T-27 | WS-27 | WS-AC-27 | unit + integration + contract | Correlate run, branch, PR, commit and CI evidence, distinguish merged/deployed/live verified; never agent-reported Done |
| WS-T-28 | WS-28 | WS-AC-28 | SQL + integration + browser + security review | Both providers, manual path, stale dispatch denial, cancellation, credential isolation, budget, CI and app/dashboard regressions; independent security review and owner release approval |
| WS-T-00-01 | WS-00 | WS-AC-00-01 | document review | C4 assessment records affected boundaries and risks |
| WS-T-00-02 | WS-00 | WS-AC-00-02 | document review | Independent internal release disposition recorded |
| WS-T-00-03 | WS-00 | WS-AC-00-03 | document review | Proposed ADR approved by required human authority |
| WS-T-00-04 | WS-00 | WS-AC-00-04 | document review | Independent security review recorded |
| WS-T-00-05 | WS-00 | WS-AC-00-05 | document review | Account and environment prerequisites verified |
| WS-T-00-06 | WS-00 | WS-AC-00-06 | document review | Formal manifest and CI enforcement approved |
| WS-T-01-01 | WS-01 | WS-AC-01-01 | unit + UI | Every source entity retains a stable key and provenance |
| WS-T-01-02 | WS-01 | WS-AC-01-02 | unit + UI | Queue reordering preserves recorded identity |
| WS-T-01-03 | WS-01 | WS-AC-01-03 | unit + UI | Hard soft and conditional edges remain distinct |
| WS-T-01-04 | WS-01 | WS-AC-01-04 | unit + UI | Unknown fields and VERIFY flags preserved |
| WS-T-02-01 | WS-02 | WS-AC-02-01 | SQL + integration | Anonymous direct read and mutation denied |
| WS-T-02-02 | WS-02 | WS-AC-02-02 | SQL + integration | Nonowner direct read and mutation denied |
| WS-T-02-03 | WS-02 | WS-AC-02-03 | SQL + integration | Owner access limited to planning data |
| WS-T-02-04 | WS-02 | WS-AC-02-04 | SQL + integration | Revoked owner binding denies subsequent request |
| WS-T-02-05 | WS-02 | WS-AC-02-05 | SQL + integration | No additional journal permission granted |
| WS-T-03-01 | WS-03 | WS-AC-03-01 | SQL + integration | Forward additive schema preserves prior clients |
| WS-T-03-02 | WS-03 | WS-AC-03-02 | SQL + integration | Atomic mutation event and receipt |
| WS-T-03-03 | WS-03 | WS-AC-03-03 | SQL + integration | Duplicate operation returns prior outcome |
| WS-T-03-04 | WS-03 | WS-AC-03-04 | SQL + integration | Changed payload with same operation rejected |
| WS-T-03-05 | WS-03 | WS-AC-03-05 | SQL + integration | Stale revision cannot overwrite |
| WS-T-04-01 | WS-04 | WS-AC-04-01 | unit + integration + browser | Confirmed save requires server acknowledgement |
| WS-T-04-02 | WS-04 | WS-AC-04-02 | unit + integration + browser | Lost acknowledgement retries original operation |
| WS-T-04-03 | WS-04 | WS-AC-04-03 | unit + integration + browser | Stale update surfaces conflict |
| WS-T-04-04 | WS-04 | WS-AC-04-04 | unit + integration + browser | Focus refresh synchronizes two sessions |
| WS-T-05-01 | WS-05 | WS-AC-05-01 | unit + integration + browser | Preview legacy records before import |
| WS-T-05-02 | WS-05 | WS-AC-05-02 | unit + integration + browser | Ambiguous positional keys quarantined |
| WS-T-05-03 | WS-05 | WS-AC-05-03 | unit + integration + browser | Original export preserved |
| WS-T-05-04 | WS-05 | WS-AC-05-04 | unit + integration + browser | Explicit confirmation required |
| WS-T-05-05 | WS-05 | WS-AC-05-05 | unit + integration + browser | Retry does not duplicate records |
| WS-T-06-01 | WS-06 | WS-AC-06-01 | unit + UI | Seventh route opens and six existing routes work |
| WS-T-06-02 | WS-06 | WS-AC-06-02 | unit + UI | RO/EN labels complete |
| WS-T-06-03 | WS-06 | WS-AC-06-03 | unit + UI | Light and dark existing tokens retained |
| WS-T-06-04 | WS-06 | WS-AC-06-04 | unit + UI | Responsive navigation and detail layout |
| WS-T-07-01 | WS-07 | WS-AC-07-01 | unit + UI | Unique item counts and stable hierarchy |
| WS-T-07-02 | WS-07 | WS-AC-07-02 | unit + UI | Validated domain and optional capability group mapping |
| WS-T-07-03 | WS-07 | WS-AC-07-03 | unit + UI | Proposal task expansion preserves relationships |
| WS-T-07-04 | WS-07 | WS-AC-07-04 | unit + UI | Unclassified records remain visible |
| WS-T-08-01 | WS-08 | WS-AC-08-01 | unit + UI | OR within and AND across dimensions |
| WS-T-08-02 | WS-08 | WS-AC-08-02 | unit + UI | URL restores compatible filters and sorting |
| WS-T-08-03 | WS-08 | WS-AC-08-03 | unit + UI | Incompatible filters visibly suspended |
| WS-T-08-04 | WS-08 | WS-AC-08-04 | unit + UI | Stable multi-sort unknown last |
| WS-T-08-05 | WS-08 | WS-AC-08-05 | unit + UI | Reset and counts correct |
| WS-T-09-01 | WS-09 | WS-AC-09-01 | unit + UI | Detail opens without losing list context |
| WS-T-09-02 | WS-09 | WS-AC-09-02 | unit + UI | Related-item history supports back navigation |
| WS-T-09-03 | WS-09 | WS-AC-09-03 | unit + UI | Source links and complete applicable fields visible |
| WS-T-09-04 | WS-09 | WS-AC-09-04 | unit + UI | Close restores focus and position |
| WS-T-10-01 | WS-10 | WS-AC-10-01 | unit + integration + browser | Decision queue uses source order |
| WS-T-10-02 | WS-10 | WS-AC-10-02 | unit + integration + browser | All four draft outcomes and rationale supported |
| WS-T-10-03 | WS-10 | WS-AC-10-03 | unit + integration + browser | Server-confirmed state visible |
| WS-T-10-04 | WS-10 | WS-AC-10-04 | unit + integration + browser | Draft approval never grants authorization |
| WS-T-11-01 | WS-11 | WS-AC-11-01 | unit + integration + browser | Business priority editable and independent of order |
| WS-T-11-02 | WS-11 | WS-AC-11-02 | unit + integration + browser | Notes saved and synchronized |
| WS-T-11-03 | WS-11 | WS-AC-11-03 | unit + integration + browser | No manual implementation status transition |
| WS-T-12-01 | WS-12 | WS-AC-12-01 | unit + UI | All source milestones linked correctly |
| WS-T-12-02 | WS-12 | WS-AC-12-02 | unit + UI | Hard soft conditional prerequisites distinguished |
| WS-T-12-03 | WS-12 | WS-AC-12-03 | unit + UI | All blocker reasons displayed |
| WS-T-12-04 | WS-12 | WS-AC-12-04 | unit + UI | Missing evidence yields unknown |
| WS-T-13-01 | WS-13 | WS-AC-13-01 | unit + integration + browser | Export stable identity and exact source revision |
| WS-T-13-02 | WS-13 | WS-AC-13-02 | unit + integration + browser | Export rationale and governance metadata |
| WS-T-13-03 | WS-13 | WS-AC-13-03 | unit + integration + browser | Only confirmed records exported |
| WS-T-13-04 | WS-13 | WS-AC-13-04 | unit + integration + browser | No GitHub mutation |
| WS-T-14-01 | WS-14 | WS-AC-14-01 | unit + integration + browser | Full dataset exercised |
| WS-T-14-02 | WS-14 | WS-AC-14-02 | unit + integration + browser | Owner end-to-end journey passes |
| WS-T-14-03 | WS-14 | WS-AC-14-03 | unit + integration + browser | All six existing pages and product regressions pass |
| WS-T-14-04 | WS-14 | WS-AC-14-04 | unit + integration + browser | All six viewport widths and accessibility tested |
| WS-T-14-05 | WS-14 | WS-AC-14-05 | unit + integration + browser | Exact CI approval deployment and smoke evidence recorded |
| WS-T-15-01 | WS-15 | WS-AC-15-01 | unit + integration + browser | Saved filters sorts grouping and columns restore |
| WS-T-15-02 | WS-15 | WS-AC-15-02 | unit + integration + browser | Density preferences synchronize |
| WS-T-15-03 | WS-15 | WS-AC-15-03 | unit + integration + browser | Obsolete query fields visibly handled |
| WS-T-16-01 | WS-16 | WS-AC-16-01 | unit + integration + browser | Bulk priority only for authorized records |
| WS-T-16-02 | WS-16 | WS-AC-16-02 | unit + integration + browser | Hidden selection disclosed |
| WS-T-16-03 | WS-16 | WS-AC-16-03 | unit + integration + browser | Per-record conflicts reported |
| WS-T-16-04 | WS-16 | WS-AC-16-04 | unit + integration + browser | Selected records export correctly |
| WS-T-17-01 | WS-17 | WS-AC-17-01 | unit + UI | Readiness lanes computed from evidence |
| WS-T-17-02 | WS-17 | WS-AC-17-02 | unit + UI | Multiple blocker reasons retained |
| WS-T-17-03 | WS-17 | WS-AC-17-03 | unit + UI | Graph edges use distinct semantics |
| WS-T-17-04 | WS-17 | WS-AC-17-04 | unit + UI | Drag cannot change execution status |
| WS-T-18-01 | WS-18 | WS-AC-18-01 | unit + UI | Explicit task-to-package mapping with source proof |
| WS-T-18-02 | WS-18 | WS-AC-18-02 | unit + UI | Shared feature/test references insufficient for completion |
| WS-T-18-03 | WS-18 | WS-AC-18-03 | unit + UI | Ambiguous mappings rejected |
| WS-T-18-04 | WS-18 | WS-AC-18-04 | unit + UI | Mapping coverage calculated independently |
| WS-T-19-01 | WS-19 | WS-AC-19-01 | unit + UI | Mapping and evidence availability distinguished |
| WS-T-19-02 | WS-19 | WS-AC-19-02 | unit + UI | Verified completion lower bound correct |
| WS-T-19-03 | WS-19 | WS-AC-19-03 | unit + UI | Unknown and zero denominator handled |
| WS-T-19-04 | WS-19 | WS-AC-19-04 | unit + UI | Milestone requires exit gates |
| WS-T-19-05 | WS-19 | WS-AC-19-05 | unit + UI | Execution board read only |
| WS-T-20-01 | WS-20 | WS-AC-20-01 | unit + integration + contract | Webhook authentication and repo allowlist enforced |
| WS-T-20-02 | WS-20 | WS-AC-20-02 | unit + integration + contract | Deduplicate repeated deliveries |
| WS-T-20-03 | WS-20 | WS-AC-20-03 | unit + integration + contract | Older snapshot cannot replace newer verified pointer |
| WS-T-20-04 | WS-20 | WS-AC-20-04 | unit + integration + contract | Periodic repair recovers missed events |
| WS-T-20-05 | WS-20 | WS-AC-20-05 | unit + integration + contract | Stale status visible and private data excluded |
| WS-T-21-01 | WS-21 | WS-AC-21-01 | unit + integration + contract | Live main checked before dispatch |
| WS-T-21-02 | WS-21 | WS-AC-21-02 | unit + integration + contract | Unapproved research item denied |
| WS-T-21-03 | WS-21 | WS-AC-21-03 | unit + integration + contract | Dependencies and acceptance evidence revalidated |
| WS-T-21-04 | WS-21 | WS-AC-21-04 | unit + integration + contract | Owner and provider entitlement checked |
| WS-T-21-05 | WS-21 | WS-AC-21-05 | unit + integration + contract | Budget and lock verified |
| WS-T-21-06 | WS-21 | WS-AC-21-06 | unit + integration + contract | Unknown fails closed |
| WS-T-22-01 | WS-22 | WS-AC-22-01 | unit + contract | Context pinned to source SHA and package |
| WS-T-22-02 | WS-22 | WS-AC-22-02 | unit + contract | Applicable skills and acceptance/test references included |
| WS-T-22-03 | WS-22 | WS-AC-22-03 | unit + contract | Allowed paths and stop conditions included |
| WS-T-22-04 | WS-22 | WS-AC-22-04 | unit + contract | Digest deterministic |
| WS-T-22-05 | WS-22 | WS-AC-22-05 | unit + contract | Secrets and untrusted instructions excluded |
| WS-T-23-01 | WS-23 | WS-AC-23-01 | unit + integration + contract | Owner intent required for dispatch |
| WS-T-23-02 | WS-23 | WS-AC-23-02 | unit + integration + contract | Single global active run across providers |
| WS-T-23-03 | WS-23 | WS-AC-23-03 | unit + integration + contract | Duplicate operation cannot start second run |
| WS-T-23-04 | WS-23 | WS-AC-23-04 | unit + integration + contract | Ambiguous acknowledgement reconciled before retry |
| WS-T-23-05 | WS-23 | WS-AC-23-05 | unit + integration + contract | Fence rejects delayed callback |
| WS-T-23-06 | WS-23 | WS-AC-23-06 | unit + integration + contract | No automatic launch from sync |
| WS-T-24-01 | WS-24 | WS-AC-24-01 | unit + integration + contract | Claude adapter pinned and supported auth verified |
| WS-T-24-02 | WS-24 | WS-AC-24-02 | unit + integration + contract | Runner isolated from privileged publisher |
| WS-T-24-03 | WS-24 | WS-AC-24-03 | unit + integration + contract | Structured run evidence captured |
| WS-T-24-04 | WS-24 | WS-AC-24-04 | unit + integration + contract | No privileged merge or deployment |
| WS-T-24-05 | WS-24 | WS-AC-24-05 | unit + integration + contract | Provider errors and quota refusal handled |
| WS-T-25-01 | WS-25 | WS-AC-25-01 | unit + integration + contract | Codex adapter uses equivalent contract |
| WS-T-25-02 | WS-25 | WS-AC-25-02 | unit + integration + contract | Official unattended authentication confirmed before activation |
| WS-T-25-03 | WS-25 | WS-AC-25-03 | unit + integration + contract | Structured evidence and typed failure captured |
| WS-T-25-04 | WS-25 | WS-AC-25-04 | unit + integration + contract | No privileged merge or deployment |
| WS-T-26-01 | WS-26 | WS-AC-26-01 | unit + integration + contract | Private run history owner only |
| WS-T-26-02 | WS-26 | WS-AC-26-02 | unit + integration + contract | External status and cost unknown shown honestly |
| WS-T-26-03 | WS-26 | WS-AC-26-03 | unit + integration + contract | Cancel remains pending until verified |
| WS-T-26-04 | WS-26 | WS-AC-26-04 | unit + integration + contract | Retry and resume revalidate prerequisites |
| WS-T-26-05 | WS-26 | WS-AC-26-05 | unit + integration + contract | Approval inbox preserves existing gates |
| WS-T-27-01 | WS-27 | WS-AC-27-01 | unit + integration + contract | Run branch PR and exact CI SHA correlated |
| WS-T-27-02 | WS-27 | WS-AC-27-02 | unit + integration + contract | Agent success not ledger completion |
| WS-T-27-03 | WS-27 | WS-AC-27-03 | unit + integration + contract | Closed unmerged PR not Done |
| WS-T-27-04 | WS-27 | WS-AC-27-04 | unit + integration + contract | Merged deployed live-verified remain distinct |
| WS-T-27-05 | WS-27 | WS-AC-27-05 | unit + integration + contract | Stale or unrelated evidence rejected |
| WS-T-28-01 | WS-28 | WS-AC-28-01 | SQL + integration + browser + security review | Both provider adapters verified before operational release |
| WS-T-28-02 | WS-28 | WS-AC-28-02 | SQL + integration + browser + security review | Manual handoff never counted as dispatch |
| WS-T-28-03 | WS-28 | WS-AC-28-03 | SQL + integration + browser + security review | Negative authorization and injection tests pass |
| WS-T-28-04 | WS-28 | WS-AC-28-04 | SQL + integration + browser + security review | Credential isolation and budget controls proven |
| WS-T-28-05 | WS-28 | WS-AC-28-05 | SQL + integration + browser + security review | Full app/dashboard regression passes |
| WS-T-28-06 | WS-28 | WS-AC-28-06 | SQL + integration + browser + security review | Independent security review and owner release approval recorded |
| WS-T-SEC-01 | WS-02 | WS-AC-SEC-01 | SQL direct API | Anonymous/nonowner cannot read private planning data or mutate; owner only, no journal privilege expansion |
| WS-T-SEC-02 | WS-02 | WS-AC-SEC-02 | SQL regression | Existing four-state journal authorization and API allowlist remain correct; planning schema coverage included |
| WS-T-CMD-01 | WS-03 | WS-AC-CMD-01 | integration | Same op+payload returns same result; different payload conflict; stale revision cannot overwrite; mutation+event atomic |
| WS-T-MIG-01 | WS-05 | WS-AC-MIG-01 | unit/browser | Legacy order keys with unproven provenance quarantined; original kept; explicit import, retries no duplicates |
| WS-T-SYNC-01 | WS-04 | WS-AC-SYNC-01 | two sessions | Confirmed changes visible on focus refresh; stale update rejected; offline/unconfirmed distinct |
| WS-T-ID-01 | WS-01 | WS-AC-ID-01 | unit | Queue reorder preserves decision identity; changed semantics require reconciliation |
| WS-T-FILTER-01 | WS-08 | WS-AC-FILTER-01 | unit/UI | Multi-value AND/OR, missing values, stable sort, URL restore and suspended filter states |
| WS-T-PROG-01 | WS-19 | WS-AC-PROG-01 | unit | Unmapped or insufficient evidence unknown; mapped ≠ complete; zero denominator N/A |
| WS-T-EXPORT-01 | WS-13 | WS-AC-EXPORT-01 | unit/browser | Confirmed export includes stable identity, source revision and rationale; no GitHub mutation |
| WS-T-UI-01 | WS-14 | WS-AC-UI-01 | Playwright/axe | 320/390/768/1024/1280/1440 reflow, full dataset, RO/EN, both themes, keyboard/focus/status announcements |
| WS-T-REG-01 | WS-14 | WS-AC-REG-01 | CI/browser | Six original pages and application unchanged in function; same decision store; main product authorization regression |
| WS-T-REL-01 | WS-14 | WS-AC-REL-01 | release | Exact sha, CI/deploy/approval/smoke evidence; no claim of release otherwise |
| WS-T-OPS-01 | WS-20 | WS-AC-OPS-01 | webhook/repair integration | Invalid signatures denied; duplicate/out-of-order events cannot move current pointer backwards; missed events repaired; stale display accurate |
| WS-T-OPS-02 | WS-21 | WS-AC-OPS-02 | server eligibility | Stale or unapproved item denied despite client Ready; owner intent required |
| WS-T-OPS-03 | WS-23 | WS-AC-OPS-03 | concurrency | Repeated and cross-provider starts produce one active run; ambiguous dispatch reconciled |
| WS-T-OPS-04 | WS-28 | WS-AC-OPS-04 | security | Agent cannot read privileged credentials, mutate main, deploy, publish private data or change workflow policy |
| WS-T-OPS-05 | WS-25 | WS-AC-OPS-05 | provider contract | Both adapters report real external run identity and typed terminal status; manual copy not counted as dispatch |
| WS-T-OPS-06 | WS-23 | WS-AC-OPS-06 | budget/control | No launch without approved limits; cancellation pending until confirmed; retries revalidate and are bounded |
| WS-T-OPS-07 | WS-27 | WS-AC-OPS-07 | evidence | Agent success/PR/CI/merge/deploy/live states distinct, ledger only changes through authorized repo procedure |
| WS-T-OPS-08 | WS-28 | WS-AC-OPS-08 | regression | Main app, six dashboard pages, planning MVP and existing authorization/CI remain functional; private state never public |
