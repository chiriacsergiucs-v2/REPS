# Repository layout

Moved from `CLAUDE.md`, "Repository layout". Read it before you add, move or look for a file or a package. The target tree
is `docs/flow-04/domains.md` › Proposed repository tree (ADR-022).

- pnpm workspace (`pnpm-workspace.yaml`: `apps/*`, `packages/*`; `tsconfig.base.json`; ADR-032): `apps/web` the web app
  (`index.html`, `public/`, `vite.config.ts`, own `package.json`; `design/` the design-lab page, a second build into
  `dist/design/` (ADR-056); build output `apps/web/dist`); `packages/shared`
  (`@reps/shared`: kernel and the one console logger), `packages/i18n` (`@reps/i18n`), `packages/device`
  (`@reps/device`: the same-device store port; IndexedDB stays in `apps/web/src/platform/device-store`) and
  `packages/backend` (`@reps/backend`: the one network door and the commands, configured by `configureBackend`) and
  `packages/domain-<d>` (`@reps/domain-<d>`: the platform-neutral `src/{model,data,index.ts}` of each domain; its
  dependencies are the domain matrix, Task 704b), `packages/tokens` (`@reps/tokens`: the design-system artifact's
  `tokens.json` and the generated typed native theme), `packages/app-core` (`@reps/app-core`: wording and host helpers both apps need, ADR-041, and the setup wizard's rules and preset writes) and `packages/ui-native` (`@reps/ui-native`: the React Native kit,
  text through props), all source-only, no build step; `apps/mobile` (`@reps/mobile`: Expo and Expo Router, `app/` routes,
  `src/platform` the only place that imports `@reps/backend` and `@reps/device`; runbook `docs/runbooks/mobile-build.md`,
  Task 705)
- `apps/web/src/app` shell and feature registry; `apps/web/src/platform` web-only services (`setup.ts` hands the browser
  implementations to the packages); `apps/web/src/ui-kit` shared components; `apps/web/src/domains/<d>/{ui,index.ts}` the screens of
  each domain and its web composition
- `supabase/` migrations and SQL tests; `tests/` Vitest (also at the root, for the whole workspace); `e2e/` Playwright
  smoke, driving the built app by URL
- `planning/` the planning store: milestones, epics, tasks, questions and legal items (D-728)
- `docs/adr/` the ADR index and pending or in-progress ADRs; `docs/adr-done/` ADRs merged on `main` (D-731)
- `scripts/` docs, id, ledger and CI checks; `docs/` APF, baseline and stage artifacts; `goals/` goal and run
  files: the live ones are listed in `goals/README.md`, the rest is history
- `.claude/skills/` the seven skills and the owner skills beside them (D-733); `.claude/settings.json` permissions for the Commands table
  and the caveman SessionStart and UserPromptSubmit hooks (D-719); `.claude/hooks/` the session hooks it wires (owner request 2026-12-30): `compact-instructions.md` and
  `compact-state.sh` (what a compaction keeps, and the git state printed after it), `format-edit.mjs` (Prettier on each
  edited file) and `stop-check.mjs` (format, lint and type-check of changed files before a turn ends; blocks once),
  `cloud-bootstrap.sh` (recent commits and the wiki index at start; installs RTK in a cloud session),
  `guard.mjs` and `rtk.mjs` (see "Session memory, context and tools")
- `.claude/rules/` area rules that load only for matching files; `docs/wiki/` this wiki (`INDEX.md` lists the pages)
