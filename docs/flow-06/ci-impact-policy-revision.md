# CI impact policy revision — 2026-12-13

Owner decision: "Expand the approved CI optimization scope to impact-based stage selection, fail-fast execution, caching and artifact reuse. Preserve full verification on main and release candidates. Audit dependencies, quantify savings using historical CI timings, implement safe changes with negative tests in a separate PR, and preserve the mandatory verify gate."

Class C5 (change-management section 7). Changes QG-01 execution policy, QG-09 regression wording, T-218 and the operating model. WP-012 regression, no package dependency or size change, no feature, AC, contract, architecture, authorization or release-scope change. Frozen test-source hash regenerated; all original T IDs and scope selections remain. No OPEN or OD resolved. Existing approvals for product release are unchanged.

Historical successful CI runs 49031539725, 49032298846 and 48956484048: mean E2E 210 s, SQL 86 s, UI 54 s, build 28 s, static 52 s, unit 28 s. Eligible tooling PRs save approximately 378 runner seconds (not elapsed time). Full verification may take longer because expensive jobs wait for static/unit. The separate E2E build costs 1–2 s and its backend differs from S4; reuse rejected. Combining SQL and browser databases risks cross-test state and is deferred. Existing pnpm cache retained; Playwright cache keyed by OS, architecture and exact lockfile, install remains mandatory.

Options: accept narrow PR-only exemptions with full main/manual/release checks (owner selected); defer (retain current latency); reject (retain current CI). Unknown paths, mixed runtime/tooling, rename, delete, type change, malformed inputs and 300+ files force full. Dashboard runtime changes force full; only exact research data files qualify for SQL exemption. Release candidates must be identified by release or release-candidate label, release/ branch or manual CI, and all main pushes are full. Required verify accepts only permitted skips after successful classifier/static/unit. Existing deployment workflows unchanged.

Independent review and actual CI evidence remain outstanding until recorded in the PR. No test success or measured optimization claimed here.

## Revision 2 — independent dashboard and product verification

Owner instruction: "Update, make them" in response to the proposed dashboard/product CI matrix, and "Always run prettier and lint." The owner supersedes the earlier PR-only limit with bounded main-push exemptions. This C5 policy revision preserves scope, release approval, security tests and the mandatory aggregate. Existing deployment workflows and S6 staging validation are unchanged.

S0 format and lint both run after successful dependency setup, with typechecking and document validation; S1 always runs. Dashboard-only changes run dashboard UI, build, secret scan and browser smoke against the exact built artifact, without the product build, SQL stack or product E2E. Isolated product-domain code runs product UI, SQL, build and E2E; dashboard runtime is not required. Docs/tooling can skip runtime stages. Unknown, mixed, shared infrastructure, manual and release changes run both surfaces. Dashboard paths use an explicit allowlist; new auth/network files and unclassified paths require full CI. Existing release labels and branch conventions remain. Main exemptions require an ancestor diff, no force push, a green latest CI run on the predecessor and an unambiguous ordinary merged PR; API errors, pending predecessors or ambiguous history run full CI. The aggregate rejects missing jobs, unexpected skips and failed prerequisites.

No local repository clone or pinned Node 24/Prettier installation is available in this session; remote CI runs the pinned formatter, lint, matcher tests and both browser suites. No measured latency reduction or successful deployment is claimed until observed.

## Correction — dashboard UI selection

Revision 2 says dashboard-only changes run dashboard UI. The `ui` step ran one hardcoded file, so a dashboard-only change
skipped `tests/ui/workspace-evidence.test.tsx`, which renders the Workspace. Dashboard jsdom tests now live in
`tests/ui/dashboard/`; the dashboard step runs that folder, the product step excludes it, and the T-218 test
`tests/ci/dashboard-ui-isolation.test.mjs` fails when a UI test that imports the dashboard sits outside it. This
implements the existing policy and changes no gate.

## Correction — main-push skip decision extracted (Task 549, 2026-12-15)

The `main_safe` decision of the `changes` job was inline shell, which no pull request can exercise. It is now
`scripts/ci/main-safe.mjs`: a pure `decideMainSafe` and a command line that runs the same git ancestor check and the
same two REST reads (predecessor CI run on `main` succeeded; the commit belongs to exactly one merged, non-release pull
request into `main`). The conditions, their order and the fail-closed default are unchanged: any error, a forced push,
a non-ancestor, a pending or missing run or a release association gives `false` and a full run. This changes no gate.
Its T-218 unit cases are deferred by D-729 (`planning/test-gaps.md`); the first `main` push after the merge is watched.

## Correction — progress log and goal files are documentation (2026-12-20)

`docs/goal-progress.md` and the goal files `goals/<name>.md` (not `goals/reports/`, already allowed) were unknown paths
to `scripts/ci/impact-matcher.mjs`, so a pull request that only appended to the run log ran every stage, including the
product build and UI tests. They are prose that no build, test or script reads (`docs:check` still runs in S0), so they
join the explicitly recognized documentation paths. A pull request that also changes `planning/test-gaps.md` now
classifies as `dashboard`, as before for planning files; any other unknown path still gives `full`. Its T-218 cases
are in `tests/ci/impact-matcher.test.mjs`.

## Correction — more documentation and agent-config paths skip S2-S4 (2026-12-20)

No S2, S4 or mobile step reads the paths below, so they classify as `docs`: `docs/{adr,adr-done,apf,baseline,migration,runbooks}/**/*.md`, `docs/flow-01..05` and `flow-07..12` (md, html, png, json, csv), `docs/ui-inventory/**` (html, md, json), `docs/research/**` outside `dashboard/` (md, png), `.claude/skills/**`, `.claude/agents/**`, `.claude/vendored-*.json|md`, `goals/**` (md, json), `CLAUDE.md`, `AGENTS.md` and `.github/pull_request_template.md`. Still `full`: `docs/flow-06` (CI and quality policy), `.claude/settings.json`, `.claude/scripts/**`, workflows, root config and unknown paths. S3 also skips `planning/**` and `apps/mobile/**`: neither is in the S3 import closure. A path the closure reaches still needs S3. `docs/runbooks/mobile-build.md` still triggers the mobile job through `needsMobile`.
