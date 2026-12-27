# Fix-and-clean run 4: audit ledger (reps)

Base: `main` after #534. Branch: `claude/fc4-reps-audit`. Status values: todo, building, built, merged, held, deferred.
Source: six report-only audits, 2026-12-26 (static reading; nothing run on a device or database). Rows the ready ledger
(`goals/fc4-reps-ready.md`) covers are left out. Paths in short form are under `apps/*/src` or `packages/*/src`.
Deferred: waits for the ready pull request (migration numbers, shared planning files).

## Batches

| Batch | Rows | Status |
| ----- | ---- | ------ |
| B1 strength | UI-3 UI-4 COR-5 COR-6 COR-7 COR-9 MOB-5 MOB-6 | merged (#539) |
| B2 mobile forms | MOB-4 MOB-7 MOB-9 MOB-10 (not grocery) MOB-17 MOB-19 COR-3 (mobile) | merged (#539) |
| B3 mobile screens and kit | MOB-1 MOB-2 MOB-3 MOB-8 MOB-10 (grocery) MOB-11 MOB-12 MOB-14 MOB-16 MOB-18 MOB-20 COR-1 COR-2 (mobile) | merged (#539) |
| B4 web recipes | UI-1 UI-6 (food) UI-7 UI-9 (plan builder) UI-17 COR-1 COR-2 COR-3 COR-8 (web) | merged (#539) |
| B5 web screens | UI-2 UI-5 UI-6 (social) UI-8 UI-9 (friends) UI-10 UI-12 UI-13 UI-14 UI-15 | merged (#539) |
| B6 scripts, packages, icons | SEC-6 COR-10 ARC-6 ARC-7 ARC-9 ARC-13 | merged (#539) |
| B7 shared code (after B1-B6 merge locally) | ARC-1 ARC-2 ARC-3 ARC-4 ARC-5 ARC-10 ARC-11 ARC-12 | merged (#539) |
| D1 migrations (after ready merge) | SEC-1 SEC-3 SEC-4 SEC-5 COR-3 COR-4 | built in `goals/run-2026-12-27.md` |
| D2 docs (after ready merge) | DOC-1 to DOC-5, DOC-7 to DOC-10, DOC-12 to DOC-15 | built in `goals/run-2026-12-27.md` |
| D3 consent notice | SEC-2 | held: the owner approves the wording |

## Rows

| Id | Tier | Effort | Where | Problem and acceptance | Conf |
| -- | ---- | ------ | ----- | ---------------------- | ---- |
| SEC-1 | Should | S | `20261231160100_consent_circle_commands.sql:42`, ADR-044 | Circle events stay readable after the guardian withdraws health consent | owner: block reads too |
| SEC-2 | Should | S | `packages/i18n/src/ro-identity.ts:14` | Health consent text does not name child events or questionnaire answers | owner: separate notice, legal item 54 |
| SEC-3 | Nice | S | `20261231160100…:41`, `domain-consent/data/circle.ts:102` | Members can read other members' account id; column grant plus definer read | 85 |
| SEC-4 | Nice | S | `20261231170000…:8` | Access copy of a blocked account reveals the block | owner: leave block record out |
| SEC-5 | Nice | S | `20261231160100…:164` | No time bound on logged events, no member or event cap | owner: max 24 h ahead, 1 year back, 20 members |
| SEC-6 | Nice | S | `scripts/ops/import-l12-recipes.mjs:245`, `import-usda-foods.mjs:19` | Parsers inherit `REPS_DB_URL`; static downloads not hash-pinned | 90 |
| COR-1 | Must | M | grocery screens, `…098900_food_grocery_merge_by_food.sql:71` | Copied recipes have no ingredient rows: name them as not included | 90 |
| COR-2 | Should | S | PrepSessionScreen (web, mobile) | Same notice on the prep ingredient card | 90 |
| COR-3 | Should | M | RecipeBuilderScreen (web, mobile), `app-core/recipe.ts:54` | Editing a copy hides and erases its ingredient lines | owner: keep copied text in its own column (D1) |
| COR-4 | Should | M | `…096710_food_recipe_filters.sql:173` | Library search needs whole words and exact diacritics | 90 |
| COR-5 | Should | S | strength `catalog.tsx:39`, `ExerciseCatalog.tsx:41` | Failed search looks like no match: show error and retry (also UI-3, MOB-6) | 95 |
| COR-6 | Should | S | `ExerciseCatalog.tsx:65` (mobile) | "Equipment not saved" never seen (also MOB-5) | 90 |
| COR-7 | Nice | S | `catalog.tsx:68` | Save failure shown with success tone | 95 |
| COR-8 | Nice | S | `RecipeLibraryScreen.tsx:128` | 50-row cap reported as the total | 90 |
| COR-9 | Nice | S | `WorkoutStartCard.tsx:35` | Failed session read hides the last workout | 85 |
| COR-10 | Nice | S | `scripts/ops/import-l12-recipes.mjs:170` | Duplicate dish title uncounted; written count lost on failure | 85 |
| UI-1 | Should | S | `RecipeLibraryScreen.tsx:93` | Stale results shown for a new query | 95 |
| UI-2 | Should | S | `PlanReviewScreen.tsx:182` | Old success or error stays after changing day | 92 |
| UI-3 | Should | S | `catalog.tsx:39` | See COR-5; announce result count | 92 |
| UI-4 | Should | S | `catalog.tsx:84` | Native disabled button drops focus: use kit Button | 85 |
| UI-5 | Should | S | `BarcodeScanScreen.tsx:87` | Own-food result not focused or announced | 88 |
| UI-6 | Should | S | recipe library, meal ideas, friend request, friends list | Refused submit does not move focus to the field | 85 |
| UI-7 | Should | S | `PlanBuilderScreen.tsx:173` | Generated preview not focused | 85 |
| UI-8 | Should | S | `FriendsListScreen.tsx:113` | Refusal shown far from the pressed control | 85 |
| UI-9 | Should | S | plan builder, friends list | Two or more primary buttons at once | 80 |
| UI-10 | Nice | M | `KitchenModeScreen.tsx:61` | Step change cancels the timer; no end signal | 80 |
| UI-11 | Nice | S | `QuestionnairePrompt.tsx:123` | Typed answers lost on route change | 70, held |
| UI-12 | Nice | S | `RecipeScreen.tsx:94` | Failed day re-read hides totals | 90 |
| UI-13 | Nice | S | `PlanReviewScreen.tsx:307` | Swap dialog error has no retry | 92 |
| UI-14 | Nice | S | `GroupScreen.tsx:42` | Loading state has no h1 | 90 |
| UI-15 | Nice | S | group and friends links | Missing `link link--standalone` class | 85 |
| UI-16 | Nice | S | `ui-kit/base.css:4` | Tap highlight colour | 60, held |
| UI-17 | Nice | S | search fields | No search keyboard | 75, built with B4 (attribute only) |
| MOB-1 | Should | S | `KitchenModeScreen.tsx:55` | Android step change not spoken | 92 |
| MOB-2 | Should | S | `IconButton.tsx:37`, `modal-focus.ts:19` | Focus returns to the wrong control after a sheet | 85 |
| MOB-3 | Should | S | `GroceryScreen.tsx:108` | Ticking unmounts menus and reloads the list | 88 |
| MOB-4 | Should | S | recipe builder and link screens | Fields editable while saving; typed text dropped | 90 |
| MOB-7 | Should | M | `IngredientLines.tsx:42` | All own foods drawn per line without search | 82 |
| MOB-8 | Should | M | `TrendsScreen.tsx:72` | A year mounts hundreds of rows | 80 |
| MOB-9 | Should | S | `PlanBuilderScreen.tsx:179` | Generated preview not announced | 85 |
| MOB-10 | Should | M | recipe builder, grocery, plan | New forms skip `useSubmitErrors` | 85 |
| MOB-11 | Should | S | `PlanReviewScreen.tsx:77` | Banners stay after changing day; no retry | 90 |
| MOB-12 | Nice | S | `PresetList.tsx:20` | Half widgets at large font | 90 |
| MOB-13 | Nice | S | recipe editors | Discard prompt may show on session end | 55, held |
| MOB-14 | Nice | S | `BottomSheet.tsx:41` | Closed sheets mounted per row | 85 |
| MOB-15 | Nice | M | `dashboard/Host.tsx:311` | Drag cannot auto-scroll | 60, held |
| MOB-16 | Nice | S | `KitchenModeScreen.tsx:57` | Haptic at timer end (no sound) | 80 |
| MOB-17 | Nice | S | recipe builder, layout tools sheets | Outside tap drops typed text | 88 |
| MOB-18 | Nice | S | `GroceryScreen.tsx:314` | Empty build shows the generic error | 80 |
| MOB-19 | Nice | S | `PlanBuilderScreen.tsx:345` | Repeated checkbox names | 80 |
| MOB-20 | Nice | S | `TrendsScreen.tsx:64` | Toggle has no expanded state | 85 |
| ARC-1 | Should | M | command and field wording in both apps | Move to `@reps/app-core` | 90 |
| ARC-2 | Should | S | `i18n/food-keys.ts:75`, `app-core` | One base command-message mapper | 80 |
| ARC-3 | Should | M | helpers and key maps in both apps | Move to app-core or domain model | 85 |
| ARC-4 | Should | L | dashboard widget catalogues | Shared reads and view models | 80 |
| ARC-5 | Should | M | `TargetProgress.tsx:20`, `DaySections.tsx:149` | Shared line builder; `ro-RO` format as web, keep the lines' error state | 80 |
| ARC-6 | Should | S | `ui-kit/Icon.tsx:30`, `tokens/icons.ts` | `trash` and `pencil` paths differ: align to the design artifact | 85 |
| ARC-7 | Should | S | `feature-constants.ts`, `features.ts:129` | One shared enabled-feature list | 80 |
| ARC-8 | Should | L | both ActiveWorkoutScreen | Workout orchestration into the domain model | 60, held |
| ARC-9 | Nice | S | web `device-store/index.ts:212` | Web record guard misses `createdAt` | 90 |
| ARC-10 | Nice | S | widget catalogues | Use `mondayOf` | 98 |
| ARC-11 | Nice | S | picture helpers | One canvas helper | 95 |
| ARC-12 | Nice | S | title components | One `ScreenTitle` in ui-kit | 95 |
| ARC-13 | Nice | S | `domain-coaching/package.json:16` | Unused dependency | 95 |
| ARC-14 | Should | S | `domain-food` day review | Built, no screen calls it: keep; needs a screen task | held |
| ARC-15 | Nice | M | `domain-food/index.ts` | Unused exports | 65, held |
| ARC-16 | Nice | S | `tests/architecture/rules.ts:279` | app-core imports bypass the domain matrix (a test rule) | 75, held |
| ARC-17 | Nice | S | `apps/mobile/package.json:76` | Low and moderate audit advisories: keep | accepted |
| DOC-1 | Must | S | `planning/test-gaps.md:117-253` | Duplicated rows | 95 |
| DOC-2 | Should | S | `planning/test-gaps.md` | SQL rows whose tests exist | 85 |
| DOC-3 | Should | S | `planning/test-gaps.md:50` | Web badge test exists | 75 |
| DOC-4 | Should | S | tasks.json Task 920 | Stale "not merged" evidence | 90 |
| DOC-5 | Should | S | tasks.json Tasks 912, 913 | Stale evidence | 85 |
| DOC-6 | Nice | M | tasks.json, about 105 tasks | Bulk evidence refresh | 70, held |
| DOC-7 | Should | S | tasks.json Tasks 937-940 | Done with no evidence | 85 |
| DOC-8 | Should | M | tasks.json | #522 cited in no task | 65 |
| DOC-9 | Should | S | ADR index, ADR-031/032 | Folder state | 85 |
| DOC-10 | Should | S | ADR-039 | Folder state | 80 |
| DOC-11 | Should | S | ADR-032 | Phase 3 text vs built app | 75, held |
| DOC-12 | Nice | S | ADR-041 | Folder state | 65 |
| DOC-13 | Nice | S | CLAUDE.md, README.md | `goals/` described as frozen | 90 |
| DOC-14 | Nice | S | CLAUDE.md layout | `packages/app-core` missing | 90 |
| DOC-15 | Nice | S | ADR index totals | Stale counts | 90 |

Not built in B1-B7: SEC-6 hash pins (download hosts refused by the proxy), ARC-6 (the artifact has no `trash` or `pencil` path), ARC-13 (needs a domain-matrix change), ARC-4 in part (tag filter, plate shortcut state, base widgets). COR-3 moved to D1.
