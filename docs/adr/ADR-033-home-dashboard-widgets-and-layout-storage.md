# ADR-033: Customizable home dashboard: a widget registry, a platform-neutral layout model in `@reps/shared` and a per-account layout stored by an idempotent command

- Status: Accepted (owner, 2026-12-18, Question 764: "Approve the scope change and ADR-033"). Partly built: Tasks 752 to 758 are done; Task 759 (phone renderer and edit mode) is partly done and Task 760 (drag) is todo. Feature F-098 Customizable home dashboard, Epic 198.
- Revision 2026-12-18 (owner answers to Questions 766, 767 and 768): a separate trainer home layout on a new route
  (SCR-069, Task 761) with its own widget catalogue; the layout is stored per account and surface; limits 24 widgets and
  8 KB per layout; a 2-column phone grid with S, M and L. Decisions 2, 4, 5 and 10, Not in this change and Defaults
  below are revised.
- Revision 2026-12-18 (Question 770, Task 753): the trainer home is `/conexiuni/panou`, reached from SCR-030; the shared
  package is `@reps/shared` (earlier text said `@ritm/shared`, which does not exist); the design record is written
  (functional spec F-098, BR-050, BR-051, C-PL-06, C-ID-13, C-ID-14, SCR-069, RT-45).
- Date: 2026-12-18 · Stage: proposal from `docs/research/dashboard-widget-spec-proposal.md`; change class C5 with C4
  (`docs/flow-07/change-management.md` §3: the highest class applies)
- Evidence: competitor research in `docs/research/ui-components.md` (no researched competitor offers an editable
  dashboard; evidence for the four food apps is thin) and the dashboard references in
  `docs/research/work/parts/ui-dashboard-refs.md`.

## Scope change request (C5, with C4)

This section is the request. The owner approved it on 2026-12-18 (Question 764). Approval is recorded in `planning/`,
because `docs/flow-10/owner-decisions.md` is frozen. The feature is registered as F-098 Customizable home dashboard and
is covered by Epic 198 in `planning/`, not by a work package: the owner chose to let the work-package check read the
planning store (Question 765, `docs/flow-07/change-management.md` §5).

- **Trigger:** the owner asked for researched competitor components and for configurable dashboard widgets the user can
  edit, reorder and resize, like an Android home screen (session of 2026-12-18).
- **Feature:** F-098 Customizable home dashboard (registered 2026-12-18, Task 752).
- **What changes for the user:** `/jurnal` (SCR-010 Journal today) shows a user-ordered list of widgets instead of two
  fixed sections. An edit mode lets the user move, resize, configure, add, remove and reset widgets. A new account sees
  today's composition, unchanged. An account with a client or a pending invitation also gets a trainer home (SCR-069) with its own
  layout and widgets (Question 766).
- **Class:** C5 (adds a feature to the release) and C4 (a table, a command, a shared model: new authorization surface and
  migration). The owner approves.
- **Owner answers, session of 2026-12-18 (Question 764):**
  - Layout model: an ordered list with preset sizes, not a free x, y grid.
  - Storage: on the server, per account, with a same-device cache.
  - Trainer home: a separate layout on a new route, shown once the account has a client or a pending invitation
    (Question 766).
  - Limits: 24 widgets and 8 KB per layout (Question 767).
  - Phone grid: 2 columns; S is half width, M full width, L full width and double height (Question 768).
- **Not in this change:** OS home-screen widgets for the web app or Expo; any widget for a deferred feature (AI food
  scanning, D-480); the existing trainer screens SCR-030 and SCR-042 to SCR-045 (they stay fixed; the trainer home links to them); new tokens.

Impact list (change-management §4; each item to be marked unchanged, changed or a follow-up task when the owner
approves): `docs/flow-02/features.json`, `docs/flow-02/feature-register.md`, `docs/flow-10/selection.json`,
`docs/flow-10/scope-manifest.*`, `docs/flow-03/functional-specs.md`, `docs/flow-03/business-rules.md`,
`docs/flow-04/contracts.md`, `docs/flow-04/data-model.md`, `docs/flow-04/domains.md`, `docs/flow-05/screens.md`
(SCR-010 revised; one edit surface), `docs/flow-05/navigation.md`, `docs/flow-05/components.md`,
`docs/flow-05/ui-tests.md`, `docs/flow-06/test-matrix.md`, `planning/tasks.json`, `docs/flow-07/roadmap.md`,
`docs/backlog.md`, `docs/gaps.md`, `docs/ui-inventory/inventory.md`. Merged packages touched: the screen of F-017 Food
journal day view and daily totals and F-018 Strength set logging with resume last set (SCR-010 is their landing
screen), so regression tests apply (change-management §5).

## Problem

SCR-010 composes the food and workout sections in a fixed order (`docs/flow-05/screens.md:292`). Users cannot choose
which of the selected features they see first, and each new feature widens the fixed page. Two facts shape the answer:

1. The layout must work on web and on the Expo app, so the model cannot live in `apps/web/src/app`.
2. A per-account layout is user data stored on the server. ADR-031 kept appearance on the device only (Question 162), so
   this is a new kind of user setting and needs its own decision.

## Constraints

- Authorization is decided in the database, never in the client (ADR-009, QG-13). The layout is not a journal category
  and is never read through `can_read`.
- Migrations are forward-only (QG-10); commands carry an operation id and are idempotent (ADR-010, ADR-025 pattern).
- Typed errors, no silent clamping (QG-15, ADR-012).
- No journal content or personal data in logs or in the layout (QG-05); no new origin, dependency or telemetry (QG-08,
  ADR-016). Amended by owner decision 2026-12-26: new dependencies are accepted; drag (Task 760) uses `@dnd-kit` on
  the web and `react-native-sortables` on the phone.
- Visible text in Romanian through `t()` (QG-07, ADR-014).
- Cross-domain composition happens only in `src/app` through slots (`docs/flow-05/components.md` §1, UI-D02), so widget
  _rendering_ stays in the apps; only the model is shared.
- WCAG 2.2 SC 2.5.7 Dragging Movements (AA) needs a single-pointer alternative to dragging.

## Alternatives

### Layout model

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Ordered list, each widget with a preset size from its type's allowed sizes | Flows on a phone with no collision rules; Move and Size are plain buttons, so WCAG 2.5.7 holds; no resize library on Expo | No free placement like a real home screen |
| B. Free x, y, w, h grid (Grafana `gridPos` style) | Closest to an Android home screen | Needs a web grid library with no documented accessibility and a custom resize layer on Expo (no documented cross-cell resize); heaviest accessibility work |

### Where the shared model lives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. A subpath `@reps/shared/dashboard` (precedent: the appearance vocabulary moved to `@reps/shared/appearance`, `docs/flow-04/domains.md:123`) | No new package, no new domain edge, no matrix change | `@reps/shared` grows by one pure module |
| B. A new package `@reps/dashboard` | Clear ownership | New package, new edges and matrix row, EN-7 constant, architecture-test row |
| C. A copy per app | No shared code | Web and Expo drift; the validator can disagree between clients |

### Storage

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Server, one row per account, written by an idempotent command | Follows the user to a new phone | A forward-only migration, row-level security, a command and contract rows |
| B. Same device only (ADR-031 appearance precedent) | No database surface | Layout lost on a new phone or browser; the two clients never agree |

## Decision (proposed)

Layout A, shared model A, storage A.

1. **Shared model.** `@reps/shared/dashboard` holds platform-neutral, pure code: the `DashboardLayout` and
   `WidgetPlacement` types, `validateLayout`, `moveWidget`, `resizeWidget`, `addWidget`, `removeWidget`,
   `reconcileLayout` and `defaultLayout`. No React, no I/O, no clock. The registry (the widget definitions with their
   `render`) lives in each app and is passed to these functions as data, so the model never imports a domain or an app.
2. **Layout shape.** `{ version: 1, surface, widgets: [{ id, type, size, config }] }`, where `surface` is
   `client_home` (SCR-010) or `trainer_home` (SCR-069). Order is list order. A type declares its surface and its
   allowed sizes; the first size is the default. Singleton and non-removable flags live in the registry. A type on the
   wrong surface is a typed error.
   On a phone the list flows into 2 columns: S spans one column and one row, M two columns and one row, L two columns
   and two rows. Two consecutive S widgets share a row; an S followed by an M or L leaves the other half of its row
   empty. Nothing is reordered to fill gaps.
3. **Typed errors.** `validateLayout` returns `Result<DashboardLayout, LayoutError>` with kinds such as `unknown_type`,
   `size_not_allowed`, `duplicate_singleton`, `too_many_widgets`, `layout_too_large` and `config_invalid`. Nothing is clamped or repaired
   silently. `reconcileLayout` returns the layout plus the list of widgets it dropped (for example because a feature is
   disabled), and the host shows that list to the user.
4. **Table.** `public.identity_dashboard_layouts(account_id, surface, layout jsonb, revision, updated_at)`, primary key
   `(account_id, surface)`, owned by the identity domain next to `identity_profiles`. Row-level security: the owner may
   read their own rows; nobody writes directly. The layout is not a journal category and is absent from `can_read`; a
   trainer never reads a client's layout.
5. **Commands.** `get_dashboard_layout(surface)` returns the owner's row for that surface or none.
   `set_dashboard_layout(op_id, surface, layout, base_revision)` is `security definer`, requires `auth.uid()`, validates the layout server-side with the same rules,
   records the operation receipt with `private.op_begin` and `private.op_finish`, and returns typed errors. A stale
   `base_revision` returns the current layout, as in ADR-031 and ADR-012. The operation name is
   `identity_set_dashboard_layout`; the health-consent gate of `op_begin` does not apply, because it covers only
   `food_*`, `strength_*` and the two import commands
   (`supabase/migrations/20261222060100_transfer_activities.sql:130`), and a layout holds no journal data. Contracts
   C-ID-13 and C-ID-14 (Task 753).
6. **Device cache.** The device store keeps the last known layout so the dashboard renders at once, without a flash.
   The server copy wins on conflict and the user sees the conflict, not a silent overwrite.
7. **Edit mode.** Per-widget Move up, Move down, Size, Configure and Remove buttons; drag is an enhancement that calls
   the same functions. Each change is announced in a live region. Targets are at least 44 by 44 pt. Reduced motion is
   respected.
8. **Per-widget isolation.** Each widget has its own query and states and its own error boundary; one failure does not
   blank the page.
9. **Fixed widgets.** Start or continue workout and the trainer-note link are not removable; the draft-recovery
   redirect (UI-D23) and the connection banner are not widgets.
10. **Trainer home.** SCR-069 at `/conexiuni/panou` (RT-45), reached from a link on SCR-030 Connections shown only once
    the account has a client or a pending invitation (Question 770; the navigation bar keeps its 4 destinations), the same progressive disclosure as SCR-030 (RV3-009, no role flag). Its widgets use only
    existing trainer reads: `listMyConnections` (C-CO-07), `listPendingInvitations` (C-CO-06), `listWeekTags`
    (C-CH-18), and, for one pinned client, `listSessions` (C-ST-12), `getClientFoodDay` (C-FO-08, no totals,
    AC-F003-04), `getPreparationNote` (C-CH-11) and `getClientGoals` (C-FO-25). A pinned-client widget stores only
    the relationship id in its config, never a name or journal content. The database still decides every read through
    `can_read` (ADR-009). The layout command checks only the id's shape, so identity gains no edge to consent. When a
    connection ends or a grant is revoked, `reconcileLayout`, given the account's connections (C-CO-07), drops the widget before any client read and reports it; an empty read alone cannot tell a revoked grant from an empty day. No
    trainer widget shows a total, average or count computed over a client's entries (AC-F003-04, BR-025).

## Rationale

- List-with-presets gives the same Move and Size actions that accessibility needs, so drag is optional, and it needs no
  resize library on Expo.
- A subpath in `@reps/shared` repeats a precedent the repository already accepted, without a new package or a matrix
  change.
- Server storage is the only option that keeps the layout across devices, which a phone-first app needs. The cost is one
  small, owner-only table.

## Consequences

- One migration, one table, two commands, contract rows and SQL policy tests.
- A new screen, SCR-069 Trainer home, its route RT-45 and its link on SCR-030 (Task 761).
- SCR-010 is rendered from the registry; its default output must equal today's composition (acceptance criterion 1 in the
  spec).
- `docs/flow-05/components.md` gains contracts for the new shared components (Card, StatTile, MacroBar, Chip, WeekStrip,
  BottomSheet, Banner) as the spec's phase 1 builds them.

## Risks

- Demand is untested: no competitor offers this. Mitigation: phase the work (spec §9) so the owner can stop after any
  phase.
- A server layout is user data on a new table: a policy mistake could expose it. Mitigation: owner-only read, no direct
  write, SQL tests in the authorization matrix.
- A client and server validator can disagree. Mitigation: one shared model; the command runs the same rules.
- Free placement is not built, so a user who expects a true home-screen grid may be disappointed.
- A pinned-client widget keeps a relationship id in the trainer's own row after the connection ends, until the next
  reconcile save. The id is pseudonymous and owner-only; whether keeping it needs a retention rule is a legal question,
  not a constraint (operating-model §7.2); legal item 50.

## Reversibility

The table and commands are additive. Removing the feature means rendering the default layout and leaving the table
unused; the migration is not edited (QG-10), a later forward migration drops it. The shared model is a pure module.

## Verification

SQL tests: only the owner reads a row; no direct write; a stale revision returns the current layout; a repeated
operation id returns the stored result and a changed payload under the same id is `operation_conflict`. Unit tests for
the model functions and every error kind. Find-it tests for edit mode with buttons only. A browser smoke at 390 px with
200 % text. New tests follow the deferral policy (`planning/test-gaps.md`, operating-model §7.5).

## Dependencies

ADR-009, ADR-010, ADR-012, ADR-014, ADR-016, ADR-022, ADR-025, ADR-031, ADR-032.

Defaults (change if needed), proposed by the author and not owner decisions:

- At most 24 widgets and 8 KB of serialized layout per layout, so per account and surface (`too_many_widgets`, `layout_too_large`);
  owner decision 2026-12-18, Question 767.
- Sizes S, M and L on a 2-column phone grid, visible as Mic, Mediu and Mare through `t()`; owner decision 2026-12-18,
  Question 768.
- Edit-mode action label, size names and widget titles are new copy keys, Romanian, to be written with the screens.
