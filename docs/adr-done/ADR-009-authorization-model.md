# ADR-009: Authorization: one server-side category-grant check, deny by default, evaluated on every request

- Status: Accepted (autonomous, confidence 85%); the mechanism assumes ADR-005 Option A, the rule does not
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

Define how the server decides whether an actor may read a client's journal category or publish a note, so that the
four access states [B:42-45] hold on every delivery path, including history lists, single entries, derived summaries
and files.

## Constraints

- Check actor, action and resource together; deny when permission is missing; verify in integration tests [B:36].
- An accepted connection identifies the pair; the requested client's category and current consent decide [B:36].
- Denied responses omit content; a denied write leaves no note [B:38].
- After a confirmed revocation the next read and note attempt are denied, including from a view opened earlier [B:45].
- Nutrition and workouts are independently shareable [B:472]; both private until the client chooses [B:29], [B:874].
- Aggregates use only authorized inputs; a stale total can disclose a hidden day by differencing [B:75-77].
- File links checked only at issue survive revocation [B:63-65] (IC-2 in `feature-register.md`).
- Request-time and entry-date windows are open decisions [B:57-59], [B:854]; the check must accept them later without
  redesign.
- Clients own recorded performance; trainers edit only their own profile, plans and notes [B:30].

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. One predicate `can_access(actor, client, category, action, entry_date)` in the database, called by the RLS policy of every journal table and view and by every write function; no client-side cache of grants used for decisions | Same rule on every path; revocation is effective at the next query; testable in SQL | Policies must call it consistently (tested mechanically) |
| B. Check in application middleware (custom server) | Familiar | Every new endpoint must remember the call; needs ADR-005 Option B |
| C. Issue scoped tokens to trainers at grant time | Fast reads | A token issued before revocation outlives it, like presigned links [B:63] |

## Decision

Option A.

- **Subjects:** an account (ADR-007). **Resources:** a client's entries in category `nutrition` or `workouts`.
  **Actions:** `read`, `publish_note` (and later `comment`).
- **Grant state:** per (relationship, category): `none` → `granted` → `revoked` (re-grant creates a new grant record, so
  history is kept). The relationship itself must be `accepted`; `pending` or `ended` gives nothing [B:42].
- **Rule:** allow only if actor = client (own data) or (actor has an accepted relationship with client, and the category
  grant is currently `granted`, and, once adopted, `now` is inside the request-time window and `entry_date` inside the
  entry-date window [B:57-59]). Everything else is denied.
- **Derived data:** trainer-facing totals and counts are computed at request time from rows that pass the predicate, or
  not offered; no cached trainer aggregate exists in V1 [B:77], decision [B:833].
- **Files:** any private file is served through a permission-checked request, never a long-lived bearer link (IC-2,
  [B:65]). No V1-eligible feature needs files.
- **Denied reads** return an empty result or a not-found error that reveals no content; denied writes roll back.

## Rationale

A single database predicate is the only option where every path (list, single entry, view, function) is covered by
construction, and where revocation needs no cache invalidation.

## Consequences

- Every journal table carries `client_id` and its category; a table without RLS fails CI (`domains.md` › Enforcement).
- The client UI may display a grant summary, but must label it as the server-confirmed state [B:53].

## Risks

- Performance of a predicate per row; negligible at pilot scale [B:609] and indexable.
- A forgotten policy on a new table; caught by the RLS-everywhere test.

## Reversibility

High for the rule; medium for the mechanism (SQL policies would move into middleware under ADR-005 Option B).

## Verification

SQL integration tests for the four states [B:42-45] on lists, single entries and note publication, with the trainer's
session kept open across a revocation [B:38], [B:45]; a test that a summary changes after a category is revoked [B:77];
run in CI on a local database and on staging before the pilot [B:47].

## Dependencies

ADR-005, ADR-007. Realized through ADR-006 (write functions) and used by every domain's data access (`domains.md`).

## Revision 2026-12-08 (FLOW 04 second pass, reconciliation with FLOW 03)

- **Grant state model (R-10).** Replaced `none → granted → revoked` with FLOW 03's model (F-002, SM-2): at acceptance
  each category gets version 1 = `shared` or `not_shared` from the client's ticks (BR-027, D-321); every confirmed change
  appends a version; the latest version is current; the server never stores a "requested" state (D-322). Table
  `consent_grant_versions` (`data-model.md` §4.3).
- **Note publication (R-15).** Added BR-023's condition that the session is completed; only confirmed sessions exist on
  the server (drafts are device-only, D-316), so "completed" = present and not deleted.
- **Denials (R-14).** Table reads under RLS return zero rows; single-item reads map that to `not_found`; command
  functions return `denied` (D-424). Denial events for note publication are recorded with ids only (F-003 Persistence).
- **Windows (R-17).** Request-time and entry-date window columns exist on grant versions and are constrained null until
  OPEN-304 is decided; `private.can_read` gains its window clauses in the migration that lifts the constraint. Null
  windows mean all history until revoked, acceptable for synthetic data only [B:47].
- Source: `docs/flow-04/reconciliation.md` R-10, R-14, R-15, R-17. Status and confidence unchanged.

## Revision 2026-12-09 (FLOW 09, corrections-A)

- **Predicate name and arguments (RV2-019).** The Decision's `can_access(actor, client, category, action, entry_date)`
  is realized as `private.can_read(actor, client, category, entry_date)` with no action argument: note publication
  reuses the read rule (BR-023; a trainer may publish on a session only while it is readable), and its function also
  locks the relationship and reads the grant once (D-432). `can_read` is the only `private` function API roles can
  execute (D-436).
- **Denied writes (RV2-019).** "Denied writes roll back" means no business row is stored. The command's receipt
  (`platform_operations`) and, for a note, the `note_publication_denied` event (ids only) are stored, so a retry gets
  the same answer (D-403, D-424).
- **Undated resources (RV2-024).** An exercise name is readable by a trainer only through a set the trainer can read
  now (D-433).
- **Trainer reads after revocation (RV1-017).** The author of a note no longer reads it once workouts are revoked
  (FLOW 03 D-349).
- **Windows.** OPEN-304 stays open (owner, pilot-gating). Provisional behaviour: no window, all history until revoked,
  allowed with test accounts only; the acceptance screen states the scope (AC-F020-09). Status and confidence unchanged.

## Revision 2026-12-15 (ADR-031)

- ADR-031 adds an admin role for app-wide settings. It grants no journal access: `can_read` and every journal policy are unchanged. Status of ADR-009 is unchanged.

## Revision 2026-12-30 (owner answer to Question 59, Task 462)

Deny by default stays. One exception class exists: a published-only view may be granted to `anon`, listed by name in the
T-020 check of `supabase/tests/api_surface.sql`. Today the only one is `discovery_published_posts`. No table, function or
write is granted to `anon`, and no anonymous sign-in exists.
