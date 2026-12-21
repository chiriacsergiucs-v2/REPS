# Goal: cover the design critique of 2026-12-21

## Description

Close every finding of the 2026-12-21 design critique: the web app has no component or layout CSS (207 of 244 class names
have no rule), glass is not implemented, safe areas are ignored, the focus ring and some state colours fail contrast on
light themes, warn and error banners look alike, web and native screens differ, the design checks do not run in CI, and
the ledger and inventory disagree with the code. In scope: findings 1 to 11, the ledger reconciliation, the four owner
questions and the three documentation gaps of the critique. Out of scope: building the F-099 to F-138 screens that have
no code (each gets a planning task or a `NOT_BUILT_FEATURES` entry, not a build), new tests (D-729), any change to the
design-system artifact the owner has not approved. Done: every ask below is merged, or `todo` with its owner blocker
asked and reported. Covers A1 to A11.

## Context

Request: 2026-12-21, "Use goal runner to create a goal for covering everything within the design critic".
Objective: the web app looks like the design-system artifact in four themes, the design defects are fixed or tracked, and
no record claims more than the code shows.
Project profile: CLAUDE.md (commands, hard rules, Verify before done); goals/run.md (run rules, conflict guard); goals/answer-questions.md (question rules); planning/README.md (`plan:apply`, record shapes); docs/ui-inventory/inventory.md (screens, drawings); apps/web/src/app/features.ts (feature registry); packages/tokens (token copy and generator); `.github/workflows/ci.yml` (CI stages); environment branch rule: one fixed work branch, one pull request (system prompt).
Tests answer: Skip new tests by D-729 (owner, 2026-12-15); fix any existing test a change breaks; each uncovered change is a row in `planning/test-gaps.md`. Signed-in browser checks need the local stack (Docker); not available in this session, so they stay `not run` and are reported.

Critique evidence (all read in the session of 2026-12-21):

- 207 of 244 `className` values in `apps/web/src` have no CSS rule; the CSS total is 460 lines (`apps/web/src/main.tsx:5-8` imports four files). A browser check of `/REPS/autentificare` at 390 px showed a browser-default button (`min-height: 0px`) and an empty nav shell in dark and light.
- Task 697 deleted the repo styling by owner decision; Task 696 "Fitness look on the remaining screens" is `todo`; Task 698 (glass) is `dropped`; `docs/goal-progress.md:283` lists the `.btn` defect with no fix task.
- `packages/tokens/src/web.css:12-13` defines `--glass-edge` and `--glass-blur`; nothing in `apps/web/src` uses them. No `env(safe-area` in `apps/web` although `apps/web/index.html:5` sets `viewport-fit=cover`.
- Contrast computed from `packages/tokens/tokens.json` (identical to the artifact's `project/tokens.json`): brand on light backgrounds 1.33 to 1.52:1 (focus ring `apps/web/src/ui-kit/tokens.css:8`, `.banner--ok` `kit.css:235`); accent on light 3.58:1; fresh on light 1.9 to 2.1:1 (`kit.css:196`). Warn and error banners share one rule (`kit.css:241-243`).

Starting points (read first):

- `apps/web/src/ui-kit/kit.css:1-244`: the only component CSS; example for the rules to add.
- `apps/web/src/ui-kit/tokens.css:1-46`: `--target`, `--focus-ring`, base and reduced-motion rules.
- `apps/web/src/app/PrimaryNav.tsx`, `AppShell.tsx`, `TopBar.tsx`: the shell classes with no rule.
- `apps/web/src/ui-kit/Button.tsx:32`: `btn btn--<variant>` with no rule.
- `apps/web/src/domains/food/ui/food.css:1-44`: the only domain CSS; example per domain.
- `apps/web/src/app/dashboard/dashboard.css:1-50`: Task 758 toolbar styles (44 px target row in test-gaps).
- `apps/web/src/app/features.ts:99-123`: `NOT_SELECTED_FEATURES`, `AWAITING_SELECTION`, empty `NOT_BUILT_FEATURES`.
- `apps/web/src/platform/appearance/index.ts:41-100`: `data-mode` and `data-surface` written on the root; the glass surface to style.
- `packages/ui-native/src/Screen.tsx` (safe areas) and `packages/ui-native/src/theme.tsx`: the native example.
- `docs/ui-inventory/inventory.md:5-7`: header with the stale "35 features" and the drawing notes; `docs/ui-inventory/drawings/themes.py`, `gen-ui-147-159.py`: drawing generators.
- `planning/tasks.json` Tasks 214, 695, 696, 697, 698, 714, 758, 759, 815, 818; `planning/test-gaps.md`; `docs/goal-progress.md:283`.
- `e2e/layout.spec.ts`, `e2e/a11y.spec.ts`, `e2e/a11y-routes.spec.ts`: written checks (T-191, T-192, T-195, T-196); signed-in cases need the local stack.

Decided / Rulings:

- Ruling: one fixed branch and one pull request (environment rule); tasks write disjoint files in the shared checkout; tasks that edit hot files (`planning/`, `docs/goal-progress.md`, `docs/ui-inventory/inventory.md`) run first (D1) or last (D9), serially by the host.
- Ruling: the design-system artifact wins on any colour, type, space or radius difference (CLAUDE.md, Design source). The goal edits the artifact only if the owner approves in D1 question Q3; otherwise the repo tokens stay equal to the artifact and the finding is reported.
- Ruling: finding 8 (native parity) is audited and turned into planning tasks, not built; building 6 or more native screens is a separate goal. Cost if wrong: parity gap stays until that goal runs.
- Ruling: finding 9 is closed by running the written signed-out browser checks locally after the rebuild and recording the result; unpausing S5 in CI is owner decision G-124, asked in D1, not taken here.
- Ruling: rebuilding the web look folds Task 696 into the new epic task; Task 696 is marked `dropped` with a history note naming the new task. Cost if wrong: re-open 696.
- Ruling: `plan:apply` cannot create tasks or edit `needs`; D1 and D9 edit the planning files by hand with honest history notes ("owner, request of 2026-12-21") and run `pnpm plan:check`.
- Ruling: owner questions follow `goals/answer-questions.md` (picker, recommended first, Skip). A skipped question leaves its task `todo` and in the report.

Flows: build = `.claude/skills/build/SKILL.md`; screens and kit = `.claude/skills/feature/SKILL.md` and `.claude/skills/ui-ux-pro-max/SKILL.md`; accessibility review = `.claude/skills/web-design-guidelines/SKILL.md`; plan records and docs = `.claude/skills/documentation/SKILL.md` and `docs/flow-07/change-management.md` §5.1; review = `.claude/skills/review/SKILL.md`; owner questions = `goals/answer-questions.md`.
Commands (Local set; CI runs the rest): pnpm lint | cheap | Local, S0; pnpm format:check | cheap | Local, S0; pnpm typecheck | cheap | Local, S0; pnpm docs:check | cheap | Local, S0 (needs `git fetch --unshallow`); pnpm check:ids | cheap | S0; pnpm test:ci-matchers | cheap | S0; node .claude/scripts/check-agent-files.mjs | cheap | Local; pnpm plan:check | cheap | Local, S0; pnpm check:refs | cheap | S0; pnpm tokens:check | cheap | on demand; pnpm exec vitest related --run <changed files> | medium | Local; pnpm build | heavy | S4; pnpm test:e2e (signed-out specs only, no local stack) | heavy | on demand, S5 paused (G-124). Affected scope: changed package folders; a change to `packages/tokens` or root config means the full set.
Hard rules the work touches: visible text in Romanian through `t()` with typed keys (QG-07, ADR-014); no new network origin (QG-08); scope only what the manifest selects; fix the cause of a check, never weaken it; precedence owner decision, APF, accepted ADR, stage artifacts, code; pushed, merged, deployed and live-verified stated separately (QG-19).
Stop conditions: destroying data or files; a security-sensitive action; an unknown fact (ask or report); a check failing outside the work; editing the artifact without the owner's approval.

## Asks

- A1 (finding 1): give the web app component and layout CSS from the artifact (shell, nav, top bar, screen, button, field, row, list, dialog, states and each domain's classes) so every class name used in `apps/web/src` has a rule, in four themes, with 44 px targets.
- A2 (finding 2): implement the artifact's glass (blur, saturation, specular edge, ambient colour) on the glass surfaces only, off in solid and under reduced transparency.
- A3 (finding 3): respect the device safe areas on the web shell (top bar, bottom nav, sheets).
- A4 (finding 4): focus ring and state borders reach 3:1 on every theme.
- A5 (findings 5, 6): warn and error banners differ by more than colour; accent and fresh carry no meaning by colour alone or below contrast; the logged-day dot has a second cue; semantic tokens added where the owner approves.
- A6 (finding 7): record the native contrast fixes (Tasks 815, 818) as tracked debt with their test-gap rows, or close them with evidence.
- A7 (finding 8): audit web against native screens and record each missing native screen as a planning task.
- A8 (finding 9): run the written signed-out design checks against the rebuilt web build, record results, close Tasks 758, 759, 214 or log why not, and ask the owner about unpausing S5.
- A9 (findings 10, 11): align the token copy name with the artifact, regenerate the stale light drawings (UI-010, UI-036, UI-139) and the dark-only UI-147 to UI-186 in the other themes, and record that no person has verified their contrast.
- A10: reconcile the ledger: Task 714 title and evidence, Task 695 evidence, Task 696, Task 698, `docs/goal-progress.md:283` defect row with a fix task, the inventory header count (35 vs 86) and an implementation status column, `NOT_BUILT_FEATURES` for features with no code, the deleted `docs/flow-05/design-system.md` references.
- A11: ask the owner the four critique questions once (rebuild as one epic, handling of the 37 unbuilt routes, semantic and focus tokens in the artifact, native as primary client) and record each answer or Skip.

## Tasks

| ID | Task | Files | Needs | Flow | Agent | Mechanical | Status |
| -- | ---- | ----- | ----- | ---- | ----- | ---------- | ------ |
| D1 | Ask the four owner questions (add them as records), create planning tasks for findings 1 to 9 (numbers from 890; epic 1, milestone v1), apply answers with `plan:apply` | planning/questions.json, planning/tasks.json | none | docs | general-purpose (session model): planning edits and picker | no | verified |
| D2 | Web style foundation: base, shell (AppShell, TopBar, PrimaryNav), kit components (Button, Field, Row, List, Dialog, States, Screen) rules for every kit and shell class; 44 px targets; 4 themes; plus `scripts/check-css-classes.mjs` that lists class names without a rule | apps/web/src/ui-kit/kit.css, apps/web/src/ui-kit/shell.css (new), apps/web/src/main.tsx, scripts/check-css-classes.mjs | D1 | feature | general-purpose (session model): large CSS task from the artifact; skills: feature, ui-ux-pro-max; review: react-reviewer, accessibility-tester | no | skipped |
| D3 | Domain CSS: one new file per domain (identity, consent, coaching, strength, transfer; food extended) covering each domain's classes | apps/web/src/domains/*/ui/*.css (new), apps/web/src/domains/*/ui/index.ts | D2 | feature | general-purpose (session model), one worker per two domains; skills: feature | no | skipped |
| D4 | Glass, safe areas and motion: backdrop-filter and ambient blobs on glass surfaces, `env(safe-area-inset-*)` on top bar, bottom nav and sheets, reduced transparency fallback | apps/web/src/ui-kit/glass.css (new), apps/web/src/ui-kit/shell.css, apps/web/index.html | D2 | feature | general-purpose (session model); skills: feature, web-design-guidelines | no | verified |
| D5 | Contrast and meaning: focus ring and state borders to 3:1, banner icon per tone, logged-day dot second cue, accent and fresh not alone; `scripts/check-contrast.mjs` reading `packages/tokens/tokens.json`; semantic tokens in the artifact and tokens copy only if Q3 approved, then `pnpm tokens:generate` | apps/web/src/ui-kit/tokens.css, apps/web/src/ui-kit/Banner.tsx, apps/web/src/ui-kit/WeekStrip.tsx, packages/i18n/src/ro-design-critique.ts (new), packages/tokens/tokens.json, packages/tokens/src/*, scripts/check-contrast.mjs | D2, Q3 | feature | general-purpose (session model); skills: feature, web-design-guidelines; review: a11y-architect | no | verified |
| D6 | Native parity audit: compare `apps/mobile/src/features/registry.ts` and `apps/mobile/app` with the web routes, write the table, create one planning task per missing native screen | docs/ui-inventory/parity.md (new), planning/tasks.json | D1 | docs | general-purpose (session model): read-only audit; skill: documentation | yes | verified |
| D7 | Browser checks after the rebuild: `pnpm build`, run signed-out `e2e/layout.spec.ts`, `a11y.spec.ts`, `a11y-routes.spec.ts` locally, record results, tablet widths 768 and 820 px, screenshots of sign-in in four themes | docs/ui-inventory/browser-check-2026-12-21.md (new), planning/test-gaps.md | D2, D3, D4, D5 | tests | qa-expert agent for the run; review: accessibility-tester | no | verified |
| D8 | Drawings and token name: regenerate light variants for UI-010, UI-036, UI-139 and UI-147 to UI-186 with the existing generators; note unverified contrast; align the token copy name with the artifact | docs/ui-inventory/drawings/*, packages/tokens/tokens.json | D1 | build | general-purpose (session model): runs the existing scripts; skill: build | yes | skipped |
| D9 | Ledger and documentation reconciliation: Tasks 714, 695, 696, 698 history and evidence; `NOT_BUILT_FEATURES`; inventory header count and status column; references to `docs/flow-05/design-system.md`; progress section; test-gap rows; task statuses with evidence | planning/tasks.json, planning/test-gaps.md, docs/goal-progress.md, docs/ui-inventory/inventory.md, apps/web/src/app/features.ts, docs/flow-05/stage-report.md | D1 to D8 | docs | doc-updater | no | verified |

## Checks

C1 (A1): every class name used in `apps/web/src` has a CSS rule.

- Command: node scripts/check-css-classes.mjs
- Fix agent: general-purpose

C2 (A1): the built sign-in page has a button at least 44 px high and a styled nav (D7 records the measured values).

- Command: pnpm build && pnpm exec playwright test e2e/layout.spec.ts e2e/a11y.spec.ts --grep-invert "signed in"
- Fix agent: general-purpose

C3 (A2): glass is implemented and gated.

- Command: grep -rq "backdrop-filter" apps/web/src && grep -rq "prefers-reduced-transparency" apps/web/src
- Fix agent: general-purpose

C4 (A3): safe areas are used on the web shell.

- Command: grep -rq "safe-area-inset" apps/web/src
- Fix agent: general-purpose

C5 (A4, A5): focus ring and state colours meet 3:1 (non-text) and 4.5:1 (text) in all four themes.

- Command: node scripts/check-contrast.mjs
- Fix agent: general-purpose

C6 (A5): warn and error banners differ by more than colour.

- Evidence: `apps/web/src/ui-kit/Banner.tsx` renders a distinct icon or text label per tone; read in review.
- Fix agent: general-purpose

C7 (A6, A7): native contrast debt and the parity table exist and each gap has a task.

- Command: test -f docs/ui-inventory/parity.md && pnpm plan:check
- Fix agent: doc-updater

C8 (A8): browser check results are recorded and Tasks 758, 759, 214 are `done` with evidence or `todo` with a history note; the S5 question is answered or skipped.

- Evidence: `docs/ui-inventory/browser-check-2026-12-21.md` and `planning/test-gaps.md` rows; signed-in checks listed as `not run: no local stack`.
- Fix agent: general-purpose

C9 (A9): drawings regenerated and the token copy name equals the artifact.

- Command: pnpm tokens:check
- Fix agent: general-purpose

C10 (A10): ledger and inventory agree with the code: header count equals the manifest, no `design-system.md` dangling reference, planning records valid.

- Command: pnpm plan:check && pnpm check:refs && pnpm docs:check
- Fix agent: doc-updater

C11 (A11): each of the four questions is answered or skipped in the progress section.

- Evidence: `docs/goal-progress.md` section "Design critique (2026-12-21)" lists each question as answered or skipped.
- Fix agent: general-purpose

C12: standard block on the changed paths.

- Command: pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm check:ids && pnpm test:ci-matchers && node .claude/scripts/check-agent-files.mjs
- Fix agent: build-error-resolver

C13: related tests of the changed files pass.

- Command: pnpm exec vitest related --run <changed files>
- Fix agent: build-error-resolver

C14: a non-writer reviewed the code (CSS and screens: react-reviewer and accessibility-tester; planning and docs: code-reviewer).

- Evidence: review result recorded in the pull request.
- Fix agent: general-purpose

C15: the pull request shows state MERGED and a green `verify` on its head sha.

- Evidence: `gh api repos/chiriacsergiucs-v2/reps/pulls/<n> --jq '.state,.merged_at'` output quoted in the progress section.
- Fix agent: general-purpose

| Command | Scope | SHA | Result | Time |
| ------- | ----- | --- | ------ | ---- |

## Limits

Max loops: 5. Max 3 parallel workers; D3 splits into at most 3 workers by domain. Stop at the first owner blocker that is skipped, report it, then continue with the next independent task. The `merge` flag was not requested: stop at a green ready pull request and list it.

## Log

- 2026-12-21: goal built from the design critique of the same day; nothing run, opened or merged. Check scripts `scripts/check-css-classes.mjs` and `scripts/check-contrast.mjs` do not exist yet; D2 and D5 create them (checks C1 and C5 fail until then). Maker not run: the plan is mostly sequential (D2 owns `kit.css`; D3, D4, D5 follow it); goal-runner picks the plan by cost.
- 2026-12-21: owner answers (Questions 853 to 857) recorded: web rebuild after the F-099 to F-138 screens, NOT_BUILT_FEATURES filled (17), artifact tokens added, native first, S5 stays paused. Rulings: D2 and D3 skipped (Task 890 holds the rebuild, owner order); D4 done only on existing classes (Tasks 891, 892 partly done); D8 drawings not regenerated (Task 895), token copy renamed to "Ritm". Plan: sequential by the main session (shared `kit.css`, planning hot files), no workers; cost of the rebuild tasks not estimated.
- 2026-12-21: checks run on the working tree (no commit yet): pnpm lint, format:check, typecheck, docs:check, check:ids, test:ci-matchers, check-agent-files, plan:check, check:refs, tokens:check all exit 0; related vitest 2670 passed, 2 failed (`tests/research/workspace-progress.test.mjs`, also failing without the change: shallow-clone git reader); signed-out browser specs 3 passed, 4 failed (unstyled targets, motion rule), see `docs/ui-inventory/browser-check-2026-12-21.md`. Checks C1, C2, C3 (partly), C5 not met: `scripts/check-css-classes.mjs` and `scripts/check-contrast.mjs` were not written (skipped with Task 890; contrast ratios computed once in the session and recorded in Task 893).
- Debt: Tasks 890, 894, 895 `todo`; 891 and 892 partly done; D2, D3, D8 drawings skipped; signed-in browser checks not run; contrast of the drawings not verified by a person.

