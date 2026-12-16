# ADR-005: Backend and database: managed Postgres with row-level security (Supabase, EU region) recommended

- Status: Accepted (owner decision, 2026-12-09: "Accept all defaults"); the recommended option below is the decision. Paying, account creation and secrets stay owner actions (OA-xx).
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

Ritm needs a server that stores journals, enforces per-request authorization [B:36-47] and confirms saves [B:398-402].
Choose between a managed backend and a custom server.

## Constraints

- Server-side check of actor, action and resource on each protected request; deny when permission is missing; verify
  with integration tests on the actual pilot backend [B:36], [B:47].
- Idempotent saves with an operation identifier recorded atomically with the change [B:400-402]; stale-edit protection
  with a revision precondition [B:406-408]. Both need transactions.
- Pilot: 15 clients, 5 trainers, 4 weeks [B:609]. Minimal operations [APF:15].
- Personal data of people in Romania (pilot in Romanian, [B:808]); see ADR-021.
- Furniture Builder chose Supabase in an EU region under the owner's account (FB `docs/adr-done/ADR-127…`, answers
  G-217, G-218, G-219), with RLS policies and write functions in SQL (FB
  `supabase/migrations/20261028000000_accounts.sql:21-23`, `…/20261127000000_records_writes_via_functions.sql:1-15`).
  **Evidence class: Configured, not Demonstrated**: no live Supabase project was ever set up (FB
  `docs/adr/GAPS.md:557`, G-277; migration comment line 4), and FB CI does not run the SQL tests (no `supabase` or
  `test-sql` match in `.github/workflows/ci.yml`).

### Vendor facts checked in this session (2026-12-08, supabase.com/pricing, read through a page summarizer)

- Free plan: "500 MB database size", "50,000 monthly active users", "1 GB file storage", "Free projects are paused after
  1 week of inactivity", automatic backups "Not included".
- Pro: "from $25/month", "Daily backups stored for 7 days".
- Built-in auth email: delivers only to the project team's addresses, "2 messages per hour", not intended for production
  (supabase.com/docs/guides/auth/auth-smtp). See ADR-008.
- Not verified: EU region list, data processing agreement terms, client SDK licence for the current version (FB recorded
  `@supabase/supabase-js` 2.118.0 as MIT from the npm registry on 2026-10-28, FB ADR-127 "Implementation").

## Alternatives

| Option | Benefits | Costs and risks |
| --- | --- | --- |
| A. Supabase (managed Postgres + RLS + Auth + Edge Functions), EU region | Authorization enforced in the database for every request path (REST, RPC, realtime); auth included (ADR-007); SQL transactions for idempotency; local stack via CLI for tests; Furniture Builder has written policies and functions in this style | Vendor lock-in for auth; free plan pauses after 1 week idle and has no backups; a paid plan is needed for provider backups (ADR-020); a processor agreement is needed (ADR-021) |
| B. Custom server (for example Node + Fastify) on a managed host + managed Postgres | Full control; authorization in one middleware | Two services to run and patch; auth, sessions, email codes and rate limits written by the team; more code to secure; hosting cost (not verified) |
| C. Firebase (Auth + Firestore) | Managed, generous auth | Document database without SQL transactions across collections in the same way; security rules language separate from the domain; not in the team's reference practice (FB ADR-127 lists it as unknown facts) |
| D. Self-hosted Postgres + PostgREST (or PocketBase) on a VPS | Low vendor lock-in | Operations, backups, TLS and patching fall on the owner; contradicts minimal operations [APF:15] |

## Decision (accepted by the owner, 2026-12-09)

Option A: Supabase, EU region, project owned by the owner's account (the owner holds the keys; no credentials are
assumed, [APF:21]). Authorization lives in Postgres RLS policies that call one consent predicate (ADR-009); multi-step
writes go through SQL functions (ADR-006). Two projects: `staging` and `production` (ADR-019), subject to the plan's
project limit (not verified).

Owner decisions required:

1. Accept Supabase as processor and the EU region (legal exposure, ADR-021).
2. Plan for the pilot: Free (no backups, pauses after 1 week idle) or Pro (from $25/month per the pricing page on
   2026-12-08, per-project compute and usage charges not verified). Recommendation: Pro for the production project
   during the four-week pilot, because Free has no backups (ADR-020).

## Rationale

Option A gives server-enforced authorization on every request path with the least custom code, and it is the only
option with existing team practice. A custom server (B) would be justified only if policies became too complex for SQL,
which the four access states [B:42-45] do not suggest.

## Consequences

- The schema and policy files are the security boundary; they are tested in CI against a local database (ADR-017).
- The public client key ships in the bundle; no service key ever does (FB ADR-131 decision; ADR-021).

## Risks

- Free-plan pause after one week idle could interrupt the pilot if activity stops; Pro removes it.
- Provider lock-in for auth users (moving auth providers can force re-sign-in; FB ADR-127 consequences).

## Reversibility

Medium. Postgres schema and SQL policies are portable to any Postgres (Option D); auth users and Edge Functions are not.

## Verification

Owner records the choice. FLOW 11: migrations apply to a local stack; FLOW 13: the four-state authorization tests
[B:42-45] pass against the staging project; FLOW 14: the same on production with synthetic accounts [B:38].

## Dependencies

ADR-001. Required by ADR-006, ADR-007, ADR-009, ADR-016, ADR-019, ADR-020, ADR-021.
