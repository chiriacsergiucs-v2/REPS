# FLOW 04 — Contracts (second pass)

- Stage: RUN FLOW 04, second pass (04b), 2026-12-08. Data model: `data-model.md`; domains: `domains.md`; decisions:
  `adr/`, reconciled in `reconciliation.md`.
- **Revision 2027-01-02 (Tasks 339 and 1041; change class C4, cites ADR-042, ADR-009, ADR-010 and ADR-012):** adds C-ST-59
  `updateRoutineFromSession` and C-CO-29 to C-CO-32 (starter routine links; migrations `20270102520000` and
  `20270102530000`); §3 lists the functions. Impact: SQL, unit and find-it tests deferred (D-729, planning/test-gaps.md).
- **Revision 2027-01-01 (Tasks 767 and 1057; change class C4, cites ADR-042, ADR-063, ADR-009, ADR-010 and ADR-012):** adds
  C-ST-54 to C-ST-57 (routines, starter programs), C-FO-114 `listPlanTemplates`, C-BO-10 to C-BO-13 (body profile, preset
  rules); §3 lists the functions. `private.export_account` includes `strength_routines`. Also: C-ID-19 and C-ID-20 gain the kinds `water_reminder` and
  `workout_reminder` (`20270101140000`); C-ST-19 takes a unit-only equipment (`20270101150000`); C-FO-104 takes
  `targetKcal` (`20270101160000`); every onboarding mark is cleared once (`20270101170000`).
- **Revision 2026-12-30 (Tasks 497 to 499; change class C4, cites ADR-057, ADR-009, ADR-010 and ADR-012):** §2.8 adds C-DI-02 `publishProfile` (`discovery_publish_profile`), C-DI-03 `getOwnProfile` and C-DI-04 `getPublishedProfile` (view `discovery_published_profiles`); §3 lists them. Migration `20261231430000`. Additive (QG-10); no `anon` grant.
- **Revision 2026-12-30 (bounded reads; change class C4, cites ADR-009):** adds C-ST-53 `listRecentRecords` (`strength_recent_records(p_count integer)`, the heaviest load per C-ST-28 of the most recently trained exercises, own) and C-CH-24 `countSessionNotes` (`coaching_session_note_counts(p_session_ids uuid[])`, note counts without text, the rows C-CH-03 answers); §3 lists both. Migration `20261231420000`. Both invoker reads; no existing contract changes. Impact: tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-28 (Task 451; change class C4, cites ADR-025, ADR-034 and ADR-048):** adds C-FO-104 `applyPlanTemplate` (`food_apply_plan_template`) and the shared read-only table `food_plan_templates`; §3 lists the function. Structure only, no template row (Question 865). Migration `20261231400000`. Additive (QG-10). No client yet. Impact: SQL tests in `supabase/tests/food_plan_templates.sql`.
- **Revision 2026-12-28 (Task 933; change class C4, cites ADR-009, ADR-010 and ADR-012):** adds C-FO-105 `readDayReference` and C-FO-106 (age and sex on the device). C-PL-03 gains `referenceProfileStore` (IndexedDB `reps` version 6, store `referenceProfiles`; AsyncStorage prefix of the same name), one record per account, removed at sign-out. No migration, function or grant changes; `food_reference_values` and `food_catalog_products` are read as they are.
- **Revision 2026-12-28 (stored catalog data shown; change class C4, cites ADR-025):** C-FO-72, C-FO-73 and the favourites read also answer `CatalogProduct.category` (one of the 15 codes, or null). §2.4 adds C-FO-102 `readProductExtras` (migration `20261231370000`). Additive (QG-10). Impact: SQL in `catalog_extras_and_detail.sql`; unit and find-it tests deferred (D-729).
- **Revision 2026-12-28 (Task 234; change class C4, cites ADR-037 and its revision 2026-12-28):** §2.4 adds C-FO-103 `clearDayReview` (`food_clear_day_review`); §3 lists the function. Migration `20261231360000`. Screens: the client's mark on the food day and the trainer's read of it (web and native).
- **Revision 2026-12-28 (exercise catalog detail; change class C4, cites ADR-009, ADR-012 and ADR-021):** adds C-ST-52
  `getCatalogExercise` (migration `20261231380000`). C-ST-02 takes an optional `catalogExerciseId` (stored on the own
  exercise; the list read gains `catalogExerciseId`, backfilled by exact unambiguous name). The web CSP `img-src` adds
  `data:` for the illustrations; no network origin is added.
- **Revision 2026-12-28 (audit; change class C2):** C-ST-51 `CatalogExercise` also answers `muscles` (migration `20261231240000`). C-PL-04: a resent command the server refuses stays on the device with `refused` (the error kind) and `input: null` until the person closes the notice; `transfer_import_batch` keeps its own. Dates of `food_log_saved_meal`, `food_repeat_entry`, `food_set_day_reviewed`, the suggestion commands, the questionnaire commands and `coaching_set_week_tag` refuse `infinity` as `invalid` (`20261231300000`). No other signature changes.
- **Revision 2026-12-27 (audit A1-2, A8-2, SEC-1, SEC-3, SEC-4, SEC-5, COR-3, COR-4, owner decisions 2026-12-26; change
  class C4, cites ADR-009, ADR-010, ADR-012 and ADR-025):** adds C-ST-51 `searchExerciseCatalog`, C-CO-13 to C-CO-24
  (care circles), §2.9 social with C-SO-01 to C-SO-15 and the row of C-FO-101 `copyLibraryRecipe`; §3 lists their
  functions. C-FO-62 matches prefixes, Romanian stems and irregular plurals without diacritics and refuses a query over
  200 characters (index `food_library_recipes_search`). `Recipe` gains `copiedLines` and a nullable `batchWeightGrams`
  (C-FO-65). Circles: a feeding event's time is bounded, a circle holds at most 20 members, reads and writes need the
  guardian's health consent, and events are read with `recordedByMe`, not the recorder's account id. The access copy
  leaves out the block rows of the blocked side and the account ids of other caregivers.
- **Revision 2026-12-25 (Tasks 177, 257, 326, 332; change class C4, cites ADR-025 and ADR-039):** adds C-FO-99 `readPrepSession` and the `RecipeStep` type. C-FO-63 input gains optional `maxCookMinutes` (integer, 0 or more) and `maxCostLevel`, filtering as C-FO-62. `CatalogProduct` gains optional `nutriscoreGrade` ('a' to 'e' or null), answered by C-FO-72 and the favourites read. Model `prepareCatalogIssue(draft, reencode)` returns a `CatalogIssueReport` or the problems (at most 4 photos of 5 MB, JPEG, PNG or WebP; description at most 2000 characters).
- **Revision 2026-12-25 (audit P4-20; change class C2, cites ADR-022 and ADR-032): path mapping.** The `src/...` paths
  in this file are from the single-package layout. Read them as follows; names, contracts and edges are unchanged.
  - `src/app`, `src/ui-kit`: `apps/web/src/app`, `apps/web/src/ui-kit`.
  - `src/domains/<d>/model`, `src/domains/<d>/data` and the domain's public data and model exports:
    `packages/domain-<d>/src`.
  - `src/domains/<d>/ui` and the web composition `index.ts`: `apps/web/src/domains/<d>`.
  - `src/shared`: `packages/shared/src`.
  - `src/platform/commands`, `src/platform/backend`: `packages/backend/src` (`commands/`, `backend.ts`).
  - `src/platform/i18n`: `packages/i18n/src`.
  - `src/platform/device-store`: the port `packages/device/src`; the web adapter
    `apps/web/src/platform/device-store`.
  - Other `src/platform` services of the web app: `apps/web/src/platform`.
  - The native app `apps/mobile` uses the same packages (ADR-032).
- **Revision 2026-12-26 (Tasks 403 to 406; change class C4, cites ADR-009, ADR-010, Question 58):** adds the social
  functions `social_get_friend_code`, `social_request_friend`, `social_accept_friend`, `social_remove_friend`,
  `social_set_friend_visibility`, `social_create_group`, `social_invite_to_group`, `social_join_group`,
  `social_leave_group` (commands) and `social_overview`, `social_get_group` (queries) over the `social_` tables. No
  journal read; a friend sees at most a display name, and only after acceptance and by the other side's choice.
- **Revision 2026-12-25 (Task 913; change class C4, cites ADR-054):** adds C-ID-23 `listNamedLayouts`, C-ID-24 `saveNamedLayout` and C-ID-25 `deleteNamedLayout` over the owner-only table `identity_named_layouts`.
- **Revision 2026-12-24 (Tasks 242, 269, 317, 387, 397, 434, 440, 459, 479; change class C4, cites ADR-010, ADR-025, ADR-034):** adds C-ID-22, C-CH-21 to C-CH-23 and C-ST-50. C-FO-56 input gains `planVariant?: 'default' \| 'three_meals'` and `medicationFlag?: boolean \| null` (absent keeps, null clears); the result gains `planVariant`, never the flag. C-FO-65 gains `instructions?` (1 to 2000 characters) and `ingredientLines?` (at most 100, each 1 to 2000); absent keeps, null removes. C-FO-72 gains `verifiedOnly?` (default false). C-FO-81 gains the client helpers `draftToPlanInput` and `saveGeneratedDraft` (`empty_draft`, `missing_slot`, `missing_portion`). New select-only tables with no command yet: `identity_dependent_profiles`, `consent_circles`, `consent_circle_members`, `consent_circle_permissions`, `coaching_ai_settings`, `coaching_ai_guidance`.
- **Revision 2026-12-24 (audit S29, N48 to N52, owner decisions; change class C4, cites ADR-048 to ADR-052, ADR-034 and ADR-025):** C-FO-81 keeps one plan per client and week: a create, or a replace onto a taken week, answers `StaleRevision` with the current plan (migration `20261231098600`, which deletes the hidden duplicate plans). Adds C-FO-96 `deletePlans` and C-FO-97 `deleteList`, open without a health consent (`20261231098700`). `FoodEntry`, `LabelEntryInput` and `SavedMealLine` gain the optional `personalFoodId` and `recipeId`, at most one reference per row (`20261231098800`); C-FO-92 merges by `catalogProductId`, else `personalFoodId`, and entries with neither by identical name and unit (`20261231098900`, `20261231099100`). Adds the views `food_recipe_per_100g` and `food_plan_item_energy` with C-FO-95 `listItemEnergy` and C-FO-98 `readRecipePer100g` (`20261231099000`). C-ID-21 also waits when no session is stored and this device did not ask a code for the link's email; the requested email is kept on the device until sign-in or sign-out. No server change for C-ID-21.
- **Revision 2026-12-24 (audit N52, owner decision; change class C4, cites ADR-034 and ADR-025):** C-FO-65, C-FO-81, C-FO-90 and C-FO-92 bound a recipe's lines, a plan's items and `plannedSlots`, and a grocery list's lines at 100: over it the command answers `Invalid` with `too_many` (`ingredients`, `items`, `plannedSlots`, `add`; `items` for a build) and stores nothing. A plan, recipe or list already over the bound stays and may be saved as long as it does not grow. Migration `20261231098500`. Test: `supabase/tests/food_size_caps.sql`.
- **Revision 2026-12-24 (audit S32, owner decision; change class C4, cites ADR-034):** C-FO-81 changes: a replace (`planId` given) may send `items: []`, which removes every unlocked item; locked items and the stored `plannedSlots` stay as before. A create still needs a line. Additive. Migration `20261231098400`. Test: `supabase/tests/food_plan_empty_replace.sql`.
- **Revision 2026-12-24 (Question 859, owner decision; change class C4, cites ADR-034):** C-FO-81 changes: a replace keeps locked items (same id, values and place; the input leaves them out, and every sent line is a new item) and replaces the unlocked ones; `plannedSlots` leaving out a locked item's slot is refused (`Invalid` `mealSlotId`, `not_planned`, no `line`). Adds C-FO-89 `unlockPlanItem` (`food_unlock_plan_item`); §3 lists the function. Input shape unchanged. Migration `20261231097900`. Test: `supabase/tests/food_plan_keep_locks.sql`.
- **Revision 2026-12-24 (Task 319; change class C4, cites ADR-034):** C-FO-81 gains the optional `plannedSlots` and `MealPlan.plannedSlots` (column `food_meal_plans.planned_slots`; null means every slot is planned). Additive: a caller without the field is served as before. Migration `20261231097800`. Test: `supabase/tests/food_plan_slots.sql`.
- **Revision 2026-12-24 (Task 174; change class C4, cites ADR-034):** adds C-FO-86 `swapPlanItem`, C-FO-87 `lockPlanItem` and C-FO-88 `readSwapCandidates`; §3 lists the functions. `MealPlanItem` as read gains `id` and `locked` (column `food_meal_plan_items.locked`, default false); C-FO-81 takes neither, and a replace writes new, unlocked items. No client for the three functions yet (no screen). Migration `20261231097700`. Test: `supabase/tests/food_plan_swap.sql`.
- **Revision 2026-12-24 (Task 170; change class C4, cites ADR-034):** adds C-FO-85 `addPlanDayToDiary` (`food_add_plan_day_to_diary`); §3 lists the function. No new table, column or entry field, and no client yet (no screen). Migration `20261231097600`. Test: `supabase/tests/food_plan_to_diary.sql`.
- **Revision 2026-12-24 (Task 171; change class C4, cites ADR-034):** adds C-FO-84 `listMealPlans` and the client of C-FO-81 and C-FO-82 (adapter `foodPlans`, model `plan.ts`: `MealPlan` is `DraftMealPlan | ActiveMealPlan`). No SQL change and no screen. Tests: `tests/domains/food/plan.test.ts`, `tests/domains/food/plans-adapter.test.ts`.
- **Revision 2026-12-24 (Tasks 164, 165, 166, 173; change class C4, cites ADR-025 per Questions 53 and 64, unit rule Question 102):** adds C-FO-90 `saveGroceryList`, C-FO-91 `checkGroceryItem`, C-FO-92 `buildGroceryList` and C-FO-93 `readGroceryList` with the types `GroceryList`, `GroceryItem` and `GroceryUnit` (tables `food_grocery_lists`, `food_grocery_items`, owner-only); §3 lists the three functions. The buyable step of Question 102 is not applied: none is recorded. Migrations `20261231098000`, `20261231098100`, `20261231098200`. Test: `supabase/tests/food_grocery.sql`.
- **Revision 2026-12-24 (Task 180; change class C4, cites ADR-034):** C-FO-65 gains the optional `portions` and `Recipe.portions`; adds C-FO-83 `readRecipeNutrition` with the row shape `RecipeNutrition` (view `food_recipe_nutrition`). No client yet (Task 181). Migration `20261231097350`. Test: `supabase/tests/food_recipe_nutrition.sql`.
- **Revision 2026-12-24 (Task 169; change class C4, cites ADR-034):** adds C-FO-81 `saveMealPlan` and C-FO-82 `activateMealPlan` with the types `MealPlan` and `MealPlanItem` (tables `food_meal_plans`, `food_meal_plan_items`, owner-only); §3 lists both functions. C-FO-60 also refuses a basis change (`Invalid` `basis`, `in_use`) for a food a plan item uses, and C-TR-18 keeps a deleted food a plan item names. No client yet (Task 171). Migration `20261231097300`. Test: `supabase/tests/food_meal_plans.sql`.
- **Revision 2026-12-24 (comments after a consent withdrawal; change class C4, cites ADR-028, owner decision 2026-12-24):** C-CH-05 `addSessionComment` and C-CH-06 `editSessionComment` answer `consent_required` without a current health consent of the author (D-494); a receipt from before still replays. C-CH-07 delete and Undo and C-CH-08 are unchanged. Migration `20261231096200`. Test: `supabase/tests/coaching_comments.sql`.
- **Revision 2026-12-24 (one energy unit per recipe; change class C4, cites ADR-025):** C-FO-65 refuses a recipe that mixes kcal and kJ foods (`Invalid` `energyUnit`, `mismatch`, with `line`). Migration `20261231097100`. Test: `supabase/tests/food_recipes.sql`.
- **Revision 2026-12-24 (meal ideas fields; change class C4, cites ADR-025):** C-FO-63 now returns `cookMinutes` and `costLevel` in each `LibraryRecipe`, as C-FO-62 does. Migration `20261231097000`. Test: `supabase/tests/food_library.sql`.
- **Revision 2026-12-24 (recipe basis; change class C4, cites ADR-025):** C-FO-60 refuses a basis change (`Invalid` `basis`, `in_use`) for a food a recipe line uses. Migration `20261231096900`. Test: `supabase/tests/food_recipes.sql`.
- **Revision 2027-01-01 (audit run 9; change class C2):** C-FO-96, C-FO-97, C-BO-04 and C-BO-09 are sent without a pending record (ADR-010 revision 2027-01-01). C-FO-84 takes an optional `weekStart`. C-CH unread note counts leave out deleted sessions (`20261231950500`); the access copy adds the plans and templates given to a client (`20261231950600`).
- **Revision 2026-12-31 (skill runs after run 8; change class C2):** C-PL-04: a first send answered `offline` sent nothing, so `runCommand` removes its pending record and restores the records it superseded; a retry of an id that may have reached the server keeps it. C-FO-103 no longer answers `consent_required`. Adds the row C-CO-28.
- **Revision 2026-12-31 (run 8; Task 1044, audit; change class C4, cites ADR-009):** adds command `coaching_move_assignment` (the client moves an own upcoming assignment; the original due date is kept) and the view of latest plan versions; assignment lists are filtered on the server and capped at the newest 500. Migrations `20261231950000` to `20261231950400`. Tests: `supabase/tests/coaching_move_assignment.sql`, `coaching_plan_latest_versions.sql`, `food_plan_days_sync.sql`.
- **Revision 2026-12-25 (audit P1-11; change class C2):** C-PL-04: `runCommand` removes the account's older pending records that overwrite the same thing as the command it records (`RunOptions.overwrites`, named by each adapter and stored as `PendingCommand.overwrites`), so a launch resend cannot overwrite a newer save. Creates are never removed. No signature changes.
- **Revision 2026-12-24 (Task 324; change class C4, cites ADR-025):** `Recipe` and `LibraryRecipe` gain `cookMinutes` and `costLevel` (`CostLevel` = `cheap`, `medium`, `expensive`, Question 104); C-FO-65 takes them as optional inputs and C-FO-62 gains two optional filters. Migration `20261231096710`. Tests: `supabase/tests/food_recipes.sql`, `food_library.sql`.
- **Revision 2026-12-24 (Task 279; change class C4, cites ADR-025):** C-FO-65 gains the optional `sourceUrl` and `Recipe.sourceUrl`; column `food_recipes.source_url`. Migration `20261231096700`. Tests: `supabase/tests/food_recipes.sql`.
- **Revision 2026-12-24 (Tasks 888, 142; change class C4, cites ADR-043, accepted by the owner 2026-12-24):** a trainer with the nutrition grant reads a client's recipes, ingredient lines and servings (the rows of C-FO-64 and C-FO-65) through `private.can_read`; a line follows its recipe (`entry_date`), a serving its current personal food; no trainer write, and no trainer screen yet. Every owner-side read of the three tables filters on the caller's `client_id`. C-FO-65 gains `entryZone` (required to create). Migration `20261231096100`. Tests: `supabase/tests/food_recipes.sql`, `food_personal_servings.sql`.
- **Revision 2026-12-23 (Task 232; change class C4, cites ADR-037 and its 2026-12-23 revision, owner decision):** C-FO-66 `setDayReviewed` stores and C-FO-67 `readDayReview` compares a fingerprint of the day's live entries (`id:revision`, ordered by id) in place of the maximum revision plus their count, so any edit lapses the mark; marks set before have lapsed. Migration `20261231095800`. No signature changes. Test: `supabase/tests/food_day_reviews.sql`.
- **Revision 2026-12-23 (sign-in link; change class C2, cites ADR-007 and its revision R-04, owner decision):** §2.1 adds C-ID-21 `signInLink` (`waiting`, `accept`, `decline`). C-ID-03 `restoreSession` keeps the stored session when the link belongs to another account. Web only. No server change. Tests: `tests/ui/platform/sign-in-link.test.ts`, `tests/find-it/identity/link-account.test.tsx`.
- **Revision 2026-12-23 (Task 297; change class C4, cites ADR-009, owner decision 2026-12-23):** C-CH-14 `scheduleMessage`, C-CH-15 `editScheduledMessage` and the dispatch `private.coaching_dispatch_due_messages` also need at least one shared category (`canRead` for workouts or nutrition). Without it the commands answer the existing `Denied` and a due message is not claimed until a category is shared again. Migration `20261231095900`. No signature changes. Test: `supabase/tests/coaching_scheduled_messages.sql`.
- **Revision 2026-12-23 (D-437; change class C2, owner decision 2026-12-23):** C-PL-01 `runCommand` answers `Unconfirmed` and keeps the pending command (C-PL-04) for a raised SQLSTATE of class `08`, `40`, `53`, `57` or `58`; it answered `Invalid` and dropped the command before. No signature changes. Test: `tests/ui/platform/commands.test.ts`.
- **Revision 2026-12-23 (catalog-issue photo files, delete answers, digit bounds, product reference; change class C4, cites ADR-044, ADR-012 and ADR-025):** a delete (C-FO-03, C-FO-14, C-ST-10, C-ST-22, C-ST-32) without a current health consent answers `DeletedRecord`: the row's id (`exerciseId` for a reminder), `deletedAt` and `revision`, never the record; with a consent the answer is unchanged (migration `20261231095400`). Numeric text of C-FO-01, C-FO-02, C-FO-05, C-FO-22, C-FO-23, C-FO-29, C-FO-38, C-FO-52, C-FO-53, C-FO-60, C-ST-08, C-ST-09, C-TR-06 and C-TR-13 has at most 20 whole and 20 fraction digits; a longer value answers the field's existing `Invalid` (`20261231095500`). C-FO-02 clears `catalogProductId` when the name, the basis, the unit, the label energy or a per-basis value changes (`20261231095600`). A photo upload for C-FO-48 needs a current health consent, and the owner may delete a file that no report names (`20261231095300`).
- **Revision 2026-12-23 (Task 260; change class C2; Question 117):** §2.4 adds the pure model C-FO-78 `compareFoods`. Impact: unit tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-23 (Task 267; change class C4, cites ADR-025 per Question 64; Question 118):** §2.4 adds C-FO-76 `setRating` (`food_set_rating`, table `food_ratings`, taste, 1 to 5 whole stars) and C-FO-77 `listRatings`; §3 lists the function. Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-23 (Task 258; change class C4, cites ADR-025 per Question 64):** §2.4 adds C-FO-74 `setFavourite` (`food_set_favourite`, table `food_favourites`) and C-FO-75 `listFavourites`; §3 lists the function. Removing a favourite needs no health consent (D-494). Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-23 (Tasks 907, 908; change class C4, cites ADR-044):** §2.7 adds C-TR-18 `exportJournal` and C-TR-19 `formatJournalExport`; C-TR-12 and C-TR-15 now answer `ConsentRequired` without a current health consent. §3 names `transfer_export_journal`. Impact: tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-22 (Task 906; change class C4, cites ADR-044):** every read of the caller's own food, strength and import data needs a current health consent; without one it answers as for an account with no rows. Export (C-TR-07, C-TR-10) and trainer reads are unchanged. No signature changes. Impact: SQL tests deferred (D-729).
- **Revision 2026-12-22 (Tasks 209, 905; change class C4, cites ADR-036 and its Task 905 revision):** §2.4 adds C-FO-70 `getMealTargets` and C-FO-71 `mealTargetProgress` with the type `MealTarget` (Task 209, no screen). C-FO-08 `getClientFoodDay` answers each entry's optional `eatenAt` to the caller allowed by `canRead(nutrition, journal_date)` (migration `20261231093700`); `mealSlotId` stays owner-only. Additive. Impact: unit and SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-22 (Tasks 158, 472; change class C4, cites ADR-034):** §2.5 adds C-ST-49 `removeScheduleOverride` (owner-only; a delete needs no health consent, D-494). Task 472 adds the device-only story content `dayStory`/`mealStory` in `@reps/domain-food` and `drawStoryPicture` in the web food UI (F-137): no server call, nothing in a URL; excluded-field tokens `date`, `energy`, `entry_count`, `food_names`, `portion`, `carbohydrate`, `protein`, `fat`. Impact: tests deferred (D-729).
- **Revision 2026-12-22 (Tasks 202, 231; change class C4, ADR-036 accepted 2026-12-21, Question 787):** §2.4 adds the type `MealSlot` and C-FO-68 `saveMealSlots` (`food_save_meal_slots`, table `food_meal_slots`); §3 lists the function. `FoodEntry` gains optional `mealSlotId` and `eatenAt`, and C-FO-02 `reviseFoodEntry` accepts both (a key left out keeps the stored value, `null` clears it; neither changes the journal date). They live in the owner-only table `food_entry_details`, so no trainer reads them (ADR-036 revision 2026-12-22). C-FO-55 `saveMealLabels` stays in the database and has no client; the slot table is the model ADR-036 decides. Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-22 (Tasks 200, 875; change class C4, cites ADR-025):** §2.5 adds C-ST-48 `previousSet` (`strength_previous_set`, column `strength_sessions.routine_id`). C-ST-12 bounded reads answer a negative `p_limit` with `invalid { field: 'limit', code: 'negative' }`; C-TR-06 refuses more than 5,000 `newExercises` with `invalid { field: 'rows', code: 'too_many' }`. Impact: SQL tests deferred (D-729).
- **Revision 2026-12-21 (Task 471; change class C4, cites ADR-033 as the per-account settings table pattern, owner answer 2026-12-21):** §2.8 adds C-DI-01 `saveStorySettings`. Additive. Impact: SQL tests deferred (D-729, planning/test-gaps.md).
- **Revision 2026-12-21 (Tasks 275, 276, 277; change class C4, cites ADR-030):** §2.7 adds C-TR-15 `setActivitySourcePreference`, C-TR-16 `listImportedActivities` and C-TR-17 `listActivitySourcePreferences`, and the model types FitActivity, FitError, StoredActivity and ActivitySourcePreference; C-TR-13 now has its parser (Task 275) and screens (Task 276). Additive. Impact: SQL, unit and find-it tests deferred (D-729, planning/test-gaps.md).
- **Revision 2026-12-09 (FLOW 09, corrections-A):** contracts for F-090 (C-CO-12, C-CH-12, RV1-001); names
  reconciled with FLOW 05 (`getConnection` C-CO-12, `setDraftSessionDate` C-ST-25, `normalizeExerciseName` C-ST-26,
  `suggestExactMatches` C-TR-09; decline has no contract, RV2-027); `AlreadyConfirmed` on C-ST-08 and the frozen
  `unconfirmed` draft (D-426, RV2-010); mandatory base revision (D-431, RV2-003); SQLSTATE map on C-PL-01 (D-437,
  RV2-009); persisted pending commands C-PL-04 (D-427, RV2-011) and the client-version check C-PL-05 (D-428, RV2-013);
  set undo through a whole-session revision (RV2-028); C-CH-10 is a reversible hide (D-348); C-TR-07 takes no client
  id; `account_deleted` event type; §3 index and §5 coverage updated (137 ACs).
- **Revision 2026-12-09 (FLOW 11, WP-025 and WP-026; change class C1, `docs/flow-07/change-management.md`):** as
  built. `Session` carries the account's `email` (the auth API returns it with the session; the shell shows it before
  `getMyProfile` answers). C-PL-01's error union also holds `{ kind: 'storage_unavailable' }` (C-PL-04: a command that
  cannot be recorded on the device is not sent) and the mapped `Invalid` of D-437. C-PL-03 `get(accountId, parse?)`
  takes the owning domain's reader (strength), so the platform holds no draft shape; an unparsable record is
  `unreadable` and kept. C-PL-05 is not built: `platform_min_client_version` is executable by `anon` in §4.1 (D-428),
  which EN-8/T-020 (§4.8) forbid; the conflict is open (G-009).
- **Revision 2026-12-17 (Task 147; change class C4, cites ADR-025 per Question 53 and Question 64; owner answer Question 100):**
  §2.4 adds the type `SavedMeal` and C-FO-38 `saveSavedMeal` (`food_save_saved_meal`) and C-FO-39 `logSavedMeal`
  (`food_log_saved_meal`); §3 lists both functions. A saved meal is a reusable template of foods and portions logged
  in one tap; the register's meal group stays only the diary slot. Owner-only, no screen, no sharing. The log command
  copies the lines as stored values into `copy` entries; it is its own explicit Save and does not weaken BR-014.
  Impact: C-FO-38, C-FO-39 → tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-31 (Task 156; change class C4, cites ADR-034 decisions 4 and 10 and its revision 2026-12-20, Question 65):** §2.5 adds C-ST-43 `saveScheduleDay` (`strength_save_schedule_day`, table `strength_schedule_days`), C-ST-44 `setScheduleOverride` (`strength_set_schedule_override`, table `strength_schedule_overrides`) and C-ST-45 `readWeekSchedule` (`strength_get_week_schedule`); §3 lists the three functions. Owner-only: no trainer read or write; no routine entity (`plannedRoutineId` has no foreign key); an override's `detail` is a JSON object the screen task fixes. Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-31 (Task 232; change class C4, cites ADR-037 and ADR-025; owner decisions G7 2026-12-20 and Question 830 2026-12-21):** §2.4 adds the type `DayReview` and C-FO-66 `setDayReviewed` (`food_set_day_reviewed`, table `food_day_reviews`) and C-FO-67 `readDayReview` (`food_get_day_review`); §3 lists both functions. The mark counts only while the day's revision (maximum revision of its non-deleted entries plus their count) equals `revision_seen`, computed at read time with no trigger and no stored aggregate. A trainer reads it through `private.can_read` for `nutrition` (the table policy); the trainer cannot set it. Marking a day with no entries is allowed and no removal is built (no source says otherwise). Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-31 (Tasks 193, 142 and the library read fix; change class C4, cites ADR-025 and ADR-035):** §2.4 adds the types `Serving` and `Recipe`, C-FO-64 `saveServing` (`food_save_serving`, table `food_personal_servings`) and C-FO-65 `saveRecipe` (`food_save_recipe`, tables `food_recipes`, `food_recipe_ingredients`); §3 lists the two functions. Both are owner-only: Question 67 makes a new data kind owner-only and no ADR gives a trainer a read of servings or recipes (the trainer read of Task 142 acceptance 5 is not built and needs its own ADR). `food_personal_foods` gains the unique pair (id, client id) so a serving or an ingredient can only point to a food of the same client. `food_search_library` (C-FO-62) and `food_meal_ideas` (C-FO-63) keep their signature and result and are rebuilt without calling `private` helpers, which API roles cannot execute (D-436). Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-23 (Tasks 262, 264; change class C4, cites ADR-036 for the one FoodEntry widening of Question 63, ADR-025 and Question 119):** `FoodEntry` and `LabelEntryInput` gain the route `catalog` and the optional `catalogProductId` (C-FO-01 refuses it as `Invalid` `catalogProductId` `required` or `unknown`; sent only with that route). §2.4 adds C-FO-79 `foodRecentEntries` and C-FO-80 `matchFoodText`; §3 lists both. Additive: an entry without a product answers as before (QG-10). Impact: SQL tests deferred (D-729).
- **Revision 2026-12-24 (Task 256; change class C4, Question 119):** the catalog import now writes `food_catalog_products.nutriscore_grade` from the Open Food Facts export column `nutriscore_grade` (`private.food_catalog_upsert`, migration 20261231097500); the export's `unknown` and `not-applicable` are null. No read returns it yet and `CatalogProduct` is unchanged.
- **Revision 2026-12-23 (Task 256; change class C4, Question 119):** `food_catalog_products` gains the nullable `nutriscore_grade` (a to e, `CatalogProduct` unchanged), not yet filled by the import or returned by a read. Additive (QG-10). Impact: SQL tests deferred (D-729).
- **Revision 2026-12-23 (Tasks 248 to 254; change class C4, cites ADR-025 per Question 53; Questions 24 and 51):** §2.4 adds the type `CatalogProduct`, C-FO-72 `searchCatalog` and C-FO-73 `lookupGtin` over the new shared table `food_catalog_products`; §3 lists the two functions. Its write half `private.food_catalog_upsert` has no API grant. Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-31 (Tasks 139, 290, 281, 313; change class C4; ADR-035 for the personal food trainer read, ADR-025 for the rest):** §2.4 adds the type `PersonalFood` and C-FO-60 `savePersonalFood` (`food_save_personal_food`, table `food_personal_foods`; Task 290 adds the optional `code`, GTIN check of Task 289), C-FO-62 `searchLibrary` (`food_search_library`, tables `food_library_recipes`, `food_library_recipe_steps`, `food_library_recipe_ingredients`, Task 281) and C-FO-63 `readMealIdeas` (`food_meal_ideas`, Task 313); §3 lists the three functions. A trainer with the nutrition grant reads a client's current, non-deleted personal foods through `private.can_read` (ADR-035); the civil date for it is taken from `created_at` in the zone the caller sends as `entryZone` (ADR-035 leaves the zone open; owner to confirm). The library tables hold no content (source open, PA-022). Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-30 (Task 316; change class C4, cites ADR-025 per Questions 53 and 64; owner decision G2 2026-12-20):** §2.4 adds C-FO-56 `setPlanSettings` (`food_set_plan_settings`, table `food_plan_settings`); §3 lists the function. No reference into a strength table. Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-31 (Task 768; change class C4, cites ADR-025 per Questions 53 and 65; Question 18):** §2.5 adds C-ST-46 `setLocationEquipment` (`strength_set_location_equipment`, column `strength_locations.equipment_tags`) and C-ST-47 `setExerciseEquipment` (`strength_set_exercise_equipment`, column `strength_exercises.equipment_needed`, written by nothing before); the owner's exercise list (`strength_my_exercises`) returns `equipment_needed`. No tag list is seeded; tags are free text. A tag is stored trimmed, NFC-normalized and lower-case (`strength_name_key`), de-duplicated, so the exact comparison of C-ST-42 matches. Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-30 (Task 230; change class C4, cites ADR-025 per Questions 53 and 64; owner decision G1 2026-12-20):** §2.4 adds C-FO-55 `saveMealLabels` (`food_save_meal_labels`, table `food_meal_labels`); §3 lists the function. It is the label layer of the diary meals; the meal-slot reference table (Task 202, decision G4) is separate. Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-30 (Task 222; change class C4, owner decision G9 2026-12-20, Question 116):** §2.1 adds C-ID-15 `getRecallState` (`identity_get_recall_state`) and C-ID-16 `dismissRecall` (`identity_dismiss_recall`, table `identity_recall_state`); §3 lists the command. The recall sheet's dismissal date is server-side, owner-only state: no device-store field, so no ADR-010 change, and no trainer path. Impact: SQL and find-it tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-21 (Tasks 108, 109, 300; change class C4; ADR-040 Proposed):** §2.1 adds C-ID-19 `getNotificationPreferences` and C-ID-20 `saveNotificationPreference`; §2.6 adds C-CH-19 `getDigestList` and C-CH-20 `markClientSeen`; §3 lists the commands. Impact: SQL, unit and find-it tests deferred (D-729, planning/test-gaps.md).
- **Revision 2026-12-31 (Task 224; change class C4, owner decision G8 2026-12-20, Questions 58 and 67, ADR-025):** §2.1 adds C-ID-17 `getWeeklyCheckin` (`identity_get_weekly_checkin`) and C-ID-18 `setWeeklyCheckin` (`identity_set_weekly_checkin`, table `identity_weekly_checkins`); §3 lists the command. Owner-only: no trainer read, no trainer-facing count, total or average. Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-26 (Task 293; change class C2, additive pure model, no database change):** §2.5 adds C-ST-42 `filterByEquipment` (`strength/model` `equipment-filter.ts`): keeps the exercises whose needed equipment is a subset of a place's equipment; an exercise with no equipment data is shown. No tagging of exercises and no screen. Impact: C-ST-42 → tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-26 (Task 241; change class C4, cites ADR-025 per Questions 53 and 65; owner answer Question 114):** §2.5 `SetInput` gains the optional `effort` (RPE, whole number 1 to 10; absent = no rating); the set save commands C-ST-08 and C-ST-09 carry it (`strength_finish_session`, `strength_revise_session`, forward migration `20261226030100`, column `strength_sets.effort` smallint, null when unrated). Out of range or not whole is `Invalid<'sets'>` `invalid_set`, never clamped. The older client payload without the key still saves. No read returns it and no screen shows it. Impact: C-ST-08, C-ST-09 → tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-25 (Task 211; change class C4, cites ADR-025 per Questions 53 and 64):** §2.4 adds C-FO-53 `setWeeklyBudget` (`food_set_weekly_budget`, table `food_weekly_budgets`) and C-FO-54 `readWeekProgress` (`food_week_progress`); §3 lists both functions. Impact: SQL tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-24 (Tasks 149, 154, 197, 305; change class C4, cites ADR-025 per Questions 53 and 64):** §2.4 adds C-FO-50 `listSavedMeals` (owner-only read of `food_saved_meals` and `food_saved_meal_lines`), C-FO-51 `readFoodSettings` (owner-only read of `food_settings`) and C-FO-52 `saveRoutineItem` (`food_save_routine_item`, the write Task 195 left out, table `food_routine_items`); §3 lists the function. The screens use the existing C-FO-38, C-FO-39, C-FO-36, C-FO-37, C-FO-40, C-FO-41, C-FO-47 and C-FO-49. The model gains `savedMealLineFromEntry` (an entry to a saved-meal line; energy-only has none) and `RoutineItem` an optional `revision`. Impact: C-FO-52 → SQL and unit tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-24 (Tasks 237, 240; change class C4, cites ADR-025 per Question 53; Questions 11 and 113):** §2.5 adds C-ST-39 (the owner session reads return `groupId` and `isWarmup` per set, forward migration `20261224010000`), C-ST-40 `sessionBlocks` (grouped history) and C-ST-41 `groupExercises` / `ungroupExercise` / `groupOfExercise` (the grouping controls); `PerformedSet` gains optional `groupId` and `isWarmup`. The grouping controls (F-046) and the warm-up toggle and marker (F-049) are built behind their feature constants and are not enabled until the owner selects them. Impact: C-ST-39..C-ST-41 → tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-23 (Tasks 135, 199, 218, 342; change class C2, additive reads, no database change):** §2.4 adds C-FO-49 `readFoodSeries`; §2.6 adds C-CH-18 `listWeekTags`; §2.7 adds C-TR-14 `previewUndoImport`. No SQL function or table is added by them; the web adapters call C-FO-35, `food_day_nutrients`, C-ST-12, C-TR-12 and `coaching_week_tags` as built. Impact: tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-23 (Task 331; change class C2, additive, cites ADR-025 per Question 53):** §2.4 adds C-FO-48 `reportCatalogIssue` (`food_report_catalog_issue`, over the Task 330 tables); §3 lists the function. Owner-only, no reviewer path. Impact: tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-17 (Tasks 236, 239; change class C4, cites ADR-010 revision 2026-12-17 per Question 62; Questions 11 and 113):** §2.5 adds C-ST-36 to C-ST-38 (the superset group and the warm-up flag in the device draft, and the warm-up parameter of `volumeLoad`); the `WorkoutDraft` set gains optional `groupId` and `isWarmup`. Warm-up sets are excluded from volume totals by default. Impact: tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-22 (Tasks 303, 152, 134, 327; change class C4, cites ADR-025 per Questions 53 and 64):** §2.4 adds C-FO-40 `setFoodSettings` (`food_set_settings`, table `food_settings`), C-FO-41 `analyseNutrients`, C-FO-42 `composeNutritionReport` and C-FO-43 `buildGroceryPayload`; §3 lists `food_set_settings`. Impact: tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-17 (Tasks 148, 196, 304; change class C4, cites ADR-025 per Questions 53 and 64; owner answer Question 105):** §2.4 adds C-FO-44 `savedMealTotals`, C-FO-45 `suggestionsFor` and `offeredSuggestions`, C-FO-46 `getRoutineSources` and C-FO-47 `netCarbs` (with `entryNetCarbs` and `dayNetCarbs`); the type `SavedMealLineInput` and `SavedMealInput` name what C-FO-38 sends (the server computes `energyValue`). The adapters `foodSavedMeals` (C-FO-38, C-FO-39) and `foodSuggestions` (C-FO-36, C-FO-37, C-FO-46) add the commands `food_save_saved_meal`, `food_log_saved_meal`, `food_confirm_suggestion` and `food_skip_suggestion` to the client command list; no SQL function changes. Impact: tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-15 (Tasks 79, 81, 96; change class C4, cites ADR-025 per Question 53):** §2.4 adds C-FO-33
  `macroBreakdown` (pure model over C-FO-32; no energy factor in code until the owner records one) and C-FO-34
  `repeatFoodEntry` (`food_repeat_entry`, BR-049: 1 to 7 dates, more refused, never cut); §2.7 adds C-TR-10
  `exportFood` (`transfer_export_food`, owner-only read, the first transfer → food edge, `domains.md`); §3 lists both
  functions. Impact: C-FO-34 → T-313, T-314; C-TR-10 and C-FO-33 → tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-15 (owner answers to Tasks 79, 81 and 84; change class C3, owner decisions D-512 to D-514):**
  C-FO-33 uses the recorded energy factors (protein 4, fat 9, carbohydrate 4 kcal/g, D-512) by default, so
  `factors_not_recorded` is withdrawn; C-FO-34 repeats an energy-only source as an exact energy-only copy and no longer
  answers `energy_only_source` (D-513, forward migration `20261220000240`); C-ST-30 and C-ST-31 answer `too_long` for a
  kind over 200 or a note over 2,000 characters and `Invalid<'measures'>` `required` when duration, distance and steps
  are all absent (D-514, forward migration `20261220000241`). Tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-15 (Tasks 80, 97; change class C4):** §2.7 adds C-TR-11 `formatFoodExportCsv`, the pure food
  export file builder over C-TR-10 (the comma variant of OPEN-312, D-476, with a UTF-8 byte-order mark first; formula
  cells as G-037, D-470; day totals as read, never recomputed); it imports the food index types, so the transfer → food
  V1 TypeScript edge is added (`domains.md`). C-FO-34 gets its device caller, the repeat dialog on SCR-014 (Task 80).
  Tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-16 (Tasks 88, 115; change class C4):** Task 88 gives C-ST-30..C-ST-33 their device caller, SCR-062
  Activity (route RT-38, `/antrenamente/activitate`), with no contract change. §2.2 notes the device-side read types and
  typed read port of Task 115 (`src/domains/measurement/`), with no new function, no grant and no caller. Tests deferred
  (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-17 (Tasks 131, 195; change class C4, cites ADR-025 per Question 53):** §2.4 adds C-FO-35
  `getDailySeries` (`food_daily_series`, owner-only read over the day views), C-FO-36 `confirmFoodSuggestion` and
  C-FO-37 `skipFoodSuggestion` (tables `food_routine_items`, `food_suggestion_states`, owner-only); §3 lists the
  three functions. Tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-15 (Epic 127 Exercise, steps and activity logging, PF-034; change class C4, owner scope decision 2026-12-15; ADR-030, Task 83):** planned, not built: the strength domain gets the owner-only `ActivityEntry` type, table `strength_activity_entries`, commands `strength_log_activity`, `strength_revise_activity`, `strength_set_activity_deleted` and the read `strength_list_activities(p_from, p_to)`. Their §2.5 rows are added by the tasks that build them (Tasks 84 and 86), so no contract row exists yet. No trainer path. The calorie-burn estimate is derived on read in two forms (ADR-030 decision 3) and is a later task.
- **Revision 2026-12-18 (Task 753, F-098 Customizable home dashboard, ADR-033):** C-PL-06 (the dashboard layout model in
  `@reps/shared/dashboard`), C-ID-13 `getDashboardLayout` and C-ID-14 `setDashboardLayout` (BR-050, BR-051); AC-F098-01..13
  added to §5.
- **Revision 2026-12-15 (F-055 Estimated one-rep max, F-096 Personal records per exercise, F-097 Exercise progress graph; change class C4, owner-approved in the 2026-12-15 session; D-495..D-501, ADR-029):** §2.5 adds C-ST-27 to C-ST-29 (pure device models) and the types `OneRepMaxEstimate`, `ExerciseRecords`, `RecordSource` and `ProgressPoint`. No new server function, table or view: the models read `listSessions` (C-ST-12), whose authorization is decided in the database. Impact: C-ST-27..29 → AC-F055-01..03, AC-F096-01..06, AC-F097-01..03 → T-300..T-309.
- **Revision 2026-12-15 (F-093 Personal calorie and macro goals, F-094 Nutrient values on food entries, F-095 Nutrient and water targets; change class C4, owner-approved in the 2026-12-15 session; D-482..D-485, ADR-026):** §2.4 adds six optional nutrient fields to `LabelEntryInput` and `FoodEntry` (C-FO-01, C-FO-02, C-FO-06, C-FO-07, C-FO-08), the types `FoodGoal`, `GoalError`, `NutrientTarget`, `TargetError` and `DayNutrients`, and C-FO-22 to C-FO-31. Impact: C-FO-22..31 → T-261 to T-285 → WP-096, WP-097, WP-098.
- **Revision 2026-12-14 (F-091 Water tracking, F-092 Intermittent fasting; change class C4, owner-approved in the 2026-12-14 session; D-477, D-478, ADR-025):** §2.4 adds C-FO-13 to C-FO-21 (water entries, fasting) with the types `WaterEntry`, `WaterError`, `Fast` and `FastError`; both are owner-only. Impact: C-FO-13..21 → T-247 to T-260 → WP-093, WP-094.
- **Revision 2026-12-14 (G-141; change class C3, owner decision 2026-12-14; D-475):** C-ST-08 keeps an unconfirmed
  draft frozen with Retry only; discarding it is not offered (UI-D21).
- **Revision 2026-12-15 (G-141; change class C4, owner-approved in the 2026-12-15 session; D-486):** C-ST-08 tells an
  `Unauthenticated` answer from a lost one: the finish outcome `unauthenticated` freezes the draft with its
  `finishOperationId` exactly as `Unconfirmed` does (Retry only, D-475), and SCR-021 then opens sign-in (SCR-001 with
  the expired-session banner, returning to SCR-021); after the same account signs in, Retry sends the same id (SM-3
  rows 18-19). Impact: C-ST-08 → T-220 → WP-041.
- **Revision 2026-12-14 (G-133; change class C2, owner-approved in the 2026-12-14 session; D-472):** the device store is
  IndexedDB version 3: `importResultStore` (`importResults`, the kept result of a resent import, one per account, owned by
  `transfer`: `parseSentImport`) follows C-PL-03's pattern; at launch the import records of any account but the signed-in
  one are deleted. Impact: C-PL-03 → T-202.
- **Revision 2026-12-14 (G-009, G-010, G-028, G-075; change class C2, owner-approved in the 2026-12-14 session; D-450..D-453):**
  C-PL-05 is built and signed-in only: `checkClientVersion` runs after sign-in, its server function is executable by
  `authenticated` and not by `anon` (D-450 revises D-428; the earlier "not built" sentence above is closed). It answers
  `Result<{ supported: boolean }, Transport | Unauthenticated | Invalid>`: a failed or malformed answer is an error, never
  "unsupported". C-PL-01 and sign-in transport end a request with no answer after 30 seconds as `Unconfirmed` (D-451); the
  `Send` transport takes an optional abort signal, and `resendPendingCommands` reports the definitive answers
  (`ResendReport.answers`). The device store is IndexedDB version 2: C-PL-03's reader and owner pattern also serves
  `importDraftStore` (`importDrafts`, one import wizard draft per account, owned by `transfer`: `parseImportDraft`;
  removed when the import is sent, on cancel and at sign-out; D-453), a device-store change the owner approved. A new
  `platform/read-cache` holds the last-loaded journal reads in memory for the session (D-452). Impact: C-PL-01, C-PL-03,
  C-PL-05, C-FO-06 (SCR-011 offline) → T-065, T-082, T-202, T-244, T-245, T-020 → WP-025, WP-026, WP-064.
- **Revision 2026-12-13 (G-026; change class C2, query shape inside a contract):** C-FO-06 asks for the one
  `journal_date` on both reads through an optional equality filter of the backend door's `query`; input, output,
  errors and authorization are unchanged and row-level security still decides the rows (ADR-009).
- **Revision 2026-12-14 (G-050; change class C2, query shape inside a contract):** C-FO-06 and C-FO-07 take the
  caller's `accountId` and ask the backend door for the owner's rows (`client_id` equality; C-FO-07 also by `id`),
  and the device drops any other client's row. Output, errors and authorization are unchanged: row-level security
  still decides the rows (ADR-009), and a trainer who also keeps a journal no longer sees a client's shared entries
  in it.
- **Revision 2026-12-14 (G-027; change class C2, `docs/flow-07/change-management.md`; owner-approved in the 2026-12-14
  session):** C-PL-02's one id per intended action also holds across a closed and reopened form: `src/platform/commands`
  keeps a per-tab, in-memory pending-command store (`runWithPending`, `pendingKey`; not persisted, C-PL-04 stays the
  persisted record). A command answered `Unconfirmed` or `unauthenticated` keeps its operation id with a fingerprint of
  its payload; a retry of the same intent resends the same id, a definitive answer or another payload gets a new one.
  The food forms (SCR-011 delete, SCR-012, SCR-013, SCR-014) send through it. Signatures, errors and authorization of
  C-PL-01 and C-PL-02 are unchanged. Impact: C-PL-01, C-PL-02 → AC-F004-01, AC-F032-04, T-221.
- **Revision 2026-12-14 (G-073, OPEN-306 import reconstruction; change class C4, owner-approved in the 2026-12-14
  session):** §2.7 adds the type `LoadInterpretation = { kind: 'total' } | { kind: 'perSide'; bar: Decimal; collars:
  Decimal }` and the device-side pure function `applyLoadInterpretation(rows, interpretation | null) → PreviewRow[]`,
  which C-TR-02's output passes through before C-TR-03 (fingerprints are recomputed from the reconstructed load, BR-035:
  `B + 2 × S + K` in each row's unit, `reconstructBarbellTotal`). Additive: no existing type, input, output, error,
  `ImportBatchPayload` field or SQL changes; the sent `loadValue` is the reconstructed total. Bar and collar masses have
  no default; the client types them (BR-038). Unchanged: `excludedFromComparison` stays true (D-346).
- **Revision 2026-12-13 (G-039; change class C2, `docs/flow-07/change-management.md`):** C-ST-26 states the key as
  D-416 and the built code have it, `lower(NFC(trim(name)))` with inner spaces kept (server
  `private.strength_name_key`, device `normalizeExerciseName`); the earlier "collapse spaces" wording matched neither.
  The signature and the tested behaviour (T-031 parity vector) are unchanged. Impact: C-ST-26 → AC-F007-02, AC-F007-03 →
  T-031 (unchanged) → SCR-024 (unchanged) → WP-040. "trim" differs in reach: the server `btrim` strips U+0020 only, the
  device `String.prototype.trim` all Unicode white space; G-122 tracks it.
- **Revision 2026-12-13 (G-041; change class C2, `docs/flow-07/change-management.md`):** as built (WP-042). §3 names
  the invoker read functions `strength_list_sessions(p_from date, p_to date)` (C-ST-12, own) and
  `strength_get_session(p_session_id uuid)` (C-ST-13, own; null when absent, deleted or not readable, D-424) from
  `supabase/migrations/20261210000220_strength_revise.sql`. They return `jsonb` shaped as `WorkoutSession[]` and `WorkoutSession` respectively; no
  contract type, input, error or authorization changes.
- **Revision 2026-12-14 (G-021, G-053, G-070; change class C4, owner-approved in the 2026-12-14 session):** the
  contracts record what the merged code and migrations do; no behaviour changes. §2.3: `InvitationError` adds
  `rate_limited` (D-441 cap, migration `20261210000300`); `PendingInvitation` carries `revision` (the base of reissue
  and cancel, D-431) and no `validity` until OPEN-305 sets `expires_at`; `Connection` carries `clientLabel` (the
  issuer's private label, D-318; null on the client side). §2.6: `PreparationNote` carries `hidden` (the unpin answer,
  D-348) and `CoachingError` adds `Invalid<'baseRevision'>` (D-431). §2.7: the additive transfer types and the jsonb
  return of `transfer_import_candidates`. §3 names the invoker reads and views built by WP-059 and WP-036.
- **Revision 2026-12-17 (Task 274; change class C4, cites ADR-030 per Question 65):** §2.7 adds C-TR-13 `importActivities`
  (`transfer_import_activities`, owner-only write into `transfer_imported_activities`; the table
  `transfer_activity_source_preferences` is read-only for the owner until a later task adds its command); §3 lists the
  function; the health-consent gate (D-494) covers it. Impact: C-TR-13 → tests deferred (D-729, `planning/test-gaps.md`).
- **Revision 2026-12-14 (G-025; change class C4, owner-approved in the 2026-12-14 session):** §2.3 `PendingInvitation`
  restores `validity: 'valid' | 'expired'` and carries `expiresAt` (OPEN-305 answered: seven days, D-462); `revision`
  stays. C-CO-01 and C-CO-02 set the expiry; C-CO-04 and C-CO-05 answer `invitation_expired` after it.
- **Revision 2026-12-14 (G-001; change class C4, owner-approved in the 2026-12-14 session):** §2.6 adds C-CH-13
  `listUnreadNotes` and the type `UnreadNoteCount` (RV3-014, D-463): the client's count of trainer notes not yet
  displayed, per session. A note is unread until its `note_displayed` event (C-CH-04) exists. §3 names
  `coaching_unread_note_counts`. No existing contract changes.
- **Revision 2026-12-14 (G-037, G-074; change class C2, owner-approved in the 2026-12-14 session):** C-TR-08 writes a
  text cell (the exercise name and the header names) whose first character is `=`, `+`, `-` or `@` with a leading
  apostrophe `'` (OWASP CSV-injection guidance, D-470); numeric, id, date and unit cells are unchanged, and the
  signature is unchanged. §2.7 `FormatChoices` gains the optional `headerRow` ("Prima linie este antet", never
  preselected, BR-038, D-471): C-TR-02 `interpretRows` takes it and, when true, does not interpret record 1 as data
  (row numbers stay the file's lines). Additive: callers that omit it behave as before.
- **Revision 2026-12-22 (Tasks 297, 341, 198; change class C2, additive):** §2.6 adds C-CH-14 `scheduleMessage`, C-CH-15
  `editScheduledMessage`, C-CH-16 `setWeekTag` and C-CH-17 `clearWeekTag`; §2.7 adds C-TR-12 `undoImport`. §3 names
  `coaching_schedule_message`, `coaching_edit_scheduled_message`, `coaching_set_week_tag`, `coaching_clear_week_tag` and
  `transfer_undo_import`. The once-only dispatch of scheduled messages is `private.coaching_dispatch_due_messages`, not an
  API contract. No existing contract changes. TypeScript types and adapters are not part of this change.
- **Revision 2026-12-20 (Task 806; change class C2, owner answers to Questions 848 and 849):** the dispatch of scheduled
  messages is at-least-once with a 15-minute lease: `private.coaching_dispatch_due_messages` sets `claimedAt`, not
  `sentAt`, and the new `private.coaching_confirm_message_sent` sets `sentAt` after delivery; neither is an API contract.
  C-CH-15 `editScheduledMessage` answers `already_sent` once a message is claimed. No other contract changes.
- **Revision 2026-12-20 (Task 782; change class C2, additive reads; owner decision 2026-12-20: full server-side fix):**
  C-ST-12 gains two bounded invoker reads, and the existing signatures are unchanged. Own: `strength_list_exercise_sessions(p_exercise_id uuid,
  p_limit integer)` (migration `20261231090300`), the caller's live sessions that hold the exercise, newest first, each
  with only that exercise's sets (keys as C-ST-39), `p_limit` null = all; it feeds the exercise history (SCR-060), the
  Estimated 1RM widget and the reassign screen (SCR-070). Trainer: `strength_list_client_sessions(p_client_id uuid, p_from
  date, p_to date, p_limit integer)` (migration `20261231090400`), the three-argument answer cut to the newest `p_limit`
  sessions, authorized as before by row-level security through `private.can_read` (BR-023, D-424); the last-session
  widget reads 1, the client page a page of 20 and one more. §3 lists both. Impact: SQL tests deferred (D-729,
  `planning/test-gaps.md`).
- **Revision 2026-12-21 (Task 782 remainder; change class C2, additive read; owner decision 2026-12-21: build the server
  comparison read):** `strength_client_previous_sessions(p_session_id uuid)` (migration `20261231090500`), an invoker
  read: for each exercise of the session, the previous readable confirmed session (D-350) holding a set of it not
  excluded from comparison (D-346), carrying only those sets, in the shape of `strength_list_client_sessions`. It is the
  input of C-CH-12 `selectComparisonSets` on the trainer's session view (SCR-044), which no longer reads the client's
  history. Authorized by row-level security (BR-023, D-424). §3 lists it. Impact: SQL tests deferred (D-729).
- Scope: every use case of the 26 eligible features and F-090 (added in FLOW 09) (`docs/flow-03/functional-specs.md`). Eligibility is not approval
  [APF:14]; a contract is built only for a selected feature (ADR-015).
- Shape (ADR-006, ADR-012): a **command** writes through one SQL function in `public`, carries a device-generated
  `operationId` and, for edits, a `baseRevision`; a **query** reads tables or `security_invoker` views under RLS, or a
  read-only SQL function; a **model** contract is a pure TypeScript function in a domain's `model/` (no I/O, EN-4); a
  **device** contract reads or writes IndexedDB through `src/platform/device-store`; an **auth** contract calls the
  backend's auth API through `src/platform/backend`.
- Authorization column cites business rules; every server check is the database's (ADR-009). Reviewer: an in-context
  analytical pass, not an independent agent.

## 1. Shared kernel and platform contracts

```ts
// src/shared/result.ts — errors are values (ADR-012, D-403)
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

// src/shared/ids.ts
export type Brand<T, B extends string> = T & { readonly __brand: B };
export type Uuid = Brand<string, 'Uuid'>;
export type AccountId = Brand<Uuid, 'AccountId'>;
export type OperationId = Brand<Uuid, 'OperationId'>;        // one per intended action (BR-019)

// src/shared/time.ts (ADR-013)
export type CivilDate = Brand<string, 'CivilDate'>;          // 'YYYY-MM-DD', no zone (D-307)
export type Instant = Brand<string, 'Instant'>;              // ISO 8601 UTC, server time
export type IanaZone = Brand<string, 'IanaZone'>;            // e.g. 'Europe/Bucharest'

// src/shared/decimal.ts — canonical decimal strings, '.' separator, no binary float (D-408)
export type Decimal = Brand<string, 'Decimal'>;

// src/shared/errors.ts — error kinds common to every command and query
export type Unauthenticated = { kind: 'unauthenticated' };
export type Denied = { kind: 'denied' };                     // writes only; reads return no rows (D-424)
export type NotFound = { kind: 'not_found' };                // absent or not readable, indistinguishable (D-424)
export type Invalid<F extends string = string> = { kind: 'invalid'; field: F; code: string };
export type StaleRevision<C> = { kind: 'stale_revision'; currentRevision: number; current: C };  // BR-020
// Every edit carries a base revision; a missing base is Invalid<'baseRevision'> before any other check (D-431).
export type OperationConflict = { kind: 'operation_conflict' };                                  // BR-019
export type Unconfirmed = { kind: 'unconfirmed' };   // request sent, no acknowledgement (D-317, SM-3 row 10)
export type Offline = { kind: 'offline' };           // not sent: the device reports no connection (D-317)
export type Transport = Unconfirmed | Offline;
export type ConsentRequired = { kind: 'consent_required' };   // journal write without a current health consent (D-494)
export type CommonCommandError = Unauthenticated | OperationConflict | ConsentRequired | Transport;

// src/platform/device-store — a command waiting for a definitive answer (D-427)
export type PendingCommand = { accountId: AccountId; operationId: OperationId; name: string; input: unknown;
  createdAt: Instant };
```

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-PL-01 | `runCommand` | platform | any signed-in account | `(name: CommandName, input: I, opts: { operationId: OperationId })` → `Result<T, E \| CommonCommandError>` | `Transport` added by the client; server errors passed through; raised SQLSTATEs mapped (D-437): `22P02`, `22007`, `22008`, `23502`, `23514` → `Invalid`, `23505` → `OperationConflict`, classes `08`, `40`, `53`, `57`, `58` → `Unconfirmed` (the pending record stays), any other → `Invalid` with a payload-free log entry. A fault with status 0 or no code, `PGRST000` to `PGRST003`, or a 5xx whose code is not a SQLSTATE → `Unconfirmed`; a 401 → `Unauthenticated` (`Unconfirmed` if a sign-out retired the client). Reads through `query` do not apply the `PGRST00x` and 5xx rule: such a code is a failed read, which the domain answers as `Unconfirmed` (`readError`) | Server function decides | Reuses `operationId`; the id, command name and payload are written to C-PL-04 before sending and removed on a definitive answer (confirmed, invalid, denied, conflict) (D-427); no answer within 30 seconds aborts the request and answers `Unconfirmed` (D-451) | `src/platform/commands`; server `private.op_begin`, `private.op_finish`, table `platform_operations` | AC-F004-01, AC-F004-02, AC-F004-04, AC-F032-04 |
| C-PL-02 | `newOperationId` | platform | device | `()` → `OperationId` (`crypto.randomUUID()`) | — | — | One per intended action | `src/platform/commands` | AC-F004-03 |
| C-PL-03 | `draftStore` | device | device | `get(accountId)`, `put(draft)`, `remove(accountId)` → `Result<WorkoutDraft \| null, DraftStoreError>` | `{ kind: 'unreadable'; raw: unknown }`, `{ kind: 'storage_unavailable' }` | Account-scoped key (F-019 E2) | `put` is a full replace of the account's record | `src/platform/device-store`, IndexedDB `reps` / `workoutDrafts` (D-419); the same pattern keeps the import wizard draft in `importDrafts` (D-453) and age and sex in `referenceProfiles` (C-FO-106) | AC-F019-01, AC-F019-02 |
| C-PL-04 | `pendingCommands` | device | device | `put({ accountId; operationId; name; input })`, `remove(operationId)`, `list(accountId)` → `Result<PendingCommand[], DraftStoreError>`; at launch the app resends each listed command with its stored id | `{ kind: 'storage_unavailable' }` (the command is then not sent and the screen says so) | Account-scoped key | `put` before send; `remove` on a definitive answer, or when a first send answers `offline` (D-427, BR-019) | `src/platform/device-store`, IndexedDB `reps` / `pendingCommands`; `navigator.storage.persist()` requested on the first write (D-429) | AC-F004-01, AC-F004-03 |
| C-PL-05 | `checkClientVersion` | query | any signed-in account (never `anon`, D-450) | `()` → `{ supported: boolean }` (this build ≥ `platform_min_client_version()`) | `Transport`, `Unauthenticated`, `Invalid` | — | — | `platform_min_client_version` (§4.1, `authenticated` only); checked after sign-in; an unsupported build shows "Update required" and sends no command (D-450) | — (ADR-019 rollback) |
| C-PL-06 | dashboard layout model | model | device; the same rules run in C-ID-14 | `validateLayout(layout, registry)` → `Result<DashboardLayout, LayoutError>`; `parseLayout(raw: unknown)` → `Result<DashboardLayout, Invalid<'layout'>>` (shape only, for the device cache and C-ID-13 answers); `moveWidget(layout, widgetId, toIndex)`, `resizeWidget(layout, registry, widgetId, size)`, `addWidget(layout, registry, type, widgetId, config?)`, `removeWidget(layout, registry, widgetId)` → `Result<DashboardLayout, LayoutError \| NotFound \| Invalid<'toIndex' \| 'widgetId'>>` (the caller supplies new widget ids; nothing is clamped); `reconcileLayout(layout, registry, enabled: Set<FeatureId>, connections: Connection[])` → `{ layout; dropped: { widget: WidgetPlacement; reason: 'unknown_type' \| 'feature_disabled' \| 'pinned_gone' }[] }`, where a pinned-client widget is dropped when its relationship id is not among `connections` with `myPosition` trainer (C-CO-07) or the category it reads is not `shared` there; `defaultLayout(surface, registry)` → `DashboardLayout` (the `inDefault` entries in registry order, first size, id = type); `flowLayout(layout)` → `{ id; row; column; rowSpan; columnSpan }[]` on 2 columns. `DashboardLayout = { version: 1; surface; widgets: { id; type; size: 'S' \| 'M' \| 'L'; config: Record<string, Uuid> }[] }`; the registry entry's data half is `WidgetSpec` (type, surface, feature, sizes, removable, singleton, inDefault, configKeys, pinned). Limits: 24 widgets; 8 KB = 8,192 UTF-8 bytes of the compact JSON (`layoutBytes`). | `LayoutError` kinds of BR-050 | — | Pure | `@reps/shared/dashboard` (`packages/shared/src/dashboard.ts`, ADR-033, Task 755); the types, `defaultLayout` and `flowLayout` live in `packages/shared/src/dashboard-core.ts` (`@reps/shared/dashboard-core`, re-exported by `dashboard`) so a start bundle takes them without the rules (D-481, Task 758); the registry is passed in by each app | AC-F098-02, AC-F098-04, AC-F098-05, AC-F098-12, AC-F098-13 |

`CommandName` is the union of the SQL function names in §3; the platform maps `name` to `rpc(name, args)` and is the
only module that imports the backend SDK (EN-5).

## 2. Domain contracts

### 2.1 identity (F-001, F-098)

```ts
export type Profile = { id: AccountId; email: string; displayName: string | null; createdAt: Instant };
export type SignInError = { kind: 'code_invalid_or_expired' } | { kind: 'rate_limited' } | Transport;
export type Session = { accountId: AccountId; email: string; expiresAt: Instant };   // email: FLOW 11 revision
// WP-065, ADR-028: the record of one explicit consent (GDPR Art. 9(2)(a), D-487)
export type HealthConsent = { id: Uuid; textVersion: string; givenAt: Instant; withdrawnAt: Instant | null };
export type ConsentStatus = 'none' | 'given' | 'withdrawn';   // from the latest record
```

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-ID-01 | `requestSignInCode` | auth | anyone | `{ email: string; returnTo?: string }` → `Result<void, SignInError>` | as typed; never reveals whether the email has an account (F-001 E1) | — | Re-request sends a new code | Auth API `signInWithOtp` (ADR-007) | AC-F001-01 |
| C-ID-02 | `verifySignInCode` | auth | anyone | `{ email: string; code: string }` → `Result<Session, SignInError>`; first sign-in creates the account | as typed | — | — | Auth API `verifyOtp`; trigger `private.on_auth_user_created` creates `identity_profiles`; the measurement trigger on `identity_profiles` records `account_created` (D-430) | AC-F001-01, AC-F001-04 |
| C-ID-03 | `restoreSession` | auth | device | `()` → `Session \| null` (silent refresh) | `Transport` | — | — | Auth API `getSession`; lifetime OPEN-404 | AC-F001-02 |
| C-ID-04 | `signOut` | auth | signed-in | `()` → `void`; the account's draft stays on the device, hidden from other accounts (F-019 E2) | — | — | Yes | Auth API `signOut` | — (J-10) |
| C-ID-05 | `getMyProfile` | query | signed-in | `()` → `Result<Profile, Unauthenticated>` | as typed | BR-047 | — | table `identity_profiles` | AC-F001-01 |
| C-ID-06 | `updateDisplayName` | command | signed-in | `{ displayName: string \| null }` → `Result<Profile, Invalid<'displayName'> \| CommonCommandError>` | as typed | Own profile only (BR-047) | `operationId` | `identity_update_display_name` | AC-F020-02 |
| C-ID-07 | `giveHealthConsent` | command | signed-in | `()` (sends `HEALTH_CONSENT_VERSION`) → `Result<HealthConsent, Invalid<'textVersion'> \| CommonCommandError>`; with a current consent, that record | `invalid` (`textVersion`, `stale` or `required`) | Own record only | `operationId`; by state as well | `identity_give_health_consent` | AC-F001-05 |
| C-ID-08 | `withdrawHealthConsent` | command | signed-in | `()` → `Result<HealthConsent, NotFound \| CommonCommandError>` (the record with `withdrawnAt`) | `not_found` with no current consent | Own record only | `operationId` | `identity_withdraw_health_consent` | AC-F001-07 |
| C-ID-10 | `isAdmin` | query | signed-in | `()` → `Result<boolean, Unauthenticated \| Transport>` | as typed | The caller's own status only; the SQL function `identity_is_admin` | — | functions `identity_is_admin`, predicate `private.is_admin` (ADR-031) | Task 694 |
| C-ID-11 | `getAppSettings` | query | signed-in | `()` → `Result<AppSettings, Unauthenticated \| Transport>` | as typed | Every signed-in account reads (RLS) | — | table `app_settings` | Task 694 |
| C-ID-12 | `setAppSetting` | command | admin | `({key, value, baseRevision})` → `Result<AppSetting, Denied \| Invalid \| StaleRevision<AppSetting>>` | `denied`, `invalid` (key, value, baseRevision), `stale_revision`, `operation_conflict` | `private.is_admin()`; fixed keys and values; audit row | idempotent by operation id | function `admin_set_app_setting` | Task 694 |
| C-ID-09 | `getHealthConsents` | query | signed-in | `()` → `Result<HealthConsent[], Unauthenticated \| Transport>` | as typed | Own rows only (RLS) | — | table `identity_health_consents` | AC-F001-05, AC-F001-09 |
| C-ID-13 | `getDashboardLayout` | query | signed-in | `{ surface: 'client_home' \| 'trainer_home' }` → `Result<DashboardLayoutRecord \| null, Unauthenticated \| Transport \| Invalid<'layout'>>` (`invalid` when the stored layout fails `parseLayout` or the record's shape; Task 758), `DashboardLayoutRecord = { surface; layout: DashboardLayout; revision: number; updatedAt: Instant }` | as typed | Own row only (RLS, BR-051) | — | function `identity_get_dashboard_layout` over table `identity_dashboard_layouts`; client `identityData.getDashboardLayout` (`packages/domain-identity/src/data/index.ts`, Task 758), whose record check `layout-record.ts` loads on demand | AC-F098-07, AC-F098-10 |
| C-ID-14 | `setDashboardLayout` | command | signed-in | `{ surface; layout: DashboardLayout; baseRevision: number \| null }` → `Result<DashboardLayoutRecord, Invalid<LayoutError> \| StaleRevision<DashboardLayoutRecord> \| CommonCommandError>` | `invalid` with the `LayoutError` kinds of BR-050; `stale_revision` with the current record; `operation_conflict` | Own row only; `security definer`, `auth.uid()` required; the server runs the rules of C-PL-06 (BR-050, BR-051) | `operationId` + `baseRevision` (null creates the first row; null while a row exists, or a base that differs, answers `stale_revision` with the current record; a base with no row is `invalid` `baseRevision`) | `identity_set_dashboard_layout` (migration `20261224030100_identity_dashboard_layouts.sql`, Task 756; the registry is `private.dashboard_widget_types`, one row per widget type added by the task that registers the type; client `identityData.setDashboardLayout`, Task 758, which maps the stale `current` through the same record check); not behind the health-consent gate, which covers only `food_*`, `strength_*` and the import commands (`supabase/migrations/20261222060100_transfer_activities.sql:130`) | AC-F098-04, AC-F098-08, AC-F098-10, AC-F098-13 |
| C-ID-23 | `listNamedLayouts` | query | signed-in | `{ surface }` → `Result<NamedLayout[], Unauthenticated \| Transport \| Invalid<'layout'>>`, `NamedLayout = DashboardLayoutRecord & { id: Uuid; name: string }`, by name | as typed | Own rows only (RLS, BR-051) | — | function `identity_list_named_layouts` over table `identity_named_layouts` (ADR-054, Task 913) | — |
| C-ID-24 | `saveNamedLayout` | command | signed-in | `{ surface; name; layout: DashboardLayout; id: Uuid \| null; baseRevision: number \| null }` → `Result<NamedLayout, Invalid \| NotFound \| StaleRevision<NamedLayout> \| CommonCommandError>` | `invalid` on `name` (`required`, `too_long` over 40, `duplicate`, `too_many` over 10) or `layout` (BR-050); `stale_revision`; `not_found` | Own row only; `security definer`, `auth.uid()` required; outside the health-consent gate | `operationId`; `id` with `baseRevision` replaces | `identity_save_named_layout` (migration `20261231140100_identity_named_layouts.sql`, Task 913) | — |
| C-ID-25 | `deleteNamedLayout` | command | signed-in | `{ id: Uuid }` → `Result<null, Invalid<'operationId'> \| CommonCommandError>`; a row already gone answers the same | `operation_conflict` | Own row only; `security definer`, `auth.uid()` required | `operationId` | `identity_delete_named_layout` (Task 913) | — |
| C-ID-15 | `getRecallState` | query | signed-in | `()` → `Result<RecallState \| null, Unauthenticated \| Transport>`, `RecallState = { recallDismissedUntil: CivilDate; revision: number }`; null when the sheet was never dismissed | as typed | Own row only (RLS); no trainer read | — | function `identity_get_recall_state` over table `identity_recall_state`; client `identityData.getRecallState` (Task 222) | — |
| C-ID-16 | `dismissRecall` | command | signed-in | `{ dismissedOn: CivilDate }` → `Result<RecallState, Invalid<'dismissedOn'> \| CommonCommandError>`; the stored date is `dismissedOn` plus one month (Question 116) | `invalid` on `dismissedOn` (`required`, `invalid`, `out_of_range`: more than two days from the server's date); `operation_conflict` | Own row only; `security definer`, `auth.uid()` required; outside the health-consent gate (`identity_*`) | `operationId`; the same id returns the first result and writes once; a new id replaces the date and adds one revision | `identity_dismiss_recall` (migration `20261230030100_identity_recall_state.sql`, Task 222; client `identityData.dismissRecall`) | — |
| C-ID-19 | `getNotificationPreferences` | query | signed-in | `()` → `Result<NotificationPreference[], Unauthenticated \| Transport>`, `NotificationPreference = { kind: 'meal_reminder' \| 'water_reminder' \| 'workout_reminder' \| 'coaching_digest'; localTime: 'HH:MM'; timeZone: IanaZone; weekdays: Weekday[] (1 Monday .. 7 Sunday); channel: 'email' \| 'in_app'; enabled: boolean; revision: number }` | as typed | Own rows only (RLS); no trainer read | — | function `identity_get_notification_preferences` over table `identity_notification_preferences`; client `identityData.getNotificationPreferences` (Task 109) | — |
| C-ID-20 | `saveNotificationPreference` | command | signed-in | `{ draft: { kind; localTime; timeZone; weekdays; channel; enabled }; baseRevision }` (0 when none) → `Result<NotificationPreference, Invalid<'kind'\|'localTime'\|'timeZone'\|'weekdays'\|'channel'\|'enabled'\|'baseRevision'> \| StaleRevision<NotificationPreference \| null> \| CommonCommandError>` | `invalid` with codes `required`, `invalid`, `duplicate` (weekdays), `digest_email_only` (channel); `stale_revision`; `operation_conflict` | Own row only; `security definer`, `auth.uid()` required; outside the health-consent gate; `kind` is one of the four of C-ID-19; no reminder of any kind is delivered (delivery is not built); a stored opt-in is not proof of eligibility | `operationId`; the same id returns the first result; a new id with the current base adds one revision; disable = `enabled` false | `identity_save_notification_preference` (migration `20261231092000_identity_notification_preferences.sql`, Task 108; client `identityData.saveNotificationPreference`) | — |
| C-ID-21 | `signInLink` | auth | device | `waiting()` → `{ email } \| null`; `accept()` → `Result<Session, SignInError>`, after C-ID-04 for the account in use when there is one; `decline()` → `void`. A link waits when another account is stored, or none is and this device did not ask a code for its email (ADR-050) | as typed | — | — | Auth API `setSession` (ADR-007 R-04); the link's session is held in memory until the answer | — |
| C-ID-22 | `markOnboardingSeen` | command | signed-in | `()` → `Result<{ onboardingSeenAt: Instant }, CommonCommandError>`; the first time is kept | `operation_conflict` | `security definer`, own row, outside the consent gate | `operationId` | `identity_mark_onboarding_seen` (Task 479) | — |
| C-ID-17 | `getWeeklyCheckin` | query | signed-in | `{ weekStart: CivilDate }` → `Result<WeeklyCheckin \| null, Unauthenticated \| Invalid<'weekStart'> \| Transport>`, `WeeklyCheckin = { weekStart: CivilDate; body: string; revision: number; updatedAt: Instant }`; null when none was written | `invalid` on `weekStart` (`required`, `not_monday`) | Own row only (RLS); no trainer read, with or without a grant | — | function `identity_get_weekly_checkin` over table `identity_weekly_checkins` (migration `20261231020100_identity_weekly_checkins.sql`, Task 224); no client yet | — |
| C-ID-18 | `setWeeklyCheckin` | command | signed-in | `{ weekStart: CivilDate; body: string; baseRevision: number \| null }` → `Result<WeeklyCheckin, Invalid<'weekStart' \| 'body' \| 'baseRevision'> \| StaleRevision<WeeklyCheckin> \| CommonCommandError>` | `invalid` (`weekStart`: `required`, `invalid`, `not_monday`; `body`: `required`, `too_long` over the 4000-character storage guard; `baseRevision`: `invalid`, `no_row`); `stale_revision` with the current row; `operation_conflict` | Own row only; `security definer`, `auth.uid()` required; outside the health-consent gate (`identity_*`) | `operationId` + `baseRevision` (null creates the first row of the week; null while a row exists, or a base that differs, answers `stale_revision`) | `identity_set_weekly_checkin` (Task 224); no client yet | — |

Every `food_*`, `strength_*` and `transfer_*` command answers `ConsentRequired` without a current consent of
its subject and stores nothing (D-494, AC-F001-06); a delete stays open after a withdrawal (AC-F001-07).
Every query of the caller's own `food_*`, `strength_*` and `transfer_*` data, by table, view or function, answers as for
an account with no rows without a current consent; export (C-TR-07, C-TR-10, C-TR-18) and a trainer's reads of a client do not
change (ADR-044).

`returnTo` (C-ID-01) carries the invitation route so the app returns to it after sign-in (AC-F001-04); the invitation
token stays in the URL fragment and in memory, never in the email (D-410).

### 2.2 measurement (F-013)

```ts
export type PilotEventType =
  | 'account_created' | 'invitation_issued' | 'invitation_reissued' | 'invitation_cancelled'
  | 'invitation_opened' | 'invitation_accepted' | 'grant_changed' | 'food_entry_created'
  | 'workout_session_confirmed' | 'note_published' | 'note_publication_denied' | 'note_displayed'
  | 'comment_saved' | 'import_batch_confirmed' | 'export_downloaded' | 'account_deleted';
```

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-ME-01 | `recordEvent` | server-internal | the command's SQL function | `(type, ids, attrs)` → `void` | Swallowed in a subtransaction (BR-044) | Not callable by clients | `note_displayed`: once per note (unique index) | `private.record_event`, table `measurement_events` | AC-F013-01, AC-F013-02, AC-F013-03, AC-F013-04, AC-F014-07, AC-F018-07, AC-F068-04 |
| C-ME-02 | `readPilotEvents` | operator query | pilot operator | SQL over `measurement_events` → CSV | — | Service role only (no client policy) | — | provider SQL console (ADR-016) | AC-F013-02 |
| C-ME-03 | `freezePilot` | operator command | pilot operator | kickoff date, zone, roster, pairings (OPEN-321) | Refused after `frozen_at` | Service role only | — | tables `measurement_pilot_settings`, `measurement_pilot_roster`, `measurement_pilot_pairings` | — ([B:722]) |

No client-facing measurement contract exists; the app has no event-sending code except the two command inputs of D-421
(`elapsedMs`) and `recordNoteDisplayed` (C-CH-04). Task 115 adds the device-side read types (`PilotEvent`, `EventGap`) and
a typed read port in `src/domains/measurement/` for C-ME-02 and the view `measurement_event_gaps`; it has no backend
binding and no caller (the operator stays outside the app), and an event type holds no note text, load, reps or energy
value (BR-044). How a client could reach the operator read is an open owner question on Task 115.

### 2.3 consent (F-002, F-003, F-020, F-021, F-067)

```ts
export type Category = 'workouts' | 'nutrition';
export type GrantState = 'shared' | 'not_shared';
export type InvitationSecret = { token: string } | { code: string };
export type IssuedInvitation = { invitationId: Uuid; token: string; code: string }      // shown once (D-410)
  | { invitationId: Uuid; secretsWithheld: true };                                      // replayed receipt
export type InvitationPreview = { trainerDisplayName: string | null; trainerEmail: string; alreadyConnected: boolean };
export type InvitationError =
  | { kind: 'invitation_invalid' } | { kind: 'invitation_expired' } | { kind: 'own_invitation' }
  | { kind: 'already_connected' } | { kind: 'rate_limited' };       // D-441: 100 failed attempts per account per hour
export type PendingInvitation = { id: Uuid; label: string; issuedAt: Instant; reissueCount: number;
  revision: number;                                       // the base of reissue and cancel (D-431)
  expiresAt: Instant | null;                              // issue + 7 days (D-462); null = issued before expiry, never expires
  validity: 'valid' | 'expired' };                        // derived by the server at read time; expired stays pending
export type Connection = { relationshipId: Uuid; myPosition: 'client' | 'trainer'; clientId: AccountId;
  trainerId: AccountId; clientName: string | null; clientEmail: string; trainerName: string | null;
  trainerEmail: string; clientLabel: string | null; acceptedAt: Instant;   // clientLabel: the issuer's private label (D-318)
  grants: Record<Category, { state: GrantState; version: number }> };   // server-confirmed (D-322)
export type GrantVersion = { id: Uuid; category: Category; version: number; state: GrantState; changedAt: Instant };
export type GrantChangeError = Denied | StaleRevision<{ version: number; state: GrantState }> | Invalid<'category_or_state'>;
```

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-CO-01 | `createInvitation` | command | any account as trainer (D-318) | `{ label: string }` → `IssuedInvitation` | `Invalid<'label'>`, common | Issuer = actor | `operationId`; a retry returns the invitation id with `secretsWithheld: true` (secrets are never stored, D-410); the device then calls C-CO-02 | `consent_create_invitation` | AC-F067-01 |
| C-CO-02 | `reissueInvitation` | command | issuer | `{ invitationId; baseRevision }` → `IssuedInvitation` | `NotFound`, `Invalid<'status'>`, `StaleRevision`, common | Issuer only (BR-026, BR-043) | `operationId` | `consent_reissue_invitation` | AC-F020-05, AC-F020-06 |
| C-CO-03 | `cancelInvitation` | command | issuer | `{ invitationId; baseRevision }` → `void` | `NotFound`, `Invalid<'status'>`, `StaleRevision`, common | Issuer only | `operationId` | `consent_cancel_invitation` | AC-F067-03 |
| C-CO-04 | `previewInvitation` | query (records `invitation_opened`) | signed-in client | `InvitationSecret` → `Result<InvitationPreview, InvitationError \| Unauthenticated>` | as typed | Signed in; never consumes the token or changes consent (BR-026) | Read-only for consent; event per call | `consent_preview_invitation` | AC-F001-04, AC-F020-02, AC-F020-03, AC-F020-05, AC-F020-06, AC-F020-07, AC-F013-04 |
| C-CO-05 | `acceptInvitation` | command | signed-in client | `InvitationSecret & { share: Record<Category, boolean> }` → `Connection` | `InvitationError`, common | Not the issuer; no existing pair (D-320); grants only as ticked (BR-027) | `operationId`; retry gives one relationship (F-020 Failure recovery) | `consent_accept_invitation` | AC-F002-01, AC-F002-03, AC-F020-01, AC-F020-03, AC-F020-04, AC-F020-07, AC-F020-08 |
| C-CO-06 | `listPendingInvitations` | query | trainer | `()` → `PendingInvitation[]` | `Unauthenticated` | Issuer's own pending only (BR-043) | — | view `consent_pending_invitations` | AC-F067-01, AC-F067-02, AC-F067-03, AC-F067-04 |
| C-CO-07 | `listMyConnections` | query | client or trainer | `()` → `Connection[]` | `Unauthenticated` | Parties of the relationship | — | view `consent_my_connections` | AC-F020-01, AC-F021-04 |
| C-CO-08 | `changeGrant` | command | client | `{ relationshipId; category; state: GrantState; baseVersion: number }` → `GrantVersion` | `GrantChangeError`, `Invalid<'baseVersion'>`, common; a same-state change returns `ok` with the current version and stores nothing (TV-038) | Owning client only (AC-F002-04, BR-046); effective from the next request (BR-024) | `operationId` + `baseVersion` (mandatory, D-431) | `consent_change_grant` | AC-F002-02, AC-F002-04, AC-F021-01, AC-F021-02, AC-F021-04, AC-F069-03 |
| C-CO-09 | `getGrantHistory` | query | client or trainer | `{ relationshipId }` → `GrantVersion[]` | `Unauthenticated` | Parties only | — | table `consent_grant_versions` | AC-F002-02 |
| C-CO-10 | `canRead` | server predicate | every protected read and note write | `(actor, client, category, entryDate?)` → boolean | — (default deny) | BR-023, BR-024, BR-025, BR-046 | — | `private.can_read` (the only `private` function `authenticated` can execute, D-436), RLS policies on `food_entries`, `strength_sessions`, `strength_sets`, `coaching_session_notes`, `coaching_session_comments`; `strength_exercises` follows a readable set (D-433) | AC-F001-03, AC-F003-01, AC-F003-02, AC-F003-05, AC-F020-04, AC-F021-01, AC-F021-03, AC-F022-07, AC-F090-02, AC-F090-08, AC-F090-06 |
| C-CO-12 | `getConnection` | query | client or trainer | `{ relationshipId }` → `Result<Connection, NotFound>` | as typed | Parties of the relationship; names through `consent_counterpart_profiles` (D-430) | — | view `consent_my_connections` filtered by `relationship_id` | AC-F021-04, AC-F090-01, AC-F090-02, AC-F090-08 |
| C-CO-11 | `readInvitationSecret` | model | device | `(url: string \| null, typedCode: string \| null)` → `Result<InvitationSecret, Invalid<'code'>>` (token from the URL fragment; code normalized: trim, upper-case, ambiguous characters per OPEN-402) | as typed | — | — | `consent/model` | AC-F001-04 |

Care circles (Epic 173): a circle around a child profile of its guardian, members with a role and, per event kind
(`feeding`, `nappy`), a read permission that `canWrite` extends to writing. No trainer path. Every circle read and
write of events through `canRead` or its write counterpart also needs the guardian's current health consent, so after a
withdrawal nobody, the guardian included, reads or records an event; the circle, membership and roster reads are not
gated by it. An account id never leaves the database: a member is named by `memberId`. Migrations `20261231103870`,
`20261231160000`, `20261231160100`, `20261231170000`, `20261231170100`, `20261231210000`.

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-CO-13 | `createCircle` | command | signed-in | `{ role: string (1 to 64 characters) }` → `{ circleId; profileId }`: a new child profile, its circle and the caller as guardian with both kinds, read and write | `Invalid<'role'>` (`invalid`), `Invalid<'circle'>` (`too_many`: 5 child profiles), common | Guardian = actor | `operationId` | `consent_create_circle` | — |
| C-CO-14 | `inviteMember` | command | guardian | `{ circleId; role; permissions: { category: 'feeding' \| 'nappy'; canWrite: boolean }[] (1 or 2, each kind once) }` → `{ invitationId; code }`, single use, valid 7 days | `NotFound`, `Invalid<'role' \| 'permissions'>` (`invalid`), `Invalid<'invitation'>` (`too_many`: 20 open invitations of the inviter), common | Guardian of the subject only | `operationId`; a retry answers `{ invitationId; secretsWithheld: true }`; never resent on its own | `consent_invite_member` | — |
| C-CO-15 | `cancelCircleInvitation` | command | guardian | `{ invitationId }` → `{}` | `NotFound` (also an accepted one), common | Guardian only | `operationId` | `consent_cancel_circle_invitation` | — |
| C-CO-16 | `acceptCircleInvitation` | command | signed-in | `{ code }` → `{ circleId }`; the membership and its permissions come from the invitation | `invitation_invalid`, `invitation_expired`, `already_connected`, `Invalid<'circle'>` (`too_many`: the circle has 20 members, the guardian included), common | Holder of the code | `operationId`; the code is not kept on the device | `consent_accept_circle_invitation` | — |
| C-CO-17 | `removeCircleMember` | command | guardian | `{ circleId; memberId }` → `{}`; permissions go with the membership | `NotFound` (also the guardian's own), common | Guardian only | `operationId` | `consent_remove_circle_member` | — |
| C-CO-18 | `leaveCircle` | command | member | `{ circleId }` → `{}` | `Invalid<'member'>` (`guardian`: the guardian cannot leave), `NotFound`, common | Own membership | `operationId` | `consent_leave_circle` | — |
| C-CO-19 | `logFeedingEvent` | command | member with write | `{ circleId; kind: 'feeding' \| 'nappy'; occurredAt: Instant }` → `{ eventId; revision: 1 }`; the recorder's role is stored with the event | `Invalid<'kind'>` (`invalid`), `Invalid<'occurredAt'>` (`required`; `out_of_range`: over 24 hours ahead or over one year back), `NotFound` (no such circle or no write permission), `double_entry` (the window is not decided, so nothing is refused today), `consent_required` (the guardian's consent, answered to a caller with write), common | `private.can_write` on the circle's subject | `operationId` | `feeding_log_event` | — |
| C-CO-20 | `deleteCircleEvent` | command | guardian | `{ eventId }` → `{}` | `NotFound`, common | Guardian of the event's subject only | `operationId` | `consent_delete_event` | — |
| C-CO-21 | `deleteCircle` | command | guardian | `{ circleId }` → `{}`; the child profile, circle, members, permissions, invitations and events go | `NotFound`, common | Guardian only | `operationId` | `consent_delete_circle` | — |
| C-CO-22 | `listCircles` | query | signed-in | `()` → `{ id; profileId; myRole; isGuardian; permissions }[]` (the caller's own memberships and permissions only) | `Unauthenticated`, `Transport` | Row-level security on the circle tables; a child profile is visible to its guardian only | — | `consent/data` `circle.ts` | — |
| C-CO-23 | `listCircleEvents` | query | member | `{ profileId; limit: 1 to 100 (the client sends 100) }` → `{ events: { id; kind; occurredAt; recordedRole; recordedByMe: boolean }[] }`, newest first, only the kinds the caller may read; the recorder's account id is not answered and no client role may select `actor_id` | `Invalid<'limit'>` (`out_of_range`), `Unauthenticated` | `private.can_read` per event kind, so none without the guardian's consent | — | `consent_circle_events_list` | — |
| C-CO-24 | `circleRoster` | query | guardian | `{ circleId }` → `{ members: { memberId; role }[] (not the guardian); invitations: { invitationId; role }[] (open and unexpired) }` | `NotFound`, `Unauthenticated` | Guardian only | — | `consent_circle_roster` | — |
| C-CO-25 | `listSharingByRecipient` | query | client | — → relationship, trainer name, category, state, version, changedAt, window | transport | Client only | — | view `consent_sharing_by_recipient` | Task 1039 |
| C-CO-26 | `saveCoachingPlan`, `deleteCoachingPlan` | command | signed-in | name, exercises, note, base revision → plan; `planId` | `Invalid`, `NotFound`, `StaleRevision`, transport | Own plan | operation id | `coaching_save_plan`, `coaching_delete_plan` | Task 1020 |
| C-CO-27 | `assignCoachingPlan`, `unassignCoachingPlan` | command | trainer | `planId, clientId, dueDate`; `assignmentId` → assignment | `Invalid` (dueDate), `NotFound` (no accepted relationship), transport | The trainer of an accepted relationship | operation id | `coaching_assign_plan`, `coaching_unassign_plan` | Task 1020 |
| C-CO-28 | `moveAssignment` | command | client | `{ assignmentId, dueDate }` → assignment (the original due date and counted week stay) | `Invalid` (`dueDate`; `assignmentId`: `past`), `NotFound`, transport | The client of the assignment, while the relationship is accepted | operation id | `coaching_move_assignment` | Task 1044 |
| C-CO-29 | `createStarterLink`, `deleteStarterLink` | command | trainer of the plan | `{ planId }` → `{ planId, token }`, the same link when it exists; `{ planId }` | `NotFound`, transport | Own plan | operation id | `coaching_create_starter_link`, `coaching_delete_starter_link` (Task 1041) | — |
| C-CO-30 | `getStarterRoutine` | query | any signed-in account with the token | `{ token }` → `{ name, version, own, saved, exercises: { name, sets, reps }[] }` of the plan's latest version; no note, no load, no trainer; writes nothing (Question 870) | `NotFound`, `Unauthenticated`, transport | The token | — | `coaching_get_starter_routine` (Task 1041) | — |
| C-CO-31 | `saveStarterRoutine` | command | any signed-in account with the token | `{ token, version }` → `{ routineId }`; a routine the caller owns and wrote (C-ST-54), its exercises matched by name or created; no relationship, assignment or grant | `NotFound`, `StaleRevision` (a newer version), `ConsentRequired`, transport | The token; the caller's own journal | operation id | `coaching_save_starter_routine` (Task 1041) | — |
| C-CO-32 | `listStarterLinks` | query | trainer | `{ trainerId }` → `{ planId, token }[]` | transport | Row-level security: own links | — | table `coaching_starter_links` (Task 1041) | — |

Decline (F-020 A1) has no contract: it leaves the screen and changes nothing on the server (SM-1 row 7). FLOW 05's
`declineInvitation` / `useDeclineInvitation` are not contracts; whether a declined invitation is recorded is OPEN-324
(FLOW 09 RV2-027, RV1-018). The
"Change requested" state of AC-F021-02 is the UI state between sending C-CO-08 and its result (D-322); the server never
stores a requested state.

### 2.4 food (F-006, F-014, F-017, F-032, F-033)

```ts
export type EnergyUnit = 'kcal' | 'kJ';
export type Basis = 'per_100_g' | 'per_100_ml' | 'per_serving';
export type PreparationState = 'as_sold' | 'prepared' | 'not_stated';
export type LabelEntryInput = { route: 'manual' | 'copy' | 'catalog'; catalogProductId?: Uuid; personalFoodId?: Uuid; recipeId?: Uuid; foodName?: string; labelEnergyValue: Decimal;
  energyUnit: EnergyUnit; basis: Basis; preparationState: PreparationState;
  portionPreparationState: PreparationState; portionQuantity: Decimal;
  proteinPerBasis?: Decimal; fatPerBasis?: Decimal; carbohydratePerBasis?: Decimal;
  fibrePerBasis?: Decimal; sugarsPerBasis?: Decimal; saltPerBasis?: Decimal; saturatedFatPerBasis?: Decimal;   // g (F-094)
  cholesterolPerBasis?: Decimal; sodiumPerBasis?: Decimal;                                                      // mg (F-094)
  journalDate: CivilDate; entryZone: IanaZone; copiedFrom?: Uuid; elapsedMs?: number };
export type EnergyOnlyInput = { route: 'energy_only'; foodName?: string; labelEnergyValue: Decimal;
  energyUnit: EnergyUnit; basis: 'whole_portion'; wholePortionConfirmed: true;
  journalDate: CivilDate; entryZone: IanaZone; elapsedMs?: number };
export type FoodEntryInput = LabelEntryInput | EnergyOnlyInput;
export type FoodEntry = { id: Uuid; clientId: AccountId; route: FoodEntryInput['route']; catalogProductId?: Uuid; personalFoodId?: Uuid; recipeId?: Uuid; foodName: string | null;
  labelEnergyValue: Decimal; energyUnit: EnergyUnit; basis: Basis | 'whole_portion';
  preparationState: PreparationState | null; portionQuantity: Decimal | null; portionMeasure: 'g' | 'mL' | 'serving' | null;
  energyValue: Decimal;                                   // unrounded E (BR-006)
  proteinPerBasis: Decimal | null; fatPerBasis: Decimal | null; carbohydratePerBasis: Decimal | null;  // null = unknown
  fibrePerBasis: Decimal | null; sugarsPerBasis: Decimal | null; saltPerBasis: Decimal | null;          // g, null = unknown
  saturatedFatPerBasis: Decimal | null; cholesterolPerBasis: Decimal | null; sodiumPerBasis: Decimal | null;  // g, mg, mg
  journalDate: CivilDate; entryZone: IanaZone; copiedFrom: Uuid | null; recordedAt: Instant;
  updatedAt: Instant | null; deletedAt: Instant | null; revision: number;
  mealSlotId?: Uuid | null; eatenAt?: Instant | null };            // ADR-036
export type SavedMealLine = Omit<LabelEntryInput, 'route' | 'journalDate' | 'entryZone' | 'elapsedMs' | 'copiedFrom'>
  & { energyValue: Decimal };                              // a line holds the label values and the portion as an entry does
export type SavedMeal = { id: Uuid; clientId: AccountId; name: string; lines: SavedMealLine[]; revision: number };
export type SavedMealLineInput = Omit<SavedMealLine, 'energyValue'>;   // what a save sends; the server computes the portion's energy
export type SavedMealInput = { mealId?: Uuid; baseRevision?: number; name: string; lines: SavedMealLineInput[] };
export type NutrientKey = 'fibre' | 'sugars' | 'salt' | 'saturatedFat' | 'cholesterol' | 'sodium';
export type FoodField = 'labelEnergyValue' | 'energyUnit' | 'basis' | 'portionQuantity' | 'preparationState'
  | 'wholePortionConfirmed' | 'journalDate' | 'entryZone' | NutrientKey | 'mealSlotId' | 'eatenAt';
// `code` of a food Invalid: 'required' | 'required_non_negative' | 'positive' | 'non_negative' | 'measure_mismatch'
//   | 'prepared_value_required' | 'unknown_zone' | 'replaced' | 'unknown' | 'bad_time' (last two: ADR-036).
export type FoodError = Invalid<FoodField | 'route' | 'macros' | 'baseRevision'> | NotFound | StaleRevision<FoodEntry>
  | CommonCommandError;   // Offline: nothing stored, the form keeps its values (D-345)
export type DayTotals = { journalDate: CivilDate; lines: { unit: EnergyUnit; totalUnrounded: Decimal; entryCount: number }[] };
export type DayTotalLine = { unit: EnergyUnit; displayTotal: string; entryCount: number };  // [] = "No entries"
// F-091 Water tracking and F-092 Intermittent fasting (ADR-025, D-477, D-478): owner-only.
export type WaterEntry = { id: Uuid; clientId: AccountId; journalDate: CivilDate; amountMl: number; entryZone: IanaZone;
  deletedAt: Instant | null; revision: number };
export type WaterError = Invalid<'amountMl' | 'journalDate' | 'entryZone' | 'baseRevision'> | NotFound
  | StaleRevision<WaterEntry> | CommonCommandError;
export type Fast = { id: Uuid; clientId: AccountId; startedAt: Instant; endedAt: Instant | null; revision: number };
export type FastError = Invalid<'startedAt' | 'endedAt' | 'baseRevision'> | { kind: 'already_open'; current: Fast }
  | { kind: 'end_before_start' } | { kind: 'not_open' } | NotFound | StaleRevision<Fast> | CommonCommandError;
// F-093 goals, F-094 day nutrients, F-095 targets (ADR-026, D-482..D-485).
export type GoalEnergy = { value: Decimal; unit: EnergyUnit };
export type FoodGoal = { id: Uuid; clientId: AccountId; setBy: AccountId; energy: GoalEnergy; proteinG: Decimal | null;
  fatG: Decimal | null; carbohydrateG: Decimal | null; effectiveFrom: CivilDate; revision: number };
export type GoalInput = { energy: GoalEnergy; proteinG?: Decimal; fatG?: Decimal; carbohydrateG?: Decimal; effectiveFrom: CivilDate };
export type GoalError = Invalid<'energy' | 'proteinG' | 'fatG' | 'carbohydrateG' | 'effectiveFrom' | 'clientId'> | Denied
  | CommonCommandError;   // Denied: the trainer has no active nutrition grant
export type TargetNutrient = NutrientKey | 'water';
export type TargetUnit = 'g' | 'mg' | 'ml';
export type NutrientTarget = { id: Uuid; clientId: AccountId; nutrient: TargetNutrient; amount: Decimal; unit: TargetUnit;
  weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7 | null; effectiveFrom: CivilDate; revision: number };
export type TargetInput = { nutrient: TargetNutrient; amount: Decimal; unit: TargetUnit; weekday?: NutrientTarget['weekday'];
  effectiveFrom: CivilDate };
export type TargetError = Invalid<'nutrient' | 'amount' | 'unit' | 'weekday' | 'effectiveFrom'> | CommonCommandError;
export type DayNutrients = { journalDate: CivilDate; lines: { nutrient: NutrientKey; total: Decimal; entriesWithValue: number;
  entriesWithout: number }[] };
export type DayMacros = { journalDate: CivilDate; lines: { macro: 'protein' | 'fat' | 'carbohydrate'; total: Decimal;
  entriesWithValue: number; entriesWithout: number }[] };
```

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-FO-01 | `saveFoodEntry` | command | client | `FoodEntryInput` → `FoodEntry`; optional `mealSlotId?: Uuid \| null`, `eatenAt?: Instant \| null` (Task 204, ADR-036: checked as in C-FO-02, `Invalid` `mealSlotId` `unknown` or `eatenAt` `bad_time`, nothing written) | `FoodError` | Owner = actor (BR-046, BR-047) | `operationId`; `elapsedMs` excluded from the hash (D-421) | `food_save_entry` | AC-F017-08, AC-F006-01, AC-F006-02, AC-F014-03, AC-F014-04, AC-F014-05, AC-F014-06, AC-F014-07, AC-F032-02, AC-F032-04, AC-F033-01 |
| C-FO-02 | `reviseFoodEntry` | command | client | `{ entryId; baseRevision; input: FoodEntryInput & { mealSlotId?: Uuid \| null; eatenAt?: Instant \| null } }` → `FoodEntry` | `FoodError` | Owner only (BR-046) | `operationId` + `baseRevision` (BR-020) | `food_revise_entry` | AC-F017-02, AC-F032-03 |
| C-FO-03 | `deleteFoodEntry` | command | client | `{ entryId; baseRevision }` → `FoodEntry` (with `deletedAt`), or `DeletedRecord` without a health consent | `FoodError` | Owner only | `operationId` + `baseRevision` | `food_set_entry_deleted` (`p_deleted = true`) | AC-F017-06 |
| C-FO-04 | `undoDeleteFoodEntry` | command | client | `{ entryId; baseRevision }` → `FoodEntry` | `FoodError` (`invalid/replaced` for replaced entries) | Owner only | `operationId` + `baseRevision` | `food_set_entry_deleted` (`p_deleted = false`) | AC-F017-06 |
| C-FO-05 | `replaceEnergyOnlyEntry` | command | client | `{ entryId; baseRevision; input: LabelEntryInput }` → `{ replacement: FoodEntry; replacedId: Uuid }`; optional `mealSlotId?: Uuid \| null`, `eatenAt?: Instant \| null` (Task 204, ADR-036: checked as in C-FO-02, `Invalid` `mealSlotId` `unknown` or `eatenAt` `bad_time`, nothing written; a key left out keeps the replaced entry's value) | `FoodError` | Owner only | `operationId` + `baseRevision`; atomic (BR-013) | `food_replace_energy_only` | AC-F033-04 |
| C-FO-06 | `getFoodDay` | query | client | `{ date: CivilDate; accountId }` → `{ entries: FoodEntry[]; totals: DayTotals }` | `Unauthenticated` | Own rows; totals owner-only (BR-025) | — | table `food_entries` + view `food_day_totals`, each read filtered on `journal_date` (G-026); the entries also on `client_id` (G-050) | AC-F017-01, AC-F017-02, AC-F017-03, AC-F017-04, AC-F017-07, AC-F003-04 |
| C-FO-07 | `getFoodEntry` | query | client | `{ entryId; accountId }` → `Result<FoodEntry, NotFound>` | as typed | Own row (or granted trainer, read only) | — | table `food_entries` filtered on `id` and `client_id` (G-050) | AC-F001-03, AC-F006-01, AC-F006-03, AC-F014-03, AC-F033-03 |
| C-FO-08 | `getClientFoodDay` | query | trainer | `{ clientId; date }` → `FoodEntry[]` (no totals; `eatenAt` when entered, never `mealSlotId`) | `Unauthenticated` | `canRead(nutrition, journal_date)` (BR-023); deleted rows hidden | — | `food_get_client_day` (table `food_entries`; time through `food_client_entry_times`, ADR-036) | AC-F003-01, AC-F003-04, AC-F021-03, AC-F090-02, AC-F090-03, AC-F090-07 |
| C-FO-09 | `computePortionEnergy` | model | device | `{ labelEnergyValue; basis; portionQuantity }` → `Result<Decimal, Invalid<FoodField>>` (`E = V × P × f`) | as typed | — | Pure | `food/model` (scaled BigInt, D-408) | AC-F006-02, AC-F014-01 |
| C-FO-10 | `validateFoodEntryInput` | model | device | `Partial<FoodEntryInput>` → `Result<FoodEntryInput, Invalid<FoodField>[]>`; Save is enabled only on `ok` | as typed | — | Pure; same vectors as the SQL checks (TV-001..TV-014) | `food/model` | AC-F014-02, AC-F014-04, AC-F014-05, AC-F033-02 |
| C-FO-11 | `formatDayTotals` / `formatEnergy` | model | device | `DayTotals` → `DayTotalLine[]`; `Decimal` → display string (0 dp, half away from zero; `ro-RO`) | — | — | Pure (BR-006, BR-012, D-308 label) | `food/model` | AC-F006-03, AC-F014-06, AC-F017-03, AC-F017-05, AC-F017-07, AC-F033-03 |
| C-FO-12 | `prefillCopy` | model | device | `(source: FoodEntry, today: CivilDate)` → draft `LabelEntryInput` with `copiedFrom` and "Copied from" markers; nothing is written | — | — | Pure (D-340, BR-014) | `food/model` | AC-F032-01, AC-F032-02 |
| C-FO-13 | `saveWaterEntry` | command | client | `{ journalDate: CivilDate; amountMl: number; entryZone: IanaZone }` → `WaterEntry` | `WaterError` | Owner = actor (ADR-025) | `operationId` | `food_save_water` | AC-F091-01, AC-F091-03, AC-F091-04 |
| C-FO-14 | `deleteWaterEntry` | command | client | `{ entryId; baseRevision; deleted: boolean }` → `WaterEntry` (`deleted: false` restores), or `DeletedRecord` for a delete without a health consent | `WaterError` | Owner only | `operationId` + `baseRevision` | `food_set_water_deleted` | AC-F091-02 |
| C-FO-15 | `getWaterDay` | query | client | `{ date: CivilDate; accountId }` → `{ entries: WaterEntry[]; totalMl: number }` | `Unauthenticated` | Own rows only; no trainer read (D-477) | — | table `food_water_entries` + view `food_water_day_totals` | AC-F091-01, AC-F091-02, AC-F091-05 |
| C-FO-16 | `validateWaterAmount` | model | device | `string` → `Result<number, Invalid<'amountMl'>>`: whole millilitres above zero, never rounded or clamped | as typed | — | Pure; same vectors as the SQL check | `food/model` | AC-F091-03 |
| C-FO-17 | `startFast` | command | client | `{ startedAt: Instant }` → `Fast` | `FastError` (`already_open`) | Owner = actor (ADR-025) | `operationId` | `food_start_fast` | AC-F092-01, AC-F092-02 |
| C-FO-18 | `endFast` | command | client | `{ fastId; endedAt: Instant }` → `Fast` | `FastError` (`end_before_start`, `not_open`) | Owner only | `operationId` | `food_end_fast` | AC-F092-03 |
| C-FO-19 | `reviseFast` | command | client | `{ fastId; baseRevision; startedAt: Instant; endedAt: Instant \| null }` → `Fast` | `FastError` (`stale_revision`, `end_before_start`) | Owner only | `operationId` + `baseRevision` | `food_revise_fast` | AC-F092-04 |
| C-FO-20 | `getFasts` | query | client | `()` → `Fast[]`, newest first | `Unauthenticated` | Own rows only; no trainer read (D-478) | — | table `food_fasts` | AC-F092-01, AC-F092-05 |
| C-FO-21 | `fastDuration` | model | device | `{ startedAt; endedAt: Instant \| null; now: Instant }` → `{ minutes: number; open: boolean }`; an end before the start is an error | as typed | — | Pure | `food/model` | AC-F092-03 |
| C-FO-22 | `saveGoal` | command | client | `GoalInput` → `FoodGoal` (`setBy` = the client) | `GoalError` | Owner = actor (BR-046) | `operationId` | `food_save_goal` | AC-F093-01, AC-F093-02, AC-F093-03 |
| C-FO-23 | `saveTrainerGoal` | command | trainer | `{ clientId; input: GoalInput }` → `FoodGoal` (`setBy` = the trainer; the client's own rows are never touched) | `GoalError` (`denied`) | Active nutrition grant: `canRead(nutrition, effective_from)` (ADR-026, ADR-009) | `operationId` | `food_set_trainer_goal` | AC-F093-06, AC-F093-07 |
| C-FO-24 | `getGoals` | query | client | `{ accountId }` → `FoodGoal[]` (own and trainer-set, newest start first) | `Unauthenticated` | Own rows; trainer rows only while the grant is active | — | `food_get_goals` (table `food_goals`) | AC-F093-01, AC-F093-06, AC-F093-07, AC-F093-08 |
| C-FO-25 | `getClientGoals` | query | trainer | `{ clientId }` → `FoodGoal[]` | `Unauthenticated` | `canRead(nutrition, effective_from)` (BR-023) | — | table `food_goals` | AC-F093-08 |
| C-FO-26 | `resolveGoal` | model | device | `{ goals: FoodGoal[]; date: CivilDate; setBy?: 'client' \| 'trainer' }` → `FoodGoal \| null`: the latest start not after the date | — | — | Pure | `food/model` | AC-F093-05 |
| C-FO-27 | `goalProgress` | model | device | `{ goal; totals: DayTotals }` → `{ unit; total; goal } \| null` (null when the day has no line in the goal's unit; no conversion, D-302) | — | — | Pure | `food/model` | AC-F093-04 |
| C-FO-28 | `getDayNutrients` | query | client | `{ date: CivilDate }` → `DayNutrients` | `Unauthenticated` | Owner-only view (BR-025) | — | view `food_day_nutrients` | AC-F094-01, AC-F094-04 |
| C-FO-29 | `saveNutrientTarget` | command | client | `TargetInput` → `NutrientTarget` | `TargetError` | Owner = actor (ADR-025) | `operationId` | `food_save_target` | AC-F095-01, AC-F095-02, AC-F095-03 |
| C-FO-30 | `getNutrientTargets` | query | client | `{ accountId }` → `NutrientTarget[]` | `Unauthenticated` | Own rows only; no trainer read (D-484) | — | table `food_nutrient_targets` | AC-F095-01, AC-F095-06 |
| C-FO-31 | `resolveTarget` | model | device | `{ targets; nutrient; date }` → `NutrientTarget \| null`: a weekday target of the date's weekday wins over an every-day target; the latest start not after the date | — | — | Pure | `food/model` | AC-F095-04, AC-F095-05 |
| C-FO-32 | `getDayMacros` | query | client | `{ date: CivilDate }` → `DayMacros` | `Unauthenticated` | Owner-only view (BR-025); no trainer aggregate (AC-F003-04) | — | view `food_day_macro_totals` (ADR-025, PT-001) | AC-F017-03, AC-F003-04 |
| C-FO-33 | `macroBreakdown` | model | device | `(day: DayMacros, totals: DayTotals, factors?: EnergyFactors)` → `MacroBreakdown \| null` (`factors` defaults to `MACRO_ENERGY_FACTORS`: protein 4, fat 9, carbohydrate 4 kcal/g, D-512): grams per macro (C-FO-32 via `macroSummary`) and each macro's share of the macro energy in whole percent, half away from zero, exact decimals; `null` for a day with no entries; `no_share` with `kj_entries` (D-302; a day with any kJ entry gets no share), `no_macros` or `zero_energy`; `incomplete` when some entry lacks a macro | — | — | Pure; never stored (BR-008) | `food/model` (Task 81, PT-006) | AC-F017-03 |
| C-FO-34 | `repeatFoodEntry` | command | client | `{ sourceId: Uuid; dates: CivilDate[] }` → `{ entries: FoodEntry[] }` (one entry per date, `copiedFrom` = the source, in date order: a `copy` entry for a label source; for an energy-only source an `energy_only` entry with the source's stored energy copied exactly, nothing derived, D-513) | `FoodError` with `Invalid<'dates'>` (`required`, `too_many` above 7, `duplicate`); `NotFound` for a source that is not the caller's live entry | Owner = actor (BR-046); source owned by the caller | `operationId`; the date set is hashed sorted; a changed payload is `OperationConflict`; one transaction | `food_repeat_entry` (ADR-025, ADR-010; BR-049, Task 79) | AC-F032-02, AC-F032-04 |
| C-FO-38 | `saveSavedMeal` | command | client | `{ mealId?: Uuid; baseRevision?: number; name: string; lines: SavedMealLine[] }` → `SavedMeal` (without `mealId` a meal is created; with it the caller's meal is replaced whole and `baseRevision` is required) | `FoodError` with `Invalid` on `name`, `lines` (`required`), `baseRevision`, or any line field of C-FO-01 with the 1-based `line`; `NotFound`; `StaleRevision<SavedMeal>`; an energy-only line is `Invalid<'basis'>` (`required`) | Owner = actor; no trainer read (Question 100) | `operationId`; `baseRevision` on replace; one transaction | `food_save_saved_meal` (ADR-025, ADR-010; Task 147); adapter `foodSavedMeals.saveSavedMeal` (Task 148) | — |
| C-FO-39 | `logSavedMeal` | command | client | `{ mealId: Uuid; journalDate: CivilDate; entryZone: IanaZone }` → `{ entries: FoodEntry[] }` (one `copy` entry per line, in line order, the stored values copied, `copiedFrom` empty) | `FoodError` with `Invalid<'journalDate' \| 'entryZone'>`; `NotFound` for a meal that is not the caller's | Owner = actor; meal owned by the caller | `operationId`; same id returns the first result, another meal, date or zone under it is `OperationConflict`; a new id writes the lines again; one transaction | `food_log_saved_meal` (ADR-025, ADR-010; Task 147); adapter `foodSavedMeals.logSavedMeal` (Task 148) | — |
| C-FO-40 | `setFoodSettings` | command | client | `{ netCarbsMode: boolean }` → `{ clientId; netCarbsMode; revision }` (net carbohydrate = carbohydrate minus fibre, sugar alcohols not subtracted, Question 105; the setting is stored, nothing is computed) | `Invalid<'netCarbsMode'>`, common | Owner = actor; one row per account, no trainer read | `operationId`; a repeat returns the stored result, a new id adds one revision | `food_set_settings`, table `food_settings` (ADR-025; Task 303, PT-600) | — |
| C-FO-41 | `analyseNutrients` | model | device | `(days: DayNutrients[], from: CivilDate, to: CivilDate)` → `Result<NutrientTotal[], Invalid<'range'>>` (per nutrient: exact unrounded `total`, null when no entry carries it, and the `incompleteCount`; inverted range is `inverted`; no reference-intake comparison, Question 99) | `Invalid<'range'>` | Pure over owner-only rows (C-FO-26) | — | `food/model` `analysis.ts` (Task 152, PT-213) | AC-F094-02 |
| C-FO-42 | `composeNutritionReport` | model | device | `{ from; to; totals: DayTotals[]; macros: DayMacros[]; nutrients: DayNutrients[] }` → `Result<NutritionReport \| { kind: 'empty' }, Invalid<'range'>>` (days with entries in the civil range, kcal and kJ apart, unknown macros and nutrients null, never 0; no file format, no workouts or weight) | `Invalid<'range'>` | Pure over owner-only rows; no trainer access | — | `food/model` `report.ts` (Task 134, PT-104) | AC-F094-02 |
| C-FO-43 | `buildGroceryPayload` | model | device | `(items: { name; quantity }[], confirmation: { confirmed: true } \| null)` → `Result<{ items: { name; quantity }[] }, { kind: 'not_confirmed' } \| Invalid<'items'>>` (nothing is built without the explicit confirmation; no provider call; item names are never logged, QG-05) | `not_confirmed`, `Invalid<'items'>` | Pure; only the item list leaves | — | `food/model` `grocery-sync.ts` (Task 327, PT-624) | — |
| C-FO-48 | `reportCatalogIssue` | command | client | `{ description?: string; photoPaths?: string[] }` → `{ reportId; description; photos: { position; storagePath }[]; createdAt }` (the report and its photo references in one call; photo references are object names in the private bucket under the caller's own folder) | `Invalid<'report' \| 'description' \| 'photoPaths'>` (`description` `required` when the description is blank and there is no photo; `photoPaths` `invalid_path` with the 1-based `position`), common | Owner = actor, taken from the session; no reviewer notice, no catalog change, no read for anyone but the owner (Task 330 tables, Question 132 reviewer path not designed) | `operationId`; the same id returns the first result and writes one report; the same id with another body is `OperationConflict`; one transaction | `food_report_catalog_issue` (ADR-025, ADR-010; Task 331); the function writes no event and no log line, QG-05 | — |
| C-FO-49 | `readFoodSeries` | query | device | `(from: CivilDate, to: CivilDate)` → `Result<{ totals: DayTotals; macros: DayMacros }[], Unauthenticated \| Transport \| Invalid<'range'>>` from `food_daily_series` (C-FO-35) and `DayNutrients[]` from the owner-only view `food_day_nutrients` over the range; the database's totals are drawn or composed as read, never recomputed; a macro no entry carries has no total, never 0 | `Invalid<'range'>` (`inverted`), `Unauthenticated`, `Transport` | Owner-only views and function (C-FO-35, C-FO-26); no trainer read | — | `food/data` `series.ts` (Tasks 135 and 218) | — |
| C-FO-50 | `listSavedMeals` | query | client | `{ accountId }` → `Result<SavedMeal[], Unauthenticated \| Transport>`: the caller's meals with their lines in position order, oldest meal first; a nutrient that was not entered is left out, never 0 | `Unauthenticated`, `Transport` | Owner-only (row-level security on `food_saved_meals` and `food_saved_meal_lines`); no trainer read (Question 100) | — | `food/data` `saved-meals.ts` (Task 149) | — |
| C-FO-51 | `readFoodSettings` | query | client | `{ accountId }` → `Result<{ netCarbsMode: boolean; revision: number }, Unauthenticated \| Transport>`; no row yet reads as `{ netCarbsMode: false, revision: 0 }` | `Unauthenticated`, `Transport` | Owner-only (`food_settings` policy); no trainer read | — | `food/data` `settings.ts` `foodSettings.getSettings`, and `setNetCarbsMode` over C-FO-40 (Task 305) | — |
| C-FO-52 | `saveRoutineItem` | command | client | `{ itemId?: Uuid; baseRevision?: number; foodName?: string; labelEnergyValue; energyUnit; basis; preparationState; portionQuantity; weekdays: Weekday[]; active: boolean }` → the item with its `revision` (without `itemId` an item is created; with it the caller's item is replaced whole and `baseRevision` is required) | `Invalid` on a label field of C-FO-01, `basis` (`required`), `weekdays` (`required`, `invalid`), `baseRevision`; `NotFound`; `StaleRevision` | Owner = actor, taken from the session; no trainer read | `operationId`; the same id returns the first result and writes one item; one transaction | `food_save_routine_item` (ADR-025, ADR-010; Task 197); adapter `foodRoutineItems.saveRoutineItem` | — |
| C-FO-53 | `setWeeklyBudget` | command | client | `{ weekStart: CivilDate (a Monday); energyKcal: number; effectiveFrom?: CivilDate }` → `{ weekStart; energyKcal; effectiveFrom; revision }` (one row per week, replaced whole, one revision added each time) | `Invalid` on `weekStart` (`required`, `invalid`, `not_monday`), `energyKcal` (`required`, `negative`), `effectiveFrom` (`invalid`, `out_of_week`) | Owner = actor, taken from the session; no trainer read | `operationId`; the same id returns the first result and writes one row | `food_set_weekly_budget` (ADR-025, ADR-010; Task 211); table `food_weekly_budgets`; nothing carries into the next week (Question 115) | — |
| C-FO-54 | `readWeekProgress` | query | client | `{ weekStart: CivilDate (a Monday) }` → `{ weekStart; budget: { energyKcal; effectiveFrom; revision } \| null; subtotals: { energyUnit; total; entryCount }[] }` (live entries by journal date over the seven days, one subtotal per unit, kcal and kJ never combined, BR-003, BR-010, BR-012) | `Invalid` on `weekStart` (`required`, `not_monday`); `Unauthenticated` | Owner = actor; no trainer read | — | `food_week_progress` (Task 211) | — |
| C-FO-56 | `setPlanSettings` | command | client | `{ hardDaysPerWeek: number (integer 0 to 7); targetSource: 'manual' \| 'trainer' \| 'calculated' }` → `{ hardDaysPerWeek; targetSource; revision }` (one row per client, replaced whole, one revision added each time; `calculated` is reserved until the calculator PF-027 exists) | `Invalid` on `hardDaysPerWeek` (`required`, `not_integer`, `out_of_range` with `min: 0`, `max: 7`, never clamped) and `targetSource` (`required`, `invalid`) | Owner = actor, taken from the session; no trainer read | `operationId`; the same id returns the first result and writes one row | `food_set_plan_settings` (ADR-025, ADR-010; Task 316); table `food_plan_settings` | — |
| C-FO-60 | `savePersonalFood` | command | client | `{ foodId?: Uuid; baseRevision?: number; name: string; basis: 'per_100_g' \| 'per_100_ml'; energyUnit: 'kcal' \| 'kJ'; energyValue: Decimal; proteinPerBasis?; fatPerBasis?; carbohydratePerBasis?; code?: string (GTIN-8, 12, 13 or 14, Task 290); entryZone: Zone (required without `foodId`) }` → `PersonalFood = { id; clientId; name; basis; energyUnit; energyValue; proteinPerBasis; fatPerBasis; carbohydratePerBasis; code; entryDate; createdAt; updatedAt; revision }` (without `foodId` a food is created; with it the caller's food is replaced whole and `baseRevision` is required) | `Invalid` on `name`, `basis`, `energyUnit`, `energyValue`, the macros (`non_negative`), `baseRevision`, `entryZone` (`unknown_zone`) and `code` (`not_digits`, `bad_length`, `bad_check_digit`, `duplicate`), and `basis` (`in_use`: a replace that changes the basis of a food a recipe line uses), never clamped; `NotFound`; `StaleRevision` with `currentRevision` and `current`; `Unauthenticated` | Owner = actor, taken from the session; a trainer reads current non-deleted rows only through `private.can_read` for `nutrition` (ADR-035); no trainer write (BR-046); anonymous denied | `operationId`; the same id returns the first result, a changed payload under the same id is `operation_conflict` | `food_save_personal_food` (ADR-035, ADR-025, ADR-010; Tasks 139, 290); table `food_personal_foods`; unique `code` per client among live rows | — |
| C-FO-62 | `searchLibrary` | query | client | `{ query: string; maxCookMinutes?: integer; maxCostLevel?: CostLevel }` → `{ recipes: LibraryRecipe[] }`, `LibraryRecipe = { id; title; portions; energyPerPortion: Decimal; energyUnit; cookMinutes: number \| null; costLevel: CostLevel \| null; steps: string[]; ingredients: { foodName; quantity: Decimal; measure }[] }`, the title is matched case-blind and ignoring Romanian diacritics: every word of the query is the start of a title word, or its Romanian stem is, or it is the other number of an irregular plural (`ou`/`ouă`, `măr`/`mere`, `păr`/`pere`); up to 50, by title; a filter keeps recipes at or under the time and band, and drops those with the value empty | `Invalid<'query'>` (`required`: no letter or digit; `too_long`: over 200 characters), `Invalid<'maxCookMinutes' \| 'maxCostLevel'>`; `Unauthenticated` | Every signed-in user reads; no client write (no write policy, select grant only); anonymous denied | — | `food_search_library` (ADR-025; Task 281); column `search_words`, index `food_library_recipes_search` (migration `20261231210200`) | — |
| C-FO-63 | `readMealIdeas` | query | client | `{ journalDate: CivilDate; limitEnergy: number; energyUnit: 'kcal' \| 'kJ' }` → `{ journalDate; energyUnit; remaining: Decimal; ideas: LibraryRecipe[]; otherUnitRecipes: number }` (remaining = limit minus the day total of `food_day_totals` in that unit, at least 0, computed in SQL; ideas = library recipes of that unit with energy per portion at most the remaining, fullest first, up to 50) | `UnitMismatch` (`unit_mismatch` with `energyUnit`, `otherUnit`: the day holds entries in the other unit, nothing converted, BR-003); `Invalid` on `journalDate`, `energyUnit`, `limitEnergy`; `Unauthenticated` | Owner = actor; reads only the caller's own day totals | — | `food_meal_ideas` (Task 313) | — |
| C-FO-64 | `saveServing` | command | client | `{ foodId: Uuid; name: string; grams: Decimal (greater than 0); preparationState?: 'as_sold' \| 'prepared' \| 'not_stated' }` → `Serving = { id; foodId; clientId; name; grams: Decimal; preparationState; createdAt }` (a serving belongs to one of the caller's personal foods; no edit or delete command) | `Invalid` on `name` (`required`), `grams` (`positive`), `preparationState`, `foodId` (`invalid`; `mass_only` for a food per 100 mL, Task 194), never clamped; `NotFound` (a food that is not the caller's, indistinguishable from a missing one); `Unauthenticated` | Owner = actor, taken from the session; a trainer only reads the rows, with the nutrition grant and a current food (`private.can_read`, ADR-043); no trainer write (BR-046); anonymous denied | `operationId`; the same id returns the first result and saves once, a changed payload under the same id is `operation_conflict` | `food_save_serving` (ADR-025, ADR-010; Task 193); table `food_personal_servings`, composite foreign key (food id, client id) to `food_personal_foods` | — |
| C-FO-65 | `saveRecipe` | command | client | `{ recipeId?: Uuid; baseRevision?: number; name: string; batchWeightGrams: Decimal (greater than 0); ingredients: { foodId: Uuid; grams: Decimal (greater than 0) }[] (at least one); entryZone: Zone (required without `recipeId`); sourceUrl?: string \| null (`https://` address, at most 2000 characters; absent keeps the stored one on a replace, `null` removes it; never fetched); cookMinutes?: integer \| null (0 or more); costLevel?: CostLevel \| null (`cheap`, `medium`, `expensive`; same absent and `null` rule); portions?: integer \| null (1 or more; same absent and `null` rule; else `Invalid` `portions` `positive`) }` → `Recipe = { id; clientId; name; batchWeightGrams: Decimal \| null (null on a C-FO-101 copy until a save weighs it); instructions: string \| null; ingredientLines: string[] \| null; copiedLines: string[] \| null (the text of the copied library recipe; only C-FO-101 writes it and no save changes it); sourceUrl: string \| null; cookMinutes: number \| null; costLevel: CostLevel \| null; portions: number \| null; ingredients: { foodId; grams }[]; createdAt; updatedAt; revision }` (without `recipeId` a recipe is created; with it the caller's recipe and its lines are replaced whole and `baseRevision` is required; recipe and lines are written in one transaction) | `Invalid` on `name`, `batchWeightGrams` (`positive`), `ingredients` (`required`), `foodId`, `grams` (`positive`; ingredient errors carry `line`), `energyUnit` (`mismatch`: foods in kcal and kJ in one recipe, BR-003), `recipeId`, `baseRevision`, `entryZone` (`unknown_zone`), `sourceUrl` (`invalid`, `too_long`), `cookMinutes`, `costLevel` (`invalid`), never clamped; `NotFound` (a recipe or ingredient food that is not the caller's; carries `line` for an ingredient); `StaleRevision` with `currentRevision` and `current`; `Unauthenticated` | Owner = actor, taken from the session; a trainer only reads the rows, with the nutrition grant for the recipe's `entry_date` (`private.can_read`, ADR-043); no trainer write (BR-046); anonymous denied | `operationId`; the same id returns the first result, a changed payload under the same id is `operation_conflict` | `food_save_recipe` (ADR-025, ADR-010; Task 142); tables `food_recipes` (column `copied_lines`, migration `20261231220000`), `food_recipe_ingredients`, composite foreign key (food id, client id) to `food_personal_foods` | — |
| C-FO-66 | `setDayReviewed` | command | client | `{ journalDate: CivilDate }` → `DayReview = { clientId; journalDate; reviewedAt }` (stores the fingerprint of the day's non-deleted entries as seen: `id:revision`, ordered by id; marking again replaces it) | `Invalid` on `journalDate` (`required`), `Unauthenticated` | Owner = actor, taken from the session; a trainer has no path to set it (BR-046); anonymous denied | `operationId`; the same id returns the first result, a changed payload under the same id is `operation_conflict` | `food_set_day_reviewed` (ADR-037, ADR-010; Task 232); table `food_day_reviews` | — |
| C-FO-67 | `readDayReview` | query | client or trainer | `{ clientId: Uuid; journalDate: CivilDate }` → `DayReview \| null` (`null` when there is no mark, the day's fingerprint is no longer the one seen, or the caller may not read it) | `Invalid` on `clientId`, `journalDate` (`required`); `Unauthenticated` | Owner reads own; a trainer only with an active nutrition grant: `canRead(nutrition, journalDate)` (ADR-037, ADR-009); revocation applies on the next read | — | `food_get_day_review` (runs as the caller: row-level security on `food_day_reviews` and `food_entries`; Task 232) | — |
| C-FO-103 | `clearDayReview` | command | client | `{ journalDate: CivilDate }` → `{ clientId; journalDate }` (removes the caller's own mark of the day; ok also when there is none) | `Invalid` on `journalDate` (`required`), `consent_required`, `Unauthenticated` | Owner = actor, taken from the session; a trainer has no path (BR-046); anonymous denied | `operationId`; the same id returns the first result, a changed payload under the same id is `operation_conflict` | `food_clear_day_review` (ADR-037, ADR-010; Task 234); table `food_day_reviews` | — |
| C-FO-55 | `saveMealLabels` | command | client | `{ labels: string[] (non-empty, in meal order); baseRevision: number (0 when none saved) }` → `{ labels: string[]; revision }` (the set is replaced whole, one revision added each time; each label trimmed, 1 to 40 characters) | `Invalid` on `labels` (`required`, `too_long` with `max: 40`, both with the 1-based `index`) and `baseRevision` (`required`); `StaleRevision` with `currentRevision` and `current` | Owner = actor, taken from the session; no trainer read | `operationId`; the same id returns the first result and writes one set | `food_save_meal_labels` (ADR-025, ADR-010; Task 230); table `food_meal_labels` | — |
| C-FO-68 | `saveMealSlots` | command | client | `{ slots?: { id?: Uuid; label: string }[]; baseRevision?: number }` → `{ slots: MealSlot[]; revision }`, `MealSlot = { id; label; position; revision }` (without `slots` it answers the set; an owner with no slot is first seeded with Mic dejun, Prânz, Cină, Gustări; with `slots`, 1 to 50 in meal order, the set is replaced and a slot left out is deleted, its entries keep `eatenAt` and show no slot; label 1 to 40 characters after trim) | `Invalid<'slots' \| 'baseRevision'>` (`required`, `too_long`, `too_many`, `unknown`, with `index`); `StaleRevision<MealSlot[]>`; `consent_required`; `Unauthenticated` | Owner = actor; owner-only read by row policy, no trainer path, no direct write | `operationId` + `baseRevision` | `food_save_meal_slots` (ADR-036, ADR-025, ADR-010); read: table `food_meal_slots` | — |
| C-FO-69 | `setMealTarget` | command | client | `{ mealSlotId: Uuid; energyKcal: Decimal; proteinG?: Decimal; fatG?: Decimal; carbohydrateG?: Decimal; effectiveFrom: CivilDate }` → `MealTarget = { id; clientId; mealSlotId; energyKcal; proteinG; fatG; carbohydrateG; effectiveFrom; revision }` (one row per save; latest start not after a date applies, then latest saved; deleting a slot deletes its targets; owner read by row-level security on `food_meal_targets`) | `Invalid<'mealSlotId' (unknown) \| 'energyKcal' (required_positive, too_large) \| 'proteinG' \| 'fatG' \| 'carbohydrateG' (non_negative, too_large) \| 'effectiveFrom' (required)>`; `consent_required`; common | Owner only | `operationId` | `food_set_meal_target` | |
| C-FO-70 | `getMealTargets` | query | client | `{ accountId }` → `MealTarget[]` (latest start first, then latest saved) | `Unauthenticated`; transport | Owner only, row-level security | — | table `food_meal_targets`; `food/data` `meal-targets.ts` (Task 209) | — |
| C-FO-71 | `mealTargetProgress` | model | device | `{ targets: MealTarget[]; mealSlotId: Uuid; date: CivilDate; entries: FoodEntry[] }` → `{ unit: 'kcal'; total: Decimal; target: Decimal } \| null` (null with no target on the date or no live kcal entry of that slot and date; kJ entries are left out, never converted, D-302; `resolveMealTarget` picks the latest start not after the date) | — | Pure over the caller's own data | — | `food/model` `meal-targets.ts` (Task 209) | — |
| C-FO-72 | `searchCatalog` | query | client | `{ query: string; limit: number (1 to 50) }` → `{ products: CatalogProduct[] }`, `CatalogProduct = { id; source: 'open_food_facts' \| 'usda_fdc' \| 'curated'; sourceCode; name; gtin \| null; energyKcalPer100g; proteinPer100g; fatPer100g; carbohydratePer100g (Decimal \| null, unknown is never 0); fetchedAt; brand (string or null, the search and barcode answers); facts (object or null: fiber, sugar, saturatedFat, salt per 100 g, allergens, ingredients, portions) }`; every word of the query starts a word of the name, Romanian diacritics ignored; a word also matches by its Romanian stem, irregular plural or the row's aliases; by relevance (all words whole, name start, Romanian sources, known energy, shorter name); punctuation separates words in both | `Invalid` on `query` (`required`, `too_short` under 2 letters or digits, `too_many_words` above 10, `too_long` above 200) and `limit` (`out_of_range`), never clamped; `Unauthenticated` | Public reference data: every signed-in user reads, no client write, anonymous denied; no health consent | — | `food_search_catalog` (ADR-025; Task 248); table `food_catalog_products`; index `food_catalog_products_search`; `food/data` `catalog.ts` | — |
| C-FO-73 | `lookupGtin` | query | client | `{ code: string (8, 12, 13 or 14 digits) }` → `CatalogProduct`; codes compare in the 14-digit form | `not_found`; `Invalid<'code'>` (`bad_format`); `Unauthenticated` | As C-FO-72 | — | `food_lookup_gtin` (Task 252); index `food_catalog_products_gtin` | — |
| C-FO-74 | `setFavourite` | command | client | `{ reference: `{ catalogProductId: Uuid } \| { personalFoodId: Uuid }`; on: boolean }` → `{ catalogProductId \| null; personalFoodId \| null; on; taggedAt \| null }` (`on` true adds the mark and keeps the time of an existing one; false deletes it, and removing a missing one succeeds) | `Invalid` on `reference` (`exactly_one`, `invalid`), `on` (`required`); `NotFound` (setting a food that does not exist or is not the caller's current one); `consent_required` (not for a removal); `Unauthenticated` | Owner = actor, taken from the session; no trainer path (ADR-025 rule 1); anonymous denied | `operationId`; the same id returns the first result, a changed payload under the same id is `operation_conflict` | `food_set_favourite` (ADR-025, ADR-010; Task 258); table `food_favourites` | — |
| C-FO-75 | `listFavourites` | query | client | the caller's rows `{ id; catalogProductId \| null; personalFoodId \| null; taggedAt }` | `Unauthenticated`; transport | Owner only, row-level security, with a current health consent (ADR-044) | — | table `food_favourites` (Task 258); `food/data` `favourites.ts` (Task 259) | — |
| C-FO-76 | `setRating` | command | client | `{ reference: `{ catalogProductId: Uuid } \| { personalFoodId: Uuid }`; rating: 1 \| 2 \| 3 \| 4 \| 5 }` (taste, whole stars, Question 118) → `{ catalogProductId \| null; personalFoodId \| null; rating; ratedAt }` (one rating per food; rating again replaces it) | `Invalid` on `reference` (`exactly_one`, `invalid`), `rating` (`required`, `out_of_range`), never rounded or clamped; `NotFound`; `consent_required`; `Unauthenticated` | Owner = actor, taken from the session; no trainer path and no average across users; anonymous denied | `operationId`; the same id returns the first result, a changed payload under the same id is `operation_conflict` | `food_set_rating` (ADR-025, ADR-010; Task 267); table `food_ratings` | — |
| C-FO-77 | `listRatings` | query | client | the caller's rows `{ id; catalogProductId \| null; personalFoodId \| null; rating; ratedAt }` | `Unauthenticated`; transport | Owner only, row-level security, with a current health consent (ADR-044) | — | table `food_ratings` (Task 267); `food/data` `ratings.ts` (Task 268) | — |
| C-FO-78 | `compareFoods` | model | device | `(first: ComparableFood, second: ComparableFood)` → `{ field; difference: Decimal \| null }[]` over `COMPARED_FIELDS` (energy in kcal, protein, fat, carbohydrate, per 100 g; Question 117); first minus second, exact; `null` when either value is unknown, never 0 (BR-008) | — | Pure | — | `food/model` `compare.ts` (Task 260) | — |
| C-FO-35 | `getDailySeries` | query | client | `{ from: CivilDate; to: CivilDate }` → `{ days: DaySeriesPoint[] }`, `DaySeriesPoint = { journalDate; energy: { energyUnit; totalUnrounded: Decimal; entryCount }[]; macros: { macro; totalUnrounded: Decimal \| null; entriesWithValue; entriesWithout }[] }`, one point per journal date in the range with live entries, ascending; a macro no entry entered is `null`, never 0; kcal and kJ separate | `Unauthenticated`; `Invalid<'range'>` (`required`, `from_after_to`), never clamped | Owner-only (`security invoker` over `food_day_totals` and `food_day_macro_totals`); no trainer read (BR-025, AC-F003-04) | — | `food_daily_series` (ADR-025, Task 131); index `food_entries_client_day` | AC-F017-03, AC-F003-04 |
| C-FO-79 | `foodRecentEntries` | query | client | `{ limit: number (1 to 50) }` → `{ entries: FoodEntry[] }`, the caller's own live entries, last saved first; a repeated food is listed each time | `Invalid<'limit'>` (`out_of_range`), never clamped; `Unauthenticated` | Owner only, decided in the database; empty without a current health consent (ADR-044) | — | `food_recent_entries` (Task 262) | — |
| C-FO-80 | `matchFoodText` | query | client | `{ description: string (up to 500 characters, 20 distinct words) }` → `{ lines: { word; products: CatalogProduct[] (1 to 5, shortest name first) }[]; unmatched: string[] }`; Postgres `romanian` full-text search, diacritics ignored; numbers, one-character and joining words are unmatched | `Invalid<'description'>` (`required`, `too_long`, `too_many_words`); `Unauthenticated` | As C-FO-72; nothing stored or logged | — | `food_match_text` (Task 264); index `food_catalog_products_match` | — |
| C-FO-102 | `readProductExtras` | query | client | `{ productId: Uuid }` → `{ micronutrients: object \| null (vitamins and minerals per 100 g, the unit is the key's suffix; a value the source lacks is absent, never 0); images: { licence; attribution; sourceUrl; data (base64 WebP) }[] }` | `not_found`; `Unauthenticated` | As C-FO-72 | — | `food_catalog_extras`; tables `food_catalog_products`, `food_images`; `food/data` `catalog.ts` | — |
| C-FO-105 | `readDayReference` | query | client | `{ date: CivilDate; accountId; entries: FoodEntry[] }` → `{ rows: ReferenceRow[] (every loaded EFSA row, cells as published); nutrients: DayNutrients (C-FO-28); micronutrients: { key; total: Decimal; entriesWithValue; entriesWithout }[] }`; micronutrients count only entries of a catalog product entered per 100 g; a nutrient no entry has is left out, never 0; no unit is converted; a reference value applies only for the chosen age (and sex, where the row is for one sex), from the rows for children and adults: PRI, else AI, else safe intake, in the absolute daily unit EFSA states, shown in the unit of the total where the two are metric steps apart (sodium and chloride g to mg, fluoride mg to µg, exact); rows per MJ and ages or sexes with several rows answer a reason instead of a value; vitamin A (RE), folate (DFE) and vitamin K (K1) carry a caveat | `Unauthenticated`; transport; one failed read fails the whole | Public reference data (`food_reference_values`, `food_catalog_products`); day nutrients as C-FO-28 | — | `app-core` `food-reference.ts`; `food/data` `reference.ts`; `food/model` `reference.ts` | — |
| C-FO-106 | `readProfile`, `saveProfile`, `forgetProfile` | device | client | `(accountId)` → `{ age: integer 1 to 999 \| null; sex: 'male' \| 'female' \| null }`; both optional, never preset; both null removes the record; never sent to the server | `storage_unavailable`; `unreadable` | Signed-in account key; removed at sign-out | Full replace | `food/data` `reference.ts` over C-PL-03 `referenceProfileStore` | — |
| C-FO-81 | `saveMealPlan` | command | client | `{ planId?: Uuid; baseRevision?: number; weekStart: CivilDate (a Monday); source?: 'self' \| 'generator' (create only; default `self`); items: MealPlanItem[] (at least one on a create; a replace may send none); plannedSlots?: { weekday: 1..7; mealSlotId: Uuid }[] \| null }` (`plannedSlots` null: every slot planned; left out on a replace: kept; an item outside the selection is refused, `Invalid` `mealSlotId`, `not_planned`, with `line`; `Invalid<'plannedSlots'>` `required`, `invalid`, `duplicate`; a slot not the caller's: `NotFound`), `MealPlanItem = { weekday: 1..7 (1 = Monday); mealSlotId: Uuid; recipeId?: Uuid; foodId?: Uuid (exactly one of the two); portion: Decimal (greater than 0; grams of cooked food for a recipe, grams or millilitres of the basis for a food) }` → `MealPlan = { id; clientId; weekStart; status: 'draft' \| 'active'; source: 'self' \| 'generator' \| 'trainer'; plannedSlots; items (each with `id` and `locked`, Task 174; mealSlotId null once its slot is deleted; recipeId or foodId null); createdAt; updatedAt; revision }` (without `planId` a draft is created; with it the caller's unlocked items are replaced and the plan keeps its status and source. A locked item keeps its id, values and place; `items` leaves it out, and every sent line, one equal to a locked item too, is checked and written as a new item. A `plannedSlots` without a locked item's slot is refused, `not_planned`, without `line`) | `Invalid` on `weekStart` (`required`, `not_monday`), `source`, `items` (`required`), `weekday`, `mealSlotId`, `reference` (`one_of`, `invalid`), `portion` (`positive`; item errors carry `line`), `planId`, `baseRevision`; `StaleRevision` with the current plan also for a week that already has one (ADR-048); `NotFound` (a plan, or a recipe, food or slot that is not the caller's current one; carries `line` for an item); `StaleRevision` with `currentRevision` and `current`; `consent_required`; `Unauthenticated` | Owner = actor, taken from the session; owner-only read by row policy, no trainer path, no direct write; anonymous denied | `operationId` + `baseRevision` | `food_save_plan` (ADR-034, ADR-010; Task 169); tables `food_meal_plans`, `food_meal_plan_items` | — |
| C-FO-82 | `activateMealPlan` | command | client | `{ planId: Uuid; baseRevision: number }` → `MealPlan` with `status: 'active'` (a plan already active is answered unchanged) | `Invalid` on `planId`, `baseRevision`; `NotFound`; `StaleRevision` with `currentRevision` and `current`; `consent_required`; `Unauthenticated` | As C-FO-81 | `operationId` + `baseRevision` | `food_activate_plan` (ADR-034; Task 169) | — |
| C-FO-104 | `applyPlanTemplate` | command | client | `{ templateId: Uuid; weekStart: CivilDate (a Monday); entryZone: Zone; targetKcal?: Decimal }` → `MealPlan` of C-FO-81, a new draft (`source` `self`). With `targetKcal` (greater than 0, else `Invalid` `targetKcal`) each portion is scaled by the target over the template's average daily energy, rounded up to 0.1 g or ml; the server sets no energy floor (the floor is applied on the device, C-BO-13). The templates are read from `food_plan_templates` (`{ id; name; goal; body; created_at }`), `body = { items: { weekday: 1..7; meal: integer (position of one of the caller's meal slots; in a four-meal template, meals 3 and 4 change places for an account whose slots 3 and 4 are still Cină and Gustări, Task 452); portion: Decimal (greater than 0; grams or millilitres of the basis); food: { name; basis: 'per_100_g' \| 'per_100_ml'; energyUnit; energyValue: Decimal; proteinPerBasis?; fatPerBasis?; carbohydratePerBasis? } }[] (1 to 100) }`. Each food is the caller's current personal food with the same name and values, else it is created. A week that already has a plan, draft or accepted, is never changed | `Invalid` on `templateId`, `weekStart` (`required`, `not_monday`), `entryZone` (`unknown_zone`), `template` (`invalid`, with `line`), `mealSlots` (`missing`, with `line`); `NotFound` (template); `StaleRevision` with `currentRevision` and `current` (the week is taken, ADR-048); `consent_required`; `Unauthenticated`; a refusal stores nothing | Owner = actor, taken from the session; health consent; anonymous denied. Templates: every signed-in user reads, no client writes (select grant only) | `operationId`; the same id returns the first result, so applying twice creates one draft | `food_apply_plan_template` (ADR-025, ADR-010, ADR-048; Task 451); tables `food_plan_templates`, `food_meal_plans`, `food_meal_plan_items`, `food_personal_foods` | — |
| C-FO-114 | `listPlanTemplates` | query | client | `()` → `{ id; name; goal; meals }[]`, by goal and meal count | `Unauthenticated`; transport | Every signed-in user reads; no client write | — | table `food_plan_templates`; 9 rows loaded by `20270101120000` (lose, maintain, gain by 3, 4, 5 meals) | — |
| C-FO-83 | `readRecipeNutrition` | query | client | `{}` → rows of `RecipeNutrition = { recipe_id: Uuid; client_id: Uuid; portions: integer \| null; energy_unit: 'kcal' \| 'kJ' \| null; energy_per_portion, protein_g_per_portion, fat_g_per_portion, carbohydrate_g_per_portion: Decimal \| null }`, one per recipe of the caller, unrounded (read as text, D-408); null is unknown, never zero: no portions count, a line that is not per 100 g, a macro a line's food lacks, or (energy) mixed units | `Unauthenticated` | The caller's own rows only, also for a trainer with the nutrition grant; health consent by row policy; anonymous denied | — | view `food_recipe_nutrition` (ADR-034; Task 180; Question 130) | — |
| C-FO-84 | `listMealPlans` | query | client | `{ weekStart? }` → `MealPlan[]` with their items in saved order, oldest week first; `weekStart` reads one week | `Unauthenticated` | The caller's own rows only; health consent by row policy; anonymous denied | — | tables `food_meal_plans`, `food_meal_plan_items`; adapter `foodPlans.listPlans` (ADR-034; Task 171) | — |
| C-FO-85 | `addPlanDayToDiary` | command | client | `{ planId: Uuid; weekday: 1..7 (1 = Monday); entryZone: IanaZone }` → `{ entries: FoodEntry[] }`: one `copy` entry per item of the day, in item order, on `weekStart + weekday - 1`, in the item's meal slot, from the food's or recipe's values at the time of the call (a recipe: per 100 g of cooked food at the planned grams); a draft or an active plan; each entry names its personal food or recipe (ADR-051) | `Invalid` on `planId`, `weekday` (`invalid`, `no_items`), `entryZone`, `reference` (`no_values`, with `line`: a deleted food, or a recipe without lines, not per 100 g or of mixed units) and the entry rules' refusals with `line`; `NotFound`; `consent_required`; `Unauthenticated` | Owner = actor; the plan and its items are the caller's | `operationId`; same id returns the first result; a new id adds the day again; one transaction | `food_add_plan_day_to_diary` (ADR-034; Task 170) | — |
| C-FO-86 | `swapPlanItem` | command | client | `{ planId: Uuid; baseRevision: number; itemId: Uuid; recipeId: Uuid }` → `MealPlan`; only the item's recipe changes | `Invalid` on `planId`, `itemId` (`invalid`, `not_a_recipe`), `recipeId`, `baseRevision`; `{ kind: 'locked' }`; `NotFound`; `StaleRevision` with `currentRevision` and `current`; `consent_required`; `Unauthenticated` | Owner = actor; plan, item and recipe are the caller's | `operationId` + `baseRevision` | `food_swap_plan_item` (ADR-034; Task 174) | — |
| C-FO-87 | `lockPlanItem` | command | client | `{ planId: Uuid; baseRevision: number; itemId: Uuid }` → `MealPlan` with the item `locked` (C-FO-89 unlocks) | `Invalid` on `planId`, `itemId`, `baseRevision`; `{ kind: 'locked' }` for an item already locked; `NotFound`; `StaleRevision`; `consent_required`; `Unauthenticated` | As C-FO-86 | `operationId` + `baseRevision` | `food_lock_plan_item` (ADR-034; Task 174) | — |
| C-FO-88 | `readSwapCandidates` | query | client | `{ planId: Uuid; itemId: Uuid }` → `{ recipes: Recipe[] }`: the caller's recipes other than the item's, oldest first | `Invalid<'itemId'>` (`not_a_recipe`); `{ kind: 'locked' }`; `NotFound` (also without a current health consent); `Unauthenticated` | The caller's own rows only, also for a trainer with the nutrition grant; anonymous denied | — | `food_plan_swap_candidates` (ADR-034; Task 174) | — |
| C-FO-89 | `unlockPlanItem` | command | client | `{ planId: Uuid; baseRevision: number; itemId: Uuid }` → `MealPlan` with the item unlocked | `Invalid` on `planId`, `itemId` (`invalid`, `not_locked` for an item that is not locked), `baseRevision`; `NotFound`; `StaleRevision` with `currentRevision` and `current`; `consent_required`; `Unauthenticated` | As C-FO-86 | `operationId` + `baseRevision` | `food_unlock_plan_item` (ADR-034; Question 859) | — |
| C-FO-90 | `saveGroceryList` | command | client | `{ add?: { label: string; quantity: Decimal (greater than 0); unit: GroceryUnit; recipeId?: Uuid }[]; removeIds?: Uuid[] }` → `GroceryList = { id; clientId; items: GroceryItem[]; createdAt; updatedAt; revision }`, `GroceryItem = { id; label \| null; quantity; unit; checked; recipeId \| null }`, `GroceryUnit` = `g`, `kg`, `ml`, `l`, `piece`, `serving`. Only the named lines change | `Invalid` (with `line` for an added line); `NotFound` (recipe not the caller's; removing from a missing list); `consent_required`; `Unauthenticated` | The caller's own rows only; health consent; anonymous denied | operation id | `food_save_grocery_list`; `food/data` `grocery.ts` |
| C-FO-91 | `checkGroceryItem` | command | client | `{ itemId: Uuid; checked: boolean }` → `GroceryList`; sets the mark | `Invalid` on `itemId`, `checked`; `NotFound`; `consent_required`; `Unauthenticated` | As C-FO-90 | operation id | `food_check_grocery_item`; `food/data` `grocery.ts` |
| C-FO-92 | `buildGroceryList` | command | client | `{ recipeIds?: Uuid[]; from?: CivilDate; to?: CivilDate; planId?: Uuid }` → `GroceryList`; fills an empty list, merged by food id and unit; a diary entry by its catalog product, else its personal food, else its identical name and unit (ADR-051) | `Invalid` (`list` `not_empty`, `to` `before_from`, others); `NotFound` (recipe or plan not the caller's); `consent_required`; `Unauthenticated` | Reads only the caller's rows | operation id | `food_build_grocery_list`; `food/data` `grocery.ts` |
| C-FO-93 | `readGroceryList` | query | client | `{ accountId }` → `GroceryList \| null` | `Unauthenticated`; transport | Owner only, row-level security, with a current health consent (ADR-044) | — | tables `food_grocery_lists`, `food_grocery_items`; `food/data` `grocery.ts` |
| C-FO-94 | `generatePlan` | model | device | `(input: PlanInput)` → `DraftPlan` (status `draft`, one day per date from `today` to that week's Sunday, each with a day type, a day target and one recipe per meal, no quantity); types in `food/model` `plan-generator.ts` | `missing_target` (`energy`, `proteinG`, `carbohydrateG`), `unit_not_supported` (energy not kcal), `target_conflict`, `invalid` `meals` `too_few` (under 3), `no_recipes`, `no_recipe_for_meal` | — | Pure | — | `food/model` `plan-generator.ts` (Task 317; Question 820); no caller, screen SCR-083 not built | — |
| C-FO-95 | `listItemEnergy` | query | client | `{ accountId }` → `{ itemId: Uuid; energyValue: Decimal \| null; energyUnit: EnergyUnit \| null }[]`; null when the food was deleted or the recipe has no values, never zero | `Unauthenticated`; transport | Owner only, row-level security (view with `security_invoker`), with a current health consent (ADR-044) | — | view `food_plan_item_energy` (ADR-052); `food/data` `plans.ts` | — |
| C-FO-96 | `deletePlans` | command | client | `{}` → `{ removed: integer }`; every plan of the caller with its items, for good | `Unauthenticated`; transport | Owner = actor; needs no health consent (ADR-049) | `operationId`; one transaction; never stored for resend (ADR-010, 2027-01-01) | `food_delete_meal_plans`; `food/data` `plans.ts` | — |
| C-FO-97 | `deleteList` | command | client | `{}` → `{ removed: integer }`; the caller's grocery list with its lines, for good | `Unauthenticated`; transport | Owner = actor; needs no health consent (ADR-049) | `operationId`; one transaction; never stored for resend (ADR-010, 2027-01-01) | `food_delete_grocery_list`; `food/data` `grocery.ts` | — |
| C-FO-99 | `readPrepSession` | query | client | `{ planId: Uuid }` → `{ planId; recipes: { recipeId; name; batchGrams; batchWeightGrams; steps: RecipeStep[] }[]; ingredients: { foodId; name; grams }[] }` | `Unauthenticated`, `not_found` | owner only, with health consent | — | `food_prep_session` (Task 177) | — |
| C-FO-98 | `readRecipePer100g` | query | client | `{ accountId; recipeId }` → the recipe's energy and nutrients per 100 g of cooked food, or `null` when it has no values | `Unauthenticated`; transport | Owner only, row-level security (view with `security_invoker`), with a current health consent (ADR-044) | — | view `food_recipe_per_100g` (ADR-052); `food/data` `recipes.ts` | — |
| C-FO-100 | `saveRecipeSteps` | command | client | `{ recipeId; baseRevision; steps: { text; minutes: integer (0 or more) \| null }[] }` (at most 100) → `{ recipeId; revision }`; replaces the steps, position is the place in the list | `Invalid` (with `line` for a step); `NotFound`; `stale_revision`; `consent_required`; `Unauthenticated` | Owner = actor; health consent; anonymous denied | operation id | `food_save_recipe_steps`; `food/data` `prep.ts` | — |
| C-FO-101 | `copyLibraryRecipe` | command | client | `{ libraryRecipeId: Uuid; entryZone: Zone }` → `Recipe` of C-FO-65, a new own recipe (the client uses its `id`): the library title, cook time, cost level, portions and steps; the ingredient lines as text in `copiedLines` (`name: quantity measure`); no ingredient rows, no batch weight, and the library energy is not copied; the library rows are only read | `Invalid<'libraryRecipeId'>` (`invalid`), `Invalid<'entryZone'>` (`unknown_zone`), `Invalid<'name' \| 'ingredientLines' \| 'steps'>` (`too_long`: over the limits of an own recipe, never cut), `NotFound`, `consent_required`, `Unauthenticated`, common | Owner = actor, taken from the session; health consent; anonymous denied | `operationId`; the same id returns the first result, so a repeated copy creates one recipe | `food_copy_library_recipe` (Task 283; migrations `20261231200000`, `20261231220000`); `food/data` `library.ts` | — |
| C-FO-36 | `confirmFoodSuggestion` | command | client | `{ itemId: Uuid; date: CivilDate; entryZone: Zone }` → `{ state: 'confirmed'; itemId; date; entry: FoodEntry }` (one ordinary `manual` entry from the routine item's template, journal date = `date`) | `Unauthenticated`; `NotFound` (not the caller's item); `Invalid<'date'>` (`required`, `not_due`, `already_decided`); `Invalid<'entryZone'>` | Owner = actor; rows owner-only (ADR-025) | `operationId`; a retry answers the first result and writes once; one transaction | `food_confirm_suggestion` (ADR-025, ADR-010; Task 195); adapter `foodSuggestions.confirmSuggestion` (Task 196) | — |
| C-FO-37 | `skipFoodSuggestion` | command | client | `{ itemId: Uuid; date: CivilDate }` → `{ state: 'skipped'; itemId; date }` (no entry; a skip is distinct from no response, which has no row) | as C-FO-36 without `entryZone` | Owner = actor | `operationId` | `food_skip_suggestion` (ADR-025, ADR-010; Task 195); adapter `foodSuggestions.skipSuggestion` (Task 196) | — |
| C-FO-44 | `savedMealTotals` | model | device | `(lines: { energyUnit; energyValue }[])` → `{ unit; totalUnrounded: Decimal; lineCount }[]` (one total per energy unit, kcal first; exact unrounded sums, rounded once by the screen; kcal and kJ are never converted or combined, BR-003; `[]` for a meal with no lines) | — | Pure over the caller's own meal | — | `food/model` `saved-meal.ts` (Task 148, PT-209) | — |
| C-FO-45 | `suggestionsFor`, `offeredSuggestions` | model | device | `(items: RoutineItem[], states: SuggestionState[], date: CivilDate)` → `Suggestion[]` (`{ item; date; status: 'due' \| 'confirmed' \| 'skipped' }`: the active items whose ISO weekday set holds the civil date's weekday, ADR-013, no zone; an answer for another date is ignored); `offeredSuggestions(suggestions)` → the `due` ones only, so a skipped or confirmed item is not offered again that day; a suggestion is never an entry and carries no energy, so day totals read entries only | — | Pure over the owner's own rows | — | `food/model` `suggestions.ts` (Task 196, PT-257) | — |
| C-FO-46 | `getRoutineSources` | query | client | `{ date: CivilDate; accountId: AccountId }` → `{ items: RoutineItem[]; states: SuggestionState[] }` (the owner's items and their answers for the date) | `Unauthenticated`; `Transport` | Owner-only tables (ADR-025): no trainer read, with or without a grant (BR-025) | — | tables `food_routine_items`, `food_suggestion_states`; adapter `foodSuggestions` (Task 196) | — |
| C-FO-47 | `netCarbs`, `entryNetCarbs`, `dayNetCarbs` | model | device | `netCarbs(carbohydrate: Decimal \| null, fibre: Decimal \| null)` → `Result<{ kind: 'known'; grams } \| { kind: 'unknown' }, NetCarbsError>`: net carbohydrate = carbohydrate minus fibre (Question 105, EU label view); sugar alcohols are not subtracted; an unknown carbohydrate or fibre is `unknown`, never 0 (BR-008); `entryNetCarbs` uses the portion eaten (value per basis × portion × basis factor, BR-001); `dayNetCarbs(entries)` → `{ grams: Decimal \| null; entriesWithValue; entriesWithout }` (exact sum over entries with a result, the incomplete count carried) | `Invalid<'netCarbs'>` with code `negative` and `messageKey` `food.netCarbs.negative` (fibre above carbohydrate; never clamped, QG-15; a day names the `entryId`) | Pure over the owner's own entries | — | `food/model` `net-carbs.ts` (Task 304, PT-601); setting `food_settings.net_carbs_mode` (C-FO-40) | — |
| C-FO-107 | `saveTrainerTemplate` | command | trainer | `{ templateId?, baseRevision?, name, basis, energyUnit, energyValue, proteinPerBasis?, fatPerBasis?, carbohydratePerBasis?, defaultPortion? }` → `TrainerTemplate` | `Invalid`, `NotFound`, `StaleRevision`, `consent_required`, transport | Own templates only | operation id | `food_save_trainer_template`; `food_trainer_templates` | Task 1032 |
| C-FO-108 | `deleteTrainerTemplate` | command | trainer | `templateId` → `{ templateId }` | `NotFound`, transport | Own templates; no health consent needed | operation id | `food_delete_trainer_template`; both tables | Task 1032 |
| C-FO-109 | `sendTrainerTemplate` | command | trainer | `templateId, clientId` → `{ templateId, clientId }` | `NotFound` (not own template, not own client alike), `consent_required`, transport | Accepted relationship; no grant | operation id | `food_send_trainer_template`; `food_trainer_template_sends` | Task 1032 |
| C-FO-110 | `unsendTrainerTemplate` | command | trainer | `templateId, clientId` → `{ templateId, clientId }` | `NotFound`, transport | Own sends; no health consent needed | operation id | `food_unsend_trainer_template`; `food_trainer_template_sends` | Task 1032 |
| C-FO-111 | `copyTrainerTemplate` | command | signed-in | `{ templateId, entryZone }` → `PersonalFood` | `Invalid`, `NotFound`, `consent_required`, transport | Sent to the caller, relationship accepted | operation id | `food_copy_trainer_template`; `food_personal_foods` | Task 1032 |
| C-FO-112 | `addPlanDayItem` | command | client | `{ date: CivilDate; kind: 'meal' \| 'workout'; label: string }` → `PlanDayItem` (`{ id, date, position, kind, label, state, planId, mealSlotId, revision }`) | `Invalid` (date, kind, label, operationId), `ConsentRequired` | Own day | operation id | `food_add_plan_day_item`; `food_plan_days`, `food_plan_day_items` | Task 446 |
| C-FO-113 | `setPlanDayItemState` | command | client | `{ itemId; baseRevision; state: 'planned' \| 'done' \| 'skipped' }` → `PlanDayItem` | `Invalid` (itemId, baseRevision, state, operationId), `NotFound`, `StaleRevision`, `ConsentRequired` | Own item | operation id | `food_set_plan_day_item_state`; `food_plan_day_items` | Task 446 |
| C-FO-115 | `updatePlanDayItem` | command | client | `{ itemId; baseRevision; label }` → `PlanDayItem` | `Invalid` (itemId, baseRevision, label, operationId), `NotFound` (also a planned meal), `StaleRevision` | Own hand-added item | operation id | `food_update_plan_day_item`; `food_plan_day_items` | Task 446 |
| C-FO-116 | `deletePlanDayItem` | command | client | `{ itemId; baseRevision }` → `{ id }` | `Invalid` (itemId, baseRevision, operationId), `NotFound` (also a planned meal), `StaleRevision` | Own hand-added item | operation id | `food_delete_plan_day_item`; `food_plan_day_items` | Task 446 |

### 2.5 strength (F-007, F-008, F-018, F-019, F-045, F-048, F-051, F-055, F-056, F-096, F-097)

```ts
export type LoadUnit = 'kg' | 'lb';
export type Exercise = { id: Uuid; name: string; revision: number };
export type SetInput = { id: Uuid; exerciseId: Uuid; position: number; loadValue: Decimal; loadUnit: LoadUnit; reps: number;
  effort?: number };   // effort: Task 241, RPE 1..10 (Question 114); absent = no rating (stored null, never 0)
export type PerformedSet = SetInput & { groupId?: Uuid; isWarmup?: boolean; excludedFromComparison: boolean };   // groupId, isWarmup: Task 237 (absent = none / not warm-up)
// Wire fields of the set save commands (C-ST-08, C-ST-09; Tasks 235, 238; forward migrations 20261222040100 and
// 20261222040200): optional per set, `groupId` (uuid or null, a superset group scoped to one session) and `isWarmup`
// (boolean). Absent on a finish = no group and not warm-up; absent on a revise = the stored value is kept. They are not
// in `SetInput` above; the device draft carries them (Tasks 236, 239) and the owner reads return them (Task 237, C-ST-39); the server answers `Invalid<'sets'>` code
// `invalid_set` for a value of the wrong type and `group_of_another_session` for a group id already used by another
// session of the client. `effort` (Task 241, forward migration 20261226030100) is the same kind of optional wire field
// on a set of the two commands: a whole number from 1 to 10 or null; absent on a finish = null, absent on a revise = the
// stored value is kept; any other value (0, 11, a fraction, text) answers `Invalid<'sets'>` code `invalid_set` with the
// set's position, never clamped (QG-15). The owner and trainer reads do not return it yet.
export type WorkoutSession = { id: Uuid; clientId: AccountId; sessionDate: CivilDate; source: 'logged' | 'imported';
  confirmedAt: Instant; revision: number; deletedAt: Instant | null; sets: PerformedSet[] };
export type WorkoutDraft = { accountId: AccountId; schemaVersion: 1; sessionId: Uuid; sessionDate: CivilDate;
  entryZone: IanaZone; startedAt: Instant; status: 'in_progress' | 'unconfirmed';
  finishOperationId: OperationId | null;
  sets: (SetInput & { groupId?: Uuid; isWarmup?: boolean; exerciseName: string; savedAt: Instant })[];   // groupId, isWarmup: Tasks 236, 239
  restTimerRun: { exerciseId: Uuid; startedAt: Instant; durationSeconds: number } | null };
export type SetField = 'loadValue' | 'loadUnit' | 'reps' | 'exerciseId' | 'sets' | 'sessionDate' | 'name';
export type AlreadyConfirmed = { kind: 'already_confirmed'; sessionId: Uuid; revision: number };   // D-426
export type StrengthError = Invalid<SetField | 'baseRevision'> | NotFound | StaleRevision<WorkoutSession>
  | AlreadyConfirmed | CommonCommandError;
export type DraftError = { kind: 'session_active'; draft: WorkoutDraft } | { kind: 'unreadable'; raw: unknown }
  | { kind: 'storage_unavailable' };
export type ResumePrefill = { loadValue: Decimal; loadUnit: LoadUnit; reps: number;
  from: { kind: 'this_session' } | { kind: 'previous_session'; sessionDate: CivilDate } } | null;
export type RestTimer = { exerciseId: Uuid; enabled: boolean; durationSeconds: number | null; revision: number };
export type Equipment = { unit: LoadUnit; barMass: Decimal | null /* null: the unit alone, no collars, no plates */; collarsCounted: boolean; collarMass: Decimal | null;
  platePairs: { mass: Decimal; pairs: number }[]; revision: number };
export type PlateResult =
  | { kind: 'plates'; perSide: { mass: Decimal; count: number }[] }
  | { kind: 'bar_only' }
  | { kind: 'cannot_be_assembled'; below: Decimal | null; above: Decimal | null }
  | { kind: 'below_bar' };
export type PlateError = Invalid<'unit' | 'barMass' | 'platePairs' | 'target'>;
// F-055, F-096, F-097 (ADR-029, D-495..D-501): derived on the device from `WorkoutSession[]`; nothing is stored.
export type OneRepMaxEstimate = { value: Decimal; unit: LoadUnit; model: 'epley'; version: 1 };   // load x (1 + reps / 30), D-497
export type RecordSource = { sessionId: Uuid; sessionDate: CivilDate };
export type ExerciseRecords = { exerciseId: Uuid;
  heaviest: (RecordSource & { setId: Uuid; loadValue: Decimal; loadUnit: LoadUnit }) | null;
  bestVolume: (RecordSource & { volumeKgReps: Decimal }) | null;                 // sum of reps x load in kg of one session (BR-036)
  bestEstimate: (RecordSource & { setId: Uuid; estimate: OneRepMaxEstimate }) | null;
  newRecordSetIds: ReadonlySet<Uuid> };                                           // sets that beat an earlier record (D-495)
export type ProgressPoint = RecordSource & { loadValue: Decimal; loadUnit: LoadUnit };
export type Reminder = { exerciseId: Uuid; body: string; revision: number; deletedAt: Instant | null };
// PF-034 (ADR-030, D-514, Task 86): owner-only; no calorie estimate. validateActivity repeats the server's checks.
export type ActivityInput = { activityDate: CivilDate; kind: string; durationSeconds: number | null;
  distanceM: Decimal | null; steps: number | null; note: string | null };
export type ActivityEntry = ActivityInput & { id: Uuid; clientId: AccountId; revision: number; deletedAt: Instant | null };
export type ActivityField = 'activityDate' | 'kind' | 'durationSeconds' | 'distanceM' | 'steps' | 'note' | 'measures';
export type ActivityProblem = Invalid<ActivityField>;   // not_a_date, required, too_long, negative, invalid
export type ActivityError = ActivityProblem | Invalid<'baseRevision' | 'operationId' | 'deleted'> | NotFound
  | StaleRevision<ActivityEntry> | CommonCommandError;
```

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-ST-01 | `searchExercises` | query | client | `{ text: string }` → `Exercise[]` (own, name-key prefix match on the device) | `Unauthenticated` | Own rows | — | table `strength_exercises` | AC-F007-02 |
| C-ST-02 | `createExercise` | command | client | `{ name: string; catalogExerciseId?: Uuid }` → `{ exercise: Exercise; created: boolean }` | `Invalid<'name' \| 'catalogExerciseId'>`, common | Owner = actor | `operationId`; existing name key returns the existing exercise (D-309); an existing exercise without a catalog row takes the picked one, no other field changes; a rename clears the link (`20261231390000`) | `strength_create_exercise` | AC-F007-01, AC-F007-02 |
| C-ST-03 | `renameExercise` | command | client | `{ exerciseId; baseRevision; name }` → `Exercise` | `Invalid<'name'>` (`name_taken`), `NotFound`, `StaleRevision`, common | Owner only | `operationId` + `baseRevision` | `strength_rename_exercise` | AC-F007-03 |
| C-ST-04 | `startWorkout` | device | client | `{ today: CivilDate; zone: IanaZone }` → `Result<WorkoutDraft, DraftError>`; `session_active` when a draft exists (Resume or Discard first) | as typed | Signed-in account key | Creates the session id once | `strength/data` over C-PL-03 | AC-F008-04, AC-F045-04 |
| C-ST-05 | `saveDraftSet` / `editDraftSet` / `deleteDraftSet` | device | client | `{ set: SetInput }` → `Result<WorkoutDraft, Invalid<SetField> \| DraftError>`; written before "Saved on this device" (D-316); a prefill is never saved by itself (BR-017) | as typed | — | Set id is stable | `strength/model` `validateSet` + C-PL-03 | AC-F008-02, AC-F018-02, AC-F018-03 |
| C-ST-06 | `recoverDraft` | device | client | `(accountId)` → `Result<WorkoutDraft \| null, DraftError>`; sets in order, units kept, no duplicates (BR-021); an `unconfirmed` draft triggers C-ST-08 with its stored id (D-317) | as typed | Same account only (F-019 E2) | — | C-PL-03 | AC-F019-01, AC-F019-02 |
| C-ST-07 | `discardDraft` | device | client | `(accountId)` → `void`; never returns (BR-021) | `storage_unavailable` | — | Yes | C-PL-03 | AC-F008-03, AC-F019-04 |
| C-ST-08 | `finishWorkout` | command | client | `{ draft: WorkoutDraft }` → `{ sessionId; revision: 1; confirmedAt; setCount }`; assigns and stores `finishOperationId` before sending; on `Unconfirmed` marks the draft `unconfirmed`; on `Unauthenticated` marks it `unconfirmed` too and answers the outcome `unauthenticated`, so the screen asks the person to sign in (SM-3 row 18, D-486); on `Offline` refuses (D-317); on success removes the draft | `StrengthError`; `AlreadyConfirmed` (session id confirmed under another operation id) is treated as confirmed: the draft is removed (D-426) | Owner = actor; ≥ 1 set (D-314) | Stored `finishOperationId` reused for every retry, manual or at next launch (BR-019); while the draft is `unconfirmed` it is frozen: only Retry, discarding is not offered (SM-3 rows 9, 12, 17; D-475) | `strength_finish_session` | AC-F004-01, AC-F004-02, AC-F004-03, AC-F008-01, AC-F008-03, AC-F018-02, AC-F018-07 |
| C-ST-09 | `reviseWorkoutSession` | command | client | `{ sessionId; baseRevision; sessionDate; sets: SetInput[] }` → `WorkoutSession`; one set edit, delete or its Undo is a revision of the whole set list (the device keeps the previous list for Undo, D-406) | `StrengthError` (stale returns the current session, D-344; zero sets → `Invalid<'sets'>` code `delete_session_instead`, D-347) | Owner only (BR-046) | `operationId` + `baseRevision` | `strength_revise_session` | AC-F003-03, AC-F004-04, AC-F018-06, AC-F018-08, AC-F045-03 |
| C-ST-10 | `deleteWorkoutSession` / `undoDeleteWorkoutSession` | command | client | `{ sessionId; baseRevision }` → `WorkoutSession`, or `DeletedRecord` for a delete without a health consent | `StrengthError` | Owner only (BR-046) | `operationId` + `baseRevision` | `strength_set_session_deleted`; the session's notes and comments leave every trainer read with it and return on Undo (D-347) | AC-F003-03, AC-F018-09 |
| C-ST-11 | `getResumePrefill` | query + model | client | `{ exerciseId; draft: WorkoutDraft }` → `ResumePrefill` (draft first, then server) | `Unauthenticated` | Own rows | — | `strength/model` `selectResumeSet` + `strength_resume_set`; imported sets prefill as recorded (D-346) | AC-F018-01, AC-F018-04, AC-F018-05, AC-F023-09 |
| C-ST-12 | `listSessions` | query | client (own) or trainer (`clientId`) | `{ clientId?; from?: CivilDate; to?: CivilDate }` → `WorkoutSession[]` | `Unauthenticated` | Owner, or `canRead(workouts, session_date)` (BR-023) | — | tables `strength_sessions`, `strength_sets`, `strength_exercises`; ordered by session date, then confirmation time (D-350) | AC-F003-01, AC-F018-02, AC-F019-03, AC-F023-06, AC-F045-01, AC-F090-02, AC-F090-03, AC-F090-08, AC-F090-06 |
| C-ST-13 | `getSession` | query | client or trainer | `{ sessionId }` → `Result<WorkoutSession, NotFound>` | as typed | As C-ST-12; reminders and timers are never part of it | — | same tables | AC-F003-01, AC-F048-03, AC-F056-02, AC-F090-02, AC-F090-04 |
| C-ST-14 | `getCalendarMonth` | query | client | `{ month: 'YYYY-MM' }` → `{ date: CivilDate; sessionCount: number }[]` (blank dates = "no logged workout", BR-042) | `Unauthenticated` | Own rows | — | view `strength_calendar_days` | AC-F045-01, AC-F045-02, AC-F045-03, AC-F045-04 |
| C-ST-15 | `setRestTimer` | command | client | `{ exerciseId; baseRevision; enabled; durationSeconds: number \| null }` → `RestTimer` | `Invalid<'durationSeconds'>`, `StaleRevision`, common | Owner only | `operationId` + `baseRevision` (0 = new) | `strength_set_rest_timer` | AC-F048-02 |
| C-ST-16 | `getRestTimers` | query | client | `()` → `RestTimer[]` | `Unauthenticated` | Owner only (trainers never) | — | table `strength_rest_timers` | AC-F048-01, AC-F048-03 |
| C-ST-17 | `restCountdown` | model | device | `{ startedAt; durationSeconds; now }` → `{ remainingSeconds: number; done: boolean }`; starts only on a new saved set (BR-033, D-330) | — | — | Pure | `strength/model` | AC-F048-01, AC-F048-02, AC-F048-04 |
| C-ST-18 | `computePlateBreakdown` | model | device | `{ target: Decimal; equipment: Equipment }` → `Result<PlateResult, PlateError>` (exact search in thousandths, BR-034) | as typed | — | Pure; writes nothing (AC-F051-04) | `strength/model` | AC-F051-01, AC-F051-02, AC-F051-03, AC-F051-04 |
| C-ST-19 | `saveEquipment` | command | client | `{ baseRevision; equipment }` → `Equipment` | `Invalid`, `StaleRevision`, common | Owner only | `operationId` + `baseRevision` | `strength_save_equipment`; `barMass: null` with no collars and no plate pairs stores the unit alone | AC-F051-05 |
| C-ST-20 | `getEquipment` | query | client | `()` → `Equipment \| null` (prefill; result shown only after confirmation) | `Unauthenticated` | Owner only | — | table `strength_equipment` | AC-F051-05 |
| C-ST-21 | `saveExerciseReminder` | command | client | `{ exerciseId; baseRevision; body }` → `Reminder` | `Invalid<'body'>`, `StaleRevision`, common | Owner only (BR-032) | `operationId` + `baseRevision` | `strength_save_reminder` | AC-F056-01, AC-F056-03 |
| C-ST-22 | `removeExerciseReminder` / `undoRemoveExerciseReminder` | command | client | `{ exerciseId; baseRevision }` → `Reminder`, or `DeletedRecord` for a delete without a health consent | `NotFound`, `StaleRevision`, common | Owner only | `operationId` + `baseRevision` | `strength_set_reminder_deleted` | AC-F056-01 |
| C-ST-23 | `getExerciseReminders` | query | client | `()` → `Reminder[]` | `Unauthenticated` | Owner only; never in trainer responses | — | table `strength_exercise_reminders` | AC-F056-01, AC-F056-02 |
| C-ST-24 | `convertLoadForDisplay` | model | device | `{ value: Decimal; from: LoadUnit; to: LoadUnit }` → `Decimal` (1 lb = 0.45359237 kg, 2 dp display) | — | — | Pure; never rewrites stored values (BR-015) | `strength/model` | AC-F018-04 |
| C-ST-25 | `setDraftSessionDate` | device | client | `{ sessionDate: CivilDate }` → `Result<WorkoutDraft, Invalid<'sessionDate'> \| DraftError>`; refused while the draft is `unconfirmed` (D-426) | as typed | Signed-in account key | Full replace of the draft record | `strength/data` over C-PL-03 | AC-F008-01 |
| C-ST-26 | `normalizeExerciseName` | model | device | `(name: string)` → `string` (`lower(NFC(trim(name)))`: trim, NFC, lower-case; inner spaces are kept; the same key as the server `name_key`, D-416) | — | — | Pure; parity vectors with SQL (EN-11) | `strength/model` | AC-F007-02, AC-F007-03 |
| C-ST-27 | `estimateOneRepMax` | model | device | `{ loadValue: Decimal; loadUnit: LoadUnit; reps: number }` → `OneRepMaxEstimate \| null` (`load x (1 + reps / 30)`; null for a load of 0 or less and for reps below 1 or above 12, D-497, D-498) | — | — | Pure; never replaces the raw set | `strength/model` | AC-F055-01, AC-F055-02, AC-F055-03 |
| C-ST-28 | `exerciseRecords` | model | device | `{ exerciseId: Uuid; sessions: WorkoutSession[] }` → `ExerciseRecords`: counted sets are those of confirmed sessions not excluded from comparison; units compared after `convertLoadForDisplay` (BR-015); volume is the sum of reps x load in kg over all counted sets of the exercise in one session (BR-036, D-499); a counted set has a load above 0; `newRecordSetIds` holds the sets that beat every earlier set in load or in estimate, a first set and a tie are not marked (D-503) | — | — | Pure; computed on read, never stored; the caller passes only the client's own sessions (BR-025, D-500) | `strength/model` | AC-F096-01, AC-F096-02, AC-F096-03, AC-F096-04, AC-F096-05, AC-F096-06 |
| C-ST-29 | `exerciseProgress` | model | device | `{ exerciseId: Uuid; sessions: WorkoutSession[] }` → `ProgressPoint[]` (one per confirmed session containing a counted set of the exercise: the heaviest counted set; date order, D-496) | — | — | Pure; computed on read, never stored; the client's own sessions only (D-500) | `strength/model` | AC-F097-01, AC-F097-02, AC-F097-03 |
| C-ST-30 | `logActivity` | command | client | `{ activityDate: CivilDate; kind: string; durationSeconds?: number \| null; distanceM?: Decimal \| null; steps?: number \| null; note?: string \| null }` → `ActivityEntry` | `Invalid<'activityDate' \| 'kind' \| 'durationSeconds' \| 'distanceM' \| 'steps' \| 'note' \| 'measures'>` (code `negative` for a value below 0; `too_long` for a kind over 200 or a note over 2,000 characters; `measures` `required` when duration, distance and steps are all absent, D-514; never clamped), common | Owner = actor; no trainer path (ADR-030) | `operationId`; a retry returns the first result (BR-019) | `strength_log_activity` | Task 84 (ADR-030); device adapter `strength/data/activity.ts` (Task 87) |
| C-ST-31 | `reviseActivity` | command | client | `{ activityId; baseRevision; entry }` → `ActivityEntry` (all fields replaced) | as C-ST-30, `NotFound`, `StaleRevision` (with the current record) | Owner only (ADR-030) | `operationId` + `baseRevision` | `strength_revise_activity` | Task 84 (ADR-030); device adapter Task 87 |
| C-ST-32 | `deleteActivity` / `undoDeleteActivity` | command | client | `{ activityId; baseRevision; deleted: boolean }` → `ActivityEntry` (soft delete or restore), or `DeletedRecord` for a delete without a health consent | `NotFound`, `StaleRevision`, common | Owner only (ADR-030); a delete stays open after a health-consent withdrawal (D-494) | `operationId` + `baseRevision` | `strength_set_activity_deleted` | Task 84 (ADR-030); device adapter Task 87 |
| C-ST-33 | `listActivities` | query | client (own) | `{ from?: CivilDate; to?: CivilDate }` → `ActivityEntry[]` (live entries, newest date first) | `Unauthenticated` | Owner only, row-level security; never in a trainer response (ADR-030) | — | `strength_list_activities` over table `strength_activity_entries` | Task 84 (ADR-030); device adapter Task 87 |
| C-ST-34 | `reassignSets` | command | client | `{ setIds: Uuid[]; exerciseId: Uuid }` → `{ changedSetCount: number; sessionsWithNotes: { sessionId: Uuid; sessionDate: CivilDate; revision: number; noteCount: number }[] }`; changes only the exercise reference of the named sets and the revision of each changed session (no date, quantity, unit or order change; prior exercise not shown, Question 11); no note text is returned | `Invalid<'setIds' \| 'exerciseId'>` (`required`, `duplicate`, `not_found`), `NotFound` for a set that is not the caller's live set, common | Owner only (BR-046) | `operationId`; a retry returns the first result | `strength_reassign_sets` (Task 244; the note count is read through one coaching-owned private function, an edge for the owner to confirm, ADR-022) | PF-121 |
| C-ST-35 | `createLocation` | command | client | `{ name: string }` → `{ location: { id; name; revision }; created: boolean }`; `saveEquipment` (C-ST-19) takes an optional `locationId` | `Invalid<'name' \| 'locationId'>`, common | Owner only; never shared with a trainer | `operationId`; an existing name key returns the existing location | `strength_create_location`, table `strength_locations` (Task 292) | PF-119 |
| C-ST-36 | `assignGroup` / `clearGroup` / `supersetGroups` | model | device | `{ draft; setIds: Uuid[]; groupId: Uuid }` → `WorkoutDraft` (the named sets get or lose the optional `groupId`); `supersetGroups(draft)` → `{ groupId; sets; exerciseIds }[]` in order of first set | — | — | Pure; never changes values, unit or position; the resume prefill ignores the group (C-ST-11); `finishPayload` (C-ST-08) sends `groupId` once per grouped set, under the finish operation id; a draft without the field restores as it is | `strength/model` `superset.ts`, `draft.ts` | PF-116 |
| C-ST-37 | `setWarmup` | model | device | `{ draft; setId: Uuid; isWarmup: boolean }` → `WorkoutDraft` (optional `isWarmup` on the set, removed when false); `finishPayload` sends `isWarmup: true` only for flagged sets | — | — | Pure; the draft field is device-only until finished (Question 62, ADR-010 revision 2026-12-17) | `strength/model` `draft.ts` | PF-117 |
| C-ST-38 | `volumeLoad` (warm-up parameter) | model | device | `{ sets: { loadValue; reps; isWarmup? }[]; options?: { includeWarmups?: boolean } }` → `Decimal`; warm-up sets are left out unless `includeWarmups` is true (Question 113); the two figures differ only by the flagged sets | — | — | Pure; BR-036 still not shown in V1; no stored total | `strength/model` `load.ts` | PF-117 |
| C-ST-39 | owner session reads (`getSession`, `listSessions`, and the session answered by C-ST-08, C-ST-09, C-ST-10) | query | client (own) | each set of the answer carries `groupId` (Uuid, absent when none) and `isWarmup` (boolean, absent when false); the server answers `null` and `false`, `toSession` leaves them out | — | Owner only, row-level security, unchanged; the trainer reads (C-ST-12, C-ST-13 for a trainer) are not changed | — | `strength_get_session`, `strength_list_sessions`, `private.strength_session_json` (migration `20261224010000`) | PF-116, PF-117 |
| C-ST-40 | `sessionBlocks` | model | device | `{ sets: PerformedSet[]; options?: { groups?: boolean } }` → `SessionBlock[]` (`{ kind: 'exercise'; exerciseId; exerciseName; sets }` or `{ kind: 'superset'; groupId; exercises; sets }`); sets are read in `position` order; a grouped set joins the block of its group, any other the block of its exercise; `groups: false` reads every set as ungrouped | — | — | Pure; never changes values or order; the session view uses it | `strength/model` `superset.ts` (Task 237) | PF-116 |
| C-ST-41 | `groupExercises` / `ungroupExercise` / `groupOfExercise` | model | device | `groupExercises(draft, exerciseA, exerciseB, newGroupId)` → `WorkoutDraft` (every set of the two exercises, and of the groups they already belong to, gets one group id: an existing one is kept, else `newGroupId`); `ungroupExercise(draft, exerciseId)` → `WorkoutDraft`; `groupOfExercise(draft, exerciseId)` → `Uuid \| undefined` (the group a new set of the exercise joins) | — | — | Pure over C-ST-36; values, units and positions untouched | `strength/model` `superset.ts` (Task 237) | PF-116 |
| C-ST-42 | `filterByEquipment` | model | device | `(exercises: { equipmentNeeded?: string[] \| null }[], locationEquipment: string[])` → the exercises whose needed tags are all in `locationEquipment`, in the given order; an exercise with no equipment data (absent, null or empty) is kept, never hidden (owner choice still to confirm, Task 293) | — | Pure over the owner's own library | — | `strength/model` `equipment-filter.ts` (Task 293, PT-545); tags from `exercises.equipment_needed` (Task 292) | PF-119 |
| C-ST-46 | `setLocationEquipment` | command | client | `{ locationId: Uuid; baseRevision: number; tags: string[] }` → `{ id; name; revision; equipmentTags: string[] }`; replaces the list; tags are trimmed, NFC-normalized, lower-case and de-duplicated | `Invalid<'tags'>` (`invalid`: not a list of non-empty strings), `NotFound`, `StaleRevision`, common | Owner only; never shared with a trainer | `operationId`; a retry returns the first result | `strength_set_location_equipment`, column `strength_locations.equipment_tags` (Task 768); read through the owner's place read | PF-119 |
| C-ST-47 | `setExerciseEquipment` | command | client | `{ exerciseId: Uuid; baseRevision: number; tags: string[] }` → `{ id; name; revision; equipmentNeeded: string[] }`; same tag rule as C-ST-46; the owner's exercise read returns `equipmentNeeded` | `Invalid<'tags'>`, `NotFound`, `StaleRevision`, common | Owner only (the caller's own exercise) | `operationId`; a retry returns the first result | `strength_set_exercise_equipment`, column `strength_exercises.equipment_needed` (Task 768) | PF-119 |
| C-ST-48 | `strength_previous_set` | query (SQL function, invoker) | client (own) | `(p_exercise_id uuid, p_routine_id uuid)` → `{ sessionId; sessionDate; loadValue; loadUnit; reps; fromOtherRoutine: boolean } \| null`: highest-order set of the latest session of that routine, else the latest set of the exercise with `fromOtherRoutine` true; null routine = latest set, never marked | — | Owner only, row-level security | — | migration `20261231093100`: nullable `strength_sessions.routine_id` (no foreign key, no routine entity exists yet, nothing writes it); unresolved import rows are never sets (BR-038..BR-040). No device adapter or screen yet |
| C-ST-43 | `saveScheduleDay` | command | client | `{ weekday: number (integer 1 to 7, Monday = 1); dayType: 'hard' \| 'easy' \| 'rest'; plannedRoutineId?: Uuid \| null }` + `baseRevision` → `{ day: { weekday; dayType; plannedRoutineId; revision } }` | `Invalid<'weekday' \| 'dayType' \| 'plannedRoutineId' \| 'baseRevision'>` (`required`, `out_of_range`, `invalid`; never clamped), `StaleRevision<ScheduleDay \| null>`, common | Owner = actor, taken from the session; no trainer read or write (ADR-034 revision 2026-12-20) | `operationId` + `baseRevision` of the row of the weekday (0 = none yet) | `strength_save_schedule_day`, table `strength_schedule_days` (Task 156) | PF-037 |
| C-ST-44 | `setScheduleOverride` | command | client | `{ date: CivilDate; action: 'move' \| 'skip' \| 'retime' \| 'intensity'; detail?: object \| null }` + `baseRevision` → `{ override: { date; action; detail; revision } }` | `Invalid<'date' \| 'action' \| 'detail' \| 'baseRevision'>`, `StaleRevision<ScheduleOverride \| null>`, common | Owner = actor; no trainer read or write | `operationId` + `baseRevision` of the row of the date and action (0 = none yet) | `strength_set_schedule_override`, table `strength_schedule_overrides` (Task 156) | PF-037 |
| C-ST-45 | `readWeekSchedule` | query | client | `(weekStart: CivilDate)` → `{ weekStart; days: ScheduleDay[]; overrides: ScheduleOverride[] }`, days ordered by weekday, overrides dated inside the week; a week with no rows is two empty lists, never a default | `Invalid<'weekStart'>` (`required`, `not_monday`), common | The caller's own rows only; the owning column leads each key (T-199) | — | `strength_get_week_schedule` (Task 156) | PF-037 |
| C-ST-49 | `removeScheduleOverride` | command | client | `{ date: CivilDate; action: 'move' \| 'skip' \| 'retime' \| 'intensity' }` + `baseRevision` → `{ date; action }`; the row is deleted | `Invalid<'date' \| 'action' \| 'baseRevision'>`, `NotFound` (never set or already removed), `StaleRevision<ScheduleOverride>`, common; no `consent_required` (D-494) | Owner = actor, taken from the session; no trainer path | `operationId` + `baseRevision` of the row; a retry returns the first result | `strength_remove_schedule_override`, table `strength_schedule_overrides` (Task 158) | PF-037 |
| C-ST-50 | `setEffort` | model | device | `(draft, setId: Uuid, effort: number \| null)` → `WorkoutDraft`; whole 1 to 10; `finishPayload` sends it only when rated | `Invalid<'effort'>` | — | — | `domain-strength` model (Task 242, ADR-010) | — |
| C-ST-51 | `searchExerciseCatalog` | query | client | `{ query: string }` (trimmed; only the first 200 characters are used) → `CatalogExercise[]`, `CatalogExercise = { id; name; equipment: string[] }`: the text is found inside the Romanian name, the source name or the search words, ignoring case and Romanian diacritics; names starting with it first, then by name; at most 20; a text under 2 characters answers an empty list | `Unauthenticated`, `Transport` | Every signed-in user reads (the function runs as the caller, select policy of the catalog); no client write; anonymous denied | — | `strength_search_exercise_catalog` (migration `20261231200100`, Task 932) over `strength_exercise_catalog`; `strength/data` `catalog.ts`; an own exercise is made from a name through C-ST-02 | — |
| C-ST-52 | `getCatalogExercise` | query | client | `{ id: Uuid }` → `CatalogExerciseDetail \| null`: the facts, Romanian instructions with `instructionsReviewed`, source and the illustrations (`base64` WebP, `licence`, `attribution`, `sourceUrl`) | `Unauthenticated`; transport | Every signed-in user (shared reference data, PA-003); invoker rights | — | `strength_get_catalog_exercise` | — |
| C-ST-53 | `listRecentRecords` | query | client | `{ count }` → `{ id; best }[]`: the heaviest load (C-ST-28) of the most recently trained exercises that have one, most recent first | `Unauthenticated` | Own rows only |
| C-ST-54 | `saveRoutine` | command | owner | `{ routineId \| null; baseRevision \| null; routine: { name; weekday: 1..7 \| null; lines: { exerciseId; targetSets; repsLow; repsHigh; restSeconds \| null; hold? (the range is seconds) }[] (1 to 100) } }` → `Routine`; a routine the owner did not write is saved as a copy with `sourceRoutineId` | `Invalid`, `NotFound`, `StaleRevision`, `ConsentRequired`, common | Own rows and own exercises; current health consent; no trainer path | `operationId` | `strength_save_routine` (`20270101110000`) | — |
| C-ST-55 | `deleteRoutine` | command | owner | `{ routineId; baseRevision }` → `{ id; revision }`, soft delete; allowed without health consent | `Invalid`, `NotFound`, `StaleRevision`, common | Own rows | `operationId` | `strength_delete_routine` | — |
| C-ST-56 | `listRoutines` | query | owner | `()` → live `Routine[]` with their lines, by weekday, no day last | `Unauthenticated` | Row-level security: own rows, current consent | — | `strength_list_routines` | — |
| C-ST-57 | `starterProgram` | model | device | `{ level; style; place; days; healthFlag; ageYears }` → `StarterProgram \| null`; null unless the screening is "no" and age is known and at least 18; days 2 up to 3, 4 or 5 for beginner, intermediate, advanced | — | — | — | `domain-strength` model; not reviewed by a coach | — |
| C-ST-58 | `deleteAllRoutines` | command | owner | `()` → `{ removed: integer }`; every routine of the caller for good, soft-deleted ones included, and the values in the earlier routine receipts; allowed without health consent | `Unauthenticated`; transport | Owner = caller | Operation id | `strength_delete_all_routines` | — |
| C-ST-59 | `updateRoutineFromSession` | command | owner | `{ routineId; baseRevision; sessionId; lines (as C-ST-54) }` → `{ id; revision }`; replaces the lines of a routine the caller owns and wrote, from their own session that followed it; name and day stay | `Denied` (another author, or none), `NotFound`, `StaleRevision` (without `current`), `Invalid`, `ConsentRequired`, common | Owner = author = caller | `operationId` | `strength_update_routine_from_session` (Task 339) | — |

### 2.6 coaching (F-022, F-068, F-069)

```ts
export type SessionNote = { id: Uuid; sessionId: Uuid; trainerId: AccountId; authorName: string | null;
  authorEmail: string; body: string; reviewedRevision: number; sessionRevision: number;
  workoutChangedAfterNote: boolean; firstPublishedAt: Instant; editedAt: Instant | null; revision: number };
export type SessionComment = { id: Uuid; sessionId: Uuid; clientId: AccountId; body: string; createdAt: Instant;
  editedAt: Instant | null; deletedAt: Instant | null; revision: number };
export type UnreadNoteCount = { sessionId: Uuid; unreadCount: number };   // C-CH-13: only sessions with unreadCount >= 1
export type PreparationNote = { relationshipId: Uuid; body: string; updatedAt: Instant; revision: number;
  hidden: boolean };                                      // the unpin answer (D-348)
export type CoachingError = Denied | NotFound | Invalid<'body' | 'reviewedRevision' | 'baseRevision'> | StaleRevision<unknown>
  | CommonCommandError;
```

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-CH-01 | `publishSessionNote` | command | trainer | `{ sessionId; reviewedRevision; body }` → `SessionNote` | `CoachingError` | BR-023 at the publication request, accepted pair, confirmed session (BR-028); denial stores nothing and records `note_publication_denied` | `operationId` (AC-F022-05) | `coaching_publish_note` | AC-F003-01, AC-F013-01, AC-F021-01, AC-F022-01, AC-F022-02, AC-F022-03, AC-F022-05 |
| C-CH-02 | `editSessionNote` | command | author trainer | `{ noteId; baseRevision; body }` → `SessionNote` | `CoachingError` | Author and current workouts grant (BR-024) | `operationId` + `baseRevision` | `coaching_edit_note` | AC-F013-03, AC-F022-06 |
| C-CH-03 | `listSessionNotes` | query | client or author trainer | `{ sessionId }` → `SessionNote[]` | `Unauthenticated` | Client always; author while the session is readable (D-415); after revocation the author gets no rows (D-349) | — | view `coaching_session_notes_view` | AC-F022-01, AC-F022-04, AC-F022-06, AC-F022-07 |
| C-CH-04 | `recordNoteDisplayed` | command (event only) | client (recipient) | `{ noteId }` → `void` | `Denied`, `Unauthenticated` | Note's client only | Once per note (unique index) | `coaching_record_note_displayed` | AC-F013-02 |
| C-CH-13 | `listUnreadNotes` | query | client (the note's recipient) | `()` → `UnreadNoteCount[]` | `Unauthenticated` | Only notes whose `client_id` is the caller; the author trainer and every other account get nothing (D-463). Unread = no `note_displayed` event for the note yet (C-CH-04, B:706); the function runs with its owner's rights because `measurement_events` has no client grant (ADR-016) and returns only this projection | — (a read) | `coaching_unread_note_counts` | AC-F022-01 (RV3-014) |
| C-CH-24 | `countSessionNotes` | query | client or author trainer | `{ sessionIds }` → note count per session, only sessions with a note; no note text | `Unauthenticated` | As C-CH-03 |
| C-CH-05 | `addSessionComment` | command | client | `{ sessionId; body }` → `SessionComment` | `CoachingError` | Session owner with a current health consent (`consent_required`, D-494); confirmed sessions only (drafts are not on the server) | `operationId` | `coaching_add_comment` | AC-F069-01, AC-F069-04 |
| C-CH-06 | `editSessionComment` | command | client | `{ commentId; baseRevision; body }` → `SessionComment` | `CoachingError` | Author only, with a current health consent (`consent_required`, D-494) | `operationId` + `baseRevision` | `coaching_edit_comment` | AC-F069-01 |
| C-CH-07 | `deleteSessionComment` / `undoDeleteSessionComment` | command | client | `{ commentId; baseRevision }` → `SessionComment` | `CoachingError` | Author only | `operationId` + `baseRevision` | `coaching_set_comment_deleted` | AC-F069-03 |
| C-CH-08 | `listSessionComments` | query | client or trainer | `{ sessionId }` → `SessionComment[]` (empty when not readable) | `Unauthenticated` | Client always; trainer under `canRead(workouts)` (BR-030, D-327); the audience line before Save is built from C-CO-07 (trainers with workouts shared, or "Only you") | — | table `coaching_session_comments` | AC-F069-01, AC-F069-02, AC-F069-03, AC-F069-05 |
| C-CH-09 | `savePreparationNote` | command | trainer of the pair | `{ relationshipId; baseRevision; body }` → `PreparationNote` | `CoachingError` (stale on a second pin returns the current cue) | Pair's trainer only (BR-031) | `operationId` + `baseRevision` (0 = new) | `coaching_save_prep_note` | AC-F068-01, AC-F068-04 |
| C-CH-10 | `unpinPreparationNote` / `undoUnpinPreparationNote` | command | trainer of the pair | `{ relationshipId; baseRevision }` → `PreparationNote` (hidden or shown again; same text) | `CoachingError` | Pair's trainer only | `operationId` + `baseRevision` | `coaching_set_prep_note_hidden` (`p_hidden = true` / `false`, D-348) | AC-F068-03, AC-F068-05 |
| C-CH-11 | `getPreparationNote` | query | trainer of the pair | `{ relationshipId }` → `PreparationNote \| null` | `Unauthenticated` | Trainer only; a client's request returns nothing (BR-031); hidden rows are not returned | — | table `coaching_preparation_notes` | AC-F068-01, AC-F068-02, AC-F068-03 |
| C-CH-12 | `selectComparisonSets` | model | device | `(session: WorkoutSession, readable: WorkoutSession[])` → `Record<exerciseId, { sessionDate: CivilDate; sets: PerformedSet[] } \| null>` (for each exercise, the previous readable session that contains it, BR-016 ordering, D-350; excluded sets skipped) | — | — | Pure; no aggregate (BR-025) | `coaching/model` (input from C-ST-12) | AC-F090-04 |
| C-CH-14 | `scheduleMessage` | command | trainer of the pair | `{ relationshipId; body; sendAt }` → `ScheduledMessage` (`id`, `relationshipId`, `body`, `sendAt`, `sentAt`, `revision`) | `Denied`, `Invalid<'body' \| 'sendAt'>`, `CommonCommandError` | Trainer of an accepted relationship with at least one shared category; denied and missing answer the same; the body is trainer text, never journal content, never logged (QG-05) | `operationId` | `coaching_schedule_message` | Task 297 |
| C-CH-15 | `editScheduledMessage` | command | trainer of the pair | `{ messageId; baseRevision; body; sendAt }` → `ScheduledMessage` | `Denied`, `Invalid<'body' \| 'sendAt' \| 'sentAt' \| 'baseRevision'>`, `StaleRevision` | Author trainer while the relationship is accepted with at least one shared category and before `sentAt`; nothing changes once sent | `operationId` + `baseRevision` | `coaching_edit_scheduled_message` | Task 297 |
| C-CH-16 | `setWeekTag` | command | trainer of the pair | `{ relationshipId; weekStart; tag }` → `WeekTag` (`relationshipId`, `weekStart`, `tag`, `setAt`) | `Denied`, `Invalid<'weekStart' \| 'tag'>`, `CommonCommandError` | Trainer of an accepted relationship whose client currently shares workouts or nutrition (`private.can_read`, per request); denied and missing answer the same (T-187); one tag per week (Monday start, D-334), a new tag replaces it | `operationId` | `coaching_set_week_tag` | Task 341 |
| C-CH-17 | `clearWeekTag` | command | trainer of the pair | `{ relationshipId; weekStart }` → `{ relationshipId; weekStart }` | `Denied`, `Invalid<'weekStart'>`, `CommonCommandError` | As C-CH-16; the read of tags is the table `coaching_week_tags` under the same predicate (RLS) | `operationId` | `coaching_clear_week_tag` | Task 341 |
| C-CH-19 | `getDigestList` | query | trainer | `()` → `Result<{ clientId; newNutritionEntries: number; newWorkoutSessions: number }[], Unauthenticated>`; only clients with at least one new item; counts only, no journal content (QG-05) | `unauthenticated` | `private.can_read` per client and category on every call (BR-024); a revoked client disappears | — | `coaching_digest_list` (migration `20261231092100_coaching_digest.sql`, Task 300); server-side builder `private.coaching_digest_for(uuid)` for the sender | — |
| C-CH-20 | `markClientSeen` | command | trainer | `{ clientId }` → `Result<{ clientId }, NotFound \| Invalid<'clientId'> \| CommonCommandError>` | `not_found` when no accepted relationship or nothing shared; `invalid`; `operation_conflict` | `security definer`; `can_read` re-run | `operationId` | `coaching_mark_client_seen`, table `coaching_client_seen` (Task 300) | — |
| C-CH-21 | `defineQuestionnaire` | command | trainer of the pair | `{ relationshipId; questions; weekday: 1 to 7; baseRevision: number \| null }` | `Denied`, `Invalid`, `stale_revision` | `security definer` | `operationId` | `coaching_define_questionnaire` (Task 459) | — |
| C-CH-22 | `answerQuestionnaire` | command | client | `{ relationshipId; dueDate; answers; baseRevision }` | `Denied`, `Invalid`, `stale_revision` | `security definer` | `operationId` | `coaching_answer_questionnaire` (Task 459) | — |
| C-CH-23 | `skipQuestionnaire` | command | client | `{ relationshipId; dueDate }` | `Denied`, `Invalid`, `stale_revision` | `security definer` | `operationId` | `coaching_skip_questionnaire` (Task 459) | — |
| C-CH-18 | `listWeekTags` | query | trainer of the pair | `(weekStart: CivilDate)` → `Result<WeekTag[], Unauthenticated \| Transport>` from the table `coaching_week_tags` (`relationshipId`, `weekStart`, `tag`, `setAt`), the rows of that Monday only | `Unauthenticated`, `Transport` | Row-level policy of Task 341: accepted relationship and a current workouts or nutrition grant, per request; a client reads none | — | `coaching/data` `week-tags.ts` (Task 342) | Task 342 |

### 2.7 transfer (F-023, F-060)

```ts
export type Delimiter = 'comma' | 'semicolon' | 'tab';
export type DateOrder = 'dmy' | 'mdy' | 'ymd';
export type DecimalMark = 'point' | 'comma';
export type CsvFormat = { delimiter: Delimiter; dateOrder: DateOrder; decimalMark: DecimalMark };
export type ColumnMapping = { date: number; exercise: number; load: number;
  unit: { column: number } | { fixed: 'kg' | 'lb' }; reps: number; setOrder?: number; session?: number };
export type FormatChoices = { delimiter: Delimiter | null; dateOrder: DateOrder | null; decimalMark: DecimalMark | null;
  headerRow?: boolean };   // G-074: true = record 1 names the columns and is not data; never preselected (BR-038)
export type RawTable = { rows: string[][]; lines: number[] };   // lines: the 1-based line each record starts on
export type RowStatus = 'ready' | 'needs_confirmation' | 'duplicate' | 'possible_duplicate' | 'unresolved_exercise';
export type RowProblem = 'date' | 'load' | 'unit' | 'reps' | 'exercise' | 'setOrder';
export type PreviewRow = { rowNumber: number; cells: string[]; date: CivilDate | null; load: Decimal | null;
  unit: 'kg' | 'lb' | null; reps: number | null; setOrder: number | null; sessionLabel: string;
  exerciseLabel: string; exerciseRef: Uuid | string | null; fingerprint: string; status: RowStatus;
  problems: RowProblem[]; confirmedByClient: boolean; duplicateConfirmed: boolean };
export type ExerciseLink = { kind: 'existing'; exerciseId: Uuid } | { kind: 'new' } | { kind: 'unlinked' };
export type RowFix = { date?: CivilDate; unit?: 'kg' | 'lb'; load?: Decimal; reps?: number; importAnyway?: boolean };
export type ImportSummary = { batchId: Uuid; rowCount: number; importedCount: number; duplicateCount: number;
  possibleDuplicateSkippedCount: number; unresolvedCount: number; needsConfirmationCount: number; sessionIds: Uuid[];
  unresolvedLabels: string[] };
export type ExportRow = { sessionId: Uuid; workoutDate: CivilDate; exercise: string; setOrder: number;
  load: Decimal; unit: 'kg' | 'lb'; reps: number };
export type TransferError = Invalid<'file' | 'format' | 'mapping' | 'rows'> | Denied | CommonCommandError;
```

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-TR-01 | `parseCsv` | model | device | `(bytes: Uint8Array, delimiter: Delimiter)` → `Result<RawTable, Invalid<'file'>>` (UTF-8, RFC 4180 quoting) | `file` "cannot be read as CSV" (SM-5 row 2) | — | Pure | `transfer/model` | AC-F023-01 |
| C-TR-02 | `interpretRows` | model | device | `(table, format: CsvFormat, mapping: ColumnMapping)` → `PreviewRow[]`; unreadable date, number or unit → `needs_confirmation` (BR-038, BR-039) | — | — | Pure | `transfer/model` | AC-F023-01, AC-F023-02, AC-F023-03, AC-F023-04 |
| C-TR-03 | `fingerprintRow` | model | device | `PreviewRow` → `string` (BR-041 fields, normalized) | — | — | Pure; same input → same fingerprint | `transfer/model` | AC-F023-07 |
| C-TR-04 | `getImportCandidates` | query | client | `{ fingerprints: string[]; dates: CivilDate[] }` → `{ importedFingerprints: string[]; loggedOn: { date; exerciseId }[] }` | `Unauthenticated` | Own rows | — | `transfer_import_candidates` | AC-F023-07, AC-F023-08 |
| C-TR-05 | `buildImportPreview` | model | device | `(rows, candidates, exerciseLinks)` → `PreviewRow[]` with statuses; unlinked labels → `unresolved_exercise` (BR-040) | — | — | Pure | `transfer/model` | AC-F023-03, AC-F023-04, AC-F023-05, AC-F023-08 |
| C-TR-06 | `importWorkouts` | command | client | `{ fileFingerprint; format; mapping; newExercises; rows: PreviewRow[] }` → `ImportSummary` (sessions grouped by date and session column, D-333) | `TransferError` | Owner = actor | `operationId`; server re-checks fingerprints (BR-041) | `transfer_import_batch` | AC-F023-05, AC-F023-06, AC-F023-07 |
| C-TR-07 | `exportWorkouts` | command (read + event) | client | `()` → `ExportRow[]` (the caller's own sessions; no client id is sent, so another account's data cannot be named, AC-F060-03) | `Unauthenticated`, `Transport` | Owner only (BR-037) | Each call is one export (one event) | `transfer_export_workouts` | AC-F060-01, AC-F060-02, AC-F060-03 |
| C-TR-08 | `formatExportCsv` | model | device | `ExportRow[]` → `{ fileName: string; text: string }` per OPEN-312 (recommended UTF-8, comma, ISO dates, decimal point); a text cell starting `=`, `+`, `-` or `@` gets a leading `'` (G-037, D-470) | — | — | Pure | `transfer/model` | AC-F060-01, AC-F060-04 |
| C-TR-09 | `suggestExactMatches` | model | device | `(labels: string[], exercises: Exercise[])` → `Record<label, Uuid \| null>` (equal C-ST-26 keys only; no fuzzy match, BR-040) | — | — | Pure; produces `exerciseLinks` for C-TR-05 | `transfer/model` | AC-F023-05 |
| C-TR-10 | `exportFood` | query | client | `{ from: CivilDate; to: CivilDate }` → `{ entries: FoodEntry[]; totals: { journalDate; energyUnit; totalUnrounded: Decimal; entryCount }[] }` (the caller's own live entries in the range; totals are the `food_day_totals` rows, never recomputed); an entry carries `eatenAt` when set and `mealLabel` when it has a meal (Task 204; the file has `eatenTime` and `mealLabel` columns) | `Unauthenticated`, `Invalid<'from' \| 'to'>` | Owner only: no client id is sent, so a trainer or another account gets only their own rows, with or without a grant (BR-025) | — (a read; nothing stored, no link) | `transfer_export_food` (ADR-025; Task 96; Legal 31 open, acknowledged); `TransferData.exportFood`, read by the export screen (Task 98) | AC-F060-03 |
| C-TR-11 | `formatFoodExportCsv` | model | device | `(file: FoodExport, headers: FoodExportHeaders, today: CivilDate)` → `{ fileName: string; text: string }`: the C-TR-10 answer as one row per entry (id, journal date, name, label value, basis, portion, energy, unit, protein, fat and carbohydrate per basis) with the `food_day_totals` row of its date and unit as read (never recomputed; absent is an empty cell, never 0); RFC 4180 comma, CRLF, ISO dates, decimal point, UTF-8 with a byte-order mark first (OPEN-312, D-476); a text cell starting `=`, `+`, `-` or `@` gets a leading `'` (G-037, D-470) | — | — | Pure; no React, no backend SDK | `transfer/model` (Task 97, PT-022) | AC-F060-04 |
| C-TR-12 | `undoImport` | command | client | `{ batchId }` → `{ batchId; removedSessionIds; protectedSessionIds; removedCount; protectedCount }` (ids and counts only) | `Denied`, `ConsentRequired`, `CommonCommandError` | Owner of the batch; another account's batch and a missing one answer `denied`; soft-deletes the batch's imported sessions still at revision 1 and returns the revised ones as protected; no coaching check (transfer may not depend on coaching, Question 49) | `operationId`; the same id answers the first result | `transfer_undo_import` | Task 198 |
| C-TR-13 | `importActivities` | command | client | `{ activities: { source: string; sourceRef: string; startedAt: Timestamp; durationSeconds?: number \| null; distanceM?: Decimal \| null; energyKcal?: Decimal \| null }[] }` → `{ batchId: Uuid; importedCount: number; duplicateCount: number }` | `Unauthenticated`, `ConsentRequired`, `Invalid<'activities' \| 'source' \| 'sourceRef' \| 'startedAt' \| 'durationSeconds' \| 'distanceM' \| 'energyKcal'>` (code `negative` below 0; never clamped), common | Owner = actor; no trainer path (as ADR-030); cardio stays outside the strength denominator | `operationId`; a retry returns the first result (BR-019); a repeated `sourceRef` of the client is skipped and counted in `duplicateCount` | `transfer_import_activities` (Task 274; Legal 36 and 30 open, acknowledged); no parser, no screen yet | — |
| C-TR-14 | `previewUndoImport` | query | device | `(sessionIds: Uuid[])` → `Result<{ removable: UndoSession[]; protectedSessions: UndoSession[] }, Unauthenticated \| Transport>`, `UndoSession` = `{ sessionId; sessionDate; setCount }`: the batch's live sessions sorted by revision (1 = untouched = removable, later = protected); stores nothing; the database still decides at C-TR-12 | `Unauthenticated`, `Transport` | The caller's own sessions through strength's list (C-ST-12, transfer → strength edge) | — | `transfer/data` `undo.ts` (Task 199) | — |
| C-TR-15 | `setActivitySourcePreference` | command | client | `{ activityKind: string; preferredSource: string }` → `{ activityKind: string; preferredSource: string }` | `Unauthenticated`, `ConsentRequired`, `Invalid<'activityKind' \| 'preferredSource'>` (codes `required`, `too_long` over 64 characters; never trimmed to fit), common | Owner = actor; no trainer path (ADR-030) | `operationId`; an upsert per (client, kind) | `transfer_set_activity_source_preference` (Task 277) | — |
| C-TR-16 | `listImportedActivities` | query | client | `()` → `StoredActivity[]` (`{ id, source, sourceRef, startedAt, durationSeconds, distanceM, energyKcal }`, newest first) | `Unauthenticated`, `Transport`, `Truncated` | Owner only (invoker function, RLS) | — | `transfer_list_imported_activities` (Task 276) | — |
| C-TR-17 | `listActivitySourcePreferences` | query | client | `()` → `{ activityKind; preferredSource }[]` | `Unauthenticated`, `Transport` | Owner only (invoker function, RLS) | — | `transfer_list_activity_source_preferences` (Task 277) | — |
| C-TR-18 | `exportJournal` | query | client | `()` → `JournalExport` = `{ tables: { <table>: row[] } }`: the caller's own rows of every `food_*`, `strength_*`, `transfer_*` and `body_*` table with a `client_id`; soft-deleted rows left out; decimals as text (D-408); no client id is sent | `Unauthenticated`, `Transport` | Owner only; open without health consent (ADR-044); a trainer-set goal only while the grant is shared | — (a read; no event) | `transfer_export_journal` (Task 908) | — |
| C-TR-19 | `formatJournalExport` | model | device | `(journal: JournalExport, today: CivilDate)` → `{ fileName: string; text: string }`: `reps-jurnal-<date>.json`, the C-TR-18 answer as indented JSON; `journalIsEmpty` tells the screen to write no file | — | — | Pure; no React, no backend SDK | `transfer/model` (Task 908) | — |

### 2.8 discovery (F-137, proposed placement, no ADR fixes it; F-076, ADR-057)

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-DI-01 | `saveStorySettings` | command | signed-in | `{ excludedFields: string[]; baseRevision: number \| null }` → `Result<StorySettings, Invalid<'excludedFields' \| 'baseRevision'> \| StaleRevision<StorySettings> \| CommonCommandError>`, `StorySettings = { excludedFields: string[]; revision: number; updatedAt: Instant }` | `invalid` with codes `required`, `too_many` (over 50), `invalid_field` (not `^[a-z][a-z0-9_]{0,63}$`, or null), `duplicate`; `baseRevision` `no_row`; `stale_revision` with the current settings; `operation_conflict` | Own row only (RLS select policy `discovery_story_settings_owner`, no write grant); `security definer`, `auth.uid()` required; no trainer read | `operationId` + `baseRevision` (null creates the first row; null while a row exists, or a base that differs, answers `stale_revision` with the current settings) | function `discovery_save_story_settings` over table `discovery_story_settings` (migration `20261231092200_discovery_story_settings.sql`, Task 471); no client adapter yet (PT-1009 Out: no screen); outside the health-consent gate | AC of PT-1009 (1)-(4) |
| C-DI-02 | `publishProfile` | command | signed-in | `{ text: ProfileText; published: boolean; baseRevision: number \| null }` → `Result<TrainerProfile, Invalid \| StaleRevision<TrainerProfile> \| CommonCommandError>`, `ProfileText = { name; description; services; conditions; availability }` (strings), `TrainerProfile = ProfileText & { profileId; published; revision; updatedAt }` | `invalid` with field and code: `too_long` (`name` over 100, the others over 2000 characters), `required` (a null text or flag, or an empty `description` when `published`); `baseRevision` `no_row`; `stale_revision` with the current profile; `operation_conflict` | Own row only; `security definer`, `auth.uid()` required; no write grant; any signed-in account (D-318) | `operationId` + `baseRevision` (null creates the row); publish and unpublish are the same command | function `discovery_publish_profile` over table `discovery_trainer_profiles` (migration `20261231430000`, Tasks 497, 498); sent without a device record; outside the health-consent gate; `name` is typed, never the account's display name | Task 498 (1)-(3) |
| C-DI-03 | `getOwnProfile` | query | signed-in | `{ accountId }` → `TrainerProfile \| null` | `Unauthenticated`, transport | RLS select policy `discovery_trainer_profiles_owner` | — | table `discovery_trainer_profiles` | Task 497 (3) |
| C-DI-04 | `getPublishedProfile` | query | signed-in | `{ profileId }` → `ProfileText & { profileId }` | `NotFound` (unpublished and absent alike), `Unauthenticated`, transport | View with its owner's rights: published rows only, signed-in caller only, `anon` has no grant | — | view `discovery_published_profiles` | Task 497 (1), (2) |
| C-DI-05 | `sendInquiry` | command | signed-in | `profileId, message` → `{ inquiryId, status }` | `Invalid` (message required, too_long), `NotFound` (absent, unpublished, own, or a blocked pair), transport | Signed in | operation id | `discovery_send_inquiry`; `discovery_inquiries` | Task 502 (1) to (5) |
| C-DI-06 | `declineInquiry` | command | trainer | `inquiryId` → `{ inquiryId, status }` | `NotFound` (also a blocked pair), transport | The inquiry's trainer | operation id | `discovery_decline_inquiry`; `discovery_inquiries` | Task 502 (1), (4) |
| C-DI-07 | `listMyInquiries` | query | signed-in | — → `{ id, profileId, sent, message, status, createdAt, updatedAt }` | transport | Inquirer or trainer (the trainer not of a blocked pair); no account id | — | view `discovery_my_inquiries` | Task 502 (1) |
| C-DI-08 | `acceptInquiry` | command | trainer | `inquiryId, label` → `{ inquiryId, status, invitationId }`; no token or code, the invitation is bound to the inquirer (Question 894) | `Invalid` (label empty, too_long; status not_sent), `NotFound` (also a blocked pair), transport | The inquiry's trainer | operation id | `discovery_accept_inquiry`; `discovery_inquiries`, `consent_create_invitation` | Task 503 (1) to (4) |
| C-DI-09 | `setSearchTerms` | command | trainer | `format, area` (free text, at most 100), base revision → own profile | `Invalid`, `StaleRevision`, transport | Own profile | operation id | `discovery_set_search_terms`; `discovery_trainer_profiles` | Task 500 |
| C-DI-10 | `searchTrainers` | query | signed-in | `format, area` → published profiles, at most 100 | transport | Published only | — | `discovery_search_trainers` | Task 500 |
| C-DI-11 | `acceptInvitation` | command | inquirer | `inquiryId`, the two sharing choices → the relationship | `Invalid`, `NotFound` (also a blocked pair), transport | Only the inquirer the invitation is bound to | operation id | `discovery_accept_invitation` | Task 504 |
| C-DI-12 | `createShareLink` | command | signed-in | `{ excludedFields: string[] }` → `{ linkId, token, excludedFields }` | `Invalid` (excludedFields), transport | Own link | operation id | `discovery_create_share_link`; `discovery_share_links` | Task 1024 |
| C-DI-13 | `continueFromShare` | command | signed-in | `token` → `{ counted }` | `NotFound`, transport | Signed in; own link not counted | operation id | `discovery_continue_from_share`; `discovery_share_attributions` | Task 1024 |
| C-DI-14 | `listPublishedPosts` | query | public | page cursor, optional post or author ids → page of `{ postId, authorHandle, authorName, title, publishedAt }`, newest first | transport | Published posts, signed out too (Question 59) | — | view `discovery_published_posts` | Task 462 |
| C-DI-15 | `publishPost`, `hidePost`, `deletePost` | command | signed-in | post texts, publish flag, base revision → post | `Invalid`, `NotFound`, `StaleRevision`, transport | Own post | operation id | `discovery_publish_post`, `discovery_hide_post`, `discovery_delete_post` | Task 463 |
| C-DI-16 | `commentPost`, `savePost`, `followAuthor`, `reportPost` | command | signed-in | `postId` or `authorHandle` and the value → result | `Invalid`, `NotFound` (also a blocked pair), transport | Signed in | operation id | `discovery_comment_post`, `discovery_save_post`, `discovery_follow_author`, `discovery_report_post` | Task 463 |
| C-DI-17 | `blockInquirer` | command | trainer | `inquiryId` → `{ inquiryId }`, any inquiry status; blocking a blocked person changes nothing | `NotFound` (also a caller the inquirer has blocked), transport | The inquiry's trainer | operation id | `discovery_block_inquirer`; `social_blocks`, `social_friendships`, `social_group_members`; a coaching relationship is unchanged | Task 1046 |

### 2.9 social (F-139)

Friends and support groups (Epic 177): no journal read, and a friend or group member sees at most a display name, by the
owner's choice (`Visibility = 'none' \| 'name'`). A person is found only by the friend code its owner hands over; no
account id is answered. No health consent is needed. Migrations `20261231161000`, `20261231161100`, `20261231170000`,
`20261231170100`. Commands are sent without a device record (`social/data`). `common` is as in the rows above.

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-SO-01 | `getFriendCode` | command | signed-in | `()` → `{ code }` (created on first use) | common | Own code | `operationId` | `social_get_friend_code` | — |
| C-SO-02 | `rotateFriendCode` | command | signed-in | `()` → `{ code }`; the old code stops working | common | Own code | `operationId` | `social_rotate_friend_code` | — |
| C-SO-03 | `requestFriend` | command | signed-in | `{ code; shareName: boolean }` → `{ friendshipId }` | `Invalid<'code'>` (`required`, `own_code`, `already_linked`), `NotFound` (unknown code, or a block in either direction), `Invalid<'friend'>` (`too_many`: 50 pending sent requests), common | Requester = actor | `operationId` | `social_request_friend` | — |
| C-SO-04 | `acceptFriend` | command | receiver | `{ friendshipId; shareName }` → `{ friendshipId }` | `NotFound`, common | Only the side that received the pending request | `operationId` | `social_accept_friend` | — |
| C-SO-05 | `removeFriend` | command | either side | `{ friendshipId }` → `{}`: cancels, declines or ends; open group invitations between the two end | `NotFound`, common | Own link | `operationId` | `social_remove_friend` | — |
| C-SO-06 | `setFriendVisibility` | command | either side | `{ friendshipId; visibility }` → `{}` | `Invalid<'visibility'>` (`unknown`), `NotFound`, common | Own side only | `operationId` | `social_set_friend_visibility` | — |
| C-SO-07 | `blockFriend` | command | either side | `{ friendshipId }` → `{}`: ends the link, refuses later requests, removes the blocked person from the caller's groups and their open invitations to the caller | `NotFound`, common | Own link | `operationId` | `social_block_friend` | — |
| C-SO-08 | `unblock` | command | blocker | `{ blockId }` → `{}` | `NotFound`, common | The side that blocked | `operationId` | `social_unblock` | — |
| C-SO-09 | `createGroup` | command | signed-in | `{ name }` → `{ groupId }` | `Invalid<'name'>` (`required`, `too_long` over 64), `Invalid<'group'>` (`too_many`: 20 owned), common | Owner = actor | `operationId` | `social_create_group` | — |
| C-SO-10 | `inviteToGroup` | command | group owner | `{ groupId; friendshipId }` → `{}` | `NotFound` (not the owner, or not an accepted friend), `Invalid<'friend'>` (`already_member`), common | Owner; accepted friend only | `operationId` | `social_invite_to_group` | — |
| C-SO-11 | `joinGroup` | command | invited | `{ groupId }` → `{}` | `NotFound`, common | Own invitation | `operationId` | `social_join_group` | — |
| C-SO-12 | `leaveGroup` | command | member or invited | `{ groupId }` → `{}`; the owner leaving deletes the group | `NotFound`, common | Own membership | `operationId` | `social_leave_group` | — |
| C-SO-13 | `removeGroupMember` | command | group owner | `{ groupId; memberId }` → `{}`: removes a member or cancels an invitation | `NotFound` (also the owner's own row), common | Owner only | `operationId` | `social_remove_group_member` | — |
| C-SO-14 | `overview` | query | signed-in | `()` → `{ code \| null; friends: { friendshipId; state: 'pending' \| 'accepted'; requestedByMe; visibility; name \| null }[]; groups: { groupId; name; role; state }[]; blocked: { blockId; createdAt }[] }`; a received request shows its sender's name when the sender chose to share it; `blocked` lists only blocks the caller placed | `Unauthenticated` | Own rows | — | `social_overview` | — |
| C-SO-15 | `getGroup` | query | member | `{ groupId }` → `{ groupId; name; role; members: { role; state; isMe; memberId \| null (owner only); name \| null }[] }`; invited rows are listed to the owner only | `NotFound`, `Unauthenticated` | Members only | — | `social_get_group` | — |

### 2.10 body (F-141)

Body measurements (Epic 134, ADR-059): owner-only, no trainer read. `MeasurementKind = 'waist' \| 'hips' \| 'chest' \|
'upper_arm' \| 'thigh' \| 'neck' \| 'body_fat'`; lengths are in `cm`, body fat in `%`. Migration `20261231450000`.

| ID | Name | Kind | Actor | Input → Output | Errors | Authorization | Idempotency | Implementation | ACs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-BO-01 | `saveMeasurement` | command | owner | `{ entryId \| null; baseRevision \| null; kind; value: decimal text; unit; journalDate; entryZone }` → `Measurement` | `Invalid<'kind' \| 'unit' \| 'value' \| 'journalDate' \| 'entryZone'>`, `NotFound`, `StaleRevision`, `ConsentRequired`, common | Own rows; current health consent | `operationId` | `body_save_measurement` | — |
| C-BO-02 | `setMeasurementDeleted` | command | owner | `{ entryId; baseRevision; deleted }` → `Measurement` (id, `deletedAt`, `revision` only without consent) | `NotFound`, `StaleRevision`, `ConsentRequired` (restore), common | Own rows; a delete needs no consent | `operationId` | `body_set_measurement_deleted` | — |
| C-BO-03 | `listMeasurements` | query | owner | `()` → live `Measurement[]`, in no promised order (`groupByKind` sorts by journal date) | `Unauthenticated` | Row-level security: own rows, current consent | — | table `body_measurement_entries` | — |
| C-BO-04 | `deleteAll` | command | owner | `{}` → `{ removed: integer }`; every measurement of the caller, soft-deleted ones included, for good, and the values held in the earlier body receipts; allowed without health consent | `Unauthenticated`; transport | Owner = caller (`client_id`) | Operation id; never stored for resend (ADR-010, 2027-01-01) | `body_delete_all_measurements`; `body/data` | — |
| C-BO-05 | `proposeCalorieTarget` | command | owner | `{ value: decimal text; unit: 'kcal' \| 'kJ'; source: 'manual' \| 'suggested'; effectiveFrom }` → `CalorieTarget` (not accepted) | `Invalid<'value' \| 'unit' \| 'source' \| 'effectiveFrom'>`, `ConsentRequired`, common | Own rows; current health consent | `operationId` | `body_propose_calorie_target` | — |
| C-BO-06 | `acceptCalorieTarget` | command | owner | `{ targetId; baseRevision }` → `CalorieTarget` | `NotFound`, `StaleRevision`, `Invalid<'targetId'>` (already decided), `ConsentRequired`, common | Own rows; current health consent | `operationId` | `body_accept_calorie_target` | — |
| C-BO-07 | `declineCalorieTarget` | command | owner | `{ targetId; baseRevision }` → `CalorieTarget` | as C-BO-06 | Own rows; current health consent | `operationId` | `body_decline_calorie_target` | — |
| C-BO-08 | `measurementsBetween` | query | owner | `{ from; to }` → live `Measurement[]` by journal date; `[]` when none | `Unauthenticated` | Row-level security: own rows, current consent | — | `body_measurements_between` | — |
| C-BO-09 | `deleteAllCalorieTargets` | command | owner | `{}` → `{ removed: integer }`; every target of the caller, for good, and the values held in the earlier target receipts; allowed without health consent | `Unauthenticated`; transport | Owner = caller (`client_id`) | Operation id; never stored for resend (ADR-010, 2027-01-01) | `body_delete_all_calorie_targets` | — |
| C-BO-10 | `saveProfile` | command | owner | `{ sex; ageYears; heightCm; weightKg; activityFactor (each may be null); healthFlag }` → `BodyProfile`, replaces the whole profile; anything but `healthFlag: false` is stored true | `Invalid` on a field or `input`, `ConsentRequired`, common | Own row; current health consent | `operationId` | `body_save_profile` (`20270101100000`) | — |
| C-BO-11 | `getProfile` | query | owner | `()` → `BodyProfile \| null` | `Unauthenticated`; transport | Row-level security: own row, current consent; no trainer read | — | table `body_profiles` | — |
| C-BO-12 | `deleteAllProfile` | command | owner | `{}` → `{ removed: integer }`; the profile and the values held in the earlier save receipts; allowed without health consent | `Unauthenticated`; transport | Owner = caller | Operation id; never stored for resend | `body_delete_all_profile` | — |
| C-BO-13 | `wizardProposal`, `wizardWaterMl`, `wizardSafetyBlock` | model | device | profile answers → calorie and macro proposal, or `blocked` (`health`, `under_age`, `missing_data`); water in ml or null | — | — | — | `domain-body` model; not reviewed by a professional | — |

## 3. SQL surface (name index)

Commands (`security definer`, `jsonb` Result; granted to `authenticated` only): `identity_update_display_name`,
`identity_give_health_consent`, `identity_withdraw_health_consent` (WP-065), `identity_dismiss_recall` (Task 222), `identity_set_weekly_checkin` (Task 224), `identity_save_notification_preference` (Task 108), `discovery_save_story_settings` (Task 471), `discovery_publish_profile` (Task 498), `transfer_set_activity_source_preference` (Task 277),
`consent_create_invitation`, `consent_reissue_invitation`, `consent_cancel_invitation`, `consent_accept_invitation`,
`consent_change_grant`, `food_save_entry`, `food_revise_entry`, `food_set_entry_deleted`, `food_replace_energy_only`,
`food_set_settings` (Task 303), `food_save_grocery_list`, `food_check_grocery_item`, `food_build_grocery_list` (Tasks 164, 165), `food_set_weekly_budget`, `food_week_progress` (Task 211), `food_set_plan_settings` (Task 316), `food_report_catalog_issue` (Task 331), `food_save_routine_item` (Task 197),
`food_set_settings` (Task 303), `food_set_weekly_budget`, `food_week_progress` (Task 211), `food_save_meal_labels` (Task 230), `food_save_meal_slots` (Tasks 202, 231), `food_recent_entries` (Task 262), `food_set_meal_target` (Task 208), `strength_remove_schedule_override` (Task 158), `food_save_personal_food` (Tasks 139, 290), `food_search_library` (Task 281), `food_meal_ideas` (Task 313), `food_save_serving` (Task 193), `food_save_recipe` (Task 142), `food_save_plan`, `food_activate_plan` (Task 169), `food_add_plan_day_to_diary` (Task 170), `food_apply_plan_template` (Task 451), `food_swap_plan_item`, `food_lock_plan_item`, `food_plan_swap_candidates` (Task 174), `food_unlock_plan_item` (Question 859), `food_set_day_reviewed`, `food_get_day_review` (Task 232), `food_clear_day_review` (Task 234), `food_set_rating` (Task 267), `food_set_favourite` (Task 258), `food_report_catalog_issue` (Task 331), `food_save_routine_item` (Task 197),
`food_repeat_entry` (Task 79), `food_save_saved_meal`, `food_log_saved_meal` (Task 147),
`food_repeat_entry` (Task 79), `food_confirm_suggestion`, `food_skip_suggestion` (Task 195),
`strength_create_exercise`, `strength_rename_exercise`, `strength_finish_session`, `strength_revise_session`,
`strength_set_session_deleted`, `strength_set_rest_timer`, `strength_save_equipment`, `strength_set_location_equipment`, `strength_set_exercise_equipment` (Task 768), `strength_save_schedule_day`, `strength_set_schedule_override`, `strength_get_week_schedule` (Task 156), `strength_save_reminder`,
`strength_set_reminder_deleted`, `strength_log_activity`, `strength_revise_activity`, `strength_set_activity_deleted`
(Task 84, ADR-030), `coaching_publish_note`, `coaching_edit_note`, `coaching_record_note_displayed`,
`coaching_add_comment`, `coaching_edit_comment`, `coaching_set_comment_deleted`, `coaching_save_prep_note`,
`coaching_set_prep_note_hidden`, `coaching_schedule_message`, `coaching_edit_scheduled_message`, `coaching_set_week_tag`,
`coaching_clear_week_tag`, `coaching_mark_client_seen` (Task 300), `transfer_import_batch`, `transfer_import_activities` (C-TR-13, Task 274), `transfer_undo_import`, `transfer_export_workouts` (no parameter),
`food_copy_library_recipe` (C-FO-101), `consent_create_circle`, `consent_invite_member`,
`consent_cancel_circle_invitation`, `consent_accept_circle_invitation`, `consent_remove_circle_member`,
`consent_leave_circle`, `feeding_log_event`, `consent_delete_event`, `consent_delete_circle`,
`social_get_friend_code`, `social_rotate_friend_code`, `social_request_friend`, `social_accept_friend`,
`social_remove_friend`, `social_set_friend_visibility`, `social_block_friend`, `social_unblock`,
`social_create_group`, `social_invite_to_group`, `social_join_group`, `social_leave_group`,
`social_remove_group_member`, `body_save_measurement`, `body_set_measurement_deleted` (Task 355), `body_delete_all_measurements`,
`body_save_profile`, `body_delete_all_profile`, `strength_save_routine`, `strength_delete_routine`, `strength_delete_all_routines` (Tasks 767, 1057),
`strength_update_routine_from_session` (Task 339), `coaching_create_starter_link`, `coaching_delete_starter_link`,
`coaching_save_starter_routine` (Task 1041).

Queries: `consent_preview_invitation` (function, records an event), `strength_list_sessions` (C-ST-12, own),
`strength_get_session` (C-ST-13, own), `strength_list_activities` (C-ST-33, own), `strength_previous_set` (C-ST-48, own), `food_daily_series` (C-FO-35, own, Task 131), `transfer_export_food` (C-TR-10, own, Task 96), `transfer_export_journal` (C-TR-18, own, Task 908), `transfer_list_imported_activities`, `transfer_list_activity_source_preferences` (Task 277), `strength_list_exercise_sessions` (C-ST-12, own, one exercise, Task 782), `strength_list_client_sessions` (C-ST-12, trainer; with `p_limit`, Task 782), `strength_client_previous_sessions` (C-CH-12 input, trainer, Task 782), `strength_get_client_session`
(C-ST-13, trainer), `food_get_client_day` (C-FO-08, trainer), `food_client_entry_times` (definer, the times it merges, Task 905), `coaching_unread_note_counts` (C-CH-13, client, G-001), `strength_recent_records` (C-ST-53, own), `coaching_session_note_counts` (C-CH-24), `strength_resume_set`, `transfer_import_candidates`
(returns `jsonb` in the C-TR-04 shape),
`platform_min_client_version`, `strength_search_exercise_catalog` (C-ST-51), `strength_get_catalog_exercise` (C-ST-52), `consent_circle_events_list`,
`consent_circle_roster`, `strength_list_routines` (C-ST-56, own), `coaching_get_starter_routine` (C-CO-30, definer, by token), `social_overview`, `social_get_group` (functions); views `consent_current_grants`, `consent_counterpart_profiles`,
`consent_my_connections`, `consent_pending_invitations`, `discovery_published_profiles`, `food_day_totals`,
`strength_calendar_days`, `strength_my_exercises`, `coaching_session_notes_view`; tables under RLS listed per contract.

Internal (schema `private`; no API role can execute them except `can_read`, D-436): `op_begin`, `op_finish`, `ok`,
`err`, `valid_zone`, `can_read`, `record_event`, `forbid_change`, `forbid_after_freeze`, `on_auth_user_created`,
`on_profile_created`, `on_profile_deleted`, `food_purge_deleted`, `strength_purge_deleted`, `coaching_purge_deleted`,
`platform_purge_receipts` (OPEN-314/OPEN-403), `delete_account` (OPEN-314); operator view `measurement_event_gaps`
(no API role).

## 4. Module public interfaces (`index.ts`)

Cross-domain imports go only through these files (ADR-022, EN-3). Model functions are pure (EN-4); data functions call
`runCommand` or the platform's query helper; `ui` exports are route modules that `src/app` mounts when the feature is
enabled in `src/app/features.ts` (ADR-015). Hooks (TanStack Query, ADR-011) stay inside each domain's `ui/`.

```ts
// src/domains/identity/index.ts           (allowed deps: none; plus src/platform, src/shared)
export type { Profile, Session, SignInError } from './model/types';
export { requestSignInCode, verifySignInCode, restoreSession, signOut, getMyProfile, updateDisplayName } from './data';
export { identityRoutes } from './ui/routes';        // F-001

// src/domains/measurement/index.ts        (deps: identity) — no ui/ (domains.md)
export type { PilotEventType } from './model/events';

// src/domains/consent/index.ts            (deps: identity, measurement)
export type { Category, GrantState, Connection, GrantVersion, PendingInvitation, InvitationPreview,
  InvitationError, IssuedInvitation, InvitationSecret, GrantChangeError } from './model/types';
export { CATEGORIES } from './model/types';           // 'workouts' | 'nutrition' constants for journal domains
export { readInvitationSecret } from './model/invitation';
export { createInvitation, reissueInvitation, cancelInvitation, previewInvitation, acceptInvitation,
  listPendingInvitations, listMyConnections, getConnection, changeGrant, getGrantHistory } from './data';
export { consentRoutes } from './ui/routes';          // F-020, F-021, F-067

// src/domains/food/index.ts               (deps: consent, measurement, identity)
export type { FoodEntry, FoodEntryInput, LabelEntryInput, EnergyOnlyInput, DayTotals, DayTotalLine, FoodError,
  EnergyUnit, Basis, PreparationState } from './model/types';
export { computePortionEnergy, validateFoodEntryInput, formatDayTotals, formatEnergy, prefillCopy } from './model';
export { saveFoodEntry, reviseFoodEntry, deleteFoodEntry, undoDeleteFoodEntry, replaceEnergyOnlyEntry,
  getFoodDay, getFoodEntry, getClientFoodDay } from './data';
export { foodRoutes, ClientFoodDayView } from './ui';  // F-014, F-017, F-032, F-033; trainer view composed by src/app

// src/domains/strength/index.ts           (deps: consent, measurement, identity)
export type { Exercise, SetInput, PerformedSet, WorkoutSession, WorkoutDraft, StrengthError, DraftError,
  ResumePrefill, RestTimer, Equipment, PlateResult, Reminder, LoadUnit, OneRepMaxEstimate, ExerciseRecords,
  ProgressPoint } from './model/types';
export { validateSet, selectResumeSet, restCountdown, computePlateBreakdown, convertLoadForDisplay,
  normalizeExerciseName, estimateOneRepMax, exerciseRecords, exerciseProgress } from './model';
export { searchExercises, createExercise, renameExercise, startWorkout, saveDraftSet, editDraftSet, deleteDraftSet,
  setDraftSessionDate,
  recoverDraft, discardDraft, finishWorkout, reviseWorkoutSession, deleteWorkoutSession, undoDeleteWorkoutSession,
  getResumePrefill, listSessions, getSession, getCalendarMonth, setRestTimer, getRestTimers, saveEquipment,
  getEquipment, saveExerciseReminder, removeExerciseReminder, undoRemoveExerciseReminder,
  getExerciseReminders } from './data';
export { strengthRoutes, SessionView } from './ui';   // SessionView is composed with coaching panels by src/app

// src/domains/coaching/index.ts           (deps: strength, food, consent, measurement, identity; F-090 composes their reads)
export type { SessionNote, SessionComment, PreparationNote, UnreadNoteCount, CoachingError } from './model/types';
export { publishSessionNote, editSessionNote, listSessionNotes, listUnreadNotes, recordNoteDisplayed, addSessionComment,
  editSessionComment, deleteSessionComment, undoDeleteSessionComment, listSessionComments, savePreparationNote,
  unpinPreparationNote, undoUnpinPreparationNote, getPreparationNote } from './data';
export { selectComparisonSets } from './model';                                        // F-090
export { SessionNotesPanel, SessionCommentsPanel, PreparationNotePanel, coachingRoutes } from './ui';  // F-022, F-069, F-068, F-090

// src/domains/transfer/index.ts           (deps: strength, consent, measurement, identity)
export type { CsvFormat, ColumnMapping, PreviewRow, ImportSummary, ExportRow, TransferError } from './model/types';
export { parseCsv, interpretRows, fingerprintRow, suggestExactMatches, buildImportPreview, formatExportCsv } from './model';
export { getImportCandidates, importWorkouts, exportWorkouts } from './data';
export { transferRoutes } from './ui';                // F-023, F-060
```

```ts
// src/platform (not a domain; imported by every domain, imports no domain — EN-1)
export { runCommand, newOperationId, checkClientVersion } from './commands';  // C-PL-01, C-PL-02, C-PL-05
export { draftStore, pendingCommands } from './device-store';  // C-PL-03, C-PL-04
export { query } from './backend';                             // typed table/view/function reads
export { t, formatDecimal, formatDate } from './i18n';         // ADR-014
export { config } from './config';                             // ADR-015
```

Model code that needs another domain's types imports them from that domain's `index.ts` as `import type` only (EN-4).
`food` and `strength` use `CATEGORIES` from consent for nothing but labels; the access check is the database's.

## 5. Acceptance-criterion coverage

Every AC id of `docs/flow-03/functional-specs.md` (167; 122 before FLOW 09) with the contracts that realize it. "Blocked" means the
contract exists and the AC cannot pass until the named open item is resolved. Parts of an AC that are pure screen text
or layout are FLOW 05 work on top of the listed contract.

| AC | Contracts | Note |
| --- | --- | --- |
| AC-F001-01 | C-ID-01, C-ID-02, C-ID-05 | Method from ADR-007 (OPEN-313 closed, `reconciliation.md` R-01) |
| AC-F001-02 | C-ID-03 | Lifetime OPEN-404 |
| AC-F001-03 | C-CO-10, C-FO-07 | |
| AC-F001-04 | C-ID-01, C-ID-02, C-CO-04, C-CO-11 | |
| AC-F002-01 | C-CO-05 | |
| AC-F002-02 | C-CO-08, C-CO-09 | |
| AC-F002-03 | C-CO-05 | |
| AC-F002-04 | C-CO-08 | |
| AC-F003-01 | C-CO-10, C-ST-12, C-ST-13, C-FO-08, C-CH-01 | |
| AC-F003-02 | C-CO-10 | D-424 |
| AC-F003-03 | C-ST-09, C-ST-10 | |
| AC-F003-04 | C-FO-06, C-FO-08 | No trainer aggregate exists |
| AC-F003-05 | C-CO-10 | |
| AC-F004-01 | C-PL-01, C-PL-04, C-ST-08 | Pending ids persisted (D-427) |
| AC-F004-02 | C-PL-01, C-ST-08 | |
| AC-F004-03 | C-PL-02, C-ST-08 | |
| AC-F004-04 | C-PL-01, C-ST-09 | |
| AC-F006-01 | C-FO-01, C-FO-07 | |
| AC-F006-02 | C-FO-01, C-FO-09 | |
| AC-F006-03 | C-FO-07, C-FO-11 | |
| AC-F007-01 | C-ST-02 | |
| AC-F007-02 | C-ST-01, C-ST-02 | |
| AC-F007-03 | C-ST-03 | |
| AC-F008-01 | C-ST-08 | |
| AC-F008-02 | C-ST-05 | Server check repeats it in C-ST-08 |
| AC-F008-03 | C-ST-07, C-ST-08 | |
| AC-F008-04 | C-ST-04 | |
| AC-F013-01 | C-ME-01, C-CH-01 | |
| AC-F013-02 | C-ME-01, C-ME-02, C-CH-04 | attrs whitelist check |
| AC-F013-03 | C-ME-01, C-CH-02 | |
| AC-F013-04 | C-ME-01, C-CO-04 | Bots cannot sign in; previews are not observable by a static host (R-12) |
| AC-F014-01 | C-FO-09 | |
| AC-F014-02 | C-FO-10 | |
| AC-F014-03 | C-FO-01, C-FO-07 | |
| AC-F014-04 | C-FO-10, C-FO-01 | |
| AC-F014-05 | C-FO-10, C-FO-01 | |
| AC-F014-06 | C-FO-01, C-FO-11 | |
| AC-F014-07 | C-FO-01, C-ME-01 | Measurement test (`elapsed_ms`) |
| AC-F017-01 | C-FO-06 | |
| AC-F017-02 | C-FO-02, C-FO-06 | |
| AC-F017-03 | C-FO-06, C-FO-11 | |
| AC-F017-04 | C-FO-06 | Civil date stored (D-307) |
| AC-F017-05 | C-FO-11 | |
| AC-F017-06 | C-FO-03, C-FO-04 | |
| AC-F017-07 | C-FO-06, C-FO-11 | |
| AC-F017-08 | C-FO-01, C-PL-01 | `Offline` refused before sending (D-345) |
| AC-F018-01 | C-ST-11 | |
| AC-F018-02 | C-ST-05, C-ST-08, C-ST-12 | |
| AC-F018-03 | C-ST-05 | |
| AC-F018-04 | C-ST-11, C-ST-24 | |
| AC-F018-05 | C-ST-11 | |
| AC-F018-06 | C-ST-09 | |
| AC-F018-07 | C-ST-08, C-ME-01 | Measurement test (`elapsed_ms`) |
| AC-F018-08 | C-ST-09 | `delete_session_instead` (D-347) |
| AC-F018-09 | C-ST-10, C-CH-03, C-CH-08 | Notes and comments follow the session (D-347) |
| AC-F019-01 | C-PL-03, C-ST-06 | |
| AC-F019-02 | C-PL-03, C-ST-06 | |
| AC-F019-03 | C-ST-12 | Drafts are never on the server |
| AC-F019-04 | C-ST-07 | |
| AC-F020-01 | C-CO-05, C-CO-07 | |
| AC-F020-02 | C-CO-04, C-ID-06 | |
| AC-F020-03 | C-CO-04, C-CO-05 | |
| AC-F020-04 | C-CO-05, C-CO-10 | |
| AC-F020-05 | C-CO-02, C-CO-04 | |
| AC-F020-06 | C-CO-02, C-CO-04 | Expiry is 7 days (OPEN-305 answered, D-462); T-088 |
| AC-F020-07 | C-CO-04, C-CO-05 | |
| AC-F020-08 | C-CO-05 | No payment input exists |
| AC-F020-09 | C-CO-04 | Scope text from the provisional rule (OPEN-304); screen text is FLOW 05 |
| AC-F021-01 | C-CO-08, C-CO-10, C-CH-01 | |
| AC-F021-02 | C-CO-08 | UI state between request and result |
| AC-F021-03 | C-CO-10, C-FO-08 | |
| AC-F021-04 | C-CO-08, C-CO-07 | |
| AC-F022-01 | C-CH-01, C-CH-03 | |
| AC-F022-02 | C-CH-01 | |
| AC-F022-03 | C-CH-01 | |
| AC-F022-04 | C-CH-03 | |
| AC-F022-05 | C-CH-01 | |
| AC-F022-06 | C-CH-02, C-CH-03 | |
| AC-F022-07 | C-CH-03, C-CO-10 | D-349 |
| AC-F023-01 | C-TR-01, C-TR-02 | |
| AC-F023-02 | C-TR-02 | |
| AC-F023-03 | C-TR-02, C-TR-05 | |
| AC-F023-04 | C-TR-02, C-TR-05 | |
| AC-F023-05 | C-TR-05, C-TR-06 | |
| AC-F023-06 | C-TR-06, C-ST-12 | |
| AC-F023-07 | C-TR-03, C-TR-04, C-TR-06 | |
| AC-F023-08 | C-TR-04, C-TR-05 | |
| AC-F023-09 | C-ST-11 | Prefill as recorded (D-346) |
| AC-F032-01 | C-FO-12 | |
| AC-F032-02 | C-FO-12, C-FO-01 | |
| AC-F032-03 | C-FO-02 | |
| AC-F032-04 | C-FO-01, C-PL-01 | |
| AC-F033-01 | C-FO-01 | |
| AC-F033-02 | C-FO-10 | |
| AC-F033-03 | C-FO-07, C-FO-11 | |
| AC-F033-04 | C-FO-05 | |
| AC-F045-01 | C-ST-14, C-ST-12 | |
| AC-F045-02 | C-ST-14 | |
| AC-F045-03 | C-ST-09, C-ST-14 | |
| AC-F045-04 | C-ST-04, C-ST-14 | |
| AC-F048-01 | C-ST-16, C-ST-17 | |
| AC-F048-02 | C-ST-15, C-ST-17 | |
| AC-F048-03 | C-ST-13, C-ST-16 | |
| AC-F048-04 | C-ST-17 | |
| AC-F048-05 | C-ST-17 | |
| AC-F051-01 | C-ST-18 | |
| AC-F051-02 | C-ST-18 | |
| AC-F051-03 | C-ST-18 | |
| AC-F051-04 | C-ST-18 | |
| AC-F051-05 | C-ST-19, C-ST-20 | |
| AC-F056-01 | C-ST-21, C-ST-22, C-ST-23 | |
| AC-F056-02 | C-ST-13, C-ST-23 | |
| AC-F056-03 | C-ST-21 | |
| AC-F060-01 | C-TR-07, C-TR-08 | |
| AC-F060-02 | C-TR-07 | |
| AC-F060-03 | C-TR-07 | |
| AC-F060-04 | C-TR-08 | **Blocked by OPEN-312** (file format vs participants' tools) |
| AC-F067-01 | C-CO-01, C-CO-06 | |
| AC-F067-02 | C-CO-06 | `validity` (D-462); T-163 |
| AC-F067-03 | C-CO-03, C-CO-06 | |
| AC-F067-04 | C-CO-06 | No "delivered" status exists |
| AC-F068-01 | C-CH-09, C-CH-11 | |
| AC-F068-02 | C-CH-11 | |
| AC-F068-03 | C-CH-10, C-CH-11 | |
| AC-F068-04 | C-CH-09, C-ME-01 | |
| AC-F068-05 | C-CH-10 | Reversible hide (D-348) |
| AC-F069-01 | C-CH-05, C-CH-06, C-CH-08 | |
| AC-F069-02 | C-CH-08 | |
| AC-F069-03 | C-CH-07, C-CH-08, C-CO-08 | |
| AC-F069-04 | C-CH-05 | |
| AC-F069-05 | C-CH-08, C-CO-07 | Audience line (D-327) |
| AC-F090-01 | C-CO-07, C-CO-12 | |
| AC-F090-02 | C-CO-10, C-CO-12, C-ST-12, C-ST-13, C-FO-08 | TV-026 |
| AC-F090-03 | C-ST-12, C-FO-08 | No aggregate contract exists for a trainer |
| AC-F090-04 | C-ST-12, C-ST-13, C-CH-12 | TV-016 |
| AC-F090-08 | C-CO-10, C-CO-12, C-ST-12 | |
| AC-F090-06 | C-CO-10, C-ST-12 | |
| AC-F090-07 | C-FO-08 | D-302 |
| AC-F091-01 | C-FO-13, C-FO-15 | D-477 |
| AC-F091-02 | C-FO-14, C-FO-15 | |
| AC-F091-03 | C-FO-13, C-FO-16 | QG-15 |
| AC-F091-04 | C-FO-13 | BR-019 |
| AC-F091-05 | C-FO-15 | Owner-only, D-477 |
| AC-F092-01 | C-FO-17, C-FO-20 | D-478 |
| AC-F092-02 | C-FO-17 | |
| AC-F092-03 | C-FO-18, C-FO-21 | QG-15 |
| AC-F092-04 | C-FO-19 | BR-020 |
| AC-F092-05 | C-FO-20 | Owner-only, D-478 |
| AC-F093-01 | C-FO-22, C-FO-24 | ADR-026 |
| AC-F093-02 | C-FO-22 | ADR-026 |
| AC-F093-03 | C-FO-22 | ADR-026 |
| AC-F093-04 | C-FO-27 | ADR-026 |
| AC-F093-05 | C-FO-26 | ADR-026 |
| AC-F093-06 | C-FO-23, C-FO-24 | ADR-026 |
| AC-F093-07 | C-FO-23, C-FO-24 | ADR-026 |
| AC-F093-08 | C-FO-24, C-FO-25 | ADR-026 |
| AC-F094-01 | C-FO-01, C-FO-28 | ADR-026 |
| AC-F094-02 | C-FO-01, C-FO-06 | ADR-026 |
| AC-F094-03 | C-FO-01, C-FO-10 | ADR-026 |
| AC-F094-04 | C-FO-28 | ADR-026 |
| AC-F094-05 | C-FO-02 | ADR-026 |
| AC-F094-06 | C-FO-08 | ADR-026 |
| AC-F095-01 | C-FO-29, C-FO-30 | D-484 |
| AC-F095-02 | C-FO-29 | D-484 |
| AC-F095-03 | C-FO-29 | D-484 |
| AC-F095-04 | C-FO-31 | D-484 |
| AC-F095-05 | C-FO-28, C-FO-31 | D-484 |
| AC-F095-06 | C-FO-30 | D-484 |
| AC-F098-01 | C-ID-13, C-PL-06 | Default layout of the client home |
| AC-F098-02 | C-PL-06 | Edit mode is screen work on top |
| AC-F098-03 | C-PL-06 | Announcements are screen work |
| AC-F098-04 | C-PL-06, C-ID-14 | BR-050 |
| AC-F098-05 | C-PL-06 | `reconcileLayout` |
| AC-F098-06 | — | Screen work: per-widget error boundary |
| AC-F098-07 | C-ID-13, C-ID-14 |  |
| AC-F098-08 | C-ID-14 | `stale_revision` with the current record |
| AC-F098-09 | C-PL-06 | Fixed widgets |
| AC-F098-10 | C-ID-13, C-ID-14 | BR-051 |
| AC-F098-11 | C-CO-06, C-CO-07 | Link shown from existing reads |
| AC-F098-12 | C-PL-06, C-CO-10 | Denied read through `can_read` |
| AC-F098-13 | C-PL-06, C-ID-14 | BR-050 |

### Uncovered acceptance criteria

None: all 137 ACs map to at least one contract. One is covered but cannot pass until an open item is resolved
(AC-F060-04: OPEN-312; AC-F020-06 and AC-F067-02 were blocked by OPEN-305, answered 2026-12-14, D-462). Two are measurement tests rather than pass/fail behaviour
(AC-F014-07, AC-F018-07), as FLOW 03 recorded.

- 2027-01-02 (Task 452): `food_apply_plan_template` puts the dinner and the snack of a four-meal template into the starting slots Cină and Gustări (migration 20270102540000).
- 2027-01-01 (Task 1057): `food_apply_plan_template` takes an optional `replaceRevision`: with the current week plan's revision it replaces that plan, locked items included (migration 20270101180000).
