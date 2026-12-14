# Plan dashboard

An interactive dashboard over the feature-plan research (`docs/research/`), made for walking a product owner through
the result: what the competing apps do, what is proposed for Ritm, in which order, and what has to be decided. It is
published beside the app and the FLOW 08 docs dashboard at `/RitM/dashboard/plan/` by `.github/workflows/pages.yml`
(the service worker leaves every path under `dashboard/` to the network, `src/app/pwa/sw.js`). Proposals only: nothing
in it approves anything.

## Parts

- `build-data.mjs`: reads the result documents and the goal state file and writes two JSON files, `plan.json` (every
  entity and edge: apps, raw rows, catalogue, entries, dependency graph, early decisions, ADR candidates, milestones,
  tasks, risks, open questions, matrix and sheet rows, checks, goal steps) and `research.json` (the research document's
  lines and headings, loaded only by the source views). Parsing contract: `../chain-of-thought-guide.md` section 4. The
  output folder `app/public/data/` is generated and not committed.
- `app/`: a React 19 + Vite app with its own `vite.config.ts` (base `/RitM/dashboard/plan/`), hash routing, Romanian
  labels with an English toggle (`src/copy.ts`; the research content stays English), a dark and a light theme
  (`src/theme.css`, the Observatory look of `design-tokens.css`), and six sections: Acasă (the story and the glossary),
  Competitori (app cards, coverage heatmap, catalogue, raw rows, chapters and lines of the research document),
  Propuneri (filterable proposal cards and the proposal and task pages), Drum (milestone timeline, dependency layers,
  early decisions, every task), Decizii (the ordered decision queue with a browser-only decision field and a JSON
  export, ADR candidates, open questions, risks, the approval sheet) and Încredere (check tables, VERIFY counts, goal
  steps). Decisions recorded in the browser stay there; the exported file is what the team carries into the repository
  by the procedure in `../ritm-execution-traceability.md` section 4.
- `design-tokens.css`: the design tokens of the Observatory look, mirrored from the design canvas
  (https://claude.ai/artifact/MJdqnQcg9BFtwNrRooJRxS, boards Story, Roadmap and Decision for the product-owner
  version).

- Start (`#/start`, `app/src/views/Start.tsx`): the five steps of the plan's own execution path (the traceability
  document, "Running the plan") with live status from the decision queue, the approved PT→WP mappings and the data; the
  tasks that name no open decision are computed, not listed by hand. It starts and approves nothing.

## Commands

| Command          | What it does                                                                     |
| ---------------- | -------------------------------------------------------------------------------- |
| `pnpm plan:data` | Writes `app/public/data/plan.json` and `research.json` from the result documents |
| `pnpm plan:dev`  | Data, then the Vite dev server for the app                                       |
| `pnpm plan:build` | Data, then the production build into `app/dist/` (run by CI stage S4 and Pages) |

`pnpm lint`, `pnpm format:check` and `pnpm typecheck` cover the app and the data script like the rest of the code
(`eslint.config.js`, `.prettierignore`, `tsconfig.json`). After the research documents change, `pnpm plan:build` and
a push to `main` republish the dashboard.
