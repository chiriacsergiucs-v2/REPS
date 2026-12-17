# Context for the Reps feature plan (step S01)

Output of step S01 of `goals/reps-feature-plan.md`. Gathered 2026-12-11 on branch `claude/reps-feature-plan` at commit
`384a856`. Every fact carries `path:line` read in this session or the tool output it came from. Anything not read in this
session is tagged `[VERIFY]`. Language: English (`goals/reps-feature-plan.md:140`).

## 1. What can be reached

| Capability | Result | Evidence |
| --- | --- | --- |
| File access to the repository | Yes: read, write, search under `/home/user/REPS` | Tools used in this session |
| Web access | Yes through the agent proxy: `curl https://example.com` returned `HTTP 200` | Bash tool output, this session |
| Git remote | `origin` is `https://github.com/chiriacsergiucs-v2/REPS` (fetch and push); `git ls-remote --heads origin` listed remote branches | `git remote -v`, `git ls-remote` output |
| Current branch | `claude/reps-feature-plan`; tip `384a856` "Competitor research, feature-plan goal and 'run goals' entry point (#19)" | `git rev-parse`, `git log` output |
| Node | `v22.23.5`; `package.json:8-10` requires `>=24` and `.nvmrc:1` says `24`; every `pnpm` call prints "Unsupported engine" warnings; the checks still run | `node -v`, `package.json:8-10`, `.nvmrc:1` |
| pnpm | `10.28.0`, equal to `packageManager` at `package.json:7` | `pnpm -v` |
| Docker | Client `29.9.3` is installed; the daemon is NOT reachable ("failed to connect to the docker API at unix:///var/run/docker.sock"). So `pnpm test:sql` and `pnpm test:integration` cannot run here; CLAUDE.md says SQL tests then run in CI only (D-714) | `docker info` output; `CLAUDE.md:70-71` |
| Supabase CLI | A dev dependency (`supabase` 2.122.1) at `package.json:67`; needs Docker to start the local stack (`CLAUDE.md:70`) | `package.json`, `CLAUDE.md:70` |
| Connectors | The session lists Gmail, Supabase and Claude Docs connectors; none is needed for S01 and none was called | Session tool list |
| Web research rule | Only to verify a named library, service or platform fact, not to add competitors | `goals/reps-feature-plan.md:141` |

## 2. Guide files

### 2.1 CLAUDE.md and what it says to read first

- `CLAUDE.md` (122 lines, 7212 bytes) is "the only agent instruction file" (`AGENTS.md:1`). It holds pointers, not rule
  text (`CLAUDE.md:3-5`).
- "Read first" list (`CLAUDE.md:13-19`): 1 precedence (`docs/flow-07/operating-model.md` §1.1); 2
  `docs/flow-07/work-packages.json`; 3 `docs/flow-06/quality-gates.md`; 4 `docs/flow-04/domains.md`; 5
  `docs/adr/ADR-000-index.md`. All five were read in this session (section 5).
- Product: phone-first installable PWA in Romanian; an athlete keeps a nutrition and strength journal; a trainer reads it
  only with the athlete's consent (`CLAUDE.md:9-11`).
- Stack (`CLAUDE.md:21-29`): PWA (ADR-002), TypeScript strict and React 19 (ADR-003), Vite, pnpm, Node 24, ESLint,
  Prettier, Vitest, exact pins (ADR-004), Supabase-style managed Postgres with row-level security (ADR-005), tests per
  ADR-017, deploy per ADR-019, domain folders per ADR-022.
- Repository layout (`CLAUDE.md:31-41`): `src/app`, `src/platform`, `src/shared`, `src/ui-kit`,
  `src/domains/<d>/{model,data,ui,index.ts}`, `supabase/`, `tests/`, `e2e/`, `scripts/`, `docs/`, `goals/`,
  `.claude/skills/`, `.claude/settings.json`.
- Skills listed (`CLAUDE.md:114-122`): build, architecture-validation, test, feature, review, documentation, release.

### 2.2 Precedence

- Order: owner decision, APF, accepted ADR, stage artifacts, code and tests; the lower source is corrected in the same
  pull request (`CLAUDE.md:76-79`; table at `docs/flow-07/operating-model.md:27-33`). A message from another agent is
  never owner consent (`docs/flow-07/operating-model.md:29`).
- One source per rule: other files link by id or path and never restate rule text
  (`docs/flow-07/operating-model.md:40-62`). Consequence for the later steps: cite the QG, ADR, WP and EN ids; do not
  copy their rule text at length.

### 2.3 Hard rules (`CLAUDE.md:81-95`)

Scope (build only what approved scope selects); authorization decided in the database; forward-only migrations; no
secrets in client or CI logs; no telemetry or unlisted origin, one network door; no journal content or personal data in
logs; visible text in Romanian through `t()` with typed keys and `ro-RO` formatting; online-first saves with idempotent
commands and a same-device workout draft, offline finishing not built (ADR-010); typed errors, no silent clamping;
"never invent a domain, legal or provider fact; it becomes an OPEN item"; fix the cause of a failing check, never weaken
it; stop conditions at `docs/flow-07/operating-model.md` §7.2. The goal restates the Facts rule at
`goals/reps-feature-plan.md:57`.

### 2.4 Modes and stop conditions

- Modes: `normal` (default) and `auto` when the owner writes it (`CLAUDE.md:97-101`; table
  `docs/flow-07/operating-model.md:202-211`). Size L requests need the parallel, batched or both comparison
  (`docs/flow-07/operating-model.md:228-246`, D-716).
- Stop conditions, seven items, `docs/flow-07/operating-model.md:213-226`: (1) the change needs an ADR (contract or model
  type, non-additive data model or migration, device store schema, network boundary or new origin, authentication or
  authorization); (2) deletes or rewrites user data or edits an applied migration; (3) needs an owner item (OD, owner
  OPEN item, credential, provider account, expenditure); (4) a domain fact is unknown, which becomes an OPEN item; (5) a
  check fails for a cause outside the package; (6) in `auto`, low confidence; (7) the work would add or enable a feature
  outside the approved scope.
- Relevance to this goal: the goal writes proposals only and does not build, so stop condition 7 is met by the goal's own
  rule that nothing changes the approved scope (`goals/reps-feature-plan.md:36-39`).

### 2.5 Evidence and git rules

- "Pushed is not merged is not deployed is not live-verified"; a claim comes from a tool result in the session or says
  "unverified" (`CLAUDE.md:108-112`).
- One short-lived branch and one pull request per package; squash merge (`CLAUDE.md:103-106`). This goal instead commits
  on the session's working branch, one commit per step, and does not merge (`goals/reps-feature-plan.md:142`).

### 2.6 goals/README.md and the goal file

- `goals/README.md:3-16` defines `run goals`: a goal is resumable when it has a state file; run the first pending step;
  never rerun a `done` step; stop on `invalid` or `blocked`. The goal table is at `goals/README.md:20-24`; this goal is
  "Resumable, 34 steps" (`goals/README.md:22`).
- `goals/reps-feature-plan.md` (187 lines, 16794 bytes): How to run `:3-29`, Context `:31-39`, Inputs `:41-50`, Rules for
  every step `:52-70`, Steps table `:80-115`, field lists `:117-124`, Defaults `:126-142`, Agents `:144-151`, Checks
  `:153-178`, Limits (max loops 3 per step) `:180-182`, Report `:184-187`.
- Intermediate results live in `docs/research/work/` in the repo (`goals/reps-feature-plan.md:28-29`).

## 3. Conventions

### 3.1 Id schemes found in the repo

Method: `grep` over `docs/` plus the family tables in `scripts/check-refs.mjs:23-41` and `scripts/check-ids.mjs:12-31`.
"Highest" is the highest real number found in `docs/` by a script run this session; values ending in 99 or 999 in
`docs/flow-09/review-pass-5-hostile.md:124` are examples, not ids. `[VERIFY]` where the highest could not be told apart
from an example.

| Id scheme | Meaning | Defined where | Highest now |
| --- | --- | --- | --- |
| F-### | Feature | `docs/flow-02/features.json` (90 entries) and the register `docs/flow-02/feature-register.md:7-103` | F-090 |
| WP-### | Work package | `docs/flow-07/work-packages.json` (66 packages) and `docs/backlog.md` rows | WP-092 (numbers are not contiguous) |
| ADR-0## | Architecture decision | File names in `docs/adr/` (22 ADR files plus the index) | ADR-022 (`scripts/refs-allow.json:10` says ADR-023 is the next free number, not yet written) |
| QG-## | Quality gate | `docs/flow-06/quality-gates.md:30-60` | QG-27 |
| EN-# | Architecture enforcement check | `docs/flow-04/domains.md:232-250` | EN-8 (`domains.md:246`; the EN ids found in that file are EN-1 to EN-8) |
| T-### | Test | Matrix in `docs/flow-06/test-matrix.md` (checked by `scripts/check-coverage.mjs:26-39`) | T-245 |
| S0-S9 | CI stage | `docs/flow-06/test-matrix.md:53-58` and following | S9 |
| AC-F###-## | Acceptance criterion | `docs/flow-03/functional-specs.md` | AC-F090-07 |
| UIAC-SCR###-## | UI acceptance criterion | `docs/flow-05/` | UIAC-SCR055-02 |
| BR-###, TV-### | Business rule, test vector | `docs/flow-03/business-rules.md` | BR-048, TV-038 |
| D-### | Decision | `docs/apf/review.md` and `docs/flow-03/decisions.md` and other flow decision tables | D-803 |
| OD-# | Owner decision | `docs/adr/ADR-000-index.md:103-110` | OD-5 (OD-1 to OD-5) |
| OPEN-### | Open item | `docs/flow-03/decisions.md` | OPEN-404 |
| OA-## | Owner action | `docs/flow-07/work-packages.json` blockers | OA-16 |
| G-### | Gap (ledger) | `docs/gaps.md` (53 open rows) and `docs/gaps-archive.md` (32 rows); header `docs/gaps.md:3-7` says ids are never reused and unique across both files | G-115 (highest row id in the two ledgers; ids are not contiguous; a larger G number in `docs/flow-01` is a Furniture Builder id) |
| GAP-### | FLOW 01 knowledge gap | `docs/flow-01/gap-register.md` | GAP-006 (a higher number in the review pass is an example) |
| BL-### | Later backlog change | `docs/backlog.md:3-5` says one row per later change; no BL row exists yet (`grep '^| BL-'` found none) | none yet |
| RISK-###, TH-###, KA-###, LEG-##, SCR-###, CMP-### | Risk, threat, knowledge-audit item, legal item, screen, component | FLOW 06, 05 and 01 files | RISK-023, TH-048, KA-154, LEG-25, SCR-055, CMP-209 `[VERIFY]` for the last |
| SRC-##, APF-R## | Source manifest row, APF review finding | `docs/flow-01/source-manifest.md`, `docs/apf/review.md` | SRC-06, APF-R10 |
| RV#-### | FLOW 09 review item | `docs/flow-09/` | RV5-023 |
| SM-#, `[B:n]` | State model, baseline line citation | `docs/flow-03/state-models.md`; `[B:n]` must lie inside `docs/baseline/Reps-baseline.md` (`scripts/check-refs.mjs:70-78`) | not determined |

### 3.2 Collision risk for the goal's provisional ids

- The goal proposes `PF-001`, `PT-001`, `PA-001`, `PM-01` (`goals/reps-feature-plan.md:137-138`).
- `grep -rnE '\b(PF|PT|PA|PM)-[0-9]+'` over `goals docs src supabase scripts tests e2e .claude CLAUDE.md` found no
  occurrence outside `goals/reps-feature-plan.md`. No collision with an existing id today.
- Neither `check-refs` nor `check-ids` has a family for PF, PT, PA or PM (`scripts/check-refs.mjs:23-41`,
  `scripts/check-ids.mjs:12-31`). So these ids are not validated, not defined and cannot be flagged as undefined or
  duplicated by CI.
- Near-collisions to avoid: `PA-` is not a family, but `APF-R##` and `ADR-0##` are; the PA ids must not be written as
  `ADR-###`. The `PM` prefix does not collide with `WP`. A future owner-approved real id would be `F-###` (feature) or
  `WP-###` (package), which are checked.
- `T-###` collides in form with the goal's wish for task ids only if written without the `P` prefix; keep the `P`.

### 3.3 Domains (`docs/flow-04/domains.md:39-57`)

Table at `docs/flow-04/domains.md:44-54`, nine domains: identity (with `src/platform`), measurement, consent, food,
strength, coaching, transfer (import and export), discovery (deferred), commerce (deferred). Feature counts per domain at
`:56-57`: identity 3, measurement 1, consent 7, food 25, strength 19, coaching 14, transfer 6, discovery 6, commerce 9;
total 90. Allowed dependencies point inward toward identity and platform (`:41-42`). The scope manifest labels two
domains differently: "platform" for F-001 and F-004, "import" for F-023 and F-060 (`docs/flow-10/scope-manifest.md:32,35,47,54`);
`domains.md` calls these identity and transfer. This is a naming difference between two repo files, to be settled by the
precedence rule (stage artifacts, same rank; the file that owns the rule wins, `operating-model.md:32`).

Code that exists under `src/domains/`: coaching, consent, food, identity, strength, transfer. No `measurement`,
`discovery` or `commerce` folder exists in `src/domains/` (section 5.12).

### 3.4 Document conventions

- Headings: `# FLOW NN — Title` as the first line of stage artifacts (`docs/flow-02/feature-register.md:1`,
  `docs/flow-10/scope-manifest.md:1`, `docs/flow-07/operating-model.md:1`); `##` sections, `###` subsections;
  numbered sections in the operating model (`:21`, `:23`). Research files use `# Competitor features: ...`
  (`docs/research/competitor-features.md:1`).
- Tables: pipe tables with a header and separator row, `| --- |` separators (`docs/backlog.md:9-10`).
- Wrapping: prose is wrapped at about 120 columns (`.prettierrc:3` sets `printWidth` 120; single quotes; trailing commas
  all).
- Prettier does not format docs: `.prettierignore` ignores `docs/` and `goals/` (stage artifacts, goal files and
  reports). So `pnpm format:check` cannot fail on a file under `docs/research/`; it currently passes ("All matched files
  use Prettier code style!").
- Cross-references: ids, paths and `[B:n]` baseline citations; inline code for paths and ids.
- The research files mark unverified facts with `[VERIFY]`; 277 lines in the two research files contain the tag
  (`grep -n '\[VERIFY\]' docs/research/*.md | wc -l`).
- User story format used by the research files: "As a person tracking food, I want ..., so that ..." inside tree lines
  (`docs/research/competitor-features.md:193`); 81 lines in `competitor-features.md` and 60 in
  `top-apps-feature-trees.md` contain "As a " (`grep -c`). The goal asks for roles the repo already defines
  (`goals/reps-feature-plan.md:139`).

### 3.5 What the docs checks scan, and what would fail a file under docs/research/

| Check | Script | What it checks | Scans `docs/research/`? |
| --- | --- | --- | --- |
| `pnpm docs:check` | umbrella, `package.json:31` | Runs check:docs, check:features, check:refs, check:dashboard, check:integrated, check:scope, check:coverage, check:work-packages, check:ledgers in order | Via the scripts below |
| `check:docs` | `scripts/check-docs.mjs` | APF sha256 unchanged (`:11-14`); required stage files and headings (`:16-43`); unique ids in four registers (`:46-56`); GAP ids exist (`:59-62`); no unrendered `{{...}}` placeholder outside code in any `.md` or `.json` under `docs/` except `docs/flow-09/review-pass-*` (`:67-86`) | Yes, placeholder scan only (`:80-86`). A `{{x}}` token in prose under `docs/research/` fails. The TODO/TBD/FIXME check (`:42`) applies only to the required stage files, not to research files |
| `check:refs` | `scripts/check-refs.mjs` | Walks `docs/` for `.md` and `.json` (`:7-11`); skips `docs/baseline/`, the APF, `docs/flow-09/review-pass-*` and the integrated draft (`:13-19`); every cited id of families AC, BR, TV, OPEN, SCR, UIAC, CMP, T, TH, QG, RISK, WP, D, KA, LEG, GAP, OD, ADR, F must be defined somewhere or listed in `scripts/refs-allow.json` (`:23-41`, `:52-66`, `:79-91`); `[B:n]` citations must lie within `docs/baseline/Reps-baseline.md` (`:70-78`) | Yes. Any id of those families that I or a later step writes without an existing definition fails, for example a feature, decision, gate, test or package number above the current highest |
| `check:ids` | `scripts/check-ids.mjs` | Runs `git fetch origin main`, then fails when an id defined for the first time on this branch was also defined for the first time on `origin/main` with a different definition (`:98-155`); definition positions are the start of a table row, the start of a list item, or a heading (`:32-37`); scanned files are `docs/**/*.md` and `.json` minus baseline, APF, review passes (`:39-45`) | Yes, `docs/research/` is scanned. A row, list item or heading in a research file that starts with a family id (for example `| T-001 |` or a heading that begins with such an id) counts as a definition of it; later steps must not begin rows, list items or headings with an existing-family id |
| `check:coverage` | `scripts/check-coverage.mjs` | Every AC, BR, TV in FLOW 03 is covered by an active test in `docs/flow-06/test-matrix.md`; every active T-### belongs to exactly one work package (`:1-8`, `:12-16`) | No. It reads five fixed files only (`:12-16`) |
| `check:ledgers` | `scripts/check-ledgers.mjs` | Backlog and gaps format; every `G-###` cited anywhere in `docs/` exists in `docs/gaps.md` or `docs/gaps-archive.md` (`:4-6`, `:89-96`); Furniture Builder lines are exempt (`:19-20`) | Yes. A `G-###` that does not exist in the ledgers fails |
| `check:work-packages` | `scripts/check-work-packages.mjs` | Schema and graph of `work-packages.json` (`:1-8`) | No |
| `check:features`, `check:scope`, `check:integrated`, `check:dashboard` | `scripts/check-features.mjs`, `build-scope.mjs`, `build-integrated.mjs`, `build-dashboard.mjs` | Feature register totals, scope manifest, integrated document and dashboard are regenerated and compared | No file under `docs/research/` is read by them (`grep` for `research` in these scripts found nothing) |
| `pnpm format:check` | Prettier | Formats everything not ignored | No, `docs/` and `goals/` are ignored (`.prettierignore`) |

Consequences for later steps, all from the table above:

- Do not cite an id of a checked family that does not exist; write the number only if it is read from the repo, or write
  the id in prose without the full form, or use the provisional prefixes PF, PT, PA, PM, which are not checked.
- To mention a feature id of the register, check `docs/flow-02/features.json` (F-001 to F-090).
- Do not write `{{...}}` in prose outside backticks or fences.
- Write `T-###`-style placeholders without digits; `T-###` has no digits and is not matched.
- Deleting the two research files in S13 changes git status to `D`, so the docs-only matcher prints `false` and CI runs
  the full pipeline (`scripts/ci/docs-only-matcher.sh:7-8,32-40`; the matcher treats docs, goals and `*.md` as docs at
  `:32`). Only relevant if the owner later opens a pull request; the goal itself commits on the working branch.
- Current baseline: all of `pnpm docs:check`, `pnpm check:ids` and `pnpm format:check` passed in this session before the
  output file was written (see section 4 for the final run).

### 3.6 User roles defined by the repo (for the user story format)

- Actors in the journeys: "Client, trainer (visitor accounts belong to deferred discovery [B:28])"
  (`docs/flow-03/journeys.md:25`); consent journeys add "server" as an actor (`:53`, `:80`).
- One account type per person; "trainer" is a position in an accepted relationship, not a role or capability
  (`docs/flow-04/domains.md:46`, D-318 at `docs/flow-03/decisions.md:37`, D-414). Any account can issue invitations
  (`docs/flow-03/decisions.md:37`).
- `CLAUDE.md:9` says "athlete"; the specs and domains say "client". Not found: a file that states "athlete" equals
  "client" `[VERIFY]`.
- Roles for user stories, as the repo defines them: client (athlete), trainer, and for deferred discovery a visitor. The
  research stories use "a person tracking food" and similar (`docs/research/competitor-features.md:193`), so stories
  must be re-roled when carried into the Reps plan.
- Not found: any "As a <role>, I want ..." story in `docs/flow-02` to `docs/flow-06` or `docs/apf` (`grep -rn 'As a '`
  over those paths returned nothing). The repo's acceptance criteria are `AC-F###-##` lines in
  `docs/flow-03/functional-specs.md`.

## 4. Verification commands

From `CLAUDE.md:43-72` (Commands table; CI `.github/workflows/ci.yml` is the source of truth for passing).

| Check | Command | Runs in | Note |
| --- | --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | Local, S0 | Done by the orchestrator; dependencies installed |
| Lint | `pnpm lint` | Local, S0 | |
| Format check | `pnpm format:check` | Local, S0 | Goal check C2 (`goals/reps-feature-plan.md:159-161`); `pnpm format` fixes |
| Typecheck | `pnpm typecheck` | Local, S0 | |
| Docs check | `pnpm docs:check` | Local, S0 | Umbrella: `package.json:31` |
| Refs check | `pnpm check:refs` | Local, S0 | |
| Coverage | `pnpm check:coverage` | Local, S0 | |
| Id collisions | `pnpm check:ids` | Local, S0 | Needs `origin/main`; fetch worked in this session |
| Agent files | `node .claude/scripts/check-agent-files.mjs` | Local | `CLAUDE.md:71-72` |
| Unit, UI, full tests | `pnpm test:unit`, `pnpm test:ui`, `pnpm test` | S1, S2 | Not needed for docs steps |
| Build | `pnpm build` | Local, S4 | |
| SQL tests | `pnpm test:sql` | Local (Docker), S3 | Not runnable here: Docker daemon unreachable |
| E2E smoke | `pnpm test:e2e` | Local, S5 | |
| Licences, audit, workflows, quarantine, CI matchers | `pnpm check:licences`, `pnpm audit --audit-level high`, `pnpm check:workflows`, `pnpm check:quarantine`, `pnpm test:ci-matchers` | S0 | CI only |

Goal checks (`goals/reps-feature-plan.md:153-178`):

| Check | Command or evidence | When |
| --- | --- | --- |
| C1 docs consistent, no id collides | `pnpm docs:check && pnpm check:refs && pnpm check:ids && pnpm check:coverage` | After every step |
| C2 formatted | `pnpm format:check` | After every step |
| C3 scope-governing files untouched | `git diff --name-only origin/main...HEAD -- docs/flow-10/scope-manifest.md docs/flow-02/feature-register.md docs/flow-07/work-packages.json docs/adr/` prints nothing | After every step |
| C4 phase outputs complete | Independent reviewer's findings list empty or fixed and re-reviewed | After S13, S16, S23, S30, S34 |
| C5 every statement traces | Independent reviewer samples at least 20 entries per phase | After S13, S16, S23, S30, S34 |

CI stages S0 to S5 run on every pull request (`docs/flow-06/test-matrix.md:53-58`; `docs/flow-07/operating-model.md:139-147`).
The S0 job lists the same commands (`.github/workflows/ci.yml:45-71`). Max loops 3 per step (`goals/reps-feature-plan.md:182`).

## 5. Inputs named by the goal

Sizes from `wc -lc` (lines, bytes) run in this session. Headings from `grep -n '^#'`.

### 5.1 `docs/research/competitor-features.md`

Exists. 1018 lines, 124375 bytes. Headings to level 3 (the file has one level 1 heading):

| Line | Level | Heading |
| --- | --- | --- |
| 1 | 1 | Competitor features: Eat & Track |
| 18 | 2 | Eat & Track |
| 24 | 3 | A. Identity |
| 45 | 3 | B. Feature inventory |
| 116 | 3 | C. Change timeline |
| 155 | 3 | D. User appraisal of new features |
| 184 | 3 | E. Feature tree of user stories |
| 285 | 3 | F. Gaps and [VERIFY] items |
| 313 | 3 | G. Sources |
| 347 | 3 | Research log |
| 355 | 3 | Review (C3) |
| 363 | 2 | Store disambiguation (from report) |
| 373 | 3 | Disambiguation table (report) |
| 382 | 3 | Closing statement of the report |
| 386 | 3 | Excluded homonyms: sources (report, section G and works cited) |
| 406 | 2 | Eat and Track (Campbell Ventures LLC) (from report) |
| 410 | 3 | A. Identity |
| 426 | 3 | B. Feature inventory |
| 450 | 3 | C. Change timeline |
| 466 | 3 | D. User appraisal of new features |
| 470 | 3 | E. Feature tree of user stories |
| 525 | 3 | F. Gaps and [VERIFY] items |
| 535 | 3 | G. Sources (report) |
| 576 | 2 | Mero: Macro Meal Planner (from report) |
| 580 | 3 | A. Identity |
| 596 | 3 | B. Feature inventory |
| 619 | 3 | C. Change timeline |
| 637 | 3 | D. User appraisal of new features |
| 667 | 3 | E. Feature tree of user stories |
| 713 | 3 | F. Gaps and [VERIFY] items |
| 742 | 3 | G. Sources (report) |
| 813 | 3 | Our research (our own web search, not from the report) |
| 971 | 2 | Mero Aahar (softech Foundation / Shrijana Rijal) (from report) |
| 975 | 3 | A. Identity |
| 985 | 3 | B. Feature inventory |
| 989 | 3 | C. Change timeline |
| 993 | 3 | D. User appraisal of new features |
| 997 | 3 | E. Feature tree of user stories |
| 1001 | 3 | F. Gaps and [VERIFY] items |
| 1006 | 3 | G. Sources (report) |

Intro lines 3-16 state scope decisions and the report merge (`docs/research/competitor-features.md:3-16`). 81 lines
contain "As a " (`grep -c`). Level 4 headings were not listed `[VERIFY]` whether any exist below line 813.

### 5.2 `docs/research/top-apps-feature-trees.md`

Exists. 424 lines, 37305 bytes. Headings to level 3:

| Line | Level | Heading |
| --- | --- | --- |
| 1 | 1 | Competitor features: top food and exercise trackers (feature trees) |
| 6 | 2 | How the three apps were chosen |
| 25 | 2 | Review status |
| 32 | 2 | 1. MyFitnessPal |
| 34 | 3 | A. Identity |
| 44 | 3 | B. Feature inventory |
| 84 | 3 | E. Feature tree |
| 145 | 3 | F. Gaps and [VERIFY] |
| 156 | 3 | G. Sources |
| 168 | 2 | 2. YAZIO |
| 170 | 3 | A. Identity |
| 181 | 3 | B. Feature inventory |
| 214 | 3 | E. Feature tree |
| 271 | 3 | F. Gaps and [VERIFY] |
| 285 | 3 | G. Sources |
| 298 | 2 | 3. Lose It! |
| 300 | 3 | A. Identity |
| 310 | 3 | B. Feature inventory |
| 340 | 3 | E. Feature tree |
| 404 | 3 | F. Gaps and [VERIFY] |
| 418 | 3 | G. Sources |

Sections C and D are intentionally omitted (`docs/research/top-apps-feature-trees.md:25-30`). 60 lines contain "As a ".
Ranks 2 and 3 are the owner's choice from low-confidence evidence (`:23`). The file says the app ranking rationale is at
`:6-23` and the review notes at `:25-30` (matches S10's "ranking rationale and review notes").

### 5.3 `docs/flow-02/feature-register.md`

Exists. 397 lines, 33050 bytes. Headings: 1 `# FLOW 02 — Feature register`; 7 `## Register` (table of 90 rows
with columns ID, Name, Domain, Classification, Weighted score, Coverage, Depends on, Confidence, header at `:9`); 104
`## Totals` (106 By classification, 118 By domain, 133 By source, 140 Top 10 by weighted score); 155 `## Dependency
graph`; 241 `## Setup burden` (261 First-use friction, 272 Progressive-disclosure opportunities); 285 `## Deferral
rationale` (289 blocked (7), 301 deferred (15), 321 conditional (41)); 367 `## Minimum foundations`; 388 `## Incompatible
combinations`. Generated from `docs/flow-02/features.json`; "edit the JSON, not this table" (`:3`). Eligibility is not
approval (`:5`).

### 5.4 `docs/flow-10/scope-manifest.md`

Exists. 113 lines, 5989 bytes. Generated by `node scripts/build-scope.mjs` from `docs/flow-10/selection.json`; "Do not
edit by hand" (`:3-4`). Headings: 1 title; 6 `## Approval`; 13 `## Frozen source revision`; 28 `## Scope`; 60 `## Revised
plan`; 79 `## Blockers on in-scope packages`; 109 `## Acceptance baseline`. Scope: 27 selected features, table at
`:30-58` (F-001, F-002, F-003, F-004, F-006, F-007, F-008, F-013, F-014, F-017, F-018, F-019, F-020, F-021, F-022,
F-023, F-032, F-033, F-045, F-048, F-051, F-056, F-060, F-067, F-068, F-069, F-090). Approval: owner, 2026-12-09, "Select
all eligible features and start FLOW 10" (`:8-9`).

### 5.5 `docs/flow-04/domains.md`

Exists. 269 lines, 26352 bytes. Headings: 1 title; 17 `## Method` (28 Reassignments from `features.json`); 39 `##
Domain table` (59 Notes on the edges, 77 V1 TypeScript edges, 92 Derived values); 98 `## Domain dependency graph`; 144
`## System context`; 163 `## Proposed repository tree`; 232 `## Enforcement`; 251 `## Validation`; 262 `## Open items
for the second pass (after FLOW 03)`.

### 5.6 `docs/adr/ADR-000-index.md`

Exists. 135 lines, 11275 bytes. Headings: 1 title; 14 `## Register` (22 ADRs, rows at `:18-39`: ADR-001 System shape
to ADR-022 Repository and boundaries); 44 `## Dependency order`; 103 `## Owner decisions required` (OD-1 to OD-5); 113 `##
Gate B status (first pass)`; 119 `## Revision 2026-12-08 (FLOW 04 second pass)`; 128 `## Revision 2026-12-09 (FLOW 09,
corrections-A)`. Status mix from the register rows: ADR-005, ADR-008, ADR-018, ADR-020 "Accepted (owner, 2026-12-09)";
ADR-021 "Proposed (owner decision required)" (`:38`); the rest Accepted (autonomous). The directory
`docs/adr/` holds 23 entries (`ls | wc -l`: the index and 22 ADR files).

### 5.7 `docs/flow-07/work-packages.json`

Exists. 3250 lines, 133434 bytes. A JSON array of 66 objects, WP-001 to WP-092 (`python3` this session). Keys per
object: id, phase, featureIds, objective, justification, dependsOn, decisions, boundaries, expectedModules, contracts,
tests, acceptance, evidence, risks, rollback, docs, parallelizable, size, blockedBy. Packages per phase: phase 0: 5,
1: 5, 2: 10, 3: 30, 4: 7, 5: 7, 6: 2. First package `docs/flow-07/work-packages.json:3`; last (`WP-092`) `:3195`.
`WP-001` is the owner decisions package (`:3-12`).

### 5.8 `docs/flow-07/operating-model.md`

Exists. 311 lines, 35993 bytes. Headings: 1 title; 21 `## 1. Instruction precedence and the one-source rule` (23
§1.1, 40 §1.2); 64 `## 2. Roles`; 78 `## 3. Lifecycle`; 106 `## 4. Branching, pull requests and merging` (108 §4.1, 117
§4.2, 126 §4.3); 139 `## 5. CI and quality gates` (150 §5.1); 185 `## 6. Release, deployment and evidence`; 200 `## 7.
Flow modes and stop conditions` (202 §7.1, 213 §7.2, 228 §7.3); 248 `## 8. Practice adoption register`; 290 `## 9.
Decisions of this document`.

### 5.9 `docs/backlog.md`

Exists. 76 lines, 16991 bytes. One heading (`:1 # Backlog`). A table `| ID | Item | Status | Evidence |` (`:9`), 66
rows WP-001 to WP-092 (`pnpm check:ledgers`: "66 backlog rows"). Statuses: Not started, In progress, Partially done,
Blocked, Done (`scripts/check-ledgers.mjs:12`). `WP-092` is "Not started" (`docs/backlog.md:76`).

### 5.10 `docs/gaps.md`

Exists. 66 lines, 24096 bytes. One heading (`:1 # Gaps ledger`). Table columns ID, Item, Blocker, Unblocked by, Cost,
Status, Evidence (`:11`). 53 open `G-###` rows here; `docs/gaps-archive.md` holds 32 (`grep -c '^| G-'`); ledger check
reports "85 gap ids (53 open)".

### 5.11 `docs/flow-06/quality-gates.md`

Exists (also read first by CLAUDE.md). 73 lines, 16874 bytes. Headings: 1 title; 15 `## Furniture Builder friction
avoided (§Q)`; 30 `## Gates` (QG-01 to QG-27); 62 `## Gate-to-stage map`.

### 5.12 `src/`

Exists. 176 files, 16585 lines, 632139 bytes (`find`, `wc`). Tree summary, file counts per directory (direct files):

| Directory | Files | Note |
| --- | --- | --- |
| `src` | 2 | `main.tsx`, `vite-env.d.ts` |
| `src/app` | 29 | shell, router, feature registry (`features.ts`), routes and screens per domain (`routes-*.ts`, `screens-*.tsx`) |
| `src/app/pwa` | 3 | |
| `src/app/routes` | 2 | |
| `src/platform` | 2 | `config.ts`, `logger.ts` |
| `src/platform/backend` | 1 | `index.ts` |
| `src/platform/commands` | 1 | `index.ts` |
| `src/platform/device-store` | 1 | `index.ts` |
| `src/platform/i18n` | 8 | `ro.ts` and `ro-coaching`, `ro-food`, `ro-journal`, `ro-security`, `ro-strength`, `ro-transfer` |
| `src/shared` | 5 | `decimal.ts`, `errors.ts`, `ids.ts`, `result.ts`, `time.ts` |
| `src/ui-kit` | 19 | shared components |
| `src/domains/coaching` | 1 + data 1, model 4, ui 5 | |
| `src/domains/consent` | 1 + data 1, model 4, ui 15 | |
| `src/domains/food` | 1 + data 2, model 5, ui 10 | |
| `src/domains/identity` | 1 + data 1, model 3, ui 5 | |
| `src/domains/strength` | 1 + data 3, model 12, ui 10 | |
| `src/domains/transfer` | 1 + data 1, model 6, ui 9 | |

Domain folders present: coaching, consent, food, identity, strength, transfer. Absent: measurement, discovery, commerce.
Not read in this step: the content of any `src/` file `[VERIFY]` (S17 does that).

### 5.13 `supabase/`

Exists. 54 files, 6030 lines, 418310 bytes (excluding `supabase/.temp`). Tree summary: `supabase` 2 files
(`config.toml` and `.gitignore`); `supabase/migrations` 22 files from `20261209000100_identity_foundation.sql` to
`20261212000300_strength_finish_serialize.sql` (identity, measurement, consent, food, strength, transfer, coaching
areas); `supabase/scripts` 3 (`check-migrations.sh`, `scan-log-markers.sh`, `sql-test-summary.sh`);
`supabase/templates` 1; `supabase/tests` 25 (pgTAP-style SQL tests such as `authorization_four_states.sql`,
`rls_everywhere.sql`, `food_entries.sql`, `coaching_notes.sql`, plus `data_paths.json` and psql helpers); `supabase/.temp` 1.

### 5.14 Other repo files the goal's checks rely on

- `docs/flow-02/features.json`: 90 features F-001 to F-090 (`python3`).
- `docs/flow-06/test-matrix.md`: CI stage table S0 to S9 (`:53-58` and following).
- `scripts/refs-allow.json` (11 lines): allowlist of ids cited without definition; reasons required (`:1-2`).
- `.claude/settings.json`: allow-list of the Commands table commands only (`:1-20`).

## 6. Earlier work on this goal

- `goals/reports/`: `competitor-features-2026-12-11.md` (2936 bytes), `reps-v1-flow-2026-12-08.md` (3774 bytes),
  `reps-v1-flow-checks.json` (2979 bytes). No report named `reps-feature-plan-*.md` exists.
- The competitor goal's report (`goals/reports/competitor-features-2026-12-11.md:1-25`): result for Eat & Track only,
  checks C1 to C4, known limits (Google Play listing returned only a title; 2026 years in the App Store history are
  inferred and tagged; reviews limited to 10 English App Store reviews), and an extension to the top 3 apps.
- Git log for `goals/` and `docs/research/` (`git log --format='%h %ad %s' --date=short -- goals docs/research`): `384a856`
  2026-12-11 "Competitor research, feature-plan goal and 'run goals' entry point (#19)", `a24acf7` 2026-12-09 "FLOW 11
  and FLOW 12: foundation and vertical slices (#3)", `3c3e45b` 2026-12-09 "Reps V1 APF: FLOW 01-09 and dashboard on Pages (#1)".
  `docs/research/` itself first appears in `384a856`; the earlier two commits touch `goals/` only `[VERIFY]` (the log
  filter combined both paths).
- State file `goals/reps-feature-plan.state.json`: 34 steps, all `pending` (Counter run this session); S01 `needs: []`,
  `commit: null`.
- `docs/research/work/` did not exist before this step (`ls` returned "No such file or directory").
- Working tree at start: `git status --short` printed nothing.

## 7. Not found

| Fact looked for | Where looked | Result |
| --- | --- | --- |
| A running Docker daemon | `docker info` | Not found: daemon unreachable; SQL tests cannot run locally |
| Node 24 | `node -v` | Not found: Node is v22.23.5 |
| Any existing PF, PT, PA or PM id | `grep -rnE '\b(PF\|PT\|PA\|PM)-[0-9]+'` over goals, docs, src, supabase, scripts, tests, e2e, .claude, CLAUDE.md | Not found (good: no collision) |
| A check family for PF, PT, PA, PM | `scripts/check-refs.mjs:23-41`, `scripts/check-ids.mjs:12-31` | Not found: these ids are not validated |
| A `BL-###` row in the backlog | `docs/backlog.md` | Not found |
| An "As a <role>, I want" story in the repo's own specs | `grep -rn 'As a '` over `docs/flow-02` to `docs/flow-06` and `docs/apf` | Not found |
| A statement that "athlete" equals "client" | `CLAUDE.md`, `docs/flow-03/journeys.md`, `docs/flow-04/domains.md` | Not found |
| A goal report for this goal | `goals/reports/` | Not found |
| Earlier output of this goal | `docs/research/work/` | Not found: directory did not exist |
| A written definition of the id family list outside the scripts | `docs/flow-07/`, `docs/flow-06/quality-gates.md` (QG-11 row mentions "every cited id") | Not itemised `[VERIFY]` |
| EN ids beyond EN-8 | `grep -o 'EN-[0-9]*' docs/flow-04/domains.md` | Not found (EN-304 matched is a different token, part of an OPEN or D id `[VERIFY]`) |
| Content of `src/` and `supabase/` files | Not read in S01 | `[VERIFY]` until S17 |
| Web pages for libraries or services | Not needed in S01 | One fetch only (example.com) to test access |
