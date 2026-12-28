# ADR-021: Privacy and security baseline (GDPR applies; specific obligations go to FLOW 06)

- Status: Accepted (owner, 2026-12-15) — legal basis, retention and processors decided (D-487, D-488); the controller's
  legal identity is owner action OA-17, required on release day and before real participant data (ADR-027, D-491)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass
- Owner answers 2026-12-15 (D-487, D-488): explicit consent under Art. 9(2)(a), retention until account deletion,
  processors accepted (EU-region backend, GitHub Pages, email provider not yet chosen). The controller is a company
  being registered; its name, CUI and Reg. Com. number are supplied through OA-17 (D-491).

## Problem

The baseline states no privacy, legal or regulatory requirement (KA-062, KA-148). The planned service would process food intake,
training records and coaching notes of pilot participants in Romania [B:609], [B:808].

## Constraints

- **External legal fact:** Regulation (EU) 2016/679 (GDPR) governs processing of personal data of people in the EU.
  Article 9(1) prohibits processing "data concerning health" unless an exception applies, and 9(2)(a) allows it when
  "the data subject has given explicit consent … for one or more specified purposes" (text read from the gdpr-info.eu
  mirror on 2026-12-08; the EUR-Lex primary page did not render in this session). **Whether Reps's nutrition and
  training records are "data concerning health" is a legal question for FLOW 06 and the owner, not decided here.**
- Furniture Builder recorded GDPR and Romanian ePrivacy Law 506/2004 as applying to its accounts, supervised by ANSPDCP,
  as "engineering guidance, not legal advice" (FB `docs/adr-done/ADR-130…`, Context); its owner published without legal
  review (FB ADR-130 answer G-233). That is FB's decision, not Reps's.
- Media can carry location metadata [B:67-71]; derived totals can disclose hidden days [B:75-77]; file links can survive
  revocation [B:61-65].
- Pilot evaluation needs ids and metadata only [B:724].

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Privacy-by-design baseline now (below) plus legal obligations defined in FLOW 06 and confirmed by the owner (with legal advice if the owner chooses) before any real participant data | Engineering is not blocked; legal choices stay with the owner | The pilot start waits on FLOW 06 and the owner |
| B. Treat as non-health data and proceed | Faster | Legal exposure if wrong |
| C. Defer privacy to after the pilot | None | Personal data collected without a basis or notice |

## Decision (recommended, pending the owner)

Option A. Engineering baseline, applied from FLOW 11:

- **Minimize:** collect email, display name and the journal data the features need; no tracking, analytics, ads or
  profiling (ADR-016); no content in measurement events [B:724].
- **Location:** backend in an EU region (ADR-005); email provider with an EU processing agreement (ADR-008).
- **Access:** deny-by-default server authorization on every request (ADR-009); no service key in the client; CSP limiting
  connections to the backend origin (FB ADR-131 pattern); sessions stored on the device (ADR-007). Owner decision
  2026-12-26: `script-src` also allows `'wasm-unsafe-eval'` (WebAssembly compilation only, not JavaScript `eval`) for
  the self-hosted barcode reader (Question 782). Revision 2026-12-28: `img-src` also allows `data:` (no network origin)
  for the exercise illustrations (C-ST-52) and food photos (C-FO-102) read from the database, to show the stored catalog data (owner request 2026-12-28, `docs/data-sources.md`).
- **Files:** no private files in V1; if added, permission-checked delivery and stripped location metadata [B:65],
  [B:71].
- **Rights:** in-app data export and account deletion, designed in FLOW 03/06 (FB ADR-130 is a pattern to adapt).
- **Pilot:** synthetic data only until the owner approves the privacy notice and consent wording [B:38], [B:71].

**Marked for FLOW 06 (legal obligations to specify, not decided here):** controller identity and contact; legal basis
per purpose (including whether Article 9 explicit consent applies); privacy notice content; processor agreements
(backend, email, host); retention and deletion periods (open in the baseline: [B:486], [B:498], [B:528], [B:862]);
data-subject rights handling; whether a data protection impact assessment is needed; breach notification procedure;
participant information for the pilot measurement.

## Rationale

Engineering controls are reversible and cheap now; legal classification carries exposure and belongs to the owner.

## Consequences

- FLOW 06 owns the threat model and the legal checklist; FLOW 13 Gate F cannot pass without the owner's privacy
  decisions.

## Risks

- Health-data classification could require explicit consent flows that change onboarding (FLOW 03/05 impact).

## Reversibility

Engineering parts high; published privacy promises are harder to change (FB ADR-130 consequences).

## Verification

FLOW 06 produces the obligation list with primary-source citations; FLOW 13 checks: no third-party origins in the
build, RLS on every table, no service key in `dist/`, export and deletion work on synthetic accounts.

## Dependencies

ADR-005. Constrains ADR-007, ADR-008, ADR-009, ADR-016, ADR-018, ADR-020.
