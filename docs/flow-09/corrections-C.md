# FLOW 09 — Corrections, part C (orchestrator)

Findings that parts A and B deferred because the files were outside their edit scope. Each was fixed in the main
session and checked with `check-docs`, `check-features`, `check-refs`, the resolver tests and the dashboard check.

| Finding | Decision | Files | Correction |
| --- | --- | --- | --- |
| RV1-009 | FIX | `flow-02/eligibility-method.md`, `features.json` F-068 | One rule: an open baseline decision makes a feature conditional only when it defines the feature's core behaviour. F-064, F-065 and F-036 stay conditional; F-068 stays eligible ([B:862] governs retention, not note creation). No class totals change. |
| RV1-013 | FIX | `features.json`, `feature-register.md`, `flow-07/work-packages.*` | F-014, F-017 and F-069 defaults now follow D-301, D-306 and D-327. F-014 counts two setup decisions: setup 6 → 5, score 81.5 → 79.5, rank 1 → 2 (F-018 first). WP justification updated. The proposed automated defaults-vs-decisions check is not built (free-text comparison; deferred to WP-013). |
| RV5-007 | DEFER (rest) | — | Part A made the SQL checks a file; part B embedded the FLOW 05/07 validators in the stage reports. Moving them to `scripts/` waits for WP-013. |
| RV5-012 | FIX | `flow-01/traceability-seed.md`, `knowledge-audit.md` KA-006, `goals/reps-v1-flow.md`, `flow-07/stage-report.md` | Seed points at the registers; KA-006 closed; D-004 marked superseded in the goal; dashboard path corrected. APF-R01 and D-004 were already marked in `apf/review.md`. |
| RV5-013 | FIX | `goals/reports/reps-v1-flow-2026-12-08.md`, `flow-01/stage-report.md` | Goal report written. C3 is now `check-refs` (runs in CI). C2 stays a manual evidence check by definition. |
| RV5-016 | DEFER | — | Pruning depends on the owner's scope selection (Gate E). |
| RV5-018 | FIX | `flow-01/stage-report.md` | "58 decision rows (40 open)". |
| RV5-019 | FIX | `flow-01/source-manifest.md` | SRC-02 restricted to the external sources (Sites prototype, pitch, comparator pages). |
| RV5-023 | FIX | `flow-02/eligibility-method.md` | Limitation added: unscored criteria add 0, so partly covered features are biased down. |

RV5-008, RV5-009, RV5-020, RV5-021 and RV5-022 were fixed by part B (`corrections-B.md`).
