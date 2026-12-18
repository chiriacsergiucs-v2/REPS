# Proposal: component book and customizable dashboard (widgets)

Proposal and research input only. It does not change the approved scope, the feature register, the scope manifest or any
ADR, and nothing here is built. Status: the scope and ADR-033 are owner-approved (Question 764); this file stays a proposal for the design record (Task 752). Evidence for the competitor claims is in
`docs/research/ui-components.md` and its part files; this file does not repeat it. Created 2026-12-18.

## 1. Why this is a proposal and not a task

- A customizable dashboard is not in the approved scope: a search of `docs/flow-10/scope-manifest.md` and
  `docs/flow-02/feature-register.md` for "dashboard", "widget" and "home screen" returned no match (2026-12-18). Building
  it needs a change request and a feature id first (CLAUDE.md, Hard rules › Scope).
- The change is drafted as a scope change request inside `docs/adr/ADR-033-home-dashboard-widgets-and-layout-storage.md`
  (Accepted by the owner on 2026-12-18, Question 764; Epic 198 in `planning/`). Section 8 records which decisions are answered
  and which stay open (Questions 765 to 768).
- No researched competitor offers this (`ui-components.md` §4), so demand is untested. Section 9 phases the work so the
  owner can stop after any phase.

## 2. What the repo already has

The "book of components" is not a blank page. It exists in four places; this proposal extends them.

| Piece | Where | State |
| --- | --- | --- |
| Visual source of truth | Ritm design-system artifact `b3e13caa-4dd6-408f-9d9d-4ba2b813bfae` (CLAUDE.md, Design source) | The artifact wins over repo copies |
| Token copy | `apps/web/src/ui-kit/tokens.css`, `packages/tokens` | Derived from the artifact |
| Web kit | `apps/web/src/ui-kit/index.ts`: Button, Checkbox, ChoiceGroup, ConfirmDialog, ConflictPanel, DateStepper, Dialog, FieldError, Icon, ListRow, MenuButton, NumberField, ProgressRing, SaveStatus, States (Empty, Loading, Denied, StatusTag), TextField, Toast | 20 files, built |
| Native kit | `packages/ui-native/src/index.ts`: Button, Checkbox, ChoiceGroup, ConfirmDialog, ListRow, Loading, Screen, StatusBanner, TextField, ToggleRow, AppText | 12 files, built |
| Contracts | `docs/flow-05/components.md` (props, external state, local state, side effects, tests per CMP) | The format every new component follows |
| Screen inventory | `docs/ui-inventory/inventory.md`, UI-001 to UI-050 | Drawn in 4 themes |

Rules that already bind a new component (not restated, only pointed to):

- A component is shared only with at least two distinct users in different domains or screens (`components.md:33`, §2).
- Rendering takes computed props and emits intents; business rules live in `model` (`components.md:16`, §1).
- Cross-domain composition happens only in `src/app` route elements through slots (`components.md` §1, UI-D02).
- All visible text through `t()` with a typed key, Romanian, `ro-RO` formatting (CLAUDE.md, Hard rules › Text).
- `ProgressRing` is decorative and hidden from assistive technology, so figures must stay as text next to it
  (`apps/web/src/ui-kit/ProgressRing.tsx`, header comment).

## 3. The main screen today

`SCR-010 Journal today`, route `/jurnal` (`docs/flow-05/screens.md:292`): a fixed page, "Jurnal", with a food section
(DayTotals CMP-100, AddFoodMenu CMP-104, link "Vezi ziua") and a workout section (WorkoutStartCard CMP-134, last
session, an unread-trainer-note link). Below 1280 px the sections stack; at 1280 px they sit in two panes. A transient
ConnectedBanner (CMP-169) shows only right after accepting an invitation. A launch with a recoverable draft skips this
screen and opens SCR-021 (UI-D23, F-019 Workout draft recovery).

The widget system replaces the fixed section list with a user-ordered list of widgets. Everything else in SCR-010 stays.

## 4. Component book: gaps to fill

Competitors share a vocabulary (`ui-components.md` §3). Against the web kit's file list, these have no component in
`apps/web/src/ui-kit` (some may exist inside a domain, for example DayTotals; check `components.md` before building):

| Gap | Used for | Seen in (research) |
| --- | --- | --- |
| Card / Surface | Container for every widget | all four apps |
| StatTile | One figure with label and trend | MFP, Eat & Track |
| MacroBar | Protein, carbs, fat against goal | MFP, Eat & Track |
| Chip | Streak, status, filter | MFP, Eat & Track |
| WeekStrip | Day navigation with per-day state | Eat & Track |
| TabBar (bottom) | Primary navigation on phone | all four apps; `PrimaryNav` CMP-003 exists in the shell |
| BottomSheet | Add, configure, size picker | not found in competitor sources |
| Banner | Upsell or notice inside a card | MFP, Eat & Track |

How to add one (the book's rules):

1. Draw it in the design-system artifact first (`components/<Comp>/README.md` and `preview.html`); the artifact wins on
   any difference.
2. Write its CMP contract in `components.md` format, with states: default, loading, empty, error, disabled. Competitors
   give no state reference, so the contract is the reference.
3. Build web in `apps/web/src/ui-kit`, native in `packages/ui-native`, same props. Text through props (native kit rule,
   CLAUDE.md, Repository layout).
4. Justify sharing with two users. The widget host and one other screen satisfy this for Card and StatTile.

## 5. Widget system

### 5.1 Terms

- **Widget**: a self-contained dashboard card of one type, with its own data hook, loading, empty and error states.
- **Layout**: the user's ordered list of widget instances.
- **Host**: the dashboard container in `src/app` that renders a layout and owns edit mode.

### 5.2 Widget definition (registry entry)

```ts
interface WidgetDefinition<Config = unknown> {
  type: WidgetType;                       // stable id, never reused
  titleKey: MessageKey;                   // typed copy key, Romanian
  feature: FeatureId;                     // hidden when the feature is not enabled
  sizes: ReadonlyArray<WidgetSize>;       // allowed sizes; first is the default
  configSchema?: ConfigSchema<Config>;    // none = no Configure action
  removable: boolean;                     // false for widgets that must stay
  singleton: boolean;                     // at most one instance
  render: (props: { config: Config; size: WidgetSize }) => ReactElement;
}
```

Why a fixed `sizes` list and not free spans: iOS offers fixed families, Android and Grafana declare min and max per
type (`ui-dashboard-refs.md`). Per-type allowed sizes keep every widget designable and testable at each size.

### 5.3 Layout schema

```ts
interface WidgetPlacement { id: string; type: WidgetType; size: WidgetSize; config: unknown }
interface DashboardLayout { version: 1; widgets: ReadonlyArray<WidgetPlacement> }
```

Order is the list order; position is derived. This is deliberately simpler than Grafana's `gridPos` x, y, w, h. A list
with sizes flows on a phone with no collision rules and gives the same Move up and Move down actions that WCAG 2.5.7
needs. Free x, y placement is a later option if the owner wants a true home-screen grid (decision D-W1).

### 5.4 Pure functions (in `model`, no React, no I/O)

- `validateLayout(raw): Result<DashboardLayout, LayoutError>`: typed errors such as `{ kind: 'unknown_type' }`,
  `{ kind: 'size_not_allowed' }`, `{ kind: 'duplicate_singleton' }`. Errors are returned, never silently clamped (QG-15,
  ADR-012).
- `defaultLayout(enabledFeatures): DashboardLayout`: reproduces today's SCR-010 composition so day one looks unchanged.
- `moveWidget`, `resizeWidget`, `addWidget`, `removeWidget`: return a new layout or a typed error.
- `reconcileLayout(layout, enabledFeatures)`: drops widgets of disabled features and reports what it dropped, so the
  host can tell the user instead of hiding the loss.

### 5.5 Starter catalogue

Each row maps to existing features and components (names from `docs/ui-inventory/inventory.md`). Sizes S, M, L are
placeholders until D-W1 fixes the grid.

| Widget | Feature | Reuses | Sizes | Removable |
| --- | --- | --- | --- | --- |
| Day totals | F-017 Food journal day view and daily totals | CMP-100 DayTotals, ProgressRing | M, L | yes |
| Add food | F-017 Food journal day view and daily totals | CMP-104 AddFoodMenu | S | yes |
| Water | F-091 Water tracking | water entry from SCR-011 | S, M | yes |
| Fasting timer | F-092 Intermittent fasting timer | SCR-011 timer | S, M | yes |
| Goals progress | F-093 Personal calorie and macro goals | MacroBar (new) | M, L | yes |
| Start or continue workout | F-018 Strength set logging with resume last set | CMP-134 WorkoutStartCard | M | no, the first action must stay one tap from landing |
| Last session | F-018 Strength set logging with resume last set | `listSessions` newest | S, M | yes |
| Workout calendar | F-045 Completed workout calendar | SCR-023 data | M, L | yes |
| Personal records | F-096 Personal records per exercise | SCR-060 data | M | yes |
| Exercise progress | F-097 Exercise progress graph | SCR-060 data | L | yes |
| Trainer note link | F-020 Coaching invitation and connection | unread-note link, shown only with an unread note | S | no, conditional |

Not widgets: ConnectedBanner (transient), the draft-recovery redirect (UI-D23), and anything in the trainer screens
(UI-024 to UI-029). In v1 the trainer views are not customizable. Whether trainers get a dashboard is open (D-W5).

### 5.6 Edit mode

- Entry: a "Personalizează" action on the dashboard header (key proposed, Romanian). Exit: Done saves, Cancel discards,
  Reset restores `defaultLayout`.
- While editing, every widget shows a toolbar: Move up, Move down, Size (menu of that widget's allowed sizes), Configure
  (only with a `configSchema`), Remove (only if `removable`). An "Add widget" sheet lists registry entries not yet
  present (or any, if not a singleton).
- Drag is an enhancement on top: it calls the same `moveWidget`. This satisfies WCAG 2.2 SC 2.5.7 Dragging Movements
  (AA), which needs a single-pointer alternative; keyboard-only drag does not (`ui-dashboard-refs.md`, Accessibility).
- Each change is announced in a live region (web) or through `AccessibilityInfo.announceForAccessibility` (native).
  Focus stays on the moved widget's toolbar. Targets are at least 44 by 44 pt. Motion respects reduced-motion.
- A widget never decides validity of a layout. The host calls the model and maps error kinds to copy keys, the same split
  as `components.md` §1.

### 5.7 Per-widget isolation

Each widget has its own query, its own `LoadingState` and `EmptyState`, and an error boundary of its own, so one failing
widget does not blank the page (the shell has `RouteErrorBoundary` CMP-006 for routes; a widget-level boundary is new).
Widgets are lazy so a long layout does not load every widget's code up front.

### 5.8 Persistence and authorization

- The layout is the user's own data. Storing it server-side needs a forward-only migration, row-level security that lets
  only the owner read and write it, and a command through the one network door (CLAUDE.md, Hard rules).
- Saves are online-first with idempotent commands (ADR-010). A same-device cache avoids a layout flash on launch.
- No telemetry on layout use (QG-08, ADR-016).
- Layout holds only widget types, sizes and non-personal config. No journal content goes in it (QG-05).

### 5.9 Platform split

Web and Expo both render the dashboard. The layout schema, validation and defaults must be platform-neutral and shared,
like the appearance vocabulary that moved to `@ritm/shared/appearance` (`docs/flow-04/domains.md:123`). Each platform owns
its renderer and its edit-mode gestures. The proposal is a subpath `@ritm/shared/dashboard`, not a new package (D-W3).

### 5.10 Library options (all MIT, registry-checked 2026-12-18; see `ui-components.md` §6.3)

| Need | Option | Note |
| --- | --- | --- |
| Web drag reorder | `@dnd-kit` sortable | documented keyboard sensor and announcements; last release Dec 2024 |
| Web drag and resize in a grid | `react-grid-layout` 3.1.0 | only needed if D-W1 chooses a free grid; no documented accessibility |
| Native drag reorder | `react-native-sortables` or `react-native-reanimated-dnd` | resize across cells not documented |
| Resize | none needed for the preset-size model | the Size menu changes a list entry; no library |

The preset-size, list-based model in 5.2 and 5.3 needs only a sortable library, on the web or native. This is the main
effort and risk difference from a free-form grid, and the reason it is the recommended starting point.

## 6. Acceptance criteria (draft)

Each becomes an AC or UIAC with a test once a feature id exists. New tests follow the deferral policy
(`planning/test-gaps.md`, operating-model §7.5).

1. First launch shows the same content as SCR-010 does today (default layout equals today's composition).
2. A user can move, resize, add, remove and reset widgets using only buttons, on a phone, with no dragging.
3. Every change is announced to assistive technology; focus is never lost after a move.
4. A layout with an unknown type, a disallowed size or a duplicated singleton is rejected with a typed error, not
   repaired silently; the user sees what was dropped.
5. A widget of a disabled feature never renders and is reported by `reconcileLayout`.
6. One widget failing to load leaves the others usable.
7. The layout survives reload and sign-in on another device (if server-side, D-W2).
8. All visible text is Romanian through `t()`; no JSX text literals.
9. Start-workout stays reachable in one tap from landing (SCR-010 Outcomes).

## 7. Risks

- Scope and demand: not in scope, and no competitor proof of demand. Mitigation: phases below.
- Thin competitor evidence (`ui-components.md` §2): visual choices should come from the design-system artifact, not from
  copying a competitor.
- Free-form grids on a phone are costly and hard to make accessible. Notion's mobile apps do not support multiple columns
  (`ui-dashboard-refs.md`, Others), a signal for a single-column list.
- Expo has no documented cross-cell resize; the preset-size model avoids needing one.
- Layout storage adds a migration and RLS surface (QG-10, QG-13).

## 8. Decisions needed from the owner

| Id | Decision | Options | Recommendation |
| --- | --- | --- | --- |
| D-W0 | Add the dashboard to scope | change request and feature id, or stop after the component book | Run the component-book phase regardless; it serves every screen |
| D-W1 | Layout model | list with preset sizes, or free x, y grid | **Answered 2026-12-18:** list with preset sizes (phone-first, accessible, no resize library) |
| D-W2 | Layout storage | server per account, or same-device only | **Answered 2026-12-18:** server with a device cache, so a new phone keeps the layout; costs a migration. Appearance stays device-only (ADR-031), so this is a new kind of user setting |
| D-W3 | Where the shared layout model lives | subpath `@ritm/shared/dashboard`, new package, or a copy per app | Subpath in `@ritm/shared`: precedent exists, no new package or domain edge. This refines the earlier recommendation of a new package; a copy per app would let web and mobile drift |
| D-W4 | Phone grid and size labels | fixed number of columns per size | Open: no source fixes a number for a phone-first app |
| D-W5 | Trainer dashboard | none in v1, or a trainer layout | None in v1; the trainer reads through consent, not a personal layout |

## 9. Phases (each can stop the work)

1. **Component book gaps** (section 4): Card, StatTile, MacroBar, Chip, WeekStrip, BottomSheet in the artifact, the CMP
   contracts, web and native kits. No scope change needed.
2. **Registry and fixed layout**: the widget registry, `defaultLayout`, SCR-010 rendered from it, no editing. Behaviour
   unchanged. Needs D-W0.
3. **Edit mode, buttons only** (web, then native): move, size, configure, remove, add, reset; persistence per D-W2.
4. **Drag enhancement** on top of phase 3.
5. **Further widgets** from the catalogue, one per feature, as the features ship.

## 10. Not covered

OS home-screen widgets for the PWA and for Expo (competitors offer calories and macros widgets; `ui-components.md` §4) are
not researched or specified here. Dark and light themes and glass or solid variants are the artifact's job, and no
widget-specific tokens are proposed yet.
