# ADR-046: Recipe and grocery list sharing: person-to-person read by an explicit share

- Status: Proposed (2026-12-23, Task 184; owner decision required, before Task 185). Nothing is built.
- Date: 2026-12-23 · Stage: decision record; change class C4 (a second authorization path, ADR-009)
- Evidence: `planning/tasks.json` Tasks 184 to 186 and Epic 166; `docs/flow-10/scope-manifest.md:118` (F-131, selected
  2026-12-20); migrations `20261231092700_food_recipes.sql`, `20261231030100_food_personal_foods.sql`; ADR-009, ADR-025,
  ADR-028, ADR-043.

## Problem

A person wants to share a recipe or a grocery list with someone else. ADR-009 allows a read only to the owner or to an
accepted relationship with a granted category. The recipient here need not be a trainer, and a recipe is not a consent
category.

## Constraints

- Authorization is decided in the database, never in the client (ADR-009, QG-13). Default deny.
- `food_recipes` and `food_recipe_ingredients` are owner-only
  (`supabase/migrations/20261231092700_food_recipes.sql:37`, `:54`). Lines point to the owner's personal foods (`:48`).
- `food_grocery_lists` and `food_grocery_items` exist and are owner-only
  (`supabase/migrations/20261231098000_food_grocery.sql:24`, `:48`).
- No sharing of journal entries (Task 184 source text). No bearer link that outlives revocation (ADR-009 option C).
- A new read path needs its own ADR (ADR-025 rule 1). Question 79 on further relationship kinds is open.
- A foreign key between tables of different owning domains must follow an allowed edge (EN-8,
  `docs/flow-04/domains.md:352`).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Share only to a counterpart of an accepted trainer relationship | No new way to find a person | Friends and family cannot receive; "someone else" is mostly lost |
| B. Share claimed by a one-time code, then bound to the recipient's account | Any account; no lookup by email; the database decides by account id | A code to issue, redeem and rate limit |
| C. Address the recipient by email | One step for the sender | Lets a sender test which emails have accounts unless hidden carefully |
| D. Public link | No account needed | A bearer link: whoever holds it reads; refused by ADR-009 reasoning |
| E. Send a copy to the recipient | Recipient keeps it | Cannot be revoked; duplicates the owner's data |

## Decision (proposed)

Option B.

1. **Record.** `food_shares`: `id`, `client_id` (the owner), `recipient_id` (null until claimed), `object_type`
   (`recipe` or `grocery_list`), `object_id`, the code hash, `expires_at`, `created_at`. One share per recipient and
   object. Only identity profiles are referenced, so no food to consent edge is added.
2. **Commands**, idempotent `security definer`, actor from the session: `food_share_object` (the caller must own a
   current object; returns the code once), `food_claim_share` (binds the caller; not the owner; single use; attempts
   limited as invitation attempts are) and `food_revoke_share` (the owner, or the recipient to drop it). A wrong, used,
   expired or foreign code answers the same `not_found`.
3. **Who may read.** The owner, and only the account in `recipient_id` of an existing share. A trainer relationship or a
   consent grant gives no access to a share, and a share gives no access to anything else. No re-sharing, no editing by
   the recipient.
4. **How the database decides.** The tables keep their owner policies. A recipient reads through `food_get_shared`
   (`security definer`), which returns a row only when a share names `auth.uid()`, the object type and id, and the object
   still exists. It returns a projection: for a recipe the name, batch weight and each line's food name and grams; for a
   grocery list its items. It returns no food record, label value, journal row or owner detail beyond what the share
   screen names. A soft-deleted ingredient food is shown as not available. Anyone else gets `not_found`, the same as for
   an object that does not exist; anonymous callers are denied. `food_shares` rows are readable only by the two parties,
   and the code hash by neither.
5. **Live, not a copy.** The recipient sees the current version. Nothing is stored for them.
6. **Revocation.** Revoking deletes the share row, so the next read is denied. What the recipient already saw is not
   recalled. Deleting the object, or either account, removes its shares.
7. **Health consent.** Sharing and claiming need a current consent (the `food_*` command gate,
   `20261217000100_identity_health_consent.sql:52`). Revoking stays allowed after a withdrawal, so the gate must exempt
   it (`20261217000100_identity_health_consent.sql:55-58` lists the exempt commands). A recipient read returns nothing while the owner has no current consent.

## Rationale

The share is an explicit, per-object, revocable act of the owner, held in one row the database checks. A read function
opens a narrow projection without widening any table policy, so shared recipes cannot appear in the recipient's own lists
and the owner's foods stay closed. Task 185 speaks of policies; a function meets the same acceptance with less exposure.

## Consequences

- Task 185 builds recipes first; `grocery_list` is added when Epic 147's tables exist. Task 186 adds the share dialog and
  a way to enter a code and list what was shared with me.
- This is a second authorization path next to `private.can_read`; ADR-009 is unchanged for journal data.
- `docs/flow-04/contracts.md` gains the share types; `domains.md` needs no new edge.

## Risks

- A code passed on reaches the wrong person: single use, an expiry and a visible recipient list limit it.
- A recipe name or item text can hold personal or health text; nothing of it goes to logs (QG-05). Whether sharing needs
  its own privacy notice wording is a legal question for the owner (legal item 30 is open).
- The projection growing to carry more than intended: SQL tests assert the exact keys returned.

## Reversibility

High: a forward migration drops the functions and the table; no owner table or policy changes.

## Verification

`supabase/tests/food_shares.sql` (Task 185): owner, recipient, third account, anonymous, unclaimed code, expiry, after
revocation, after withdrawal of consent, deleted object (T-010, T-013, T-017, T-018, T-020, T-187).

## Open for the owner

1. Accept option B, or limit sharing to trainer relationships (option A)?
2. How long a code lives (no value is recorded; not invented here).
3. What the recipient sees about the sender (no display rule is recorded for two unrelated accounts).

## Dependencies

ADR-009, ADR-010, ADR-025, ADR-028, ADR-043. Records: Tasks 184 to 186; Questions 49, 53, 79, 86; Epics 147, 166.
