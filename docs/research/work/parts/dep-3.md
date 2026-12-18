# Dependencies, conflicts and ADR marks for PF-097 to PF-143 (step S22, part 3)

Part file of step S22 of `goals/reps-feature-plan.md` for the 47 entries PF-097 to PF-143. Proposals only: no conflict
is resolved here and no entry is changed; the owner decides. A statement not traced to a repo file read in this
session carries [VERIFY]. Sources read: CLAUDE.md, the feature register, domains.md, the ADR files, quality-gates.md,
operating-model.md section 7.2 and work-packages.json. 7.2 means that section; its items are numbered 1 to 7.

#### PF-097 Report a missing or wrong catalog product from a failed scan

- Dependencies: PF-003 (the scan whose not-found or wrong result it handles; F-027 and F-035 both depend on F-015,
  register lines 37 and 45), PF-001 (reuses food_search_catalog), PF-002 (the food entry that receives the picked
  product). Register: F-027 depends on F-015; F-035 depends on F-015; F-015 depends on F-005, F-014, F-013 (line 25);
  F-005 is blocked (line 15). Prerequisites: OPEN-322 (food catalog provider and its rights, owner), a new migration
  for the report tables and a storage bucket (none in the snapshot).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-021 Files: "no private files in V1; if added,
  permission-checked delivery and stripped location metadata", and the package photos are private files (ADR-021 is
  Proposed, not accepted). Authorization (CLAUDE.md; QG-13): the reviewer read is "an operator path that is not
  designed", so no database decision exists for it yet. Facts: who reviews and how a correction reaches the provider
  is unknown and must become an OPEN item.
- Needs ADR: yes. Triggers (7.2 item 1): a new storage surface and the reviewer authorization path. Owner item: yes,
  OPEN-322 and the reviewer and provider correction process named by F-035.

#### PF-098 Breastfeeding calorie setting

- Dependencies: PF-026 (the goals setting it extends and the command food_set_goal), PF-063 (allergy data handled the
  same owner-only way), PF-002 (the food journal day that the target applies to). Register: none, the entry has no
  register row. Prerequisites: OD-5 (legal basis, including whether journal data is health data), an OPEN item for the
  adjustment rule (no existing id found), a migration adding the column to goals that the snapshot lacks.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Facts (CLAUDE.md Facts; 7.2 item 4): how much a
  target changes for breastfeeding is a nutrition fact; the first version avoids it by applying no adjustment.
  Authorization (ADR-009, QG-13): resources are the categories nutrition and workouts (the check constraint in the
  consent migration allows only those two), so a trainer read of a life-stage setting would be a third category.
- Needs ADR: no for the owner-only first version; yes if a trainer may read it (7.2 item 1, authorization: a new
  category in the grant model of ADR-009). Owner item: yes, OD-5 and the source of the adjustment rule.

#### PF-099 Pilot measurement event log

- Dependencies: The journal commands of every domain write the events, so PF-002 and PF-034 (food and workout saves)
  are the sources; PF-100 (session finished event) and PF-105 (invitation events) feed it. Register: F-013 depends on
  F-001 (line 23); F-006, F-008, F-015 and F-020 depend on F-013. Prerequisites: WP-075 (event-write failure
  behaviour), WP-092 (pilot readiness, blocked by OD-5, OPEN-304, OPEN-312, OPEN-316, OPEN-321), OPEN-316 (pilot
  metric definitions) and OPEN-321 (pilot time zone and roster freeze).
- Conflicts: ADR-016 Decision: events are written in the command transaction, and UI-only timings are "not by in-app
  tracking"; a client call to record events would collide with that and with the one network door (EN-5, QG-08), which
  the entry avoids. Authorization (ADR-007 "no capability", QG-13): an operator screen in the client needs a way to be
  an operator, and the read functions are operator-only [VERIFY how that role is held]. Showing events to a client or
  trainer is a new read audience (QG-13, QG-05).
- Needs ADR: no for event recording through existing functions; yes if the operator screen or a client or trainer view
  needs a client-reachable role (7.2 item 1, authorization). Owner item: yes, the blockers on WP-092 (OD-5, OPEN-304,
  OPEN-312, OPEN-316, OPEN-321).

#### PF-100 Workout draft recovery

- Dependencies: PF-034 (workout logging whose sets the draft holds; F-019 depends on F-018, register line 29), PF-109
  (operation id and pending commands used by the finish command), PF-125 (the offline finish that would build on the
  draft). Register: F-018 depends on F-008, F-007, F-004 (line 28). Prerequisites: WP-043 (workout draft recovery,
  Partially done in the snapshot), WP-041 (session and set model with idempotent finish); OPEN-320 (whether
  interrupted entries are recovered) and OPEN-308 (multiple active editors) are open in the decisions list.
- Conflicts: no conflict found. The device-durable draft is what ADR-010 Decision allows ("same-device durable workout
  draft"); the clauses "Not built: offline finishing (F-059) and cross-device draft recovery" bind any extension,
  which the entry already flags. No scope, secret, network, log or Romanian-text collision: the draft stays on the
  device.
- Needs ADR: no for the same-device draft; yes if the draft follows the person across devices or its stored shape
  changes (7.2 item 1, device store schema; ADR-010). Owner item: no.

#### PF-101 Sheets CSV import

- Dependencies: PF-034 (exercise names and sessions the import writes; the V1 TypeScript edge is transfer to
  strength), PF-049 (the export, F-060, is the reverse file path), PF-120 (undo of a batch, separate row F-053),
  PF-104 (the barbell reconstruction helper is related). Register: F-023 depends on F-018 (line 33). Prerequisites:
  WP-060, WP-063, WP-064 (Partially done in the snapshot), OPEN-306 (barbell load components in import), OPEN-310 and
  OPEN-311 (exercise suggestions and source formats).
- Conflicts: ADR-010 Revision: "only the workout draft is device-durable"; keeping the wizard state across a reload
  (the ledger row the entry names) would store file content on the device outside that clause. Facts (7.2 item 4):
  whether a load column is a total or plates per side is a load convention left to the owner (OPEN-306). Otherwise
  parsing stays on the device with commit through SQL under row-level security (QG-13), so no network, secret or log
  collision.
- Needs ADR: no for the remaining screens; yes for persisting the wizard state (7.2 item 1, device store schema;
  ADR-010). Owner item: yes, OPEN-306 for the total or plates-per-side choice.

#### PF-102 Completed workout calendar

- Dependencies: PF-034 (the sessions shown on the grid; F-045 depends on F-018, register line 55). Register: F-018
  depends on F-008, F-007, F-004. Prerequisites: WP-044 (completed workout calendar, Partially done in the snapshot);
  ADR-013 journal dates (sessions use the same civil date fields); no OPEN item or owner decision found.
- Conflicts: no conflict found. Checked: reads are the owner's own through the existing SQL view (QG-13), dates use
  ro-RO (QG-07, ADR-014), no new origin, no migration, no offline behaviour.
- Needs ADR: no. No trigger from 7.2 item 1 or ADR-022 applies (existing view, existing screen). Owner item: no.

#### PF-103 Set-triggered rest timer

- Dependencies: PF-034 (the set completion that starts the timer; F-048 depends on F-018, register line 58); PF-092
  (Reminders, maps F-009) only for the optional end-of-rest notification. Register: F-018 depends on F-008, F-007,
  F-004. Prerequisites: WP-046 (set-triggered rest timer, Partially done in the snapshot); the existing rest timers
  table and function.
- Conflicts: ADR-002 Decision: "web push only as an opt-in for installed apps; no feature may depend on push". The
  sound or notification at rest end needs web push, a server secret (CLAUDE.md Secrets, QG-12) and a push-service
  origin (CLAUDE.md Network, QG-08, EN-5); the entry leaves it out of the first version. Background timers are a
  platform fact the entry marks [VERIFY]. No other collision.
- Needs ADR: no for the first version; yes for the end-of-rest notification (7.2 item 1, network boundary and new
  origin; ADR-002). Owner item: yes for that part (a push credential, 7.2 item 3).

#### PF-104 Plate breakdown for a target load

- Dependencies: PF-034 (the load and set entities; F-051 depends on F-008, register line 61), PF-101
  (reconstructBarbellTotal is related but separate), PF-119 (equipment profiles by location, separate row F-052, share
  the equipment table). Register: F-008 depends on F-001, F-004, F-007, F-003, F-013. Prerequisites: WP-047 (plate
  breakdown, Partially done in the snapshot); OPEN-306 (barbell load components).
- Conflicts: no conflict found. The infeasible result is a typed value (QG-15, ADR-012). Facts (7.2 item 4): bar mass
  and collar convention are load conventions; the entry makes the person confirm them and sets no default, which is
  what keeps it clear of the Facts rule.
- Needs ADR: no. No trigger applies while the bar and plates stay person-confirmed and the existing equipment table is
  used. Owner item: only if a default bar or collar value is ever proposed (OPEN-306).

#### PF-105 Pending coaching invitations

- Dependencies: PF-076 (specialist collaboration, maps F-020; the invitation it lists), PF-108 (the read rule), PF-127
  (a closed connection needs a new invitation). Register: F-067 depends on F-020 (line 77); F-020 depends on F-002,
  F-001, F-003, F-013. Prerequisites: WP-053 (invitation expiry, blocked by OPEN-305), OPEN-305 (invitation expiry,
  owner), OPEN-324 (recording a declined invitation).
- Conflicts: no conflict found for the pending-only first version. Facts (7.2 item 4): the expiry length is unknown
  and is OPEN-305, so showing expired state before the owner decides would invent it. Authorization: the list is
  visible to the issuing trainer only, decided in SQL (QG-13).
- Needs ADR: no. Owner item: yes, OPEN-305 for the expiry part (7.2 item 3).

#### PF-106 Pinned trainer preparation note

- Dependencies: PF-076 (maps F-020 and F-022; the trainer side of a pair), PF-108 (the client must never read the
  note), PF-107 (the same coaching panel area of the session screen). Register: F-068 depends on F-020 (line 78).
  Prerequisites: WP-056 (pinned preparation note, Partially done in the snapshot); OPEN-401 (upper bound on note text,
  no bound yet).
- Conflicts: no conflict found. Checked: the note text never goes to logs (QG-05); the client read is denied in SQL
  (QG-13); the length bound, when set, is a forward-only migration (QG-10).
- Needs ADR: no. Owner item: yes, OPEN-401 for the length bound.

#### PF-107 Client comments on workout sessions

- Dependencies: PF-034 (the completed workout the comment belongs to) and PF-076 (maps F-021, the workout grant it
  follows), PF-106 (shares the coaching slot of the session screen), PF-108 (read rule). Register: F-069 depends on
  F-018, F-021 (line 79); F-021 depends on F-002, F-003, F-020. Prerequisites: WP-057 (client comments, Partially done
  in the snapshot); OPEN-401 (text bound), OPEN-323 (private per-comment option), OPEN-304 (history depth of a grant,
  which lists F-069).
- Conflicts: no conflict found. Checked: reads go through the workout-category predicate (ADR-009, QG-13); comment
  text stays out of logs (QG-05); the panel is composed in src/app, which the domain notes allow, so no forbidden
  import.
- Needs ADR: no. Owner item: yes, OPEN-401, OPEN-323 and OPEN-304.

#### PF-108 Server-side authorization on every protected request

- Dependencies: Every entry with a trainer or cross-person read needs it: PF-076 (specialist read) and PF-097 (report
  reads) are named in its text, and PF-105, PF-106, PF-107, PF-115, PF-126, PF-127 and PF-134 rest on it. Register:
  F-003 depends on F-001, F-002 (line 13); F-002 depends on F-001. Prerequisites: none beyond the existing SQL
  (row-level security, the can_read function) and the SQL tests run in CI (QG-13).
- Conflicts: no conflict found: the entry is the rule itself (CLAUDE.md Authorization, ADR-009, QG-13). Boundary: a
  new consent category would collide with the two-category grant model, since the consent migration constrains
  category to workouts and nutrition (ADR-009 Resources).
- Needs ADR: no for the rule as it stands; yes for any new consent category (7.2 item 1, authorization). Owner item:
  no.

#### PF-109 Journal persistence and save confirmation

- Dependencies: PF-100 (draft finish uses the same operation id), PF-099 (events are written in the command
  transaction), PF-002 and PF-034 (the food and workout saves that use the runner). Register: F-004 depends on F-001
  (line 14); F-006, F-008, F-014, F-018 depend on F-004. Prerequisites: WP-041 (session model with idempotent finish,
  Partially done); ADR-010 and ADR-006 (operation ids).
- Conflicts: ADR-010 Revision: "A food save with no connection is refused and stores nothing on the device; only the
  workout draft is device-durable" (pending commands are persisted, per its D-427 note); moving the pending save out
  of the mounted form must stay inside that pattern. Offline rule (CLAUDE.md Offline): no offline finishing, which the
  entry keeps. No other collision found.
- Needs ADR: no for the work described; yes if the fix changes the device store schema (7.2 item 1) [VERIFY whether
  the persisted pendingCommands store already covers the open ledger row]. Owner item: no.

#### PF-110 OCR of the nutrition table

- Dependencies: PF-003 (camera handling is shared), PF-002 (fills the manual label form of F-014), PF-097 (the
  failed-scan fallback is its natural entry point [VERIFY]). Register: F-016 depends on F-014 (line 26); F-014 depends
  on F-001, F-006, F-004. Prerequisites: an OCR engine and its cost (owner, no OPEN id found); the register places OCR
  behind measuring catalog misses (register line 305).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Network (CLAUDE.md Network; QG-08, ADR-016, EN-5): a
  server OCR engine is a new origin with personal data in transit, and a device engine is a new dependency that must
  state purpose, licence and telemetry (QG-08). Facts: which engine and whether the image leaves the device is not
  recorded. Logs (QG-05): image text and codes must not be logged.
- Needs ADR: yes if the engine runs on a server (7.2 item 1, network boundary and new origin); no for a device-side
  engine beyond the dependency check. Owner item: yes, engine choice and cost (7.2 item 3).

#### PF-111 Planned vs performed

- Dependencies: PF-079 (names the plan tables), PF-057 and PF-070 (map F-011, trainer-authored plans), PF-076 (maps
  F-022 and the trainer read), PF-034 (the performed session). Register: F-024 depends on F-011, F-022 (line 34);
  F-011 depends on F-002, F-008; F-022 depends on F-018, F-021, F-090. Prerequisites: the plan entities of F-011,
  which the snapshot lacks (a migration).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Boundary: coaching may import strength and consent
  (domains.md allowed list), so the comparison itself fits; the plan tables are new model types. Authorization: the
  read is under the workout grant (QG-13).
- Needs ADR: no of its own; it inherits the ADR the plan entities need (7.2 item 1, new model or contract types).
  Owner item: no.

#### PF-112 Manual code for a personal food

- Dependencies: PF-004 (personal food screen; maps F-012), PF-003 (the scan path looks in own foods first), PF-001
  (the catalog fallback). Register: F-028 depends on F-012 (line 38); F-012 depends on F-006; F-015 behind PF-003 is
  blocked. Prerequisites: an additive migration for the code column; OPEN-322 only for the scan path.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Typed errors (QG-15): an invalid code is a typed
  error, as the entry says. No facts issue: the check-digit rule is a validation of the code format [VERIFY the exact
  formats accepted].
- Needs ADR: no. The column is additive and no boundary is crossed. Owner item: no (OPEN-322 only if the scan path is
  built).

#### PF-113 Save a measured household serving for one food

- Dependencies: PF-004 (personal food screen; maps F-012), PF-002 (energy per 100 g in the day totals). Register:
  F-030 depends on F-012 (line 40); F-012 depends on F-006. Prerequisites: an additive migration (table
  food_personal_servings); the conversion rule needs an OPEN item (no existing id found).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Facts (CLAUDE.md Facts; 7.2 item 4): a
  volume-to-weight conversion needs a density, which is a nutrition fact that must not be invented; the entry stores
  only a person-weighed serving, which avoids it.
- Needs ADR: no. Owner item: yes if a density or conversion rule is wanted (an OPEN item for the source).

#### PF-114 Scheduled food suggestions

- Dependencies: PF-002 (the day view and totals the suggestion card sits on; F-031 depends on F-017, register line
  41), PF-014 (copy and quick add maps F-032, an alternative entry path), PF-004 (routine templates resemble personal
  foods). Register: F-017 depends on F-014. Prerequisites: two additive tables; ADR-013 civil dates for the weekday
  rule.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Offline (CLAUDE.md Offline; ADR-010): confirm and
  skip are online commands with operation ids, so no collision. Delivery is an in-app prompt, so no notification
  origin.
- Needs ADR: no. Owner item: no.

#### PF-115 Mark a food journal day as reviewed

- Dependencies: PF-002 (the food day it marks; F-039 depends on F-017, register line 49), PF-076 (maps F-021 and
  F-090: the coach reads the mark under nutrition sharing), PF-108 (read rule). Register: F-017 depends on F-014.
  Prerequisites: OPEN-303 (client-confirmed day completeness).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Authorization (QG-13): the mark is read by another
  person, so the can_read predicate must decide it, as the entry says. ADR-009 Derived data: "no cached trainer
  aggregate exists in V1"; the mark compares revisions at read time, which keeps it a client status and not a stored
  aggregate.
- Needs ADR: no. Owner item: yes, OPEN-303 for what counts as complete.

#### PF-116 Superset grouping

- Dependencies: PF-034 (sets and sessions; F-046 depends on F-018, register line 56), PF-117 and PF-118 (the same set
  row), PF-100 (the device draft gains the field). Register: F-018 depends on F-008, F-007, F-004. Prerequisites: an
  additive migration (group_id) and a change to the draft record of ADR-010.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-010 Draft store: the draft record gains a field,
  which is a device store schema change.
- Needs ADR: yes. Trigger (7.2 item 1): device store schema (the draft record). Owner item: no.

#### PF-117 Mark a set as warm-up

- Dependencies: PF-034 (sets), PF-116 and PF-118 (same set row), PF-123 (previous-set references are affected), PF-100
  (the device draft stores the flag). Register: F-049 depends on F-018 (line 59). Prerequisites: an additive migration
  (is_warmup); whether totals exclude warm-ups is open (no OPEN id found).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-010 Draft store: "the device draft stores it too"
  changes the draft record. Facts (7.2 item 4): the default for totals is not recorded, so it must become an OPEN item
  and not a default.
- Needs ADR: yes. Trigger (7.2 item 1): device store schema (the draft record). Owner item: yes, the totals rule as an
  OPEN item.

#### PF-118 Record perceived effort on a set

- Dependencies: PF-034 (sets), PF-116 and PF-117 (same set row), PF-076 (the trainer session view reads it under the
  workout grant). Register: F-050 depends on F-018 (line 60). Prerequisites: an additive migration (effort); the scale
  choice (owner, no OPEN id found).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Facts (7.2 item 4): the effort scale is not recorded
  and must come from the owner; the entry does not default it. Typed errors (QG-15): out-of-range input is a typed
  value, not clamped. If the draft carries the value, ADR-010 Draft store applies [VERIFY].
- Needs ADR: no for the server column; yes if the draft record carries it (7.2 item 1, device store schema). Owner
  item: yes, the scale.

#### PF-119 Equipment profiles by training location

- Dependencies: PF-035 (exercise library, maps F-007), PF-104 (shares the equipment table), PF-034 (exercise picker).
  Register: F-052 depends on F-007 (line 62); F-007 depends on F-001. Prerequisites: an additive migration (locations,
  equipment_needed); OPEN-315 (seed content for the exercise library).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Facts (7.2 item 4): which equipment each exercise
  needs is data Reps may not hold; it must become an OPEN item and not be guessed. No other collision found.
- Needs ADR: no. Owner item: yes, the exercise-to-equipment source (an OPEN item) and OPEN-315.

#### PF-120 Undo a workout import batch

- Dependencies: PF-101 (the import it undoes; F-053 depends on F-023, register line 63), PF-034 (sessions it
  soft-deletes). Register: F-023 depends on F-018. Prerequisites: WP-060, WP-063, WP-064 (batch tables exist; no undo
  function); a forward-only migration for transfer_undo_import.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Boundary (domains.md forbidden imports, EN-8):
  checking "a later note" means reading coaching tables from a transfer function, and transfer may not depend on
  coaching. Authorization: owner-only under row-level security (QG-13).
- Needs ADR: no if the note check is made without a transfer-to-coaching edge; yes if it needs that edge (ADR-022
  boundary). Owner item: no.

#### PF-121 Reassign exercise history

- Dependencies: PF-034 (sets and sessions), PF-035 (exercise library), PF-076 (trainer notes on the session, F-022).
  Register: F-054 depends on F-018 (line 64). Prerequisites: a forward-only migration for strength_reassign_sets;
  OPEN-307 (retaining earlier set values after a reviewed workout is corrected).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Boundary (domains.md, EN-8): returning "the sessions
  with notes" means strength reading coaching note tables, and strength may not depend on coaching. Facts: what
  happens to a trainer note that names the old exercise is OPEN-307, not a default.
- Needs ADR: no if the note flag comes through an allowed edge; yes if it needs a strength-to-coaching edge (ADR-022).
  Owner item: yes, OPEN-307.

#### PF-122 Estimated one-rep max

- Dependencies: PF-034 (stored sets). Register: F-055 depends on F-018 (line 65). Prerequisites: the formula choice
  (owner, no OPEN id found); a version constant in model code.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Facts (CLAUDE.md Facts; 7.2 item 4): the formula is a
  sports-science choice and must not be invented; it needs an OPEN item. domains.md Derived values: device code never
  recomputes day totals, but e1RM is a separate derived value, so no collision [VERIFY].
- Needs ADR: no. Owner item: yes, the formula as an OPEN item.

#### PF-123 Previous set reference by routine

- Dependencies: PF-037 (training schedule inputs, maps F-010 routines), PF-034 (sets), PF-124 (shares the routine
  entity), PF-117 (warm-up sets may count as previous). Register: F-057 depends on F-010, F-018 (line 67); F-010
  depends on F-008 (line 20) and is conditional. Prerequisites: the routine entity (not in the snapshot); a migration
  adding routine_id to sessions.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. No hard rule or accepted ADR collision found: the
  read is owner-only (QG-13) and the migration is additive (QG-10).
- Needs ADR: no for this entry; the routine entity it needs (F-010) is a new model type and may need its own ADR (7.2
  item 1). Owner item: no.

#### PF-124 Keep workout changes separate from the routine

- Dependencies: PF-123 (shares the routine entity), PF-037 (maps F-010), PF-057 and PF-070 (trainer-authored plans,
  F-011, which the "authored by a trainer" refusal needs), PF-034. Register: F-058 depends on F-010 (line 68); F-010
  depends on F-008. Prerequisites: the routine entity (not in the snapshot); a forward-only migration for
  strength_update_routine_from_session.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. No hard rule or accepted ADR collision found.
  Authorship of a routine is a column read by strength; reading coaching tables from strength would collide with
  domains.md forbidden imports [VERIFY how authorship is stored].
- Needs ADR: no. Owner item: no.

#### PF-125 Finish a workout without connectivity

- Dependencies: PF-100 (the draft store it extends), PF-109 (pending commands and operation ids), PF-034 (the finish
  command). Register: F-059 depends on F-018 (line 69). Prerequisites: OPEN-309 (finishing a workout offline, owner,
  scope); WP-043 and WP-041 as the base.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Offline (CLAUDE.md Offline): "offline finishing is
  not built (ADR-010)". ADR-010 Decision: "Not built: offline finishing (F-059) and cross-device draft recovery"; its
  Revision: a Finish with no connection "is refused ... and is not queued; queuing is F-059 (conditional, OPEN-309)".
  The entry reverses this, extends the device store, and applies sharing before a trainer read after sync (QG-13).
- Needs ADR: yes. Triggers (7.2 item 1): device store schema, and a reversal of an accepted ADR (ADR-010). Owner item:
  yes, OPEN-309 (scope).

#### PF-126 Per-activity detail visibility

- Dependencies: PF-036 (health and fitness sync; the table transfer_imported_activities and F-061), PF-034 (activity
  logging also maps F-061), PF-108 (field-level filtering). Register: F-063 depends on F-061, F-003 (line 73); F-061
  depends on F-021 (line 71). Prerequisites: the cardio import (F-061 to F-063), which ADR-002 says is not reachable
  from the web.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-002 Decision: Health Connect (F-061 to F-063) is
  "not reachable from the web" and, if adopted, requires "Option C for Android only", so the source entries need a
  platform decision. Authorization: filtering happens in SQL (QG-13), which fits.
- Needs ADR: no of its own; the prerequisite import (PF-036) needs an ADR for an Android shell (7.2 item 1; ADR-002).
  Owner item: no.

#### PF-127 End a coaching connection and keep the client journal

- Dependencies: PF-076 (maps F-020: the relationship), PF-108 (can_read must treat the ended state as deny), PF-105 (a
  new connection needs a new invitation). Register: F-065 depends on F-020, F-003 (line 75). Prerequisites: OPEN-318
  (ending a coaching connection), OPEN-325 (trainer-side removal of a client), OPEN-317 (note retention after a
  relationship ends); a forward-only migration.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Authorization (CLAUDE.md Authorization; ADR-009):
  ADR-009 already says an ended relationship gives nothing, but the consent migration constrains relationship state to
  accepted only, so a new state and a changed can_read are authorization changes. Migrations (QG-10): grants are
  appended, not deleted, which fits.
- Needs ADR: yes. Triggers (7.2 item 1): authorization (can_read) and a data-model state change. Owner item: yes,
  OPEN-318, OPEN-325 and OPEN-317.

#### PF-128 Scheduled coaching message

- Dependencies: PF-092 (Reminders, maps F-009 notification delivery), PF-076 (maps F-020), PF-129 (shares the
  scheduler and the email path). Register: F-071 depends on F-020, F-009 (line 81); F-009 depends on F-001.
  Prerequisites: a scheduler (not in the snapshot), a message store, ADR-008 (email provider, owner-accepted).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-002: "email first; web push only as an opt-in". A
  scheduled sender needs the backend scheduler, and no ADR defines one (ADR-016 names only an hourly CI check). Email
  or push means a server secret (QG-12, ADR-015) and a delivery origin (CLAUDE.md Network). Logs (QG-05): the message
  body must not be logged. Facts: scheduler plan and cost are not recorded [VERIFY].
- Needs ADR: yes. Triggers (7.2 item 1): a new message type in contracts and a delivery channel or origin. Owner item:
  yes, spending on a scheduler or plan (OD-1) and provider credentials (ADR-008, OD-2).

#### PF-129 Daily coaching activity digest

- Dependencies: PF-092 (maps F-009), PF-076 (maps F-022 and F-090: the signed-in client list), PF-128 (shares the
  scheduler and email path), PF-108. Register: F-072 depends on F-022, F-009 (line 82). Prerequisites: ADR-008 email
  provider (owner-accepted, OD-2); the derived-summary rules of the register note (line 362).
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. ADR-002 and ADR-008: email through the owner-accepted
  provider with tracking off; a new template and a scheduled sender are not covered. QG-05: "no ... emails in any
  log", so the sender path must not log addresses. ADR-021 minimize: the mail is generic by design. ADR-009 Derived
  data: access is re-checked when the digest is built and opened, which fits.
- Needs ADR: yes. Triggers (7.2 item 1): a scheduled sender and a new template with personal data in mail. Owner item:
  yes, provider and template (OD-2, ADR-008).

#### PF-130 Schedule a recurring client questionnaire

- Dependencies: PF-076 (maps F-020: the pair), PF-108 (read rule), PF-115 (another client-completed status read by the
  trainer). Register: F-073 depends on F-020 (line 83). Prerequisites: the question content and author (owner, no OPEN
  id found); two new tables.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. Authorization (ADR-009; QG-13): grants are per
  category and the only categories are nutrition and workouts; questionnaire answers fit neither, so "reads follow
  can_read" has no category to use. Facts: the questions are not recorded.
- Needs ADR: yes. Trigger (7.2 item 1): authorization (a new consent category or another rule for answers). Owner
  item: yes, question content.

#### PF-131 Weekly workout adherence tags

- Dependencies: PF-057 and PF-070 (map F-011), PF-079 (names the plan and assignment entities), PF-076 (the client
  list of a trainer, F-020 and F-090). Register: F-075 depends on F-011 (line 85); F-011 depends on F-002, F-008.
  Prerequisites: the plan entities (not in the snapshot); one new tags table.
- Conflicts: Scope (CLAUDE.md Scope; operating-model 7.2 item 7): the entry is not selected, so building it adds a
  feature outside the approved scope until the owner selects it. No hard rule or accepted ADR collision found: the
  tags are trainer-set and reads follow can_read (QG-13); the tag meaning is trainer-defined, so no domain fact is
  invented.
- Needs ADR: no; it inherits the ADR the plan entities need (7.2 item 1). Owner item: no.

#### PF-132 Public trainer profile and offers

- Dependencies: PF-088 (maps F-001, accounts), PF-134, PF-135 (later discovery rows use the profile). Register: F-076
  depends on F-001 (line 86). Prerequisites: a discovery domain folder (deferred), a public route class, OD-5 (legal
  basis for published personal data).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Authorization (CLAUDE.md Authorization; ADR-009 deny by
  default; QG-13 "anonymous denied"): a public read by anyone is the opposite of that test. ADR-022: a new domain
  folder needs the matrix row and test together (the row exists in domains.md for deferred discovery). ADR-007: one
  account type.
- Needs ADR: yes. Triggers: a new domain (ADR-022) and authorization (7.2 item 1, a public read policy and route
  class). Owner item: yes, marketplace scope and OD-5.

#### PF-133 Search trainers by format and location

- Dependencies: PF-132 (the published profiles it searches; F-077 depends on F-076, register line 87). Register: F-076
  depends on F-001. Prerequisites: PF-132 and its ADR.
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Authorization: an anonymous search conflicts with QG-13
  "anonymous denied". Network (QG-08, EN-5): the entry notes a map would add an origin. Facts: place data and its
  legal basis are not recorded (OD-5).
- Needs ADR: yes, with PF-132 (7.2 item 1, authorization; new domain ADR-022). Owner item: yes, OD-5 and marketplace
  scope.

#### PF-134 Inquiries with accept or decline

- Dependencies: PF-132 (F-078 depends on F-076, register line 88), PF-076 (maps F-020, the invitation an accepted
  inquiry creates), PF-105 (invitation list), PF-108. Register: F-076 depends on F-001. Prerequisites: PF-132 and its
  ADR.
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Boundary (domains.md, EN-1, EN-8): discovery may import food,
  measurement and identity only, and consent is on its forbidden list; "Acceptance creates a coaching invitation
  through the consent function" crosses that edge.
- Needs ADR: yes. Triggers: ADR-022 (a forbidden domain edge) and authorization (7.2 item 1). Owner item: no.

#### PF-135 Availability, slot booking and rescheduling

- Dependencies: PF-134 (F-079 depends on F-078, register line 89), PF-132, PF-136 (builds on its function). Register:
  F-078 depends on F-076. Prerequisites: PF-134, a calendar provider (open, no OPEN id read), time zone semantics
  (open per register line 309).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). ADR-013: "no date library in V1; the Temporal API or a
  library is reconsidered when booking (F-079, deferred) is selected", and it keeps UTC instants plus a civil date. A
  calendar provider is a new origin and secret (CLAUDE.md Network and Secrets; QG-08, QG-12, EN-5). Facts: provider
  and zone rules are not recorded.
- Needs ADR: yes. Triggers (7.2 item 1): the time model (ADR-013) and a network boundary if a provider is used. Owner
  item: yes, provider and booking time-zone semantics.

#### PF-136 Lead time and booking horizon for self-booking

- Dependencies: PF-135 (adds two columns to its availability table), PF-134 and PF-132 (upstream). Register: F-080
  depends on F-079 (line 90). Prerequisites: PF-135 and its ADR.
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). ADR-013: the lead time is measured against the instant, which
  rests on the time model ADR-013 says is reconsidered for booking. No other collision found.
- Needs ADR: yes, shared with PF-135 (the time model, ADR-013; 7.2 item 1). Owner item: no.

#### PF-137 Live online session offer

- Dependencies: PF-135 and PF-132 (F-083 depends on F-079, F-076, register line 93), payment confirmation F-081 (maps
  to PF-087, PF-090, PF-091; not in the register line but needed because the link is released after confirmed
  payment). Register: F-079 depends on F-078; F-081 depends on F-001. Prerequisites: a payment provider account and
  commercial rules (owner, register lines 311 to 313).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Network and Secrets (CLAUDE.md; QG-08, QG-12, EN-5): a
  video-call service or payment provider is a new origin and server credential; a trainer-pasted link needs neither.
  ADR-022: commerce may import discovery and identity only (fits the booking link). Facts: the service is not
  recorded.
- Needs ADR: yes. Triggers: a new domain (ADR-022), payments and a network origin (7.2 item 1). Owner item: yes,
  provider account and spending (7.2 item 3).

#### PF-138 In-person training offer

- Dependencies: PF-135 and PF-132 (F-084 depends on F-079, F-076, register line 94), payment F-081 (PF-087, PF-090,
  PF-091). Register: F-079 depends on F-078. Prerequisites: the commerce domain and payment rules (owner).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Logs (QG-05): the stored place text must stay out of logs.
  Facts: whether a trainer-entered address is personal data for a home-based trainer is not settled (OD-5) [VERIFY].
  No other collision found.
- Needs ADR: yes, with the commerce domain (ADR-022; payments). Owner item: yes, commercial rules and OD-5.

#### PF-139 Asynchronous coaching offer

- Dependencies: PF-132 (F-085 depends on F-076, register line 95), PF-076 (the coaching invitation it creates via
  consent, F-020), PF-128 (the in-app channel it names has no entity; the closest is the message entry), payment F-081
  (PF-087). Register: F-076 depends on F-001. Prerequisites: the commerce domain and payment rules (owner).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Boundary (domains.md, EN-8): commerce may import discovery
  and identity only and consent is forbidden, but "Purchase creates a coaching invitation for the period via consent".
  A period-limited connection is also a new relationship state (ADR-009).
- Needs ADR: yes. Triggers: ADR-022 (a forbidden domain edge), authorization (7.2 item 1) and payments. Owner item:
  yes, commercial rules and acceptable response times.

#### PF-140 Course with lessons

- Dependencies: PF-132 (F-086 depends on F-082, F-076, register line 96), PF-083 (maps F-082, content library and
  entitlements), PF-087 (maps F-081, payments), PF-141 (shares the private-storage read). Register: F-082 depends on
  F-081 (line 92). Prerequisites: video storage, a payment provider, and OD-1 (plan; ADR-005 lists 1 GB file storage
  on Free).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). ADR-021 Files: "no private files in V1; if added,
  permission-checked delivery". Network (CLAUDE.md; QG-08, EN-5): a video host is a new origin. Authorization: signed
  lesson reads must be decided in the database (QG-13). Facts: refund and expiry terms are not recorded.
- Needs ADR: yes. Triggers (7.2 item 1): payments, private file storage and delivery, and a new origin if a host is
  used. Owner item: yes, provider, storage plan (OD-1) and spending.

#### PF-141 Standalone video purchase

- Dependencies: PF-140 (shares the storage read; F-087 depends on F-082, F-076, register line 97), PF-083 (maps
  F-082), PF-087 (maps F-081, the payment confirmation that calls the grant), PF-132. Register: F-082 depends on
  F-081. Prerequisites: payment provider and video storage (owner).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Network (CLAUDE.md; EN-5): the provider event arrives as an
  inbound call to a server function, a path no ADR defines. ADR-021 Files and QG-13 apply to the private media.
  Idempotent grant by event id follows ADR-010.
- Needs ADR: yes, with PF-140 (7.2 item 1: payments, private storage, network boundary). Owner item: yes, provider
  account and spending.

#### PF-142 Bundle (service + video package)

- Dependencies: PF-135 and PF-140/PF-141 (F-088 depends on F-079, F-082, register line 98), PF-137 and PF-138 (the
  service offers a bundle references), PF-087 (maps F-081), PF-132. Register: F-082 depends on F-081; F-079 on F-078.
  Prerequisites: calendar, payment and licensing together (register note line 318).
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Boundary: commerce may import discovery and identity only, so
  a booking right from discovery fits, but the one-transaction purchase spans two domains' tables (EN-8) [VERIFY which
  edge the SQL follows]. No other collision beyond those of its parents.
- Needs ADR: yes, with PF-137 and PF-140 (7.2 item 1 and ADR-022). Owner item: yes, commercial rules and spending.

#### PF-143 Direct checkout links for a specific offer

- Dependencies: PF-132 (F-089 depends on F-081, F-076, register line 99), PF-137, PF-138, PF-139 (the offers a link
  points to), PF-087 (maps F-081). Register: F-081 depends on F-001. Prerequisites: a hosted checkout and payment
  provider (not chosen), the offer versioning of the commerce domain.
- Conflicts: Scope (CLAUDE.md Scope; 7.2 item 7): not selected, and the register classifies it as deferred (phase 2 or
  3 after the private pilot, register lines 306 to 319). Network and Secrets (CLAUDE.md; QG-08, QG-12, EN-5, ADR-021
  CSP limiting connections to the backend origin): a hosted checkout is an external origin and the provider holds a
  server secret. Facts: the provider is not chosen (the stripe package is only an example).
- Needs ADR: yes. Triggers (7.2 item 1): payments, a new origin and secrets. Owner item: yes, provider account and
  spending (7.2 item 3).


## Verification script

Kept at `/tmp/claude-0/s/748617228305/scratchpad/verify_dep3.py`; result: 47 blocks, ids and names match, three bullets each.

```python
import re, json, subprocess, sys
REPO = '/home/user/REPS'
part = open(f'{REPO}/docs/research/work/parts/dep-3.md').read()
prop = open(f'{REPO}/docs/research/reps-feature-proposals.md').read()
table = {}
for l in prop.split('\n'):
    m = re.match(r'#### (PF-\d+) (.*)', l)
    if m:
        table[m.group(1)] = m.group(2)
exp = [f'PF-{i:03d}' for i in range(97, 144)]
blocks = re.split(r'(?m)^#### ', part)[1:]
blocks = [b.split('\n## ')[0] for b in blocks]
ok = True
if len(blocks) != 47:
    print('block count', len(blocks)); ok = False
corpus = subprocess.run(['grep', '-rhoE', r'(ADR|QG|OD|OPEN|EN|F|WP|D)-[0-9]+', f'{REPO}/docs', f'{REPO}/supabase', f'{REPO}/CLAUDE.md', '--include=*.md', '--include=*.json', '--include=*.sql'],
                        capture_output=True, text=True).stdout.split()
known = set(corpus)
# the part file itself is under docs: exclude ids that only it defines by recounting without it
own = set(re.findall(r'(?<![A-Za-z])(?:ADR|QG|OD|OPEN|EN|F|WP|D)-\d+', part))
for i, b in enumerate(blocks):
    head, *rest = b.split('\n', 1)
    m = re.match(r'(PF-\d+) (.*)', head)
    if not m or m.group(1) != exp[i] or table.get(m.group(1)) != m.group(2):
        print('heading mismatch', head); ok = False
    body = rest[0]
    bullets = re.findall(r'(?m)^- (Dependencies|Conflicts|Needs ADR): (.+(?:\n  .+)*)', body)
    if [x[0] for x in bullets] != ['Dependencies', 'Conflicts', 'Needs ADR'] or any(not x[1].strip() for x in bullets):
        print('bullets', head); ok = False
    if len(re.findall(r'(?m)^- ', body)) != 3:
        print('extra bullets', head); ok = False
    for pf in re.findall(r'PF-\d+', bullets[0][1]):
        if pf not in table:
            print('unknown PF', pf, head); ok = False
for lid in sorted(own):
    # count occurrences in repo files other than this part
    r = subprocess.run(['grep', '-rlE', lid + r'\b', f'{REPO}/docs/flow-02', f'{REPO}/docs/flow-03', f'{REPO}/docs/flow-04', f'{REPO}/docs/flow-06', f'{REPO}/docs/flow-07', f'{REPO}/supabase', f'{REPO}/CLAUDE.md'], capture_output=True, text=True).stdout
    if not r.strip():
        print('id not found in repo', lid); ok = False
print('blocks', len(blocks), 'ok' if ok else 'FAIL')
```
