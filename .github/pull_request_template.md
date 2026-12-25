<!-- One package per pull request (operating-model.md §4.2). Delete nothing: write "none" where a section is empty. -->

## Package

- Work package: WP-<id> — <title>
- Scope: <in the approved scope, or Phase 1 under D-701>

## Proven

- Acceptance criteria (AC) and UI criteria (UIAC) proven, each with the test that proves it (under D-729: its
  `planning/test-gaps.md` row):
- T-### tests added or changed:

## Quality gates (`docs/flow-06/quality-gates.md`)

- [ ] QG-01 `verify` green on the head sha (no skip by commit message)
- [ ] QG-02 typecheck strict; no unexplained `any`, no `@ts-ignore`
- [ ] QG-04 lint with zero warnings
- [ ] QG-06 formatting
- [ ] QG-07 visible text through `t()`; no JSX text literals
- [ ] QG-08 dependencies: exact pins, lockfile committed, licences and telemetry checked (see below)
- [ ] QG-09 tests with the change (under D-729: rows in `planning/test-gaps.md`)
- [ ] QG-11 docs and id integrity (`pnpm docs:check`)
- [ ] QG-14 workflows: SHA-pinned actions, least privilege, no secrets on `pull_request`
- [ ] QG-20 quarantine list unchanged, or each new entry has an issue, owner and reason
- [ ] QG-24 traceability updated
- [ ] Other gates that apply to this package:

## Exceptions (common exception policy)

<!-- One line each: rule id; reason; scope (file or test); the planning task number that removes it (D-728). Rules marked
"no exceptions" cannot appear here. -->

none

## New dependencies

<!-- One line each: package@exact-version; purpose; licence; telemetry check (QG-08). -->

none

## Evidence ladder (operating-model.md §6)

<!-- pushed ≠ merged ≠ deployed ≠ live-verified; give the sha or run id for each, or "unverified". -->

- Local checks run (command and last line of output):
- Pushed:
- CI run (`verify`):
- Merged:
- Deployed:
- Live-verified:
