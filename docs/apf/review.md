# APF review — Ritm V1 (APF_4)

- Reviewed file: `docs/apf/Ritm-V1-APF.md`, sha256 `757b8dd93a90e0e51200bece136d66b96ef0b1348a0cda67b23daed8efb10897`
  (byte-identical to the uploaded `Ritm-V1-APF_4.md`).
- Review date: 2026-12-08. Reviewer: the lead orchestrator session, an in-context analytical pass (not an independent
  agent).
- Authority: the APF is authoritative. Each finding below names a gap or contradiction in it and the decision used so
  that work can continue. A finding never overrides the APF text. It records how an ambiguity was resolved.

## Findings

| ID | Severity | APF line | Finding | Resolution used |
| --- | --- | --- | --- | --- |
| APF-R01 | Blocker → **resolved 2026-12-08** (owner uploaded the baseline; FLOW 02–09 then ran) | 11 | The primary source, `/Ritm/Ritm-baseline.md` (Library ID `libfile_0f5448309ebc81919acfba669b0c6902`), is a claude.ai project-knowledge file. It cannot be reached from a Claude Code session: the uploads hold only the APF, the claude-artifacts search for "ritm" returned nothing, and the RitM repository was empty. The APF defines no fallback. | D-004: Gate A is blocked. Stages that consume baseline content (02–09) are not run, because running them would fabricate features (APF line 17). |
| APF-R02 | High | 7 vs owner instruction | The APF says to run only the selected `RUN FLOW NN` and then stop. The owner then ordered "keep auto and do each ready to be built". | D-001: the owner's later instruction wins. Every stage whose prerequisites are met runs in order. A stage whose prerequisites are missing stops with a blocker report (APF line 7). |
| APF-R03 | High | 11, 25, 134 | "Revision-aware updates", "concurrent hourly improvements" and "verify saved document, revision and diff" assume a versioned store for the baseline. No such store is reachable here, and how it would be written to is not specified. | D-002: stage outputs live in the RitM repository, where git provides revisions and diffs. Integrating them into the external baseline (FLOW 09) needs either access to it or the owner moving the baseline into the repository. |
| APF-R04 | Medium | 148 | `[PROJECT_REPOSITORY]` is an unfilled placeholder. | Resolved: `chiriacsergiucs-v2/RitM` (owner instruction 2026-12-08). |
| APF-R05 | Medium | 96 | Gate C, in FLOW 05 (UI), requires "functional rules, journeys" to be complete, but those are FLOW 03 outputs. The gate mixes FLOW 03 and FLOW 05 acceptance. | Read Gate C as covering the FLOW 03 artifacts consumed by FLOW 05 plus the FLOW 05 screen states. No text change. |
| APF-R06 | Low | 31–46, 136 | Only stages 01, 04, 05, 07, 10, 13 and 14 have gates (A–G). Stages 02, 03, 06, 08, 09, 11 and 12 rely on a "Stop" acceptance only. Line 136 checks A–D only. | Accepted as written. Each ungated stage still reports its acceptance conditions. |
| APF-R07 | Low | 64 | The scoring weights sum to 100 (25+20+15+10+10+10+5+5), so the formula Σ(weight × rating / 10) ranges from 0 to 100. Consistent. | No change. |
| APF-R08 | Low | 12 | "Do not modify Furniture Builder" (`docs/apf/Ritm-V1-APF.md:12`) agrees with the session scope. Furniture Builder is a read-only reference. | No change. |
| APF-R09 | Medium | 14, 142 | Burst/auto mode (automerge) conflicts with "Do not deploy unapproved scope" for application code. | D-005: automerge applies to documentation and process artifacts only. No application code is written or deployed before Gate E (owner scope approval). |
| APF-R10 | Low | 5 | Independent reviewers "when available". Subagents are available in this session. | Stage 01 uses separate agents for the Furniture Builder audit (`docs/flow-01/engineering-reference.md:5`) and an independent `code-reviewer` pass on stage outputs. |

## Decisions

| ID | Decision | Alternatives | Confidence | Reversible |
| --- | --- | --- | --- | --- |
| D-001 | Run every ready stage in order (owner's "auto"). | Run a single selected stage only. | 90% (explicit owner word) | Yes |
| D-002 | The RitM repository stores stage artifacts. | Store them in claude.ai project knowledge (not reachable here). | 85% | Yes (move the files) |
| D-003 | Seed `main` with the APF and README so that pull requests have a base. | Let the first pushed session branch become the default branch. | 85% | Yes |
| D-004 | Do not run stages 02–09 while the baseline is unreachable. **Superseded 2026-12-08:** the baseline arrived. | Infer features from the APF alone, which would be fabrication (APF line 17). | 95% | Yes (run them when the baseline arrives) |
| D-005 | Automerge only documentation and process artifacts. No application code before Gate E. | Build a speculative scaffold now. | 90% | Yes |
| D-006 | Gate A passes with recorded limitations: GAP-002 is non-material because the baseline is self-contained (APF line 13). | Block Gate A until the prototype, pitch and comparator pages are supplied. | 85% | Yes |
| D-007 | Split FLOW 04: technology ADRs and domain boundaries (04a) run in parallel with FLOW 03, because they depend only on 01–02. The data model and contracts (04b) run after FLOW 03 and reconcile 04a. This deviates from the dependency table (APF line 36). | Strictly sequential execution. | 85% | Yes (04b re-checks 04a against 03) |
| D-008 | Run FLOW 04b (data and contracts), FLOW 05 (UI) and FLOW 06 (security, QA, operations) in parallel. FLOW 05 and 06 use names from FLOW 03 and 04a, and FLOW 09 reconciles name drift. This deviates from the dependency table (APF lines 37-38). | Strict order 04b → 05 → 06. | 80% | Yes (FLOW 09 pass 2 checks the cross-references) |
| D-009 | Take the baseline from the owner's upload instead of retrieving it from the library, which is not reachable (GAP-006 tracks currency). | Wait for library access. | 85% | Yes |
| D-010 | FLOW 07 phase-1 work (toolchain, CI, docs checks, agent instructions) may start before Gate E, because it contains no application code (FLOW 07 D-701). This deviates from APF line 43. | Wait for Gate E. | 82% | Yes |
| D-011 | FLOW 08 ran alongside the end of FLOW 07 and edited FLOW 02 files (`features.json` and the register). Every edit carries a revision note. | Freeze FLOW 02 outputs until FLOW 09. | 85% | Yes |
| D-012 | The interim docs-check CI uses Node 22 and tag-pinned actions. WP-012 replaces it with the QG-08/QG-14 workflow (Node 24, SHA-pinned). | Rewrite CI now. | 90% | Yes |
| D-013 | FLOW 09 review passes may cite IDs they propose. `check-refs` exempts `docs/flow-09/review-pass-*`, and intentionally undefined IDs are listed in `scripts/refs-allow.json` with a reason. | Block CI until integration. | 90% | Yes |
