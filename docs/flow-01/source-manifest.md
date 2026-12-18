# FLOW 01 — Source manifest

- Stage: RUN FLOW 01 (source discovery and engineering audit), run 2026-12-08.
- Cutoff: 2026-12-08T23:10Z.

| ID | Source | Version / revision | Access | Inspected | Notes |
| --- | --- | --- | --- | --- | --- |
| SRC-01 | Reps baseline `/Reps/Reps-baseline.md`, Library ID `libfile_0f5448309ebc81919acfba669b0c6902` | Owner upload 2026-12-08, committed as `docs/baseline/Reps-baseline.md`, sha256 `296dccef…bc0c7`, 1082 lines. Header dated 6 December 2026; change history runs to 2026-12-09 00:28 Europe/Bucharest (51 entries, KA-004..KA-006). The header states no revision number (the APF cites revision 52). | Full (upload) | Yes | Not retrieved from the library itself, so whether it is the latest library revision is unverified (GAP-006). |
| SRC-02 | External Reps project knowledge: the Sites prototype, the 11-slide pitch and the competitor comparator pages | Unknown | **Blocked** | No | The other items APF line 52 names (decision register, prototype checks, coverage index, competitor research, functional requirements, feature inventories) are sections of SRC-01 ([B:801-865], [B:866-880], [B:906-1029]) and were read (FLOW 09 RV5-019). None of the external items is reachable here. See GAP-002. |
| SRC-03 | Reps V1 APF (`docs/apf/Reps-V1-APF.md`) | sha256 `757b8dd9…0897`, uploaded 2026-12-08 | Full | Yes | The process contract only. It contains no product requirements. |
| SRC-04 | `chiriacsergiucs-v2/furniture-builder` | `main` @ `007b68ac83b67b4821af0436349e2b2cf787c973` (2026-12-08T22:56:15Z) | Full, read-only | Yes | See `engineering-reference.md` and `delivery-trace.md`. |
| SRC-05 | Furniture Builder GitHub metadata (PRs, check runs, workflow runs, branch protection) | Read 2026-12-08 | Via `gh api` (REST) | Yes | See `docs/flow-01/delivery-trace.md`. GraphQL is refused in this environment. |
| SRC-06 | `chiriacsergiucs-v2/REPS` | Empty (no commits) before this stage | Full | Yes | The target repository (APF-R04). |

## Access limitations

1. The baseline arrived by owner upload (SRC-01). Its currency against the library is unverified (GAP-006). The rest
   of the Reps project knowledge (SRC-02: the Sites prototype, the 11-slide pitch, the competitor sources) is not
   reachable (GAP-002). The baseline embeds the prototype checks and competitor findings it relies on.
2. Only GitHub REST works here. GraphQL-only data (review threads, for example) is not inspected.
