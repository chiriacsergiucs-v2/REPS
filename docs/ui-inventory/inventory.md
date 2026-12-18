# UI inventory

Sources: `docs/flow-05/screens.md` (screen index), `docs/flow-05/components.md` (components), `docs/flow-02/feature-register.md` (feature names), `docs/flow-10/scope-manifest.json` (scope).
Design: the "Reps" design-system artifact (owner decision): Fitness Glass, dark/light × glass/solid. Where it differs from `docs/flow-05/design-system.md` and `apps/web/src/ui-kit/tokens.css`, the artifact wins and the repo files need a same-PR correction (precedence).
Drawings: design canvas https://claude.ai/artifact/Wmi4CqvBEPiVDLMuk3Wh1p (UI-001 to UI-041 drawn, each in 4 themes: dark glass, dark solid, light glass, light solid; 166 artboards. Solid and light variants are generated from the dark glass drawings by `drawings/themes.py`, unverified for contrast by a person.)
Role is derived from route and owner domain, not stated in the register: [VERIFY].
Scope: `selected` in the manifest (35 features) equals `ELIGIBLE_FEATURES` in `apps/web/src/app/features.ts`. A screen is in scope if all its features are selected, partial if some; a component follows the screens that use it.

| id | name | type | role | features | domain | source | status | scope |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UI-001 | Sign in (SCR-001) /autentificare | page | signed-out | F-001 Accounts and sign-in | identity | screens.md › SCR-001 | drawn (3 artboards) | in scope |
| UI-002 | Account (SCR-002) /cont | page | any signed-in | F-001 Accounts and sign-in; F-023 Sheets CSV import; F-060 Export a personal workout history CSV | identity | screens.md › SCR-002 | drawn | in scope |
| UI-003 | Page not found (SCR-003) * | page | any | — | app | screens.md › SCR-003 | drawn | in scope (shell, no feature) |
| UI-004 | Journal today (SCR-010) /jurnal | page | athlete | F-017 Food journal day view and daily totals; F-018 Strength set logging with resume last set; F-019 Workout draft recovery; F-020 Coaching invitation and connection; F-098 Customizable home dashboard | app (composes food, strength, consent) | screens.md › SCR-010 | drawn | in scope |
| UI-005 | Food day (SCR-011) /mancare/:data | page | athlete | F-017 Food journal day view and daily totals; F-032 Copy a previous diary entry; F-033 Direct energy entry; F-091 Water tracking; F-092 Intermittent fasting timer; F-093 Personal calorie and macro goals; F-094 Nutrient values on food entries; F-095 Nutrient and water targets | food | screens.md › SCR-011 | drawn | in scope |
| UI-006 | Label entry (SCR-012) /mancare/adauga`, `/mancare/intrare/:id/editeaza | page | athlete | F-006 Food journal entry model; F-014 Manual label entry and portion calculation; F-032 Copy a previous diary entry; F-033 Direct energy entry | food | screens.md › SCR-012 | drawn | in scope |
| UI-007 | Energy only (SCR-013) /mancare/energie | page | athlete | F-033 Direct energy entry | food | screens.md › SCR-013 | drawn | in scope |
| UI-008 | Food entry (SCR-014) /mancare/intrare/:id | page | athlete | F-006 Food journal entry model; F-017 Food journal day view and daily totals; F-032 Copy a previous diary entry; F-033 Direct energy entry | food | screens.md › SCR-014 | drawn | in scope |
| UI-009 | Workouts (SCR-020) /antrenamente | page | athlete | F-018 Strength set logging with resume last set; F-019 Workout draft recovery; F-023 Sheets CSV import | strength | screens.md › SCR-020 | drawn | in scope |
| UI-010 | Active workout (SCR-021) /antrenamente/activ | page | athlete | F-004 Journal persistence and save confirmation; F-007 Exercise library; F-008 Workout session and set model; F-018 Strength set logging with resume last set; F-019 Workout draft recovery; F-048 Set-triggered rest timer; F-051 Plate breakdown for a target load; F-056 Personal exercise reminder | strength | screens.md › SCR-021 | drawn | in scope |
| UI-011 | Session (SCR-022) /antrenamente/sesiune/:id | page | athlete | F-004 Journal persistence and save confirmation; F-018 Strength set logging with resume last set; F-022 Trainer session notes; F-056 Personal exercise reminder; F-069 Client comments on workout sessions | strength + coaching slot | screens.md › SCR-022 | drawn | in scope |
| UI-012 | Calendar (SCR-023) /antrenamente/calendar/:luna | page | athlete | F-045 Completed workout calendar | strength | screens.md › SCR-023 | drawn | in scope |
| UI-013 | Choose an exercise (SCR-024) | dialog | athlete | F-007 Exercise library | strength | screens.md › SCR-024 | drawn | in scope |
| UI-014 | Plates per side (SCR-025) | dialog | athlete | F-051 Plate breakdown for a target load | strength | screens.md › SCR-025 | drawn | in scope |
| UI-015 | Rest timer (SCR-026) | dialog | athlete | F-048 Set-triggered rest timer | strength | screens.md › SCR-026 | drawn | in scope |
| UI-016 | Personal reminder (SCR-027) | dialog | athlete | F-056 Personal exercise reminder | strength | screens.md › SCR-027 | drawn | in scope |
| UI-017 | Rename exercise (SCR-028) | dialog | athlete | F-007 Exercise library | strength | screens.md › SCR-028 | drawn | in scope |
| UI-018 | Continue or discard (SCR-029) | dialog | athlete | F-008 Workout session and set model | strength | screens.md › SCR-029 | drawn | in scope |
| UI-019 | Connections (SCR-030) /conexiuni | page | athlete | F-020 Coaching invitation and connection; F-021 Per-category sharing and revocation; F-067 Pending coaching invitations; F-090 Trainer reads an authorized client journal | consent | screens.md › SCR-030 | drawn | in scope |
| UI-020 | Invitation code (SCR-031) /invitatie` (no fragment) | page | athlete | F-020 Coaching invitation and connection | consent | screens.md › SCR-031 | drawn | in scope |
| UI-021 | Invitation (SCR-032) /invitatie#<token>` (fragment; RV3-001) | page | athlete | F-001 Accounts and sign-in; F-002 Pair relationship and consent-grant model; F-020 Coaching invitation and connection | consent | screens.md › SCR-032 | drawn | in scope |
| UI-022 | Sharing with a trainer (SCR-033) /conexiuni/antrenor/:relatieId | page | athlete | F-002 Pair relationship and consent-grant model; F-021 Per-category sharing and revocation | consent | screens.md › SCR-033 | drawn | in scope |
| UI-023 | Confirm sharing change (SCR-034) | dialog | athlete | F-021 Per-category sharing and revocation | consent | screens.md › SCR-034 | drawn | in scope |
| UI-024 | Invite a client (SCR-040) /conexiuni/invita | page | trainer | F-020 Coaching invitation and connection | consent | screens.md › SCR-040 | drawn | in scope |
| UI-025 | Pending invitations (SCR-041) /conexiuni/invitatii | page | trainer | F-020 Coaching invitation and connection; F-067 Pending coaching invitations | consent | screens.md › SCR-041 | drawn | in scope |
| UI-026 | Client page (SCR-042) /conexiuni/client/:relatieId | page | trainer | F-020 Coaching invitation and connection; F-021 Per-category sharing and revocation; F-068 Pinned trainer preparation note; F-090 Trainer reads an authorized client journal | app (F-090; consent header, strength list, coaching slot) | screens.md › SCR-042 | drawn | in scope |
| UI-027 | Preparation note (SCR-043) | dialog | trainer | F-068 Pinned trainer preparation note | coaching | screens.md › SCR-043 | drawn | in scope |
| UI-028 | Client session (trainer) (SCR-044) /conexiuni/client/:relatieId/sesiune/:sesiuneId | page | trainer | F-021 Per-category sharing and revocation; F-022 Trainer session notes; F-048 Set-triggered rest timer; F-056 Personal exercise reminder; F-069 Client comments on workout sessions; F-090 Trainer reads an authorized client journal | app (F-090; strength read view, coaching slot) | screens.md › SCR-044 | drawn | in scope |
| UI-029 | Client food day (trainer) (SCR-045) /conexiuni/client/:relatieId/mancare/:data | page | trainer | F-003 Server-side authorization on every protected request; F-017 Food journal day view and daily totals; F-021 Per-category sharing and revocation; F-090 Trainer reads an authorized client journal; F-093 Personal calorie and macro goals | food | screens.md › SCR-045 | drawn | in scope |
| UI-030 | Import 1/5 file and format (SCR-050) /cont/import | page | athlete | F-023 Sheets CSV import | transfer | screens.md › SCR-050 | drawn | in scope |
| UI-031 | Import 2/5 columns (SCR-051) /cont/import/coloane | page | athlete | F-023 Sheets CSV import | transfer | screens.md › SCR-051 | drawn | in scope |
| UI-032 | Import 3/5 exercises (SCR-052) /cont/import/exercitii | page | athlete | F-023 Sheets CSV import | transfer | screens.md › SCR-052 | drawn | in scope |
| UI-033 | Import 4/5 preview (SCR-053) /cont/import/previzualizare | page | athlete | F-023 Sheets CSV import | transfer | screens.md › SCR-053 | drawn | in scope |
| UI-034 | Import 5/5 result (SCR-054) /cont/import/rezultat | page | athlete | F-023 Sheets CSV import | transfer | screens.md › SCR-054 | drawn | in scope |
| UI-035 | Export workouts (SCR-055) /cont/export | page | athlete | F-060 Export a personal workout history CSV | transfer | screens.md › SCR-055 | drawn | in scope |
| UI-036 | Goals and targets (SCR-056) /mancare/obiective | page | athlete | F-093 Personal calorie and macro goals; F-095 Nutrient and water targets | food | screens.md › SCR-056 | drawn | in scope |
| UI-037 | Health consent (SCR-057) /cont/acord | page | any signed-in | F-001 Accounts and sign-in | identity | screens.md › SCR-057 (no index row) | drawn | in scope |
| UI-038 | Privacy notice (SCR-058) /confidentialitate | page | any | F-001 Accounts and sign-in | app (legal) | screens.md › SCR-058 | drawn | in scope |
| UI-039 | About (SCR-059) /despre | page | any | F-001 Accounts and sign-in | app (legal) | screens.md › SCR-059 | drawn | in scope |
| UI-040 | Exercise history (SCR-060) /antrenamente/exercitiu/:id | page | athlete | F-055 Estimated one-rep max; F-096 Personal records per exercise; F-097 Exercise progress graph | strength | screens.md › SCR-060 | drawn | in scope |
| UI-041 | Admin (SCR-061) /admin | page | admin | F-001 Accounts and sign-in | app | screens.md › SCR-061 | drawn | in scope |
| UI-042 | AppShell (CMP-001) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope (shell, no screen) |
| UI-043 | TopBar (CMP-002) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope |
| UI-044 | PrimaryNav (CMP-003) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope (shell, no screen) |
| UI-045 | StatusBanner (CMP-004) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope |
| UI-046 | RouteGuard (CMP-005) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope (shell, no screen) |
| UI-047 | RouteErrorBoundary (CMP-006) | component (shared) | — | — | app | components.md › §2 | not drawn | in scope (shell, no screen) |
| UI-048 | Button (CMP-010) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope (shell, no screen) |
| UI-049 | TextField (CMP-011) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-050 | Dialog (CMP-012) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-051 | ConfirmDialog (CMP-013) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-052 | NumberField (CMP-014) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-053 | ToastRegion + `useToast` (CMP-015) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-054 | ChoiceGroup (CMP-016) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-055 | Checkbox (CMP-017) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-056 | FieldError + ErrorSummary (CMP-018) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-057 | EmptyState (CMP-019) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-058 | LoadingState (CMP-020) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope (shell, no screen) |
| UI-059 | ListRow (CMP-021) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-060 | DateStepper (CMP-022) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-061 | SaveStatus (CMP-023) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-062 | ConflictPanel (CMP-024) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-063 | DeniedState (CMP-025) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-064 | MenuButton (CMP-026) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-065 | Icon set (CMP-028) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope (shell, no screen) |
| UI-066 | StatusTag (CMP-029) | component (shared) | — | — | shared | components.md › §2 | not drawn | in scope |
| UI-067 | SignInForm (CMP-060) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-068 | AccountPanel (CMP-061) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-069 | DayTotals (CMP-100) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-070 | FoodEntryList (CMP-101) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-071 | LabelEntryForm (CMP-102) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-072 | EnergyPreview (CMP-103) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent CMP-102, SCR-012) |
| UI-073 | AddFoodMenu (CMP-104) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-074 | EnergyOnlyForm (CMP-105) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-075 | FoodEntryDetails (CMP-106) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-076 | NutrientList (CMP-107) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-077 | ExerciseBlock (CMP-120) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-078 | ExerciseMenu (CMP-121) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent CMP-026, SCR-021) |
| UI-079 | SetForm (CMP-122) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-080 | SetList (CMP-123) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-081 | PrefillHint (CMP-124) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent CMP-122, SCR-021) |
| UI-082 | RestTimerBar (CMP-125) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-083 | ReminderCue (CMP-126) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-021, SCR-022) |
| UI-084 | ExercisePicker (CMP-127) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-085 | PlateCalculator (CMP-128) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-086 | RestTimerSettingsForm (CMP-129) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-026) |
| UI-087 | SessionList (CMP-132) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-088 | MonthCalendar (CMP-133) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-089 | RecordList (CMP-187) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-090 | ProgressLine (CMP-188) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-091 | WorkoutStartCard (CMP-134) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-092 | ResumeOrDiscardDialog (CMP-135) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-093 | SessionDetail (CMP-136) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-094 | TrainerList (CMP-160) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-095 | ClientList (CMP-161) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-096 | InvitationCodeForm (CMP-162) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-097 | InvitationAcceptance (CMP-163) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-098 | CategoryShareRow (CMP-164) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-099 | GrantHistoryList (CMP-165) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-100 | InviteForm (CMP-166) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-101 | InviteLinkPanel (CMP-167) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-102 | PendingInvitationList (CMP-168) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-103 | ConnectedBanner (CMP-169) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-104 | SharingSummary (CMP-170) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-105 | SessionCoachingPanel (CMP-180) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-106 | NoteList (CMP-181) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-042, SCR-044) |
| UI-107 | NoteComposer (CMP-182) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-044) |
| UI-108 | CommentList (CMP-183) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-044) |
| UI-109 | CommentComposer (CMP-184) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-044) |
| UI-110 | PreparationNoteCard (CMP-185) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-042) |
| UI-111 | PreparationNoteForm (CMP-186) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-043) |
| UI-112 | ImportWizard (CMP-200) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-113 | CsvFilePicker (CMP-201) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-050) |
| UI-114 | RawRowsTable (CMP-202) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-115 | FormatChoices (CMP-203) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-050) |
| UI-116 | ColumnMappingForm (CMP-204) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-051) |
| UI-117 | ExerciseLinkList (CMP-205) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-052) |
| UI-118 | ImportPreviewTable (CMP-206) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-053) |
| UI-119 | RowResolutionDialog (CMP-207) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-053) |
| UI-120 | ImportSummary (CMP-208) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-054) |
| UI-121 | ExportPanel (CMP-209) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-055) |
| UI-122 | ConsentStep (CMP-210) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-057) |
| UI-123 | ConsentSection (CMP-211) | component (domain) | — | — | per screen | components.md | not drawn | in scope |
| UI-124 | ConsentWithdrawnBanner (CMP-212) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent journal routes, SCR-010) |
| UI-125 | ReminderForm (CMP-130) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-027) |
| UI-126 | RenameExerciseForm (CMP-131) | component (domain) | — | — | per screen | components.md | not drawn | in scope (parent SCR-028) |
| UI-127 | Trainer home (SCR-069) /conexiuni/panou | page | trainer | F-067 Pending coaching invitations; F-068 Pinned trainer preparation note; F-090 Trainer reads an authorized client journal; F-093 Personal calorie and macro goals; F-098 Customizable home dashboard | app (composes consent, coaching, strength, food) | screens.md › SCR-069 | not drawn (widgets drawn in the dashboard canvas https://claude.ai/artifact/2ynTTh6Z5SRx62vDRhbPJr) | in scope |
| UI-128 | DashboardGrid (CMP-213) | component (app) | — | — | app | components.md | not drawn | in scope (parents SCR-010, SCR-069) |
| UI-129 | WidgetFrame (CMP-214) | component (app) | — | — | app | components.md | not drawn | in scope (parents SCR-010, SCR-069) |
| UI-130 | AddWidgetSheet (CMP-215) | component (app) | — | — | app | components.md | not drawn | in scope (parents SCR-010, SCR-069) |
| UI-131 | Card (CMP-216) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/Card`) | in scope (parents CMP-214, CMP-134, CMP-185) |
| UI-132 | StatTile (CMP-217) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/StatTile`) | in scope (parents SCR-010, SCR-069) |
| UI-133 | MacroBar (CMP-218) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/MacroBar`) | in scope (parents SCR-010, SCR-011) |
| UI-134 | Chip (CMP-219) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/Chip`) | in scope (parents SCR-030, SCR-069) |
| UI-135 | WeekStrip (CMP-220) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/WeekStrip`) | in scope (parents SCR-010) |
| UI-136 | BottomSheet (CMP-221) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/BottomSheet`) | in scope (parents CMP-215) |
| UI-137 | Banner (CMP-222) | component (shared) | — | — | shared | components.md | drawn (design-system artifact `components/Banner`) | in scope (parents SCR-010, SCR-069) |
| UI-138 | Activity (SCR-062) /antrenamente/activitate | page | athlete | F-018 Strength set logging with resume last set | strength | screens.md › SCR-062 | drawn | in scope |
| UI-139 | Weekly summary (SCR-063) /saptamana | page | athlete | F-017 Food journal day view and daily totals; F-018 Strength set logging with resume last set | app | screens.md › SCR-063 | drawn | in scope |
| UI-140 | Nutrition report (SCR-064) /mancare/raport | page | athlete | F-017 Food journal day view and daily totals | food | screens.md › SCR-064 | drawn | in scope |
| UI-141 | History (SCR-065) /istoric | page | athlete | F-017 Food journal day view and daily totals; F-018 Strength set logging with resume last set | app | screens.md › SCR-065 | drawn | in scope |
| UI-142 | Saved meals (SCR-066) /mancare/mese | page | athlete | F-017 Food journal day view and daily totals | food | screens.md › SCR-066 | drawn | in scope |
| UI-143 | Nutrient analysis (SCR-067) /mancare/analiza | page | athlete | F-017 Food journal day view and daily totals; F-094 Nutrient values on food entries | food | screens.md › SCR-067 | drawn | in scope |
| UI-144 | Routine items (SCR-068) /mancare/rutine | page | athlete | F-017 Food journal day view and daily totals | food | screens.md › SCR-068 | drawn | in scope |
| UI-145 | Scan fallback sheet (Task 334, PT-631) | dialog | athlete | F-017 Food journal day view and daily totals | food | planning Task 334 (no screen id yet) | drawn | in scope |
| UI-146 | Reassign sets (SCR-070) /antrenamente/exercitiu/:id/muta-seturi | page | athlete | F-054 Reassign exercise history | strength | screens.md › SCR-070 | drawn (preview stage) | in scope |

Totals: 41 screens and dialogs, 85 components, 126 items; 41 drawn (UI-001 to UI-041, all screens; components not drawn separately). Added 2026-12-18: UI-138 to UI-145 (SCR-062 to SCR-068 and the scan fallback sheet of Task 334) and UI-146 (SCR-070 Reassign sets, Task 245, preview stage), each in 4 themes (`drawings/gen-ui-138-145.py`, `drawings/gen-ui-146.py`; dark glass drawn with `kit.py`, the other themes by `themes.py`); the totals above count the original 126 items. Scope: all 126 in scope, 0 partial, 0 out (parents named per component).

Notes: CMP-027 is deliberately unassigned (components.md). SCR-057 has a section and route RT-33 but no screen-index row: a gap in screens.md. Domain components with no parent named are marked by their screens. Role is derived, not stated: [VERIFY].
