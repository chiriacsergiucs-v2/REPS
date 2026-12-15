# ADR-028: Health consent record and the consent gate on journal writes

- Status: Accepted (owner, 2026-12-15)
- Date: 2026-12-15 · Stage: WP-065 Explicit consent capture (change class C4; requirements class C3)

## Problem

The owner answered OD-5 in part (D-487): the legal basis for journal data is explicit consent under GDPR Art. 9(2)(a).
WP-065 must record that consent, show a consent step before the first journal use, and make withdrawal as easy as
giving it (Art. 7(3), LEG-12). That needs a new table, a new error kind on every journal command and a new screen, so it
is an ADR (operating-model §7.2: data model and contract types).

## Constraints

- Authorization is decided in the database, never in the client (F-003, ADR-009, QG-13).
- Migrations are forward-only (QG-10); an applied migration is never edited, a function may be replaced by a new one.
- Errors are typed values (ADR-012, QG-15); the same operation id stores one record (BR-019).
- The owner chose (2026-12-15): the step before the first journal use; enforcement in the database; a withdrawal blocks
  new entries and keeps the data; deletes stay allowed after a withdrawal; a trainer's goal for a client follows the
  client's consent; Claude drafts the texts and the owner approves them (OA-13).
- The controller's legal name is not decided (D-487): the texts say so until it is (G-143); ADR-027 makes the firm identity a release-day item and D-491 sets the placeholders until then (WP-083 reads it from release configuration).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Client-only gate | One screen, no SQL change | A direct API call writes without consent: breaks F-003 |
| B. A check in each journal command | Explicit per command | About 25 functions copied into a new migration; a new command can forget it |
| C. The check in `private.op_begin`, which every journal command calls first | One place; new commands get it by name prefix; the refusal writes no receipt, so the same id succeeds after consent | The gate depends on command names (`food_*`, `strength_*`, `transfer_import_batch`) |

## Decision

Option C (D-494).

1. **Record.** Table `identity_health_consents` (owner-only select under row-level security, no direct write): one row
   per consent with `text_version`, `given_at`, `withdrawn_at` and the operation id; at most one current row per
   account (partial unique index). Rows are kept after a withdrawal (Art. 7(1)); a new consent is a new row.
2. **Commands.** `identity_give_health_consent(p_operation_id, p_text_version)` (C-ID-07) accepts only the server's
   current text version (`private.health_consent_version()`, `ro-2026-12-15`), otherwise `invalid` (`textVersion`,
   `stale`); with a current consent it answers that row. `identity_withdraw_health_consent(p_operation_id)` (C-ID-08)
   sets `withdrawn_at`; with none current it answers `not_found`. Reads use the table (C-ID-09).
3. **Gate.** `private.op_begin` is replaced: for an operation id it has not seen, a command named `food_*`, `strength_*`
   or `transfer_import_batch` answers `{"kind":"consent_required"}` and writes no receipt when its subject has no current
   consent. The subject is the caller, except `food_set_trainer_goal`, whose subject is the client, and only once the caller may read the client's nutrition (F-003): without a grant the command answers `denied` and reveals nothing about the client's consent. A `*_set_*_deleted`
   call with `deleted` true is not gated (erasure, Art. 17); a restore is. A receipt that already exists replays first.
4. **Client.** `ConsentRequired` joins the common command errors. The shell reads the latest record once per sign-in:
   never given opens SCR-057 before a journal route; withdrawn shows a banner on journal routes; a failed read does not
   gate (the server decides). SCR-002 shows the record and withdraws with one confirmation.

## Rationale

Option C puts the decision in the database once, at the point every journal write already passes, so a new journal
command is covered by its name. Refusing before the receipt keeps BR-019: the person can give consent and retry the
same action.

## Consequences

- C-ID-07..C-ID-09 and the `consent_required` kind (contracts §1, §2.1); `api_surface.sql` and `data_paths.json` list
  the new functions and relation; the SQL test helper gives synthetic accounts a consent (FX-01).
- A new journal command outside the three name groups must be added to `private.health_consent_subject`.
- Changing the consent text changes `HEALTH_CONSENT_VERSION` and `health_consent_version()` in one pull request.
- Coaching notes and comments are not gated (they are not journal entries); revisiting that is a new ADR.

## Risks

- A screen shows its generic error for `consent_required` after a withdrawal; the banner explains it (G-144).
- The texts are drafts until the owner approves them (OA-13, G-144); the firm name comes on release day (ADR-027, G-143).

## Links

D-487, D-488, D-494, OD-5, ADR-009, ADR-012, ADR-021, WP-065, AC-F001-05..AC-F001-09, LEG-02, LEG-03, LEG-12.
