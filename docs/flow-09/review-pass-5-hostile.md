# FLOW 09 — Review pass 5: hostile whole-document audit

- Stage: RUN FLOW 09, pass 5 of 5 ("hostile whole-document audit", APF line 132). Date: 2026-12-09.
- Reviewer: a separate subagent session started for this pass. It did not write any FLOW 01–08 artifact. It ran in the
  same session environment and scratchpad as the authors, so it is independent of the writers but not
  environment-isolated.
- Scope: `docs/apf/Reps-V1-APF.md` (operating contract, decision policy, quality contract, RUN FLOW 09), `docs/apf/review.md`, every
  `docs/flow-0*/stage-report.md`, `docs/flow-01/{source-manifest,gap-register,knowledge-audit,traceability-seed}.md`,
  samples from every other `docs/flow-0*/` file, `docs/baseline/Reps-baseline.md` (sha256 `296dccef…bc0c7`, 1082 lines),
  `scripts/*.mjs`, `tests/*.mjs`, `src/scope/resolver.mjs`, `.github/workflows/docs-check.yml`, `goals/reps-v1-flow.md`.
  This pass edited no file except this one and ran no git command.
- Method:
  - Recomputed counts, scores, test vectors, contrast ratios and the critical path from the committed files with node
    scripts written for this pass.
  - Re-applied the current `data-model.md` DDL to a throwaway local PostgreSQL 16 and re-ran the authors' smoke scripts.
  - Re-read the cited baseline, APF and Furniture Builder lines, plus two GitHub workflow runs over REST.
  - Re-hashed the fetched legal sources.
  - Ran mutation tests against the checker scripts on a copy of the repository in the scratchpad.
  - Every result below comes from a command run in this pass, unless it is marked "unverified".
  - Side effect: this pass overwrote the scratchpad files `sql_01.sql`..`sql_17.sql` with a fresh extraction of the
    current DDL.

## Commands run and results

| Command | Result |
| --- | --- |
| `node scripts/check-docs.mjs` | exit 0, "docs check: all pass" |
| `node scripts/check-features.mjs` | exit 0, "features: 89 valid, scores and graph consistent" |
| `node scripts/check-refs.mjs` | exit 0, "refs: all resolve (AC=122 BR=47 TV=33 OPEN=25 SCR=35 UIAC=106 CMP=81 T=219 TH=47 QG=27 RISK=21 WP=59 F=89)" |
| `node --test tests/*.test.mjs` | exit 0, 8 tests, 8 pass, 0 fail |
| `node scripts/build-dashboard.mjs --check` | exit 0, "dashboard: up to date" |
| Goal check C3: `! grep -rniE "Reps (is\|will\|lets\|helps)" docs/flow-01` | **exit 1 (FAIL)**. It matches `engineering-reference.md:49` and `:515` ("REPS is multilingual", "REPS is monolingual"). |
| Scratchpad `f07/validate.mjs /home/user/REPS` (the FLOW 07 validator) | "NO ERRORS", critical path weight 38 and longest chain 18. It also lists `no tests: WP-001 … WP-045`. |
| Scratchpad `check.js` (the FLOW 03 checker) | 47 BR, 33 TV, 39 D, 21 OPEN, 317 `B:` cites in range, SM-1..SM-5 diagram = table, 0 banned words |
| `sha256sum` of the APF and the baseline | `757b8dd9…0897`, `296dccef…bc0c7`: unchanged since FLOW 01 |
| Current `data-model.md` DDL (17 SQL blocks; the 26 step-only signatures replaced by stubs) applied to local PostgreSQL 16 with the authors' `stubs.sql`, `ON_ERROR_STOP=1` | exit 0 |
| Authors' `smoke.sql` and `smoke2.sql` run against that database | Every result the FLOW 04 report states was reproduced: T02 90.00, T05 11.55, T08 375.00 kJ, T16 `operation_conflict`, T21 `2\|4\|0\|0`, T29 `0\|0\|0`, T30 `denied`, T35 event failure swallowed with 0 rows, T37 0 tables without RLS, U07 `0\|0\|0`. The expected errors were raised: T13 direct insert refused, T34 bad attributes rejected, U06 hash read refused. |
| `gh api …/actions/runs/48181916973` and `…/47899525453` | "Deploy GitHub Pages success 007b68ac…" and "CI queued 2026-12-07T19:12:17Z": both match FLOW 01 |

## Findings

| ID | Severity | Affected IDs | Finding | Evidence | Proposed correction |
| --- | --- | --- | --- | --- | --- |
| RV5-001 | blocker | GAP-003, GAP-006, APF line 134–136 | The prerequisites for integrating into the authoritative baseline are not met. FLOW 01 says "FLOW 09 needs GAP-006 closed before it writes into the baseline", and GAP-006 (currency of the uploaded baseline) and GAP-003 (no defined writable baseline store) are both open. The baseline is byte-identical to the FLOW 01 input. KA-007 estimates that a newer library revision probably exists ("roughly one entry per hour"). | `docs/flow-01/stage-report.md:75`; `gap-register.md` rows GAP-003 and GAP-006; `sha256sum` = `296dccef…bc0c7`; `knowledge-audit.md` KA-007 | FLOW 09 must produce a clearly labelled **draft** plus a blocker report (APF line 134), not a completed revision, until the owner confirms that the upload is current (GAP-006) and names the store (GAP-003, D-002). |
| RV5-002 | high | F-013, F-004, D-803, `architecture.md` §6, FLOW 08 resolver | The scope resolver under-reports the required foundations. `architecture.md` says F-013 is "always present when any journal feature is selected … because every command records events", and the executed SQL bears this out: food commands write `food_entry_created` events (smoke T32). FLOW 08 instead decided that F-013 "is not a functional prerequisite of any feature". Its only dependents are F-015 (blocked) and F-026 (conditional), so **0 of the 18** V1 features' closures contain F-013. An owner who selects V1 features from the dashboard gets a closure without the tables the commands write to. | `docs/flow-04/architecture.md:327-329`; `docs/flow-08/scope-resolver.md` (last paragraph); recomputed: "v1 missing F-013 now 18 of 18"; smoke T32 output | Make the dependency explicit: F-004 (or the platform command seam) depends on F-013, or redesign `record_event` so it does not need F-013's tables. Add a resolver test that every V1 closure contains F-013, then regenerate the dashboard. |
| RV5-003 | high | D-410, RT-25, SCR-032, TH-030, AC-F001-04 | Security contradiction across stages. FLOW 04 puts the invitation token in the **URL fragment** "so the static host never receives it". FLOW 05 routes it as a **path segment** (`/invitatie/:token`) and copies it into a **query string** (`/autentificare?next=/invitatie/<token>`). Path and query reach the static host's access logs, the Referer header and browser history, and GitHub Pages needs a 404 fallback for the deep link, which logs it. The threat model has no leakage threat for invitation tokens: FLOW 06 did not read FLOW 05 (D-008). | `docs/flow-04/data-model.md:1568`, `architecture.md:35`, `contracts.md:77,132`, `adr/ADR-016…:78` against `docs/flow-05/navigation.md:83,127,237,246` and `screens.md:103`; `threat-model.md` TH-027..TH-030 (no log or Referer row) | Change the route to `/invitatie#<token>`. Make `next` carry only `/invitatie` while the token stays in memory or sessionStorage. Add a TH row (token in logs, Referer or history) with a test that asserts no request URL contains the token. |
| RV5-004 | high | RISK-015, D-611, T-043, R-11, D-413, BR-044, WP-004 | A resolved contradiction is still treated as open, and the recommendation to reopen it rests on a false premise. FLOW 04 resolved F-013 E1 against ADR-016 with a subtransaction (R-11, D-413) and demonstrated it in SQL: "a failing event insert produced a warning and no row while the call succeeded". This pass reproduced that (T35). FLOW 06 still lists RISK-015 as open, keeps T-043 **blocked** and recommends the opposite (D-611: same transaction) on the claim that "one transaction cannot both fail the event and commit the command". A PL/pgSQL exception block does exactly that. FLOW 07 carries the item into WP-004. D-611 would also overturn BR-044, a business rule. | `docs/flow-04/reconciliation.md:28`; `flow-04/stage-report.md` (measurement row); `flow-06/stage-report.md:78,94`; `risk-register.md:24`; `test-matrix.md:217`; `flow-07/stage-report.md:96`; smoke T35 in this pass | Close RISK-015 as resolved by D-413. Withdraw D-611. Unblock T-043 against the subtransaction behaviour and update FM-09 in `environments-and-operations.md:103`. |
| RV5-005 | high | D-318, ADR-007, R-02, `domains.md`, P-04 | A decision that is already reconciled is still listed as open, and the ADR contradicts itself. FLOW 04 resolved D-318 against ADR-007 (R-02) and appended a revision, but the ADR's Decision body still says the trainer capability "is granted by the pilot operator for roster members" and "a non-roster account cannot be given the trainer capability" (lines 34 and 61). A reader who stops before line 67 implements the wrong rule. FLOW 05 and FLOW 07 still send "D-318 vs ADR-007" to FLOW 09 as open, and `domains.md` keeps `TrainerCapability` (P-04 not applied). | `flow-04/adr/ADR-007-authentication.md:34,61` against `:73-78`; `flow-04/reconciliation.md:19`; `flow-05/stage-report.md` (Unresolved blockers); `flow-07/stage-report.md:96` | Supersede ADR-007's trainer-capability clause, or strike it with a pointer to the revision. Apply P-04 to `domains.md`. Remove the item from WP-004 and the FLOW 05 blockers. |
| RV5-006 | high | FLOW 02, APF line 27 | FLOW 02 has **no stage report**. Every stage report must list the inputs inspected, source versions, decisions, blockers, skips, validation evidence and readiness, and `docs/flow-02/` has only `eligibility-method.md`, `feature-register.md` and `features.json`. The FLOW 02 generator, which "exits with an error if a line below is not cited" and renders the register, is not in the repository, so the coverage claim and the "generated from the JSON" claim cannot be re-run. `check-docs.mjs` requires stage reports only for FLOW 01. | `ls docs/flow-02`; `eligibility-method.md` (Coverage); `feature-register.md:3`; `scripts/` holds only four files | Write `docs/flow-02/stage-report.md`. Commit the generator as `scripts/build-register.mjs` with a `--check` mode in CI. Make `check-docs.mjs` require a stage report per produced stage. |
| RV5-007 | high | FLOW 03, 04, 05, 07 validation evidence | The validation evidence cannot be durably reproduced. The scripts behind the stage reports' numbers live only in the session scratchpad ("a reboot or routine cleanup can clear it"): `check.js` (FLOW 03), `validate.js` plus `smoke.sql`/`stubs.sql` (FLOW 04), `validate.mjs`/`copy.mjs`/`contrast.mjs` (FLOW 05) and `f07/*.mjs` (FLOW 07). FLOW 05's 22-check `validate.mjs` is **no longer at the cited path**: the file there is FLOW 07's work-package validator (same name, same folder). `contrast.mjs` was modified at 00:30, after the FLOW 05 report (00:08). `design-system.md:51` says the contrast script is "reproduced in `stage-report.md`", but it is not. | `head validate.mjs` (reads `work-packages.json`); `ls -la` mtimes; `flow-05/stage-report.md:113-126`; `flow-05/design-system.md:51` | Commit every validator under `scripts/`, the SQL smoke under `tests/sql/`, and run them in `docs-check.yml`. Correct `design-system.md:51`. |
| RV5-008 | medium | `roadmap.md` §6.1 | An unrendered template placeholder was published: "50 of {{TOTAL}} packages are not blocked …". The cause is `f07/roadmap.mjs:39`, `.replace('{{TOTAL}}', …)` with a string pattern, which replaces only the first occurrence. No checker catches it: `check-docs.mjs` scans placeholders only in FLOW 01 files and only for TODO/TBD/FIXME/lorem ipsum. | `docs/flow-07/roadmap.md:303`; `scratchpad/f07/roadmap.tpl.md:4,107`; `scripts/check-docs.mjs:24-28` | Use `replaceAll`, regenerate, and add a repository-wide `\{\{[A-Z_]+\}\}` check. |
| RV5-009 | medium | FLOW 07 readiness, WP-005, GAP-004 | The claim "50 of 59 are not blocked by any owner decision, directly or through a dependency" is refuted. Counting GAP-004 (the owner's scope selection, on WP-005) and the owner OPEN items, **52 of 59** are blocked and only 7 are free (WP-003, 004, 010–014). The figure 50 holds only for OD-1..OD-5, which `work-packages.md:101` states correctly. | Recomputed from `work-packages.json`: "transitively blocked 52 free 7"; "OD-only transitive blocked 9" | Reword to "50 of 59 are not blocked by OD-1..OD-5; 7 of 59 are free of any owner input". |
| RV5-010 | medium | Gate B, OD-1..OD-5, ADR-005/006/009 | Gate B is reported as "PASSED WITH OWNER DECISIONS PENDING" while 5 ADRs are Proposed (owner-only: provider, spending, legal), and ADR-006 and ADR-009 are "Accepted … conditional on ADR-005 Option A". The APF allows "validated or explicitly blocked", not a pass that depends on a recommendation the owner has not accepted. The physical model, SQL surface and EN-8..EN-10 are Supabase-specific, and provider specifics are "unverified". The report also cites Gate B as APF line 86; Gate B is on line 88. | `flow-04/stage-report.md` (Gate B); ADR status lines; `grep -n "Gate" Reps-V1-APF.md` → line 88 | Report Gate B as "validated for the logical layer; **blocked** for the physical layer on OD-1". Fix the line citation. |
| RV5-011 | medium | `review.md` D-001..D-008 | APF deviations are missing from the deviation register: (a) D-701, Phase 1 work before Gate E (the APF orders FLOW 11 after 10); (b) FLOW 07 and FLOW 08 ran concurrently, although 08 depends on 02–07 (APF line 41); (c) FLOW 08 edited FLOW 02 artifacts (`features.json`, the register; D-803), a cross-stage write that FLOW 04 explicitly avoided; (d) the baseline was taken from an owner upload, not "retrieved at execution time" (APF line 11), and is recorded only as a gap; (e) CI uses Node 22 and tag-pinned actions, against the adopted Furniture Builder convention and QG-08/QG-14. | `flow-07/stage-report.md:4,67,102`; `flow-08/stage-report.md` (D-803); `.github/workflows/docs-check.yml:12-16`; `review.md` Decisions table | Add D-009.. rows to `review.md` for (a)–(e), each with alternatives, confidence and reversibility. |
| RV5-012 | medium | APF-R01, D-004, traceability seed, KA-006 | Several statements are stale and contradict the current state. `review.md` keeps APF-R01 as a "Blocker" and D-004 "Do not run stages 02–09", although 02–08 ran. `goals/reps-v1-flow.md` repeats D-004. `traceability-seed.md` says "Blocked by GAP-001: no IDs are allocated", while 89 F, 122 AC and 219 T ids exist. KA-006 calls the manifest stale, but the manifest was corrected. FLOW 07 says regeneration writes `docs/dashboard.html` (the output is `docs/flow-08/dashboard.html`). | `review.md` rows APF-R01, D-004; `goals/reps-v1-flow.md:5-7`; `flow-01/traceability-seed.md:5`; `knowledge-audit.md` KA-006; `scripts/build-dashboard.mjs:9` | Mark APF-R01 and D-004 superseded by GAP-001's resolution (2026-12-08). Update the seed to point at the registers. Close KA-006. |
| RV5-013 | medium | `goals/reps-v1-flow.md` C2, C3, Report | The goal's own acceptance is not met. Its report file `goals/reports/reps-v1-flow-2026-12-08.md` does not exist (`goals/reports/` is empty), yet the FLOW 01 report says "see the goal report". Check C3 **fails** today (exit 1). C2 has no command. C2 and C3 are not in CI. | `ls goals/reports`; C3 run in this pass; `flow-01/stage-report.md:57` | Write the goal report. Fix C3's pattern, or reword the two lines. Add C3 to CI or drop it. |
| RV5-014 | medium | SM-3, SM-4, SM-5, F-023, OPEN-404 | Failure cases are missing from the state models. SM-5 `Importing` has no server-reject transition, unlike SM-3 `Finishing → InProgress` and SM-4 `Saving → Editing`. `ImportUnconfirmed` (SM-5) and `Unconfirmed` (SM-3, SM-4) have no abandon exit and no terminal, so a client whose retries keep failing has no defined way out. No state model covers the session expiring mid-save (OPEN-404 lifetimes are open), and `transfer_import_batch` is step-only SQL, so the server side of the import is unverified. | `flow-03/state-models.md:75-90,118-131,159-177`, transition table rows 1–19; `data-model.md` step-only list (`consent_accept_invitation`, `transfer_import_batch` …) | Add rows for `Importing → Previewed (server rejects, row errors shown)`, abandon and keep-draft exits from each `Unconfirmed` state, and `→ SignedOut (session expired; draft kept)`. Map each to a T-id. |
| RV5-015 | medium | test "every V1 feature closure includes accounts … [B:36]", F-051, APF line 15 | An assumption is presented as a requirement. [B:36] says permission checks belong on each protected server request. It does not say every feature needs an account. Every V1 closure includes F-001 sign-in (an email code), including the F-051 plate calculator, while the baseline says "a client can start alone" [B:3] and the APF prioritizes "little or no end-user setup". No decision record weighs offline or signed-out use for pure calculators. | `tests/resolver.test.mjs` (last test); baseline line 36; F-051 `dependsOn` = [F-008] → F-001 | Record a decision (alternatives: account-free calculators versus account-only) and remove `[B:36]` from the test name, or cite a requirement that supports it. |
| RV5-016 | medium | whole document set | Documentation bloat and premature detail. The docs total about 2.0 MB and 16,944 Markdown lines for 26 eligible features, none of them approved. They include full SQL for a provider the owner has not chosen, 426 copy keys, 219 tests and 59 packages. JSON and Markdown duplicate each other: `work-packages.json` and `.md` (113 and 110 KB), and `features.json` plus the register. `screens.md` is 187 KB. An owner selection of a subset will force wide rework (change class C-n in `change-management.md`). | `du -sh docs` = 2.1 M; `wc` totals; file sizes from `ls -la` | After Gate E, prune the per-feature detail of unselected features into an appendix. Generate every Markdown rendering from its JSON in CI (`--check`) so that only one copy is edited. |
| RV5-017 | low | KA-102, ADR-014, [B:808] | A proposal is promoted to a decision. KA-102 calls the remaining 55 decision rows "reversible behaviour defaults", which include "Piață de lansare · Open" (launch market) [B:808]. That is scope, an owner matter. ADR-014 then fixes Romanian-only UI from "Romanian-language testing is proposed. Final geography remains open." | `knowledge-audit.md` KA-102; `flow-04/adr/ADR-014-localization.md:12`; baseline line 808 | Reclassify [B:808] as owner-level. Label ADR-014 as conditional on the launch-market decision. |
| RV5-018 | low | FLOW 01 stage report, KA-100 | "The 58 open decisions" is inaccurate: KA-100 counts 40 Open, 15 Pilot checks proposed, 1 Pilot proposal, 1 Recommendation and 1 Working name. | `flow-01/stage-report.md:22`; `knowledge-audit.md` KA-100; recount of `[B:805-862]` statuses | Say "58 decision rows (40 open)". |
| RV5-019 | low | SRC-02, APF line 52 | SRC-02 misreads APF line 52. "Read the entire baseline, including decision register, prototype checks, coverage index, competitor research, functional requirements and feature inventories" names sections **of the baseline** ([B:801-865], [B:866-880], [B:906-1029]), not other sources. The list of blocked sources is inflated. Only the Sites prototype, the pitch and the comparator pages are genuinely external. | APF line 52; `source-manifest.md` SRC-02 | Restrict SRC-02 to the external sources only. |
| RV5-020 | low | FLOW 05 stage report | Wrong input paths: it cites `docs/flow-03/features.json` (the file is in `flow-02`) and calls `docs/flow-01` the baseline (it is `docs/baseline/`). | `flow-05/stage-report.md` (Inputs inspected) | Correct the paths. |
| RV5-021 | low | Gate D, WP-045 | Gate D says "every package has … tests", but 8 packages have an empty `tests` array, including feature UI package WP-045 (F-017..F-020, SCR-010), which has UIACs but no T-id. | Validator output "no tests: WP-001 WP-002 WP-003 WP-004 WP-005 WP-010 WP-014 WP-045" | Map WP-045 to its UI tests (`ui-tests.md`), and say "every feature package". |
| RV5-022 | low | D-704 | An arbitrary threshold: the root instruction file is capped at 120 lines and 8 KB, "adopted convention, not a measurement". The APF quality contract says "no … arbitrary thresholds". | `flow-07/stage-report.md` D-704; APF line 27 | Drop the numeric cap, or cite evidence (for example the Furniture Builder friction item that motivated it). |
| RV5-023 | low | FLOW 02 scoring | Scores with partial coverage sit on the same 0–100 scale as fully scored features without renormalization. F-081 scores 32.5 at coverage 0.8, a structural penalty of up to 20 points that the method does not disclose as a bias. | `eligibility-method.md` (`weightedScore` rule); F-081 record | Either show the score/coverage ratio alongside, or state the bias in the method's limitations. |

Counts: blocker 1, high 6, medium 9, low 7 (23 findings).

## Claims re-verified

| # | Claim | Source | Result |
| --- | --- | --- | --- |
| 1 | APF sha256 `757b8dd9…0897`; baseline sha256 `296dccef…bc0c7`, 1082 lines | `review.md`, `flow-01/stage-report.md` | confirmed |
| 2 | Feature totals 89 = foundational 8, v1-standalone 4, v1-prereq 14, conditional 41, deferred 15, blocked 7; 76 ranked; four features at 72.0 (F-032, F-039, F-049, F-056) | `feature-register.md`, `eligibility-method.md` | confirmed |
| 3 | Rule-based ratings (independence, extensibility, feasibility, reliability, ops) follow the stated rules | `eligibility-method.md` | confirmed (0 mismatches over all scored features) |
| 4 | Inventory covers all 56 priority rows and all 51 "Reps candidate" paragraphs | `eligibility-method.md` (Coverage) | confirmed by recomputation (9 candidates are covered only through ranges such as `B:87-91`). The generator itself is not in the repository. |
| 5 | Register table equals `features.json` (name, classification, score, deps, confidence) | `feature-register.md:3` | confirmed (0 mismatches) |
| 6 | 122 AC, 47 BR, 33 TV, 39 adopted D, 21 OPEN, 26 feature sections, 0 non-deterministic words, 317 `B:` cites | `flow-03/stage-report.md` | confirmed |
| 7 | State models SM-1..SM-5 have 11/8/16/14/19 = 68 transitions, diagram = table | `flow-03/stage-report.md` | confirmed |
| 8 | TV-001 90, TV-010 11.55, TV-015 45.359237, TV-017/018 5 kg per side, TV-021 700/540 | `business-rules.md` against [B:83], [B:324], [B:330], [B:288] | confirmed |
| 9 | 21 tables, 21 RLS, 16 select policies, 6 views, 41 functions (15 + 26 step-only), 17 SQL blocks, 78 contracts | `flow-04/stage-report.md` | confirmed |
| 10 | DDL applies on PostgreSQL 16; the 49 smoke checks give the stated results | `flow-04/stage-report.md` | confirmed (re-run). Consent acceptance and the other 26 step-only functions remain unexercised, as the report itself says. |
| 11 | 52 of 52 contrast pairs pass; lowest body text 5.38:1, lowest secondary 6.70:1 | `design-system.md`, `flow-05/stage-report.md` | confirmed (all 52 within ±0.01) |
| 12 | Contrast script "reproduced in `stage-report.md`" | `design-system.md:51` | **refuted** |
| 13 | 35 SCR, 106 UIAC, 31 routes, 80 CMP contracts, 426 copy keys with 10 from the baseline | `flow-05/stage-report.md` | confirmed (`check-refs` counts 81 CMP because "CMP-027 is not assigned" is treated as a definition) |
| 14 | FLOW 05 `validate.mjs` 22/22 PASS, scripts in the scratchpad | `flow-05/stage-report.md` | **refuted as reproducible**: the file at that path is FLOW 07's validator |
| 15 | 219 tests whose 17 level counts sum to 219; 208 ready, 11 blocked | `flow-06/stage-report.md` | confirmed (sum); the readiness split was not recomputed |
| 16 | Legal quotes (Art. 33 "not later than 72 hours", Art. 12(3) "within one month of receipt", Art. 8 "not below 13 years", Art. 7(3), Art. 30(5) "fewer than 250", Annex XIV "protein, 17 kJ/g — 4 kcal/g") and source hashes | `legal-and-privacy.md` | confirmed against the fetched files (hashes match) |
| 17 | 59 packages, phases 5/5/9/25/6/7/2, sizes S 23 / M 27 / L 9, 117 edges, 219 tests each in one package, critical path weight 38 over 17 packages, longest chain 18 | `flow-07/stage-report.md` | confirmed |
| 18 | "50 of 59 are not blocked by any owner decision" | `flow-07/stage-report.md:95` | **refuted** (7 of 59 free; 50 only for OD-n) |
| 19 | "Every package has … tests" (Gate D) | `flow-07/stage-report.md` | **partly refuted** (8 have none) |
| 20 | F-022 closure is 10 features; F-015 not releasable with F-005 and F-015 reported; all 26 eligible resolve, order starting F-001, F-002, F-003, F-004, F-006, F-007 | `flow-08/scope-resolver.md` | confirmed |
| 21 | 15 eligible features' closures lacked F-003 before D-803 | `flow-08/scope-resolver.md` | confirmed for the 15 V1 features (22 counting foundational ones) |
| 22 | F-013 is not a functional prerequisite of any feature | `flow-08/scope-resolver.md` | **refuted** by `architecture.md:327-329` and smoke T32 |
| 23 | `CLAUDE.md` has 424 lines; `:340` and `auto/SKILL.md:17-18` disagree on `ship-adr` in burst; runs 48181916973 and 47899525453 | `flow-01/stage-report.md` | confirmed at `007b68ac` and via REST |
| 24 | Furniture Builder cites `CLAUDE.md:265`, `:105-108`, `:186`, `:192-195`, `:247`, `ci.yml:108-114`, `:224-246`, `verify/SKILL.md:27-29`, `tests/find-it/setup.tsx:24-26` | `engineering-reference.md` | confirmed (each line says what is claimed) |
| 25 | KA-003: 51 history entries [B:1032-1082]; KA-022: 58 decision rows; 101 H3; 51 "Comparable feature verified" | `knowledge-audit.md` | confirmed |
| 26 | "the 58 open decisions" | `flow-01/stage-report.md:22` | **partly refuted** (40 Open) |
| 27 | The goal report exists ("see the goal report") | `flow-01/stage-report.md:57` | **refuted** (`goals/reports/` is empty) |
| 28 | Gate B text cites "APF line 86" | `flow-04/stage-report.md` | **refuted** (line 88) |

Baseline citations sampled (34; each checked against the line's text): [B:3], [B:9], [B:32], [B:36], [B:38-45], [B:47],
[B:81], [B:83], [B:128], [B:134], [B:138], [B:152], [B:158], [B:176], [B:288], [B:324], [B:330], [B:354], [B:472],
[B:538], [B:579], [B:587], [B:593], [B:594], [B:597], [B:609], [B:633], [B:706], [B:722], [B:805], [B:806], [B:807],
[B:808], [B:809], [B:810], [B:811], [B:831], [B:833], [B:843], [B:857], [B:868], [B:872], [B:874], [B:885], [B:912],
[B:913], [B:922]. All say what they are cited for, except:

- [B:36] as used in the resolver test name (RV5-015): partly.
- [B:808] as used for a Romanian-only UI (RV5-017): partly; the line calls it proposed testing with the geography open.

APF line citations checked: 5, 7, 11, 13, 14, 15, 17, 21, 36–39, 52, 64, 96, 102, 118, 124, 134, 136, 142, 148. All are
correct except "line 86" for Gate B (RV5-010) and the reading of line 52 (RV5-019).

## Checker weaknesses

Each mutation was applied to a scratch copy of the repository. The table gives the five commands' exits as
docs / features / refs / tests / dashboard.

| # | Wrong input crafted | Exits | Why it passes |
| --- | --- | --- | --- |
| M1 | Delete the FLOW 03–08 stage reports; append "TODO TBD" to `screens.md` | 0/0/0/0/0 | `check-docs.mjs` lists only FLOW 01 files and `review.md` as required, and scans placeholders only in them. |
| M2 | Add `\| BR-999 \| Invented rule \|` to `risk-register.md` and cite BR-999 in `roadmap.md` | 0/0/0/0/0 | `check-refs.mjs` treats any first-column table cell, list item or heading in any file as a definition. It does not check which file owns a family, or whether an id is defined twice. |
| M3 | Cite D-999, GAP-099, KA-999, ADR-099, LEG-99, EN-99 and [B:99999] in `architecture.md` | 0/0/0/0/0 | D, KA, ADR, LEG, EN, OD, R, P, J, SM, UI-D and RT ids are not checked; GAP is checked only in FLOW 01 files; `[B:n]` and `[APF:n]` ranges and content are not checked anywhere in CI. |
| M4 | Raise F-014's `value` rating from 9 to 10, fix `weightedScore` to match, delete two rows of the totals table | 0/0/0/0/0 | `check-features.mjs` verifies the arithmetic, not the inputs: the rule-based ratings are not recomputed from `complexity`, `setup` and `dependsOn`. A missing totals row is skipped (`if (m && …)`). |
| M5 | Reclassify blocked F-015 (owner-level catalog decision [B:805]) as `conditional`, then delete the totals rows that would disagree | 0/0/0/0/0 | Classification rules 1–6 are not re-derived. Blocked and conditional features are both outside the eligible set, so the resolver tests do not notice. |
| M6 | Add deferred F-016 as a dependency of v1-standalone F-051 | 0/1/0/1/0 | Caught by the register totals and the real-register resolver test (sound). |

Other gaps:

- `check-docs.mjs` misses template placeholders such as `{{TOTAL}}`, which has already shipped (RV5-008).
- No checker verifies that a decision "resolved" in one stage is no longer listed as open in another (RV5-004, RV5-005).
- No checker compares names across stages: the 17 FLOW 05 → `contracts.md` drifts, and fragment versus path for tokens
  (RV5-003).
- The weights in `check-features.mjs` are hard-coded, and the guard `/weights? (changed|adjusted) to/` is defeated by any
  other wording.
- CI runs no SQL. The 49 smoke checks, and the DDL applying at all, are evidence from one session only.
- Goal checks C2 and C3 are not in CI, and C3 currently fails.

## Verified as sound

- The resolver (`src/scope/resolver.mjs`) is pure and deterministic. Closure, reasons, cycle detection, ineligible
  reporting and ordering behave as `scope-resolver.md` states, and its three validation examples reproduce exactly.
- `build-dashboard.mjs --check` compares the whole generated HTML, including the embedded resolver source, so a stale
  resolver or register is caught. That is stronger than a hash-only check.
- The FLOW 02 scoring arithmetic, the coverage rule, the rule-based ratings and the register/JSON agreement are
  internally consistent. The weights stayed as the APF proposed them, the challenge to them is written out, and an
  unknown criterion is never scored as zero.
- The FLOW 03 business rules and test vectors match the baseline's worked examples. The kJ/kcal conversion was
  deliberately not adopted when the source could not be verified, which is good discipline.
- The FLOW 04 SQL applies cleanly on PostgreSQL 16 with the stated stubs. RLS is on every table, there is no write grant
  to API roles, events are append-only, and the authorization outcomes for the four access states [B:42-45] reproduce,
  including revocation against an earlier view.
- The FLOW 05 colour tokens pass WCAG contrast as computed (52/52), and a 2 px offset focus ring keeps the ring on the
  page background.
- The FLOW 06 legal analysis quotes primary texts that were fetched and hashed. Unfetched sources (Law 190/2018,
  506/2004, the ANSPDCP DPIA list) are marked unverified and nothing is asserted from them. Price figures are labelled with
  their source date and "usage charges not verified" (not re-fetched in this pass).
- The FLOW 07 work-package graph is acyclic, phase-monotone and fully covers 26 features, 122 ACs, 106 UIACs and 219
  tests, with each test in exactly one package.
- Owner-only items (provider, spending, legal, hosting, scope) are consistently left as Proposed or OD-n and are not
  decided autonomously: ADR-005, ADR-008, ADR-018, ADR-020 and ADR-021 are all "Proposed (owner decision required)".
- The Furniture Builder evidence sampled (9 file:line cites and 2 workflow runs) is accurate at the pinned commit
  `007b68ac`.
