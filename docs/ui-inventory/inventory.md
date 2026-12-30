# UI inventory

Sources: `docs/flow-05/screens.md` (screen index), `docs/flow-05/components.md` (components), `docs/flow-02/feature-register.md` (feature names), `docs/flow-10/scope-manifest.json` (scope).
Design: the "Reps" design-system artifact (owner decision): Fitness Glass, dark/light × glass/solid. Where it differs from `docs/flow-05/design-system.md` and `apps/web/src/ui-kit/tokens.css`, the artifact wins and the repo files need a same-PR correction (precedence).
Drawings: design canvas https://claude.ai/artifact/Wmi4CqvBEPiVDLMuk3Wh1p (UI-001 to UI-041 drawn, each in 4 themes: dark glass, dark solid, light glass, light solid; 166 artboards. UI-138 to UI-146 in 4 themes; UI-147 to UI-186 (added 2026-12-20) in the default theme only: dark glass and dark solid, 80 artboards. Desktop (1280 × 800): UI-004, UI-005, UI-009, UI-026 and UI-029 in the 4 themes, 20 artboards, built by `drawings/desktop.py`; no other screen has a desktop drawing. Solid and light variants are generated from the dark glass drawings by `drawings/themes.py`, unverified for contrast by a person. Added 2026-12-23 (`goals/goal-runner-design.md`): light glass and light solid for UI-139 and UI-147 to UI-186, Task 895.)
UI-200 to UI-211 (added 2026-12-30, `gen-ui-200.py`): the screens of PR #593, in 4 themes. Community and trainer search are switched off and not drawn.
Role is derived from route and owner domain, not stated in the register: [VERIFY].
Scope (counts refreshed 2026-12-25): `selected` in the manifest holds 88 features. `ELIGIBLE_FEATURES` in `apps/web/src/app/features.ts` lists 90: those 88 plus F-046 and F-049, which are built behind a constant, are in `AWAITING_SELECTION` and are not in the manifest. 10 of the 90 are in `NOT_BUILT_FEATURES` (no code). The `web code` column was added 2026-12-21 by matching each screen's route against the route constants of `apps/web/src/app/routes*.ts` and the UI files; dialogs and components are not matched and a route match is not a render check. Before, it read: `selected` in the manifest (35 features) equals `ELIGIBLE_FEATURES` in `apps/web/src/app/features.ts`. A screen is in scope if all its features are selected, partial if some; a component follows the screens that use it.

| id | name | type | role | features | domain | source | status | scope | web code |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UI-001 | Sign in (SCR-001) /autentificare | page | signed-out | F-001 Accounts and sign-in | identity | screens.md › SCR-001 | drawn (3 artboards) | in scope | built |
| UI-002 | Account (SCR-002) /cont | page | any signed-in | F-001 Accounts and sign-in; F-023 Sheets CSV import; F-060 Export a personal workout history CSV | identity | screens.md › SCR-002 | drawn; redrawn 2026-12-23 (goal-runner-design) | in scope | built |
| UI-003 | Page not found (SCR-003) * | page | any | — | app | screens.md › SCR-003 | drawn | in scope (shell, no feature) | unverified (dialog, no route) |
| UI-004 | Journal today (SCR-010) /jurnal | page | athlete | F-017 Food journal day view and daily totals; F-018 Strength set logging with resume last set; F-019 Workout draft recovery; F-020 Coaching invitation and connection; F-098 Customizable home dashboard | app (composes food, strength, consent) | screens.md › SCR-010 | drawn; redrawn 2026-12-23 (goal-runner-design) | in scope | built |
| UI-005 | Food day (SCR-011) /mancare/:data | page | athlete | F-017 Food journal day view and daily totals; F-032 Copy a previous diary entry; F-033 Direct energy entry; F-091 Water tracking; F-092 Intermittent fasting timer; F-093 Personal calorie and macro goals; F-094 Nutrient values on food entries; F-095 Nutrient and water targets | food | screens.md › SCR-011 | drawn; redrawn 2026-12-23 (goal-runner-design) | in scope | built (route built from a template string) |
| UI-006 | Label entry (SCR-012) /mancare/adauga`, `/mancare/intrare/:id/editeaza | page | athlete | F-006 Food journal entry model; F-014 Manual label entry and portion calculation; F-032 Copy a previous diary entry; F-033 Direct energy entry | food | screens.md › SCR-012 | drawn; redrawn 2026-12-23 (goal-runner-design) | in scope | built |
| UI-007 | Energy only (SCR-013) /mancare/energie | page | athlete | F-033 Direct energy entry | food | screens.md › SCR-013 | drawn; redrawn 2026-12-23 (goal-runner-design) | in scope | built |
| UI-008 | Food entry (SCR-014) /mancare/intrare/:id | page | athlete | F-006 Food journal entry model; F-017 Food journal day view and daily totals; F-032 Copy a previous diary entry; F-033 Direct energy entry | food | screens.md › SCR-014 | drawn; redrawn 2026-12-23 (goal-runner-design) | in scope | built (route built from a template string) |
| UI-009 | Workouts (SCR-020) /antrenamente | page | athlete | F-018 Strength set logging with resume last set; F-019 Workout draft recovery; F-023 Sheets CSV import | strength | screens.md › SCR-020 | drawn | in scope | built |
| UI-010 | Active workout (SCR-021) /antrenamente/activ | page | athlete | F-004 Journal persistence and save confirmation; F-007 Exercise library; F-008 Workout session and set model; F-018 Strength set logging with resume last set; F-019 Workout draft recovery; F-048 Set-triggered rest timer; F-051 Plate breakdown for a target load; F-056 Personal exercise reminder | strength | screens.md › SCR-021 | drawn; redrawn 2026-12-20 in dark glass and dark solid (Task 246 finish state); redrawn 2026-12-23 (goal-runner-design) | in scope | built |
| UI-011 | Session (SCR-022) /antrenamente/sesiune/:id | page | athlete | F-004 Journal persistence and save confirmation; F-018 Strength set logging with resume last set; F-022 Trainer session notes; F-056 Personal exercise reminder; F-069 Client comments on workout sessions | strength + coaching slot | screens.md › SCR-022 | drawn | in scope | built |
| UI-012 | Calendar (SCR-023) /antrenamente/calendar/:luna | page | athlete | F-045 Completed workout calendar | strength | screens.md › SCR-023 | drawn | in scope | built |
| UI-013 | Choose an exercise (SCR-024) | dialog | athlete | F-007 Exercise library | strength | screens.md › SCR-024 | drawn | in scope | unverified (dialog, no route) |
| UI-014 | Plates per side (SCR-025) | dialog | athlete | F-051 Plate breakdown for a target load | strength | screens.md › SCR-025 | drawn | in scope | unverified (dialog, no route) |
| UI-015 | Rest timer (SCR-026) | dialog | athlete | F-048 Set-triggered rest timer | strength | screens.md › SCR-026 | drawn | in scope | unverified (dialog, no route) |
| UI-016 | Personal reminder (SCR-027) | dialog | athlete | F-056 Personal exercise reminder | strength | screens.md › SCR-027 | drawn | in scope | unverified (dialog, no route) |
| UI-017 | Rename exercise (SCR-028) | dialog | athlete | F-007 Exercise library | strength | screens.md › SCR-028 | drawn | in scope | unverified (dialog, no route) |
| UI-018 | Continue or discard (SCR-029) | dialog | athlete | F-008 Workout session and set model | strength | screens.md › SCR-029 | drawn | in scope | unverified (dialog, no route) |
| UI-019 | Connections (SCR-030) /conexiuni | page | athlete | F-020 Coaching invitation and connection; F-021 Per-category sharing and revocation; F-067 Pending coaching invitations; F-090 Trainer reads an authorized client journal | consent | screens.md › SCR-030 | drawn; redrawn 2026-12-23 (goal-runner-design) | in scope | built |
| UI-020 | Invitation code (SCR-031) /invitatie` (no fragment) | page | athlete | F-020 Coaching invitation and connection | consent | screens.md › SCR-031 | drawn | in scope | built |
| UI-021 | Invitation (SCR-032) /invitatie#<token>` (fragment; RV3-001) | page | athlete | F-001 Accounts and sign-in; F-002 Pair relationship and consent-grant model; F-020 Coaching invitation and connection | consent | screens.md › SCR-032 | drawn | in scope | built |
| UI-022 | Sharing with a trainer (SCR-033) /conexiuni/antrenor/:relatieId | page | athlete | F-002 Pair relationship and consent-grant model; F-021 Per-category sharing and revocation | consent | screens.md › SCR-033 | drawn | in scope | built (route built from a template string) |
| UI-023 | Confirm sharing change (SCR-034) | dialog | athlete | F-021 Per-category sharing and revocation | consent | screens.md › SCR-034 | drawn | in scope | unverified (dialog, no route) |
| UI-024 | Invite a client (SCR-040) /conexiuni/invita | page | trainer | F-020 Coaching invitation and connection | consent | screens.md › SCR-040 | drawn | in scope | built |
| UI-025 | Pending invitations (SCR-041) /conexiuni/invitatii | page | trainer | F-020 Coaching invitation and connection; F-067 Pending coaching invitations | consent | screens.md › SCR-041 | drawn | in scope | built |
| UI-026 | Client page (SCR-042) /conexiuni/client/:relatieId | page | trainer | F-020 Coaching invitation and connection; F-021 Per-category sharing and revocation; F-068 Pinned trainer preparation note; F-090 Trainer reads an authorized client journal | app (F-090; consent header, strength list, coaching slot) | screens.md › SCR-042 | drawn | in scope | built (route built from a template string) |
| UI-027 | Preparation note (SCR-043) | dialog | trainer | F-068 Pinned trainer preparation note | coaching | screens.md › SCR-043 | drawn | in scope | unverified (dialog, no route) |
| UI-028 | Client session (trainer) (SCR-044) /conexiuni/client/:relatieId/sesiune/:sesiuneId | page | trainer | F-021 Per-category sharing and revocation; F-022 Trainer session notes; F-048 Set-triggered rest timer; F-056 Personal exercise reminder; F-069 Client comments on workout sessions; F-090 Trainer reads an authorized client journal | app (F-090; strength read view, coaching slot) | screens.md › SCR-044 | drawn | in scope | built (route built from a template string) |
| UI-029 | Client food day (trainer) (SCR-045) /conexiuni/client/:relatieId/mancare/:data | page | trainer | F-003 Server-side authorization on every protected request; F-017 Food journal day view and daily totals; F-021 Per-category sharing and revocation; F-090 Trainer reads an authorized client journal; F-093 Personal calorie and macro goals | food | screens.md › SCR-045 | drawn; redrawn 2026-12-23 (goal-runner-design) | in scope | built (route built from a template string) |
| UI-030 | Import 1/5 file and format (SCR-050) /cont/import | page | athlete | F-023 Sheets CSV import | transfer | screens.md › SCR-050 | drawn | in scope | built |
| UI-031 | Import 2/5 columns (SCR-051) /cont/import/coloane | page | athlete | F-023 Sheets CSV import | transfer | screens.md › SCR-051 | drawn | in scope | built |
| UI-032 | Import 3/5 exercises (SCR-052) /cont/import/exercitii | page | athlete | F-023 Sheets CSV import | transfer | screens.md › SCR-052 | drawn | in scope | built |
| UI-033 | Import 4/5 preview (SCR-053) /cont/import/previzualizare | page | athlete | F-023 Sheets CSV import | transfer | screens.md › SCR-053 | drawn | in scope | built |
| UI-034 | Import 5/5 result (SCR-054) /cont/import/rezultat | page | athlete | F-023 Sheets CSV import | transfer | screens.md › SCR-054 | drawn; redrawn 2026-12-23 (goal-runner-design) | in scope | built |
| UI-035 | Export workouts (SCR-055) /cont/export | page | athlete | F-060 Export a personal workout history CSV | transfer | screens.md › SCR-055 | drawn | in scope | built |
| UI-036 | Goals and targets (SCR-056) /mancare/obiective | page | athlete | F-093 Personal calorie and macro goals; F-095 Nutrient and water targets | food | screens.md › SCR-056 | drawn; redrawn 2026-12-20 in dark glass and dark solid (Task 213 weekly budget section); redrawn 2026-12-23 (goal-runner-design: per-meal targets section, Task 210) | in scope | built |
| UI-037 | Health consent (SCR-057) /cont/acord | page | any signed-in | F-001 Accounts and sign-in | identity | screens.md › SCR-057 (no index row) | drawn | in scope | built |
| UI-038 | Privacy notice (SCR-058) /confidentialitate | page | any | F-001 Accounts and sign-in | app (legal) | screens.md › SCR-058 | drawn | in scope | built |
| UI-039 | About (SCR-059) /despre | page | any | F-001 Accounts and sign-in | app (legal) | screens.md › SCR-059 | drawn | in scope | built |
| UI-040 | Exercise history (SCR-060) /antrenamente/exercitiu/:id | page | athlete | F-055 Estimated one-rep max; F-096 Personal records per exercise; F-097 Exercise progress graph | strength | screens.md › SCR-060 | drawn; redrawn 2026-12-23 (goal-runner-design: Reassign sets link, Task 245) | in scope | built |
| UI-041 | Admin (SCR-061) /admin | page | admin | F-001 Accounts and sign-in | app | screens.md › SCR-061 | drawn | in scope | built |
| UI-042 | AppShell (CMP-001) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope (shell, no screen) | n/a (component) |
| UI-043 | TopBar (CMP-002) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-044 | PrimaryNav (CMP-003) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope (shell, no screen) | n/a (component) |
| UI-045 | StatusBanner (CMP-004) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-046 | RouteGuard (CMP-005) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope (shell, no screen) | n/a (component) |
| UI-047 | RouteErrorBoundary (CMP-006) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope (shell, no screen) | n/a (component) |
| UI-048 | Button (CMP-010) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope (shell, no screen) | n/a (component) |
| UI-049 | TextField (CMP-011) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-050 | Dialog (CMP-012) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-051 | ConfirmDialog (CMP-013) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-052 | NumberField (CMP-014) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-053 | ToastRegion + `useToast` (CMP-015) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-054 | ChoiceGroup (CMP-016) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-055 | Checkbox (CMP-017) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-056 | FieldError + ErrorSummary (CMP-018) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-057 | EmptyState (CMP-019) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-058 | LoadingState (CMP-020) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope (shell, no screen) | n/a (component) |
| UI-059 | ListRow (CMP-021) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-060 | DateStepper (CMP-022) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-061 | SaveStatus (CMP-023) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-062 | ConflictPanel (CMP-024) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-063 | DeniedState (CMP-025) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-064 | MenuButton (CMP-026) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-065 | Icon set (CMP-028) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope (shell, no screen) | n/a (component) |
| UI-066 | StatusTag (CMP-029) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope | n/a (component) |
| UI-067 | SignInForm (CMP-060) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-068 | AccountPanel (CMP-061) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-069 | DayTotals (CMP-100) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-070 | FoodEntryList (CMP-101) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-071 | LabelEntryForm (CMP-102) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-072 | EnergyPreview (CMP-103) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent CMP-102, SCR-012) | n/a (component) |
| UI-073 | AddFoodMenu (CMP-104) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-074 | EnergyOnlyForm (CMP-105) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-075 | FoodEntryDetails (CMP-106) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-076 | NutrientList (CMP-107) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-077 | ExerciseBlock (CMP-120) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-078 | ExerciseMenu (CMP-121) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent CMP-026, SCR-021) | n/a (component) |
| UI-079 | SetForm (CMP-122) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-080 | SetList (CMP-123) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-081 | PrefillHint (CMP-124) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent CMP-122, SCR-021) | n/a (component) |
| UI-082 | RestTimerBar (CMP-125) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-083 | ReminderCue (CMP-126) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-021, SCR-022) | n/a (component) |
| UI-084 | ExercisePicker (CMP-127) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-085 | PlateCalculator (CMP-128) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-086 | RestTimerSettingsForm (CMP-129) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-026) | n/a (component) |
| UI-087 | SessionList (CMP-132) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-088 | MonthCalendar (CMP-133) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-089 | RecordList (CMP-187) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-090 | ProgressLine (CMP-188) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-091 | WorkoutStartCard (CMP-134) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-092 | ResumeOrDiscardDialog (CMP-135) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-093 | SessionDetail (CMP-136) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-094 | TrainerList (CMP-160) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-095 | ClientList (CMP-161) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-096 | InvitationCodeForm (CMP-162) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-097 | InvitationAcceptance (CMP-163) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-098 | CategoryShareRow (CMP-164) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-099 | GrantHistoryList (CMP-165) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-100 | InviteForm (CMP-166) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-101 | InviteLinkPanel (CMP-167) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-102 | PendingInvitationList (CMP-168) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-103 | ConnectedBanner (CMP-169) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-104 | SharingSummary (CMP-170) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-105 | SessionCoachingPanel (CMP-180) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-106 | NoteList (CMP-181) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-042, SCR-044) | n/a (component) |
| UI-107 | NoteComposer (CMP-182) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-044) | n/a (component) |
| UI-108 | CommentList (CMP-183) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-044) | n/a (component) |
| UI-109 | CommentComposer (CMP-184) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-044) | n/a (component) |
| UI-110 | PreparationNoteCard (CMP-185) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-042) | n/a (component) |
| UI-111 | PreparationNoteForm (CMP-186) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-043) | n/a (component) |
| UI-112 | ImportWizard (CMP-200) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-113 | CsvFilePicker (CMP-201) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-050) | n/a (component) |
| UI-114 | RawRowsTable (CMP-202) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-115 | FormatChoices (CMP-203) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-050) | n/a (component) |
| UI-116 | ColumnMappingForm (CMP-204) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-051) | n/a (component) |
| UI-117 | ExerciseLinkList (CMP-205) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-052) | n/a (component) |
| UI-118 | ImportPreviewTable (CMP-206) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-053) | n/a (component) |
| UI-119 | RowResolutionDialog (CMP-207) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-053) | n/a (component) |
| UI-120 | ImportSummary (CMP-208) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-054) | n/a (component) |
| UI-121 | ExportPanel (CMP-209) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-055) | n/a (component) |
| UI-122 | ConsentStep (CMP-210) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-057) | n/a (component) |
| UI-123 | ConsentSection (CMP-211) | component (domain) | — | — | per screen | components.md | not drawn | in scope | n/a (component) |
| UI-124 | ConsentWithdrawnBanner (CMP-212) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent journal routes, SCR-010) | n/a (component) |
| UI-125 | ReminderForm (CMP-130) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-027) | n/a (component) |
| UI-126 | RenameExerciseForm (CMP-131) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-028) | n/a (component) |
| UI-127 | Trainer home (SCR-069) /conexiuni/panou | page | trainer | F-067 Pending coaching invitations; F-068 Pinned trainer preparation note; F-090 Trainer reads an authorized client journal; F-093 Personal calorie and macro goals; F-098 Customizable home dashboard | app (composes consent, coaching, strength, food) | screens.md › SCR-069 | drawn (4 themes, 2026-12-23); widgets also in the dashboard canvas https://claude.ai/artifact/2ynTTh6Z5SRx62vDRhbPJr | in scope | built |
| UI-128 | DashboardGrid (CMP-213) | component (app) | — | — | app | components.md | not drawn | in scope (parents SCR-010, SCR-069) | n/a (component) |
| UI-129 | WidgetFrame (CMP-214) | component (app) | — | — | app | components.md | not drawn | in scope (parents SCR-010, SCR-069) | n/a (component) |
| UI-130 | AddWidgetSheet (CMP-215) | component (app) | — | — | app | components.md | not drawn | in scope (parents SCR-010, SCR-069) | n/a (component) |
| UI-131 | Card (CMP-216) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/Card`) | in scope (parents CMP-214, CMP-134, CMP-185) | n/a (component) |
| UI-132 | StatTile (CMP-217) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/StatTile`) | in scope (parents SCR-010, SCR-069) | n/a (component) |
| UI-133 | MacroBar (CMP-218) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/MacroBar`) | in scope (parents SCR-010, SCR-011) | n/a (component) |
| UI-134 | Chip (CMP-219) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/Chip`) | in scope (parents SCR-030, SCR-069) | n/a (component) |
| UI-135 | WeekStrip (CMP-220) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/WeekStrip`) | in scope (parents SCR-010) | n/a (component) |
| UI-136 | BottomSheet (CMP-221) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/BottomSheet`) | in scope (parents CMP-215) | n/a (component) |
| UI-137 | Banner (CMP-222) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/Banner`) | in scope (parents SCR-010, SCR-069) | n/a (component) |
| UI-138 | Activity (SCR-062) /antrenamente/activitate | page | athlete | F-018 Strength set logging with resume last set | strength | screens.md › SCR-062 | drawn | in scope | built |
| UI-139 | Weekly summary (SCR-063) /saptamana | page | athlete | F-017 Food journal day view and daily totals; F-018 Strength set logging with resume last set | app | screens.md › SCR-063 | drawn; redrawn 2026-12-20 in dark glass and dark solid (Tasks 222, 223 save as picture); light drawings regenerated 2026-12-23 | in scope | built |
| UI-140 | Nutrition report (SCR-064) /mancare/raport | page | athlete | F-017 Food journal day view and daily totals | food | screens.md › SCR-064 | drawn | in scope | built |
| UI-141 | History (SCR-065) /istoric | page | athlete | F-017 Food journal day view and daily totals; F-018 Strength set logging with resume last set | app | screens.md › SCR-065 | drawn | in scope | built |
| UI-142 | Saved meals (SCR-066) /mancare/mese | page | athlete | F-017 Food journal day view and daily totals | food | screens.md › SCR-066 | drawn | in scope | built |
| UI-143 | Nutrient analysis (SCR-067) /mancare/analiza | page | athlete | F-017 Food journal day view and daily totals; F-094 Nutrient values on food entries | food | screens.md › SCR-067 | drawn | in scope | built |
| UI-144 | Routine items (SCR-068) /mancare/rutine | page | athlete | F-017 Food journal day view and daily totals | food | screens.md › SCR-068 | drawn | in scope | built |
| UI-145 | Scan fallback sheet (Task 334, PT-631) | dialog | athlete | F-017 Food journal day view and daily totals | food | planning Task 334 (no screen id yet) | drawn | in scope | unverified (dialog, no route) |
| UI-146 | Reassign sets (SCR-070) /antrenamente/exercitiu/:id/muta-seturi | page | athlete | F-054 Reassign exercise history | strength | screens.md › SCR-070 | drawn (preview stage) | in scope | built |
| UI-147 | Scan product (SCR-071) /mancare/scaneaza | page | [VERIFY] | F-005 Food catalog lookup by GTIN and name; F-015 Barcode scan and catalog match | food | screens.md › SCR-071 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-148 | Custom foods and recipes (SCR-072) /mancare/alimente-proprii | page | [VERIFY] | F-099 Custom foods and recipes creation | food | screens.md › SCR-072 | drawn (4 themes); redrawn 2026-12-23 (goal-runner-design: serving controls, Task 194); recipes tab and builder in UI-192..UI-195 (2026-12-24, audit S31) | in scope | built |
| UI-149 | Nutri-Score (SCR-073) /mancare/nutri-score | page | [VERIFY] | F-100 Nutri-Score display | food | screens.md › SCR-073 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-150 | Compare foods (SCR-074) /mancare/compara | page | [VERIFY] | F-101 Food and nutrition comparison | food | screens.md › SCR-074 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-151 | Add a meal (SCR-075) /mancare/adauga-masa | page | [VERIFY] | F-102 Search, previous-meal and manual-entry logging | food | screens.md › SCR-075 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-152 | Entry time and meal group (SCR-076) /mancare/intrare/:id/grup | page | [VERIFY] | F-103 Meal category reassignment and entry timestamps | food | screens.md › SCR-076 | drawn (4 themes); redrawn 2026-12-23 (goal-runner-design: meal and time fields inside the entry forms (Tasks 204, 231); no separate page) | in scope | built |
| UI-153 | Food rating (SCR-077) /mancare/evaluare | page | [VERIFY] | F-104 Food ratings | food | screens.md › SCR-077 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-154 | Verified foods filter (SCR-078) /mancare/cauta/verificate | page | [VERIFY] | F-105 Verified-foods filter | food | screens.md › SCR-078 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-155 | Meal targets (SCR-079) /mancare/tinte-masa | page | [VERIFY] | F-106 Meal-level calorie and macro targets | food | screens.md › SCR-079 | drawn (4 themes); redrawn 2026-12-23 (goal-runner-design: target lines on the food day; the form is on UI-036 (Task 210); no separate page) | in scope | built |
| UI-156 | Weekly budget (SCR-080) /mancare/buget-saptamanal | page | [VERIFY] | F-107 Flexible weekly calorie budget | food | screens.md › SCR-080 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-157 | Training schedule (SCR-081) /antrenamente/program | page | [VERIFY] | F-108 Training schedule inputs and in-week overrides | strength | screens.md › SCR-081 | drawn (4 themes); redrawn 2026-12-23 (goal-runner-design) | in scope | built |
| UI-158 | Weekly meal plan (SCR-082) /mancare/plan | page | [VERIFY] | F-109 User-built weekly meal plan with drafts | food | screens.md › SCR-082 | drawn (4 themes; light contrast unverified by a person) | in scope | built |
| UI-159 | Training-aware plan (SCR-083) /mancare/plan/automat | page | [VERIFY] | F-110 Training-aware weekly meal plan | food | screens.md › SCR-083 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-160 | Fuel top-ups (SCR-084) /mancare/realimentare | page | [VERIFY] | F-111 Carb-first fuel top-ups | food | screens.md › SCR-084 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-161 | Meal-slot selection (SCR-085) /mancare/plan/sloturi | page | [VERIFY] | F-112 Selective meal-slot planning | food | screens.md › SCR-085 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-162 | Plan review and swap (SCR-086) /mancare/plan/revizuire | page | [VERIFY] | F-113 Plan review and meal swapping | food | screens.md › SCR-086 | drawn (4 themes; light contrast unverified by a person) | in scope | built  |
| UI-163 | Prep session (SCR-087) /mancare/plan/pregatire | page | [VERIFY] | F-114 Batch-prep plan (Prep Session) | food | screens.md › SCR-087 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-164 | Recipe (SCR-088) /mancare/reteta/:id | page | [VERIFY] | F-115 Recipes with calories and macros per portion | food | screens.md › SCR-088 | drawn (4 themes; light contrast unverified by a person) | in scope | built  |
| UI-165 | Budget and time options (SCR-089) /mancare/plan/optiuni | page | [VERIFY] | F-116 Budget and time-friendly meal options | food | screens.md › SCR-089 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-166 | Meal ideas (SCR-090) /mancare/idei | page | [VERIFY] | F-117 Meal ideas fitting the calorie limit | food | screens.md › SCR-090 | drawn (4 themes); redrawn 2026-12-23 (goal-runner-design) | in scope | built |
| UI-167 | Grocery list (SCR-091) /mancare/cumparaturi | page | [VERIFY] | F-118 Grocery list from diary or plan | food | screens.md › SCR-091 | drawn (4 themes; light contrast unverified by a person) | in scope | built |
| UI-168 | Recipe link (SCR-092) /mancare/reteta/:id/link | page | [VERIFY] | F-119 Recipe links to any URL | food | screens.md › SCR-092 | drawn (4 themes; light contrast unverified by a person) | in scope | built |
| UI-169 | Tablet layout check (SCR-093) /setari/tableta | page | [VERIFY] | F-120 Watch, tablet and other device apps | composition | screens.md › SCR-093 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-170 | Weekly summary and recall (SCR-094) /rezumat-saptamanal | page | [VERIFY] | F-121 Weekly summary and recall | composition | screens.md › SCR-094 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-171 | Home-screen widget (SCR-095) /setari/widget | page | [VERIFY] | F-122 Home-screen widget | composition | screens.md › SCR-095 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-172 | Web app on a computer (SCR-096) /setari/calculator | page | [VERIFY] | F-123 Web app access | composition | screens.md › SCR-096 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-173 | Personalisation (SCR-097) /setari/personalizare | page | [VERIFY] | F-124 Personalisation (colours, customisable meals) | composition | screens.md › SCR-097 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-174 | Insights and long-term trend analysis (SCR-098) /mancare/tendinte | page | [VERIFY] | F-125 Insights and long-term trend analysis | food | screens.md › SCR-098 | drawn (4 themes; light contrast unverified by a person) | in scope | built |
| UI-175 | Health and fitness app and device sync (SCR-099) /setari/sincronizare-activitate | page | [VERIFY] | F-126 Health and fitness app and device sync | import | screens.md › SCR-099 | drawn (4 themes); redrawn 2026-12-23 (goal-runner-design) | in scope | not built |
| UI-176 | Kitchen Mode (step-by-step cooking view) (SCR-100) /mancare/reteta/:id/gatit | page | [VERIFY] | F-127 Kitchen Mode (step-by-step cooking view) | food | screens.md › SCR-100 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-177 | In-app recipe library (SCR-101) /mancare/retete | page | [VERIFY] | F-128 In-app recipe library | food | screens.md › SCR-101 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-178 | Goal-based custom meal plans (SCR-102) /mancare/plan/obiectiv | page | [VERIFY] | F-129 Goal-based custom meal plans | food | screens.md › SCR-102 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-179 | Grocery app syncing and delivery (SCR-103) /mancare/cumparaturi/livrare | page | [VERIFY] | F-130 Grocery app syncing and delivery | food | screens.md › SCR-103 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-180 | Recipe and grocery list sharing (SCR-104) /mancare/partajare | page | [VERIFY] | F-131 Recipe and grocery list sharing | food | screens.md › SCR-104 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-181 | Nutritionist or specialist collaboration (SCR-105) /specialist | page | [VERIFY] | F-132 Nutritionist or specialist collaboration | coaching | screens.md › SCR-105 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-182 | Specialist plan export (SCR-106) /specialist/export | page | [VERIFY] | F-133 Specialist plan export | coaching | screens.md › SCR-106 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-183 | Priority customer support (SCR-107) /setari/suport | page | [VERIFY] | F-134 Priority customer support | composition | screens.md › SCR-107 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-184 | Report a missing or wrong catalog product from a failed scan (SCR-108) /mancare/scanare/raportare | page | [VERIFY] | F-135 Report a missing or wrong catalog product from a failed scan | food | screens.md › SCR-108 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-185 | Realtime trainer-client chat with photos and video (SCR-109) /conversatie | page | [VERIFY] | F-136 Realtime trainer-client chat with photos and video | coaching | screens.md › SCR-109 | drawn (4 themes; light contrast unverified by a person) | in scope | not built |
| UI-186 | Training places and equipment (SCR-110) /antrenamente/locuri | page | [VERIFY] | F-052 Equipment profiles by training location | strength | screens.md › SCR-110 | drawn (4 themes; light contrast unverified by a person) | in scope | built |
| UI-187 | Notification delivery settings (SCR-111) /setari/notificari | page | [VERIFY] | F-009 Notification delivery (push and email) | platform | screens.md › SCR-111 | drawn (4 themes) | in scope | built |
| UI-188 | Meal reminders (SCR-112) /setari/mementouri | page | [VERIFY] | F-040 Remind clients about an unlogged meal | food | screens.md › SCR-112 | drawn (4 themes) | in scope | built |
| UI-189 | Daily coaching activity digest (SCR-113) /setari/rezumat-antrenor | page | [VERIFY] | F-072 Daily coaching activity digest | coaching | screens.md › SCR-113 | drawn (4 themes); copy proposed | in scope | not built |
| UI-190 | Share a day or meal as an image (SCR-114) /partajare | page | [VERIFY] | F-137 Share a day or meal as an image | composition | screens.md › SCR-114 | drawn (4 themes); web built (Task 473), phone is Task 909 | in scope | built |
| UI-191 | Membership (SCR-115) /setari/abonament | page | [VERIFY] | F-138 Cross-platform Premium entitlement | composition | screens.md › SCR-115 | drawn (4 themes); offer open (Questions 91, 133) | in scope | not built |
| UI-192 | Own recipes tab (SCR-072) /mancare/alimente-proprii | page | [VERIFY] | F-099 Custom foods and recipes creation | food | screens.md › SCR-072 | drawn (4 themes) | in scope | built |
| UI-193 | New recipe (SCR-072) /mancare/alimente-proprii | page | [VERIFY] | F-099 Custom foods and recipes creation | food | screens.md › SCR-072 | drawn (4 themes) | in scope | built |
| UI-194 | Add an ingredient (SCR-072) /mancare/alimente-proprii | dialog | [VERIFY] | F-099 Custom foods and recipes creation | food | screens.md › SCR-072 | drawn (4 themes) | in scope | unverified (dialog, no route) |
| UI-195 | Recipe with errors (SCR-072) /mancare/alimente-proprii | page | [VERIFY] | F-099 Custom foods and recipes creation | food | screens.md › SCR-072 | drawn (4 themes) | in scope | built |
| UI-196 | Menstrual cycle, log a day (SCR-123) /cont/ciclu | page | athlete | F-140 Menstrual cycle tracking | health | screens.md › SCR-123 | drawn (4 themes) | in scope | built |
| UI-197 | Menstrual cycle, history and sharing (SCR-123) /cont/ciclu | page | athlete | F-140 Menstrual cycle tracking | health | screens.md › SCR-123 | drawn (4 themes) | in scope | built |
| UI-198 | Menstrual cycle consent (SCR-123) /cont/ciclu | page | athlete | F-140 Menstrual cycle tracking | health | screens.md › SCR-123 | drawn (4 themes) | in scope | built |
| UI-199 | Client's shared cycle (SCR-042) | page | trainer | F-140 Menstrual cycle tracking | health | screens.md › SCR-042 | drawn (4 themes) | in scope | built |

Totals: 41 screens and dialogs, 85 components, 126 items; 41 drawn (UI-001 to UI-041, all screens; components not drawn separately). Added 2026-12-18: UI-138 to UI-145 (SCR-062 to SCR-068 and the scan fallback sheet of Task 334) and UI-146 (SCR-070 Reassign sets, Task 245, preview stage), each in 4 themes (`drawings/gen-ui-138-145.py`, `drawings/gen-ui-146.py`; dark glass drawn with `kit.py`, the other themes by `themes.py`); the totals above count the original 126 items. Added 2026-12-20: UI-147 to UI-186 (SCR-071 to SCR-110, 40 screens) in the default theme only, dark glass and dark solid (`drawings/gen-ui-147-159.py`, `gen-ui-160-173.py`, `gen-ui-174-186.py`; dark solid by `themes.py <src> <dst> dark-solid`); UI-010, UI-036 and UI-139 redrawn in the same two themes, their light drawings are stale. SCR-071 to SCR-110 have no detail section in `screens.md`; every figure or rule the sources do not give is drawn as sample text marked "exemplu" (goal `goals/draw-screens-2026-12-20.md` › Log). Roles of UI-147 to UI-186 are [VERIFY]. Scope: all 126 in scope, 0 partial, 0 out (parents named per component).

Notes: CMP-027 is deliberately unassigned (components.md). SCR-057 has a section and route RT-33 but no screen-index row: a gap in screens.md. Domain components with no parent named are marked by their screens. Role is derived, not stated: [VERIFY].
| UI-200 | Today checklist (SCR-146) /jurnal/lista | page | athlete | F-109 User-built weekly meal plan with drafts | composition | screens.md › SCR-146 | drawn (4 themes) | in scope | built |
| UI-201 | Body-stat calculator (SCR-147) /cont/calculator-corporal | page | any signed-in | F-141 Body measurements | body | screens.md › SCR-147 | drawn (4 themes) | in scope | built |
| UI-202 | Inquiries (SCR-145) /cont/cereri | page | any signed-in | F-078 Inquiries with accept or decline | discovery | screens.md › SCR-145 | drawn (4 themes) | in scope | built |
| UI-203 | Trainer plans (SCR-126) | page | trainer | F-011 Trainer-authored plans and assignments | coaching | screens.md › SCR-126 | drawn (4 themes) | in scope | built |
| UI-204 | Plan builder (SCR-126) | page | trainer | F-011 Trainer-authored plans and assignments | coaching | screens.md › SCR-126 | drawn (4 themes) | in scope | built |
| UI-205 | Assign a plan (SCR-126) | page | trainer | F-011 Trainer-authored plans and assignments | coaching | screens.md › SCR-126 | drawn (4 themes) | in scope | built |
| UI-206 | Assigned workouts (SCR-126) | page | athlete | F-011 Trainer-authored plans and assignments | coaching | screens.md › SCR-126 | drawn (4 themes) | in scope | built |
| UI-207 | Trainer food templates (SCR-132) | page | trainer | F-044 Trainer-shared food templates | food | screens.md › SCR-132 | drawn (4 themes) | in scope | built |
| UI-208 | New food template (SCR-132) | page | trainer | F-044 Trainer-shared food templates | food | screens.md › SCR-132 | drawn (4 themes) | in scope | built |
| UI-209 | Food from the trainer (SCR-132) | page | athlete | F-044 Trainer-shared food templates | food | screens.md › SCR-132 | drawn (4 themes) | in scope | built |
| UI-210 | Visitor share landing (SCR-128) /legatura/:token | page | any | F-026 Stories sharing experiment (O01) | discovery | screens.md › SCR-128 | drawn (4 themes) | in scope | built |
| UI-211 | What you share (SCR-137) /conexiuni/partajare | page | athlete | F-064 Review current sharing by recipient | consent | screens.md › SCR-137 | drawn (4 themes) | in scope | built |
