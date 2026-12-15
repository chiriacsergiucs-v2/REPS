# FLOW 07 — Implementation roadmap

> **Frozen on 2026-12-15 (owner decision).** The planning store in `planning/` is canonical; this file is kept unchanged as the source of its migrated records. Do not edit it: change `planning/` instead.

- Stage: RUN FLOW 07, run 2026-12-09. The packages, their order and their sizes come from `work-packages.json`
  (75 packages, 149 dependency edges). The dependency graph and the critical path below are generated from
  that file by a script run in this session; when the JSON changes they are regenerated, never edited by hand.
- No dates and no durations. Sizes are relative (§6). The roadmap orders work; it does not commit to a calendar.
- Eligibility is not approval (APF line 14): Phase 2 and later run only for the features the owner selects at Gate E
  (WP-005). Packages of features the owner does not select are marked out of scope there and skipped.
- **Revision 2026-12-09 (FLOW 09).** Regenerated after the FLOW 09 corrections: WP-050 and WP-060 split (WP-058, WP-063,
  WP-064; RV4-017); new WP-029 PWA (RV4-007), WP-059 trainer read path for F-090 (RV1-001, RV4-004), WP-065 conditional
  consent capture (RV4-013) and WP-087 pre-migration dump (RV4-002); staging re-based as a walking skeleton and moved to
  Phase 4 (RV4-009); owner actions OA-01..OA-16 listed in §8 (OA-01..OA-09 defined in `environments-and-operations.md` §11, OA-10..OA-16 here) and used as blockers (RV4-010); the unrendered template placeholder
  left in §6.1 by the generator is fixed (RV5-008, RV4-019). Details: `docs/flow-09/corrections-B.md`.

## 1. Phases

| Phase | Name | Packages | Sizes | Entry | Exit |
| --- | --- | --- | --- | --- | --- |
| 0 | Discovery and decision closure | WP-001, WP-002, WP-003, WP-004, WP-005 | S 2, M 3, L 0 | Now; no dependency | WP-004 list handed to FLOW 09; Gate E passed (WP-005). WP-001, WP-002 and WP-003 close when the owner answers and do not hold the phase |
| 1 | Repository foundation | WP-010, WP-011, WP-012, WP-013, WP-014 | S 2, M 3, L 0 | Now, as process artifacts (D-701) | `verify` runs green on `main` with S0 and the docs checks; agent instructions kept short (D-713 replaced the D-704 numeric cap); ledgers in place |
| 2 | Architectural foundation | WP-020, WP-021, WP-022, WP-023, WP-024, WP-025, WP-026, WP-027, WP-028, WP-029 | S 1, M 7, L 2 | Gate E passed; Phase 1 done | Shell, design system, EN-1..EN-7, backend local stack, platform commands, sign-in, consent core and measurement merged with their tests green |
| 3 | Vertical feature delivery | WP-031, WP-032, WP-033, WP-034, WP-035, WP-036, WP-040, WP-041, WP-042, WP-043, WP-044, WP-045, WP-046, WP-047, WP-048, WP-050, WP-058, WP-059, WP-051, WP-052, WP-053, WP-055, WP-056, WP-057, WP-060, WP-061, WP-062, WP-063, WP-064, WP-065 | S 14, M 13, L 3 | The Phase 2 packages each feature needs | Every selected feature's ACs and UIACs proven by its tests |
| 4 | Integration and hardening | WP-070, WP-071, WP-072, WP-073, WP-075, WP-077, WP-080 | S 4, M 1, L 2 | The features each package crosses; for WP-080 the platform packages, OD-1, OD-3 and OA-01, OA-02, OA-03, OA-10 | Authorization sweep, security, accessibility, performance and failure-behaviour tests green; staging deploys the `main` tip |
| 5 | Release preparation | WP-081, WP-082, WP-083, WP-084, WP-085, WP-086, WP-087 | S 4, M 3, L 0 | Staging running (WP-080); the hardening packages merged; the owner actions of §8 for each package | Gate F: release checklist complete with run ids (WP-084) |
| 6 | Production deployment | WP-090, WP-092 | S 0, M 2, L 0 | Gate F; OD-1..OD-4 decided; the `production` environment protected | Production smoke green; pilot readiness evidence recorded |

## 2. Development lifecycle

The 20 steps of `operating-model.md` §3.

```mermaid
flowchart TD
  S1[1 Requirement selection] --> S2[2 Context gathering] --> S3[3 Validation] --> S4[4 Dependency inspection]
  S4 --> S5[5 Plan] --> S6[6 Acceptance criteria] --> S7[7 Implementation] --> S8[8 Targeted tests]
  S8 --> S9[9 Integration with main] --> S10[10 Browser and platform validation] --> S11[11 Self-review]
  S11 --> S13[13 Regression in CI] --> S14[14 Docs synchronization]
  S14 --> S15[15 Pull request] --> S16[16 CI verify]
  S15 --> S12[12 Independent review, parallel with CI, D-720]
  S16 -->|red| S7
  S12 -->|blocking finding| S7
  S16 -->|green| M{Merge rule of operating-model 4.3}
  S12 -->|no open blocking finding| M
  M -->|process artifact or in-scope package without stop condition| S17[17 Squash merge]
  M -->|stop condition, ADR or QG-25 area| H[Owner or human review] --> S17
  S17 --> R{Release requested?}
  R -->|no| S1
  R -->|yes| S18[18 Release preparation] --> S19[19 Deploy: staging, then owner approval, then production] --> S20[20 Production smoke]
  S20 -->|fail| RB[Rollback per environments-and-operations 8]
  X3[Stop condition at any step] -.-> STOP[Stop and report PARTIAL]
```

## 3. CI/CD

Stages and the gates they enforce are defined in `test-matrix.md` › CI stages and `quality-gates.md`; this is the flow.

```mermaid
flowchart LR
  PR[Pull request or push to main] --> F{Docs-only change? tested path matcher}
  F -->|yes| S0d[S0 static and docs checks]
  F -->|no| S0[S0 static: install, lint, format, typecheck, docs checks]
  S0 --> S1[S1 unit]
  S0 --> S2[S2 ui jsdom find-it]
  S0 --> S3[S3 sql on the local backend stack]
  S0 --> S4[S4 build, secret and origin scan, bundle composition]
  S4 --> S5[S5 Playwright smoke on the production build]
  S0d --> V
  S1 --> V[verify: the single required check, QG-01]
  S2 --> V
  S3 --> V
  S5 --> V
  V -->|green on pull request| MR[Squash merge per operating-model 4.3]
  V -->|green on main tip| CD[Deploy workflow, S6 onwards]
```

## 4. Deployment

From `environments-and-operations.md` §3 and ADR-019.

```mermaid
flowchart LR
  CI[CI green on the main tip] --> SM[Staging migrations]
  SM --> SC[Staging client of the same sha]
  SC --> SK[S6 staging checks]
  SK --> AP{Owner approves in the production environment}
  AP -->|no| HOLD[Stays on staging]
  AP -->|yes| DUMP[Pre-migration dump]
  DUMP --> PM[Production migrations, forward only]
  PM --> PC[Production client of the same sha]
  PC --> SMK[S7 production smoke]
  SMK -->|fail| RB[Rollback: previous client sha; schema forward fix; restore if data damaged]
  SMK -->|pass| DONE[Live, evidence recorded per QG-19]
```

## 5. Work-package dependency graph

Generated from `work-packages.json`. Thick borders mark the critical path; dashed borders mark packages with a direct
blocker (`blockedBy`).

```mermaid
flowchart LR
  subgraph P0["Phase 0: Discovery and decision closure"]
    WP001["WP-001 Owner decisions OD-1..OD-5 (M)"]
    WP002["WP-002 Owner and pilot product open items (S)"]
    WP003["WP-003 Team security parameters (S)"]
    WP004["WP-004 Reconciliation list for FLOW 09 (M)"]
    WP005["WP-005 Gate E: scope approval and freeze (M)"]
  end
  subgraph P1["Phase 1: Repository foundation"]
    WP010["WP-010 Agent instructions and skills (M)"]
    WP011["WP-011 Toolchain (M)"]
    WP012["WP-012 CI with the single verify check (M)"]
    WP013["WP-013 Documentation and id integrity checks (S)"]
    WP014["WP-014 Ledgers and ADR process (S)"]
  end
  subgraph P2["Phase 2: Architectural foundation"]
    WP020["WP-020 Shared kernel, i18n, configuration (M)"]
    WP021["WP-021 Design system and shared components (L)"]
    WP022["WP-022 App shell, feature registry, test harnesses (M)"]
    WP023["WP-023 Architecture enforcement EN-1..EN-7 (M)"]
    WP024["WP-024 Backend foundation on the local stack (L)"]
    WP025["WP-025 Platform commands and device store (M)"]
    WP026["WP-026 Accounts and sign-in (M)"]
    WP027["WP-027 Consent core and access predicate (M)"]
    WP028["WP-028 Pilot measurement foundation (M)"]
    WP029["WP-029 PWA manifest, service worker and update policy (S)"]
  end
  subgraph P3["Phase 3: Vertical feature delivery"]
    WP031["WP-031 Food journal entry model (M)"]
    WP032["WP-032 Manual label entry (M)"]
    WP033["WP-033 Food day view and totals (M)"]
    WP034["WP-034 Copy a previous entry (S)"]
    WP035["WP-035 Direct energy entry (S)"]
    WP036["WP-036 Trainer read of a client food day (S)"]
    WP040["WP-040 Exercise library (S)"]
    WP041["WP-041 Workout session, sets and idempotent finish (L)"]
    WP042["WP-042 Set logging, resume last set, history (L)"]
    WP043["WP-043 Workout draft recovery (M)"]
    WP044["WP-044 Completed workout calendar (S)"]
    WP045["WP-045 Journal today composition (S)"]
    WP046["WP-046 Rest timer (S)"]
    WP047["WP-047 Plate breakdown (M)"]
    WP048["WP-048 Personal exercise reminder (S)"]
    WP050["WP-050 Invitation create and preview (M)"]
    WP058["WP-058 Invitation acceptance and connection (M)"]
    WP059["WP-059 Trainer reads an authorized client journal (M)"]
    WP051["WP-051 Sharing and revocation (M)"]
    WP052["WP-052 Pending invitations (S)"]
    WP053["WP-053 Invitation expiry (blocked) (S)"]
    WP055["WP-055 Trainer session notes (L)"]
    WP056["WP-056 Preparation note (S)"]
    WP057["WP-057 Client comments (M)"]
    WP060["WP-060 CSV import: file, format, columns, links (M)"]
    WP061["WP-061 Workout CSV export (S)"]
    WP062["WP-062 Export format finalization (blocked) (S)"]
    WP063["WP-063 CSV import: preview and duplicates (S)"]
    WP064["WP-064 CSV import: commit and result (M)"]
    WP065["WP-065 Explicit consent capture (conditional, OD-5) (M)"]
  end
  subgraph P4["Phase 4: Integration and hardening"]
    WP070["WP-070 Authorization completeness sweep (S)"]
    WP071["WP-071 Security hardening (M)"]
    WP072["WP-072 Accessibility, responsive and theme hardening (L)"]
    WP073["WP-073 Performance checks (S)"]
    WP075["WP-075 Event-write failure behaviour (S)"]
    WP077["WP-077 Auth security parameters applied (S)"]
    WP080["WP-080 Staging walking skeleton and deploy pipeline (L)"]
  end
  subgraph P5["Phase 5: Release preparation"]
    WP081["WP-081 Real email delivery (S)"]
    WP082["WP-082 Rollback rehearsals (M)"]
    WP083["WP-083 Privacy and legal implementation (M)"]
    WP084["WP-084 Release candidate and Gate F (M)"]
    WP085["WP-085 Device checks (S)"]
    WP086["WP-086 Backup restore rehearsal (S)"]
    WP087["WP-087 Pre-migration dump (S)"]
  end
  subgraph P6["Phase 6: Production deployment"]
    WP090["WP-090 Production deployment and smoke (M)"]
    WP092["WP-092 Pilot readiness and measurement evidence (M)"]
  end
  WP004 --> WP005
  WP011 --> WP010
  WP012 --> WP010
  WP013 --> WP010
  WP014 --> WP010
  WP011 --> WP012
  WP013 --> WP012
  WP013 --> WP014
  WP005 --> WP020
  WP010 --> WP020
  WP011 --> WP020
  WP012 --> WP020
  WP020 --> WP021
  WP020 --> WP022
  WP021 --> WP022
  WP020 --> WP023
  WP005 --> WP024
  WP010 --> WP024
  WP012 --> WP024
  WP020 --> WP025
  WP024 --> WP025
  WP022 --> WP026
  WP025 --> WP026
  WP024 --> WP027
  WP020 --> WP027
  WP024 --> WP028
  WP022 --> WP029
  WP023 --> WP031
  WP026 --> WP031
  WP027 --> WP031
  WP028 --> WP031
  WP003 --> WP031
  WP031 --> WP032
  WP032 --> WP033
  WP033 --> WP034
  WP033 --> WP035
  WP033 --> WP036
  WP059 --> WP036
  WP023 --> WP040
  WP026 --> WP040
  WP027 --> WP040
  WP028 --> WP040
  WP040 --> WP041
  WP025 --> WP041
  WP041 --> WP042
  WP042 --> WP043
  WP042 --> WP044
  WP033 --> WP045
  WP043 --> WP045
  WP042 --> WP046
  WP041 --> WP047
  WP042 --> WP048
  WP003 --> WP048
  WP003 --> WP050
  WP023 --> WP050
  WP026 --> WP050
  WP027 --> WP050
  WP028 --> WP050
  WP050 --> WP058
  WP058 --> WP059
  WP051 --> WP059
  WP042 --> WP059
  WP023 --> WP059
  WP058 --> WP051
  WP050 --> WP052
  WP052 --> WP053
  WP059 --> WP055
  WP059 --> WP056
  WP059 --> WP057
  WP042 --> WP060
  WP042 --> WP061
  WP061 --> WP062
  WP060 --> WP063
  WP063 --> WP064
  WP026 --> WP065
  WP033 --> WP070
  WP036 --> WP070
  WP042 --> WP070
  WP055 --> WP070
  WP057 --> WP070
  WP059 --> WP070
  WP045 --> WP071
  WP055 --> WP071
  WP056 --> WP071
  WP057 --> WP071
  WP064 --> WP071
  WP061 --> WP071
  WP035 --> WP071
  WP034 --> WP071
  WP044 --> WP071
  WP046 --> WP071
  WP047 --> WP071
  WP048 --> WP071
  WP052 --> WP071
  WP058 --> WP071
  WP059 --> WP071
  WP071 --> WP072
  WP033 --> WP073
  WP042 --> WP073
  WP055 --> WP073
  WP004 --> WP075
  WP028 --> WP075
  WP026 --> WP077
  WP003 --> WP077
  WP022 --> WP080
  WP024 --> WP080
  WP026 --> WP080
  WP029 --> WP080
  WP080 --> WP081
  WP026 --> WP081
  WP080 --> WP082
  WP026 --> WP083
  WP003 --> WP083
  WP071 --> WP084
  WP072 --> WP084
  WP073 --> WP084
  WP075 --> WP084
  WP077 --> WP084
  WP080 --> WP084
  WP081 --> WP084
  WP082 --> WP084
  WP083 --> WP084
  WP085 --> WP084
  WP086 --> WP084
  WP053 --> WP084
  WP062 --> WP084
  WP070 --> WP084
  WP087 --> WP084
  WP065 --> WP084
  WP043 --> WP085
  WP072 --> WP085
  WP029 --> WP085
  WP080 --> WP086
  WP087 --> WP086
  WP080 --> WP087
  WP084 --> WP090
  WP090 --> WP092
  WP083 --> WP092
  WP062 --> WP092
  classDef blocked stroke-dasharray: 5 5,stroke-width:2px
  classDef critical stroke-width:4px
  class WP001,WP002,WP005,WP053,WP062,WP065,WP080,WP081,WP083,WP084,WP085,WP086,WP087,WP090,WP092 blocked
  class WP011,WP012,WP010,WP020,WP021,WP022,WP026,WP040,WP041,WP042,WP059,WP055,WP071,WP072,WP085,WP084,WP090,WP092 critical
```

## 6. Critical path and parallel streams

### 6.1 Critical path

Weighted by size (S = 1, M = 2, L = 3), the longest chain has weight 39 over 18 packages:

WP-011 (M) → WP-012 (M) → WP-010 (M) → WP-020 (M) → WP-021 (L) → WP-022 (M) → WP-026 (M) → WP-040 (S) → WP-041 (L) → WP-042 (L) → WP-059 (M) → WP-055 (L) → WP-071 (M) → WP-072 (L) → WP-085 (S) → WP-084 (M) → WP-090 (M) → WP-092 (M)

Joins outside the team's control: Gate E (WP-005, the owner's scope selection) before WP-020; the owner decisions and
owner actions of §8 before WP-080, WP-081, WP-084, WP-086, WP-087 and WP-090. Phase 1 starts before Gate E (D-701), so the team's own work reaches WP-020 while the owner
decides. WP-084 also waits for WP-053 (OPEN-305) and WP-062 (OPEN-312); if those items are still open at release
preparation, the owner either answers them or removes those packages from the release through a scope change
(`change-management.md` §6), so that a blocked package never holds the release silently.

No package is blocked, directly or through a dependency, by OD-1..OD-5 (all decided, D-491); 64 of 72 are
free of any owner input (no OD-n, OPEN item, GAP-004 or OA-n, directly or inherited), computed from `blockedBy` and `dependsOn` on 2026-12-15.

### 6.2 Parallel streams

After the shared foundations (WP-023, WP-026, WP-027, WP-028) merge, five streams run side by side; WP-029 (PWA) and
WP-080 (staging) follow the platform packages. Each package is one
branch and one pull request (D-708), so streams only meet at the packages listed as joins.

| Stream | Packages | Joins |
| --- | --- | --- |
| Food | WP-031 → WP-032 → WP-033 → WP-034, WP-035; WP-036 | WP-036 needs WP-059; WP-045 needs WP-033 and WP-043 |
| Strength | WP-040 → WP-041 → WP-042 → WP-043, WP-044, WP-046, WP-048; WP-047 after WP-041 | WP-059, WP-060 and WP-061 need WP-042 |
| Consent and coaching | WP-050 → WP-058 → WP-051 → WP-059 → WP-055, WP-056, WP-057; WP-050 → WP-052 → WP-053; WP-065 (if OD-5 requires it) | WP-059 needs WP-042 |
| Transfer | WP-060 → WP-063 → WP-064; WP-061 → WP-062 | Start after WP-042 |
| Operations and owner | WP-001, WP-002, WP-003, WP-004 (any time); WP-075, WP-077; WP-080 once the platform packages merge and OD-1, OD-3, OA-01, OA-02, OA-03 and OA-10 are done | WP-084 gathers every stream |

Phase 1 itself has two parallel starts (WP-011 and WP-013); Phase 2 runs WP-021/WP-022, WP-023 and WP-024/WP-025 side
by side after WP-020.

## 7. Estimation

- Sizes are relative to each other, never to hours, days or a calendar. They exist to find the critical path and to
  split large packages before they start.
- **S**: one concern in one domain, at most one screen or one migration, a handful of tests; no new contract.
- **M**: one feature slice or one platform concern across model, data and UI, or one CI or operations capability;
  several tests at two levels.
- **L**: several screens or a new cross-domain contract, an idempotency or concurrency property, or a whole platform
  layer (design system, backend foundation); tests at three or more levels. An L package that grows during the plan is
  split before implementation, never during it.
- Each package's `justification` field in `work-packages.json` gives the reason for its size. A size changes only
  through `change-management.md` (class C1), and the graph is regenerated.

## 8. Owner actions

Owner **actions** are things only the owner can do (accounts, credentials, spending, approvals); they are not decisions
(OD-n) and an agent never does them (WP-001 boundaries). Each is a `blockedBy` entry in `work-packages.json` (D-709,
RV4-010); the _Blocks_ columns are generated from that file. One registry, two homes: OA-01..OA-09 are defined in
`environments-and-operations.md` §11 (FLOW 06, operations), and this section adds OA-10..OA-17 for the repository,
review, legal approval, device and pilot actions that the operations file does not hold; nothing is defined twice.

| OA | Action | Defined in | Blocks directly | Inherited by | Finding |
| --- | --- | --- | --- | --- | --- |
| OA-01 | Create the provider projects `staging` and `production` in the chosen region and plan (after OD-1) | `environments-and-operations.md` §11 | WP-080, WP-090 | WP-081, WP-082, WP-084, WP-086, WP-087, WP-092 | RV4-010 |
| OA-02 | Store the staging and production database secrets and public settings in the GitHub environments | `environments-and-operations.md` §11 | WP-080, WP-090 | WP-081, WP-082, WP-084, WP-086, WP-087, WP-092 | RV4-010 |
| OA-03 | Create the GitHub environments `staging` and `production`, with the owner as required reviewer on `production` where the plan offers it (else the D-711 substitute) | `environments-and-operations.md` §11 | WP-080, WP-090 | WP-081, WP-082, WP-084, WP-086, WP-087, WP-092 | RV4-010, RV4-028 |
| OA-04 | Enable GitHub Pages or the ADR-018 alternative (after OD-3) | `environments-and-operations.md` §11 | WP-090 | WP-092 | RV4-001, RV4-010 |
| OA-05 | Buy and configure the domain and DNS, if a custom domain is chosen; blocks no package until OD-3 chooses one | `environments-and-operations.md` §11 | — | — | RV4-010 |
| OA-06 | Open the email-provider account, authenticate the sending domain, enter the SMTP credentials (after OD-2) | `environments-and-operations.md` §11 | WP-081 | WP-084, WP-090, WP-092 | RV4-010 |
| OA-07 | Run the pre-migration dump runbook before each production migration (storage chosen in OD-4); built and rehearsed by WP-087 | `environments-and-operations.md` §11 | WP-090 | WP-092 | RV4-002 |
| OA-08 | Create a test mailbox per environment for the smoke accounts and store its read credential as an environment secret | `environments-and-operations.md` §11 | WP-081, WP-090 | WP-084, WP-092 | RV4-003 |
| OA-09 | Buy the backup plan chosen in OD-4, and staging backups if chosen | `environments-and-operations.md` §11 | WP-086, WP-090 | WP-084, WP-092 | RV4-010, RV4-015 |
| OA-10 | Confirm the GitHub plan and visibility of the repository, which decide Pages, environment and branch protection and Actions minutes | this section | WP-080 | WP-081, WP-082, WP-084, WP-086, WP-087, WP-090, WP-092 | RV4-010, RV4-032 |
| OA-11 | Protect `main` with `verify` required, squash merges only, branches deleted after merge, auto-merge if wanted, MFA on the GitHub account; or accept the D-712 fallback | this section | WP-084 | WP-090, WP-092 | RV4-032, RISK-010 |
| OA-12 | Act as approver for the merges that need the owner (D-710) | this section | — | — | RV4-011 |
| OA-13 | Approve the Romanian privacy notice and the record of processing (LEG-04, LEG-16), and the consent texts if WP-065 is built (consent texts approved 2026-12-15, D-502; the privacy notice and the record of processing stay open) | this section | WP-083 | WP-084, WP-090, WP-092 | RV4-010 |
| OA-14 | Provide one Android phone and one iPhone, or testers, for the device checks and sign the records | this section | WP-085 | WP-084, WP-090, WP-092 | RV4-010 |
| OA-15 | Approve the production deploy and decide any rollback that needs a forward-fix migration | this section | WP-090 | WP-092 | RV4-010 |
| OA-16 | Freeze the roster, set the pilot zone and kickoff, assign the two observers | this section | WP-092 | — | RV4-025 |
| OA-17 | Supply the controller's legal name, fiscal code (CUI) and Trade Register number (Nr. Reg. Com.) once the company is registered, and fill the Gate F checklist row (ADR-027, D-491) | this section | WP-090, WP-092 | — | ADR-027 |
| OA-18 | Activate the plan dashboard's "Aprobă și creează WP" (WS-24, PR #147): set the function secrets `GITHUB_DISPATCH_TOKEN` (fine-grained, this repository, Actions write only) and `WORKSPACE_ALLOWED_ORIGIN` on the Workspace backend, the repository secret `CLAUDE_CODE_OAUTH_TOKEN`, and the repository variables `VITE_WORKSPACE_API_URL` and `VITE_WORKSPACE_PUBLISHABLE_KEY`, then rebuild Pages; names only, values never in the repository (G-149) | this section | — | — | ADR-023, G-149 |

OA-12 blocks no package: it is the review queue for merges that hit a stop condition, an ADR, an authentication or
authorization model change or a non-additive migration (D-710, about the 26 packages that touch `supabase/` or
`src/platform/backend`, of which only those kinds need it).

