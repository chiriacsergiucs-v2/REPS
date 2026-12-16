# ADR-031: Admin role and app settings: a database-checked admin that sets appearance defaults and limits and reads no journal data

- Status: Accepted (owner, 2026-12-15: Question 158 answered "New in-app admin role", the design revised the same day
  for per-user appearance, and accepted in the Claude Code session)
- Date: 2026-12-15 · Stage: Task 694 Appearance settings and admin guards; this ADR amends ADR-009 (change class C4)

## Scope decision

- Decided by: the owner (repository owner, in the Claude Code session), 2026-12-15, through Questions 157 to 163:
  - Appearance is in scope, milestone v1 (Question 157).
  - Admin is a new in-app role (Question 158) and its prerequisites and guards stay.
  - The dashboard is a route inside the app behind the admin check (Question 159).
  - Question 160 is revised: the surface (Fitness Glass or Fitness Solid) and light, dark or follow-system are per-user
    toggles in the menu, available to everyone.
  - The admin sets the default for new users and can lock or disable options (Question 161).
  - The user's choice is stored on the device only (Question 162).
  - The light theme is designed in the design system now (Question 163).

## Problem

Users choose their own appearance, but someone must set the defaults and be able to switch an option off for everyone
(for example glass on slow phones). ADR-009 knows only clients and trainers, so no actor can write app-wide state. A new
role changes authorization and must not open a path to journal data.

## Constraints

- Authorization is decided in the database, never in the client (ADR-009, QG-13).
- Migrations are forward-only (QG-10); commands carry an operation id and are idempotent (ADR-025 pattern).
- Typed errors, no silent clamping (QG-15, ADR-012).
- No journal content or personal data in logs (QG-05); no new origin, dependency or telemetry (QG-08, ADR-016).
- Visible text in Romanian through `t()` (QG-07, ADR-014).
- The owner's operator access to provider projects stays outside the app (threat model TH-039).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. An admin table and one predicate `private.is_admin()`; app settings in one table written only by an admin command | Same deny-by-default style as `can_read`; testable in SQL; no journal access by construction | One new table, one function, one policy |
| B. An admin flag on the account row | Fewest tables | Mixes a privilege with a profile row that clients can touch; harder to prove no client write path |
| C. Owner-only operator path, no in-app role | No authorization change | Rejected by the owner (Question 158) |

## Decision

Option A.

1. **Admin table.** `private.admins(account_id, granted_at, granted_by)`. No API role can read or write it. A row is
   added only by a migration or the owner's operator action; there is no sign-up or self-service flow.
2. **Predicate.** `private.is_admin()` is `security definer`, checks `auth.uid()` against the table, and returns false
   for everyone else, including anonymous callers.
3. **Settings table.** `public.app_settings(key, value, revision, updated_at, updated_by)`. Row-level security: every
   signed-in account may read; nobody may write directly. Fixed keys and values:
   - `default_surface`: `glass` or `solid` (default `glass`)
   - `default_mode`: `system`, `light` or `dark` (default `system`)
   - `glass_allowed`: `true` or `false` (default `true`); when `false`, every device uses solid.
4. **Write command.** `set_app_setting(op_id, key, value, base_revision)` is `security definer`, requires
   `private.is_admin()`, validates the key and value against the fixed list, records the operation receipt
   (`private.op_begin`, `private.op_finish`) and returns typed errors. A stale `base_revision` returns the current
   value (ADR-012).
5. **No journal access.** The admin role grants nothing in `can_read` or any journal policy. An admin reads and writes
   journals only as an ordinary account, under the same consent rules as everyone.
6. **Audit.** Each setting change writes a row with actor, key, old and new value and an instant. No journal content
   and no personal data other than the actor's account id (QG-05).
7. **User choice stays on the device.** The menu offers Mod (Sistem, Luminos, Întunecat) and Suprafață (Sticlă, Solid)
   to everyone. The choice is kept in the device's local storage (read before the first paint, so there is no flash), never
   sent to the server. A device with no choice uses
   `default_mode` and `default_surface`. Effective mode is the choice, or the system colour scheme when the choice is
   Sistem. Effective surface is solid when `glass_allowed` is `false` or the device asks for reduced transparency,
   otherwise the choice. Before sign-in, the app uses the last cached values, else system and glass.
8. **Admin dashboard.** A route inside the app, for admins only. The route guard only hides the entry; the decision is
   the database's. A non-admin who reaches the route gets the typed error, not the data.
9. **Roles do not stack.** Admin is not a trainer or client permission; an account may be several, and each check is
   independent.

## Rationale

One predicate in the database keeps the rule on every path, as in ADR-009, and keeping the admin outside every journal
policy means a compromised admin account cannot read health data. Keeping the user's choice on the device needs no
table, no network call and no personal data.

## Consequences

- ADR-009 gains a revision line pointing here; its subjects are still accounts, now with one non-journal privilege.
- The domain list needs a home for `app_settings` and the admin predicate: proposed in `identity`, since it concerns
  who the actor is [VERIFY with architecture-validation before coding].
- A new setting later reuses the table; a setting that affects journal data or consent needs its own ADR.
- SQL tests must prove: non-admin write denied, anonymous denied, admin write accepted, invalid key or value rejected,
  stale revision returns the current value, admin reads no journal row without consent.
- Client tests must show that a device without a choice uses the defaults, and that `glass_allowed=false` forces solid.

## Risks

- A policy added later that grants admins journal reads; the SQL test above fails if so.
- Admin account compromise changes defaults for new users or turns glass off for everyone (low impact); MFA for admin
  accounts is an owner action, not verified.
- First-admin bootstrap by migration puts an account id in the repository; prefer an operator action with the id kept
  out of the repository (QG-12).
- A device-only choice is lost on a new device; accepted by the owner (Question 162).

## Reversibility

High: a forward migration revokes the command and empties `private.admins`; the settings table can stay.

## Verification

`supabase/tests/admin_settings.sql` (to be written in Task 694) and the `rls_everywhere` check (EN-8) for both new
tables.

## Dependencies

ADR-007, ADR-009, ADR-010, ADR-012, ADR-014, ADR-016, ADR-021, ADR-025. Decisions: Questions 157 to 163. Task 694.

## Revision 2026-12-15 (S3 sql fix)

- The settings table is `public.identity_app_settings`, not `app_settings`: D-402 names a table's owning domain by
  prefix (T-017). Migration `20261221000200` renames it and leaves `20261221000100` as applied. Point 3 above reads with
  the new name; nothing else in the decision changes.
- `private.export_account` also reads `updated_by` and `granted_by`, so the last change an account made to a setting is
  in its copy (LEG-11, T-299). `private.admins` is not a public table and stays outside the copy, as the other private
  tables do.
