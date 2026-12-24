# ADR-034: Planning, recipes and schedule: no new domain, the shared Plan entity in food, the training schedule in strength, device items in identity and platform

- Status: Accepted (owner, 2026-12-19, answers to Questions 70, 72, 73, 74, 75, 77 and 84 and to the three placement questions below). Partly built: the food catalogue, library, personal food, recipe, meal slot and meal plan tables and the strength schedule tables exist; the `food → strength` read of decision 5 is not added.
- Date: 2026-12-19 · Stage: decision record; change class C4 (a boundary and an edge decision, no table and no code)
- Evidence: `docs/research/reps-implementation-plan.md` ED-01, ED-03, ED-04, ED-05; `docs/flow-04/domains.md` (Domain table, _Notes on the edges_, _V1 TypeScript edges_); ADR-009, ADR-010, ADR-022.

## Why

The owner chose to add 26 epics to the release (`docs/goal-progress.md`, _Epic scope pass_). Question 70 (b) asks that
the set of new domains and their edges is decided once, in one ADR, before the first of them is built. Question 74 (b)
says one ADR per area covers that area's additive tables, and later entries cite it. This is that ADR for the areas
food planning, recipes, the training schedule and device-side items.

## Decisions

1. **No new domain.** The domain table (`domains.md` rows 72-80) is unchanged. A "planning" domain was considered and
   not chosen.
2. **The shared Plan entity lives in `food`** (Question 73 b). One Plan entity with a `source` of self, generator or
   trainer; `meal_slot`, `Recipe`, the meal plan, the plan entry and the plan author are food tables. Recipes and the
   library (Epics 99, 149 to 164) are food tables too.
3. **Trainer plans reach food through consent-gated reads.** A trainer plan is a food row with source `trainer`; its
   write and read go through the existing consent predicate (ADR-009). Coaching composes it through food's `index.ts`
   (the `coaching → food` edge already exists, `domains.md` _Notes on the edges_). Coaching owns no plan table.
4. **The training schedule lives in `strength`** (Epics 130 and 131): day type (hard, easy, rest), in-week moves and
   overrides, and the top-up trigger. The training-aware plan (Epic 154) reads it.
5. **One new domain edge: `food → strength`** (read of the schedule). The edge is recorded now in `domains.md` (Allowed
   column and graph), because the feature register already has food features that depend on strength features and the
   resolver checks that. The code edges are not added now. By the ADR-022 rule the change that first needs the read adds,
   in the same pull request, the EN-7 matrix constant
   (`tests/architecture/rules.ts`) and the EN-8 data row. Strength still imports no other domain.
6. **Shared reference data** (Question 72 a): the catalogue (foods, library recipes) is a food-owned table readable by
   every signed-in user, with no client write policy, loaded by a server-side bulk import.
7. **Device items live in `identity and platform`** (Epics 132, 186, 188; Question 84 c): the accent colour, a cached
   summary and wizard state are device-only settings and caches. Each added field is a device-store schema change
   (ADR-010, store version 1) and is decided in the change that adds it. ADR-010's rule that only the workout draft is
   device-durable otherwise stays. Offline finishing (Task 246) is not covered here.
8. **Files** (Question 75 b): images such as the weekly summary picture stay on the device and never reach the server;
   no bucket, policy or delete cascade is created.
9. **Outside origins** (Question 77 a): the client never contacts a provider. A provider is reached only by a server
   function, so EN-5 and the content-security-policy do not change.
10. **Additive tables** (Question 74 b): the tables of this area are covered by this ADR. A later entry that adds a
    table or column here cites ADR-034 instead of writing its own ADR, unless it changes one of decisions 1 to 9.

## Not in this change

- No table, command, migration, screen or feature row. Each epic still needs its feature row and C5 scope change.
- The native shell (Question 83) is open; Epics 129, 132 (watch) and 186 (widget) depend on it.
- Skipped epics (117, 129, 161, 162, 163, 165, 166, 169, 172, 182, 190, 192, 196, 197) are not decided here.

## Consequences

- Food grows: catalogue, personal foods, recipes, plans, meal slots and the library all sit in one domain. If the
  domain becomes too large, splitting it is a new ADR and a change to the domain table (owner only).
- Strength gains one inbound edge. EN-1, EN-2 and EN-7 keep passing until the first change that uses it.

## Revision 2026-12-20 (owner decisions G13a, G13b, G13c; goal unblock-v1)

ADR-034 is Accepted and not yet built, so it takes a dated revision (D-703, `docs/flow-07/change-management.md`). Status and the decisions 1 to
10 above are unchanged; the revision states three points the tasks needed.

- **The schedule is owner-only (G13a, Task 155).** The training schedule of decision 4 is read and written by its owner
  only. A coaching edit of a client's schedule (a trainer moves a session) is a later entry with its own ADR and its own
  authorization decision. Task 155 is closed by citation of decisions 4, 5 and 10 and this revision; the table names are
  set by Task 156.
- **The client plan draft is online-first (G13b, Task 168).** Decision 2 is confirmed: one shared Plan entity in `food`,
  with a source of self, generator or trainer. A plan draft is saved as a row of that entity through an online-first
  command; it is not device-durable (ADR-010 keeps only the workout draft on the device). Task 168 is closed by citation.
- **The specialist plan export (G13c, Task 188).** The export is the browser's print-to-PDF and a CSV file (Question 16
  base format), composed in `src/app` from food's `index.ts` read; no new domain edge, no new dependency and no built
  PDF or Word file; email delivery stays out of the first slice. Epic 172 is selected (F-133, 2026-12-20), so the
  skipped-epics line above no longer lists it as undecided. Not stated: an assignment type (a plan sent to a client) and
  whether Task 189's coaching plan tables are still wanted, since decision 3 says coaching owns no plan table. Both are
  open for the owner.
