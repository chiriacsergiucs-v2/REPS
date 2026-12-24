# ADR-049: Deleting meal plans and grocery lists, also after a consent withdrawal

- Status: Accepted (owner, 2026-12-24: option A; audit row N49). Built on branch `claude/audit-adr`, not merged.
- Built: Migration `20261231098700`; controls in SCR-002 after a withdrawal. Tests: `supabase/tests/food_delete_plans_and_list.sql`, `tests/find-it/identity/delete-food-data.test.tsx`.
- Date: 2026-12-24 · Stage: decision record; change class C4 (authorization gate, ADR-028)
- Evidence: `goals/audit-2026-12-24.md` N49; `supabase/migrations/20261231096200_coaching_comment_consent.sql`
  (`private.health_consent_subject`, the latest definition); `20261231098000_food_grocery.sql`,
  `20261231097300_food_meal_plans.sql`; ADR-028, ADR-044.

## Problem

After a withdrawal, deletes stay open (ADR-028). The gate exempts only the `*_set_*_deleted` commands and a few named
ones. `food_save_grocery_list` with only `removeIds` and `food_save_plan` with `items: []` are refused with
`consent_required`. No command deletes a meal plan or a grocery list. Reads are closed after a withdrawal (ADR-044), so
the client also cannot see single lines to remove them. The rows are removed only with the account, by the operator (`docs/runbooks/account-deletion.md`).

## Constraints

- A withdrawal blocks new entries and keeps the data; deletes stay allowed (ADR-028, owner 2026-12-15).
- Reads need a current consent; export and deletion are unchanged (ADR-044).
- Forward-only (QG-10); idempotent commands (ADR-010); deny by default (ADR-009).
- Whether this is required by law is a legal question; this ADR does not answer it.

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Two delete commands, `food_delete_meal_plans` and `food_delete_grocery_list` (all the caller's rows), exempt from the gate; a control where withdrawal is confirmed or shown | Works although reads are closed; clear meaning | Two commands, one screen control with new Romanian text |
| B. Exempt the existing removal-only calls (`removeIds` without `add`; `items: []` with `planId`) | No new command | The client cannot read ids after a withdrawal, so no screen can call them |
| C. Keep refused; the operator deletes on request (today only the whole account, `docs/runbooks/account-deletion.md`) | No code | Manual work; no self-service; a runbook for deleting only plans and lists is not found in the repo |

## Decision

Option A. The commands delete only rows with `client_id = auth.uid()`, take an operation id, answer the number removed,
and are added to the gate's exempt list. Hard delete: these tables have no `deleted_at`, which differs from the soft
delete of ADR-025, so there is no undo and the control asks for confirmation.

## Rationale

It is the only option a client can actually use after a withdrawal.

## Consequences

`docs/flow-04/contracts.md` gains two commands. Screen placement and texts need the owner's approval (not drawn).

## Risks

An accidental delete cannot be undone; the confirmation limits it.

## Reversibility

High for the code: a forward migration drops the functions. Deleted rows do not return.

## Verification

SQL tests: with a withdrawn consent the owner deletes and another account cannot; anonymous is denied; a replay answers
the first result.

## Owner answer

Option A, accepted on 2026-12-24, with the control texts: two buttons under the withdrawn consent, each with its own
question, confirm "Șterge" and a toast.

## Dependencies

ADR-009, ADR-010, ADR-028, ADR-044. Related: ADR-048. Records: Tasks 169, 164.
