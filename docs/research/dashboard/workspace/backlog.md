# Workspace execution ledger (proposed)

Separate internal release, not the frozen product ledger. Execution is governed by the owner disposition in `execution-disposition.md`. Record Done and supporting evidence in the implementation PR once all package criteria are met. Done takes effect on merge after green final-head CI and applicable reviews.

| ID    | Item                                              | Status         | Evidence / blocker                                                                                                                                                |
| ----- | ------------------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WS-00 | Architecture approval and impact assessment       | Done           | Owner accepted WS-00 on 2026-12-13. Manifest registration and staging evidence: ced7e3566eb61558488cd8cbc9fc91c2a1f4c4d6, run 49073773847. See disposition below. |
| WS-01 | Source normalization and stable identities        | Done           | Owner accepted WS-01 on 2026-12-13. Merge ba0edf26323d286e35b9f7ccd2085202f3c90bcf, CI run 49068513741.                                                           |
| WS-02 | Owner authentication and authorization            | Partially done | Private guard merged in PR #43. Direct API tests cover private schema denial. Owner-only planning operations and their API tests remain open.                     |
| WS-03 | Planning schema and command contracts             | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-04 | Planning repository and synchronization           | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-05 | Legacy decision migration                         | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-06 | Workspace shell and responsive navigation         | Done           | Owner accepted WS-06 on 2026-12-13. Merge 2454131b9b9743c6fb523c4a9529591044624fdd, CI run 49076680903.                                                           |
| WS-07 | Unified issue list and epic hierarchy             | In progress    | Public list uses unique source IDs, validated domains, unclassified records and source proposal/task relationships.                                               |
| WS-08 | Search, filtering and sorting                     | In progress    | Multi-value URL filters, suspension, grouping and sorting implemented. Quick views requiring additional evidence remain open.                                     |
| WS-09 | Contextual detail and traceability                | In progress    | Source detail, related history, deep links and focus restoration covered by browser regression.                                                                   |
| WS-10 | Decision inbox and synchronized editing           | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-11 | Business priorities and planning notes            | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-12 | Milestones, dependencies and readiness            | In progress    | Milestone links and typed source dependencies implemented. Unknown evidence remains explicit.                                                                     |
| WS-13 | Revision-pinned decision export                   | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-14 | MVP integration and release verification          | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-15 | Saved views and synchronized preferences          | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-16 | Bulk planning operations                          | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-17 | Readiness board and dependency explorer           | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-18 | Validated execution evidence mapping              | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-19 | Verified progress and implementation views        | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-20 | Continuous repository synchronization             | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-21 | Execution-readiness and authorization engine      | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-22 | Agent execution context compiler                  | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-23 | Execution orchestrator, queue and locking         | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-24 | Claude Code integration                           | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-25 | Codex integration                                 | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-26 | Execution monitoring and lifecycle controls       | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-27 | PR, CI and implementation evidence reconciliation | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |
| WS-28 | End-to-end execution security and verification    | Blocked        | Awaiting package authorization and applicable dependencies                                                                                                        |

## WS-01 implementation evidence

- PR #27: source normalization; main CI 49050833985 passed.
- PR #29: read-only identity audit and snapshot decoder; CI 49052895644 passed; merge 88b0032b4aa02a147fbb0d458e6de1a610d8f3a4.
- PR #31: structured task dependencies and stale snapshot suppression; CI 49054763348 passed; merge 32a153cb77677497d14b2dd25bc2a35001b97c55. Prettier, lint, unit, UI, dashboard build and dashboard E2E passed; product runtime stages intentionally skipped.
- WS-T-01-01 through WS-T-01-04 and WS-T-ID-01 have normalization regression coverage. UI coverage exercises provenance, conditional relationships, VERIFY flags and invalid or stale snapshots. The owner accepted the technical evidence against the approved manifest on 2026-12-13.
- The three outstanding live account checks moved to the Workspace activation gate. ADR-023 approval and independent security review remain deferred per execution disposition.

- PR #35 consolidates source validation, original-field and queue inspection, decision reference coverage and regression tests. Final head 46d508147bd032b7628e83c2f99abbd2fbdeaa60 passed CI run 49056464366; merge ba0edf26323d286e35b9f7ccd2085202f3c90bcf. Technical WS-01 criteria passed; WS-00 was subsequently accepted in PR #38.

## Joint WS-00 and WS-01 acceptance disposition

- WS-AC-00-01: owner accepted the bounded C4 assessment for WS-00. No future physical contracts are currently approved. Assess each contract in the package that introduces it.
- WS-AC-00-02: separate internal release recorded.
- WS-AC-00-03 and WS-AC-00-04: deferred, not passed.
- WS-AC-00-05: live staging connectivity, Free plan, GitHub repository access and deployment environment policies verified; live owner binding, unattended agent entitlement and credential isolation, and backup and recovery verification are deferred to the Workspace activation gate.
- WS-AC-00-06: owner approved formal manifest and CI enforcement on 2026-12-13; registration merged in PR #36 after [CI 49073284158](https://github.com/chiriacsergiucs-v2/RitM/actions/runs/49073284158) passed.
- WS-AC-01, WS-AC-01-01 through WS-AC-01-04, WS-AC-ID-01: technical evidence in PRs #27, #29, #31 and #35; final dashboard CI passed. WS-00 is accepted. The owner formally accepted WS-01 on 2026-12-13.
