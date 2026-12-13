# Workspace execution ledger (proposed)

Separate internal release, not the frozen product ledger. Execution is governed by the owner disposition in `execution-disposition.md`. Done requires accepted criteria, exact evidence, and applicable review/merge gates.

| ID    | Item                                              | Status         | Evidence / blocker                                                                                                          |
| ----- | ------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| WS-00 | Architecture approval and impact assessment       | Partially done | Validator merged (PR #24, run 49035106596); ADR-023 approval and security review deferred; account verification outstanding |
| WS-01 | Source normalization and stable identities        | Partially done | PRs #27, #29, #31 merged; source, UI and dashboard regression evidence recorded below; formal acceptance outstanding        |
| WS-02 | Owner authentication and authorization            | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-03 | Planning schema and command contracts             | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-04 | Planning repository and synchronization           | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-05 | Legacy decision migration                         | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-06 | Workspace shell and responsive navigation         | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-07 | Unified issue list and epic hierarchy             | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-08 | Search, filtering and sorting                     | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-09 | Contextual detail and traceability                | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-10 | Decision inbox and synchronized editing           | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-11 | Business priorities and planning notes            | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-12 | Milestones, dependencies and readiness            | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-13 | Revision-pinned decision export                   | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-14 | MVP integration and release verification          | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-15 | Saved views and synchronized preferences          | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-16 | Bulk planning operations                          | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-17 | Readiness board and dependency explorer           | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-18 | Validated execution evidence mapping              | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-19 | Verified progress and implementation views        | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-20 | Continuous repository synchronization             | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-21 | Execution-readiness and authorization engine      | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-22 | Agent execution context compiler                  | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-23 | Execution orchestrator, queue and locking         | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-24 | Claude Code integration                           | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-25 | Codex integration                                 | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-26 | Execution monitoring and lifecycle controls       | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-27 | PR, CI and implementation evidence reconciliation | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |
| WS-28 | End-to-end execution security and verification    | Blocked        | Awaiting WS-00 architecture approval and package authorization                                                              |

## WS-01 implementation evidence

- PR #27: source normalization; main CI 49050833985 passed.
- PR #29: read-only identity audit and snapshot decoder; CI 49052895644 passed; merge 88b0032b4aa02a147fbb0d458e6de1a610d8f3a4.
- PR #31: structured task dependencies and stale snapshot suppression; CI 49054763348 passed; merge 32a153cb77677497d14b2dd25bc2a35001b97c55. Prettier, lint, unit, UI, dashboard build and dashboard E2E passed; product runtime stages intentionally skipped.
- WS-T-01-01 through WS-T-01-04 and WS-T-ID-01 have normalization regression coverage. UI coverage exercises provenance, conditional relationships, VERIFY flags and invalid or stale snapshots. Full acceptance against an approved manifest remains outstanding; no Done claim or downstream dependency clearance.
- WS-00 account/environment verification remains outstanding. ADR-023 approval and independent security review remain deferred per execution disposition.

- PR #35 consolidates source validation, original-field and queue inspection, decision reference coverage and regression tests. Acceptance evidence requires successful CI on the final revision; the package remains partially done.
