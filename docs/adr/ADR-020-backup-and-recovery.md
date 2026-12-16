# ADR-020: Backup and recovery for pilot data

- Status: Accepted (owner decision, 2026-12-09: "Accept all defaults"); the recommended option below is the decision. Paying, account creation and secrets stay owner actions (OA-xx).
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

Pilot journals must survive operator error, a bad migration or a provider incident during four weeks [B:609].

## Constraints

- Supabase Free: automatic backups "Not included"; Pro: "Daily backups stored for 7 days" (supabase.com/pricing,
  2026-12-08).
- Any copy of journal data is personal data with its own access and retention duty (ADR-021); downloaded copies leave
  access controls [B:438].
- Client-side workout export (F-060) is a user feature, not an operator backup.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Provider daily backups (Pro plan) for production during the pilot, plus a manual logical dump before every production migration kept in owner-controlled encrypted storage and deleted after the pilot retention period | Managed restore; minimal custom code | Monthly cost (from $25/month, usage not verified) |
| B. Free plan + scheduled logical dump (`pg_dump`) from CI, encrypted, to owner-controlled storage | No plan cost | Custom job to maintain; a second data location; restore is manual; dumps in CI artifacts would expose data to repository readers |
| C. No backup | Nothing | Pilot data loss on any incident |

## Decision (accepted by the owner, 2026-12-09)

Option A. Restore is rehearsed once on staging before the pilot. Recovery objective for the pilot: lose at most one day
of entries (the daily backup interval); this is a proposal for the owner, not a measured value.

## Rationale

Lowest operational burden for real participant data; B moves complexity and privacy risk onto the owner.

## Consequences

- The release checklist (FLOW 13) includes "backup taken" before production migrations.

## Risks

- Point-in-time recovery is not included in the verified text; up to one day of entries could be lost.

## Reversibility

High.

## Verification

FLOW 13: a restore rehearsal on staging recreates synthetic journals and the four-state tests pass after restore.

## Dependencies

ADR-005, ADR-021. Used by ADR-019 (backup before production migrations).

## Revision 2026-12-09 (FLOW 09, corrections-A)

- **Recovery point stated plainly (RV2-014).** Every confirmed write after the last backup is lost by a restore: food
  entries have no device copy and a confirmed finish removes the draft. Only commands still pending on a device
  (C-PL-04, D-427) are resent and recreated after a restore. The one-day objective is a proposal for the owner.
- **Pre-migration dump (RV4-002).** Owner-run runbook (`docs/flow-06/environments-and-operations.md` OA-07): `pg_dump`
  from the operator's machine to the owner's encrypted storage; only the reference enters the release record; restore
  from the dump is rehearsed once on staging with synthetic data.
- **Staging backups (RV4-015).** Option A on staging needs a second paid project. Added to OD-4 as an owner question:
  pay for staging backups, or rehearse with a logical dump on staging and accept that the provider-backup restore path
  is first exercised in production (RISK-023). Status unchanged (Proposed, owner decision required).
