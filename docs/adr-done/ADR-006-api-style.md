# ADR-006: API style: policy-guarded table reads and SQL functions for writes with invariants

- Status: Accepted (autonomous, confidence 82%), conditional on ADR-005 Option A
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass. Contracts themselves come in the second pass.

## Problem

How the client talks to the backend: generic table access, custom endpoints, or remote procedures.

## Constraints

- Every protected request is authorized server-side [B:36]; denied responses omit content and denied writes leave no
  record [B:38].
- Saves are idempotent per operation identifier and atomic [B:400-402]; stale edits are rejected, not merged silently
  [B:408].
- Furniture Builder learned that granting table writes let a client skip the revision check, and moved writes into
  functions (FB `supabase/migrations/20261127000000_records_writes_via_functions.sql:1-3`, G-544).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Reads through the generated REST interface under RLS; every write through a named SQL function (`security definer`, explicit `auth.uid()` checks, operation id, revision precondition) | Invariants live next to the data; one transaction per command; matches FB's corrected pattern | SQL functions to test; contract versioning by function name |
| B. Direct table writes under RLS | Least code | Revision and idempotency checks can be bypassed (the FB G-544 incident) |
| C. Custom HTTP endpoints (Edge Functions) for everything | Any language logic | Authorization re-implemented outside the database; extra hop |

## Decision

Option A. Clients read through policy-guarded views or tables and write only through SQL functions, one per command
(for example "save workout", "publish note", "revoke category"). Table `insert/update/delete` grants are revoked from
client roles. Edge Functions are used only where SQL cannot do the work (for example sending email, ADR-008).

## Rationale

Puts the commands that carry invariants in one transactional place and avoids the bypass Furniture Builder had to fix.

## Consequences

- The second FLOW 04 pass lists each command and query as a contract with inputs, outputs and errors.

## Risks

- SQL function sprawl; mitigated by one file per domain and the owning-domain rule (`domains.md`).

## Reversibility

High: the same commands can later be served by a custom server.

## Verification

SQL tests (ADR-017): a client role cannot `insert`/`update`/`delete` any table directly; retrying a command with the same
operation id returns the first result [B:402]; a stale revision is refused [B:408].

## Dependencies

ADR-005, ADR-009, ADR-010.
