# Goal: Reps V1 — run every ready APF stage to verified completion

> **Frozen on 2026-12-15 (owner decision).** The planning store in `planning/` is canonical; this file is kept unchanged as the source of its migrated records. Do not edit it: change `planning/` instead.

## Context

The authoritative process is `docs/apf/Reps-V1-APF.md`; the resolutions of its ambiguities are in `docs/apf/review.md`
(D-001: run every ready stage in order; D-004, superseded on 2026-12-08 when the baseline arrived; D-005: no application
code before Gate E). The reference repository is `chiriacsergiucs-v2/furniture-builder`, read-only,
pinned at `007b68ac83b67b4821af0436349e2b2cf787c973`. Hard rules: never fabricate sources, features, results or
deployments; cite evidence; stop on owner-only decisions (scope approval, credentials, spending, production).

The baseline arrived 2026-12-08 (GAP-001 resolved). FLOW 01–09 run in order, with independent work done in
parallel. FLOW 10–14 need the owner's feature selection (GAP-004) and stop there.

## Agents

| Step | Agent | Why |
| --- | --- | --- |
| FB practice inventory | general-purpose | read-only repo audit |
| FB delivery trace | general-purpose | GitHub REST evidence |
| Review | code-reviewer | independent of the writers |

## Checks

1. C1: Stage artifacts are present, well-formed, with unique IDs and an unchanged APF.
   - Command: `node scripts/check-docs.mjs`
   - Fix agent: technical-writer
2. C2: Every claim about Furniture Builder carries a file:line, PR or run citation.
   - Evidence: an independent reviewer's findings list is empty, or every finding is fixed and re-reviewed.
   - Fix agent: technical-writer
3. C3: Baseline citations point inside the baseline, and every cited D, KA, ADR, LEG, GAP and OD ID is defined. This replaces a
   grep that matched Furniture Builder text (FLOW 09 RV5).
   - Command: `node scripts/check-refs.mjs`
   - Fix agent: technical-writer

4. C4: The feature register is consistent (scores recomputed, coverage rule, dependency ids, no cycles, totals).
   - Command: `node scripts/check-features.mjs`
   - Fix agent: general-purpose

5. C5: Every cited stable ID (AC, BR, TV, OPEN, F, SCR, UIAC, CMP, T, TH, QG, RISK, WP) resolves to a definition.
   - Command: `node scripts/check-refs.mjs`
   - Fix agent: general-purpose

6. C6: The scope resolver behaves as specified (closure, reasons, cycles, ineligible items, determinism, real register).
   - Command: `pnpm test`
   - Fix agent: test-writer
7. C7: The dashboard is regenerated from the current register (no second source of truth).
   - Command: `node scripts/build-dashboard.mjs --check`
   - Fix agent: general-purpose

8. C8: The integrated baseline draft is regenerated from the current stage outputs.
   - Command: `node scripts/build-integrated.mjs --check`
   - Fix agent: technical-writer

## Limits

Max loops: 3

## Report

goals/reports/reps-v1-flow-2026-12-08.md
