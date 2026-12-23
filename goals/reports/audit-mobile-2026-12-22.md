# Mobile audit ledger, 2026-12-22

Goal: `goals/audit-mobile-2026-12-22.md`. Scope: `apps/mobile`, `packages/ui-native`, `packages/tokens` and the shared code a mobile path uses. Nothing was fixed, rendered or run on a device; "unverified" means it needs a rendered screen.

## Map summary

- 115 source findings, 14 merged as duplicates, 101 rows. Sources: T1, T2a-c, T3, T4, T5.
- Paths without a root are under `apps/mobile/src/features/`; `app/`, `session/` and `platform/` are under `apps/mobile`.
- Waves: W1 = `packages/ui-native` and `packages/tokens`; W2 = food, dashboard, overview; W3 = strength, coaching; W4 = the rest. A row that touches the kit is W1; a row spanning several other areas is W4.
- Host re-check: every Must and every `auto` row was re-read at the cited symbol. L-6 rests on the audit's router probe, not rerun. No tests were run.

## Must

| id | tier | route | wave | sources | file and symbol | case | smallest fix | state |
|---|---|---|---|---|---|---|---|---|
| L-1 | Must | build | W4 | T1-1 | session/session.tsx `SessionProvider` restore effect, `signedIn` | Version check and command resend run in parallel, so an unsupported build still resends (C-PL-05) | Return the check result; `resendAndKeep` only when supported, both call sites | fixed (wave 4) |
| L-2 | Must | build | W4 | T1-2, T2b-3 | session/session.tsx restore effect; platform/device-store.ts `purgeImportRecordsExcept` | No mobile caller: another account's import draft and result stay on the phone (D-472) | Call `transferData.purgeImportRecordsExcept(accountId or null)` after restore | fixed (wave 4) |
| L-3 | Must | build | W3 | T2a-1 | strength/ActiveWorkoutScreen.tsx `finish`, `saveSet`, `discard`, `persist` | Only Finish is disabled while `finishDraft` runs; a set saved in that window is lost | Draft read-only while `busy` (also discard, timer stop) | fixed (wave 3) |
| L-4 | Must | build | W3 | T2a-2 | strength/ActiveWorkoutScreen.tsx `RenamePanel onRenamed`; ExercisePanels.tsx `RenamePanel.save` | Stale `active` persisted after rename drops sets saved meanwhile | Re-read the draft (`loadDraft`), then apply the rename | fixed (wave 3) |
| L-5 | Must | build | W2 | T2a-3 | food/DayScreen.tsx `restore`; food/WaterSection.tsx `restore` | Undo row cleared before the result: offline or failed Undo cannot be repeated | `setUndo(null)` only when `restored.ok` | fixed (wave 2) |
| L-6 | Must | build | W4 | T2b-1 | app/_layout.tsx `Routes` `Stack.Protected`; app/index.tsx | Signed in, "/" exists only as the guarded welcome screen: "Unmatched Route" (jest router probe; device unverified) | Make "/" resolve when signed in (guard on root `index` must change); harness test with the real tree | fixed (wave 4) |
| L-7 | Must | owner | W4 | T2b-2 | platform/setup.ts `setupPlatform`; backend.ts `currentSession`; platform/links.ts `takeSignIn` | Cold-start `reps://#access_token=..` is adopted before the stored session: any app can swap the account; warm link also passes while restore runs | Owner Q1; then adopt only with no stored session and hold warm links until restore ends, or drop link sign-in | fixed (wave 4) |
| L-8 | Must | build | W3 | T2c-1 | coaching/prep-note.tsx `PreparationNote` | Failed cue read shows "no note" and pin; typed text can then be replaced by the server cue | Error branch with retry before the pin branch | fixed (wave 3) |
| L-9 | Must | build | W1 | T3-1 | ui-native StatusBanner, Banner, KitState; food/NoteLine; RetryBlock; plain alert texts | `accessibilityLiveRegion` is Android-only: errors and results are silent on iOS | Announce via `AccessibilityInfo.announceForAccessibility` (iOS); route alert texts through it | fixed (wave 1) |
| L-10 | Must | build | W1 | T3-2, T3-3, T2b-4 | ui-native/ListRow.tsx `ListRow`; food/DayScreen entry rows | Label = title only (subtitle never read); nested `trailing` button likely unreachable by VoiceOver (unverified) | Label = title + subtitle; `trailing` as sibling of the Pressable | fixed (wave 1) |
| L-11 | Must | build | W1 | T3-4 | ui-native/BottomSheet.tsx; dashboard/Host.tsx add-widget sheet | No escape action and no footer in Host: VoiceOver cannot close the sheet (unverified) | `onAccessibilityEscape={onClose}`; cancel button in Host | fixed (wave 1) |
| L-12 | Must | build | W1 | T3-5, T3-6, T4-1, T2b-6 | (tabs)/_layout.tsx `tabBarActiveTintColor`; ui-native/ChoiceGroup stack; features/ui.tsx `Toggle`; strength/CalendarScreen; transfer/preview-screen status; app/index.tsx wordmark | `brand` #92e82a as text or ring on light themes is 1.3-1.5:1 | Use existing `focus`/`ok` token (#2f6b00 light, brand on dark); `brand` stays a fill | fixed (wave 1) |
| L-13 | Must | build | W1 | T3-7 | ui-native TextField, ErrorCaption, ChoiceGroup, Checkbox; features/ui.tsx `NoteField` | Field errors are not tied to the control nor announced | `errorText` as `accessibilityHint` and announce on appear | fixed (wave 1) |
| L-14 | Must | build | W4 | T4-2, T2b-5 | (tabs)/_layout.tsx `Tabs.Screen` (five) | No `tabBarIcon`: expo-router draws a "⏷" glyph on every tab (render unverified) | `tabBarIcon: () => null` now; icons per Q8 | fixed (wave 4) |
| L-15 | Must | build | W4 | T4-3 | transfer/shared.tsx `WizardPage`; transfer/preview-screen.tsx row `Modal` | Bare ScrollView, no insets: title under the notch, buttons under the home indicator | Render through kit `Screen scroll` | fixed (wave 4) |

## Should

| id | tier | route | wave | sources | file and symbol | case | smallest fix | state |
|---|---|---|---|---|---|---|---|---|
| L-16 | Should | build | W4 | T1-3 | transfer/resend.ts `resendAndKeep`; session.tsx | Kept result of a resent import is never read back after restart | `readSentImport` then `keepSentImport` in the restore effect (with L-2) | fixed (wave 4) |
| L-17 | Should | build | W4 | T1-4 | features/routes.ts `SIGN_IN_ROUTE`; app/_layout.tsx; session.tsx | `unauthenticated` replaces to `/sign-in`, which is guarded while the account stays set (device unverified) | Add `sessionEnded()` with the web rules | fixed (wave 4) |
| L-18 | Should | build | W3 | T1-5 | strength/ReassignScreen.tsx `coachingData.listSessionNotes` | Forbidden edge strength -> coaching (domains.md) | Inject `sessionNoteCounts` from the route | fixed (wave 3) |
| L-19 | Should | build | W4 | T1-6 | tests/architecture/rules.ts `checkBoundaries`; eslint.config.js | Domain matrix not applied to mobile feature folders | Apply MATRIX to mobile domain folders after L-18; line in domains.md | fixed (wave 4) |
| L-20 | Should | build | W3 | T2a-4 | strength/ActiveWorkoutScreen.tsx set undo / `restore` | Undo changes a frozen draft; Retry sends another payload under the held operation id | Hide undo while frozen | fixed (wave 3) |
| L-21 | Should | build | W2 | T2a-5 | food/PersonalFoodsScreen.tsx `servingRows` | Failed `listServings` shows as "no servings" (QG-15) | Pass load state; `RetryBlock` on error | fixed (wave 2) |
| L-22 | Should | build | W2 | T2a-6 | food/EntryDetailScreen.tsx, RepeatEntryScreen.tsx load | Any read error says the entry is missing; no retry | Missing only on `not_found`; else message and Retry | fixed (wave 2) |
| L-23 | Should | build | W2 | T2a-7 | food/EntryScreen.tsx conflict block | Energy-only entry: "mine" is empty | Show typed energy value and unit | fixed (wave 2) |
| L-24 | Should | build | W2 | T2a-8 | food/FastingSection.tsx `revise`, `editing` | After `stale_revision` the form keeps the old revision; every save conflicts | Set `editing` from `current`, or close the form | fixed (wave 2) |
| L-25 | Should | build | W2 | T2a-9 | food/EntryScreen.tsx `back` | Android back / iOS swipe skips the discard confirm (device unverified) | `usePreventRemove` with the same logic | fixed (wave 2) |
| L-26 | Should | build | W3 | T2c-2 | coaching/prep-note.tsx `remove`, `undo`, `setHidden` | Failed delete/undo is silent; retry uses a new operation id (BR-019) | Keep one id per action; show typed message | fixed (wave 3) |
| L-27 | Should | build | W3 | T2c-3 | coaching/client-screen.tsx `Workouts.showMore` | Double press hides "load more" while older sessions remain | Ref in-flight guard; drop late answer | fixed (wave 3) |
| L-28 | Should | build | W4 | T2c-4 | consent/InvitationScreen.tsx, InvitationCodeScreen.tsx already_connected | Empty name: "Ai deja o conexiune cu ." | Text without the name (new key) | fixed (wave 4) |
| L-29 | Should | build | W4 | T2c-5 | consent/PendingInvitationsScreen.tsx `run` | Replayed reissue (`secretsWithheld`) shows neither code nor message | Show `invite.withheld` with reissue | fixed (wave 4) |
| L-30 | Should | build | W4 | T2c-6 | transfer/shared.tsx `confirmCancel`; step effects | Cancel on step 3-4 may bounce back to /import (unverified) | Redirect only from the focused screen; router test or device check | fixed (wave 4) |
| L-31 | Should | build | W4 | T2c-7 | transfer/preview-screen.tsx `shown.map`; exercises-screen.tsx | Every CSV row rendered in a ScrollView, no virtualization (effect unverified) | FlatList or paged; row limit is Q9 | fixed (wave 4: preview; second pass: exercise labels and picker); scroll effect unverified on a device |
| L-32 | Should | owner | W1 | T3-8 | `cardBorder` on TextField, Checkbox, secondary Button, `NoteField` | Control edge 1.1-2.0:1, needs 3:1 | Q2: control-border token in the artifact | fixed (wave 1) |
| L-33 | Should | build | W1 | T3-9 | ui-native/ChoiceGroup pills; features/ui.tsx `Toggle`; strength/CalendarScreen ring | Selection shown by colour only | Check mark on selected; `ok` for light ring | fixed (wave 1) |
| L-34 | Should | build | W1 | T3-10 | ui-native/ChoiceGroup radios | State sent as `selected`, radios expose `checked` (unverified) | Add `checked: selected` | fixed (wave 1) |
| L-35 | Should | build | W1 | T3-11 | DayScreen, WaterSection, ActiveWorkoutScreen, session-coaching, SharingScreen buttons | Several buttons with the same name, no item context | `Button accessibilityLabel` with item text through `t()` | fixed (wave 1) |
| L-36 | Should | build | W1 | T3-12 | `AppText variant="title"` screens; ui-native/ConfirmDialog title | Titles lack the header role | Set `header` role in AppText for `title` (or per screen) | fixed (wave 1) |
| L-37 | Should | build | W4 | T3-13 | ActiveWorkoutScreen panels/undo; session-coaching composer; DayScreen, WaterSection undo | No focus move or announcement for opened forms and undo rows | Announce "deleted"; focus opened panel heading | fixed (wave 4) |
| L-38 | Should | build | W1 | T3-14 | ui-native ConfirmDialog, BottomSheet; DateField iOS sheet; app/index.tsx | No scroll at large text: buttons off screen (unverified) | ScrollView with max height; `<Screen scroll>` on welcome | fixed (wave 1) |
| L-39 | Should | build | W4 | T3-15 | DayScreen date row; CalendarScreen month row; ActiveWorkoutScreen row buttons | Non-wrapping rows clip at large text (unverified) | `flexWrap: 'wrap'` | fixed (wave 4) |
| L-40 | Should | owner | W4 | T3-16 | apps/mobile/app.json `orientation` | Locked to portrait (WCAG 1.3.4) | Q3 | dropped (owner: stay portrait) |
| L-41 | Should | build | W1 | T3-17 | ui-native Checkbox, ChoiceGroup, TextField, DateField; features/ui.tsx `Toggle` | Targets 24-42pt, under 44pt | `minHeight: 44` | fixed (wave 1) |
| L-42 | Should | build | W1 | T3-18 | ui-native/BottomSheet; transfer/preview-screen `RowDialog` slide | Slides ignore Reduce Motion (unverified) | Hook on `isReduceMotionEnabled`; `fade`/`none` | fixed (wave 1) |
| L-43 | Should | owner | W1 | T3-19 | ui-native/Surface; app/_layout.tsx `GlassBlur` | One BlurView per card and row; cost not measured | Q4 | dropped (Q4: measure blur first, gap) |
| L-44 | Should | build | W4 | T3-21 | (tabs)/_layout.tsx `tabBarStyle` | Translucent tab bar, no navigation theme: dark-glass labels may be unreadable (unverified) | Opaque `tabBarStyle` colour or a navigation theme; device check | fixed (wave 4) |
| L-45 | Should | build | W2 | T4-4 | food/DayScreen.tsx `FoodDayScreen`; MoreLinks.tsx | Entries sit below up to 9 buttons (drawing UI-005) | Entries under the add control; goals and links after | fixed (wave 2) |
| L-46 | Should | build | W1 | T4-5 | strength/ActiveWorkoutScreen exercise block; food/DayScreen entry row; ui-native | No MenuButton (CMP-026/121): about 20 equal buttons | Native MenuButton on BottomSheet | fixed (wave 1) |
| L-47 | Should | build | W3 | T4-6 | strength/ActiveWorkoutScreen.tsx `panel` | Panels (UI-013..017 dialogs) render inline far from the button (unverified) | Open in `BottomSheet` | fixed (wave 3) |
| L-48 | Should | build | W2 | T4-7 | dashboard/views.tsx `FoodToday`, `WorkoutStart` | No add-food or start-workout action (UI-004, CMP-134) | Primary add button; start/resume action | fixed (wave 2) |
| L-49 | Should | build | W1 | T4-8 | ui-native/StatusBanner.tsx, Banner.tsx | Error vs info differs by border colour only | Tone mark plus `error` border | fixed (wave 1) |
| L-50 | Should | build | W4 | T4-9 | Delete/discard buttons in food, strength, coaching screens | Destructive actions look like ordinary secondary buttons | `variant="danger"` | fixed (wave 4) |
| L-51 | Should | build | W1 | T4-10, T3-20, T2b-8 | ui-native/BottomSheet.tsx | No scrim, 8-62% fill, no scroll, no bottom inset (unverified) | Opaque `surface100` base (a scrim token would be an artifact change), inset, ScrollView | fixed (wave 1) |
| L-52 | Should | build | W1 | T4-11, T2b-7 | ui-native/Screen.tsx; transfer/shared.tsx `WizardPage`; BottomSheet | No keyboard handling: iOS keyboard can cover fields and save (unverified) | `automaticallyAdjustKeyboardInsets`; device check | fixed (wave 1) |
| L-53 | Should | owner | W4 | T4-12 | `action.back` across features; ActiveWorkoutScreen | Back at top on some screens, bottom on others, none on active workout | Q6 | fixed (second pass added sign-in code step and loading branches); unverified on a device |
| L-54 | Should | auto | W4 | T5-1 | food/shared.ts `commandMessage`, WaterSection `waterMessage`, FastingSection `fastMessage`, TargetsSection `targetMessage`, GoalsScreen and TrainerGoalForm `goalMessage` | Four shared error kinds mapped again beside `baseCommandMessage` (food/forms.ts); re-read: same keys | `baseCommandMessage(error) ?? own`; TrainerGoalForm checks `consent_required` first. Evidence: `grep -rn baseCommandMessage` = 4 users today; food-screens, food-sections, coaching-goal-form tests | fixed (wave 4) |
| L-55 | Should | build | W4 | T5-2 | food/GoalsScreen.tsx and coaching/TrainerGoalForm.tsx `Draft`, `UNITS`, six fields | Same goal form twice | One `GoalFields` + `emptyGoalDraft(today)` | fixed (wave 4) |
| L-56 | Should | build | W2 | T5-3 | food/ServingControls.tsx and PersonalFoodsScreen.tsx `send`/`submit` | Held-command cycle twice | `useHeldCommand`; keep `useSave` apart (`unauthenticated` differs) | fixed (wave 2) |
| L-57 | Should | build | W3 | T5-4 | strength/ActiveWorkoutScreen `finish`; WorkoutsScreen `retry` | Two switches over the `finishDraft` outcome | Pure `finishEffect(outcome)` | fixed (wave 3) |

## Nice

| id | tier | route | wave | sources | file and symbol | case | smallest fix | state |
|---|---|---|---|---|---|---|---|---|
| L-58 | Nice | auto | W4 | T1-7 | docs/flow-04/domains.md repository tree (`apps/mobile`) | Tree lists only part of `src/features` and `src/platform` (re-read; `ls src/platform` = 17 files) | Update the three tree lines | fixed (wave 4) |
| L-59 | Nice | build | W3 | T2a-10 | strength/ActivityScreen.tsx `reapply`, Retry | Retry after reapply drops the chosen base revision | Keep it in `Form` | fixed (wave 3) |
| L-60 | Nice | build | W2 | T2a-11 | food/RoutineScreen.tsx `save` (F-031 off) | No reload after conflict; `errors` kept on open | `reload()`, close, clear errors | fixed (wave 2) |
| L-61 | Nice | build | W2 | T2a-12 | food/FastingSection.tsx `EditForm.submit` | Untouched time loses seconds / shifts in the repeated DST hour | Send stored instant for unchanged field | fixed (wave 2) |
| L-62 | Nice | build | W3 | T2a-13 | strength/ActiveWorkoutScreen mount reads | Failed settings reads are silent (QG-15) | Message with retry | fixed (wave 3) |
| L-63 | Nice | build | W2 | T2a-14 | food/SavedMealScreen.tsx `SaveSection` | Failed day load shows "empty" | `RetryBlock` on error | fixed (wave 2) |
| L-64 | Nice | build | W2 | T2a-15 | food/SavedMealScreen.tsx `SavedMeals.log` | Date change during load shows the old date's total | Sequence ref | fixed (wave 2) |
| L-65 | Nice | build | W2 | T2a-16 | food/GoalsScreen, TargetsSection, FastingSection load banners | No Retry button | Add Retry calling reload | fixed (wave 2) |
| L-66 | Nice | auto | W2 | T2a-17 | food/shared.ts `BASIS_MEASURE`, `PortionMeasure` | Copies of `@reps/domain-food` exports. `grep -rnw BASIS_MEASURE apps/mobile/src`: shared.ts definition only; EntryScreen imports the domain one | Delete the constant; import the domain type | fixed (wave 2) |
| L-67 | Nice | auto | W4 | T2a-18 | food/{GoalsScreen,EntryScreen,PersonalFoodsScreen,RoutineScreen}, coaching/TrainerGoalForm `UNITS`; Entry/Routine `BASES` | `grep -rn "const UNITS\|const BASES"`: 5 identical `UNITS`, 2 identical `BASES` (PersonalFoods `BASES` differs: kept) | One export each in food/shared.ts | fixed (wave 4) |
| L-68 | Nice | auto | W2 | T2a-19 | food/EntryScreen.tsx `decimalOf` | Bare alias of `readDecimal`; `grep -n decimalOf`: this file only | Call `readDecimal` | fixed (wave 2) |
| L-69 | Nice | build | W4 | T2b-9 | platform/files.ts `shareCsvFile`, `pickCsvFile` | CSV copies stay in app cache after sign-out | Delete after read; clear exports at sign-out | fixed (wave 4) |
| L-70 | Nice | build | W1 | T2b-10 | ui-native/Surface.tsx | `overflow: hidden` likely clips the iOS shadow (unverified) | Shadow on outer, clip on inner view | fixed (wave 1) |
| L-71 | Nice | auto | W4 | T2b-12 | (tabs)/_layout.tsx and (app)/_layout.tsx header comments | "two tabs" / four listed; there are five (re-read) | Correct comments | fixed (wave 4) |
| L-72 | Nice | build | W3 | T2c-8 | coaching/session-coaching.tsx `TrainerNotes` onCancel | `reviewed.current` kept: new note published with old revision (D-326) | Reset to null | fixed (wave 3) |
| L-73 | Nice | build | W3 | T2c-9 | coaching/session-coaching.tsx note Edit | Overwrites unsent draft without asking | Confirm first | fixed (wave 3) |
| L-74 | Nice | build | W4 | T2c-10 | identity/ConsentSection.tsx `done` | Stale "withdrawn" toast after re-consent (unverified) | Show only while withdrawn | fixed (wave 4) |
| L-75 | Nice | build | W2 | T2c-11 | overview/HistoryScreen.tsx, WeeklyScreen.tsx error state | No Retry; History drops `truncated` text | `RetryBlock` with error | fixed (wave 2) |
| L-76 | Nice | build | W2 | T2c-12 | dashboard/useDashboard.ts `useDashboard` | Layout saved on web not reread on refocus | `useRefocus` when not editing | fixed (wave 2) |
| L-77 | Nice | build | W3 | T2c-13 | coaching/client-screen.tsx, client-food-screen.tsx `relationshipId as Uuid` | Malformed deep-link id sent to server | `parseUuid`, denied state | fixed (wave 3) |
| L-78 | Nice | build | W4 | T2c-14 | consent/InviteScreen.tsx `askName` | Failed profile read lets an invitation go without a name (D-318) | Disable create until answered; retry | fixed (wave 4) |
| L-79 | Nice | build | W4 | T2c-15 | coaching `showMore`; transfer `confirmCancel` | No test found (name search) | Rows in planning/test-gaps.md (D-729) | fixed (wave 4) |
| L-80 | Nice | auto | W4 | T2c-16 | consent/ConnectionsScreen.tsx client title | Re-states `connectionLabel` (domain-consent `clientLabel ?? clientName ?? clientEmail`, re-read) | Use `connectionLabel` | fixed (wave 4) |
| L-81 | Nice | auto | W4 | T2c-17 | coaching/text.ts and consent/format.ts `formatDateTime` | Same options, re-read side by side; only wrapping differs | One in features/, both import | fixed (wave 4) |
| L-82 | Nice | auto | W4 | T2c-18, T5-12 | coaching/format.ts `todayHere`; transfer/shared.tsx `now` | `grep -rn "new Date().toISOString() as Instant"`: these 2 plus `nowInstant` itself | Use `nowInstant` | fixed (wave 4) |
| L-83 | Nice | auto | W4 | T2c-19 | coaching/index.ts, transfer/index.ts re-exports (`PreparationNote`, `SessionCoaching`, `SessionCoachingProps`, `resendAndKeep`, `clearImportSession`, `resetWizard`) | `grep -rn "coaching/index\|transfer/index" app tests`: no importer uses these names | Delete lines; typecheck | fixed (wave 4) |
| L-84 | Nice | auto | W4 | T2c-20 | transfer/draft.tsx header comment | Says every step mounts `WizardDraftKeeper`; grep: file-screen.tsx only | Correct comment | fixed (wave 4) |
| L-85 | Nice | auto | W4 | T2c-21 | transfer/{columns,exercises,preview,result,file}-screen, draft, export, resend imports | Two imports of one module per file (re-checked with `uniq -d`) | Merge | fixed (wave 4) |
| L-86 | Nice | build | W3 | T3-22, T5-6 | strength/ActiveWorkoutScreen rest timer | 1 s tick re-renders the whole screen; timer logic spread out | `<RestCountdown>` owning tick, keep-awake, haptic | fixed (wave 3) |
| L-87 | Nice | build | W1 | T3-23 | CalendarScreen headers; set form; Host widget; SharingScreen; ui-native/Loading | Label on non-`accessible` View not read (unverified) | Add `accessible` on leaf views; drop others | fixed (wave 1) |
| L-88 | Nice | build | W3 | T3-24 | strength/CalendarScreen day | "Today" not in the label | Append `date.today` | fixed (wave 3) |
| L-89 | Nice | build | W4 | T3-25 | transfer/preview-screen `RowDialog` | No safe-area insets (unverified) | `Screen scroll` in the Modal (with L-15) | fixed (wave 4) |
| L-90 | Nice | owner | W1 | T3-26 | packages/tokens/src/native.ts `text.caption` | 11pt for labels and errors | Q5 | dropped (Q5: keep 11pt) |
| L-91 | Nice | build | W1 | T4-13 | ui-native/ListRow.tsx | Pressable rows look static | Chevron and pressed state | fixed (wave 1) |
| L-92 | Nice | build | W4 | T4-14, T2c-22 | features `Loading`/`LoadingLine`, `RetryBlock`/`RetryLine`, `Toggle` vs kit `Checkbox` | Same states drawn differently; copies differ, so not exact duplicates | One loading, one retry, kit Checkbox | fixed (second pass moved the remaining read retries to RetryBlock; the offline block of entry detail stays hand-built) |
| L-93 | Nice | build | W4 | T4-15 | `gap: N` literals in features (39) | Literals instead of `theme.spacing` | `theme.spacing.space1/space2` | fixed (wave 4) |
| L-94 | Nice | owner | W2 | T4-16 | ui-native MacroBar, StatTile, WeekStrip, Chip, Card, Banner | Unused by mobile screens though components.md places them; keep the kit parts | Q7 | dropped (deferred by Q7) |
| L-95 | Nice | auto | W3 | T5-5 | strength/ActivityScreen.tsx `valuesOf`, `emptyValues`, `durationText`, `toFormValues`, `measuresText`, `typedText` | Pure D-514 form rules private in a 466-line screen (names re-read) | Move to strength/activity-form.ts, no logic change; strength-activity test | fixed (wave 3) |
| L-96 | Nice | build | W2 | T5-7 | food/EntryScreen.tsx `problemMessages`, `energyDraftOf`, `emptyLabel`, source load | Testable only by rendering | food/entry-form.ts and `useEntrySource` | fixed (wave 2) |
| L-97 | Nice | build | W4 | T5-8 | food/DayScreen.tsx and coaching/client-food-screen.tsx day stepper, entry subtitle | Same stepper; subtitle composed two ways | `DayStepper`, `entrySubtitle` | fixed (wave 4) |
| L-98 | Nice | build | W4 | T5-9 | EntryScreen, SessionScreen, ActivityScreen conflict panel (BR-020) | Hand-built three times | `ConflictPanel` | fixed (wave 4) |
| L-99 | Nice | build | W4 | T5-10 | features/ui.tsx `Card` vs ui-native/Card.tsx | Two Cards (rendered parity unverified) | Use the kit Card | fixed (wave 4) |
| L-100 | Nice | auto | W4 | T5-11, T2b-11 | platform/journal.ts `deviceIsOnline`, `newCommandId` | `grep -rn "newCommandId\|deviceIsOnline" src app`: definitions plus ReassignScreen (`newCommandId`, 2 lines) | Delete both, call `newOperationId`; update journal.test.ts and 3 test mocks | fixed (wave 4) |
| L-101 | Nice | auto | W2 | T5-13 | overview/WeeklyScreen.tsx and HistoryScreen.tsx `Part` | Identical bodies (re-read side by side) | One shared `Part` in overview/ | fixed (wave 2) |

## Boundary list

Gate (`tests/architecture/rules.ts`, `docs/flow-04/domains.md`): every `lean` home stays inside `apps/mobile` or `packages/ui-native`, or uses a legal edge.

| rule in several places | rows | gate |
|---|---|---|
| Food command messages, goal form, `UNITS` | L-54, L-55, L-67 | coaching -> food is in MATRIX |
| `connectionLabel`, `formatDateTime`, `nowInstant` | L-80, L-81, L-82 | apps/mobile may import domain packages; shared home inside `src/features` |
| Day stepper, conflict panel, held command, finish outcome | L-97, L-98, L-56, L-57 | inside apps/mobile; coaching -> food legal |
| Card, loading, retry, checkbox | L-99, L-92 | features -> ui-native is in `MOBILE_PACKAGES` |
| Operation id doors | L-100 | inside `src/platform` and its callers |
| strength importing coaching (violation) | L-18, L-19 | strength has no edge; fix removes it, then enforce |

## Owner questions

| q | rows | question | recommended answer |
|---|---|---|---|
| Q1 | L-7 | Keep e-mail-link sign-in on mobile? | No; the app signs in by code. If kept, only with no stored session. |
| Q2 | L-32 | Add a control-border colour (3:1) to the design-system artifact? | Yes. |
| Q3 | L-40 | Is portrait-only essential? | No; allow both after a device pass. |
| Q4 | L-43 | Blur only on overlays instead of every card? | Measure on a low-end iPhone first; change only if costly. |
| Q5 | L-90 | Raise the 11pt caption in the artifact? | No; it scales with system settings. |
| Q6 | L-53 | Where is Back? | Top of `Screen`, also on the active workout. |
| Q7 | L-94 | Build graphic goal progress and widgets now? | No, later; keep the kit parts. |
| Q8 | L-14 | Which tab icons? | Icons drawn from the artifact (CMP-028); labels only until then. |
| Q9 | L-31 | Limit the rows of a CSV import? | No limit; virtualize the list. |

## Dropped or downgraded

No row dropped. No Must failed the re-check.

| row | change | reason |
|---|---|---|
| L-7 | build -> owner | chooses between sign-in behaviours and touches auth |
| L-34, L-36 | auto -> build | changes what a screen reader says |
| L-50 | auto -> build | changes the look |
| L-93 | auto -> build | some components would need a new `useTheme` call |
| L-55 | auto -> build | new component across two features, moves draft state |
| L-97 | auto -> build | the two subtitle compositions are written differently |
| L-82 | narrowed | T5-12 also cited `app/(app)/strength/calendar.tsx`, which already uses `nowInstant` |

## Audits

### T1: architecture-validation

Scope: mobile imports, domain edges, contracts, enforcement; 58 architecture tests and eslint passed in the audit. ADR needed: no.
Not checked: rendered screens, SQL tests, `check:refs`, line-by-line contract use per screen, kit and domain internals.

### T2a: cleanup-sweep, food and strength screens (35 files)

Not checked: device behaviour (race windows read from code), tests not run, kit, SQL, domain and backend beyond cited symbols, web except for L-5, server answer on the L-20 path.

### T2b: cleanup-sweep, routes, platform, session, ui-native, tokens

Not checked: device rendering, universal/app links, secure-store size limits, `web.css`, feature screens beyond call sites; no tests, lint or typecheck (one jest router probe).

### T2c: cleanup-sweep, coaching, consent, dashboard, identity, legal, overview, settings, transfer

Not checked: device behaviour, tests read only partly, SQL and RLS, domain packages beyond named symbols, web parity, accessibility and motion.

### T3: fixing-accessibility and fixing-motion-performance

Scope: mobile screens and kit, web rules applied through React Native APIs; contrast computed by hand from `packages/tokens/src/native.ts`. Web-only rules (tab order, focus outlines, ARIA attributes, compositor and scroll-timeline rules) are not applicable; no `Animated`, reanimated or `LayoutAnimation` use found.
Not checked: device, VoiceOver, TalkBack, Dynamic Type, profiler; many screens by grep only; navigation transitions, external keyboard, contrast over real blur, native switch and picker colours, required-field announcement.

### T4: improve-ui and design-critique

Scope: tabs and pushed screens against the tokens, UI inventory drawings UI-004/005/010 and `docs/flow-05/components.md`. Already tracked elsewhere: Tasks 890-895, 897.
Not checked: nothing rendered, design-system artifact not opened, other drawings, many coaching, consent, admin, legal, food and import screens, Romanian copy.

### T5: codebase-design

Scope: module depth, seams and repetition in mobile features.
Not checked: large parts of consent, transfer, dashboard, identity, settings, legal, session, platform, tokens and kit; test files located, not read.

## Not checked (all audits)

No simulator or device; no SQL tests; no web screens; design-system artifact not opened.

## Counts

| tier | auto | build | arch | owner | W1 | W2 | W3 | W4 | total |
|---|---|---|---|---|---|---|---|---|---|
| Must | 0 | 14 | 0 | 1 | 5 | 1 | 3 | 6 | 15 |
| Should | 1 | 37 | 0 | 4 | 13 | 8 | 6 | 15 | 42 |
| Nice | 14 | 28 | 0 | 2 | 4 | 12 | 8 | 20 | 44 |
| All | 15 | 79 | 0 | 7 | 22 | 21 | 17 | 41 | 101 |

| source | T1 | T2a | T2b | T2c | T3 | T4 | T5 | total |
|---|---|---|---|---|---|---|---|---|
| findings | 7 | 19 | 12 | 22 | 26 | 16 | 13 | 115 |

Merged duplicates (14 ids folded into 10 rows): T1-2, T2b-3; T3-2, T3-3, T2b-4; T3-5, T3-6, T4-1, T2b-6; T4-2, T2b-5; T4-10, T3-20, T2b-8; T4-11, T2b-7; T2c-18, T5-12; T3-22, T5-6; T4-14, T2c-22; T5-11, T2b-11. 115 - 14 = 101.

## Owner decisions (2026-12-22)

- Q1 (L-7): remove sign-in by link on mobile; the app signs in by code. L-7 becomes build.
- Q2 (L-32, and the light-theme text row L-12): update the design-system artifact with darker control-border and text tokens, then regenerate the themes. Both become build.
- Q3: stay portrait; the orientation row is dropped.
- Q6: Back at the top on every screen, the active workout included.
- Q4, Q5, Q7, Q9: the recommended answers apply (measure blur first; keep the 11pt caption; graphic goal progress later; no CSV row limit, virtualize). Q8: tab icons come from the artifact, labels only until then.

## Second pass (2026-12-23)

Checked by the test, lint and type commands only; nothing was run on a device. Paths shortened to the file or screen name
where a row touches several.

| id | tier | file | case | state |
|---|---|---|---|---|
| A2-1 | Must | apps/mobile/src/features/strength/SessionScreen.tsx | set buttons had one name and delete was sent at once | fixed: set and exercise in the name, confirm before delete |
| A2-2 | Should | ActivityScreen, FastingSection, PendingInvitationsScreen, session-coaching | repeated buttons had no item in the name | fixed |
| A2-3 | Should | ServingControls, ExercisePanels | identical serving and plate labels | fixed |
| A2-4 | Should | apps/mobile/src/features/identity/SignInScreen.tsx | code step and resend were silent | fixed |
| A2-5 | Should | WaterSection, InvitationCodeScreen, DayScreen | same error was not announced again | fixed at the named sites; useAnnounce itself unchanged |
| A2-6 | Should | SessionScreen, ActivityScreen, RoutineScreen, FastingSection, MealMovePanel, session-coaching | form opened without announcement | fixed: announced, no focus move |
| A2-7 | Should | WaterSection, PendingInvitationsScreen, InviteScreen | new total and new code were silent | fixed |
| A2-8 | Should | ActivityScreen, SessionScreen, prep-note | delete state was not announced | fixed |
| A2-9 | Should | range, Analysis, NutritionReport, preview, Activity, Reassign, Loading | loading, empty, saving states silent on iOS | fixed |
| A2-10 | Should | apps/mobile/src/features/food/DayStepper.tsx | day change was silent | fixed |
| A2-11 | Should | apps/mobile/src/features/strength/CalendarScreen.tsx | workout days differed by colour only | fixed: dot mark |
| A2-12 | Should | packages/ui-native/src/ToggleRow.tsx | off track below 3:1 | fixed |
| A2-13 | Should | GoalFields, ActivityScreen, ro-audit-w4 | optional fields unmarked | fixed: goal macros and activity note |
| A2-14 | Should | GoalsScreen, TargetsSection, MealTargetsSection, TrainerGoalForm, MealSlotsSection | refused save named no field | fixed |
| A2-15 | Nice | app/_layout.tsx, app/(app)/_layout.tsx | Reduce Motion not applied to stacks | fixed: fade; unverified on a device |
| A2-16 | Nice | app/(app)/(tabs)/_layout.tsx | label override may drop the tab position | fixed: overrides removed; library speech unverified |
| A2-17 | Nice | packages/ui-native/src/ToggleRow.tsx | hint not tied to the switch | fixed |
| A2-18 | Nice | ActiveWorkout, Workouts, Session | headings lacked header role | fixed |
| A2-19 | Nice | apps/mobile/src/features/transfer/preview-screen.tsx | no escape handler; unit error as banner | fixed |
| A2-20 | Nice | apps/mobile/src/features/food/EntryDetailScreen.tsx | button named by a date only | fixed |
| A2-21 | Nice | apps/mobile/src/features/coaching/session-coaching.tsx | note caption announced on mount | fixed |
| A2-22 | Nice | apps/mobile/src/features/strength/ActivityScreen.tsx | group hint after its first field | fixed |
| D2-1 | Should | packages/domain-identity/src/data/dashboard-controller.ts | read during edit let Gata overwrite a newer layout | fixed: the read is applied during edit only if it shows the layout the draft was copied from |
| D2-2 | Should | apps/mobile/src/features/dashboard/Host.tsx | edit buttons live during save | fixed |
| D2-3 | Should | consent screens, consent sections, reminder settings | operation id rule hand-written | fixed: runWithPending; an offline first try no longer holds an id (nothing was sent) |
| D2-4 | Should | packages/ui-native/src/ToggleRow.tsx | toggle track contrast | fixed |
| D2-5 | Nice | packages/ui-native/src/Loading.tsx | spinner contrast | fixed |
| D2-6 | Nice | apps/mobile/src/features/consent/PendingInvitationsScreen.tsx | same button name on every row | fixed |
| D2-7 | Nice | apps/mobile/src/features/transfer/use-export.tsx | export state machine three times | fixed |
| D2-8 | Nice | apps/mobile/src/features/transfer/food-export-section.tsx | stale status after date change | fixed |
| D2-9 | Nice | packages/i18n/src/dashboard-sync.ts | reading code duplicated web and mobile | fixed |
| D2-10 | Nice | packages/domain-transfer/src/data/resent.ts | resent import handling duplicated | fixed |
| D2-11 | Nice | apps/mobile/src/platform/commands.ts | pure re-export module | fixed: features.ts deleted |
| D2-12 | Nice | apps/mobile/src/session/session.tsx | exported files kept after expiry | fixed |
| D2-13 | Nice | apps/mobile/src/platform/files.ts | picker copy kept after failed read | fixed |
| D2-14 | Nice | apps/mobile/src/features/consent/InviteScreen.tsx | offline shown as generic error | fixed |
| D2-15 | Nice | TextField, Checkbox, ErrorCaption, ui | error edge used accent | fixed: error token |
| D2-16 | Nice | apps/mobile/src/session/session.tsx | double import | fixed |
| D2-17 | Should | apps/mobile/src/features/transfer/exercises-screen.tsx | L-31 gap: list and picker not virtualized | fixed; effect unverified on a device |
| D2-18 | Should | SignInScreen, InvitationScreen, SharingScreen | L-53 gap: no Back | fixed |
| D2-19 | Nice | AccountScreen, ReminderSettingsScreen and other read retries | L-92 gap: hand-built retry | fixed |
