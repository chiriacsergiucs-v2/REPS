# S1 fragments for the parent

## planning/tasks.json (status / evidence)
- 447: built. Model `packages/domain-food/src/model/plan-day.ts`, adapter `.../data/plan-days.ts`; new unit tests not written (D-729). Not typechecked here.
- 448: built. SCR-146, RT-110 `/jurnal/lista`, behind F-109 (Epic 159 has no feature id). No find-it test. Acceptance (4) 320 px/both themes not looked at.
- 349: built. SCR-147, RT-111 `/cont/calculator-corporal`, behind F-141 (Epic 120 has no feature id). No find-it test. Task 348 acceptance (2) (owner test vectors) still open.

## planning/test-gaps.md
- Task 447: plan-day model (togglePlanDayItem, validatePlanDayLabel) and foodPlanDays adapter have no unit tests.
- Task 448: no find-it test (roles, reload, offline refusal, 320 px).
- Task 349: no find-it test; parseBodyStatsForm has no unit test.

## contracts.md / data-model.md / api_surface.sql / data_paths.json
- No change needed: C-FO-112, C-FO-113 and the tables are already listed (Task 446). No migration.
