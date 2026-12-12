# Workspace impact assessment — WS-00 review draft

Pinned main ac31e4f69e69ba0515c6acf19eeb0f9866d03342; recursive tree 1066 entries, not truncated. This is a bounded file and symbol inventory, not a proof of complete call-graph coverage. Existing sources inspected via GitHub rather than local checkout. No production edits. Candidate new paths below are not created implementation files.

| Surface / existing path | Inspected symbols or rules | Intended change and affected packages | Regression / stop condition |
| --- | --- | --- | --- |
| dashboard/app/src/App.tsx | NAV, sectionOf, Outlet, Shell, App | Workspace route and shell, WS-06; freshness WS-20; execution UI WS-26 | Existing six routes, current section, language/theme, focus |
| dashboard/app/src/router.ts | parseHash, useRoute, to, replaceParams | Typed URL state and detail navigation WS-08/09 | Existing deep links and skip navigation |
| dashboard/app/src/data.ts | Entry, Task, EarlyDecision, AdrCandidate, Question, Risk, OrderRow, ScopeClass, MatrixA/B | Normalized projection, stable IDs, evidence source types WS-01/18/20 | Existing research entity meanings, no fabricated mapping |
| dashboard/build-data.mjs | read, cells, widths, rows, section, bullets, ids, entries | Revision manifests and validated data export WS-01/20 | Existing parser invariants, generated counts and exact source provenance |
| dashboard/app/src/ctx.tsx | AppContext, useApp, useT, useLocale, readStored, writeStored | Separate planning state from public data WS-04/06 | Existing language and theme settings |
| dashboard/app/src/copy.ts and theme.css, design-tokens.css | CopyKey, copy, LOCALE, Observatory tokens | Complete RO/EN and state styles WS-06/26 | Existing themes, contrast, reduced motion |
| dashboard/app/src/views/decisions-store.ts | KEY, VERSION, fromStorage, commit, useDecisions | Shared backend abstraction and explicit migration WS-04/05 | Preserve original records; ambiguous positional keys quarantined |
| dashboard/app/src/views/Decisions.tsx | target, DecideBar, useExport, Progress | Stable decision identity, shared editor, confirmed export WS-05/10/13 | No duplicate writable authority; draft is not approval |
| dashboard/app/src/views/Proposals.tsx and Roadmap.tsx | ProposalCard, EntryDetail, TaskDetail, Timeline, MilestoneDetail, EarlyDecisionDetail | Reuse detail and grouping WS-07/09/12/19 | Existing page functionality |
| dashboard/app/src/views/Home.tsx, Competitors.tsx, Research.tsx, Trust.tsx | Existing views; complete symbol inspection pending | Regression only or reuse, WS-14/28 | Existing data coverage and lazy research |
| dashboard/app/src/components/ui.tsx, Search.tsx | Linked, Field, Chip, ScopeChip, EffortChip, Search; existing table/sort helpers | Extend search, filters, rows, source links WS-07–09 | Keyboard and accessibility; avoid new UI framework |
| dashboard/app/vite.config.ts and app/index.html | Separate Vite build | Approved public config and network origin WS-02/06/20 | Static read-only fallback; no secrets |
| src/platform/backend/index.ts | backendConfigured, sdk, requestEmailCode, verifyEmailCode, captureLaunchLink, SESSION_STORAGE_KEY | Reference only for dedicated dashboard adapter WS-02/04; no implicit reuse of product session storage | No new journal authority; preserve existing auth |
| src/platform/commands/index.ts | runCommand, retryCommand, resendPendingCommands, newOperationId, mapSqlState | Reference for planning idempotency; dashboard own contract WS-03/04/23 | Existing product command behavior unchanged |
| src/platform/config.ts, src/platform/device-store/index.ts, src/platform/logger.ts | Public config, product persistence/logging boundaries | Avoid sharing private operational state; review WS-02/04/28 | No content or secret logs |
| src/app/pwa/sw.js | NOT_APP, fetch handler | Preserve dashboard exclusion WS-14/28 | No private cache leakage |
| tests/architecture/source.ts, rules.ts, network.test.ts, eslint.config.js | readTree default src, NETWORK_DOOR, NETWORK_APIS, BACKEND_SDK, checkNetwork, dashboard lint block | Dedicated dashboard mechanical boundary WS-00/02/28 | Existing product rule remains enforced; negative fixtures |
| tests/research/plan-dashboard-data.test.ts, vitest.config.ts, playwright.config.ts, e2e/ | exporter tests and test discovery | New workspace fixtures and full journeys WS-01/14/28 | Existing suites green |
| supabase/config.toml | API schemas public/graphql_public | Keep private planning schema unexposed WS-03 | No broad schema exposure |
| supabase/migrations/ and tests/api_surface.sql, rls_everywhere.sql, data_paths.json | existing explicit API allowlist, exposed-table checks, domain path inventory | Additive private tables, explicit privileges, private-schema coverage WS-02/03/23/28 | Existing API grants, direct write refusal and four-state authorization preserved |
| supabase/tests/authorization_four_states.sql, authorization_cross_domain.sql, denied_bodies.sql, query_plans.sql | journal authorization and performance checks | Regression only plus separate planning cases | No cross-access or weakened denial |
| .github/workflows/ci.yml, pages.yml, deploy.yml, db-migrate.yml | hosted runners, workflow_run, staging and production environment names | Dedicated dispatcher/runner/publisher/reconcile workflows proposed, WS-20–28; independent release coordination | Never invoke paid agent or deploy from docs PR; existing CI and product deployment gates preserved |
| scripts/ci/docs-only-matcher.sh | docs/research/dashboard/*.md allowed, other dashboard files force full CI | New JSON manifest triggers full ordinary CI despite documentation-only intent | Do not weaken matcher or skip required jobs |
| scripts/check-docs.mjs, check-refs.mjs, check-ids.mjs, check-coverage.mjs, check-work-packages.mjs, check-ledgers.mjs | product namespace and scope rules | Dedicated workspace namespace/validator proposed WS-00 | Existing checks unchanged, no unresolved product identifiers |
| docs/flow-10/scope-manifest.md/json, selection.json and frozen APF/baseline/features/specs/decisions/test matrix/work-package JSON | scope hash and selection | Read-only; no V1 scope modification | C5 impact if later shared change alters frozen input |
| docs/backlog.md, docs/gaps.md and product work-package JSON | evidence-ledger status and prerequisites | Read-only source for execution readiness WS-18/21/27 | No inferred completion, no parallel ledger for product |
| docs/flow-04/adr/ADR-000-index.md and new proposed ADR | next available architecture ID | Register proposed ADR for review, not acceptance | Existing decisions and historical counts preserved |
| docs/flow-04/domains.md, data-model.md, contracts.md; docs/flow-06/threat-model.md, quality-gates.md, environments-and-operations.md; docs/flow-07/operating-model.md, change-management.md | architecture/security/release governance | Review shared boundaries before implementation | No silent changes to accepted product documents |
| New proposed dashboard/app/src/workspace/model,data,state,ui; dedicated network adapter; server control-plane endpoints | normalized model, eligibility, commands, sync, orchestration, publisher | WS-01–28 as applicable | Physical signatures, permissions and exact paths reviewed before implementation |

Dashboard shorthand above means docs/research/dashboard. Product regression package candidates verified against existing work-package objectives and ledger: WP-010–014 (instructions/toolchain/CI/refs/ledgers), WP-020–026 (platform/config/design/shell/architecture/backend/commands/auth), WP-027 (consent), WP-029 (PWA), WP-059 (trainer authorization), WP-070–073 (authorization/security/accessibility/performance), WP-077 (auth settings), WP-080–084 (deployment/email/recovery/privacy/release), WP-086/087/090 (backups/deployment). These are impact candidates, not new dependencies or completion claims. Existing WP-080 ledger records staging creation and earlier green staging deploy, not present-day operational health. Product legal approval and existing backup policy remain applicable; workspace Free-tier choice cannot waive them.

## Feasible validation and residual gaps

- Main identity and tree enumeration verified; cited file/symbol inspection performed in bounded connector reads.
- New document references and package/acceptance/test consistency mechanically checked in preparation; full repository CI not yet verified.
- Complete symbol-level impact remains open: no local full checkout, no executed static dependency graph, no physical migration/RPC/worker implementation contracts, no independently verified live account or permissions. Do not equate this inventory to exhaustive source or runtime analysis.
- Independent security reviewer unavailable in this session. Human architecture acceptance and independent backend/security review remain required.
- Do not start implementation or provision credentials until mandatory approval. No additional spending approved.
