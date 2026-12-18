# FLOW 05 — Component contracts

- Stage: RUN FLOW 05, run 2026-12-08. Baseline sha256 `296dccef…bc0c7`. Folder layout from ADR-022 and
  `docs/flow-04/domains.md` (`src/app`, `src/platform`, `src/shared`, `src/domains/<d>/{model,data,ui,index.ts}`).
- Use-case names follow `docs/flow-04/contracts.md` since the FLOW 09 revision; hook names below are derived from them
  (one hook per contract call).
- **Revision 2026-12-09 (FLOW 09).** RV3-002 (CMP-132 trainer variant without counts), RV3-003 (CMP-134 unconfirmed
  state), RV3-009 (CMP-005 has no capability), RV3-010 (hook table on contract names), RV3-015 (CMP-183 author),
  RV3-017/018 (CMP-003), RV3-024 (CMP-010), RV3-025 (CMP-180 split, CMP-104 and CMP-121 take items as props), RV2-016
  and RV2-017 (trainer read components composed by `src/app` for F-090), D-347/D-348/D-353 from FLOW 03. Details:
  `docs/flow-09/corrections-B.md`.
  Types named here (`FoodEntry`, `WorkoutSession`, `PerformedSet`, `WorkoutDraft`, `Load`, `Exercise`,
  `CategoryGrant`, `Relationship`, `Invitation`, `SessionNote`, `SessionComment`, `PreparationNote`, `ImportBatch`,
  `ColumnMapping`, `ImportRowDecision`) are the entities of `domains.md`.

## 1. Separation of concerns

| Layer | Location | Contains | Never contains |
| --- | --- | --- | --- |
| Rendering | `src/domains/<d>/ui/components/*`, `src/shared/ui/*` | Props → markup; local UI state (open, focus, typed text); calls `t()` and `Intl` formatters | Business rules, calculations, access decisions, network or storage calls |
| Orchestration | `src/domains/<d>/ui/screens/*` (one container per SCR) and `src/domains/<d>/ui/hooks/*` | Query and mutation hooks (TanStack Query, ADR-011), operation-id lifecycle, navigation, mapping error kinds to copy keys | Formulas, validation rules (it calls the model), direct SDK calls |
| Business rules | `src/domains/<d>/model/*` | Pure functions: `computePortionEnergy`, `validateFoodEntryInput`, `formatDayTotals`, `selectResumeSet`, `computePlateBreakdown`, `normalizeExerciseName` (C-ST-26), `interpretRows`, row statuses, plural-free value objects | React, I/O, `Date.now()` (time is passed in) |
| Infrastructure | `src/domains/<d>/data/*`, `src/platform/*` | Backend calls (only via `src/platform/backend`), device draft store (`src/platform/device-store`), i18n (`src/platform/i18n`), operation ids (`src/platform/commands`) | UI |

Rules (enforced by `domains.md` EN-1..EN-5 and FLOW 11 lint):

- A component receives already-computed values (e.g. `energy: Decimal | null`, `prefill: PrefillValue | null`) and
  emits intents (`onSave(values)`); the container calls the model and the use case.
- Validation messages are produced by mapping model error kinds (`{ kind: 'basis_required' }`) to copy keys in the
  container or a domain `ui/messages.ts`; a component never decides validity.
- Cross-domain composition happens only in `src/app` route elements through slots (navigation.md UI-D02).

## 2. Shared component justification

A component is shared (in `src/shared/ui` or `src/app`) only with at least two distinct users (screens or components in
different domains or screens). Otherwise it lives in its owning domain.

| CMP | Name | Location | Users (≥ 2) |
| --- | --- | --- | --- |
| CMP-001 | AppShell | `src/app` | Every route (shell, single instance — not a reuse case; it is the app frame) |
| CMP-002 | TopBar | `src/app` | AppShell for signed-in and signed-out routes (SCR-001, SCR-003, all others) |
| CMP-003 | PrimaryNav | `src/app` | AppShell at < 1024 px (bar) and ≥ 1024 px (rail) on every signed-in route |
| CMP-004 | StatusBanner | `src/app` | AppShell (offline, expired) on every route; SCR-001 |
| CMP-005 | RouteGuard | `src/app` | RT-02..RT-35 (auth), every feature-gated route |
| CMP-006 | RouteErrorBoundary | `src/app` | Every route element |
| CMP-010 | Button | `src/shared/ui` | All screens |
| CMP-011 | TextField | `src/shared/ui` | SCR-001, SCR-011, SCR-012, SCR-013, SCR-022, SCR-024, SCR-027, SCR-028, SCR-031, SCR-040, SCR-043, SCR-044 |
| CMP-012 | Dialog | `src/shared/ui` | SCR-024..SCR-029, SCR-034, SCR-043, SCR-053 row dialog |
| CMP-013 | ConfirmDialog | `src/shared/ui` | SCR-002, SCR-011, SCR-012, SCR-014, SCR-021, SCR-022, SCR-027, SCR-034, SCR-041, SCR-042, SCR-044, import cancel |
| CMP-014 | NumberField | `src/shared/ui` | SCR-012, SCR-013, SCR-021 (SetForm), SCR-022, SCR-025, SCR-026 |
| CMP-015 | ToastRegion + `useToast` | `src/shared/ui` | Food deletions (SCR-011, SCR-014), set deletion (SCR-021, SCR-022), comments, reminder removal, invite copy |
| CMP-016 | ChoiceGroup | `src/shared/ui` | SCR-012 (unit, basis, prep, measure), SCR-013, SCR-021 (kg/lb), SCR-025, SCR-050, SCR-051, SCR-052 |
| CMP-017 | Checkbox | `src/shared/ui` | SCR-012, SCR-013, SCR-026, SCR-032 |
| CMP-018 | FieldError + ErrorSummary | `src/shared/ui` | Every form (SCR-001, SCR-012, SCR-013, SCR-021, SCR-025, SCR-026, SCR-040, SCR-051) |
| CMP-019 | EmptyState | `src/shared/ui` | SCR-003, SCR-011, SCR-020, SCR-023, SCR-030, SCR-041, SCR-042, SCR-045 |
| CMP-020 | LoadingState | `src/shared/ui` | Every query-backed screen |
| CMP-021 | ListRow | `src/shared/ui` | SCR-002, SCR-020, SCR-030, SCR-042 |
| CMP-022 | DateStepper | `src/shared/ui` | SCR-011, SCR-045 (day mode), SCR-023 (month mode) |
| CMP-023 | SaveStatus | `src/shared/ui` | SCR-012, SCR-013, SCR-020, SCR-021, SCR-022, SCR-032, SCR-040, SCR-041, SCR-044, SCR-053 |
| CMP-024 | ConflictPanel | `src/shared/ui` | SCR-012 (edit), SCR-022 (set edit), SCR-028, SCR-043 |
| CMP-025 | DeniedState | `src/shared/ui` | SCR-042, SCR-044, SCR-045 |
| CMP-026 | MenuButton | `src/shared/ui` | SCR-011 row menu, SCR-021 exercise and set menus, SCR-022 set and comment menus, CMP-104 |
| CMP-028 | Icon set | `src/shared/ui/icons` | PrimaryNav, buttons, tags, banners |
| CMP-029 | StatusTag | `src/shared/ui` | SCR-011 (energy only, unconfirmed), SCR-014, SCR-033 (state), SCR-041 (pending), SCR-053 (row status) |
| CMP-216 | Card | `src/shared/ui`, `packages/ui-native` | CMP-214 WidgetFrame (SCR-010, SCR-069), CMP-134 WorkoutStartCard, CMP-185 PreparationNoteCard |
| CMP-217 | StatTile | `src/shared/ui`, `packages/ui-native` | SCR-010 widgets (water, energy, estimated 1RM), SCR-069 widgets (pending invitations) |
| CMP-218 | MacroBar | `src/shared/ui`, `packages/ui-native` | SCR-010 widgets (goals progress, nutrients vs targets), SCR-011 goal progress (AC-F093-04) |
| CMP-219 | Chip | `src/shared/ui`, `packages/ui-native` | SCR-069 weekly tag filter, SCR-030 client tag filter (CMP-161) |
| CMP-220 | WeekStrip | `src/shared/ui`, `packages/ui-native` | SCR-010 week calories widget; one user: shared by owner decision 2026-12-18 (Task 754), as the component book's week strip |
| CMP-221 | BottomSheet | `src/shared/ui`, `packages/ui-native` | CMP-215 AddWidgetSheet and the widget configure and size pickers, on SCR-010 and SCR-069 |
| CMP-222 | Banner | `src/shared/ui`, `packages/ui-native` | SCR-010 widget notices (goal reached, `k:dashboard.dropped`), SCR-069 `k:trainerHome.pinnedGone` |

CMP-027 is not assigned (an invite "copy field" was considered and kept inside consent CMP-167 because only one screen
pair uses it, both in consent). Domain components shared **across domains** go through the owner's `index.ts`:
CMP-101 (food, used by food SCR-011 and food SCR-045), CMP-123/CMP-132/CMP-136 (strength, used by the `src/app` route
elements of SCR-042 and SCR-044 for F-090, so coaching can be deselected, RV2-016), CMP-127 (strength, used by transfer SCR-052, edge transfer → strength
allowed).

## 3. Contracts

Notation: `Props` in TypeScript; events are callback props named `onX`; "External state" = data the component does not
own (props or a hook it calls); "Side effects" = effects the component itself triggers. All copy goes through `t()`.
Tests: **U** unit (Vitest node), **C** component (Vitest jsdom with Testing Library, by role and name), **F** find-it
(screen level, ui-tests.md).

Common types (`src/shared`):

```ts
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
type CivilDate = `${number}-${number}-${number}`;          // ISO yyyy-mm-dd (ADR-013)
type OperationId = string & { readonly __brand: 'OperationId' };
type SaveState =
  | { kind: 'idle' } | { kind: 'saving' } | { kind: 'savedOnDevice' }
  | { kind: 'unconfirmed'; retry: () => void } | { kind: 'conflict' } | { kind: 'error'; messageKey: MessageKey };
type MessageKey = import('@/platform/i18n').Key;            // typed Romanian key (ADR-014)
```

### App shell (`src/app`)

**CMP-001 AppShell** — owner: app.
```ts
interface AppShellProps { children: React.ReactNode }
```
External state: `useMyProfile()` (identity), `useOnlineStatus()` (platform), router location. Local state: none. Side
effects: moves focus to `main h1` on route change; sets `document.title` from the screen title. Dependencies: CMP-002,
CMP-003, CMP-004, CMP-015. Composition: wraps the route outlet. Tests: C — skip link exists and targets `main`; nav absent
when signed out; F — UIAC-SCR001-01.

**CMP-002 TopBar** — owner: app.
```ts
interface TopBarProps { signedIn: boolean }
```
Renders the wordmark link (`k:shell.homeLink`) and, when `signedIn`, the "Cont" link. No state. Tests: C.

**CMP-003 PrimaryNav** — owner: app.
```ts
interface PrimaryNavProps { items: ReadonlyArray<{ to: string; labelKey: MessageKey; icon: IconName }> }
```
Items come from `src/app/routes.ts` filtered by enabled features (ADR-015). Layout switches at 1024 px by CSS only (one
DOM). `aria-current` by path prefix; the current item carries a 3 px `--primary` bar (UI-D28). Labels may wrap to two
lines, never truncate (UI-D29). Tests: C — 4 links by name; current item; F — no truncation or page overflow at 390 px
with 100 % and 200 % text (browser smoke, A-11).

**CMP-004 StatusBanner** — owner: app.
```ts
interface StatusBannerProps { status: 'offline' | 'expired' | null }
```
`role=status`. Tests: C.

**CMP-005 RouteGuard** — owner: app.
```ts
interface RouteGuardProps {
  auth: 'signedIn' | 'signedOut' | 'any';
  features: ReadonlyArray<FeatureId>;          // from src/app/features.ts
  children: React.ReactNode;
}
```
External: `useMyProfile()` and `useRestoreSession()`. Side effects: redirect to `/autentificare?next=` (signed-out on S route), to `/jurnal`
(signed-in on O route); renders SCR-003 content when a feature is not enabled. No capability is checked (UI-D01 as
revised, RV3-009). Tests: C — the three outcomes; F — UIAC-SCR003-02, UIAC-SCR003-03.

**CMP-006 RouteErrorBoundary** — owner: app. Props `{ children }`. Catches render faults, shows `k:error.generic` with
retry (resets the boundary and refetches). Tests: C.

### Shared UI kit (`src/shared/ui`)

**CMP-010 Button**
```ts
interface ButtonProps {
  variant: 'primary' | 'secondary' | 'text' | 'danger';
  children: React.ReactNode;                   // already translated text
  onPress?: () => void;
  type?: 'button' | 'submit';
  busy?: boolean;                              // sets aria-busy, shows spinner, blocks repeat presses
  blockedReason?: string;                      // when set: aria-disabled, onPress not called, onBlockedPress fires
  onBlockedPress?: () => void;                 // container moves focus to the first problem (UI-D08)
  icon?: IconName;
}
```
Tests: C — busy blocks a second press (AC-F022-05 support); blocked press does not call `onPress`.

**CMP-011 TextField**
```ts
interface TextFieldProps {
  label: string; value: string; onChange: (v: string) => void; onBlur?: () => void;
  type?: 'text' | 'email' | 'date' | 'datetime-local'; multiline?: boolean;
  hint?: string; error?: string; autoComplete?: string; inputMode?: 'text' | 'numeric' | 'email';
  readOnly?: boolean; autoFocus?: boolean; id?: string;
}
```
Tests: C — label association, `aria-describedby` for hint and error, `aria-invalid`.

**CMP-012 Dialog**
```ts
interface DialogProps {
  title: string; open: boolean; onClose: () => void;
  children: React.ReactNode; footer?: React.ReactNode;
  initialFocus?: React.RefObject<HTMLElement>;
  dirty?: boolean; onDiscardRequest?: () => void; // when dirty, close asks first
}
```
Native modal `<dialog>`; full-screen sheet < 600 px. Side effects: pushes one history entry on open and pops it on close
(UI-D04); restores focus to the opener. Tests: C — focus trap, Escape, Back closes; dirty close asks.

**CMP-013 ConfirmDialog**
```ts
interface ConfirmDialogProps {
  open: boolean; title: string; body?: string;
  confirmLabel: string; cancelLabel: string; tone: 'danger' | 'neutral';
  onConfirm: () => void; onCancel: () => void;
}
```
`alertdialog`; initial focus on cancel. Tests: C.

**CMP-014 NumberField**
```ts
interface NumberFieldProps {
  label: string; value: string;                // raw text; parsing is the container's job via a model parser
  onChange: (raw: string) => void; onBlur?: () => void;
  unitSuffix?: string; hint?: string; error?: string; integer?: boolean;
}
```
Never clamps or rewrites input while typing (ADR-012). Parsing (`parseDecimalRo(raw): Result<Decimal,'not_a_number'>`)
is a pure helper in `src/shared` used by the containers. Tests: U — parser accepts "37,5" and "37.5", rejects "3,7,5";
C — no rewriting while typing.

**CMP-015 ToastRegion and `useToast`**
```ts
interface Toast { id: string; text: string; tone: 'ok' | 'info'; action?: { label: string; onPress: () => void } }
function useToast(): { show(t: Omit<Toast, 'id'>): void; dismiss(id: string): void };
```
One toast at a time; dismissed on route change or on the next `show` (D-342, UI-D19). Tests: C — Undo action fires;
route change dismisses.

**CMP-016 ChoiceGroup**
```ts
interface ChoiceGroupProps<V extends string> {
  legend: string; value: V | null; options: ReadonlyArray<{ value: V; label: string }>;
  onChange: (v: V) => void; error?: string; appearance?: 'segmented' | 'radios';
}
```
`value: null` renders nothing selected (D-301, BR-038). Tests: C — arrow keys, no default selection.

**CMP-017 Checkbox** — `{ label: string; checked: boolean; onChange(v: boolean): void; hint?: string; error?: string }`.
Tests: C.

**CMP-018 FieldError / ErrorSummary**
```ts
interface ErrorSummaryProps { problems: ReadonlyArray<{ fieldId: string; message: string }> }
```
`role=alert`, links focus fields. Tests: C.

**CMP-019 EmptyState** — `{ text: string; action?: React.ReactNode }`. Tests: C.

**CMP-020 LoadingState** — `{ rows: number; label?: string }` (visually hidden "Se încarcă…"). Tests: C.

**CMP-021 ListRow** — `{ to?: string; onPress?: () => void; title: string; meta?: string; trailing?: React.ReactNode }`.
Tests: C — accessible name = title + meta.

**CMP-022 DateStepper**
```ts
type DateStepperProps =
  | { mode: 'day'; value: CivilDate; today: CivilDate; onChange: (d: CivilDate) => void }
  | { mode: 'month'; value: `${number}-${number}`; onChange: (m: `${number}-${number}`) => void };
```
Date arithmetic via `src/shared` civil-date helpers (ADR-013, no date library). Navigation uses `replace` (UI-D03) — the
container passes `onChange` that replaces the route. Tests: U — civil date next/prev across month and year ends and DST
days; C — names and live announcement.

**CMP-023 SaveStatus** — `{ state: SaveState }`. Renders the save-status vocabulary; `unconfirmed` shows "Încearcă din
nou" bound to `state.retry`. Tests: C.

**CMP-024 ConflictPanel**
```ts
interface ConflictPanelProps { current: React.ReactNode; mine: React.ReactNode; onReapply: () => void; onDrop: () => void }
```
Tests: C — both values visible; F — UIAC-SCR022-04.

**CMP-025 DeniedState** — `{ backTo: string }`. Shows `k:error.denied`. Tests: C.

**CMP-026 MenuButton** — `{ label: string; items: ReadonlyArray<{ label: string; onSelect: () => void; tone?: 'danger' }> }`.
Tests: C — keyboard menu pattern.

**CMP-028 Icon** — `{ name: IconName; size?: 20 | 24 }`, always `aria-hidden`. Tests: U — every `IconName` has an SVG.

**CMP-029 StatusTag** — `{ tone: 'neutral' | 'info' | 'warn' | 'ok' | 'error'; text: string; icon?: IconName }`. Tests: C.

**Dashboard kit (CMP-216..CMP-222, Task 754, ADR-033).** Drawn first in the Reps design-system artifact
(`components/<Name>/`), then built with the same props in the web kit (`apps/web/src/ui-kit`, styles in `kit.css`) and
the native kit (`packages/ui-native`). Every text arrives translated through props; the kits add none. Each takes
`state?: KitState` and `disabled?: boolean`:

```ts
type KitState =
  | { kind: 'ready' }
  | { kind: 'loading'; label: string }
  | { kind: 'empty'; text: string }
  | { kind: 'error'; text: string; retryLabel: string; onRetry(): void };
```

Loading shows CMP-020 skeleton lines with the label; empty shows the text (CMP-019); error shows the text and a
secondary retry button in a polite status, so one failing widget leaves the others usable (AC-F098-06). Disabled keeps
the content visible, sets `aria-disabled` (web) or `accessibilityState.disabled` (native) and ignores presses; native
`disabled` on web buttons is never used (RV3-024).

**CMP-216 Card** — `{ title?: string; headingLevel?: 2 | 3; state?; disabled?; disabledReason?: string; action?: ReactNode;
children? }`. A `section` named by its title (native: a Surface with a header); the body is replaced by the state view; a
disabled body is inert and the reason is shown under it. Tests: C.

**CMP-217 StatTile** — `{ label: string; value: string; unit?: string; trend?: { direction: 'up' | 'down' | 'flat'; text:
string }; state?; disabled?; onPress?(): void }`. The value arrives formatted (ro-RO, BR-006); the trend is an arrow plus
its text, never colour alone; with `onPress` the tile is one button named by label, value, unit and trend. Tests: C.

**CMP-218 MacroBar** — `{ label: string; valueText: string; fraction: number; tone?: 'brand' | 'accent' | 'fresh';
state?; disabled? }`. The bar is decorative and hidden from assistive technology (as ProgressRing, UI-D30); the text
carries the value. `drawnFraction` draws 0..1 (0 for a value that is not a number, full above the target); the text is
never clamped (QG-15). Tests: U (`drawnFraction`), C.

**CMP-219 Chip** — `{ text: string; selected?: boolean; onPress?(): void; state?; disabled? }`. With `onPress` a toggle
button (`aria-pressed`, native `accessibilityState.selected`); a selected chip shows a check mark, not colour alone;
without `onPress`, static text. StatusTag (CMP-029) stays the read-only status label. Tests: C.

**CMP-220 WeekStrip** — `{ label: string; days: readonly { date: CivilDate; weekday: string; dayNumber: string; status:
'none' | 'logged' | 'goal'; statusText: string }[]; selected: CivilDate; onSelect(date): void; state?; disabled? }`. A
named group of seven day buttons; the chosen day has `aria-current="date"`; each day's accessible name is its
`statusText` (the day and its state in words), the dot only repeats it. Tests: C.

**CMP-221 BottomSheet** — `{ open: boolean; title: string; onClose(): void; children?; footer?: ReactNode; state?;
disabled? }`. Web: CMP-012 Dialog anchored to the bottom below 600 px, keeping its Back, focus trap and focus return
(UI-D04); native: a modal that slides up, closed by the back gesture or a tap outside. Tests: C.

**CMP-222 Banner** — `{ tone: 'info' | 'warn' | 'ok' | 'error'; text: string; action?: { label: string; onPress(): void
}; dismiss?: { label: string; onPress(): void }; state?; disabled? }`. A polite notice (`role=status`) inside a card or
section, with at most one action and a dismiss button. StatusBanner (CMP-004) stays the app shell's offline or expired
notice. The text says what happened; the tone only adds a border colour. Tests: C.

### identity (`src/domains/identity/ui`)

**CMP-060 SignInForm** — used by SCR-001.
```ts
interface SignInFormProps {
  step: 'email' | 'code'; email: string; code: string;
  onEmailChange(v: string): void; onCodeChange(v: string): void;
  onRequestCode(): void; onVerify(): void; onResend(): void; onChangeEmail(): void;
  busy: boolean; errorKey: MessageKey | null; invitationContext: boolean;
}
```
External: container `SignInScreen` uses `useRequestSignInCode()`, `useVerifySignInCode()` (data → platform/backend).
Side effects: none (container navigates). Tests: C; F — UIAC-SCR001-01..04.

**CMP-061 AccountPanel** — used by SCR-002.
```ts
interface AccountPanelProps { email: string; links: ReadonlyArray<{ to: string; labelKey: MessageKey }>; onSignOut(): void }
```
Tests: C; F — UIAC-SCR002-01/02.

### food (`src/domains/food/ui`)

**CMP-100 DayTotals** — used by SCR-010, SCR-011.
```ts
interface DayTotalsProps { totals: { kcal: Decimal | null; kJ: Decimal | null; entryCount: number } | null }
```
`totals` comes from `getFoodDay` (C-FO-06), summed on the server over unrounded values (view `food_day_totals`, BR-012,
RV2-026); the component formats with
`formatEnergy` (BR-006, round once) and renders nothing numeric when `entryCount === 0` (AC-F017-05). Tests: C — TV-009,
TV-013, TV-033 rendering; F — UIAC-SCR011-01..03.

**CMP-101 FoodEntryList** — used by SCR-011 (editable) and SCR-045 (read only, via `food/index.ts`).
```ts
interface FoodEntryListProps {
  entries: ReadonlyArray<FoodEntryView>;      // name, portion text inputs, energy (unrounded), unit, route, confirmed
  readOnly: boolean;
  onOpen?(id: string): void; onEdit?(id: string): void; onCopy?(id: string): void; onDelete?(id: string): void;
}
```
No totals inside (SCR-045 must show none, BR-025). Tests: C — read-only has no menus; F — UIAC-SCR045-01.

**CMP-102 LabelEntryForm** — used by SCR-012 (four modes).
```ts
interface LabelEntryFormProps {
  mode: 'new' | 'edit' | 'copy' | 'replace';
  values: LabelEntryInput;                    // raw field values (strings and choices, nulls when unchosen)
  onChange(next: LabelEntryInput): void;
  energy: { value: Decimal; unit: 'kcal' | 'kJ' } | null;  // from computePortionEnergy, null when invalid
  problems: ReadonlyArray<{ field: keyof LabelEntryInput; messageKey: MessageKey }>; // from validateFoodEntryInput (C-FO-10)
  notices: ReadonlyArray<MessageKey>;          // copiedFrom, sourceDeleted, replaces
  copiedFromDate?: CivilDate;
  saveState: SaveState; onSave(): void;
}
```
Local state: touched fields. External: everything else. Side effects: none. Dependencies: CMP-011, CMP-014, CMP-016,
CMP-017, CMP-018, CMP-023, CMP-103. Tests: C — preview updates per input (TV-001/002), basis unselected, prepared
checkbox appears only for "as sold"; F — UIAC-SCR012-01..08.

**CMP-103 EnergyPreview** — internal to CMP-102: `{ energy: … | null }`, an `output` element. Tests: C.

**CMP-104 AddFoodMenu** — used by SCR-010, SCR-011: `{ date: CivilDate; items: ReadonlyArray<'label' | 'energyOnly'> }`;
the container passes the items allowed by the enabled features (F-033 off → only the label entry), so the component
reads no flag (RV3-025). Tests: C.

**CMP-105 EnergyOnlyForm** — used by SCR-013.
```ts
interface EnergyOnlyFormProps {
  values: { value: string; unit: 'kcal' | 'kJ' | null; description: string; wholePortion: boolean; journalDate: CivilDate };
  onChange(next: EnergyOnlyFormProps['values']): void;
  problems: ReadonlyArray<{ field: string; messageKey: MessageKey }>;
  saveState: SaveState; onSave(): void;
}
```
Tests: C; F — UIAC-SCR013-01/02.

**CMP-106 FoodEntryDetails** — used by SCR-014: `{ entry: FoodEntryView; copiedFrom?: { id: string; date: CivilDate } }`.
Tests: C.

**CMP-107 NutrientList** — internal to SCR-014: `{ protein: Decimal | null; fat: Decimal | null; carbs: Decimal | null }`;
`null` renders "necunoscut" (BR-008). Tests: C — AC-F006-03.

### strength (`src/domains/strength/ui`)

**CMP-120 ExerciseBlock** — used by SCR-021.
```ts
interface ExerciseBlockProps {
  exercise: { id: string; name: string };
  sets: ReadonlyArray<DraftSetView>;           // ordered, original units
  form: SetFormProps;                          // CMP-122
  reminder: string | null;                     // CMP-126
  onMenu(action: 'timer' | 'reminder' | 'rename'): void;
  onEditSet(setId: string): void; onDeleteSet(setId: string): void;
}
```
Tests: C.

**CMP-121 ExerciseMenu** — CMP-026 configuration: `{ items: ReadonlyArray<'timer' | 'reminder' | 'rename'>; onSelect(item): void }`;
the container omits items of disabled features (F-048, F-056), so the component reads no flag (RV3-025). Tests: C.

**CMP-122 SetForm** — used by SCR-021 (new and edit) and SCR-022 (edit dialog).
```ts
interface SetFormProps {
  load: string; unit: 'kg' | 'lb'; reps: string;
  prefillFrom: CivilDate | null;               // from selectResumeSet via getResumePrefill (C-ST-11); null = no label (same session or empty)
  problems: ReadonlyArray<{ field: 'load' | 'reps'; messageKey: MessageKey }>;
  onChange(next: { load: string; unit: 'kg' | 'lb'; reps: string }): void;
  onSave(): void; onOpenPlates?(): void;       // absent when F-051 is off
  saveLabelKey: MessageKey;                     // 'active.saveSet' | 'action.saveChanges'
}
```
Tests: C — reps 0 message (AC-F008-02); prefill label; F — UIAC-SCR021-01/02/09.

**CMP-123 SetList** — used by SCR-021, SCR-022 and coaching SCR-044 (read only).
```ts
interface SetListProps { sets: ReadonlyArray<{ id: string; order: number; load: Decimal; unit: 'kg' | 'lb'; reps: number }>;
  actions?: { onEdit(id: string): void; onDelete(id: string): void } }  // absent = read only (trainer, BR-046)
```
Tests: C — read-only has no menu (UIAC-SCR044-05).

**CMP-124 PrefillHint** — internal to CMP-122: `{ from: CivilDate }` renders "din {date}". Tests: C.

**CMP-125 RestTimerBar** — used by SCR-021.
```ts
interface RestTimerBarProps { startedAt: number | null; durationMs: number | null; now: () => number; onStop(): void }
```
Remaining = `durationMs − (now() − startedAt)` recomputed on an interval and on `visibilitychange` (D-329); never stored
as rest taken (BR-033). Local state: tick. Side effects: interval timer; one polite announcement at zero. Tests: U —
remaining time with a fake clock including a 60 s hidden gap (AC-F048-04); C — `role=timer`.

**CMP-126 ReminderCue** — `{ text: string }` with "Doar tu vezi asta.". Tests: C.

**CMP-127 ExercisePicker** — used by SCR-024 and transfer SCR-052.
```ts
interface ExercisePickerProps {
  exercises: ReadonlyArray<{ id: string; name: string }>;
  query: string; onQueryChange(q: string): void;
  match: { kind: 'exact'; id: string } | { kind: 'none' } | { kind: 'empty' }; // from normalizeExerciseName comparison
  onPick(id: string): void; onCreate?(name: string): void; // absent = linking without creation (not used in V1)
  createBlockedKey?: MessageKey;                // offline
}
```
Tests: C — combobox pattern; F — UIAC-SCR024-01/02.

**CMP-128 PlateCalculator** — used by SCR-025.
```ts
interface PlateCalculatorProps {
  inputs: PlateInputs;                          // raw strings + unit + collar choice + pairs
  onChange(next: PlateInputs): void;
  result: PlateBreakdownView | null;            // from computePlateBreakdown (C-ST-18), null until confirmed (AC-F051-05)
  problems: ReadonlyArray<{ field: string; messageKey: MessageKey }>;
  onConfirm(): void;
  inventorySaveFailed: boolean;
}
```
Tests: C — TV-017, TV-019, TV-030 rendering; F — UIAC-SCR025-01..04.

**CMP-129 RestTimerSettingsForm**, **CMP-130 ReminderForm**, **CMP-131 RenameExerciseForm** — one user each (SCR-026,
SCR-027, SCR-028), kept in strength.
```ts
interface RestTimerSettingsFormProps { enabled: boolean; minutes: string; seconds: string;
  onChange(v: { enabled: boolean; minutes: string; seconds: string }): void; problems: …; onSave(): void }
interface ReminderFormProps { text: string; onChange(t: string): void; canRemove: boolean; onSave(): void; onRemove(): void }
interface RenameExerciseFormProps { name: string; onChange(n: string): void; problems: …; onSave(): void }
```
Tests: C each; F — UIAC-SCR026..028.

**CMP-132 SessionList** — used by SCR-020, SCR-023 (day panel) and the `src/app` route element of SCR-042 (F-090).
```ts
interface SessionListProps {
  variant: 'client' | 'trainer';
  sessions: ReadonlyArray<
    | { id: string; date: CivilDate; setCount: number; confirmed: true }          // variant 'client'
    | { id: string; date: CivilDate; exerciseNames: ReadonlyArray<string> }       // variant 'trainer' (D-353)
  >;
  hrefFor(id: string): string;                  // supplied by the container (client or trainer route)
  pending?: { onRetry(): void } | null;         // unconfirmed finish row (client only)
  unreadNotes?: ReadonlySet<string>;            // client only (G-001, C-CH-13): ids of sessions with an unread trainer note; row shows `k:note.new`
}
```
`setCount` is shown only in the client variant (the client's own sessions). The trainer variant shows the date and the
exercise names and **no count**: BR-025 and D-353 forbid any count or total over client entries shown to a trainer, so
the earlier FLOW 06 flag is closed (RV3-002, AC-F003-04, AC-F090-03). Tests: C — the trainer variant renders no
number; F — UIAC-SCR042-05.

**CMP-133 MonthCalendar** — used by SCR-023.
```ts
interface MonthCalendarProps { month: `${number}-${number}`; counts: ReadonlyMap<CivilDate, number>;
  today: CivilDate; selected: CivilDate | null; onSelect(d: CivilDate): void }
```
Weeks start Monday (D-334); weekday names from `Intl` `ro-RO`. Tests: U — grid generation for months starting on each
weekday; C — grid keyboard pattern; F — UIAC-SCR023-01..04.

**CMP-187 RecordList** — used by SCR-060: `{ records: ExerciseRecords; unit: 'kg' | 'lb' }`. Shows the heaviest load, the best session volume and the best estimated one-rep max with their dates; the estimate carries the model name and version. Tests: U — formatting; C — labels; F — UIAC-SCR060-02.

**CMP-188 ProgressLine** — used by SCR-060: `{ points: readonly { date: CivilDate; load: number; sessionId: string }[]; onOpen(sessionId: string): void }`. A line of one point per confirmed session, drawn as inline SVG with a text-table alternative (design-system §10, D-501); each point is a button. Tests: C — keyboard and table alternative; F — UIAC-SCR060-04.

**CMP-134 WorkoutStartCard** — used by SCR-010, SCR-020.
```ts
interface WorkoutStartCardProps { draft: { status: 'none' | 'active' | 'unconfirmed' | 'unreadable' };
  last?: { date: CivilDate; setCount: number }; onStart(): void; onContinue(): void; onRetryFinish(): void }
```
`unconfirmed` shows "Antrenament neconfirmat" with "Încearcă din nou" and neither start nor continue (UI-D21,
RV3-003). Tests: C — the four statuses; F — UIAC-SCR010-04, UIAC-SCR020-05.

**CMP-135 ResumeOrDiscardDialog** — used from SCR-010 and SCR-020: `{ open: boolean; onContinue(): void; onDiscard(): void; onClose(): void }`.
Tests: C; F — UIAC-SCR029-01.

**CMP-136 SessionDetail** — used by SCR-022 (client) and coaching SCR-044 (read only).
```ts
interface SessionDetailProps {
  session: { id: string; date: CivilDate; revision: number;
    exercises: ReadonlyArray<{ id: string; name: string; sets: SetListProps['sets'] }> };
  readOnly: boolean;
  onEditSet?(setId: string): void; onDeleteSet?(setId: string): void;
  previous?: ReadonlyMap<string, { date: CivilDate; sets: SetListProps['sets'] }>;  // trainer view, per exercise (D-353)
  coachingSlot?: React.ReactNode;               // filled in src/app (UI-D02)
}
```
Never renders timer settings, rest values or reminders (AC-F048-03, AC-F056-02). With `previous`, each exercise shows
"Data trecută ({date}):" and that session's sets (AC-F090-04). Tests: C.

### consent (`src/domains/consent/ui`)

**CMP-160 TrainerList** — SCR-030: `{ trainers: ReadonlyArray<{ relationshipId: string; displayName: string; shared: CategorySet }> }`.
**CMP-161 ClientList** — SCR-030: `{ clients: ReadonlyArray<{ relationshipId: string; label: string; email: string; shared: CategorySet }>; pendingCount: number }`.
Both use CMP-170. Tests: C; F — UIAC-SCR030-01/02.

**CMP-162 InvitationCodeForm** — SCR-031: `{ code: string; onChange(c: string): void; onSubmit(): void; errorKey: MessageKey | null; busy: boolean }`.

**CMP-163 InvitationAcceptance** — SCR-032.
```ts
interface InvitationAcceptanceProps {
  invitation:
    | { state: 'valid'; trainerName: string; trainerEmail: string }
    | { state: 'noLongerValid' | 'expired' | 'own' } | { state: 'alreadyConnected'; trainerName: string; relationshipId: string };
  choices: { workouts: boolean; nutrition: boolean };  // both false initially (BR-027)
  onChoicesChange(c: { workouts: boolean; nutrition: boolean }): void;
  onAccept(): void; onDecline(): void; saveState: SaveState;
}
```
Tests: C — both unchecked; identity precedes buttons; F — UIAC-SCR032-01..06.

**CMP-164 CategoryShareRow** — SCR-033.
```ts
interface CategoryShareRowProps {
  category: 'workouts' | 'nutrition';
  confirmed: 'shared' | 'notShared';            // server-confirmed only (D-322)
  request: 'idle' | 'requested' | 'failed';
  onRequestChange(): void;                      // opens SCR-034 in the container
}
```
Tests: C — "Modificare cerută" never shows the new state; F — UIAC-SCR033-01/02.

**CMP-165 GrantHistoryList** — SCR-033: `{ versions: ReadonlyArray<{ at: string; category: 'workouts' | 'nutrition'; state: 'shared' | 'notShared' }> }`.
Tests: C; F — UIAC-SCR033-03.

**CMP-166 InviteForm** — SCR-040: `{ askDisplayName: boolean; displayName: string; label: string; onChange(…): void; problems: …; onCreate(): void; saveState: SaveState }`.

**CMP-167 InviteLinkPanel** — SCR-040 and SCR-041 (after a new link).
```ts
interface InviteLinkPanelProps { link: string; code: string; canShare: boolean; onCopy(what: 'link' | 'code'): void; onShare(): void }
```
Side effects: clipboard write and Web Share are performed by the container (platform helpers), not the component.
Tests: C; F — UIAC-SCR040-03 (no overflow, browser smoke).

**CMP-168 PendingInvitationList** — SCR-041.
```ts
interface PendingInvitationListProps {
  items: ReadonlyArray<{ id: string; label: string; createdOn: CivilDate; reissueCount: number;
    validity: 'valid' | 'expired' }>;  // derived by the server (D-462)
  onReissue(id: string): void; onCancel(id: string): void;
}
```
Tests: C — no forbidden words (AC-F067-04); F — UIAC-SCR041-01..03.

**CMP-169 ConnectedBanner** — SCR-010: `{ trainerName: string; shared: CategorySet; relationshipId: string; onDismiss(): void }`.

**CMP-170 SharingSummary** — SCR-030 rows and coaching SCR-042 header: `{ perspective: 'client' | 'trainer'; shared: CategorySet }`
(exported from `consent/index.ts`; coaching → consent allowed). Tests: C.

### coaching (`src/domains/coaching/ui`)

**CMP-180 SessionCoachingPanel** — slot content for SCR-022 (client mode) and SCR-044 (trainer mode). Split in two
(RV3-025): the container `SessionCoachingSlot` in `coaching/ui/screens` holds the hooks (`useListSessionNotes`,
`useListSessionComments`, `usePublishSessionNote`, `useAddSessionComment`, …) and maps errors to copy keys; the
rendering panel receives values and intents only.
```ts
interface SessionCoachingSlotProps { sessionId: string; sessionRevision: number; mode: 'client' | 'trainer';
  relationshipId?: string }                     // container; trainer mode needs relationshipId
interface SessionCoachingPanelProps { mode: 'client' | 'trainer'; notes: NoteListProps['notes'];
  comments: CommentListProps['comments']; composer: NoteComposerProps | CommentComposerProps | null;
  showNotesHeading: boolean }                  // false for a solo client with no notes (RV3-032)
```
Denial clears the container's cache entries (ADR-011). Composition: CMP-181..CMP-184. Tests: C both modes; F —
UIAC-SCR022-01..03, UIAC-SCR044-01..04.

**CMP-181 NoteList** — `{ notes: ReadonlyArray<{ id: string; author: string; firstPublishedAt: string; edited: boolean;
changedAfter: boolean; text: string }>; onEdit?(id: string): void }`. `changedAfter` is the server value `workoutChangedAfterNote`
from `coaching_session_notes_view` (BR-029); the device does not recompute it (RV2-026). Tests: C.

**CMP-182 NoteComposer** — `{ text: string; onChange(t: string): void; onPublish(): void; saveState: SaveState;
editing: boolean; deniedKey: MessageKey | null }`. Busy blocks a second press (AC-F022-05). Tests: C.

**CMP-183 CommentList** — `{ comments: ReadonlyArray<{ id: string; author: string; at: string; text: string }>;
actions?: { onEdit(id: string): void; onDelete(id: string): void } }` (actions for the client's own comments only).
In trainer mode `author` is `k:comment.authorTrainerView` "{label} ({email})" (UI-D27, RV3-015).

**CMP-184 CommentComposer** — `{ text: string; onChange(t: string): void; visibleTo: ReadonlyArray<string>; onSave(): void;
saveState: SaveState }`; `visibleTo` empty → "Vizibil doar pentru tine" (D-327). Tests: C — UIAC-SCR022-03.

**CMP-185 PreparationNoteCard** — SCR-042: `{ note: { text: string } | null; onPin(): void; onEdit(): void; onDelete(): void }`;
the container shows the Undo toast after `onDelete` and calls `undoUnpinPreparationNote` (C-CH-10) on Undo (D-348,
AC-F068-05).
**CMP-186 PreparationNoteForm** — SCR-043: `{ text: string; onChange(t: string): void; onSave(): void; saveState: SaveState }`.
Tests: C; F — UIAC-SCR042-02, UIAC-SCR043-01.

### transfer (`src/domains/transfer/ui`)

**CMP-200 ImportWizard** — container for SCR-050..SCR-054.
```ts
type ImportWizardState = {
  step: 1 | 2 | 3 | 4 | 5;
  file: { name: string; text: string } | null;
  format: { delimiter: ',' | ';' | '\t' | null; dateOrder: 'dmy' | 'mdy' | 'ymd' | null; decimal: '.' | ',' | null };
  mapping: ColumnMapping | null;
  links: ReadonlyMap<string, { kind: 'existing'; exerciseId: string } | { kind: 'new' } | { kind: 'unlinked' }>;
  decisions: ReadonlyMap<number, ImportRowDecision>;
  operationId: OperationId | null;             // created on first "Importă", kept across retries
  result: ImportResultView | null;
};
```
Local state: the whole wizard (`useReducer`); nothing persisted (privacy: the file never leaves the device before
Import). Side effects: `getImportCandidates` (C-TR-04) and `importWorkouts` (C-TR-06) via transfer `data/`. While
SM-5 is Importing or ImportUnconfirmed the wizard renders no cancel and no Back (RV3-006). Tests: U — reducer transitions match SM-5
edges; C — Back keeps choices; F — UIAC-SCR050..054.

**CMP-201 CsvFilePicker** — `{ onFile(f: File): void; errorKey: MessageKey | null }`.
**CMP-202 RawRowsTable** — SCR-050, SCR-053 row dialog: `{ rows: ReadonlyArray<ReadonlyArray<string>>; caption: string }`,
scrolls inside a labelled region. Tests: C; browser smoke — no page overflow at 390 px.
**CMP-203 FormatChoices** — `{ value: ImportWizardState['format']; onChange(f): void }` (three CMP-016, none preselected).
**CMP-204 ColumnMappingForm** — `{ headers: ReadonlyArray<string>; samples: ReadonlyArray<string>; value: ColumnMapping;
onChange(m: ColumnMapping): void; missing: ReadonlyArray<MessageKey> }`.
**CMP-205 ExerciseLinkList** — `{ labels: ReadonlyArray<{ label: string; rows: number; suggestion: { id: string; name: string } | null }>;
value: ImportWizardState['links']; onChange(label: string, link): void }`; opens CMP-127 for "choose".
**CMP-206 ImportPreviewTable** — `{ rows: ReadonlyArray<PreviewRowView>; filter: RowStatus | 'all'; onFilter(f): void;
onOpenRow(i: number): void }`; statuses from the transfer model.
**CMP-207 RowResolutionDialog** — `{ row: PreviewRowView; onConfirm(decision: ImportRowDecision): void; onLeave(): void }`.
**CMP-208 ImportSummary** — `{ result: ImportResultView }`.
**CMP-209 ExportPanel** — `{ hasSessions: boolean; state: 'idle' | 'preparing' | 'error'; onDownload(): void }`; the
download is triggered by the container through a platform helper that saves a `Blob` (no long-lived link, ADR-009).
Tests (CMP-201..209): C each; F — screen UIACs.

**CMP-210 ConsentStep** — SCR-057 (WP-065): `{ identity: IdentityData; accountId: AccountId; onGiven(c: HealthConsent): void;
onNotNow(): void }`; the consent texts, CMP-010 "Sunt de acord" (busy while sending) and a text CMP-010 "Nu acum".

**CMP-211 ConsentSection** — SCR-002 (WP-065): `{ latest: HealthConsent | null | undefined; giveAgainHref: string;
onChanged(c: HealthConsent): void }`; the record line, CMP-010 "Retrage acordul" and CMP-013 to confirm, or the "Dă din
nou acordul" link.

**CMP-212 ConsentWithdrawnBanner** — journal routes after a withdrawal (WP-065, D-494): a `role=status` line and the "Dă
din nou acordul" link to SCR-057; not dismissible.

**CMP-213 DashboardGrid** — SCR-010, SCR-069 (F-098, ADR-033): `{ layout: DashboardLayout; views: WidgetViews;
editing: boolean; onChange(next: DashboardLayout): void }`, where `views` maps each type to its title and render (the
render half of the registry; the data half, `WidgetSpec`, is `apps/web/src/app/dashboard/specs.ts`). Task 757 built the
view mode (`layout` and `views`). Task 758 built edit mode as a `toolbar?(placement, index)` slot instead of `editing`
and `onChange`: the host (`ClientHome.tsx`, state in `useDashboard.ts`) passes the CMP-214 toolbar while editing, and
the edit UI (`EditMode.tsx`) is its own chunk loaded on "Personalizează" (D-481). Lays the widgets out
in list order on 2 columns (S one column, M and L two, L two rows; no reordering to fill a gap) and wraps each in
CMP-214. It never decides validity: changes go through `@reps/shared/dashboard` (C-PL-06) and the host maps error kinds
to copy keys (§1). Lives in `src/app`, the only place that composes domains (UI-D02).

**CMP-214 WidgetFrame** — inside CMP-213: `{ title: string; size: 'S' | 'M' | 'L'; sizes: ('S' | 'M' | 'L')[]; fixed:
boolean; configurable: boolean; editing: boolean; position: number; total: number; on: { up; down; size; configure;
remove } }`. A `section` named by `title` with its own error boundary and retry, so one failing widget leaves the
others usable (Task 757 built `title`, `size` and the boundary). Task 758 built the edit half as `WidgetToolbar` in
`apps/web/src/app/dashboard/EditMode.tsx`, rendered in the frame's `toolbar` slot: `role=toolbar` named by the title,
Move up and Move down only where a move is possible, Size as a CMP-026 MenuButton, Remove; Configure is not built while
no client type has config keys. In edit mode a toolbar of 44 × 44 px buttons whose names include the widget title; Remove is absent when
`fixed`; Size is absent with one size. Announces each change through the toast region and keeps focus on its toolbar; a fixed widget left alone has no
button, so its toolbar itself takes focus (Task 758).

**CMP-215 AddWidgetSheet** — SCR-010, SCR-069: `{ available: { type: string; title: string }[]; count: number; max:
24; onAdd(type: string): void; onClose(): void }`. A CMP-221 sheet listing the types not yet present; at 24 widgets it shows
`k:dashboard.tooMany` and adds nothing. Task 758 built it inside `EditControls` (`EditMode.tsx`) with Reset, Gata and
Renunță; a singleton's new id is its type, any other type gets the type and a short random suffix.

## 4. Data hooks (orchestration, per domain `ui/hooks`)

Hooks wrap the domain `data/` functions; they are not components and have no CMP id. Each mutation hook owns the
operation-id lifecycle: one id per intended action, created when the person presses the action, reused on retry
(BR-019), discarded after a definitive answer.

| Domain | Queries | Mutations |
| --- | --- | --- |
| identity | `useMyProfile` (C-ID-05), `useRestoreSession` (C-ID-03) | `useRequestSignInCode` (C-ID-01), `useVerifySignInCode` (C-ID-02), `useSignOut` (C-ID-04), `useUpdateDisplayName` (C-ID-06) |
| food | `useFoodDay(date)` (C-FO-06), `useFoodEntry(id)` (C-FO-07), `useClientFoodDay(clientId, date)` (C-FO-08) | `useSaveFoodEntry` (C-FO-01, label and energy-only inputs), `useReviseFoodEntry` (C-FO-02), `useReplaceEnergyOnlyEntry` (C-FO-05), `useDeleteFoodEntry` (C-FO-03), `useUndoDeleteFoodEntry` (C-FO-04) |
| strength | `useRecoverDraft` (C-ST-06, device), `useListSessions({ clientId?, from?, to? })` (C-ST-12), `useSession(id)` (C-ST-13), `useCalendarMonth(m)` (C-ST-14), `useSearchExercises` (C-ST-01), `useResumePrefill(exerciseId)` (C-ST-11), `useRestTimers` (C-ST-16), `useExerciseReminders` (C-ST-23), `useEquipment` (C-ST-20) | `useStartWorkout` (C-ST-04), `useSaveDraftSet` / `useEditDraftSet` / `useDeleteDraftSet` (C-ST-05), `useSetDraftSessionDate` (C-ST-25, device), `useDiscardDraft` (C-ST-07), `useFinishWorkout` (C-ST-08), `useReviseWorkoutSession` (C-ST-09, set edit, set delete and its Undo), `useDeleteWorkoutSession` / `useUndoDeleteWorkoutSession` (C-ST-10), `useCreateExercise` (C-ST-02), `useRenameExercise` (C-ST-03), `useSetRestTimer` (C-ST-15), `useSaveExerciseReminder` (C-ST-21), `useRemoveExerciseReminder` / `useUndoRemoveExerciseReminder` (C-ST-22), `useSaveEquipment` (C-ST-19) |
| consent | `useMyConnections` (C-CO-07; split into trainers and clients on the device), `usePendingInvitations` (C-CO-06), `usePreviewInvitation(secret)` (C-CO-04, after `readInvitationSecret` C-CO-11), `useConnection(rid)` (C-CO-12), `useGrantHistory(rid)` (C-CO-09) | `useAcceptInvitation` (C-CO-05), `useCreateInvitation` (C-CO-01), `useReissueInvitation` (C-CO-02), `useCancelInvitation` (C-CO-03), `useChangeGrant` (C-CO-08). Decline has no hook: it changes nothing on the server (RV3-010) |
| coaching | `useListSessionNotes` (C-CH-03), `useListSessionComments` (C-CH-08), `usePreparationNote` (C-CH-11) | `usePublishSessionNote` (C-CH-01), `useEditSessionNote` (C-CH-02), `useRecordNoteDisplayed` (C-CH-04), `useAddSessionComment` (C-CH-05), `useEditSessionComment` (C-CH-06), `useDeleteSessionComment` / `useUndoDeleteSessionComment` (C-CH-07), `useSavePreparationNote` (C-CH-09), `useUnpinPreparationNote` / `useUndoUnpinPreparationNote` (C-CH-10) |
| transfer | `useImportCandidates` (C-TR-04; stores nothing) | `useImportWorkouts` (C-TR-06), `useExportWorkouts` (C-TR-07) |

Trainer-facing queries (`useClientFoodDay`, `useListSessions` with `clientId`, `useSession` on a trainer route,
`useConnection`, `useListSessionNotes` in trainer mode) use `staleTime: 0`,
`refetchOnWindowFocus: true` and remove their cache entry on a `denied` error (ADR-011, UI-D09).

## 5. Component test policy

- **C tests** render one component with Testing Library in jsdom, query by role and accessible name only (no
  `querySelector`, FLOW 01 ER §K), and run both themes by toggling `prefers-color-scheme` emulation where colour-dependent
  classes are asserted.
- **U tests** cover every pure function named in this file (parsers, civil dates, timer remaining time, calendar grid,
  wizard reducer).
- Components are tested with plain props; containers are tested through find-it tests with the domain `data/` layer
  replaced by in-memory fakes that implement the same interface (no network, ADR-017).
