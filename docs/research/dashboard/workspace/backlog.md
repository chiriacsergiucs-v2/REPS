# Workspace execution ledger (proposed)

Separate internal release, not the frozen product ledger. Execution is governed by the owner disposition in `execution-disposition.md`. Done requires accepted criteria, exact evidence, and applicable review/merge gates.

| ID    | Item                                              | Status         | Evidence / blocker                                                                                                                    |
| ----- | ------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| WS-00 | Architecture approval and impact assessment       | Partially done | Validator merged (PR #24, run 49035106596); ADR-023 approval and security review deferred; live account checks deferred to activation |
| WS-01 | Source normalization and stable identities        | Partially done | PRs #27, #29, #31 merged; source, UI and dashboard regression evidence recorded below; formal acceptance outstanding                  |
| WS-02 | Owner authentication and authorization            | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-03 | Planning schema and command contracts             | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-04 | Planning repository and synchronization           | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-05 | Legacy decision migration                         | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-06 | Workspace shell and responsive navigation         | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-07 | Unified issue list and epic hierarchy             | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-08 | Search, filtering and sorting                     | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-09 | Contextual detail and traceability                | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-10 | Decision inbox and synchronized editing           | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-11 | Business priorities and planning notes            | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-12 | Milestones, dependencies and readiness            | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-13 | Revision-pinned decision export                   | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-14 | MVP integration and release verification          | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-15 | Saved views and synchronized preferences          | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-16 | Bulk planning operations                          | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-17 | Readiness board and dependency explorer           | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-18 | Validated execution evidence mapping              | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-19 | Verified progress and implementation views        | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-20 | Continuous repository synchronization             | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-21 | Execution-readiness and authorization engine      | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-22 | Agent execution context compiler                  | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-23 | Execution orchestrator, queue and locking         | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-24 | Claude Code integration                           | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-25 | Codex integration                                 | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-26 | Execution monitoring and lifecycle controls       | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-27 | PR, CI and implementation evidence reconciliation | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |
| WS-28 | End-to-end execution security and verification    | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                                        |

## WS-01 implementation evidence

- PR #27: source normalization; main CI 49050833985 passed.
- PR #29: read-only identity audit and snapshot decoder; CI 49052895644 passed; merge 88b0032b4aa02a147fbb0d458e6de1a610d8f3a4.
- PR #31: structured task dependencies and stale snapshot suppression; CI 49054763348 passed; merge 32a153cb77677497d14b2dd25bc2a35001b97c55. Prettier, lint, unit, UI, dashboard build and dashboard E2E passed; product runtime stages intentionally skipped.
- WS-T-01-01 through WS-T-01-04 and WS-T-ID-01 have normalization regression coverage. UI coverage exercises provenance, conditional relationships, VERIFY flags and invalid or stale snapshots. Full acceptance against an approved manifest remains outstanding; no Done claim or downstream dependency clearance.
- The three outstanding live account checks moved to the Workspace activation gate. ADR-023 approval and independent security review remain deferred per execution disposition.

- PR #35 consolidates source validation, original-field and queue inspection, decision reference coverage and regression tests. Final head 46d508147bd032b7628e83c2f99abbd2fbdeaa60 passed CI run 49056464366; merge ba0edf26323d286e35b9f7ccd2085202f3c90bcf. Technical WS-01 criteria passed; WS-00 dependency remains incomplete.

## Joint WS-00 and WS-01 acceptance disposition

- WS-AC-00-01: bounded C4 assessment exists; full impact coverage remains open.
- WS-AC-00-02: separate internal release recorded.
- WS-AC-00-03 and WS-AC-00-04: deferred, not passed.
- WS-AC-00-05: live staging connectivity, Free plan, GitHub repository access and deployment environment policies verified; live owner binding, unattended agent entitlement and credential isolation, and backup and recovery verification are deferred to the Workspace activation gate.
- WS-AC-00-06: owner approved formal manifest and CI enforcement on 2026-12-13; registration merged in PR #36 after [CI 49073284158](https://github.com/chiriacsergiucs-v2/RitM/actions/runs/49073284158) passed.
- WS-AC-01, WS-AC-01-01 through WS-AC-01-04, WS-AC-ID-01: technical evidence in PRs #27, #29, #31 and #35; final dashboard CI passed. Formal Done remains blocked by WS-00 dependency.
