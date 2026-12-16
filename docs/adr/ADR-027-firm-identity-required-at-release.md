# ADR-027: Firm legal name and registration required on release day, not during work

- Status: Accepted (owner, 2026-12-15)
- Date: 2026-12-15 · Stage: owner request, release gate (change class C5 for the Gate F checklist; recorded as an ADR
  because it fixes where the firm's identity enters the product)

## Problem

The released app must say which firm operates it. The controller identity is open (LEG-01, OD-5), and the firm's legal
name and registration numbers are facts only the owner holds. If those facts gate the work packages, every package that
touches text, the notice or the release waits on them; if nothing asks for them, the app can reach production without
them.

## Constraints

- No legal fact is invented (operating-model §7.2 item 4): which identifiers Romanian law requires the app to display,
  and where, is a legal question for OD-5, not decided here.
- Visible text goes through `t()` with a typed key (QG-07, ADR-014); the firm's values are data, not translated text.
- OD-5 already gates real participant data and the pilot (owner, 2026-12-09); this ADR does not change that gate.
- Release decisions are the owner's (release skill; operating-model §6).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Required at release only, checked by the release checklist (chosen) | No package waits; the owner supplies the values once, when they are final | Relies on the release operator reading the checklist row |
| B. Production deploy job fails while the values are missing or placeholders | Machine-checked | A script and test to build and keep; the owner chose the checklist |
| C. Required before work continues | The values exist early | Blocks packages on a fact that changes nothing in their code |

## Decision

Option A.

1. **Identity set.** The firm's legal name, its fiscal code (CUI) and its Trade Register number (Nr. Reg. Com.).
2. **Not blocking.** No work package, pull request, CI stage or staging deploy needs the values. Development and staging
   run without them or with a value visibly marked as a placeholder.
3. **Release day.** The Gate F release checklist (`docs/flow-06/environments-and-operations.md` §10) holds a row for the
   three values. A production release is not approved while the row is empty or any value is a placeholder; the release
   record names the values the build carries.
4. **Placement.** The released app shows the three values in the privacy notice (LEG-01) and on an in-app About screen.
   The labels are `t()` keys; the values come from release configuration (ADR-015), never from translation files.

## Rationale

The values are known to the owner and change nothing in the packages' design, so gating work on them only delays it.
The release is the single point where they must be true, and the checklist is already where release facts are
recorded with evidence.

## Consequences

- `environments-and-operations.md` §10 gains the firm-identity row.
- `legal-and-privacy.md` LEG-01 cites this ADR for the displayed identifiers; who the controller is stays with OD-5.
- The privacy notice and the About screen do not exist yet; building them, and their place in scope, is G-143.

## Risks

- The checklist row is skipped by mistake: the release skill fills the checklist row by row and the owner approves it.
- Legal review requires more identifiers (for example a registered address or contact): added through LEG-01 and a
  checklist edit, without changing this decision.

## Reversibility

High: a checklist row and a placement rule; no data, contract or migration.

## Verification

The release checklist of the first production release shows the three values and the owner's approval; the production
smoke opens the privacy notice and the About screen and sees them (once G-143 is built).

## Dependencies

ADR-014, ADR-015, ADR-019, ADR-021. Owner items: OD-5 (LEG-01). Owner answers of 2026-12-15 ("New adr to make legal firm
name and registration mandatory on release day, not blocking work"; "Release checklist item only"; "Name + CUI + Reg.
Com. no."; "Privacy notice + About screen").
