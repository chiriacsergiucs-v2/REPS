# ADR-060 Trainer food templates and their authorization

- **Status:** Accepted (owner, 2026-12-30)
- **Tasks:** 1032, 1033. **Relates to:** ADR-009 (authorization in the database), ADR-010 (operation ids), ADR-012
  (errors are values), ADR-025 (additive food tables), ADR-044 (health consent).

## Problem

F-044 Trainer-shared food templates lets a trainer send one reusable food to a client [B:204-206]. ADR-009's grants let
a trainer read a client. Nothing lets a client read something a trainer wrote for chosen clients, and a new read path
needs a decision (Question 889).

## Owner choices (2026-12-30)

1. A template is readable only by the accepted clients the trainer sends it to.
2. Access ends when the relationship ends.
3. A copy a client saved stays.
4. Foods only, no recipes.
5. A template grants no journal access.

## Decision

1. `food_trainer_templates` holds one food per row: name, basis (100 g or 100 mL), energy, optional macros and default
   portion, and a revision.
2. `food_trainer_template_sends` holds one row per template and client. Its foreign key names the relationship, so it is
   deleted with the relationship. Every read by the client also requires the relationship to be `accepted`.
3. Row-level security: the trainer reads own templates; a client reads a template sent to them. No role writes either
   table directly.
4. Commands: `food_save_trainer_template`, `food_delete_trainer_template`, `food_send_trainer_template`,
   `food_unsend_trainer_template`, `food_copy_trainer_template`.
5. A copy is an ordinary personal food of the client (F-012). It has no link to the template.
6. No grant is read or written, and `private.can_read` is unchanged.
7. Saving, sending and copying need the caller's health consent, as every `food_` write (ADR-044). Deleting and
   unsending only take data away and do not.

## Alternatives

- Every accepted client reads every template: rejected by the owner.
- A template with its own versions kept: not chosen; a copy is already a snapshot and the revision stops a lost update.
- Several foods or recipes in one template: recipes are rejected by the owner.

## Consequences

- A change to a template is seen by the clients it was sent to; copies already saved do not change.
- No relationship can be ended today except by deleting an account (F-065, OPEN-318). The command that ends one must set
  a state other than `accepted` or delete the row; either closes this read.
- The operator's access copy holds a trainer's templates and both parties' sends.

## Risks

- A template can be wrong or stale (B:206). The client confirms the copy.

## Reversibility

High: the tables are additive; removing the grants closes the feature.

## Verification

SQL tests are not written yet (`planning/test-gaps.md`).
