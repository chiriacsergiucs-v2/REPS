# ADR-014: Localization: Romanian UI first, every string through a typed key table

- Status: Accepted (autonomous, confidence 85%), conditional on the owner's launch-market decision [B:808] (FLOW 09
  RV5-017)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

Supported languages are not stated (KA-071). Decide the UI language and how text is managed.

## Constraints

- "Romanian-language testing is proposed. Final geography remains open." [B:808]. The prototype's business,
  specification and demo screens are in Romanian [B:868-877]. The founder and pilot pairs are the audience [B:13],
  [B:609].
- Romanian text uses comma-below letters; legacy cedilla forms exist [B:186] (search matching is a food-domain concern).
- Furniture Builder's rule: every text through `t()` with a typed key set, so a missing translation fails typecheck
  (FB `packages/i18n/src/index.ts:22`, `:122`; ER §L "Transfer only if RitM ships more than one language").
- Decimal comma in Romanian number formatting; imports may use either separator [B:354].

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. Romanian only in V1, all strings in a typed key table (`ro` as the source table), `Intl` formatting with `ro-RO` | One language to write and test; adding English later is a compile-checked change | A key table to maintain from day one |
| B. Romanian and English from day one | Wider audience | Doubles copy work before any evidence of non-Romanian users [B:808] |
| C. Hard-coded Romanian strings | Fastest | A later second language means a rewrite |

## Decision

Option A. Default and only V1 locale `ro-RO`. Every visible string and every error message key goes through `t(key)`;
keys are typed from the Romanian table so an unknown key fails typecheck. Numbers, dates and units are formatted with
`Intl` in `ro-RO`. Text is stored and compared in Unicode NFC; comma-below letters are the canonical form.

## Rationale

Matches the proposed launch market and prototype language, and keeps Furniture Builder's mechanical guarantee at low
cost.

## Consequences

- Copy review in Romanian is part of FLOW 05 acceptance.
- English can be added by a second table whose type is `Record<Key, string>`.

## Risks

- None material; if the launch market changes [B:808], a second table is additive.

## Reversibility

High.

## Verification

Typecheck fails on an unknown key; a lint rule or test rejects string literals in JSX text outside the table; a
rendering test shows `37,5 kg` for 37.5.

## Dependencies

ADR-003. Used by ADR-012.

## Revision 2026-12-09 (FLOW 09, corrections-A)

- The launch market ("Final geography remains open", [B:808]) is scope and belongs to the owner, not to a reversible
  default (FLOW 09 RV5-017). This ADR is therefore conditional: the mechanism (typed key table, `Intl`) holds for any
  market; "Romanian only in V1" holds only if the owner confirms a Romanian launch. A different market adds a key table
  and changes copy review, not the code structure. Recorded as owner question OPEN-326 (`docs/flow-03/decisions.md`).
