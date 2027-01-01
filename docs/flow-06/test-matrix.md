# FLOW 06 — Test matrix (requirement-to-test traceability)

- Stage: RUN FLOW 06, run 2026-12-08. Generated from a test list by a script run in this session, then checked
  (`stage-report.md` › Validation evidence). Requirement ids come from FLOW 03: acceptance criteria in
  `docs/flow-03/functional-specs.md`, rules `BR-###` and test vectors `TV-###` in `docs/flow-03/business-rules.md`.
  Threats `TH-###` are in `threat-model.md`, gates `QG-##` in `quality-gates.md`, legal items `LEG-##` in
  `legal-and-privacy.md`.
- Screen, component and contract names are not used: FLOW 05 (UI) and FLOW 04b (contracts) were written in parallel. A
  UI test names the acceptance criterion whose screen it exercises; FLOW 09 maps each to a screen id. Tests are
  specified, not written: no test file exists yet (FLOW 11-13 build them).
- **Revision 2026-12-25 (audit P4-32):** "no test file exists yet" above was true on 2026-12-08. Test files exist now
  (`tests/`, `supabase/tests/`, `e2e/`).
- Tools follow ADR-017: Vitest (node project for unit, invariant, calculation, contract and architecture tests; jsdom
  project for component, find-it, theme and accessibility-in-jsdom tests), SQL tests against the provider's local stack
  in CI, Playwright on the production build for end-to-end, recovery, real-browser responsive and accessibility checks.
  An accessibility rules engine for T-191 is a FLOW 11 dependency choice (licence to be checked under QG-08; none is
  named as verified here).
- **Revision 2026-12-09 (FLOW 09, corrections-A):** T-025 reworded to the contract (`stale_revision` with the current
  record, RV2-031); T-043 unblocked with trigger fault injection (RISK-015 closed, D-611 rejected; RV2-005, RV5-004);
  T-183 cites OPEN-404 (RV4-020); T-185 retired and replaced by T-224 (RV2-018); T-211 and T-215 name the mailbox
  access and exclude mailbox failures from rollback (RV4-003); new T-220..T-245 for the FLOW 09 state transitions,
  the 15 new ACs, TV-034..TV-038, BR-048, TH-048 and the FLOW 04 corrections (`docs/flow-04/sql-checks.sql`). The
  Owner column uses `platform` for `src/platform` and `identity` for the domain; both are the identity domain in
  `domains.md` (RV2-031).
- Avoid implementation-detail-only tests: every test asserts an observable behaviour named by an AC, BR, TV, threat or
  gate (response content, stored rows, visible text, role, announced status), never private function calls or
  component internals.

## Test levels

| Level | Meaning in Reps | Tool | Where it runs |
| --- | --- | --- | --- |
| unit | A pure function in a domain `model/` or `src/shared` (ADR-022) | Vitest node | S1 |
| invariant | Seeded property test over generated inputs; prints its seed on failure | Vitest node | S1 |
| calculation | A FLOW 03 formula checked against its test vectors (decimal arithmetic, rounding) | Vitest node | S1 |
| contract | The shape of a command or query response (fields present or absent) as FLOW 04b defines it | Vitest node against SQL, or SQL test | S1, S3 |
| integration | SQL functions, policies and data together on the local backend (integration/SQL authorization) | SQL test runner on the local stack | S3, S6 |
| security | A threat's mitigation (`TH-###`) proven by an attempted attack or a static scan | SQL tests, Vitest, build scans | S0-S5 |
| component | One feature's UI in jsdom with the domain `data/` boundary stubbed | Vitest jsdom, Testing Library | S2 |
| end-to-end | A user journey across screens and the real local backend, production build | Playwright | S5 |
| accessibility | Keyboard, names, announcements, rules-engine scan | Vitest jsdom and Playwright | S2, S5 |
| responsive | Find-it by role and visible text at the phone and desktop widths FLOW 05 sets; reflow | Vitest jsdom, Playwright | S2, S5 |
| theme | Light and dark tokens and rendering | Vitest | S1, S2 |
| persistence | Device storage (IndexedDB) write, read, corruption and upgrade | Vitest jsdom with a fake IndexedDB, Playwright with a real one | S2, S5 |
| migration | Applying and rehearsing forward-only migrations | SQL runner | S3, S6 |
| performance | Query plans and bundle composition; no invented time or size threshold | SQL runner, build scripts | S3, S4 |
| recovery | Interrupted saves, relaunch, restore and rollback rehearsals | Playwright, devices, staging | S5, S6, S8 |
| production smoke | Minimal read-and-write checks on production with synthetic accounts after an approved deploy | Playwright, scripts | S7 |
| pilot measurement | Timed or observed tasks in moderated sessions; evidence, not pass/fail gating | Observer protocol | S9 |

## CI stages

`.github/workflows/ci.yml`: `changes` classifies the diff; `verify` runs S0-S5 as sequential steps, each only when the
diff affects it (owner request 2026-12-28, D-726), except S2, which the `ui` job runs in three shards that `verify`
requires (D-737). A weekly scheduled run and a
manual run check everything; S5 stays paused on the scheduled run (G-124). A merge with exactly the files its pull request's
green run tested is not checked again (D-736). Since 2026-12-30 (owner decision) the docs,
agent-file, id, quarantine, Maestro, native-theme and dashboard checks and the size comparison are not in `verify`: they
run after a merge in `.github/workflows/post-merge.yml`, which blocks neither a merge nor a deploy; the stage rows below
still say what each checks.

| Stage | Name | Trigger | Blocks merge | Notes |
| --- | --- | --- | --- | --- |
| S0 | static | Every pull request and push to `main` | Yes (part of `verify`, QG-01) | install (frozen), then lint, format check, typecheck, secret scan, dependency audit, licence and workflow checks at once (`scripts/ci/static-checks.mjs --gate`) |
| S1 | unit | Same | Yes | Vitest node project: unit, invariant, calculation, architecture. On a trusted diff of source, test, SQL, repository script and documentation files only: the tests that import a changed file plus the tests that read files; otherwise all |
| S2 | ui | Full verification or runtime change (QG-01) | Yes, except QG-01 exemption | Vitest jsdom project: component, find-it, theme, persistence with fake IndexedDB; narrowed to affected tests as S1 |
| S3 | sql | Full verification or isolated product-domain change, and a changed path that reaches `supabase/`, the integration tests or their imports (QG-01, D-722) | Yes, except QG-01 exemption | Local backend in Docker; integration, security, contract, migration from empty, log scan |
| S4 | build | Full verification or non-documentation PR (QG-01) | Yes, except QG-01 exemption | Product build, secret/CSP/origin scans and bundle report when affected; standalone dashboard build and secret scan when affected; mobile steps (Task 706, ADR-032): `pnpm check:mobile`, `pnpm tokens:check`, the jest-expo tests `pnpm --filter @reps/mobile run test` (Task 715) and the Expo bundle export for iOS and Android when the impact matcher's `--mobile` verdict is true (a path under `apps/mobile`, `packages/*`, the lockfile or root config, or any unknown path); the build steps also check that lightningcss and caniuse-lite are absent from `apps/web/dist` |
| S5 | e2e | Paused in CI until the first production release (owner decision 2026-12-14, G-124); runs for a release pull request or a manual run, otherwise full verification or non-documentation PR (QG-01) | Yes for a release; skipped otherwise while paused (G-124) | Product Playwright with its local backend when affected; standalone dashboard Playwright with its own built artifact and no backend when affected (ADR-017, ER §Q8) |
| S6 | staging | After CI succeeds on the `main` tip and staging deploys | Blocks production approval | Four states on a real project [B:47], migration rehearsal, restore and rollback rehearsals (before the pilot and before releases with migrations) |
| S7 | production smoke | After an owner-approved production deploy | Failure triggers rollback (`environments-and-operations.md` §8) | Synthetic production accounts only |
| S8 | device checks | FLOW 13, on real phones | Blocks Gate F | Draft recovery on iPhone and Android [B:390] |
| S9 | pilot measurement | Moderated sessions during the pilot | Never blocks | Timing evidence for AC-F014-07 companions and AC-F018-07; export usability (AC-F060-04) |

Owner decision, 2026-12-14 (G-124), in this session: "Due to the multitude of changes incoming, pause e2e execution in ci until further notice, keep writing the e2e tests, but not executed as part of the ci, will be mandatory when doing first prod release." S5 tests are still written for every package and run locally with `pnpm test:e2e`; CI runs them only for a release pull request or a manual run, and `verify` requires them for a release. Owner follow-up the same day: the S6 staging browser smoke is paused too for main deploys; a manual rollback still runs it (T-207).

## Fixtures (synthetic only)

| Fixture | Content | Source |
| --- | --- | --- |
| FX-01 | Synthetic accounts: clients C1 and C2, trainers T1 and T2 (a trainer is any account that issued an invitation, D-318; no capability exists, FLOW 09 RV2-018), account N1 connected to nobody. Addresses on a domain reserved for testing; created per test run | [B:38] synthetic accounts |
| FX-02 | Pair states S1a (T1→C1 pending), S1b (T1 accepted with C2 only), S2, S3, S4 of `threat-model.md` §8 | [B:40-45], TV-026 |
| FX-03 | Food vectors TV-001..TV-014, TV-032, TV-033 as entries | `business-rules.md` |
| FX-04 | Workout history: TV-015, TV-016, TV-021, TV-022, TV-023, TV-027, TV-028, TV-029 | `business-rules.md` |
| FX-05 | Plate inputs TV-017..TV-020, TV-030, TV-031 | `business-rules.md` |
| FX-06 | CSV files: day-first with decimal commas; month-first with decimal points; ambiguous dates; unknown and conflicting units; unlinked label "Ramat cu haltera"; a re-import copy; a hostile file (HTML, script text, formula-leading cells, invalid UTF-8, binary bytes) | AC-F023-01..08, `threat-model.md` TH-033 |
| FX-07 | Marker values: unique strings and numbers placed in every free-text and numeric field, used to scan responses, logs and files for leaks | `threat-model.md` §12 |
| FX-08 | Clock and zone set: 2026-12-08 00:15 in Europe/Bucharest (late entry), the duplicated 03:30 on 25 October 2026 in Europe/Bucharest [B:567], a zone change between two zones | [B:645], [B:567] |

Fixtures never contain real personal data (ADR-021). Each test creates the accounts it needs with unique identifiers
(isolation, D4); no test depends on another test's data.

## Mocks and fakes

| Mock | Used for | Rule |
| --- | --- | --- |
| M-clock | Fake timers and a fixed "now" | Every time-dependent test; never wall-clock sleeps |
| M-net | Request interception: drop a response after the server committed, delay, offline | Recovery and requested/confirmed states; in Playwright by route interception, in jsdom at the `data/` boundary |
| M-idb | Fake IndexedDB in jsdom | Real IndexedDB in Playwright tests of the same behaviour (T-075, T-077) so the fake is not the only proof |
| M-backend | Domain `data/` functions stubbed in component tests | Never stub the backend SDK itself; authorization is never mocked: it is tested only in S3/S6/S7 |
| M-mail | The local stack's mail catcher reads sign-in codes | Staging and production use real mailboxes (T-211, T-215) |
| fault injection | A test-only SQL hook that makes an insert fail inside a transaction | Local stack only; never deployed (QG-10 forbids test code in migrations) |

## Determinism and isolation

| Code | Rule |
| --- | --- |
| D1 | Fixed inputs; property tests use a seed printed on failure and replayable by environment variable |
| D2 | Fake clock (M-clock); no real timers |
| D3 | CI runs with a fixed process time zone; zone-dependent tests set the zone explicitly |
| D4 | Fresh synthetic accounts per test; the SQL suite resets the database between files |
| D5 | Browser tests wait on conditions (roles, text, network idle of a named request), never on fixed sleeps |
| observer protocol | Moderated pilot tasks follow the baseline method (two evaluators on a sample [B:726]) |

## Ownership

The owner column names the FLOW 04 domain that owns the behaviour (`domains.md`): identity, consent, food, strength,
coaching, transfer, measurement, platform; `ui` for cross-cutting accessibility, responsive and theme checks; `ops` for
staging and production operations. A domain owner keeps its tests green and updates this matrix in the same pull request
as a behaviour change (QG-09). No person is named: roles are assigned in FLOW 07.

## Failure reporting

- Every test title starts with its `T-###` id, so a CI failure names the test and, through this matrix, the requirement.
- Property tests print the seed and the shrunk counterexample.
- SQL tests print the actor, action, resource and access state on an authorization failure, never row content (QG-05).
- Playwright keeps trace and screenshot artifacts only for failed tests, built from synthetic data; artifacts never
  contain staging or production data (QG-14).
- The `verify` job summary lists failed `T-###` ids (QG-27).

## Regression requirements

- A fixed defect gets a test that failed before the fix, referencing the defect in its title (QG-09).
- A change to a BR or AC updates the mapped tests in the same pull request; this matrix's coverage script must still
  report every AC, BR and TV mapped (QG-24).
- Tests T-010, T-013, T-017, T-018 and T-020 (authorization) can never be skipped or quarantined (QG-13).

## Coverage

| Family | Defined in FLOW 03 | Mapped to ≥ 1 test | Unmapped | Mapped only to blocked tests |
| --- | --- | --- | --- | --- |
| Acceptance criteria (AC) | 201 | 201 / 201 | none | AC-F020-06, AC-F060-04, AC-F067-02 |
| Business rules (BR) | 51 | 51 / 51 | none | none |
| Test vectors (TV) | 41 | 41 / 41 | none | none |

Revision 2026-12-09 (FLOW 09), recounted by script over this file: 325 ids (T-001..T-325), of which T-185 is retired;
324 active: ready 320, blocked 4 (T-159: pilot participants' tools; T-206: OD-4; T-211: OD-2, OA-08; T-215: OD-2, OA-08). T-043
is no longer blocked. Revision 2026-12-19 (plan task PT-001, ADR-025): T-311 and T-312 added for the view `food_day_macro_totals`. Revision 2026-12-14 (WP-053, D-462): T-088 and T-163 are ready (OPEN-305 answered: seven days). Revision 2026-12-14 (WP-062, D-476): T-160 is ready (OPEN-312 base format and formula cells decided; T-159 stays blocked until the pilot check in the participants' tools). Revision 2026-12-14 (owner approval, plan task PT-047, change class C3): T-246 added for AC-F048-05 (Screen Wake Lock). Revision 2026-12-14 (owner decision, G-141, D-475, change class C3): T-220 no longer expects a discard of an unconfirmed finish; it expects the refusal (UI-D21). Revision 2026-12-14 (owner approval, features F-091 and F-092, change class C5): T-247..T-260 added for AC-F091-01..05, AC-F092-01..05 and the ad-free record (D-479). Revision 2026-12-15 (owner approval, features F-093, F-094 and F-095, change class C5): T-261..T-285 added for AC-F093-01..08, AC-F094-01..06 and AC-F095-01..06 (D-482..D-485). Revision 2026-12-15 (owner approval, G-141, D-486, change class C4): T-220 also expects a finish answered `unauthenticated` to open sign-in with the expired-session banner, keeping the frozen draft (SM-3 row 18).
Revision 2026-12-15 (owner decision OD-5 in part, WP-065, change class C3): T-286..T-293 added for AC-F001-05..AC-F001-09 (ADR-028, D-494).
Revision 2026-12-18 (Task 89, PF-034, ADR-030): T-316 and T-317 added for the activity entries tests built under Tasks 84..88 (`supabase/tests/strength_activities.sql`, `tests/domains/strength/activity.test.ts`); they are assigned to Tasks 85 and 86 in `planning/tasks.json`, since the work packages are frozen (D-728).
Revision 2026-12-18 (Task 753, F-098, ADR-033): T-318..T-325 added for AC-F098-01..13, BR-050 and BR-051, assigned to Tasks 755 to 762 in `planning/tasks.json` (D-728).
Revision 2026-12-24 (owner decision, change class C3): T-098 also covers an unanswered share or revoke, which shows "Not yet confirmed", not "Change not applied" (UIAC-SCR033-02).
Revision 2026-12-15 (Task 78, BR-049): T-313..T-315 added for the multi-day repeat (TV-039..TV-041), assigned to Tasks 79 and 80 in `planning/tasks.json`, since the work packages are frozen (D-728).
Revision 2026-12-15 (owner scope change C5, WP-099..WP-101): T-300..T-309 added for AC-F055-01..03, AC-F096-01..07 and AC-F097-01..05 (D-495..D-497).
Revision 2026-12-09 (FLOW 11, WP-003): T-183 is ready, its values set by D-439 and D-440.
Revision 2026-12-15 (WP-083, owner answers D-487, D-488 and D-491): T-189 and T-190 are ready (OD-5 answered for the
legal basis, retention and deletion; the controller's identity is a release value, ADR-027); T-294..T-299 added for the
firm identity from release settings, the privacy notice (SCR-058), About (SCR-059) and the operator export of an access
request. T-190 is the staging rehearsal of the operator procedure (`docs/runbooks/access-request-export.md`) whose
function T-299 proves in S3; T-189 and T-227 run in `supabase/tests/account_deletion.sql`, T-299 in
`supabase/tests/access_export.sql`. The level, kind and stage counts below predate this revision.
By level: integration 73, security 46, component 45, unit 27, calculation 17, production smoke 7, recovery 7,
end-to-end 6, invariant 4, persistence 4, accessibility 4, contract 3, migration 3, pilot measurement 2, responsive 2,
theme 2, performance 2.
By kind (a test can be several): positive 114, negative 134, boundary 44.
By CI stage (a test can run in two): S0 5, S1 50, S2 59, S3 112, S4 4, S5 21, S6 9, S7 8, S8 1, S9 2.

Counts of the 2026-12-08 run, superseded: 219 tests; ready 208, blocked 11; 122 AC, 47 BR, 33 TV.

Blocked tests stay in the matrix with the open item that blocks them; their requirement still counts as mapped but not
as verifiable until the item closes. FLOW 13 reports verified coverage separately from mapped coverage.

## Matrix

### F-001 Accounts and sign-in

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-001 | New account sees an empty journal it owns | integration | P | AC-F001-01, BR-047 | FX-01 | M-mail | D4 | S3 | identity | ready |
| T-002 | Session survives app restarts until expiry | end-to-end | P | AC-F001-02 | FX-01 | M-mail | D4,D5 | S5 | identity | ready |
| T-003 | Account A cannot read a record of account B without a grant | security | N | AC-F001-03, BR-047, BR-023, TH-004 | FX-01,FX-07 | — | D4 | S3 | consent | ready |
| T-004 | Invitation link opened signed out returns to that invitation after sign-in | component | P | AC-F001-04 | FX-01,FX-02 | M-backend | D1 | S2 | identity | ready |
| T-005 | Wrong code and unknown identifier give the same "Sign-in failed" response | security | N | TH-003 | FX-01 | M-mail | D4 | S3 | identity | ready |

### F-002 Pair relationship and grants

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-006 | Acceptance creates relationship and grants from the ticked categories | integration | P | AC-F002-01, BR-027 | FX-01,FX-02 | — | D4 | S3 | consent | ready |
| T-007 | Grant history lists previous and new versions with actor and time | integration | P | AC-F002-02, TH-016 | FX-02 | M-clock | D2,D4 | S3 | consent | ready |
| T-008 | Second acceptance for an accepted pair is rejected; relationship unchanged | integration | N | AC-F002-03 | FX-02 | — | D4 | S3 | consent | ready |
| T-009 | Trainer cannot write a client grant; nothing stored | security | N | AC-F002-04, TH-004 | FX-02 | — | D4 | S3 | consent | ready |

### F-003 Server-side authorization

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-010 | Four access states on workout list, single session, nutrition day and note publication (CI, local backend) | integration | P,N | AC-F003-01, TV-026, BR-023, BR-024, TH-004, TH-005 | FX-01,FX-02,FX-07 | — | D4 | S3 | consent | ready |
| T-011 | Four access states repeated on the staging project with synthetic accounts | integration | P,N | AC-F003-01, TV-026, BR-023, TH-004 | FX-01,FX-02 | — | D4 | S6 | consent | ready |
| T-012 | Four access states on production with synthetic accounts before participant data | production smoke | P,N | AC-F003-01, TV-026, BR-023, TH-004 | FX-01,FX-02 | — | D4 | S7 | ops | ready |
| T-013 | Denied response bodies contain no journal values, names or counts (marker scan) | security | N | AC-F003-02, TH-010 | FX-02,FX-07 | — | D4 | S3 | consent | ready |
| T-014 | Trainer edit or delete of a client set is denied and the set is unchanged | security | N | AC-F003-03, BR-046, TH-008 | FX-02,FX-04 | — | D4 | S3 | consent | ready |
| T-015 | Trainer-facing reads expose no total, average or count over client entries | contract | N | AC-F003-04, BR-025, TH-011 | FX-02 | — | D1 | S3 | consent | ready |
| T-016 | Trainer connected only to client A is denied client B, also with A's pair id passed as a parameter | security | N | AC-F003-05, TH-043, TH-004 | FX-02 | — | D4 | S3 | consent | ready |
| T-017 | RLS is enabled on every exposed table; client roles hold no write grants; cross-domain foreign keys follow allowed edges (EN-8) | security | N | TH-047, TH-006, TH-017, TH-018 | — | — | D1 | S3 | platform | ready |
| T-018 | Direct insert, update and delete on every table by client roles are refused; writes only through functions | security | N | TH-006, BR-019, BR-020 | FX-01 | — | D4 | S3 | platform | ready |
| T-019 | Predicate denies when the relationship or grant row is missing or unreadable | unit | N,B | BR-023 | FX-02 | — | D1 | S3 | consent | ready |
| T-020 | Anonymous (public key only) requests to every journal table and function are denied | security | N | TH-017, BR-023 | — | — | D1 | S3 | platform | ready |

### F-004 Save confirmation

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-021 | Finish with acknowledgement dropped after commit, retried on relaunch: one session, original sets and units | integration | P | AC-F004-01, TV-022, BR-019, TH-013 | FX-04 | M-net | D4 | S3 | platform | ready |
| T-022 | Same scenario in the browser: response aborted after commit, relaunch, automatic retry | recovery | P | AC-F004-01, TV-022 | FX-04 | M-net | D4,D5 | S5 | platform | ready |
| T-023 | Two overlapping calls with the same operation id from two connections: one session | integration | B | AC-F004-02, BR-019, TH-013 | FX-04 | — | D4 | S3 | platform | ready |
| T-024 | Two distinct operation ids with identical sets: two sessions | integration | P | AC-F004-03, TV-022, BR-019 | FX-04 | — | D4 | S3 | platform | ready |
| T-025 | Stale base revision answers `stale_revision` with the current record; newer value stays; the device keeps the attempted change for review (D-344) | integration | N | AC-F004-04, TV-023, BR-020, TH-014 | FX-04 | — | D4 | S3 | platform | ready |
| T-026 | Same operation id with a changed payload is a conflict and stores nothing | integration | N | TV-022, BR-019, TH-013 | FX-04 | — | D4 | S3 | platform | ready |

### F-006 Food entry model

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-027 | Saved manual entry reads back every stored input and unrounded E | contract | P | AC-F006-01, BR-009 | FX-03 | — | D4 | S3 | food | ready |
| T-028 | E recomputed from stored inputs equals the stored value; later entry with new label value does not alter it | calculation | P | AC-F006-02, TV-001, TV-003, BR-009 | FX-03 | — | D1 | S1 | food | ready |
| T-029 | Unentered nutrients display "unknown", never 0 | component | P | AC-F006-03, BR-008 | FX-03 | M-backend | D1 | S2 | food | ready |

### F-007 Exercise library

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-030 | Create an exercise from typed name on a new account; it is selected | component | P | AC-F007-01 | FX-01 | M-backend | D1 | S2 | strength | ready |
| T-031 | Case-insensitive trimmed duplicate name offers the existing exercise; server unique constraint holds | integration | N,B | AC-F007-02 | FX-04 | — | D4 | S3 | strength | ready |
| T-032 | Rename keeps the id and all sets; history shows the new name | integration | P | AC-F007-03 | FX-04 | — | D4 | S3 | strength | ready |
| T-033 | Create is disabled for an empty name after trimming | component | B | AC-F007-01 | — | M-backend | D1 | S2 | strength | ready |

### F-008 Session and set model

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-034 | Two sets stored in order with unit kg | integration | P | AC-F008-01 | FX-04 | — | D4 | S3 | strength | ready |
| T-035 | Set validation in the model and on the server: reps 0 refused, reps 1 accepted, load 0 accepted, load below 0 refused, unit outside kg/lb refused | unit | N,B | AC-F008-02, TH-020 | — | — | D1 | S1,S3 | strength | ready |
| T-036 | Finish is unavailable with zero sets; Discard is offered | component | B | AC-F008-03 | — | M-backend,M-idb | D1 | S2 | strength | ready |
| T-037 | Starting a workout with an active one asks Resume or Discard first | component | N | AC-F008-04, BR-022 | FX-04 | M-idb | D1 | S2 | strength | ready |

### F-013 Pilot event log

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-038 | Note publication writes one event with trainer, client, session and note ids and server time, in the same transaction | integration | P | AC-F013-01, BR-044, TH-016 | FX-02,FX-04 | — | D4 | S3 | measurement | ready |
| T-039 | Event schema and every V1 event type hold no note, comment, load, reps or energy values | security | N | AC-F013-02, BR-044, TH-042 | FX-07 | — | D1 | S3 | measurement | ready |
| T-040 | Editing a published note leaves the first-publication event unchanged | integration | P | AC-F013-03 | FX-02,FX-04 | M-clock | D2,D4 | S3 | measurement | ready |
| T-041 | A link preview request creates no "opened" or "accepted" event | integration | N | AC-F013-04, BR-026 | FX-02 | — | D4 | S3 | measurement | ready |
| T-042 | A rolled-back command writes no event | integration | N | BR-044 | FX-04 | — | D4 | S3 | measurement | ready |
| T-043 | Event write failure: a trigger on `measurement_events` raises for one event type; the command commits with its receipt, no event row exists, and `measurement_event_gaps` counts the gap (R-11, D-413; RISK-015 closed) | integration | N | BR-044 | FX-04 | fault injection (test-only trigger) | D4 | S3 | measurement | ready |

### F-014 Manual label entry

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-044 | Portion energy 60 kcal/100 g × 150 g = 90; portion 100 g gives 60 | calculation | P | AC-F014-01, TV-001, TV-002, BR-001, BR-007 | FX-03 | — | D1 | S1 | food | ready |
| T-045 | Energy display updates on each input change before Save | component | P | AC-F014-01, BR-007 | FX-03 | M-backend | D1 | S2 | food | ready |
| T-046 | No basis chosen: Save disabled and the basis field is named | component | N | AC-F014-02, BR-002 | — | M-backend | D1 | S2 | food | ready |
| T-047 | kJ entry saved and reopened keeps value and unit; no kcal shown for it | integration | P | AC-F014-03, BR-003 | FX-03 | — | D4 | S3,S2 | food | ready |
| T-048 | Per-100 g basis with a mL portion is refused with a request for grams | unit | N | AC-F014-04, TV-008, BR-004 | FX-03 | — | D1 | S1 | food | ready |
| T-049 | Prepared portion against an as-sold value asks for the prepared value | unit | N | AC-F014-05, TV-006, BR-005 | FX-03 | — | D1 | S1 | food | ready |
| T-050 | As-sold and prepared values computed in their own state | calculation | P | TV-004, TV-005, BR-005 | FX-03 | — | D1 | S1 | food | ready |
| T-051 | Stored 11.55 kcal, displayed 12 kcal (half away from zero) | calculation | B | AC-F014-06, TV-010, BR-006 | FX-03 | — | D1 | S1 | food | ready |
| T-052 | First manual save records elapsed seconds from form open in an event | integration | P | AC-F014-07 | FX-01 | M-clock | D2,D4 | S3 | measurement | ready |
| T-053 | Per-serving basis: 120 kcal × 1.5 servings = 180 | calculation | P | TV-007, BR-001 | FX-03 | — | D1 | S1 | food | ready |
| T-054 | Missing V, P = 0, P < 0 give no result; V = 0 with a valid portion gives 0 and allows Save | calculation | N,B | TV-014, BR-001, BR-007 | FX-03 | — | D1 | S1 | food | ready |
| T-055 | Two 11.55 kcal entries total 23.1, displayed 23 (sum unrounded, round once) | calculation | B | TV-033, BR-006, BR-012 | FX-03 | — | D1 | S1 | food | ready |
| T-056 | Property test: E = V × P / Q in decimal arithmetic; display rounding is half away from zero; no binary-float drift over seeded inputs | invariant | P,B | BR-001, BR-006, BR-007 | seeded generator | — | D1 | S1 | food | ready |
| T-057 | Server rejects invalid food entries with the same vectors as the model (V < 0, P ≤ 0, measure mismatch, prep mismatch, no basis) | security | N | BR-001, BR-002, BR-004, BR-005, TH-020 | FX-03 | — | D4 | S3 | food | ready |

### F-017 Day view and totals

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-058 | Entry saved 00:15 on 8 Dec with journal date 7 Dec counts on 7 Dec only | integration | P | AC-F017-01, TV-011, BR-010 | FX-03,FX-08 | M-clock | D2,D3,D4 | S3 | food | ready |
| T-059 | Date correction moves 90 kcal from 7 Dec to 8 Dec once; portion and save time unchanged | integration | P | AC-F017-02, TV-012, BR-011 | FX-03,FX-08 | — | D4 | S3 | food | ready |
| T-060 | Day shows "Logged energy 150 kcal · 2 entries · coverage not confirmed" | component | P | AC-F017-03, TV-013, BR-012 | FX-03 | M-backend | D1 | S2 | food | ready |
| T-061 | Device zone change keeps the entry on 7 Dec | component | B | AC-F017-04, TH-046 | FX-08 | M-clock | D2,D3 | S2 | food | ready |
| T-062 | Empty day shows "No entries" and no 0 kcal total | component | B | AC-F017-05, BR-012 | — | M-backend | D1 | S2 | food | ready |
| T-063 | Delete then Undo before leaving restores the entry and total | component | P | AC-F017-06 | FX-03 | M-backend | D1 | S2 | food | ready |
| T-064 | kcal and kJ entries show as separate lines, no combined figure | calculation | P | AC-F017-07, TV-009, BR-003, BR-012 | FX-03 | M-backend | D1 | S1,S2 | food | ready |
| T-065 | Offline: last loaded day labelled "Offline — showing last loaded data"; edits refused | component | N | AC-F017-05 | FX-03 | M-net | D1 | S2 | food | ready |

### F-018 Set logging with resume

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-066 | Prefill selection: previous set in this session, else highest-order set of the latest confirmed session, else empty; label "from 7 Dec" | unit | P | AC-F018-01, TV-016, BR-016 | FX-04 | — | D1 | S1 | strength | ready |
| T-067 | Changing reps and finishing keeps both days in history | integration | P | AC-F018-02, TV-016, BR-018 | FX-04 | — | D4 | S3 | strength | ready |
| T-068 | Leaving a prefilled set without Save set adds no set | component | N | AC-F018-03, BR-017 | FX-04 | M-idb | D1 | S2 | strength | ready |
| T-069 | Last set in lb prefills lb with the value unconverted | unit | P | AC-F018-04 | FX-04 | — | D1 | S1 | strength | ready |
| T-070 | Imported set with unresolved unit or exercise is skipped by prefill | unit | N | AC-F018-05, BR-016, BR-039, BR-040 | FX-04,FX-06 | — | D1 | S1 | strength | ready |
| T-071 | Correcting 30 × 10 to 30 × 8 on a confirmed session changes one set and increments the revision | integration | P | AC-F018-06, BR-018, TH-014 | FX-04 | — | D4 | S3 | strength | ready |
| T-072 | Elapsed logging time per session recordable for comparison (moderated pilot measurement) | pilot measurement | P | AC-F018-07 | FX-01 | — | observer protocol | S9 | measurement | ready |
| T-073 | 100 lb displayed as 45.36 kg for comparison; stored set stays 100 lb | calculation | P | TV-015, BR-015 | FX-04 | — | D1 | S1 | strength | ready |
| T-074 | Property test: prefill never comes from a discarded draft, another exercise or an unresolved import row | invariant | N | BR-016, BR-017 | seeded generator | — | D1 | S1 | strength | ready |

### F-019 Draft recovery

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-075 | Background and return: both draft sets shown in order, in kg | recovery | P | AC-F019-01, TV-027, BR-021 | FX-04 | M-idb | D5 | S5 | strength | ready |
| T-076 | Device check on one Android and one iPhone: background, process kill, relaunch, discard [B:390] | recovery | P,N | AC-F019-01, AC-F019-02, TV-027, TH-021 | FX-04 | real devices | observer protocol | S8 | strength | ready |
| T-077 | Process terminated and relaunched: same session, two sets, no duplicates (persistent browser context) | recovery | P | AC-F019-02, TV-027, BR-021 | FX-04 | — | D5 | S5 | strength | ready |
| T-078 | Recovered draft is not listed in history | component | N | AC-F019-03, BR-021 | FX-04 | M-idb | D1 | S2 | strength | ready |
| T-079 | Discarded draft is not offered after relaunch | end-to-end | N | AC-F019-04, TV-027 | FX-04 | — | D5 | S5 | strength | ready |
| T-080 | Unreadable draft record shows "Could not restore the workout" and is kept, not deleted | persistence | N | BR-021, TH-020 | corrupted draft fixture | M-idb | D1 | S2 | strength | ready |
| T-081 | A different account signing in on the device does not see or upload the draft | security | N | BR-021, TH-019 | FX-01,FX-04 | M-idb | D1 | S2 | strength | ready |
| T-082 | Draft store writes each saved set durably before "Saved on this device" is shown | persistence | P | BR-021 | FX-04 | M-idb | D1 | S2 | platform | ready |

### F-020 Invitation and connection

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-083 | Invite, accept with workouts ticked, trainer reads workouts (two browser contexts) | end-to-end | P | AC-F020-01, BR-026, BR-027 | FX-01 | M-mail | D4,D5 | S5 | consent | ready |
| T-084 | Acceptance screen shows trainer name and identifier before Accept | component | P | AC-F020-02, TH-027, TH-029 | FX-02 | M-backend | D1 | S2 | consent | ready |
| T-085 | GET and preview fetches of the link leave the invitation pending with no grant | security | N | AC-F020-03, BR-026, TH-028 | FX-02 | — | D4 | S3,S5 | consent | ready |
| T-086 | Accept with both categories unticked: nothing readable by the trainer | integration | N | AC-F020-04, BR-027, TH-029 | FX-02 | — | D4 | S3 | consent | ready |
| T-087 | Reissue invalidates the old token: "no longer valid" | integration | N | AC-F020-05, BR-026 | FX-02 | — | D4 | S3 | consent | ready |
| T-088 | Expired invitation shows "expired" and can be reissued | integration | N,B | AC-F020-06 | FX-02 | M-clock | D2,D4 | S3 | consent | ready |
| T-089 | Trainer opening own invitation cannot accept it | integration | N | AC-F020-07 | FX-02 | — | D4 | S3 | consent | ready |
| T-090 | Full invitation flow contains no purchase or payment step | component | N | AC-F020-08 | FX-02 | M-backend | D1 | S2 | consent | ready |
| T-091 | Tokens are opaque and single-use; repeated wrong codes are limited (limit value from FLOW 04b) | security | N,B | BR-026, TH-030 | FX-02 | — | D4 | S3 | consent | ready |
| T-092 | Accept retried with the same operation id gives one relationship | integration | B | BR-019, BR-026 | FX-02 | M-net | D4 | S3 | consent | ready |
| T-093 | Cancelled invitation token is invalid | integration | N | BR-026 | FX-02 | — | D4 | S3 | consent | ready |

### F-021 Sharing and revocation

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-094 | Revocation confirmed while the trainer session stays open: next list and note attempt denied; nutrition follows its own grant | integration | N | AC-F021-01, TV-026, BR-024, TH-005 | FX-02 | — | D4 | S3 | consent | ready |
| T-095 | Same revocation in two browser contexts: trainer view refreshed shows no workouts | end-to-end | N | AC-F021-01, BR-024, TH-005 | FX-02 | — | D5 | S5 | consent | ready |
| T-096 | Toggle shows "Change requested" until the server confirms | component | P | AC-F021-02 | FX-02 | M-net | D1 | S2 | consent | ready |
| T-097 | Revoking workouts leaves nutrition readable when nutrition is shared | integration | P | AC-F021-03, BR-023 | FX-02 | — | D4 | S3 | consent | ready |
| T-098 | Failed change shows the previous confirmed state and "Change not applied"; an unanswered share or revoke shows "Not yet confirmed" until a reload shows it applied (owner decision 2026-12-24) | component | N | AC-F021-04 | FX-02 | M-net | D1 | S2 | consent | ready |
| T-099 | A denied response clears cached trainer data; refetch on focus shows none | component | N | BR-024, TH-005 | FX-02 | M-backend | D1 | S2 | consent | ready |

### F-022 Trainer session notes

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-100 | Trainer publishes "+2 reps at 30 kg"; client sees text, trainer name and time | integration | P | AC-F022-01, BR-028 | FX-02,FX-04 | — | D4 | S3,S5 | coaching | ready |
| T-101 | Workouts private: publication denied, no note stored | integration | N | AC-F022-02, TV-026, BR-023 | FX-02,FX-04 | — | D4 | S3 | coaching | ready |
| T-102 | Revocation committed while the trainer types: Publish denied, nothing stored | integration | N | AC-F022-03, BR-024 | FX-02,FX-04 | — | D4 | S3 | coaching | ready |
| T-103 | Session corrected after publication: label "Workout changed after this note" | integration | P | AC-F022-04, TV-029, BR-029 | FX-02,FX-04 | — | D4 | S3,S2 | coaching | ready |
| T-104 | Publish retried with the same operation id gives one note | integration | B | AC-F022-05, BR-019 | FX-02,FX-04 | M-net | D4 | S3 | coaching | ready |
| T-105 | Edit keeps the first publication time; client sees "Edited" | integration | P | AC-F022-06 | FX-02,FX-04 | M-clock | D2,D4 | S3 | coaching | ready |
| T-106 | Notes cannot target a draft session | integration | N | BR-023, BR-028 | FX-02,FX-04 | — | D4 | S3 | coaching | ready |
| T-107 | Whitespace-only note text: Publish disabled and refused by the server | unit | B | BR-028 | — | — | D1 | S1,S3 | coaching | ready |
| T-108 | Note author is the authenticated actor even if another author id is passed | security | N | BR-028, TH-008, TH-007 | FX-02 | — | D4 | S3 | coaching | ready |

### F-023 Sheets CSV import

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-109 | Day-first file with decimal commas: dates and loads as TV-024a and TV-025 | unit | P | AC-F023-01, TV-024, TV-025, BR-038, BR-039 | FX-06 | — | D1 | S1 | transfer | ready |
| T-110 | Month-first file: 03/04/2026 imports as 4 March 2026 | unit | P | AC-F023-02, TV-024, BR-038 | FX-06 | — | D1 | S1 | transfer | ready |
| T-111 | Ambiguous dates with no confirmed format are "needs confirmation" and not imported | unit | N | AC-F023-03, TV-024, BR-038 | FX-06 | — | D1 | S1 | transfer | ready |
| T-112 | Unknown or conflicting unit rows need confirmation and show the original cell | unit | N | AC-F023-04, BR-039 | FX-06 | — | D1 | S1 | transfer | ready |
| T-113 | Unlinked label "Ramat cu haltera": rows not imported, label listed as unresolved | integration | N | AC-F023-05, BR-040 | FX-06 | — | D4 | S1,S3 | transfer | ready |
| T-114 | Imported sessions ordered by date with confirmed values | integration | P | AC-F023-06 | FX-06 | — | D4 | S3 | transfer | ready |
| T-115 | Same file imported twice: 0 sets added, duplicate count = row count | integration | N | AC-F023-07, BR-041 | FX-06 | — | D4 | S3 | transfer | ready |
| T-116 | Row matching a manual set on the same date is "possible duplicate" until confirmed | integration | B | AC-F023-08, BR-041 | FX-04,FX-06 | — | D4 | S3 | transfer | ready |
| T-117 | Hostile CSV (HTML, script, formula, non-UTF-8, binary) is parsed as text, rendered as text, never evaluated | security | N | TH-023, TH-033 | FX-06 | — | D1 | S1,S2 | transfer | ready |
| T-118 | Import timeout retried with the same operation id imports once | integration | B | BR-019 | FX-06 | M-net | D4 | S3 | transfer | ready |
| T-119 | Property test: arbitrary bytes never throw; each row gets exactly one status | invariant | N,B | BR-038, BR-039, BR-040, BR-041, TH-033 | seeded generator | — | D1 | S1 | transfer | ready |
| T-120 | Server rejects import rows for another account and rows violating set rules | security | N | BR-047, TH-020 | FX-06 | — | D4 | S3 | transfer | ready |

### F-032 Copy an entry

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-121 | Copy form with no tap creates nothing | component | N | AC-F032-01, BR-014 | FX-03 | M-backend | D1 | S2 | food | ready |
| T-122 | Copy of 7 Dec 150 g yogurt to 8 Dec with 100 g: 8 Dec 60 kcal, 7 Dec still 90 | integration | P | AC-F032-02, BR-014 | FX-03 | — | D4 | S3 | food | ready |
| T-123 | Editing a saved copy leaves the source unchanged | integration | P | AC-F032-03, BR-014 | FX-03 | — | D4 | S3 | food | ready |
| T-124 | Timed-out copy retried with one operation id gives one copy | integration | B | AC-F032-04, BR-019 | FX-03 | M-net | D4 | S3 | food | ready |
| T-125 | Source deleted before Save: form keeps values and copiedFrom is cleared | component | B | BR-014 | FX-03 | M-backend | D1 | S2 | food | ready |

### F-033 Direct energy entry

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-126 | 500 kcal energy-only entry with confirmation shows on the day | integration | P | AC-F033-01, BR-013 | FX-03 | — | D4 | S3 | food | ready |
| T-127 | Confirmation unticked: Save disabled | component | N | AC-F033-02, BR-013 | — | M-backend | D1 | S2 | food | ready |
| T-128 | Energy-only entry shows protein, fat and carbohydrate as "unknown" | component | P | AC-F033-03, BR-008 | FX-03 | M-backend | D1 | S2 | food | ready |
| T-129 | Replacing 500 kcal energy-only with a 480 kcal entry: day total 480, one entry, atomic | integration | P | AC-F033-04, TV-032, BR-013 | FX-03 | — | D4 | S3 | food | ready |
| T-130 | Replacement failure leaves the energy-only entry intact | integration | N | BR-013 | FX-03 | fault injection | D4 | S3 | food | ready |

### F-045 Workout calendar

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-131 | Two sessions on 7 Dec show "2"; tapping lists both | component | P | AC-F045-01, TV-028, BR-042 | FX-04 | M-backend | D1 | S2 | strength | ready |
| T-132 | Blank date shows "No logged workout on this date" | component | N | AC-F045-02, TV-028, BR-042 | FX-04 | M-backend | D1 | S2 | strength | ready |
| T-133 | Edited session date shows on the edited date | integration | P | AC-F045-03, BR-045 | FX-04 | — | D4 | S3 | strength | ready |
| T-134 | Draft date is not marked | component | N | AC-F045-04, BR-042 | FX-04 | M-idb | D1 | S2 | strength | ready |
| T-135 | Calendar weeks start on Monday; month boundaries correct | unit | B | BR-042 | FX-08 | — | D1,D3 | S1 | strength | ready |
| T-136 | Session date = local date at start; unchanged by later zone change | unit | B | BR-045, TH-046 | FX-08 | M-clock | D2,D3 | S1 | strength | ready |

### F-048 Rest timer

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-137 | New account: saving a set starts no countdown | component | N | AC-F048-01, BR-033 | — | M-clock | D2 | S2 | strength | ready |
| T-138 | Timer 90 s starts on a new set; editing a saved set starts none; a new set restarts it | component | P,N | AC-F048-02, BR-033 | FX-04 | M-clock | D2 | S2 | strength | ready |
| T-139 | Trainer responses for a shared session contain no timer duration or rest value | security | N | AC-F048-03, BR-033, TH-012 | FX-02,FX-04 | — | D4 | S3 | strength | ready |
| T-140 | After 60 s in background the remaining time equals 90 − elapsed within 1 s | unit | B | AC-F048-04 | — | M-clock | D2 | S1 | strength | ready |

### F-051 Plate breakdown

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-141 | 35 kg, bar 20, collars 2 × 2.5 counted, {5 kg × 1}: 5 kg per side | calculation | P | AC-F051-01, TV-017, BR-034 | FX-05 | — | D1 | S1 | strength | ready |
| T-142 | 30 kg on a 15 kg bar with collars counted: 5 kg per side | calculation | P | TV-018, BR-034 | FX-05 | — | D1 | S1 | strength | ready |
| T-143 | 36 kg not assemblable: nearest 35 kg and 40 kg shown | calculation | N | AC-F051-02, TV-019, BR-034 | FX-05 | — | D1 | S1 | strength | ready |
| T-144 | 40 kg with {5 × 2, 10 × 1}: one 10 kg plate per side (fewest plates) | calculation | B | AC-F051-03, TV-030, BR-034 | FX-05 | — | D1 | S1 | strength | ready |
| T-145 | Target below bar and collars: message shown | calculation | N | TV-020, BR-034 | FX-05 | — | D1 | S1 | strength | ready |
| T-146 | Mixed kg and lb inputs refused | calculation | N | TV-031, BR-034 | FX-05 | — | D1 | S1 | strength | ready |
| T-147 | Closing the calculator leaves the set unchanged until Save set | component | N | AC-F051-04, BR-017 | FX-05 | M-idb | D1 | S2 | strength | ready |
| T-148 | Saved equipment inputs prefill; result appears only after confirmation | component | P | AC-F051-05 | FX-05 | M-backend | D1 | S2 | strength | ready |
| T-149 | Property test: exact search equals brute force on small inventories; result mass sums exactly in thousandths | invariant | P,B | BR-034 | seeded generator | — | D1 | S1 | strength | ready |
| T-150 | Barbell total reconstruction B + 2S + K under a confirmed convention | calculation | P | TV-017, TV-018, BR-035 | FX-05 | — | D1 | S1 | transfer | ready |
| T-151 | Volume load 700 kg·reps all sets, 540 working sets (defined, not displayed) | calculation | P | TV-021, BR-036 | FX-04 | — | D1 | S1 | strength | ready |
| T-152 | Equipment inputs are readable only by their owner | security | N | TH-012 | FX-02 | — | D4 | S3 | strength | ready |

### F-056 Exercise reminder

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-153 | Cue on bench press shows whenever bench press is logged | component | P | AC-F056-01, BR-032 | FX-04 | M-backend | D1 | S2 | strength | ready |
| T-154 | Trainer request for a shared session or exercise contains no cue | security | N | AC-F056-02, BR-032, TH-012 | FX-02,FX-04,FX-07 | — | D4 | S3 | strength | ready |
| T-155 | Editing a cue leaves past sets unchanged | integration | P | AC-F056-03, BR-032 | FX-04 | — | D4 | S3 | strength | ready |

### F-060 Workout CSV export

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-156 | Export has one row per set with the BR-037 columns | contract | P | AC-F060-01, BR-037 | FX-04 | — | D4 | S3 | transfer | ready |
| T-157 | Export contains no notes, comments or food entries | security | N | AC-F060-02, BR-037, TH-031 | FX-02,FX-04,FX-07 | — | D4 | S3 | transfer | ready |
| T-158 | Trainer request for a client export is denied | security | N | AC-F060-03, BR-037, TH-031 | FX-02 | — | D4 | S3 | transfer | ready |
| T-159 | Exported file reconstructs the synthetic history in the participants' spreadsheet tools | pilot measurement | P | AC-F060-04 | FX-04 | — | observer protocol | S9 | transfer | blocked: pilot participants' tools (S9, D-492) |
| T-160 | Exercise names starting with =, +, - or @ are handled per the OPEN-312 decision | security | N,B | TH-032 | FX-07 | — | D1 | S1 | transfer | ready |
| T-161 | Export is an authenticated response, not a reusable link | security | N | BR-037, TH-044 | FX-04 | — | D4 | S3 | transfer | ready |

### F-067 Pending invitations

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-162 | Trainer T1 sees only T1's pending invitations | security | N | AC-F067-01, BR-043 | FX-02 | — | D4 | S3 | consent | ready |
| T-163 | Pending items labelled valid or expired | integration | B | AC-F067-02, BR-043 | FX-02 | M-clock | D2,D4 | S3 | consent | ready |
| T-164 | Accepted invitation is absent from the pending list | integration | N | AC-F067-03, BR-043 | FX-02 | — | D4 | S3 | consent | ready |
| T-165 | Pending items carry no text implying delivery or reading | component | N | AC-F067-04, BR-043 | FX-02 | M-backend | D1 | S2 | consent | ready |

### F-068 Preparation note

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-166 | Pinned cue is at the top of the client page for the trainer | component | P | AC-F068-01, BR-031 | FX-02 | M-backend | D1 | S2 | coaching | ready |
| T-167 | No client request ever returns the trainer cue | security | N | AC-F068-02, BR-031, TH-012 | FX-02,FX-07 | — | D4 | S3 | coaching | ready |
| T-168 | Unpin confirmed: no cue after reload | integration | P | AC-F068-03 | FX-02 | — | D4 | S3 | coaching | ready |
| T-169 | Saving a cue writes no note-publication event | integration | N | AC-F068-04, BR-031 | FX-02 | — | D4 | S3 | coaching | ready |

### F-069 Client comments

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-170 | Client comment visible to the trainer with name and time while workouts are shared | integration | P | AC-F069-01, BR-030 | FX-02,FX-04 | — | D4 | S3 | coaching | ready |
| T-171 | Workouts not shared: trainer comment request denied | security | N | AC-F069-02, BR-030 | FX-02,FX-04 | — | D4 | S3 | coaching | ready |
| T-172 | Workouts revoked: trainer's next comment request denied | security | N | AC-F069-03, BR-030, BR-024 | FX-02,FX-04 | — | D4 | S3 | coaching | ready |
| T-173 | Draft session shows no comment control | component | N | AC-F069-04 | FX-04 | M-idb | D1 | S2 | coaching | ready |

### Architecture

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-174 | Domain matrix, public-index-only and acyclic graph checked on the source; docs table equals the code matrix (EN-1..EN-3, EN-6, EN-7) | unit | N | QG-03 | — | — | D1 | S1 | platform | ready |
| T-175 | Model folders import no React, backend SDK or device storage (EN-4) | unit | N | QG-03 | — | — | D1 | S1 | platform | ready |
| T-176 | Network APIs and the backend SDK appear only under the platform backend folder (EN-5) | security | N | TH-025, TH-001 | — | — | D1 | S1 | platform | ready |

### Security (cross-cutting)

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-177 | No service key, secret variable or private key pattern in src/ or dist/ | security | N | TH-039, QG-12 | — | — | D1 | S4 | platform | ready |
| T-178 | Built CSP allows only the app and backend origins; the build references no third-party origin | security | N | TH-025, TH-022, TH-001 | — | — | D1 | S4 | platform | ready |
| T-179 | Dependency audit has no unresolved high or critical advisory; every licence is on the allowlist | security | N | TH-024, QG-08 | — | — | D1 | S0 | platform | ready |
| T-180 | Dependency tree contains no analytics, telemetry or error-reporting package (denylist) | security | N | TH-025, TH-024 | — | — | D1 | S0 | platform | ready |
| T-181 | Seeded marker values never appear in function logs, browser console or CI output | security | N | TH-041, BR-044 | FX-07 | — | D4 | S3,S5 | platform | ready |
| T-182 | User text with HTML or script payloads renders as text in every free-text field; lint bans raw HTML APIs | security | N | TH-023, TH-022, TH-001 | FX-07 | M-backend | D1 | S2 | platform | ready |
| T-183 | Auth configuration file sets code lifetime, attempt limits and session length (values D-439 and D-440, which closed OPEN-404) and staging matches it | security | B | TH-002 | — | — | D1 | S3,S6 | identity | ready |
| T-184 | Sign-out revokes the session and clears cached server data | security | N | TH-001, TH-019 | FX-01 | — | D4,D5 | S5 | identity | ready |
| T-185 | Retired 2026-12-09 (FLOW 09 RV2-018): the trainer capability does not exist (D-414); replaced by T-224 | security | — | — | — | — | — | — | identity | retired |
| T-186 | Every security-definer function sets a fixed search_path and derives the actor from the session | security | N | TH-007 | — | — | D1 | S3 | platform | ready |
| T-187 | Denied and not-found responses are indistinguishable for another account's ids | security | N | TH-010 | FX-02 | — | D4 | S3 | consent | ready |
| T-188 | Clickjacking: on the chosen host the app refuses to run inside a foreign frame (header or in-app check per OD-3) | security | N | TH-026 | — | — | D5 | S5,S7 | platform | ready |
| T-189 | Account deletion on synthetic accounts removes or anonymizes every row per LEG-08 and LEG-06; AI guidance and settings rows go with the account (Task 401, `supabase/tests/access_export_circles_ai.sql`) | security | P | TH-045 | FX-01,FX-02,FX-04 | — | D4 | S3 | platform | ready |
| T-190 | Operator full-copy export for an access request returns every row of one synthetic account and none of another; it lists the AI guidance and settings rows (Task 401) and consent circles (`supabase/tests/access_export_circles_ai.sql`) | security | P,N | TH-045 | FX-01,FX-02 | — | D4 | S6 | platform | ready |

### Accessibility, responsive and theme

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-191 | Automated accessibility scan (rules engine) of every route in both themes on the production build | accessibility | N | QG-16 | FX-01..FX-05 | — | D5 | S5 | ui | ready |
| T-192 | Keyboard-only completion of first food save, first set, invitation acceptance and revocation; focus always visible | accessibility | P | AC-F014-01, AC-F018-02, AC-F020-01, AC-F021-01, QG-16 | FX-01,FX-02 | — | D5 | S5 | ui | ready |
| T-193 | Status changes ("Change requested", "Not yet confirmed", "Rest over", errors) are announced to assistive technology | accessibility | P | AC-F021-02, AC-F004-01, AC-F048-02, AC-F014-02, QG-16 | FX-02 | M-backend | D1 | S2 | ui | ready |
| T-194 | Find-it: each happy path is reachable by role and visible Romanian text at the phone and desktop widths set by FLOW 05 | responsive | P | AC-F014-01, AC-F017-03, AC-F018-01, AC-F020-02, AC-F021-02, AC-F022-01, AC-F023-06, AC-F045-01, AC-F060-01, AC-F067-01, QG-17 | FX-01..FX-06 | M-backend | D1 | S2 | ui | ready |
| T-195 | No horizontal scroll at 320 CSS px (WCAG 2.2 SC 1.4.10) on every route | responsive | B | QG-16, QG-17 | FX-01..FX-05 | — | D5 | S5 | ui | ready |
| T-196 | Pointer targets at least 24 × 24 CSS px (WCAG 2.2 SC 2.5.8) on every route | accessibility | B | QG-16 | FX-01..FX-05 | — | D5 | S5 | ui | ready |
| T-197 | Every theme token pair used for text meets 4.5:1 (3:1 large text), WCAG 2.2 SC 1.4.3, in light and dark themes | theme | B | QG-16 | FLOW 05 tokens | — | D1 | S1 | ui | ready |
| T-198 | Each route renders in light and dark themes with no hard-coded colour outside tokens | theme | P | QG-16 | FX-01..FX-05 | M-backend | D1 | S2 | ui | ready |

### Performance and delivery paths

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-199 | Journal reads use an index on the owning client column (query plan check on the predicate) | performance | P | TH-015 | FX-04 | — | D1 | S3 | platform | ready |
| T-200 | Route and data-path inventory: every provider interface that returns journal rows is listed and covered by T-010 | security | N | TH-018 | — | — | D1 | S6 | platform | ready |
| T-201 | Disabled features are absent from the bundle; bundle size per route chunk is reported against the previous main build; the start JavaScript stays within the gzip budget of D-481 | performance | P | QG-18 | — | — | D1 | S4 | platform | ready |

### Persistence and migration

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-202 | Device-storage schema upgrade keeps an existing draft readable | persistence | P | BR-021 | draft from previous schema | M-idb | D1 | S2 | platform | ready |
| T-203 | All migrations apply in order to an empty database; files already on main are byte-identical | migration | N | TH-038, QG-10 | — | — | D1 | S3 | platform | ready |
| T-204 | Previous release's contract tests pass against the new schema (one-release compatibility) | migration | P | QG-10 | FX-01..FX-06 | — | D4 | S3 | platform | ready |
| T-205 | Staging migration rehearsal from the production migration level | migration | P | TH-038 | FX-01..FX-06 | — | D4 | S6 | ops | ready |

### Recovery

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-206 | Backup restore rehearsal on staging; four-state tests and synthetic journal checksums pass after restore | recovery | P | TH-040, LEG-14 | FX-01..FX-06 | — | D4 | S6 | ops | blocked: OD-4 |
| T-207 | Client rollback rehearsal: redeploy the previous sha and pass the smoke | recovery | P | TH-038 | — | — | D5 | S6 | ops | ready |
| T-208 | Forward-fix migration rehearsal reverses a deliberate faulty migration on staging | recovery | P | TH-038 | FX-01..FX-06 | — | D4 | S6 | ops | ready |

### Production smoke and monitoring

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-209 | Production URL serves the build of the deployed sha (version stamp) | production smoke | P | QG-19 | — | — | D5 | S7 | ops | ready |
| T-210 | Backend health function answers | production smoke | P | QG-19 | — | — | D5 | S7 | ops | ready |
| T-211 | Synthetic production account signs in by code on phone and desktop width; the code is read from the production test mailbox through its API credential (OA-08); a mailbox-access failure marks the run "inconclusive" and never triggers rollback (RV4-003) | production smoke | P | AC-F001-02, TH-036 | FX-01 | production mailbox | D5 | S7 | ops | blocked: OD-2, OA-08 |
| T-212 | Synthetic client saves a portion and a set on production; values read back | production smoke | P | AC-F014-01, AC-F018-02 | FX-01 | — | D4 | S7 | ops | ready |
| T-213 | Browser console shows no CSP violation or error on the main routes | production smoke | N | TH-025 | — | — | D5 | S7 | ops | ready |
| T-214 | Hourly uptime job checks the app URL and backend health | production smoke | P | TH-015 | — | — | D5 | S7 | ops | ready |
| T-215 | Sign-in code reaches a non-team test mailbox with tracking off (mailbox reached as in T-211, OA-08) | integration | P | TH-034, TH-035, TH-036 | FX-01 | staging mailbox | D5 | S6 | identity | blocked: OD-2, OA-08 |

### Time, localization and CI logic

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-216 | Romanian formatting: 37.5 renders as "37,5 kg"; unknown i18n key fails typecheck | unit | P,N | QG-07 | — | — | D1 | S0,S1 | platform | ready |
| T-217 | DST pair and late-entry vectors: civil dates stay stable, instants unambiguous with an IANA zone [B:567], [B:645] | unit | B | BR-010, BR-045, TH-046 | FX-08 | M-clock | D2,D3 | S1 | platform | ready |
| T-218 | CI impact matcher and `verify` step conditions classify isolated dashboard/product/docs changes, reject unknown impact and unauthorized skips, and require full manual/release or unverified-main runs | unit | P,N | QG-01 | fixture path lists | — | D1 | S0 | platform | ready |
| T-219 | Docs and id check: every cited id resolves and new ids are unique against main | unit | N | QG-11 | — | — | D1 | S0 | platform | ready |

### FLOW 09 corrections (2026-12-09)

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-220 | Workout session exits (SM-3 rows 17-22): discard is not offered while unconfirmed and a discard request is refused, the draft kept (UI-D21, D-475); sign-in expiry keeps draft and finish id, a finish answered unauthenticated opens sign-in with the expired-session banner (D-486), and after sign-in Retry sends the same id; a retry for an already confirmed id clears the draft; delete and Undo of a confirmed session | integration | P,N | BR-019, BR-021, D-317 | FX-04 | M-clock | D4 | S3,S5 | strength | ready |
| T-221 | Food entry exits (SM-4 rows 15-17): leaving while unconfirmed warns; session expiry keeps the pending command and retries it with the same id after sign-in | component | P,N | BR-019 | FX-04 | M-backend | D1 | S2 | food | ready |
| T-222 | Import exits (SM-5 rows 20-23): a server rejection returns to the preview with row errors and nothing stored; abandoning while unconfirmed warns; session expiry retries with the same id | integration | P,N | BR-019, BR-041 | FX-06 | — | D4 | S3 | transfer | ready |
| T-223 | Finish retry for a confirmed session id: other operation id → `already_confirmed`; same id after its receipt was purged → `ok` with the session; one session stored (`sql-checks.sql` C5) | integration | N,B | BR-019, TV-022 | FX-04 | — | D4 | S3 | strength | ready |
| T-224 | A self-registered account acting as trainer reads nothing the client has not shared: the four states of TV-026 from an account that issued its own invitation, on session list, session, nutrition day and note publication | security | N | TH-009, BR-023, TV-026 | FX-01,FX-02 | — | D4 | S3 | consent | ready |
| T-225 | Invitation secret never leaves the fragment: the link is `<origin><base>/invitatie#<token>`; built HTML, router paths, `next` parameters and requests made while opening it contain no token; the page sets `Referrer-Policy: no-referrer` or an equivalent meta | security | N | TH-048, D-410 | FX-02 | — | D1,D4 | S2,S4,S5 | consent | ready |
| T-226 | No `private` function except `can_read` is executable by `anon` or `authenticated`; default privileges revoke EXECUTE from PUBLIC (`sql-checks.sql` C1) | security | N | TH-007, D-436 | — | — | D4 | S3 | platform | ready |
| T-227 | Account deletion under a frozen pilot frame: connected client, connected trainer and a client with a pending invitation are deleted; accepted invitations keep `accepted_at` with nulled links; receipts about the account are deleted; events are kept (`sql-checks.sql` C7) | integration | P,B | TH-045, D-434, D-435 | FX-01,FX-02 | — | D4 | S3 | identity | ready |
| T-228 | Revoke and publish at the same time: with the grant change open in one connection, a publication in another waits and then answers `denied`; no note row; one `note_publication_denied` event | integration | N | BR-023, BR-024, D-432 | FX-02 | — (two database connections) | D4 | S3 | coaching | ready |
| T-229 | No connection on food Save: nothing stored, "No connection — the entry was not saved" shown, form values kept | component | N | AC-F017-08, D-345 | FX-03 | M-net | D1 | S2 | food | ready |
| T-230 | Deleting the only set of a confirmed session is refused with "Delete the workout instead"; session unchanged | integration | N | AC-F018-08, D-347 | FX-04 | — | D4 | S3 | strength | ready |
| T-231 | Whole-session delete hides the session, its note and comment from history, calendar and the trainer; Undo restores all three unchanged | integration | P | AC-F018-09, D-347 | FX-02,FX-04 | — | D4 | S3 | strength | ready |
| T-232 | Acceptance screen states the history scope per category before Accept, matching the provisional rule in force | component | P | AC-F020-09, TV-036, OPEN-304 | FX-02 | M-backend | D1 | S2 | consent | ready |
| T-233 | After workouts are revoked, the author trainer's next request for a published note returns no content; the client still sees it | integration | N | AC-F022-07, D-349 | FX-02 | — | D4 | S3 | coaching | ready |
| T-234 | An imported set with unknown load convention prefills as recorded "from 5 Dec" and is excluded from comparison; session date wins over confirmation time | integration | P,B | AC-F023-09, TV-034, TV-035, BR-016, BR-035 | FX-04,FX-06 | — | D4 | S3 | strength | ready |
| T-235 | Unpin of a preparation cue hides it; Undo before leaving shows the same text again | integration | P | AC-F068-05, D-348 | FX-02 | — | D4 | S3 | coaching | ready |
| T-236 | The comment compose box names its audience before Save (each trainer with workouts shared, or "Only you") | component | P | AC-F069-05, D-327 | FX-02 | M-backend | D1 | S2 | coaching | ready |
| T-237 | Trainer client list shows accepted connections with category states and no pending invitations | integration | P,N | AC-F090-01, BR-048 | FX-02 | — | D4 | S3 | coaching | ready |
| T-238 | Trainer reads under each TV-026 state on client page, session list, session and nutrition day return exactly what the state allows; an unconnected trainer gets nothing by id | integration | P,N | AC-F090-02, AC-F090-06, TV-026, BR-023 | FX-01,FX-02 | — | D4 | S3 | coaching | ready |
| T-239 | Trainer reads show no count, total or average; a day with 90 kcal and 375 kJ lists both entries with their own units and no total | component | N | AC-F090-03, AC-F090-07, BR-025, BR-048 | FX-02,FX-04 | M-backend | D1 | S2 | coaching | ready |
| T-240 | Comparison with the previous readable session: TV-016 shows 7 Dec 30 kg × 8 beside 8 Dec; excluded sets are skipped | unit | P,B | AC-F090-04, TV-016, BR-016 | FX-04 | — | D1 | S1 | coaching | ready |
| T-241 | With the client page open, a confirmed revocation makes the next session request return no content and the section shows `k:error.denied` "Nu mai ai acces la aceste date." | end-to-end | N | AC-F090-08, BR-024, BR-048 | FX-02 | — | D4 | S5 | coaching | ready |
| T-242 | A missing base revision is `invalid` and stores nothing; a same-state grant change returns `ok` with the current version and stores no version or event (`sql-checks.sql` C3) | integration | N,B | TV-037, TV-038, BR-020, D-431 | FX-02 | — | D4 | S3 | consent | ready |
| T-243 | Invalid inputs are values: an unknown route or a negative macro returns `invalid` with its field, never an exception; each mapped SQLSTATE has one vector (`sql-checks.sql` C4) | integration | N | D-437, BR-001 | FX-04 | — | D4 | S3 | food | ready |
| T-244 | A pending command survives a reload: the stored operation id is resent at launch and one record exists | persistence | P,B | BR-019, D-427 | FX-04 | M-idb, M-net | D1 | S2,S5 | platform | ready |
| T-245 | An installed client older than `platform_min_client_version()` shows "Update required" and sends no command; a new build shows "A new version is ready — Reload" | end-to-end | N | D-428 | — | — | D1 | S5 | platform | ready |
| T-246 | Screen Wake Lock: held while a countdown runs, released at its end, on Stop and while the page is hidden, requested again on return; a missing or refused lock leaves the remaining time correct | component | P,N | AC-F048-05 | FX-04 | M-clock | D2 | S2 | strength | ready |
| T-247 | A water entry is readable by its owner only: another client and the author trainer with a nutrition grant read no row and no total | security | N | AC-F091-05, D-477 | FX-03 | — | D2 | S3 | food | ready |
| T-248 | Saving 250 ml then 500 ml for a day gives a total of 750 ml; deleting the 250 ml entry gives 500 ml; restoring it gives 750 ml | integration | P | AC-F091-01, AC-F091-02 | FX-03 | M-clock | D2 | S3 | food | ready |
| T-249 | An amount of 0, a negative amount or a non-integer returns `invalid` and stores nothing; the same operation id twice stores one entry | integration | N | AC-F091-03, AC-F091-04, BR-019 | FX-03 | — | D2 | S3 | food | ready |
| T-250 | A fast starts open with its start instant; a second start while one is open returns `already_open` and changes nothing | integration | P,N | AC-F092-01, AC-F092-02 | FX-03 | M-clock | D2 | S3 | food | ready |
| T-251 | Ending a fast stores an end instant not before its start; an end before the start returns `end_before_start` and stores nothing | integration | P,N | AC-F092-03 | FX-03 | M-clock | D2 | S3 | food | ready |
| T-252 | Revising a finished fast stores the new instants with revision + 1; a stale base revision returns `stale_revision` with the current values | integration | P,N | AC-F092-04, BR-020 | FX-03 | M-clock | D2 | S3 | food | ready |
| T-253 | A fast is readable by its owner only: another client and the author trainer with a nutrition grant read no row | security | N | AC-F092-05, D-478 | FX-03 | — | D2 | S3 | food | ready |
| T-254 | `validateWaterAmount` accepts whole millilitres above zero and refuses 0, negative, decimal and empty text without rounding | unit | P,N | AC-F091-03 | — | — | D2 | S1 | food | ready |
| T-255 | `fastDuration` gives whole minutes for open and finished fasts and an error for an end before the start | unit | P,N | AC-F092-03 | — | M-clock | D2 | S1 | food | ready |
| T-256 | On the food day a quick-add button saves its amount and the water total updates after the save is confirmed, at 390 and 1280 px | component | P | AC-F091-01 | FX-04 | M-net | D2 | S2 | food | ready |
| T-257 | Deleting a water entry updates the total and offers Undo; an invalid typed amount shows its typed error and sends nothing | component | P,N | AC-F091-02, AC-F091-03 | FX-04 | M-net | D2 | S2 | food | ready |
| T-258 | The fasting section of the food day starts a fast, shows the elapsed time, ends it and shows the duration in hours and minutes, at 390 and 1280 px | component | P | AC-F092-01, AC-F092-03 | FX-04 | M-clock, M-net | D2 | S2 | food | ready |
| T-259 | The fasting section of the food day refuses a second start and an end before the start with their typed errors, and a revision with a stale revision shows the current values | component | N | AC-F092-02, AC-F092-03, AC-F092-04 | FX-04 | M-clock, M-net | D2 | S2 | food | ready |
| T-260 | An advertising origin is refused by the one network door and by the content security policy; no ad request is ever sent | security | N | D-479, QG-08 | — | M-net | D2 | S1 | platform | ready |
| T-261 | A label entry saved with fibre 3 g and sodium 400 mg per 100 g stores both values unrounded and the four others as null, never 0 | integration | P | AC-F094-01, AC-F094-02, BR-007 | FX-03 | — | D2 | S3 | food | ready |
| T-262 | A negative nutrient value returns `invalid` naming the field and stores nothing | integration | N | AC-F094-03 | FX-03 | — | D2 | S3 | food | ready |
| T-263 | Revising a nutrient value with the current revision stores it with a new revision; a stale revision returns `stale_revision` and changes nothing | integration | P,N | AC-F094-05 | FX-03 | — | D2 | S3 | food | ready |
| T-264 | The view `food_day_nutrients` totals each nutrient from entered values per portion and counts the entries without a value, deleted entries excluded | integration | P | AC-F094-04 | FX-03 | M-clock | D2 | S3 | food | ready |
| T-265 | A trainer with a nutrition grant reads the entries with their nutrient values; without a grant or after a revoke the read returns nothing | security | N | AC-F094-06, AC-F003-04 | FX-03 | — | D2 | S3 | food | ready |
| T-266 | `validateFoodEntryInput` accepts empty nutrient fields as null, accepts zero, refuses negative and non-numeric values with `invalid` naming the field | unit | P,N,B | AC-F094-01, AC-F094-02, AC-F094-03 | — | — | D2 | S1 | food | ready |
| T-267 | The label form shows the optional nutrient section, sends only the filled fields and refuses a negative value with its message, at 390 and 1280 px | component | P,N | AC-F094-01, AC-F094-02, AC-F094-03, AC-F094-05 | FX-04 | M-net | D2 | S2 | food | ready |
| T-268 | The food day shows each nutrient total and `1 intrare fără valoare` for an entry without a value | component | P | AC-F094-04 | FX-04 | M-net | D2 | S2 | food | ready |
| T-269 | A client saves a goal with energy, macros and a start date; it is stored as the client's own record with set_by the client | integration | P | AC-F093-01 | FX-03 | — | D2 | S3 | food | ready |
| T-270 | An energy of 0 or less, a non-numeric value or a negative macro returns `invalid` and stores nothing; the same operation id twice stores one goal | integration | N | AC-F093-02, AC-F093-03 | FX-03 | — | D2 | S3 | food | ready |
| T-271 | A trainer with a nutrition grant saves a goal for the client; it is a separate record with set_by the trainer and the client's own goal is unchanged | integration | P | AC-F093-06 | FX-03 | — | D2 | S3 | food | ready |
| T-272 | A trainer without a grant, with a revoked grant or for an unconnected client gets `denied` and nothing is stored; after a revoke the trainer goal is no longer readable by the client or the trainer | security | N | AC-F093-07, AC-F003-03 | FX-03 | — | D2 | S3 | food | ready |
| T-273 | Another client and a trainer without a grant read no goal; the owner and a trainer with a grant read it | security | N | AC-F093-08 | FX-03 | — | D2 | S3 | food | ready |
| T-274 | `resolveGoal` returns the latest goal starting on or before the day, none before the first start, and prefers none over a guess | unit | P,N,B | AC-F093-05 | — | — | D2 | S1 | food | ready |
| T-275 | `goalProgress` gives logged and goal energy for the same unit and no progress for a kJ day or a missing goal | unit | P,N | AC-F093-04 | — | — | D2 | S1 | food | ready |
| T-276 | The goals screen saves a goal and shows it, refuses an energy of 0 with its message, at 390 and 1280 px | component | P,N | AC-F093-01, AC-F093-02 | FX-04 | M-net | D2 | S2 | food | ready |
| T-277 | The food day shows `Obiectiv: 150 din 2.000 kcal` for a day with a goal and no goal line for a kJ-only day | component | P,N | AC-F093-04, AC-F093-05 | FX-04 | M-net | D2 | S2 | food | ready |
| T-278 | The client sees a trainer goal labelled `Obiectiv stabilit de antrenor` next to their own; it disappears after a revoke | component | P,N | AC-F093-06 | FX-04 | M-net | D2 | S2 | food | ready |
| T-279 | The trainer saves a goal on the client's food day; a denial shows the denied text and no goal | component | P,N | AC-F093-06, AC-F093-07 | FX-04 | M-net | D2 | S2 | food | ready |
| T-280 | A client saves a nutrient or water target; it is stored for the client and the same operation id twice stores one target | integration | P | AC-F095-01, AC-F095-03 | FX-03 | — | D2 | S3 | food | ready |
| T-281 | An amount of 0 or less, a unit that does not fit the nutrient and a weekday outside 1..7 return `invalid` and store nothing | integration | N | AC-F095-02 | FX-03 | — | D2 | S3 | food | ready |
| T-282 | Another client and a trainer with a nutrition grant read no target of the client | security | N | AC-F095-06 | FX-03 | — | D2 | S3 | food | ready |
| T-283 | `resolveTarget` prefers the weekday target over the every-day target and the latest start on or before the day | unit | P,N,B | AC-F095-04 | — | — | D2 | S1 | food | ready |
| T-284 | The targets section adds a fibre target and a water target and lists them with their units, and refuses an amount of 0, at 390 and 1280 px | component | P,N | AC-F095-01, AC-F095-02 | FX-04 | M-net | D2 | S2 | food | ready |
| T-285 | The food day shows nutrient and water progress against the resolved targets, with the weekday target on its weekday | component | P | AC-F095-04, AC-F095-05 | FX-04 | M-clock, M-net | D2 | S2 | food | ready |
| T-286 | Giving consent stores one record with the text version and time; the same operation id answers the same record; a stale text version returns `invalid` | integration | P,N | AC-F001-05 | FX-01 | — | D4 | S3 | identity | ready |
| T-287 | Without a current consent a food, strength and import command each return `consent_required`, store nothing and write no receipt; after consent the same operation id is stored once; a profile command is not gated | security | N | AC-F001-06, BR-019 | FX-01 | — | D4 | S3 | identity | ready |
| T-288 | After a withdrawal a new write returns `consent_required`, a delete succeeds, a restore is refused and the record keeps its withdrawal time | security | P,N | AC-F001-07 | FX-01 | — | D4 | S3 | identity | ready |
| T-289 | A trainer with a nutrition grant saving a goal for a client without a current consent gets `consent_required` and nothing is stored; once the client consents again the same operation is stored; without a grant the answer is `denied` whatever the client's consent | security | N | AC-F001-08 | FX-01,FX-02 | — | D4 | S3 | identity | ready |
| T-290 | An API role cannot insert a consent row; anon reads none; another account reads none of the rows | security | N | AC-F001-09, BR-047 | FX-01 | — | D4 | S3 | identity | ready |
| T-291 | With no consent a journal route opens SCR-057; agreeing opens the food day; offline nothing is stored; a non-journal route is not gated; at 390 and 1280 px | component | P,N | AC-F001-05, UIAC-SCR057-01, UIAC-SCR057-02, UIAC-SCR057-03 | FX-01 | M-backend | D1 | S2 | identity | ready |
| T-292 | SCR-002 withdraws consent after one confirmation and shows the date; a journal route then opens the consent step; at 390 and 1280 px | component | P | AC-F001-07, UIAC-SCR002-03, UIAC-SCR002-04 | FX-01 | M-backend | D1 | S2 | identity | ready |
| T-293 | The latest record decides the consent status and the gate covers only the journal routes | unit | P | AC-F001-05, AC-F001-07 | — | — | D1 | S1 | identity | ready |
| T-294 | The controller's identity is read from release settings: unset or blank gives the placeholders of D-491 and `isPlaceholder`; set values are kept exactly; a control character is a typed error naming the setting | unit | P,N,B | ADR-027, LEG-01, QG-15 | — | — | D1 | S1 | platform | ready |
| T-295 | A build with the four `VITE_CONTROLLER_*` values carries them and marks `<html data-controller="set">`; without them it is marked `placeholder`; a malformed value stops the build naming the setting, never the value | security | P,N | ADR-027, QG-15 | — | — | D1 | S4 | platform | ready |
| T-296 | The privacy notice (SCR-058) opens signed out from the sign-in link and signed in; it shows the controller with placeholders marked and its six sections, retention until account deletion; "Înapoi" leads to Cont or sign-in, at 390 and 1280 px | component | P | LEG-01, LEG-04, UIAC-SCR058-01..03, UIAC-SCR001-06 | FX-01 | M-backend | D1 | S2 | platform | ready |
| T-297 | About (SCR-059) opens from Cont and shows the app, the build and the controller's name, CUI and Reg. Com. with placeholders marked, and links to the notice, at 390 and 1280 px | component | P | ADR-027, UIAC-SCR059-01..02, UIAC-SCR002-05 | FX-01 | M-backend | D1 | S2 | platform | ready |
| T-298 | The notice and About texts hold no firm value (the values come only from release settings) and no invented period; they name the decided processors, the rights and the supervisory authority | unit | N | ADR-027, D-487, D-488, LEG-04 | — | — | D1 | S1 | platform | ready |
| T-299 | The operator export for an access request returns every row naming one synthetic account and none of another, leaves secret hashes out, changes nothing and is refused to API roles; every foreign key to a profile uses an identity column it reads | security | P,N | TH-045, LEG-11, D-436 | FX-01,FX-02,FX-04 | — | D4 | S3 | platform | ready |

### F-055 Estimated one-rep max

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-300 | The Epley estimate of 100 kg x 5 is 116.67 kg; no load, a load of 0, reps below 1, 13 reps and a set excluded from comparison give no estimate and never a zero; 12 reps gives one | unit | P,N,B | AC-F055-01, AC-F055-02 | FX-08 | — | D1 | S1 | strength | ready |
| T-301 | The exercise history shows the estimate labelled as modeled by Epley v1 beside the unchanged raw set, and follows an edited set, at 390 and 1280 px | component | P | AC-F055-01, AC-F055-03 | FX-04 | M-backend | D1 | S2 | strength | ready |

### F-096 Personal records per exercise

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-302 | From confirmed sets the heaviest load, the best session volume (sum of reps x load) and the best estimated one-rep max are returned with their dates; a deleted record set gives the next best | unit | P,N,B | AC-F096-01, AC-F096-02, AC-F096-03, AC-F096-06, BR-015, BR-036 | FX-08 | — | D1 | S1 | strength | ready |
| T-303 | A set that beats the heaviest record carries a new-record mark; a first set and a tie carry none | unit | P,N,B | AC-F096-04 | FX-08 | — | D1 | S1 | strength | ready |
| T-304 | A draft session, a discarded set and a set excluded from comparison are never counted in any record or in the series | unit | N | AC-F096-05, BR-042 | FX-08 | — | D1 | S1 | strength | ready |
| T-305 | The exercise history shows the three records with dates and the new-record mark on the set, at 390 and 1280 px | component | P | AC-F096-01, AC-F096-02, AC-F096-03, AC-F096-04 | FX-04 | M-backend | D1 | S2 | strength | ready |
| T-306 | The trainer view of a session and the exercise history of another client show no estimate, record or graph, with or without a workout grant (BR-025) | component | N | AC-F096-07 | FX-04 | M-backend | D1 | S2 | strength | ready |

### F-097 Exercise progress graph

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-307 | The series holds one point per confirmed session with its heaviest load, in date order; an exercise with no confirmed session gives none; a draft is not plotted | unit | P,N,B | AC-F097-01, AC-F097-02, AC-F097-03 | FX-08 | — | D1 | S1 | strength | ready |
| T-308 | The graph shows the points, opens a session when a point is tapped and shows the empty message with no graph, at 390 and 1280 px | component | P,N | AC-F097-01, AC-F097-02, AC-F097-04 | FX-04 | M-backend | D1 | S2 | strength | ready |
| T-309 | The trainer view of a session shows no progress graph, with or without a workout grant, and another client cannot open the exercise history of the client (BR-025) | component | N | AC-F097-05 | FX-04 | M-backend | D1 | S2 | strength | ready |
| T-310 | A journal write answered `consent_required` shows the approved consent message where it failed (water save, workout finish, the launch retry of an unconfirmed finish, import; food, goal and strength mappers); a trainer's goal names the client's consent; the controller line follows the release settings; at 390 and 1280 px | component | P | AC-F001-06, AC-F001-07 | — | — | D1 | S2 | identity | ready |
| T-311 | The view `food_day_macro_totals` totals protein, fat and carbohydrate from entered values per portion, counts the entries without a value instead of summing them as 0, excludes deleted entries and leaves the energy total of `food_day_totals` unchanged | integration | P | AC-F017-03 | FX-03 | M-clock | D2 | S3 | food | ready |
| T-312 | Another account and a trainer read no row of `food_day_macro_totals`, with or without a nutrition grant | security | N | AC-F003-04 | FX-02 | — | D4 | S3 | food | ready |

### Multi-day repeat (Epic 107; Task 78, BR-049)

The rule is recorded by Task 78; the tests are written by the tasks that build the repeat (Task 79 the command, Task 80
the dialog), which list them in `needs.tests`.

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-313 | A confirmed repeat of the 7 Dec yogurt (90 kcal) to 8..14 Dec stores seven entries of 90 kcal with `copiedFrom` = the source and leaves the source unchanged (TV-039) | integration | P,B | BR-049, TV-039 | FX-03 | — | D4 | S3 | food | ready |
| T-314 | A repeat to 8 dates is refused as invalid with nothing stored and is never cut to 7 (TV-040) | integration | N,B | BR-049, TV-040 | FX-03 | — | D4 | S3 | food | ready |
| T-315 | The repeat dialog lists every destination date in a preview and stores nothing until Confirm; Cancel stores nothing (TV-041), at 390 and 1280 px | component | P,N | BR-049, BR-014, TV-041 | FX-03 | M-backend | D1 | S2 | food | ready |
| T-316 | Activity entries: the owner logs, revises, deletes and restores her own entries; a retry with the same operation id adds nothing; a stale revision answers with the current record; invalid values are refused with their field and never clamped or rounded; another account, a trainer with workouts shared and the anonymous role read and write nothing; a delete stays open after a health-consent withdrawal (D-494, D-514, BR-019, BR-042) | integration | P,N,B | D-514, D-494, BR-019, BR-042 | FX-01, FX-04 | — | D4 | S3 | strength | ready |
| T-317 | `validateActivity` returns the input normalized or every problem with its field in one answer (blank kind, 201 code points, note over 2,000, no measure, negative or fractional count, impossible date), `activityProblemKey` has a key for each, and the activity model imports no React or backend SDK (D-514) | unit | P,N,B | D-514, QG-03 | FX-08 | — | D1 | S1 | strength | ready |


### F-098 Customizable home dashboard

| Test | What it proves | Level | P/N/B | Covers | Fixtures | Mocks | Determinism | CI stage | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-318 | validateLayout returns each BR-050 kind (unknown type, wrong surface, size not allowed, duplicated singleton, fixed widget removed, invalid config, 25 widgets, over 8 KB) and never repairs or cuts the layout | unit | N,B | AC-F098-04, AC-F098-13, BR-050 | — | — | D1 | S1 | identity | ready |
| T-319 | moveWidget, resizeWidget, addWidget, removeWidget and defaultLayout return the expected list; reconcileLayout drops a widget of a disabled feature, and a pinned-client widget whose relationship is not in the connections or whose category is not shared, and reports each; the 2-column flow leaves a half row empty after an S before an M | unit | P,N | AC-F098-02, AC-F098-05, AC-F098-09, AC-F098-12, BR-050 | — | — | D1 | S1 | identity | ready |
| T-320 | Only the owner reads its rows for each surface; a direct insert, update or delete is refused; a trainer with every grant receives no client layout (BR-051) | integration | N | AC-F098-10, BR-051 | FX-01 | — | D4 | S3 | identity | ready |
| T-321 | set_dashboard_layout: a repeated operation id returns the stored result, a changed payload is operation_conflict, a stale base revision returns the current record, the server refuses every BR-050 kind, a 25th widget and a layout over 8 KB with nothing stored | integration | P,N,B | AC-F098-04, AC-F098-07, AC-F098-08, AC-F098-13, BR-050 | FX-01 | — | D4 | S3 | identity | ready |
| T-322 | A new account's Journal today shows the default layout equal to SCR-010 before F-098; one failing widget leaves the others usable; the workout widget is one tap from landing and has no Remove, at 390 and 1280 px | component | P,N | AC-F098-01, AC-F098-06, AC-F098-09 | FX-04 | M-backend | D1 | S2 | identity | ready |
| T-323 | Edit mode with buttons only: move, size, add, remove, reset and done; each change announced with focus on the toolbar; a stored widget of a disabled feature is reported; a stale save shows the conflict and the saved layout; a reload shows the saved layout, at 390 and 1280 px | component | P,N | AC-F098-02, AC-F098-03, AC-F098-05, AC-F098-07, AC-F098-08 | FX-04 | M-backend | D1 | S2 | identity | ready |
| T-324 | The trainer-home link on SCR-030 is absent with no client and no pending invitation and present with one accepted client; SCR-069 shows its own layout, not the client home; opened by URL with no client it shows the empty My clients widget; on SCR-069 "Mută sus" moves a widget, announces it and keeps focus on its toolbar | component | P,N | AC-F098-02, AC-F098-03, AC-F098-11 | FX-04 | M-backend | D1 | S2 | identity | ready |
| T-325 | A pinned-client widget stores only the relationship id; after the connection ends or the grant is revoked reconcile drops the widget before any client read and the message shows no client data; no trainer widget shows a total, average or count over client entries | component | N | AC-F098-12, AC-F003-04 | FX-04 | M-backend | D1 | S2 | identity | ready |

## Reverse index: acceptance criteria → tests

| Acceptance criterion | Tests |
| --- | --- |
| AC-F001-01 | T-001 |
| AC-F001-02 | T-002, T-211 |
| AC-F001-03 | T-003 |
| AC-F001-04 | T-004 |
| AC-F001-05 | T-286, T-291, T-293 |
| AC-F001-06 | T-287, T-310 |
| AC-F001-07 | T-288, T-292, T-293, T-310 |
| AC-F001-08 | T-289 |
| AC-F001-09 | T-290 |
| AC-F002-01 | T-006 |
| AC-F002-02 | T-007 |
| AC-F002-03 | T-008 |
| AC-F002-04 | T-009 |
| AC-F003-01 | T-010, T-011, T-012 |
| AC-F003-02 | T-013 |
| AC-F003-03 | T-014, T-272 |
| AC-F003-04 | T-015, T-265, T-312, T-325 |
| AC-F003-05 | T-016 |
| AC-F004-01 | T-021, T-022, T-193 |
| AC-F004-02 | T-023 |
| AC-F004-03 | T-024 |
| AC-F004-04 | T-025 |
| AC-F006-01 | T-027 |
| AC-F006-02 | T-028 |
| AC-F006-03 | T-029 |
| AC-F007-01 | T-030, T-033 |
| AC-F007-02 | T-031 |
| AC-F007-03 | T-032 |
| AC-F008-01 | T-034 |
| AC-F008-02 | T-035 |
| AC-F008-03 | T-036 |
| AC-F008-04 | T-037 |
| AC-F013-01 | T-038 |
| AC-F013-02 | T-039 |
| AC-F013-03 | T-040 |
| AC-F013-04 | T-041 |
| AC-F014-01 | T-044, T-045, T-192, T-194, T-212 |
| AC-F014-02 | T-046, T-193 |
| AC-F014-03 | T-047 |
| AC-F014-04 | T-048 |
| AC-F014-05 | T-049 |
| AC-F014-06 | T-051 |
| AC-F014-07 | T-052 |
| AC-F017-01 | T-058 |
| AC-F017-02 | T-059 |
| AC-F017-03 | T-060, T-194, T-311 |
| AC-F017-04 | T-061 |
| AC-F017-05 | T-062, T-065 |
| AC-F017-06 | T-063 |
| AC-F017-07 | T-064 |
| AC-F017-08 | T-229 |
| AC-F018-01 | T-066, T-194 |
| AC-F018-02 | T-067, T-192, T-212 |
| AC-F018-03 | T-068 |
| AC-F018-04 | T-069 |
| AC-F018-05 | T-070 |
| AC-F018-06 | T-071 |
| AC-F018-07 | T-072 |
| AC-F018-08 | T-230 |
| AC-F018-09 | T-231 |
| AC-F019-01 | T-075, T-076 |
| AC-F019-02 | T-076, T-077 |
| AC-F019-03 | T-078 |
| AC-F019-04 | T-079 |
| AC-F020-01 | T-083, T-192 |
| AC-F020-02 | T-084, T-194 |
| AC-F020-03 | T-085 |
| AC-F020-04 | T-086 |
| AC-F020-05 | T-087 |
| AC-F020-06 | T-088 |
| AC-F020-07 | T-089 |
| AC-F020-08 | T-090 |
| AC-F020-09 | T-232 |
| AC-F021-01 | T-094, T-095, T-192 |
| AC-F021-02 | T-096, T-193, T-194 |
| AC-F021-03 | T-097 |
| AC-F021-04 | T-098 |
| AC-F022-01 | T-100, T-194 |
| AC-F022-02 | T-101 |
| AC-F022-03 | T-102 |
| AC-F022-04 | T-103 |
| AC-F022-05 | T-104 |
| AC-F022-06 | T-105 |
| AC-F022-07 | T-233 |
| AC-F023-01 | T-109 |
| AC-F023-02 | T-110 |
| AC-F023-03 | T-111 |
| AC-F023-04 | T-112 |
| AC-F023-05 | T-113 |
| AC-F023-06 | T-114, T-194 |
| AC-F023-07 | T-115 |
| AC-F023-08 | T-116 |
| AC-F023-09 | T-234 |
| AC-F032-01 | T-121 |
| AC-F032-02 | T-122 |
| AC-F032-03 | T-123 |
| AC-F032-04 | T-124 |
| AC-F033-01 | T-126 |
| AC-F033-02 | T-127 |
| AC-F033-03 | T-128 |
| AC-F033-04 | T-129 |
| AC-F045-01 | T-131, T-194 |
| AC-F045-02 | T-132 |
| AC-F045-03 | T-133 |
| AC-F045-04 | T-134 |
| AC-F048-01 | T-137 |
| AC-F048-02 | T-138, T-193 |
| AC-F048-03 | T-139 |
| AC-F048-04 | T-140 |
| AC-F048-05 | T-246 |
| AC-F051-01 | T-141 |
| AC-F051-02 | T-143 |
| AC-F051-03 | T-144 |
| AC-F051-04 | T-147 |
| AC-F051-05 | T-148 |
| AC-F056-01 | T-153 |
| AC-F056-02 | T-154 |
| AC-F056-03 | T-155 |
| AC-F060-01 | T-156, T-194 |
| AC-F060-02 | T-157 |
| AC-F060-03 | T-158 |
| AC-F060-04 | T-159 |
| AC-F067-01 | T-162, T-194 |
| AC-F067-02 | T-163 |
| AC-F067-03 | T-164 |
| AC-F067-04 | T-165 |
| AC-F068-01 | T-166 |
| AC-F068-02 | T-167 |
| AC-F068-03 | T-168 |
| AC-F068-04 | T-169 |
| AC-F068-05 | T-235 |
| AC-F069-01 | T-170 |
| AC-F069-02 | T-171 |
| AC-F069-03 | T-172 |
| AC-F069-04 | T-173 |
| AC-F069-05 | T-236 |
| AC-F090-01 | T-237 |
| AC-F090-02 | T-238 |
| AC-F090-03 | T-239 |
| AC-F090-04 | T-240 |
| AC-F090-08 | T-241 |
| AC-F090-06 | T-238 |
| AC-F090-07 | T-239 |
| AC-F091-01 | T-248, T-256 |
| AC-F091-02 | T-248, T-257 |
| AC-F091-03 | T-249, T-254, T-257 |
| AC-F091-04 | T-249 |
| AC-F091-05 | T-247 |
| AC-F092-01 | T-250, T-258 |
| AC-F092-02 | T-250, T-259 |
| AC-F092-03 | T-251, T-255, T-258, T-259 |
| AC-F092-04 | T-252, T-259 |
| AC-F092-05 | T-253 |
| AC-F093-01 | T-269, T-276 |
| AC-F093-02 | T-270, T-276 |
| AC-F093-03 | T-270 |
| AC-F093-04 | T-275, T-277 |
| AC-F093-05 | T-274, T-277 |
| AC-F093-06 | T-271, T-278, T-279 |
| AC-F093-07 | T-272, T-279 |
| AC-F093-08 | T-273 |
| AC-F094-01 | T-261, T-266, T-267 |
| AC-F094-02 | T-261, T-266, T-267 |
| AC-F094-03 | T-262, T-266, T-267 |
| AC-F094-04 | T-264, T-268 |
| AC-F094-05 | T-263, T-267 |
| AC-F094-06 | T-265 |
| AC-F095-01 | T-280, T-284 |
| AC-F095-02 | T-281, T-284 |
| AC-F095-03 | T-280 |
| AC-F095-04 | T-283, T-285 |
| AC-F095-05 | T-285 |
| AC-F095-06 | T-282 |
| AC-F055-01 | T-300, T-301 |
| AC-F055-02 | T-300 |
| AC-F055-03 | T-301 |
| AC-F096-01 | T-302, T-305 |
| AC-F096-02 | T-302, T-305 |
| AC-F096-03 | T-302, T-305 |
| AC-F096-04 | T-303, T-305 |
| AC-F096-05 | T-304 |
| AC-F096-06 | T-302 |
| AC-F096-07 | T-306 |
| AC-F097-01 | T-307, T-308 |
| AC-F097-02 | T-307, T-308 |
| AC-F097-03 | T-307 |
| AC-F097-04 | T-308 |
| AC-F097-05 | T-309 |
| AC-F098-01 | T-322 |
| AC-F098-02 | T-319, T-323, T-324 |
| AC-F098-03 | T-323, T-324 |
| AC-F098-04 | T-318, T-321 |
| AC-F098-05 | T-319, T-323 |
| AC-F098-06 | T-322 |
| AC-F098-07 | T-321, T-323 |
| AC-F098-08 | T-321, T-323 |
| AC-F098-09 | T-319, T-322 |
| AC-F098-10 | T-320 |
| AC-F098-11 | T-324 |
| AC-F098-12 | T-319, T-325 |
| AC-F098-13 | T-318, T-321 |

## Reverse index: business rules → tests

| Business rule | Tests |
| --- | --- |
| BR-001 | T-044, T-053, T-054, T-056, T-057, T-243 |
| BR-002 | T-046, T-057 |
| BR-003 | T-047, T-064 |
| BR-004 | T-048, T-057 |
| BR-005 | T-049, T-050, T-057 |
| BR-006 | T-051, T-055, T-056 |
| BR-007 | T-044, T-045, T-054, T-056 |
| BR-008 | T-029, T-128 |
| BR-009 | T-027, T-028 |
| BR-010 | T-058, T-217 |
| BR-011 | T-059 |
| BR-012 | T-055, T-060, T-062, T-064 |
| BR-013 | T-126, T-127, T-129, T-130 |
| BR-014 | T-121, T-122, T-123, T-125 |
| BR-015 | T-073 |
| BR-016 | T-066, T-070, T-074, T-234, T-240 |
| BR-017 | T-068, T-074, T-147 |
| BR-018 | T-067, T-071 |
| BR-019 | T-018, T-021, T-023, T-024, T-026, T-092, T-104, T-118, T-124, T-220, T-221, T-222, T-223, T-244 |
| BR-020 | T-018, T-025, T-242 |
| BR-021 | T-075, T-077, T-078, T-080, T-081, T-082, T-202, T-220 |
| BR-022 | T-037 |
| BR-023 | T-003, T-010, T-011, T-012, T-019, T-020, T-097, T-101, T-106, T-224, T-228, T-238 |
| BR-024 | T-010, T-094, T-095, T-099, T-102, T-172, T-228, T-241 |
| BR-025 | T-015, T-239 |
| BR-026 | T-041, T-083, T-085, T-087, T-091, T-092, T-093 |
| BR-027 | T-006, T-083, T-086 |
| BR-028 | T-100, T-106, T-107, T-108 |
| BR-029 | T-103 |
| BR-030 | T-170, T-171, T-172 |
| BR-031 | T-166, T-167, T-169 |
| BR-032 | T-153, T-154, T-155 |
| BR-033 | T-137, T-138, T-139 |
| BR-034 | T-141, T-142, T-143, T-144, T-145, T-146, T-149 |
| BR-035 | T-150, T-234 |
| BR-036 | T-151 |
| BR-037 | T-156, T-157, T-158, T-161 |
| BR-038 | T-109, T-110, T-111, T-119 |
| BR-039 | T-070, T-109, T-112, T-119 |
| BR-040 | T-070, T-113, T-119 |
| BR-041 | T-115, T-116, T-119, T-222 |
| BR-042 | T-131, T-132, T-134, T-135 |
| BR-043 | T-162, T-163, T-164, T-165 |
| BR-044 | T-038, T-039, T-042, T-043, T-181 |
| BR-045 | T-133, T-136, T-217 |
| BR-046 | T-014 |
| BR-047 | T-001, T-003, T-120 |
| BR-048 | T-237, T-239, T-241 |
| BR-049 | T-313, T-314, T-315 |
| BR-050 | T-318, T-319, T-321 |
| BR-051 | T-320 |

## Reverse index: test vectors → tests

| Test vector | Tests |
| --- | --- |
| TV-001 | T-028, T-044 |
| TV-002 | T-044 |
| TV-003 | T-028 |
| TV-004 | T-050 |
| TV-005 | T-050 |
| TV-006 | T-049 |
| TV-007 | T-053 |
| TV-008 | T-048 |
| TV-009 | T-064 |
| TV-010 | T-051 |
| TV-011 | T-058 |
| TV-012 | T-059 |
| TV-013 | T-060 |
| TV-014 | T-054 |
| TV-015 | T-073 |
| TV-016 | T-066, T-067, T-240 |
| TV-017 | T-141, T-150 |
| TV-018 | T-142, T-150 |
| TV-019 | T-143 |
| TV-020 | T-145 |
| TV-021 | T-151 |
| TV-022 | T-021, T-022, T-024, T-026, T-223 |
| TV-023 | T-025 |
| TV-024 | T-109, T-110, T-111 |
| TV-025 | T-109 |
| TV-026 | T-010, T-011, T-012, T-094, T-101, T-224, T-238 |
| TV-027 | T-075, T-076, T-077, T-079 |
| TV-028 | T-131, T-132 |
| TV-029 | T-103 |
| TV-030 | T-144 |
| TV-031 | T-146 |
| TV-032 | T-129 |
| TV-033 | T-055 |
| TV-034 | T-234 |
| TV-035 | T-234 |
| TV-036 | T-232 |
| TV-037 | T-242 |
| TV-038 | T-242 |
