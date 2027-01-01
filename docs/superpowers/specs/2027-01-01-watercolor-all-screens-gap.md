> Read-only analysis made on a checkout older than pull requests 606 and 609. ADR-042 is Accepted and routine tables exist (Task 767): ignore the ADR-042 blocker. Re-check every claim against the code.

# Reps: gap between 44 design images and the code (read-only analysis, 2027-01-01)

Basis: every image viewed. Code compared mainly through each screen's Romanian strings plus targeted reads, not line by line; nothing was run or rendered. Items marked "verify" were not confirmed. Another session is editing apps/web styles and screens, so re-check before building.

Counts: 44 images = 41 distinct screens (3 have Bărbat + Femeie). 33 draw a painted image, 8 do not. Mâncare (food day) has no design. Cont is out of scope.

Already built (Task 1048; docs/adr/ADR-062): Watercolor tokens, both designs in light/dark, washes, card halos, floating nav, bundled fonts, and the drawn layouts of Astăzi, Adaugă aliment and Antrenament (without images). Tasks 1049-1054 are their leftovers, all `todo`. tasks.json still shows 1048 `in progress`.

Paths: W = apps/web/src, F = W/domains/food/ui, S = W/domains/strength/ui, CN = W/domains/consent/ui, CO = W/domains/coaching/ui, T = W/domains/transfer/ui, R = W/app/routes, M = apps/mobile/src/features. Strings are in packages/i18n/src/ro*.ts.

## 0. Shared components

- TopBar (W/app/TopBar.tsx, W/ui-kit/shell.css): the art shows a logo mark + "Reps", a back arrow in the bar (today BackControl sits in the content) and a round account button (keep the accessible name "Cont"). The 6 two-colour images instead centre a screen title with back + action (Antrenament: name, timer, Finalizează; Adaugă: title, meal chip). Logo mark differs between images (bars vs dumbbell): pick one.
- PrimaryNav (W/app/PrimaryNav.tsx): the current 5-item bar already matches the 38 later images. The 4-tab bar on the 6 images is a drafting difference: keep 5 (ADR-053). The current item is a tinted pill: done.
- Cards (W/ui-kit/Card.tsx, kit.css, designs.css): large radius and soft halo exist. Most screens use raw `section`, `strength__card`, `food__*`, `consent__list`, not Card. Move them to one card class.
- Buttons (Button.tsx, controls.css): full-width gradient pill primary (done by theme, verify), outline pill secondary, tinted-red pill danger, centred text links with a leading icon. Many `btn--secondary` links become icon list rows (Conexiuni, Antrenamente).
- New shared pieces: (a) **HeroImage/ScreenHeader** with 4 drawn variants: wide banner above title (Istoric, Idei, Locuri, Progres, card banners), centred round/square thumb above title (Doar energie, Invită, Export, Partajare), thumb beside title (Alimente proprii, Calendar, Caută, Mese, Obiective), badge overline + subtitle (Conexiuni, Lista de azi, Săptămâna). Recommend normalising to 2 (banner, thumb). (b) IconListRow (icon circle + chevron); extend ListRow.tsx. (c) Badge/chip (StatusTag, Chip). (d) Segmented control and pill choice (ChoiceGroup.tsx restyle). (e) Icon-only edit/delete button with accessible name. (f) Macro tiles, ProgressRing, MacroBar, WeekStrip, LineChart: exist; restyle only. (g) Dialog/BottomSheet: centred round thumb option (ConfirmDialog.tsx, Dialog.tsx, BottomSheet.tsx).
- Images: the app has none (no bitmap assets). CSP is `img-src 'self' data:` (apps/web/vite.config.ts:30), so art must be bundled, `alt=""`, never hot-linked. The screenshots are not usable assets: several have baked-in text or browser chrome (Idei, Export, Istoric, Alimente proprii, Invită, Lista). Clean art must be regenerated/exported. The service worker precaches all build files (W/app/pwa/sw.js), so compress; mobile needs the same assets.
- Icons: keep the app's own set (ADR-062 spec: no Material Symbols); add glyphs to packages/tokens/src/icons.ts.
- Never copy: truncated text (UI-D29), sample names/numbers/dates, mm/dd date fields, colour-only state.

## Screens
Format: Files / Change / Drawn-not-in-app [UI] [DATA] [INV=invented] / Keep (omitted by design) / Img.

### Today and progress

**Astăzi** (astazi-*). Files: R/JournalToday.tsx, W/app/dashboard/*, F/FoodDaySummary.tsx, S/WorkoutStartCard.tsx, M/dashboard. Change: banner in workout card, date right of title (verify what 1048 did). Missing: [UI] "În desfășurare" chip, "5 ex. · 32:14" (draft sets + startedAt); body-weight and weekly-volume tiles, trainer-access line with Gestionează (T1052; derive from F-141, sessions, sharing). [DATA] routine name (T1054/N2), "2 din 5" progress (T1051/N1). [INV] Bărbat/Femeie header switch, initials avatar, 4-tab bar. Keep: Lista de azi, Săptămâna, Istoric links; dashboard customise; other widgets; trainer-note link; empty/offline states. Img: yes.

**Progres**. Files: R/ProgressHub.tsx, dashboard presets (packages/shared/src/dashboard-presets.ts `progress`, whose order already equals the drawing), widgets-catalogue/more.tsx, M progress. Change: hero banner, card styling. Missing: [UI] hero, chart week labels. [INV] "Performanță & Ritm". Keep: customise, empty states. Img: yes.

**Istoric**. R/History.tsx, M/overview/HistoryScreen.tsx. Hero + pill periods + chart card above table. Missing: [UI] "total 42" badge. Keep: trend/insufficient-data text. Img: yes.

**Săptămâna**. R/WeeklySummary.tsx, week-parts.tsx, M/overview/WeeklyScreen.tsx. App shows only totals; art adds per-day food rows and per-session rows, week chips. Missing: [UI] per-day rows, per-session sets/reps (derivable; verify the read returns them). [DATA] session name (N2), minutes (N3). Keep: next-week control, empty states, save-as-image (summary-picture.ts). Img: yes.

**Lista de azi**. R/TodayChecklist.tsx, today-checklist.css. Near match; add header, counter "1/2", card grouping. [INV] "Planul tău zilnic". Keep: habit/item kinds, edit. Img: yes. Mobile: screen not found.

### Food

**Adaugă aliment** (adauga-aliment-*). F/LabelEntryScreen.tsx, PickedFood.tsx, CatalogSearch.tsx, RecentEntries.tsx, M/food/EntryScreen.tsx. Change: search bar on top, meal chip in header, segmented tabs, selected card with photo, "Adaugă la {meal}". Missing: [UI] tabs Recente/Favorite/Create (T1049; favourites and personal foods already stored); quick-suggestion rows with "+" (T1050; use recent entries, F-031 is off). [INV] per-food icons, "Porție standard". Keep: **Manual** tab and every label field, search tab behaviour, scan/label links, date, time, Nutri-Score, product facts, portion chips, wrong-product sheet. Img: yes (generic art, not a product photo).

**Mâncare (day)**: no design. F/FoodDayScreen.tsx: apply shared header/cards only; owner may generate it.

**Detalii intrare**. F/FoodEntryScreen.tsx, EntryDetailsFields.tsx. Header "Jurnal alimentar / Mâncare" + thumb, summary card with macro tiles, detail list, 2x2 action grid. Missing: [UI] "Porții măsurate" block here (data exists: `FoodEntry.personalFoodId`, ServingControls.tsx; only for personal-food entries). [INV] "Verificat" as a state (show only from real catalog data). Keep: favourite star, rating, meal move, full nutrient list, undo delete, "energy only" tag. Img: yes.

**Editează intrarea**. LabelEntryScreen.tsx (edit mode). Group into cards, energy result card, meal/date card at bottom (app puts it on top). Keep: extra nutrient fields, conflict panel, serving unit, catalog notices. Img: no.

**Doar energie**. F/EnergyOnlyScreen.tsx. Match; thumb, unit segmented, meal pills. Keep: all. Img: yes.

**Caută un produs**. F/CatalogSearchScreen.tsx, CatalogSearch.tsx, FavouriteStar.tsx. Match. Thumb, row badges, icon links. [INV] "instrucțiunea alimentară L-12" attribution (keep the app's text). Keep: truncated-result, 10-word and no-result messages. Img: yes.

**Scanează codul de bare**. F/BarcodeScanScreen.tsx, ScanFallbackSheet.tsx. Framed camera with corner marks and scan line, result row. [UI] "Activ" chip. The yogurt photo is a camera mock. Keep: fallback sheet, catalog report, own-food match, log amount. Img: no. Mobile: no scanner found.

**Alimente proprii**. F/PersonalFoodsScreen.tsx, RecipeTabs.tsx, ServingControls.tsx, M/food/PersonalFoodsScreen.tsx. List card + form card, segmented controls. Missing: [UI] count badge. [DATA/behaviour] Editează and Șterge on a food (the file header says editing/deleting is out) (N5). "Cod de produs" is behind F-028, which is off: keep hidden unless selected. Keep: log amount, servings, recipes tab, link to trainer foods. Img: yes.

**Alimente de la antrenor**. F/ReceivedTemplatesScreen.tsx. Match. Hero, badge, value table. Keep: all. Img: yes. Mobile: not found.

**Șabloane de alimente** (sabloane-trimise; trainer). F/TrainerTemplatesScreen.tsx. Match. [INV] "Activ" badge (no status field). Keep: confirm/discard dialogs, no-client state. Img: yes. Mobile: not found.

**Mese salvate**. F/SavedMealScreen.tsx, M same name. Meal cards with item line + kcal, save form. [INV] per-meal icons. Keep: empty states, messages. Img: yes.

**Idei de mese**. F/MealIdeasScreen.tsx, M same. Hero, filter card, remaining card, idea rows. Missing: [UI] time/cost chips (data exists: MealIdea.cookMinutes/costLevel, packages/domain-food/src/model/ideas.ts). [DATA or INV] recipe photos (N6; recommend ignore). Keep: tap-through to steps/ingredients (verify), other-unit count, no-goal state. Img: yes.

**Obiective**. F/GoalsScreen, GoalForm, GoalSection, TargetsSection, BudgetSection, MealTargetsSection.tsx; M/food/GoalsScreen.tsx. Near match; cards. Keep: trainer-set goal line, net carbs, fasting/water if mounted (verify), unit choice. Img: yes.

**Raport de nutriție**. F/NutritionReportScreen.tsx. Table card + period card. [UI] per-day macro averages beside totals. Keep: **Carbohidrați column**, entries-without-value counts, print CSS. Img: no.

**Analiza nutrienților**. F/AnalysisScreen.tsx. Match; overline + thumb. Keep: all. Img: yes (drawn thumb is blank: new art).

**Tendințe**. F/TrendsScreen.tsx, Sparkline.tsx. Period pills, coverage ring card, chart cards. [UI] ring (ProgressRing). Keep: other nutrient charts, table toggle, insufficient-data text. Img: no.

**Plan săptămânal**. F/PlanScreen.tsx (+ PlanBuilderScreen.tsx at its own route), M/food/PlanScreen.tsx. Day chips showing one day, meal cards with grams, "Plan nou" card. Missing: [UI] day selector; inline mini "Plan nou" (link/embed the builder). Keep: per-row options menu, discard guard, review/activate/save, slots, training-aware plan, recipes per meal, grocery/prep links. Img: no.

**Distribuie ca imagine**. F/StoryScreen.tsx, M same. Cards + styled preview (canvas drawing changes). [UI] "4:5 • HD" label (verify size). Keep: privacy toggles, messages. Img: no (preview only).

**Șterge intrarea** (dialog). FoodDayScreen.tsx / FoodEntryScreen.tsx via ConfirmDialog. [UI] name + kcal line. Img: no.

### Strength

**Antrenament activ** (antrenament-*). S/ActiveWorkoutScreen.tsx, RestTimerCountdown.tsx, dialogs.tsx, M/strength/ActiveWorkoutScreen.tsx. Layout built by 1048; add banner with "Exercițiul n din N" chip. Missing: [DATA] routine name in header (T1054/N2), "Anterior" column (T1053/N4; F-057 off), "Stare" with not-yet-done planned rows (N1). [UI] timer card styling. "Ultima dată" depends on F-057 (off). Keep: date field, unit, exercise menu (rest timer, reminder, rename), edit/delete set, add set/exercise, plates, discard, offline/unconfirmed states. Effort (F-050) and supersets/warm-up (F-046/049) are off. "Omite pauza" = existing "Oprește" (keep meaning). Img: yes.

**Antrenament în desfășurare** (dialog). S/ResumeOrDiscardDialog.tsx. Match + thumb. Keep: unconfirmed variant, close. Img: yes (tiny).

**Antrenament încheiat**. S/SessionScreen.tsx, CO/SessionCoachingPanel.tsx, M/strength/SessionScreen.tsx. Card per exercise with set count, icon actions, notes/comments cards. [UI] count badge. Keep: undo delete, trainer note editing, prep note, exercise links. Img: yes.

**Antrenamente**. S/WorkoutsScreen.tsx, M same. Hero card with start button, icon link rows, richer history cards. Missing: [UI] exercise count, time of day (confirmedAt). [DATA] title/name (N2), duration chip (N3). [INV] "Vezi tot" (app pages with "load more"). Keep: **Export CSV link** (not drawn), import offer, resume/unconfirmed cards, new-note tag, load more. Img: yes.

**Calendar**. S/CalendarScreen.tsx, M same. Month pill header, card grid, dots, chosen-day cards. [UI] exercise count. [DATA] names (N2). [INV] two dot colours. Keep: today marking, failure/empty states. Img: yes.

**Locuri de antrenament**. S/PlacesScreen.tsx, places.tsx. Match; hero, chips. Keep: rename, undo tag, choose place. Img: yes. Mobile: not found.

**Program de antrenament**. S/ScheduleScreen.tsx, M same. Day cards with type badge, week stepper pill, change panel. Types match (hard/easy/rest). Keep: override actions move/skip/retime (the art shows only intensity). Img: no.

**Activitate**. S/ActivityScreen.tsx, M same. Header card, DateStepper, form card, row list. Keep: conflict/unconfirmed states. Wrap row titles (art truncates). Img: yes.

### Connections and coaching

**Conexiuni**. CN/ConnectionsScreen.tsx, W/app/screens-coaching.tsx:93-118 (links), M/consent/ConnectionsScreen.tsx. Header card, trainer/client cards with initial circles, icon rows for the four links inside the trainer card. [UI] initials, icons. [INV] "Comunitate & Antrenament" (community is off), "Antrenor personal activ". Keep: sharing summary and client email lines, empty states, pending list, client tags. Img: yes.

**Cod de invitație**. CN/InvitationCodeScreen.tsx. Match + hero. [INV] "REPS-2025" format. Keep: expiry/rate-limit errors. Img: yes.

**Invită un client**. CN/InviteScreen.tsx, InviteLinkPanel.tsx. Match + thumb. Keep: all. Img: yes.

**Partajare cu antrenorul**. CN/SharingScreen.tsx. Category cards, history list. Keep: confirm dialogs, cycle sharing (W/domains/health/ui/CycleSharing.tsx), any other category and end-connection controls (verify), app's consent wording (do not take consent copy from the art). Img: yes.

**Ce partajezi**. CN/SharingOverviewScreen.tsx. Match; initials, category rows with badges. Keep: "Intrări din/până la" ranges. Img: yes. Mobile: not found.

**Planuri de antrenament**. CO/PlansScreen.tsx, AssignPlanScreen.tsx. Plan card + form. [UI] "Activ"/"Draft" badges are INV. [DATA] "Actualizat azi" (no updatedAt in CoachingPlan, domain-coaching/src/model/plan.ts) (N7). Keep: delete/discard dialogs, version text. Img: yes. Mobile: not found.

**Antrenamente primite**. CO/AssignedWorkoutsScreen.tsx. Match; week groups, date and moved chips. Keep: plan note. Img: yes. Mobile: not found.

**Chestionar săptămânal**. W/app/QuestionnairePrompt.tsx, QuestionnairePanel.tsx. Bottom sheet with thumb. Keep: "Răspunde" step, trainer name, validation, conflict message. Img: yes. Mobile: not found.

### Data transfer

**Export** (export-csv). T/ExportScreen, FoodExportSection, JournalExportSection.tsx; M/transfer. Three cards with icons. Art marks Antrenament tab; route is /cont/export (keep app behaviour). Keep: offline/progress/empty messages. Img: yes.

**Import CSV**. T/FileScreen.tsx, UndoImport.tsx, DraftKeeper.tsx; M/transfer/file-screen.tsx. Dashed drop zone, option pills, preview table, past imports. Keep: draft restore, other steps (columns, exercises, preview, result: restyle with same parts), activity import. Img: yes.

## New data / behaviour items (7)
1. N1 Planned exercise list and sets in the workout draft: "2 din 5", planned rows, "Stare", N total (T1051, part of T1053). Needs ADR-042 / Tasks 766, 767.
2. N2 Routine/workout name on draft and session (T1054; Astăzi, Antrenament, Antrenamente, Calendar, Săptămâna). Same dependency.
3. N3 Finished-session duration: WorkoutSession has only confirmedAt; forward migration, imports stay unknown.
4. N4 Previous values per set ("Anterior"): new read; today one previous set, and F-057 is off.
5. N5 Edit and delete a personal food: new command/migration (verify no existing path).
6. N6 Recipe photos: storage, rights, source. Recommend ignore.
7. N7 Plan "updated at" in the plan read (verify the column).
UI-only from stored data: favourites tab, quick rows, home tiles and access line, measured portions on entry, time/cost chips, per-day weekly rows.

## Conflicts and open questions (12)
1. The ADR-062 spec (docs/superpowers/specs/2027-01-01-watercolor-design.md) says no other screen changes layout. Record this new owner decision (amend ADR-062).
2. Design source: the artifact wins over repo and these images (CLAUDE.md). Add header, hero and row components to it first (with T1055).
3. Drawn Bărbat/Femeie header switch and initials: the spec lists them as mock content that must not ship. Keep the switch in Cont?
4. N1/N2 need ADR-042, still Proposed: owner acceptance.
5. Selection mismatch: scope-manifest lists F-028, F-031, F-050, F-057, F-059 as selected; packages/shared/src/features.ts has them NOT_SELECTED. The art needs F-057 (Anterior, Ultima dată) and F-028 (product code); T1050 could use F-031. Enable them?
6. Art assets: who produces clean files; one art per screen or Bărbat + Femeie (38 screens are drawn blue only); dark-mode treatment (art has white paper).
7. Legal, not blocking (CLAUDE.md): rights/provenance of AI-generated art. Warn owner, ask acknowledgement, suggest a legal item.
8. Art hosting and size: bundle only (QG-08, ADR-016, CSP). Precache grows; scripts/ci/bundle-size.mjs limits only start JS, so agree an image size cap.
9. Two drawing generations disagree (4 vs 5 tabs, header style, card style). Proposal: 5 tabs, later style, centred titles only on the task screens.
10. Invented text/facts must not ship (L-12 attribution, badges, slogans, status labels).
11. apps/mobile has no screen found for: Lista de azi, barcode scan, Locuri, Ce partajezi, Planuri, Antrenamente primite, both template screens, Chestionar. Build them, or web-only restyle? (verify)
12. Home weekly volume: how to combine kg and lb, and the "vs last week" definition. Also Mâncare and Cont have no design: confirm shared-style only for Mâncare.

## Proposed PR batches (dependency order)
Start after the audit-fix session has merged.
0. Decisions: answers to 1, 3-6, 11; ADR-062 amendment; artifact update (no app code).
1. Shared UI: header/back/account, card class, IconListRow, badges, segmented, icon actions, HeroImage with placeholder, icons (web + packages/ui-native).
2. Art assets + size cap + licence record; plug into HeroImage.
3. Food logging: Adaugă aliment (T1049, T1050), Doar energie, Editează, Detalii, Caută, Scan, Șterge dialog, Mâncare shared style.
4. Food planning and insight: Alimente proprii (look only), Mese, Idei, Obiective, Raport, Analiza, Tendințe, Plan, Distribuie, templates (2).
5. Strength look: Antrenamente, Calendar, Locuri, Program, Activitate, Sesiune, Resume dialog, Antrenament banner.
6. Today and progress: Astăzi (T1052), Progres, Istoric, Săptămâna, Lista de azi.
7. Connections and transfer: Conexiuni, invites, sharing (2), Planuri, Primite, Chestionar, Export, Import.
8. N5 and N7 (migrations, SQL with RLS).
9. After ADR-042: routine table (T767), N2, N1, N3, N4 (T1051, T1053, T1054), then F-057 if selected.
Batches 3-7 depend on 1-2 and can run in parallel (separate folders; ro-*.ts and shared CSS are the merge hotspots). Mobile parity ships inside each batch or as its own batch per answer 11.
