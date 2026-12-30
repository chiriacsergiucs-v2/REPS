# Plan dashboard

An interactive dashboard over the planning store (`planning/`, described in `planning/README.md`) and the competitor
research (`docs/research/`). It is published beside the app and the FLOW 08 docs dashboard at `/REPS/dashboard-technical/plan/`
by `.github/workflows/pages.yml` (the original route `/REPS/dashboard/` is the presentation page,
`scripts/build-presentation.mjs`; the service worker leaves every path under `dashboard/` and `dashboard-technical/` to the network,
`src/app/pwa/sw.js`). It is a static site with no backend: nothing in it changes the repository.

## Parts

- `build-data.mjs`: writes three JSON files into `app/public/data/` (generated, not committed):
  - `planning.json`: the milestones, epics, tasks, questions and legal items of `planning/*.json`, and
    `planning/legal-findings.json` once `pnpm legal:check` has written it. Source quotes stay in the store; each record
    names its source files, and tasks, questions and legal items carry a short excerpt of their first source.
  - `plan.json`: the competitor research (apps, raw rows, catalogue, how each app implements a feature) and the names of
    the proposals the catalogue links to. Parsing contract: `../chain-of-thought-guide.md` section 4.
  - `research.json`: the research document's lines and headings, loaded only by the source views.
- `app/`: a React 19 + Vite app with its own `vite.config.ts` (base `/REPS/dashboard-technical/plan/`), hash routing, Romanian
  labels with an English toggle (`src/copy.ts`; the records themselves stay English), a dark and a light theme
  (`src/theme.css`, the Observatory look of `design-tokens.css`). `src/network.ts` is its one network door: it reads
  the datasets above and nothing else.
- `design-tokens.css`: the design tokens of the Observatory look.

## Views

| Route | View |
| --- | --- |
| `#/` | Milestones: the four milestones, their tasks by status, the open questions and legal warnings their tasks need |
| `#/etapa/<id>` | One milestone: its tasks by epic, every question it needs; its name and description can be edited |
| `#/epic/<n>` | One epic: its tasks by milestone, tasks of other epics that serve it, its questions, history |
| `#/fluxuri` | The web flows with their status (`docs/ui-inventory/web-flows.md`), what has no code and what was not reviewed |
| `#/sarcina/<n>` | One task: what it needs (questions with answers, tasks, acceptance, tests, legal warnings), evidence, history; status, milestone and pick can be changed |
| `#/intrebari` | Every open question, filtered by milestone, kind and status, with an answer box on each |
| `#/intrebare/<n>` | One question and the tasks and epics that need it |
| `#/legal`, `#/legal/<n>` | Legal items, the last legal check findings and how to run the check |
| `#/export` | The local changes and the export file |
| `#/harta` | The feature map: a branching tree of open epics (every branch drawn, pan and zoom; a selected box lights up the whole chain it opens), or (`?vedere=lista`) one box per epic in Done, Ready now, Unlocked next and Later (the first two lists follow `pnpm plan:ready`), what a box needs and unlocks, its screens, and a build or design request from the picked tasks |
| `#/competitori`, `#/CAT-…`, `#/RAW-…`, `#/linie/<n>`, `#/capitol/<n>` | The competitor research |

An old id (`#/WP-044`, `#/PF-001`, `#/OD-1`) opens the record it became (`was` in the store). Records are named in
plain words and a number ("Task 44"); old ids appear only in small text.

## Changing the plan from the dashboard

Answers, task status and milestone moves, milestone names and picked tasks are kept in the browser (localStorage)
until exported. Export downloads the file `planning/README.md` › Dashboard export describes; apply it with
`pnpm plan:apply <file>`. Only real changes are exported: an answer equal to the stored one, or a task left as it was,
is not in the file.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm plan:data` | Writes `app/public/data/planning.json`, `plan.json` and `research.json` |
| `pnpm plan:dev` | Data, then the Vite dev server for the app |
| `pnpm plan:build` | Data, then the production build into `app/dist/` (run by CI stage S4 and Pages) |

`pnpm lint`, `pnpm format:check` and `pnpm typecheck` cover the app and the data script like the rest of the code.
Tests: `tests/research/plan-dashboard-data.test.ts` (the data), `tests/ui/dashboard/` (jsdom views and the AccessLint
scan), `e2e/smoke.spec.ts` (Playwright, `docs/research/dashboard/playwright.config.ts`). After the planning store or
the research documents change, a push to `main` republishes the dashboard.
