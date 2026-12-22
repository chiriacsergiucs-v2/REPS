# Goal: goal-runner-design — draw or redraw the boards that are ready

A live goal file (owner request 2026-12-21), beside `goals/draw-screens-2026-12-20.md`, whose drawing rules and
helpers it reuses. It checks whether any board is ready to draw and needs it, then draws or redraws it. It writes
drawings and the inventory only.

## Target

Read again at each start. Two lists, built from the repository:

- **New:** a screen row of `docs/flow-05/screens.md` with no drawing (`docs/ui-inventory/inventory.md`,
  `docs/ui-inventory/drawings/canvas.json`).
- **Changed:** a drawn screen whose screen spec (`docs/flow-05/screens.md`), built screen (`apps/web/src/domains/*/ui`,
  `apps/web/src/ui-kit`) or tokens (`packages/tokens/src/web.css`; the design-system artifact wins) changed after the
  drawing's last commit (`git log` on the drawing file against those paths), or that a task record or the inventory
  marks stale.
- **Ready** means the screen has a row in the index and its facts are in the repository. A screen whose content
  depends on a fact the sources do not give is still drawn, with neutral Romanian sample text marked "exemplu" and an
  open item on its task (ruling of `goals/draw-screens-2026-12-20.md`); it is never blocked for that.
- Nothing in either list: the run reports `no board needs drawing` and stops; no file changes.

## Standing owner rules for the run

- Themes: default theme only, dark, in two surfaces, glass (base `UI-nnn.dc.html`) and solid (derived by
  `docs/ui-inventory/drawings/themes.py`, `UI-nnn-dark-solid.dc.html`). Light drawings are not drawn unless the owner
  names them; a redrawn screen keeps its old light files and the inventory notes they are stale. No drawing is deleted.
- Drawing helpers and examples: `docs/ui-inventory/drawings/kit.py`, `gen-ui-146.py`, `gen-ui-138-145.py`. Tokens only from
  `packages/tokens/src/web.css`; no outside origin; Romanian text; no personal data or journal content in sample text.
- Do not republish the design canvas artifact (outward-facing, owner decision); the repo files are the deliverable.
- Plan: sequential for up to 6 boards; above that, the plan is compared (sequential, batched, parallel, mixed) by estimated
  tokens per `CLAUDE.md` › Modes, and when it is not sequential the `maker:maker` skill picks the agents. Workers write only
  their own `gen-ui-*.py` and `UI-nnn*.dc.html`; `canvas.json`, `inventory.md` and `docs/goal-progress.md` are edited only by
  the host, once (hot files).
- Tests (D-729): no new tests; `tests/docs/presentation.test.mjs` reads the canvas and the inventory and must pass.
- Merge when `verify` is green (`goals/run.md` merge rule), one branch and one pull request per batch of at most five boards.
- Legal and stop conditions: `docs/flow-07/operating-model.md` §7.2 and §7.4.

## How to run

1. **Audit.** Build the New and Changed lists with the reason and source for each (one line per board). Report them in the chat.
2. **Draw.** New boards in dark glass from the index row, the feature record in `docs/flow-02/feature-register.md` and the
   tasks of its epic; changed boards by editing the base drawing so it shows the built change.
3. **Derive** dark solid for every drawn or redrawn board with `themes.py` (`dark-solid`).
4. **Integrate (host).** Add boards to `canvas.json` with the title format of earlier boards, rows and statuses to
   `docs/ui-inventory/inventory.md` (totals and header updated; a note for stale light drawings), one row per pull
   request to `docs/goal-progress.md`.
5. **Check.** Per drawing: 390 by 844 board, `<html lang="ro">`, a `SCR-` id, no `http(s)://`, `@import` or `<img`;
   every drawn id has `UI-nnn.dc.html` and `UI-nnn-dark-solid.dc.html`, a canvas board and an inventory row; no new
   light file; then the standard block (`CLAUDE.md` › Verify before done) and
   `pnpm exec vitest run tests/docs/presentation.test.mjs`.
6. **Review** by a non-writer: contrast on dark glass and dark solid, tap targets of at least 44 px, Romanian copy,
   "exemplu" marks, no deleted file (`.claude/skills/review/SKILL.md`, `.claude/skills/web-design-guidelines/SKILL.md`).
7. **Pull request and merge**, then the end report: boards drawn, redrawn, skipped with a reason; pushed, merged, deployed
   and live-verified stated separately.

## Done when

- Every board of the target has a dark glass and a dark solid drawing, a canvas board and an inventory row, merged with
  `verify` green; or the run reported `no board needs drawing`.
