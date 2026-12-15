# FLOW 01 — Stage report

- Run: 2026-12-08 (UTC), by the lead orchestrator session with three delegated agents (Furniture Builder practice
  inventory, Furniture Builder delivery trace, Ritm knowledge audit). Their outputs were checked by the orchestrator.
  Citations were spot-checked against the sources, for example `CLAUDE.md:340`, `auto/SKILL.md:17-18`, Deploy run
  48181916973 and CI run 47899525453.

## Inputs inspected

| Input | Version | How |
| --- | --- | --- |
| Ritm baseline | `docs/baseline/Ritm-baseline.md`, sha256 `296dccef…bc0c7`, 1082 lines, change history ending 2026-12-09 00:28 Europe/Bucharest | Read in full by the knowledge-audit agent. Key sections were read by the orchestrator. |
| Ritm V1 APF | `docs/apf/Ritm-V1-APF.md`, sha256 `757b8dd9…0897` | Read in full |
| Furniture Builder | `main` @ `007b68ac83b67b4821af0436349e2b2cf787c973` (shallow clone of 50 commits) | Files, skills, agents, settings, scripts and workflows |
| Furniture Builder on GitHub | REST API, read 2026-12-08 | PRs #403, #437 and #446 (`docs/flow-01/delivery-trace.md`); the last 30 merged PRs; the last 100 workflow runs; repository settings |

## Outputs

| File | Content |
| --- | --- |
| `source-manifest.md` | SRC-01 to SRC-06 with versions and access status |
| `knowledge-audit.md` | KA findings: structure, strengths, gaps, contradictions, duplicates, 58 decision rows (40 open), evidence quality, challenged gaps |
| `engineering-reference.md` | Furniture Builder practices A–O, each classed Configured, Documented or Demonstrated, with a Transfer, Adapt or Do-not-transfer verdict (`docs/flow-01/engineering-reference.md`). Also covers the app-specific models (P), process friction (Q) and the adoption order (R). |
| `delivery-trace.md` | Three features traced from requirement to PR, checks, merge and deploy, plus run and PR statistics |
| `gap-register.md` | GAP-001 to GAP-006 |
| `traceability-seed.md` | ID formats. Feature IDs now live in `docs/flow-02/features.json`. |

## Decisions and defaults

- D-001 to D-005 are in `docs/apf/review.md`.
- D-006: Gate A passes with recorded limitations. GAP-002 covers the Sites prototype, the pitch and the comparator
  pages, which are not reachable. It is judged non-material: APF line 13 requires the baseline to be self-contained,
  and the baseline embeds the observations it relies on [B:866-879]. Confidence 85%. Reversible: if the owner supplies
  those sources, the audit is re-run on them.

## Unresolved blockers

- GAP-006: whether the uploaded baseline is the latest library revision is unverified. The knowledge audit estimates
  52 revisions from the change history (an estimate, KA-004).
- GAP-003: there is no writable versioned store for the baseline other than this repository (D-002 proposes the
  repository).
- Material product gaps found by the audit and carried into FLOW 03/04: application platform (KA-060), account
  lifecycle (KA-061), privacy and legal requirements (KA-062), exercise library (KA-063), trainer plan authoring
  (KA-064).

## Skipped or substituted

- GraphQL-only GitHub data (review threads) was not inspected: the environment refuses GraphQL.
- The Furniture Builder history is a 50-commit shallow clone at 007b68ac. Older practice evidence comes from the GitHub API and
  committed files only.
- The knowledge audit was a single agent pass, not an independent multi-reviewer audit. FLOW 09 repeats it
  adversarially.

## Validation evidence

- `node scripts/check-docs.mjs`: required files and headings, an unchanged APF, unique IDs and known GAP references.
  It passes once this report exists; the run is recorded in `goals/reports/ritm-v1-flow-2026-12-08.md`.
- Spot checks: `CLAUDE.md` has 424 lines; `CLAUDE.md:340` and `auto/SKILL.md:17-18` contradict each other on
  `ship-adr` in burst; run 48181916973 is "Deploy GitHub Pages", conclusion success, at head `007b68ac`; run
  47899525453 is CI, status `queued` since 2026-12-07T19:12:17Z.

## Gate A

**Passed with recorded limitations (D-006).** Every accessible source was inventoried and versioned. The blocked
sources and their consequences are in the gap register.

## Readiness

FLOW 02 may run (it ran in the same batch; see `docs/flow-02/`).

## Prerequisites for later stages

- FLOW 04 resolves KA-060 to KA-062 and KA-071 as architecture decisions (platform, accounts, privacy and
  non-functional requirements) or records them as owner decisions.
- FLOW 09 needs GAP-006 closed before it writes into the baseline.
