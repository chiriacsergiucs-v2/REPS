<!-- Fragment for contracts.md: commands of Task 1020 (coaching plans). -->
- `coaching_save_plan(operationId, {planId?, baseRevision?, name, content:{exercises:[{name, sets, reps, loadKg?}], note?}})`
  → Plan `{id, name, revision, version, content}`; errors `invalid` (name, exercises, sets, reps, loadKg, note),
  `not_found`, `stale_revision`.
- `coaching_delete_plan(operationId, planId)` → `{planId}`; removes versions and assignments.
- `coaching_assign_plan(operationId, planId, clientId, dueDate)` → Assignment; `not_found` without an accepted
  relationship; `invalid` (dueDate).
- `coaching_unassign_plan(operationId, assignmentId)` → `{assignmentId}`.
- No health-consent gate (ADR-044: coaching reads are open; ADR-028 gates journal writes only).
