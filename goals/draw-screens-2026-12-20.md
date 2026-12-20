# Goal: draw the new screens and redraw the changed ones, default theme only (2026-12-20)

## Description

Draw every screen that has a screen-index row but no drawing (SCR-071 to SCR-110, 40 screens, UI-147 to UI-186) and
redraw the drawn screens whose design changed since they were drawn. Only the default theme is drawn: dark, in the two
surfaces glass and solid. The light themes are not drawn. In scope: drawing files, `canvas.json`, the inventory rows
and the dark-only mode of `themes.py`. Out of scope: app code, light-theme drawings, republishing the design canvas
artifact, new tests (D-729). Done: each new and each changed screen has a dark glass and a dark solid drawing, on the
canvas and in the inventory, merged on green `verify`. Covers A1-A6.

## Context

Request: 2026-12-20, "Create a new goal runner goal to draw new screens and to redraw which changed, only for default theme, glass and solid, then run it with goal runner auto merge".
Objective: the design drawings match the screen index and the built screens, in dark glass and dark solid, nothing invented.
Project profile: CLAUDE.md (hard rules, Design source, Git and merge: `CLAUDE.md`); goals/run.md (batches of at most 5, merge on green); docs/ui-inventory/inventory.md (rows, status, totals; header names the four themes); docs/ui-inventory/drawings/kit.py, themes.py, canvas.json, gen-ui-138-145.py, gen-ui-146.py (how earlier screens were drawn); packages/tokens/src/web.css (default is dark glass, line 3); docs/flow-05/screens.md (index rows 118-148, 49 detail sections, none for SCR-071 to SCR-110); docs/goal-progress.md (progress log, PR #296 drew UI-138 to UI-145 the same way); planning/README.md.
Tests answer: Skip new tests by D-729 (owner, 2026-12-15); fix any existing test a change breaks (`tests/docs/presentation.test.mjs` reads the canvas and the inventory); no test gap rows are needed for drawings.
Decided / Rulings:

- Ruling: default theme = dark; "glass and solid" = the two surfaces. Dark glass is the base drawing (`UI-nnn.dc.html`), dark solid is derived by `themes.py` (`UI-nnn-dark-solid.dc.html`). Light glass and light solid are not drawn — `packages/tokens/src/web.css:3` and `docs/ui-inventory/inventory.md` header — cost if wrong: light drawings missing (ask to add later).
- Ruling: "new" = a screen index row (`docs/flow-05/screens.md`) with no drawing: SCR-071 to SCR-110 → UI-147 to UI-186 in screen order (UI-146 is SCR-070) — cost if wrong: renumber.
- Ruling: "changed" = a drawn UI-001 to UI-146 whose screen spec or built screen changed after its drawing, found by the audit task G1 (git history of `docs/flow-05/screens.md`, `apps/web/src/domains/*/ui`, `apps/web/src/ui-kit` since the drawing commit, drawings last changed 2026-12-19 `5ffd71e`). Known seeds: UI-036 (Task 213 weekly budget section, #332), UI-010 and UI-018 (Tasks 246 finish states, 768 equipment tags, #370), UI-145 (Task 334 scan fallback sheet), UI-004/UI-005 if the audit shows meal-slot or finish-state changes — cost if wrong: a stale drawing stays.
- Ruling: SCR-071 to SCR-110 have no detail section in `screens.md`. Each is drawn from its index row (name, route, domain, features), the feature record in `docs/flow-02/feature-register.md` and the planning tasks of its epic. A fact the sources do not give (a threshold, a rule, a provider name, a price) is drawn as neutral Romanian sample text marked "exemplu" and logged as an open item on the task, never invented as a rule (CLAUDE.md Hard rules › Facts).
- Ruling: redrawn screens keep their old light files (deleting files is a stop condition); the inventory notes that the light drawings of those screens are stale — cost if wrong: light and dark differ until someone redraws light.
- Ruling: the design canvas artifact (`https://claude.ai/artifact/Wmi4CqvBEPiVDLMuk3Wh1p`) is not republished by this run (outward-facing, owner decision); the repo files are the deliverable.
- Ruling: plan is mixed — G1 and G6 inline, G2 to G5 up to 3 workers in worktrees (disjoint files); drawing text output is large, so workers save the main session's context — cost if wrong: higher tokens than sequential; the estimate is logged before starting. Maker ran 2026-12-20.
- Ruling: auto merge on green `verify`, per pull request, parent only (owner, 2026-12-20 request; goals/run.md Merge).
- Hot files: `canvas.json`, `inventory.md`, `docs/goal-progress.md` are edited only by G6 (and the progress PR); G2 to G5 write only their own `gen-ui-*.py` and `UI-nnn.dc.html` files.

Flows: build = `.claude/skills/build/SKILL.md`; design (draw a screen from tokens and kit, compare) = `docs/ui-inventory/drawings/kit.py` plus `.claude/skills/impeccable/SKILL.md`; review = `.claude/skills/review/SKILL.md` and `.claude/skills/web-design-guidelines/SKILL.md`, by a non-writer; docs = `.claude/skills/documentation/SKILL.md`.
Commands (Local set; CI runs the rest): pnpm lint | cheap | Local, S0 | all; pnpm format:check | cheap | Local, S0 | all; pnpm typecheck | cheap | Local, S0 | all; pnpm docs:check | cheap | Local, S0 | full history; pnpm check:ids | cheap | S0 | all; pnpm test:ci-matchers | cheap | S0 | all; node .claude/scripts/check-agent-files.mjs | cheap | Local | all; pnpm exec vitest run tests/docs/presentation.test.mjs | medium | Local | when `canvas.json` or `inventory.md` change. CI: verify (S0-S5). Affected scope: changed files under `docs/ui-inventory/` and `goals/`; no package folder changes, so the app build and SQL tests are `not run: unaffected`.
Hard rules the work touches: text in Romanian (drawings show Romanian copy); no invented domain, legal or provider fact; no network origin (no web fonts, images or scripts from outside); design tokens only from `packages/tokens/src/web.css`; precedence: the design-system artifact wins over the repo tokens; no journal content or personal data in sample text.
Stop conditions: destroying data or files (no drawing is deleted); a security-sensitive action; an unknown fact (becomes an open item on the task); a check failing outside the work.

Starting points (read first): docs/ui-inventory/drawings/kit.py (helpers: page, H1, sec, group, banner, btn1, btn3, write); docs/ui-inventory/drawings/gen-ui-146.py (one screen, copy this); docs/ui-inventory/drawings/gen-ui-138-145.py (eight screens in one script); docs/ui-inventory/drawings/themes.py (transform per theme, glob `UI-[0-9][0-9][0-9]`); docs/ui-inventory/drawings/canvas.json (board per file: title, x, y, w 390, h 844; dark glass at y band 0, dark solid at y band 6300); docs/flow-05/screens.md rows 118-148 (index); docs/flow-02/feature-register.md (feature names).

## Asks

- A1: draw every undrawn screen (SCR-071 to SCR-110, UI-147 to UI-186) in dark glass.
- A2: draw every undrawn screen in dark solid.
- A3: find the drawn screens that changed and redraw them in dark glass and dark solid.
- A4: draw only the default theme: no new or redrawn light glass or light solid file.
- A5: put every new and redrawn drawing on the canvas and in the inventory (rows, status, totals).
- A6: merge each pull request on green `verify`; log task, PR and status in docs/goal-progress.md.

## Tasks

| ID  | Task                                                                                                                                                                  | Files                                                                                          | Needs          | Example                                           | Flow          | Agent                                                                                                                                         | Mechanical | Status |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------ |
| G1  | Change audit: list the changed drawn screens with the reason; give `themes.py` a theme argument so `dark-solid` alone can be generated                                | docs/ui-inventory/drawings/themes.py, this goal file (Log)                                     | none           | themes.py main block                              | build, design | main session — 1-2 files, example to copy; skills build                                                                                       | no         | verified |
| G2  | Draw SCR-071 to SCR-083 as UI-147 to UI-159 (scan, custom foods, Nutri-Score, compare, add meal, entry time, rating, verified filter, meal targets, weekly budget, training schedule, weekly meal plan, training-aware plan) | docs/ui-inventory/drawings/gen-ui-147-159.py, docs/ui-inventory/drawings/UI-147..159.dc.html    | none           | gen-ui-138-145.py, gen-ui-146.py                  | design        | general-purpose — no drawing agent in .claude/agents/; reviewer is accessibility-tester — .claude/agents/accessibility-tester.md; skills impeccable, web-design-guidelines | no         | verified |
| G3  | Draw SCR-084 to SCR-097 as UI-160 to UI-173 (fuel top-ups, meal-slot selection, plan review, prep session, recipe, options, meal ideas, grocery list, recipe link, tablet check, weekly recall, widget, computer, personalisation) | docs/ui-inventory/drawings/gen-ui-160-173.py, docs/ui-inventory/drawings/UI-160..173.dc.html    | none           | gen-ui-138-145.py, gen-ui-146.py                  | design        | general-purpose — same pick as G2; reviewer accessibility-tester; skills impeccable, web-design-guidelines                                      | no         | verified |
| G4  | Draw SCR-098 to SCR-110 as UI-174 to UI-186 (trends, activity sync, Kitchen Mode, recipe library, goal plans, delivery, sharing, specialist, export, support, scan report, chat, training places) | docs/ui-inventory/drawings/gen-ui-174-186.py, docs/ui-inventory/drawings/UI-174..186.dc.html    | none           | gen-ui-138-145.py, gen-ui-146.py                  | design        | general-purpose — same pick as G2; reviewer accessibility-tester; skills impeccable, web-design-guidelines                                      | no         | verified |
| G5  | Redraw the changed screens found by G1 in dark glass (edit the base drawing so it shows the built change)                                                             | docs/ui-inventory/drawings/UI-nnn.dc.html of the G1 list (known seeds UI-036, UI-010, UI-018, UI-145), gen scripts if one exists | G1             | gen-ui-146.py; the built screen named by G1       | design        | general-purpose — same pick as G2; reviewer accessibility-tester; skills impeccable, web-design-guidelines                                      | no         | verified |
| G6  | Integrate: generate `dark-solid` for G2 to G5, add the boards to `canvas.json`, add inventory rows and statuses, update totals and the header, progress log            | docs/ui-inventory/drawings/UI-nnn-dark-solid.dc.html, canvas.json, docs/ui-inventory/inventory.md, docs/goal-progress.md | G1, G2, G3, G4, G5 | PR #296 (UI-138 to UI-145 rows, boards, themes)   | build, docs   | main session — hot files, one writer; review by accessibility-tester then code-reviewer — .claude/agents/; skills documentation               | no         | verified |

## Checks

C1: the audit lists the changed drawn screens, each with the change and its source (G1; covers A3).

- Command: `grep -c "^- audit: UI-" goals/draw-screens-2026-12-20.md` (Log lines `audit: UI-nnn — change — source`; at least the four known seeds each have a line or a `no change` line)
- Fix agent: general-purpose

C2: `themes.py` can generate dark solid alone (G1; covers A4).

- Command: `mkdir -p /tmp/dsx && python3 docs/ui-inventory/drawings/themes.py docs/ui-inventory/drawings /tmp/dsx dark-solid && ls /tmp/dsx | grep -c light; test "$(ls /tmp/dsx | grep -c light)" = 0` (exit 0 passes)
- Fix agent: general-purpose

C3: every new screen has a dark glass base drawing (G2, G3, G4; covers A1).

- Command: `for n in $(seq 147 186); do test -s docs/ui-inventory/drawings/UI-$n.dc.html || { echo missing UI-$n; exit 1; }; done`
- Fix agent: general-purpose

C4: every drawing is a 390 by 844 board with a Romanian title naming its screen id, with no outside origin and no light-theme token (G2 to G5; covers A1, A4).

- Command: `for f in docs/ui-inventory/drawings/UI-1[4-8][0-9].dc.html; do case $f in *UI-14[0-6]*) continue;; esac; grep -q 'width:390px;height:844px' $f && grep -q '<html lang="ro">' $f && grep -q 'SCR-' $f && ! grep -Eq 'https?://|@import|<img' $f || { echo bad $f; exit 1; }; done`
- Fix agent: general-purpose

C5: every new and redrawn screen has a dark solid drawing and no new light file exists (G6; covers A2, A4).

- Command: `for n in $(seq 147 186); do test -s docs/ui-inventory/drawings/UI-$n-dark-solid.dc.html || exit 1; done; test -z "$(git status --porcelain docs/ui-inventory/drawings | grep -E 'UI-1(4[7-9]|[5-8][0-9])-light')" && test -z "$(git diff origin/main --name-only -- docs/ui-inventory/drawings | grep -E 'UI-1(4[7-9]|[5-8][0-9])-light|-light-(glass|solid)' )"` (exit 0 passes)
- Fix agent: general-purpose

C6: each redrawn screen has a changed base drawing and a regenerated dark solid file (G5, G6; covers A3).

- Command: `git diff origin/main --name-only -- docs/ui-inventory/drawings | grep -c "dark-solid"` is at least 40 (new) plus the redrawn count in the G1 list; the G1 list ids each appear in `git diff origin/main --name-only` with both `UI-nnn.dc.html` and `UI-nnn-dark-solid.dc.html`
- Fix agent: general-purpose

C7: the canvas has a board for each new and redrawn drawing, with the title format of earlier boards (G6; covers A5).

- Command: `python3 -I -c "import json;b=json.load(open('docs/ui-inventory/drawings/canvas.json'))['boards'];miss=[n for n in range(147,187) for f in (f'UI-{n}.dc.html',f'UI-{n}-dark-solid.dc.html') if f not in b];print(miss);raise SystemExit(1 if miss else 0)"`
- Fix agent: general-purpose

C8: the inventory has rows UI-147 to UI-186 with status `drawn (dark glass, dark solid)`, the totals and the header are updated, and redrawn screens carry a note that their light drawings are stale (G6; covers A5).

- Command: `for n in $(seq 147 186); do grep -q "^| UI-$n |" docs/ui-inventory/inventory.md || exit 1; done; grep -c "dark glass, dark solid" docs/ui-inventory/inventory.md`
- Fix agent: general-purpose

C9: standard block, cheap then medium, scoped to the changed files (every PR).

- Command: `pnpm lint && pnpm format:check && pnpm typecheck && pnpm docs:check && pnpm check:ids && pnpm test:ci-matchers && node .claude/scripts/check-agent-files.mjs && pnpm exec vitest run tests/docs/presentation.test.mjs`
- Fix agent: general-purpose

C10: independent review of the drawings against the request, the tokens and accessibility (a non-writer; covers A1-A5).

- Evidence: review report by accessibility-tester then code-reviewer on `git diff <base>...HEAD`: text contrast on dark glass and dark solid, tap targets at least 44 px, Romanian copy, "exemplu" marks on unsourced facts, no light-theme drawing added, no deleted file.
- Fix agent: general-purpose

C11: bookkeeping: `docs/goal-progress.md` has a row per PR; pull requests merged with `verify` green (covers A6).

- Evidence: `gh api repos/chiriacsergiucs-v2/reps/pulls/<n> --jq '.state,.merged_at'` for each PR shows `closed` and a merge time, quoted in the report.
- Fix agent: general-purpose

Results table:

| command | scope | SHA | result | time |
| ------- | ----- | --- | ------ | ---- |
| C9 block (lint, format:check, typecheck, docs:check, check:ids, test:ci-matchers, check-agent-files, presentation test) | docs/ui-inventory, goals | G6 commit | exit 0 | 2026-12-20 |
| C3, C4 loops | UI-147..186 | G4 commit | pass | 2026-12-20 |

## Limits

Max loops: 5. Max pushes per task: 3 (goal-runner Push budget). Batches: G1 to G5 are one batch (G2 to G4 in parallel worktrees, one PR, one commit per task); G6 is the second batch after the first is merged.

## Log

- 2026-12-20: goal built.
- audit: UI-036 — weekly budget section added to the goals screen — Task 213, f0b428f (apps/web/src/domains/food/ui/BudgetSection.tsx)
- audit: UI-010 — "Offline" and "Draft kept" finish-state tags on the active workout — Task 246, 841f169 (ActiveWorkoutScreen.tsx)
- audit: UI-139 — "save as picture" action on the weekly summary and the recall sheet — Tasks 223 e6a8375 and 222 b6eeaa4 (WeeklySummary.tsx, RecallSheet.tsx)
- audit: UI-018 — no change (Task 768 equipment tags is data only, no screen file touched) — 841f169
- audit: UI-145 — no change since drawn — no commit on ScanFallbackSheet.tsx after 5ffd71e
- audit: UI-004 — not redrawn: Task 759 (b/c dashboard specs) is a mobile renderer, no web look change found; unverified visually
- Ruling: branch is fixed by the environment (claude/exciting-sagan-2z26ay), so workers write disjoint files in the shared checkout, no worktrees, and the parent commits one commit per task; one PR for the batch, G6 after its merge — cost if wrong: none.
- G1 done: themes.py takes an optional theme list (python3 themes.py <src> <dst> dark-solid); C2 passes.
- open items for the owner (no source gives these, so they are drawn as "exemplu"): the Nutri-Score grading, any carb timing or prep ordering rule, delivery provider names, support tier terms.
- G2-G4 drawn by workers, rendered to a contact sheet and read by the parent: all 40 boards show; on UI-148, 154, 155, 160, 161, 163, 175, 177 to 180 and 184 the last controls continue under the tab bar (page content is longer than one screen). Debt: not shortened, reads as a scrolled page.
- G5: UI-036 is drawn in a scrolled state (goals form partly above the fold) so the budget section is visible.
- G6: dark solid generated for UI-147..186 and UI-010, UI-036, UI-139; canvas boards added at y 28000 (glass) and 33000 (solid); inventory rows and totals; progress row.
- Debt: the design canvas artifact is not republished; light drawings of UI-010, UI-036, UI-139 are stale; the tab bar choice for settings screens (UI-169 to UI-173) is a guess (Jurnal).
