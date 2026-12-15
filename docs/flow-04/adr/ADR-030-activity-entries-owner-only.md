# ADR-030: Activity entries: an owner-only strength table and a calorie-burn estimate in two forms

- Status: Accepted (owner, 2026-12-15: scope in the MVP milestone and Question 93 answered in the owner's bulk MVP
  answers; this record is Task 83)
- Date: 2026-12-15 · Stage: Epic 127 Exercise, steps and activity logging (PF-034); this ADR is class C4

## Scope decision

- Decided by: the owner (repository owner, in the Claude Code session), 2026-12-15.
- What: manual activity and steps entries are in scope for the MVP milestone. The owner placed Epic 127 and its tasks
  (Tasks 83 to 89, was PT-008 to PT-014) in milestone `mvp` and picked every ready MVP task as the run target
  (`goals/run.md` › Target). Steps and general activity have no row in `docs/flow-02/feature-register.md`; F-061
  Import cardio session summaries from Android stays not selected and imported cardio stays in transfer.
- `docs/flow-10/selection.json` is not changed by this record; it is changed only by the owner at approval.

## Problem

A client wants to log activities and steps by hand, beside food and lifting, and to see an estimate of the calories an
activity burned. This adds a table, three commands, a read and an `ActivityEntry` type to the contracts (operating
model §7.2 item 1), so it needs an ADR. Three choices are open: where the entries live, whether a trainer may read
them, and how the calorie estimate is computed.

## Constraints

- Authorization is decided in the database (ADR-009, QG-13); the client never decides who reads what.
- Commands are idempotent with an operation id and a base revision (ADR-006, ADR-010, BR-019); errors are typed values
  and nothing is clamped (ADR-012, QG-15). Dates follow ADR-013.
- Migrations are forward-only and additive (QG-10).
- One ADR per area; later entries cite it (Question 53 and Question 65, owner answers 2026-12-15).
- A new data kind is owner-only with no trainer path (Question 58 and Question 67, owner answers 2026-12-15, PA-010 and
  PA-020 option b).
- Imported cardio stays outside the strength-session denominator, and the calendar counts confirmed sessions only
  (`domains.md` transfer row, BR-042): activity rows stay apart from workout sessions.
- A domain fact is never invented (CLAUDE.md Facts): the burn formula is the owner's source (Question 93).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. A new owner-only table `strength_activity_entries` in the strength domain | Follows the ADR-025 pattern; no authorization change; stays apart from sessions and their counts | A new table, commands and SQL tests |
| B. Store activities as workout sessions with a special exercise | No new table | Breaks the session and calendar counts (BR-042), the trainer workouts read and the records models (ADR-029) |
| C. A new domain `activity` | Clean separation | A new domain, boundary rules and EN checks for one table; `domains.md` would change |
| D. Option A with a trainer read through the workouts category | A trainer sees activity | An authorization change (§7.2 item 1); the owner chose owner-only (Question 67) |

## Decision

1. **Option A, owner-only.** The table and its commands follow the ADR-025 pattern (owner-only row-level security,
   receipt-backed commands, base revisions, soft delete), applied to the strength domain:
   - Table `strength_activity_entries`: `client_id`, `id`, `activity_date` (civil date, ADR-013), `kind`,
     `duration_seconds`, `distance_m`, `steps`, `note`, `revision`, `deleted_at`. Owner select policy; no client write
     policy; constraints refuse negative duration, distance and steps; an index on the owner column and date.
   - Commands (`security definer`, operation id, base revision as in `strength_revise_session`):
     `strength_log_activity`, `strength_revise_activity`, `strength_set_activity_deleted`.
   - Read: `strength_list_activities(p_from date, p_to date)` under row-level security, owner only.
   - Model type: `ActivityEntry` in `src/domains/strength/model` with pure validators returning typed errors.
   - Contract rows are added to `contracts.md` §2.5 by the tasks that build them (Task 84, was PT-009; Task 86, was
     PT-011), each citing this ADR.
2. **Trainer read: owner-only.** No trainer path and no new consent category (Question 67, PA-020 option b). A later
   trainer read is an authorization change and a new ADR (ADR-009).
3. **Calorie-burn estimate: both forms (Question 93, owner answer 2026-12-15).** The MET values come from the 2024
   Adult Compendium of Physical Activities (Herrmann SD, Willis EA, Ainsworth BE, et al., J Sport Health Sci
   2024;13(1):6-12; pacompendium.com; free for commercial use, values used unchanged and cited).
   - When the client has age, sex and height set: the Compendium's corrected METs.
   - Otherwise: the standard estimate MET × weight (kg) × hours (1 MET = 1 kcal/kg/hour), labelled as an estimate,
     with an information note that a more accurate calculation is possible when those values are set and a link to
     the profile page where they can be filled in. It is a note and a link, never a prompt or a blocking question.
   - The estimate is derived on read and never stored, like ADR-029.
   - Age, sex and height are optional profile fields (Legal 48: warning acknowledged, never a blocker).
4. **Not in this ADR's tasks.** Tasks 84 to 89 build the table, tests, model, adapter and screen without the burn
   estimate (their sources say "no burn estimate"); the estimate and the optional profile fields are a later task. The
   items listed under Open below are owner facts the estimate task needs and are not designed here.

## Open items (not designed)

- Closed (owner, 2026-12-15): the body weight is an optional profile field next to age, sex and height. Without a
  weight no kcal is shown, only a link to the profile page (no prompt). Legal 48 covers the field (warning only).
- OPEN: the corrected-MET equation and its inputs are taken verbatim from the cited Compendium paper when the estimate
  is built; nothing is derived here.
- OPEN: the mapping from an activity `kind` to a Compendium activity code and MET value (which kinds the app offers).

## Rationale

Matches the owner's answers (Questions 53, 58, 65, 67, 93) and the existing owner-only strength tables
(`strength_rest_timers`, `strength_equipment`). Keeping activity apart from sessions keeps BR-042, the trainer
workouts read and ADR-029 unchanged.

## Consequences

- No migration in this ADR. Task 84 adds the migration and command names; Task 85 the SQL tests (deferred by D-729
  until the owner's catch-up); Tasks 86 to 89 the model, adapter and screen.
- `domains.md` is unchanged: `ActivityEntry` joins the strength domain's entities when Task 86 builds it.
- A trainer read, a device sync (PF-036) or imported cardio (F-061) needs its own decision.

## Risks

- A burn estimate read as a medical figure: it is labelled an estimate and cites its source.
- Optional profile fields are personal data: Legal 48 tracks the purpose, notice wording and consent scope.

## Reversibility

High: forward migrations revoke the functions; the table stays (data-model §6.3). The estimate is computed on read and
can be removed without a migration.

## Verification

Task 85 (was PT-010) SQL tests: owner-only reads, idempotent retry, stale revision, constraint vectors, soft delete.
`pnpm docs:check` and `pnpm check:ids` pass for this record.

## Dependencies

ADR-006, ADR-009, ADR-010, ADR-012, ADR-013, ADR-025, ADR-029. Owner answers: Questions 53, 58, 65, 67, 93. Legal 48.

## Status log

- 2026-12-15: written and accepted from the owner's recorded answers (Task 83).
- 2026-12-15: body-weight open item closed by the owner (optional profile field; no kcal without it).
