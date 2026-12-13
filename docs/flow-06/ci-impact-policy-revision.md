# CI impact policy revision — 2026-12-13

Owner decision: "Expand the approved CI optimization scope to impact-based stage selection, fail-fast execution, caching and artifact reuse. Preserve full verification on main and release candidates. Audit dependencies, quantify savings using historical CI timings, implement safe changes with negative tests in a separate PR, and preserve the mandatory verify gate."

Class C5 (change-management section 7). Changes QG-01 execution policy, QG-09 regression wording, T-218 and the operating model. WP-012 regression, no package dependency or size change, no feature, AC, contract, architecture, authorization or release-scope change. Frozen test-source hash regenerated; all original T IDs and scope selections remain. No OPEN or OD resolved. Existing approvals for product release are unchanged.

Historical successful CI runs 49031539725, 49032298846 and 48956484048: mean E2E 210 s, SQL 86 s, UI 54 s, build 28 s, static 52 s, unit 28 s. Eligible tooling PRs save approximately 378 runner seconds (not elapsed time). Full verification may take longer because expensive jobs wait for static/unit. The separate E2E build costs 1–2 s and its backend differs from S4; reuse rejected. Combining SQL and browser databases risks cross-test state and is deferred. Existing pnpm cache retained; Playwright cache keyed by OS, architecture and exact lockfile, install remains mandatory.

Options: accept narrow PR-only exemptions with full main/manual/release checks (owner selected); defer (retain current latency); reject (retain current CI). Unknown paths, mixed runtime/tooling, rename, delete, type change, malformed inputs and 300+ files force full. Dashboard runtime changes force full; only exact research data files qualify for SQL exemption. Release candidates must be identified by release or release-candidate label, release/ branch or manual CI, and all main pushes are full. Required verify accepts only permitted skips after successful classifier/static/unit. Existing deployment workflows unchanged.

Independent review and actual CI evidence remain outstanding until recorded in the PR. No test success or measured optimization claimed here.
