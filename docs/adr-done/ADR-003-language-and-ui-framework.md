# ADR-003: TypeScript (strict) and React 19 for the client

- Status: Accepted (autonomous, confidence 90%)
- Date: 2026-12-08 · Stage: RUN FLOW 04, first pass

## Problem

Choose the client language and UI framework.

## Constraints

- Furniture Builder's stack is React 19, TypeScript 5.9 strict and Vite 7 (FB `CLAUDE.md` "Stack"; FB
  `package.json`: `react` 19.3.1, `typescript` 5.9.3, `vite` 7.3.7). The APF asks to adopt verified Furniture Builder
  conventions (operating contract, [APF:5]).
- Web platform (ADR-002); the backend client SDK chosen in ADR-005 must have TypeScript types.
- Pure domain logic must be testable without the UI (KA-042 lists calculation test vectors; [APF:80] isolated business
  logic).

## Alternatives

| Option | Benefits | Costs |
| --- | --- | --- |
| A. TypeScript strict + React 19 | Same as Furniture Builder; team experience; large ecosystem; React 19 form actions | Bundle size larger than lighter frameworks |
| B. TypeScript + Svelte or Solid | Smaller bundles | No reference conventions in Furniture Builder; retraining |
| C. Plain JavaScript | No compile step | Loses type-checked contracts and the type-level translation check (ER §L) |

## Decision

Option A. TypeScript with `strict: true` for all code (client, domain models, scripts that ship), React 19 for UI.
Domain `model/` code is plain TypeScript with no React import (ADR-022).

## Rationale

Reuses the proven stack and its checks (typecheck, ESLint rules, type-level i18n keys). No Ritm requirement favours
another framework.

## Consequences

- Exact dependency pins and versions are set in FLOW 11 following ER §M.

## Risks

- React upgrades; mitigated by exact pins and the `health-deps` loop pattern (ER §M).

## Reversibility

Low cost for `model/` code (framework-free); high cost for UI code. Acceptable given confidence.

## Verification

FLOW 11: `tsc --noEmit` passes with `strict`; the boundary test shows no `react` import under any `model/` folder.

## Dependencies

ADR-002. Used by ADR-004, ADR-011, ADR-014, ADR-022.
