# Engineering reference: transferable practices from Furniture Builder

## 0. Scope, method and evidence rules

- **Source audited:** `chiriacsergiucs-v2/furniture-builder`, local checkout at `/home/user/furniture-builder`, commit
  `007b68ac83b67b4821af0436349e2b2cf787c973` (2026-12-09). The audit was read-only; nothing in that repository was
  changed.
- **Purpose:** to list the development practices that RitM, a new and empty project, could adopt, and to say for each one
  whether it transfers as is, needs adapting, or is specific to Furniture Builder.
- **Citation style:** `path:line` relative to the Furniture Builder root. If something was looked for and not found, the
  entry says "not found in the repo".
- **Evidence classes:**
  - **Configured:** enforced by a configuration or executable file (`.claude/settings.json`, `.github/workflows/*.yml`,
    `package.json`, `scripts/*.py`, ESLint or Vite configuration).
  - **Documented:** stated only in prose (`CLAUDE.md`, a `SKILL.md`, an agent file or a README). Nothing executes it.
  - **Demonstrated:** shown to have run by git history or by an artifact committed to the repo. The CI run history was
    not checked here, because another agent checks it.
- **Limits of the Demonstrated evidence.** The clone is shallow (`git rev-parse --is-shallow-repository` returned `true`)
  and holds only 50 commits, dated 2026-12-05 to 2026-12-09. All 50 are single-parent commits that GitHub committed,
  with a `(#NNN)` suffix: for example `007b68a` (#446) and `893d133` (#441). That is the pattern of squash merges.
  Anything older can only be cited from documents, such as the retros.
- **Size of the inspected surface:**
  - `CLAUDE.md`: 424 lines, 39,343 bytes.
  - 38 skill directories under `.claude/skills/`.
  - 40 agent files: 26 kit workers in 8 area folders, plus 14 `ecc-*` agents.
  - 21 files in `scripts/`.
  - 5 workflows.
  - 256 entries in `tests/`, of which 131 are jsdom find-it tests.
  - 111 browser scripts at `tools/*/find-it*.mjs`.
  - 3 pending ADRs and 310 done ADRs.
  - 526 backlog rows.
  - 143 open gaps and 463 archived gaps.

### 0.1 Summary matrix

| # | Practice group | Main evidence | RitM |
| --- | --- | --- | --- |
| A | Lifecycle and flow modes (normal / ff / auto / burst) | Documented | Adapt |
| B | Branching, pull requests, merging | Documented + Demonstrated (squash PRs) | Transfer (simplified) |
| C | CI gates (single `verify` aggregator, path filters, id check) | Configured | Transfer pattern, adapt jobs |
| D | Deploy (deploy after CI on the tip commit only) | Configured | Adapt (target differs) |
| E | ADR process (template, scripts, immutability) | Configured (check-docs) + Documented | Transfer |
| F | Ledgers (backlog, gaps, ids, evidence gates) | Configured + Demonstrated | Transfer, start lean |
| G | Claude Code hooks and permissions | Configured | Transfer selectively |
| H | Skills | Documented (+ helper scripts Configured) | Adapt a core subset |
| I | Agents and orchestration | Documented | Adapt; do not import wholesale |
| J | Goal runner | Configured (helper) + Demonstrated (reports) | Transfer |
| K | Testing strategy (unit, fuzz, find-it jsdom, browser, boundaries) | Configured | Adapt to the RitM stack |
| L | i18n translation rule | Configured (type-checked) + Documented | Transfer only if RitM is multilingual |
| M | Dependency tooling | Configured | Transfer |
| N | Docs checks | Configured | Transfer |
| O | Retros and rule citation | Documented + Demonstrated | Transfer |

## A. Lifecycle and flow modes

### A1. One build flow with three modes (normal, `ff`, `auto`)

- **Purpose.** Every request follows one path, and a mode changes only the gates: questions, checks and landing. There is
  one flow rather than one flow per mode.
- **Trigger.** The user writes a mode word (`ff`, `auto`). It applies to that one request only, and the next request
  returns to the default.
- **Inputs:** the request in the user's words.
- **Outputs:** a branch, one backlog row, a pull request (or a landing on `main`), and a reply in a fixed shape.
- **Prerequisites:** the `build` skill and the _Flow modes_ table in `CLAUDE.md`.
- **Validation:** the local checks (A1 step 5). CI is the source of truth.
- **Evidence:** Documented.
- **Citations:**
  - The mode table: `CLAUDE.md:206-224`.
  - The steps: `.claude/skills/build/SKILL.md:12-54`.
  - `ff` and `auto` are thin skills that only set the mode: `.claude/skills/ff/SKILL.md:8-11` and
    `.claude/skills/auto/SKILL.md:8-12`.
  - The default flow steps: `CLAUDE.md:176-190`.
- **The steps of the flow:**
  1. Read the request.
  2. Decide whether an ADR is needed.
  3. Ask questions only when confidence is low.
  4. Build the smallest slice.
  5. Run the checks.
  6. Add a backlog row.
  7. Commit.
  8. Land.
  9. Reply.

  Source: `.claude/skills/build/SKILL.md:18-54`.
- **RitM: Adapt.** Keep the single flow and the per-request mode word. Start RitM with two modes, normal and `auto`. Add
  `ff` only if a "light checks plus approval" path proves useful.

### A2. Stop conditions

- **Purpose.** These are hard brakes that apply even in autopilot.
- **Trigger:** any of the following.
  - The change needs an ADR.
  - The change deletes or rewrites saved data.
  - The change needs the network.
  - A physical fact is unknown.
  - A check fails for a cause that is not yours to fix.
  - In `auto` mode, confidence is low.
- **Output:** stop, report, and do not land.
- **Evidence:** Documented.
- **Citations:** `CLAUDE.md:231-233` and `.claude/skills/build/SKILL.md:56-59`.
- **RitM: Transfer.** Rewrite the domain triggers ("physical fact", "saved designs") as RitM's own irreversible and
  unknown-fact categories.

### A3. Burst mode and the catch-up debt loop

- **Purpose.** Allows fast pushes that skip slow steps, while logging every skip as debt that is paid later.
- **Trigger.** The `burst` toggle, which is on and is now the default mode (`CLAUDE.md:212-215` and `CLAUDE.md:323`).
- **Inputs:** the `auto` path.
- **Outputs:** a marker on the backlog row in the form
  `burst-skipped: <item> (burst, YYYY-MM-DD; blocker: …; cost: S|M|L)` (`CLAUDE.md:349-351`).
- **Validation.** `scripts/ledger_gates.py:18-35` fails `docs:check` when a marker lacks its blocker or cost, or when a
  row marked Done still carries debt words.
- **Paying the debt.** The `catch-up` skill handles it: it lists the markers, branches from `origin/main`, pays the items
  in dependency order and turns rows Done only with evidence (`.claude/skills/catch-up/SKILL.md:16-42`).
- **Evidence:** Configured (the gate) and Demonstrated.
  - Commit `893d133` (#441) reads "Pays 6 burst-skipped markers … turns N465, N491 and N504 Done, and records G-693".
  - Commit `ecd7ac6` (#422) is "Pay burst debt with live browser runs".
- **RitM: Adapt.** The debt-marker format and its lint are valuable. Making burst the _default_ conflicts with other rules
  (see section Q). Keep it opt-in.

### A4. Toggleable rules

- **Purpose.** Named rules can be switched on or off without deleting their text. Each change records the date and the
  user's words.
- **Evidence:** Documented.
- **Citations:** `CLAUDE.md:309-323`. There are 5 toggles: `snapshot-before-tests` is off, and `find-it-jsdom-default`,
  `browser-on-demand`, `auto-open-pr` and `burst` are on.
- **RitM: Transfer.** This is a cheap way to keep history. Cap the number of toggles.

### A5. Reply contract and general conduct

- **Purpose.** Replies are honest and come outcome-first.
- **The rules:**
  - **R4.** The reply opens with where to click and whether the change is live (`CLAUDE.md:285`).
  - **Decided and Skipped this iteration.** The reply lists what was decided and what was skipped
    (`CLAUDE.md:188-190`).
  - **Request ledger** (`CLAUDE.md:292-294`).
  - **Completion is a test.** An incomplete reply opens with `PARTIAL: X of Y built, blocked by Z`
    (`CLAUDE.md:295-297`).
  - **Claims need evidence,** and a subagent's report is never stated as checked (`CLAUDE.md:298-299`).
  - **Stop honestly** (`CLAUDE.md:300-302`).
  - **No avoidance (R2)** (`CLAUDE.md:273-274`).
  - **The pushed ≠ merged ≠ deployed ≠ live-verified ladder** (`CLAUDE.md:394-395`).
- **Evidence:** Documented. Two Stop hooks partly enforce it (section G).
- **RitM: Transfer.** These are the most portable rules in the repository.

### A6. Questions and picks

- **Purpose.** Ask only when confidence is low, decide the obvious choices, and record the decisions.
- **The rules:**
  - Ask at most about 4 questions, in one batch (`CLAUDE.md:180-182`).
  - "Always pick": an obvious choice is taken without asking and listed as a numbered pick. The agent always asks when an
    option is hard to undo (`CLAUDE.md:370-374`).
  - Recommend the option closest to the request, not the simplest one (`CLAUDE.md:402-404`).
  - "Cover small leftovers": items of size S or smaller are built rather than listed (`CLAUDE.md:382-387`).
- **Evidence:** Documented. One retro applies these rules: `docs/retros/2026-12-06-move-alone-avoidance.md:15-45`.
- **RitM: Transfer.**

---

## B. Branching, pull requests and merging

| Practice | Purpose | Trigger | Evidence | Citations | RitM |
| --- | --- | --- | --- | --- | --- |
| Session branch, never work on `main` | Isolation | Every request | Documented | `CLAUDE.md:406-410`; `build/SKILL.md:25-27` | Transfer |
| Open the pull request automatically after checks pass (toggle `auto-open-pr`) | Visibility | Push | Documented | `CLAUDE.md:410-413`, `CLAUDE.md:322` | Transfer |
| Landing: fast-forward `HEAD:main` only, or a ready pull request with auto-merge in cloud sessions; never force-push `main` | Safe landing | `ff`, `auto` or burst | Documented | `CLAUDE.md:226-230`; `build/SKILL.md:44-47` | Transfer |
| Merge only on the user's instruction; burst automerges on green | Consent | Merge | Documented | `CLAUDE.md:414-416`, `CLAUDE.md:346-348` | Adapt (pick one rule) |
| Squash merges with `(#PR)` subjects and the backlog id in the title | Traceable history | Merge | Demonstrated | git log: all 50 commits single-parent, committer GitHub, e.g. `007b68a` "(N508) (#446)" | Transfer |
| One ADR, one pull request; a stacked pull request for dependent ADRs; exception for `ui-rework` | Reviewable units | ADR work | Documented + Demonstrated | `CLAUDE.md:303-307`; `69d1d53` (#403) adds `docs/adr-done/ADR-311-…` and `docs/adr/README.md` together | Transfer |
| Ship commit message `Ship ADR-NNN: <title> — mark implemented` | CI hook for ship-only pull requests | Ship | Configured (`ci.yml:36-37` matches it) | `CLAUDE.md:418`; `ship-adr/SKILL.md:52` | Adapt |
| `babysit` drives a pull request to merged, only when the user asks | Unattended CI repair | User asks | Documented | `.claude/skills/babysit/SKILL.md:14-80`; `CLAUDE.md:410-413` | Adapt |
| Commit attribution trailers (`Co-authored-by`, `Claude-Session`) | Provenance | Commit | Demonstrated | `git show 893d133` body | Transfer |
| Pull request template | Not applicable | Not applicable | **not found in the repo** (`.github/` holds only `workflows/`) | Not applicable | Add one in RitM |

---

## C. CI gates (`.github/workflows/ci.yml`)

- **Purpose.** CI is "the source of truth for what passing means" (`CLAUDE.md:72-73`, `CLAUDE.md:76`).
- **Triggers:** `pull_request`, and `push` to `main` (`ci.yml:3-7`).
- **Concurrency.** A newer run cancels older ones on a pull request. Runs on `main` get one group per commit
  (`ci.yml:12-16`).
- **Evidence:** Configured.

| Job | Purpose | Lines | RitM |
| --- | --- | --- | --- |
| `ship-check` | Sets `skip` for "Ship ADR-" heads, and `docs_only` / `core_only` from the changed-file list (gh compare API). A deleted or renamed path, 300 or more files, or an API error forces the full run. | `ci.yml:21-104` | Adapt: the path filters are worth it, but the ship skip is not (see section Q) |
| `ship-docs-check` | A ship pull request still runs `check-docs.py` | `ci.yml:108-114` | Adapt |
| `checks` | lint (skipped on docs-only) → `format:check` → `typecheck` (incremental `tsc -b` cache) → `docs:check`; caches saved only on `main` | `ci.yml:116-175` | Transfer |
| `test` | 3-shard matrix (`--shard=N/3`); a core-only pull request runs `vitest --changed HEAD^1` | `ci.yml:177-208` | Transfer the sharding; adapt the "changed" heuristic |
| `id-check` | Hard check: an id the branch added already exists on `main` → fail | `ci.yml:210-222` | Transfer (with F3) |
| `build` | `vite build`, then bundle budget tests with `REQUIRE_DIST=1` (first-paint chunk, precache, Cyrillic budget) | `ci.yml:224-246` | Adapt: budget tests are a good pattern |
| `verify` | The **single aggregate check** that merge rules wait on; runs under `always()` and accepts "skipped" for test and build only on docs-only changes | `ci.yml:248-267` | Transfer: make it the only required status |

**Matcher tests.** The shell matchers are delimited by `# BEGIN/END docs-only matcher` and `core-only matcher`
(`ci.yml:55-93`). Python tests run them: `scripts/test_ci_docs_only.py` and `scripts/test_ci_core_only.py`, executed by
`docs:check` (`package.json:30`). Testing CI logic itself is a transferable idea.

**Supply chain.** Every action is pinned by commit SHA with a version comment, for example
`actions/checkout@d23441a… # v6` (`ci.yml:113`). Every workflow sets `permissions: contents: read` (`ci.yml:9-10`).
This should transfer.

---

## D. Deploy

| Practice | Purpose | Trigger | Inputs → outputs | Validation | Evidence | Citations | RitM |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Deploy only after CI succeeds on a push to `main` | Run checks once per merge | `workflow_run` of CI, completed, on `main`; or a manual dispatch | `dist/` → GitHub Pages | The `latest` job deploys only if the run's sha equals the current `main` tip, so an older run never overwrites a newer tree | Configured | `deploy.yml:4-36` | Transfer the pattern |
| Build the verified sha, not the moving `main` | Reproducibility | Deploy | `head_sha` | Checkout ref | Configured | `deploy.yml:42-45` | Transfer |
| Long Pages timeout (30 min) after an incident | Resilience | Deploy | Not applicable | Not applicable | Configured; incident cited inline (run 42070761861) | `deploy.yml:67-72` | Transfer the habit of citing incidents in comments |
| Public build variables with a hard-coded publishable fallback | Not applicable | Build | `VITE_SUPABASE_*` | "Never a secret or service key here" | Configured | `deploy.yml:51-56` | Do not transfer (app-specific) |
| Secret-gated function deploy: missing secrets → a notice, then pass | Optional backend | Push to `supabase/functions/assistant/**` | Not applicable | `ready` output | Configured | `deploy-assistant.yml:1-38` | Adapt if RitM has a backend |
| Data-refresh workflows open a pull request and never push to `main`; the input URL is validated as https | Safe data updates | Manual dispatch | Seller export → branch + pull request | `case https://*` | Configured | `seller-prices.yml:1-39`; `seller-pictures.yml:43-62` | Adapt (the pattern transfers, the content does not) |
| Live-verify after merge by visible text, reporting where to click | Proves deployed ≠ live | After merge | Not applicable | Human or browser | Documented; Demonstrated by `4f0d172` (#439) and `f9aa96c` (#435) "live-verified" | `CLAUDE.md:105-108` | Transfer |

---

## E. ADR process

| Item | Detail | Evidence | Citations |
| --- | --- | --- | --- |
| When an ADR is required | Only for a model or type change, the design document, the storage schema or the network boundary, or when the user asks. Everything else needs one backlog row. | Documented | `CLAUDE.md:192-195`, `CLAUDE.md:186` |
| Location and status | `docs/adr/` holds Pending or `Deferred (<reason>)`. `docs/adr-done/` holds Implemented or `Rejected (<reason>)`. | Configured (`check-docs.py:28-51` validates folder against status) | `docs/adr/README.md:12-18` |
| Template | Header lines (`Status`, `Date`, `Depends on`, `Design`, `Backlog`, optional `Acceptance`) are machine-read. Sections: Context (the user's words), Decision, Alternatives, Scope (out of scope cites a G id), Consequences, Done when (checkboxes), Open questions. | Configured (parsed by the scripts) | `docs/adr/_template.md:1-67` |
| Size cap | About 110 lines, about 6.5 KB, at most 8 Done-when items; bigger means split. `next-adr.sh` prints `OVERSIZED=`. | Documented + helper | `docs/adr/README.md:31`; `next-adr/SKILL.md:49-55` |
| Lifecycle scripts | `new-adr.sh` takes the next free number (it also looks at `origin/main`) and appends an index row. `next-adr.sh` picks the lowest Pending ADR whose dependencies are all in `adr-done/`. `ship-adr.sh` sets the status and date, runs `git mv`, rewrites links, sets the README row to `✅ Implemented` and marks the gaps Done. | Configured (shell helpers) | `new-adr/SKILL.md:32-43`; `next-adr/SKILL.md:38-41,45-50`; `ship-adr/SKILL.md:34-44` |
| Build and ship in the same pull request | No separate ship pull request | Documented + Demonstrated (`69d1d53` #403, `939f265` #412 add files to `docs/adr-done/`) | `CLAUDE.md:197-198` |
| Immutability and authority | Implemented ADRs are never edited; a new ADR links the old one. Authority order: user decision › implemented ADR › code and tests › discussion › proposal. | Documented | `CLAUDE.md:201-204`; `docs/adr/README.md:23-25` |
| Recommendations are not decisions | An unanswered open question blocks the work. An ADR blocked by open questions is `Deferred`. | Documented | `docs/adr/README.md:19-22` |
| Index integrity | Each ADR appears in the index once, with the right link and status. Every `ADR-NNN` mention anywhere must exist. Broken ADR links fail. | Configured | `scripts/check-docs.py:79-140` |
| Evidence gate on shipped ADRs | An unchecked `- [ ]` in an implemented ADR must name a G id (ADRs from 281 onward). | Configured | `scripts/ledger_gates.py:39-47`; `ship-adr/SKILL.md:42-44` |

**RitM: Transfer.** Copy the template, the three helpers and the index check. Renumbering is forbidden
(`CLAUDE.md:269`), so seed RitM at ADR-001. Keep the "ADR only for model, data and network" threshold and redefine the
three boundaries for RitM.

---

## F. Ledgers: backlog, gaps, ids, evidence gates

### F1. Backlog, the single work ledger

- **Structure.**
  - Markdown tables `| ID | Item | Status | Evidence / gap |` (`docs/backlog.md:8-9`).
  - Statuses: Done, Partially done, Not done, Dropped (`docs/backlog.md:3-4`).
  - Rows found in practice also use `Idea` (`docs/backlog.md:353`).
- **Id formats.**
  - `F` = first-slice features (`docs/backlog.md:10`).
  - `N` = next slices (`docs/backlog.md:40`); the highest is N508 in the commit `007b68a` title.
  - `D` = dropped (`docs/backlog.md:356-362`).
  - Ids are never reused or renumbered (`docs/backlog.md:4`).
- **Rule.** A status changes only with evidence, and evidence from documents is labelled differently from evidence that
  was run (`CLAUDE.md:388-389`).
- **Validation.**
  - Duplicate ids fail (`check-docs.py:68-72`).
  - Padded cells fail (`check-docs.py:53-59`).
  - Done rows whose evidence says "not merged", "PR open" or `burst-skipped:` fail (`ledger_gates.py:17,22-36`).
- **Evidence:** Configured and Demonstrated (most of the 50 commit titles carry an N id).
- **RitM: Transfer.** Keep the 4-column table and the evidence column from day one.

### F2. Gaps ledger: everything not built

- **Purpose.** Every skipped, out-of-scope or deferred item gets a G id in the same change that leaves it out
  (`docs/adr/GAPS.md:1-5`).
- **Entry format.**
  - The heading is `### G-NNN: Title`.
  - Fields: `Status`, `Origin`, `Missing`, `Request` (the user's words), `Questions`, `Suggested pick`.
  - Optional fields: `Work`, `Impact`, `Necessity` on a 5-step scale, plus `Issue`, `Fix`, `Conflicts`.
  - Sources: `scripts/gaps.py:31-38` and `docs/adr/GAPS.md:31-40`.
- **Statuses:** Open, `Acknowledged (date)` (set only by the user), `ADR-NNN`, `Done (…)`. Done gaps move to
  `GAPS-archive.md` (`docs/adr/GAPS.md:7-14`).
- **Tooling.** `pnpm gaps add|list|sync|archive` (`scripts/gaps.py:1-17`). `check-docs` imports `gaps.problems()`, and
  every G id cited in any `.md` file must exist (`check-docs.py:142-167`).
- **Evidence:** Configured and Demonstrated: `1e76236` (#443) "Close G-602 and G-596"; `007b68a` (#446) "Close G-693".
- **RitM: Transfer.** Pair it with an archive from the start; see section Q on ledger growth.

### F3. Id allocation and collision prevention

- **Purpose.** Parallel branches used to take the same ids. The retro counted 47 "renumber" commits
  (`docs/retros/2026-11-20-recurring-patterns.md:34`).
- **Mechanism.**
  - `pnpm next-id` fetches `origin/main` and prints the next free F, N, D, G and ADR ids (`package.json:20`;
    `id_collision_hook.py:36-44,104-111`).
  - The PreToolUse hook blocks `git push` on a collision with exit 2 (`id_collision_hook.py:112-126`).
  - The CI `--ci` mode is the hard check (`ci.yml:213-222`; `id_collision_hook.py:90-101`).
- **Evidence:** Configured. The hook has unit tests (`scripts/test_id_collision_hook.py`).
- **RitM: Transfer,** and add it before the second parallel branch exists.

### F4. Feature-tree sync of pending items only

- **Purpose.** `pnpm sync:pending` lists only the feature lines that are unchecked or stale, so that a sync never
  re-checks everything (`scripts/sync-pending.mjs:1-16`; `CLAUDE.md:396-398`).
- **Evidence:** Configured.
- **RitM: Adapt,** only if RitM keeps an in-app feature tree.

---

## G. Claude Code hooks and permissions (`.claude/settings.json`)

| Hook / setting | Purpose | Trigger | Output | Validation of the hook itself | Evidence | Citations | RitM |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SessionStart: print `caveman/activate.md` | Terse reply style in every session | Session start | Style text injected | None | Configured | `settings.json:3-13`; `caveman/activate.md:1-20`; vendored under Apache-2.0 (`caveman/NOTICE`) | Do not transfer by default (style preference; it conflicts with full-prose reports) |
| PreToolUse Bash → `retired_name_hook.py` | Block `git commit` / `git push` while any file names a retired tool | `git commit` or `push` in the command | Exit 2 with file:line list | `scripts/test_retired_name_hook.py`; the pattern must equal the one in `check-docs.py` | Configured | `settings.json:14-22`; `retired_name_hook.py:1-56`; `check-docs.py:169-193` | Adapt as a generic "banned terms" guard only if needed |
| PreToolUse Bash → `id_collision_hook.py` | See F3 | `git push` | Exit 2 + next free ids | `scripts/test_id_collision_hook.py` | Configured | `settings.json:23-27` | Transfer |
| Stop → `gaps_hook.py` | Blocks once if the reply names unbuilt items without an existing G id | Reply text matches trigger words | `{"decision":"block"}` | `scripts/test_gaps.py`; fail-open on error | Configured | `settings.json:31-38`; `gaps_hook.py:14-49,52-60` | Transfer (with F2) |
| Stop → `reply_length_hook.py` | Blocks once if the reply is over 150 words; the `[long]` prefix passes | Every reply | Block reason | `scripts/test_reply_length_hook.py` | Configured | `settings.json:39-43`; `reply_length_hook.py:12,20-33` | Adapt (make the limit configurable) |
| Shared `hooklib.last_reply` | Reads the last reply from the hook input or the transcript | Not applicable | Not applicable | Not applicable | Configured | `scripts/hooklib.py:1-27` | Transfer |
| `permissions.allow` | Only the check commands run without a prompt | Not applicable | Not applicable | Not applicable | Configured | `settings.json:48-60`; `CLAUDE.md:137-139` | Transfer |
| Plugin marketplace + `design` plugin | Design-critique skills | Session load | Not applicable | Not applicable | Configured | `settings.json:61-71` | Optional |

**Design traits worth copying:**

- Every Stop hook never blocks twice in a row: it checks `stop_hook_active` (`gaps_hook.py:33`, `reply_length_hook.py:21`).
- Hooks stay silent on internal error (`gaps_hook.py:56`).
- CI holds the hard version of every hook check: "CI (pnpm docs:check) is the hard check, this is the reminder"
  (`gaps_hook.py:7-8`).
- All hooks run `python3 -I` (`settings.json:20`).

---

## H. Skills (38 in `.claude/skills/`)

**Format.** Each skill is a `SKILL.md` with `name` and `description` front matter. The description says when to use the
skill and when _not_ to, naming the alternative (for example `.claude/skills/build/SKILL.md:1-4`). `AGENTS.md:1-5`
points any agent to `CLAUDE.md` and says "Workflows are the skills … plain Markdown; any agent can follow them".

**Evidence:** Documented, plus Configured helper scripts where they exist. The tables below give line counts from
`wc -l`.

### Flow

| Skill | Lines | Role | Helper script | RitM |
| --- | --- | --- | --- | --- |
| `build` | 65 | One flow for all modes | — | Transfer |
| `ff` | 18 | Mode switch | — | Adapt |
| `auto` | 21 | Mode switch | — | Adapt |
| `catch-up` | 46 | Pays the burst debt | — | Adapt |
| `babysit` | 80 | Drives a pull request to merged, on request | — | Adapt |

### ADR

| Skill | Lines | Role | Helper script | RitM |
| --- | --- | --- | --- | --- |
| `new-adr` | 75 | Writes a new ADR | `new-adr.sh` | Transfer |
| `next-adr` | 83 | Picks and builds the next ADR | `next-adr.sh` | Transfer |
| `ship-adr` | 63 | Marks an ADR implemented | `ship-adr.sh` | Transfer |

### Quality

| Skill | Lines | Role | Helper script | RitM |
| --- | --- | --- | --- | --- |
| `verify` | 45 | Runs the checks; parses the `## Commands` table of `CLAUDE.md` so the commands live in one place | `verify.sh:38-51` | Transfer |
| `review` | 55 | Reviews a change against Done when | — | Transfer |
| `security-review` | 81 | Security review | — | Adapt |
| `architect-review` | 78 | Architecture drift audit | — | Adapt |
| `design-review` | 39 | Screen versus design | — | Adapt |
| `skip-review` | 61 | Cross-examines skipped items, in stages `RUN FLOW 01…` | — | Transfer |
| `debug` | 56 | Root-cause fixing | `find-polluter.sh` | Transfer |
| `add-tests` | 44 | Writes tests | — | Adapt |

### Domain

These skills are bound to the Furniture Builder model and UI (FB `.claude/skills/`, listed below), so none of them
transfers.

| Skill | Lines | RitM |
| --- | --- | --- |
| `add-model-feature` | 47 | Do not transfer |
| `add-storage-version` | 31 | Do not transfer (the pattern of a storage-migration skill transfers) |
| `implement-design` | 41 | Do not transfer |
| `ui-rework` | 105 | Do not transfer |
| `frontend-design` | 74 (licensed, `LICENSE.txt`) | Do not transfer |

### Orchestration

| Skill | Lines | Role | Helper | RitM |
| --- | --- | --- | --- | --- |
| `maker` | 117 | Picks and briefs agents | — | Transfer |
| `goal-runner` | 104 | Drives a goal file to verified completion | `run-checks.mjs` | Transfer |
| `prompt-to-goal` | 209 | Turns a prompt into a goal file | — | Transfer |
| `health-bugs` | 18 | Health loop | shares `health-bugs/loop.md` (78 lines) | Transfer the loop |
| `health-security` | 18 | Health loop | same | Transfer the loop |
| `health-deps` | 18 | Health loop | same | Transfer the loop |
| `health-cleanup` | 17 | Health loop | same | Transfer the loop |
| `health-reuse` | 17 | Health loop | same | Transfer the loop |

### Style and guidance

| Skill | Lines | Note | RitM |
| --- | --- | --- | --- |
| `caveman` | 99 | Vendored | Do not transfer |
| 8 `ecc-*` skills | 345–595 each | MIT imports from `affaan-m/everything-claude-code`, each with an "Adapted for Furniture Builder" header (`ecc-react-patterns/SKILL.md:8`) | Adapt: re-curate for the RitM stack |

**Reusable mechanics.** These are worth copying:

- `verify.sh` keeps the Commands table as the single source and exits 2 when the table is missing
  (`verify/SKILL.md:16-29`; `verify.sh:17`).
- "Fix the cause, never weaken the check": no skipped tests, no lowered fuzz counts, no `@ts-ignore`
  (`verify/SKILL.md:27-29`).
- Every skill cites the user decision it came from (for example `goal-runner/SKILL.md:8-10`, `maker/SKILL.md:8-10`).

---

## I. Agents and orchestration

### I1. Agent inventory (`.claude/agents/`)

| Area | Agents | Source |
| --- | --- | --- |
| `health/workers` (10) | bug-hunter, bug-fixer, security-scanner, vulnerability-fixer, dependency-auditor, dependency-updater, dead-code-hunter, dead-code-remover, reuse-hunter, reuse-fixer | `maslennikov-ig/claude-code-orchestrator-kit` (MIT) |
| `testing/workers` (5) | test-writer, accessibility-tester, mobile-responsiveness-tester, mobile-fixes-implementer, performance-optimizer | kit |
| `development/workers` (4) | code-reviewer, code-structure-refactorer, typescript-types-specialist, skill-builder-v2 | kit |
| `database/workers` (3) | database-architect, supabase-auditor, supabase-fixer | kit |
| `documentation`, `infrastructure`, `meta`, `research` (1 each) | technical-writer, deployment-engineer, meta-agent-v3, problem-investigator | kit |
| `ecc/` (14 + LICENSE) | ecc-a11y-architect, -build-error-resolver, -code-explorer, -code-reviewer, -code-simplifier, -comment-analyzer, -performance-optimizer, -planner, -pr-test-analyzer, -react-build-resolver, -react-reviewer, -silent-failure-hunter, -type-design-analyzer, -typescript-reviewer | `affaan-m/everything-claude-code` @ 4adeee6 (MIT) |

**Representative agent files:**

- `health/workers/bug-hunter.md` is 705 lines. It is a generic kit agent that still says "**MANDATORY**: You MUST use
  Context7" (`bug-hunter.md:33`) and mentions Next.js builds (`bug-hunter.md:83`). Neither applies to this repo.
- `ecc/ecc-code-reviewer.md` (326 lines) has a front matter that restricts `tools: Read, Grep, Glob, Bash` and
  `model: sonnet`, plus an adaptation banner and a "Prompt Defense Baseline" (`ecc-code-reviewer.md:1-15`).
- Kit agents also pin `model: sonnet` (for example `health/workers/reuse-hunter.md:4`).

### I2. Orchestration rules

- **The main session orchestrates.** It gathers context, delegates multi-file work with a full brief (file paths, the
  pattern, the hard rules, the expected output and checks), does small work directly, verifies every delegation itself
  and re-delegates once on error (`CLAUDE.md:146-161`).
- **Agent files from another stack are subordinate.** Any step that names a tool not present in the repo (Beads,
  Gastown, Context7, Next.js, tRPC) is skipped, and CLAUDE.md wins (`CLAUDE.md:153-156`;
  `docs/orchestration-tutorial.md:188-198`).
- **Health loop.** Pre-flight with the quality gate, then detect (the finder writes `.tmp/current/REPORT`), then
  **ask the user which priorities to fix**, then fix by priority with backups, then re-detect, at most 3 rounds, then
  record (backlog row and G ids) (`health-bugs/loop.md:12-78`).
- **Picking agents.** The `maker` agent map and its brief template are at `maker/SKILL.md:28-117`. Its notable rule is
  "Never report an agent's summary as checked" (`maker/SKILL.md:108`).
- **Evidence:** Documented. The 2026-12-08 commit `f3e44b8` (#440), "Fix the 21 drawer bloat findings from the 2026-12-08
  audit", is consistent with the loop. That the loop itself produced it is unverified.

**RitM: Adapt.** Transfer the orchestration rules, the health loop and `maker`. Do **not** import the 40 agent files
wholesale: they carry other-stack instructions that need standing overrides. Write or import a small set of agents for
the RitM stack, each with an adaptation header and restricted tools.

---

## J. Goal runner

- **Purpose.** Drive a task to verified completion through declared checks.
- **Goal file format** (`goals/README.md:1-17`; `goal-runner/SKILL.md:14-54`):
  - `# Goal:`
  - `## Context`
  - `## Agents`: a table of step, agent and why.
  - `## Checks`: `Cn: statement`, then `- Command:` (exit 0 means pass) or `- Evidence:` (a manual verdict), then
    `- Fix agent:`.
  - `## Limits`: `Max loops: N`, default 5.
  - `## Report`.
- **Procedure.** Read, run the checks, stop on green; otherwise brief the fix agents, verify the result yourself and
  loop. The review must come from an agent other than the writer. Write the report, then reply `PARTIAL:` if anything
  still fails (`goal-runner/SKILL.md:56-77`).
- **Helper.** `node .claude/skills/goal-runner/run-checks.mjs goals/<name>.md [--timeout] [--out]` writes
  `{id, statement, command, exitCode, pass, tail}` JSON. It exits 0 only when every command check passes
  (`goal-runner/SKILL.md:99-104`; `run-checks.mjs:1-30`).
- **Upstream skill.** `prompt-to-goal` (209 lines) compiles a prompt into a goal file in 18 steps. The steps include an
  ask ledger, grounding in the code, a dry run on a random sample prompt, and delivery as a pull request
  (`prompt-to-goal/SKILL.md:48-199`).
- **Evidence:** Configured and Demonstrated.
  - 5 goal files are in `goals/`.
  - Committed reports include `goals/reports/architecture-audit-checks.json`, with C1 at `"exitCode": 0, "pass": true`.
  - Further reports: `architecture-audit-stage{1,2,3}-2026-12-05.md`, `mobile-middle-ground-2026-11-26.md` and
    `wizard-rework-2026-11-29.md`.
  - `.prettierignore:23` excludes `goals/reports/`.
- **RitM: Transfer.** RitM already holds `goals/ritm-v1-flow.md` and an empty `goals/reports/`. Copy `run-checks.mjs` and
  the format.

---

## K. Testing strategy

| Layer | What | Trigger | Evidence | Citations | RitM |
| --- | --- | --- | --- | --- | --- |
| Unit and property tests (Vitest 4) | Two projects: `node` for `tests/**` and `packages/*/tests/**`; `jsdom` for `tests/find-it/**` without per-file isolation; 30 s timeout | `pnpm test` (CI, 3 shards); `vitest related --run <files>` locally | Configured | `vite.config.ts:71-95`; `package.json:25`; `ci.yml:206-208` | Transfer |
| Related tests locally, full suite in CI | Fast local loop | Every change | Documented + Configured | `CLAUDE.md:83,103-104` | Transfer |
| Fuzz | Seeded random designs checked against invariants; `FUZZ_N` scales it (3,000 default, 30,000 after geometry changes); timeout scales with N | Geometry change (manual) | Configured | `tests/fuzz.test.ts:6,684-717`; `CLAUDE.md:91` | Adapt (property tests for RitM's core invariants) |
| Find-it acceptance, jsdom (default) | Render the bare app at 390 and 1280 px; find by role, accessible name and visible text only; `querySelector` refused by ESLint | Anything visible (R3) | Configured | `tests/find-it/setup.tsx:1-28`; `CLAUDE.md:275-284`; 131 files | Transfer the idea; adapt the widths |
| Find-it, browser | `tools/<area>/find-it.mjs` against the production build in Chromium, for layout, CSS or 3D; `pnpm regress` runs all of them, on request only | ADR `- Acceptance: browser` | Configured (scripts) + Demonstrated (`b9a9f18` #433, `945ee99` #411) | `CLAUDE.md:94-96`; `package.json:32`; 111 scripts | Adapt; budget for staleness (section Q) |
| Light acceptance | `- Acceptance: light` skips find-it; the backlog row keeps `find-it pending (light, ADR-066)` until catch-up; `check-docs` enforces it | User asks | Configured | `check-docs.py:61,109-122`; `_template.md:20-23` | Adapt |
| Goldens and snapshots | `WRITE_GOLDEN=1` / `WRITE_SNAPSHOTS=1` regenerate; Prettier ignores the fixtures | Model change | Configured | `package.json:27-28`; `.prettierignore:9-11` | Transfer |
| Architecture tests | `tests/core-boundary.test.ts` re-checks the layer rules on the source "so CI fails even if eslint.config.js … changes"; also `dead-code.test.ts` and `bundle-boundary.test.ts` | Every CI run | Configured | `tests/core-boundary.test.ts:7-9`; `eslint.config.js:6-80`; `ci.yml:244` | Transfer: duplicating lint rules as tests is cheap insurance |
| Characterization tests before refactor | Golden tests for existing behaviour | Audit units | Demonstrated (`22a96b3` #398, `fec5a0f` #400) | git log | Transfer |
| No committed E2E suite unless asked | Scope control | Not applicable | Documented | `CLAUDE.md:266-267` | Re-decide for RitM |
| Screenshot capture on demand | `pnpm browser:capture` saves screenshots and element boxes; asserts nothing | User asks (toggle) | Configured | `package.json:16-19`; `CLAUDE.md:97-99` | Optional |

---

## L. Translation (i18n) rule

- **Rule.** Every text added, changed or deleted updates its translations in the same change:
  - UI text goes through `t()` with a Russian entry.
  - Built-in data goes through `tr()`.
  - Print and CSV text goes through `pt()` with Russian and English entries.
  - A deleted text deletes its entries.

  Source: `CLAUDE.md:28-34`.
- **Enforcement.**
  - `export type Key = keyof typeof ru` (`packages/i18n/src/index.ts:22`) makes `t(key: Key)` (`index.ts:122`) fail
    `typecheck` for a key that has no Russian entry.
  - Each dictionary ends `} satisfies Record<string, string>` (for example `packages/i18n/src/ru/core.ts:353`).
  - The package exports only through `exports` (`packages/i18n/package.json`), and ESLint forbids it from importing
    outside itself (`eslint.config.js:36-40,69`).
  - A CI bundle test keeps the Russian dictionary in a lazy chunk (`ci.yml:242-244`).
- **Evidence:** Configured.
- **RitM: Transfer only if RitM ships more than one language.** The transferable technique is a type-level key set that
  makes a missing translation a compile error. If RitM is monolingual, record that decision in an ADR instead.

---

## M. Dependency tooling

| Practice | Evidence | Citations | RitM |
| --- | --- | --- | --- |
| Exact version pins (no `^`/`~`) for every dependency | Configured | `package.json:35-78` | Transfer |
| `packageManager: pnpm@12.6.0`, `engines.node >=24.15 <25`, `.nvmrc` `24` | Configured | `package.json:7-10`; `.nvmrc` | Transfer (choose RitM's versions) |
| `--frozen-lockfile` install; lockfile committed; CI `require-lockfile: true` | Configured | `CLAUDE.md:80,268`; `ci.yml:125-129` | Transfer |
| Workspace packages consumed as TypeScript source through `exports`; no deep imports (lint + test) | Configured | `pnpm-workspace.yaml:1-4`; `eslint.config.js:9-13`; `CLAUDE.md:39-43` | Adapt (only once RitM needs packages) |
| `allowBuilds` allowlist for install scripts (`esbuild` only) | Configured | `pnpm-workspace.yaml:5-7` | Transfer |
| Transitive security `overrides` for dev and build packages | Configured | `pnpm-workspace.yaml:9-13` | Transfer as needed |
| GitHub Actions pinned by SHA | Configured | `ci.yml:113,125,133` | Transfer |
| Licence and telemetry gate: "No dependency with an unknown licence or telemetry" | Documented | `CLAUDE.md:268` | Transfer |
| `health-deps` loop: the auditor reports, the user approves, then one package updates at a time with checks after each | Documented | `.claude/skills/health-deps/SKILL.md`; `health-bugs/loop.md` | Transfer |
| Automated update bots (Dependabot, Renovate) | **not found in the repo** | — | Decide explicitly |
| Vendored third-party content keeps LICENSE and NOTICE and is excluded from Prettier | Configured | `caveman/NOTICE`; `.claude/agents/ecc/LICENSE`; `.prettierignore:15-16,24-26` | Transfer |

---

## N. Documentation checks (`pnpm docs:check`)

- **Command.** `pnpm docs:check` runs `check-docs.py`, then every `scripts/test_*.py` and every `tools/catalog/test_*.py`
  through `unittest` (`package.json:30`). The hook and CI scripts are therefore tested on every docs check. It runs in
  CI (`ci.yml:161`).

| Check | Citations |
| --- | --- |
| ADR file name, first line, status-folder consistency, required header keys | `check-docs.py:28-51` |
| Ledger tables unpadded, because Prettier padded the backlog to 710 KB | `check-docs.py:53-59`; `.prettierignore:19-22` |
| Unique backlog ids, with a frozen allowlist of 4 historical duplicates | `check-docs.py:67-72` |
| Evidence gates (Done rows, burst markers, unchecked Done-when items) | `check-docs.py:74-77`; `ledger_gates.py` |
| ADR index rows, links and statuses | `check-docs.py:79-96` |
| ADR `Depends on` / `Backlog` references exist; `Acceptance` value valid | `check-docs.py:98-122` |
| Every `ADR-NNN` id and ADR link in any tracked text file resolves | `check-docs.py:124-140` |
| Gaps ledger and archive well formed; every `G-NNN` in `.md` resolves | `check-docs.py:142-167` |
| Retired-tool name banned in every path and file | `check-docs.py:169-193` |
| Summary line and exit code | `check-docs.py:195-199` |

- **Companion tool.** `pnpm dups` is a report-only duplicate-block finder that "never fails a build"
  (`scripts/dups.py:1-8`).
- **Evidence:** Configured.
- **RitM: Transfer.** RitM already has `scripts/check-docs.mjs`. Port the referential-integrity idea: every id cited
  anywhere must exist. Port the status-and-folder check and the "tests for the checker run inside the checker command"
  pattern.

---

## O. Retros and rule citation

- **Retros.** `docs/retros/` holds 10 retros, 1,293 lines in total, from 2026-10-23 to 2026-12-06.
  - **The 2026-11-20 recurring-patterns retro** has an explicit method. It covers the whole history (1389 commits, 300
    pull requests, 1104 CI runs). A pattern needs at least 3 incidents from at least 2 source types. Its columns are
    category, severity, cost and "did it work", and it carries a watchlist and a "Sources not read" section
    (`docs/retros/2026-11-20-recurring-patterns.md:1-15,79-98`).
  - **The latest retro** (`2026-12-06-move-alone-avoidance.md`) follows _What happened → Why (each cause checked against
    the record) → What changed → Rule_. It concludes "No new rule: the existing rules covered it"
    (`2026-12-06-move-alone-avoidance.md:1-45`).
- **Rule citation.** Every rule added or changed must name its incident: a commit, pull request, G id or retro.
  Removing or loosening a rule must say why the incident no longer applies (`CLAUDE.md:375-381`). The motivation was
  "a revert removed 5 safeguards and 6 of the problems they targeted came back; CLAUDE.md changed 83 times in four
  weeks" (`CLAUDE.md:375-377`).
- **Skip review.** The `skip-review` skill cross-examines every skip against the code (`skip-review/SKILL.md:19-61`).
  It is backed by the "Skips and proof" rules: each skip states its blocker, what unblocks it and its cost, and the
  cheapest proof is tried first (`CLAUDE.md:358-369`).
- **Evidence:** Documented and Demonstrated: the retro files are committed, and the rules carry incident citations
  inline, for example `CLAUDE.md:212` cites PR #391.
- **RitM: Transfer.** Adopt the rule-citation rule from the first rule onward, so it is never backfilled (the
  backfilling is tracked as G-574, `CLAUDE.md:380-381`).

---

## P. Application-specific models (do not transfer)

These are Furniture Builder domain or product decisions (`CLAUDE.md:247-253`, rows below). RitM should not copy them, though several show a _pattern_ that
generalizes; it is noted where one does.

| Model / rule | Citation | Generalizable pattern, if any |
| --- | --- | --- |
| Integer millimetres; x width, y height from the floor, z depth from the back; exact integer splits (ADR-003) | `CLAUDE.md:247` | Fix the units and coordinate conventions of the core model in an ADR |
| Every view is a projection of `buildModel()`; no geometry in UI code (ADR-004) | `CLAUDE.md:248` | One pure derivation function feeds all views |
| `buildCabinet` reuse for new product families (ADR-007) | `CLAUDE.md:249` | None |
| Diagnostics instead of throwing or clamping; errors block export (ADR-008) | `CLAUDE.md:250-251` | Invalid input becomes data, never an exception |
| Never invent hardware specs, loads, screws or supplier values (ADR-010) | `CLAUDE.md:252-253` | Unknown domain facts become open questions, never defaults |
| Design document validation, new ids on import, `schemaVersion` bumps (ADR-011) | `CLAUDE.md:254-256` | Versioned document schema with old readers kept |
| Dexie / IndexedDB: never edit a shipped version, never delete unreadable rows (ADR-012) | `CLAUDE.md:257-258` | Forward-only storage migrations |
| Lazy three.js viewer that only selects, with 6 listed exceptions (ADR-014) | `CLAUDE.md:259-263` | None |
| Offline core, opt-in online features only under `src/online`, origin allowlist, the assistant via the backend (ADR-002, ADR-126, ADR-239) | `CLAUDE.md:242-246` | Declare the network boundary explicitly |
| Catalog (`pnpm catalog:docs` / `catalog:snapshots`), sellers (Regency) and seller workflows | `package.json:26-27`; `seller-*.yml` | Data-refresh-by-pull-request workflow |
| Romanian print and CSV, Russian UI, the `pt()` print language | `CLAUDE.md:26-27` | None |
| Fusion export, nesting worker, cut list, edge-band notation | `CLAUDE.md:37-43` | None |
| GitHub Pages base path `/furniture-builder/`, PWA precache budgets, CSP plugin | `vite.config.ts:27-31,35-46`; `ci.yml:240-246` | Bundle and precache budget tests |
| Layer list `core/store/persist/ui/viewer/online/shared` and its ESLint patterns | `eslint.config.js:14-80`; `CLAUDE.md:37-50` | Lint plus test for layer boundaries |
| Find-it widths 390 and 1280 px; "no horizontal page scroll at 390 px" | `tests/find-it/setup.tsx:24-26`; `CLAUDE.md:265` | Fixed acceptance viewports |
| Domain skills `add-model-feature`, `add-storage-version`, `implement-design`, `ui-rework` | `.claude/skills/*` | Write RitM's own |
| Retired-tool name ban (a user decision about one specific tool) | `CLAUDE.md:200`; `retired_name_hook.py:1-3` | Banned-term guard, only if needed |
| Supabase `assistant` function deploy and its publishable keys | `deploy.yml:51-56`; `deploy-assistant.yml` | Secret-gated optional deploy |

---

## Q. Technical debt and process friction observed

Each item is grounded in the files. "Retro" means `docs/retros/2026-11-20-recurring-patterns.md`.

1. **The instruction file is large and churns.**
   - `CLAUDE.md` is 424 lines and 39,343 bytes, and is loaded every session.
   - It records that it "changed 83 times in four weeks" (`CLAUDE.md:376-377`).
   - The retro P7 row reports "burst changed 4 times on 11-16" and the gaps ledger going "required → optional → required"
     (retro line 36).
   - RitM should keep its root instruction file short and move procedures into skills.
2. **Rules contradict each other between `CLAUDE.md` and the skills.**
   - `auto/SKILL.md:17-18` says that in burst `ship-adr` is "skipped too". `CLAUDE.md:340-341` and
     `ship-adr/SKILL.md:61-63` say burst does **not** skip `ship-adr`.
   - `build/SKILL.md:49-50` has `auto` watch CI on `main` after landing. `CLAUDE.md:344-345` says that in burst, which is
     the default (`CLAUDE.md:212`), the `main` CI is "not checked".
   - _Verify before done_ requires `pnpm format:check` (`CLAUDE.md:103`), while the default burst mode skips it locally
     (`CLAUDE.md:338-339`).
   - The Git rule "Merge to `main` only on the user's instruction" (`CLAUDE.md:414`) is overridden by standing burst
     automerge (`CLAUDE.md:346-348`).
   - `babysit/SKILL.md:60` prescribes a "merge commit", but history shows squash merges (all 50 commits are
     single-parent, with `(#NNN)` titles).
3. **Ship pull requests skip CI.** A head commit starting "Ship ADR-" skips `checks`, `test`, `build` and `verify`
   (`ci.yml:19-20,108-118`). The retro names "ship PRs skip CI" among the causes of P3, "Main CI red after a merge"
   (retro line 33), which had 8 episodes and 6 pull requests merged on a red head.
4. **The checks are full of legacy exemptions.**
   - `KNOWN_DUPLICATE_BACKLOG_IDS = {"N164", "N281", "N302", "N326"}` (`check-docs.py:69`).
   - `LEGACY_ADR_BELOW = 281` (`ledger_gates.py:15`).
   - Gap citations are enforced only for ADR-082 to ADR-218 (`check-docs.py:152`).
   - Each exemption is an incident frozen into code. RitM should start strict.
5. **The ledgers grow and drift.**
   - `GAPS.md` is 1,989 lines with 143 open gaps. `GAPS-archive.md` is 5,455 lines with 463 gaps.
   - The backlog holds 526 rows. Rows are appended out of section and out of numeric order: N348, N350, N351, N347, N346
     at `docs/backlog.md:350-355`, and rows such as N281, N293, N302 after the "Decisions from the user" heading at
     `docs/backlog.md:364-375`.
   - Prettier had to be turned off for both ledgers (`.prettierignore:19-22`).
6. **Hooks are reminders, not guarantees.**
   - All of them fail open on error (`gaps_hook.py:56`, `reply_length_hook.py:39`, `id_collision_hook.py:121`).
   - The retro P9 records "G-094 gaps hook never seen firing", "N312 hook silent once the ledger changed" and "G-517
     bypasses" (retro line 42).
   - CI now duplicates the id check (`ci.yml:210-222`).
7. **The imported agents fit poorly.** `bug-hunter.md` requires Context7 ("MANDATORY", `bug-hunter.md:33,76,139,299`)
   and cites Next.js (`:83`). `test-writer.md:34,82` recommends Context7. The repo needs standing override rules
   (`CLAUDE.md:153-156`; `health-bugs/loop.md:5-7`; `orchestration-tutorial.md:188-198`). The agent files are large:
   bug-hunter has 705 lines, test-writer 825 and accessibility-tester 836.
8. **Browser acceptance scripts go stale.**
   - These scripts are outside CI. The retro P8 records "38 of 77 browser scripts failing" (retro line 38, line 70).
   - There are now 111 scripts.
   - Recent commits are repair work: `34e7096` (#417) "Rewrite browser find-it scripts for the UI trim", `a228df3`
     (#420) "stale script fixes".
9. **Live-verify debt piles up.** The retro P5 counts "49 of 71 Partially done rows cite live-verify; all 22
   `burst-skipped:` markers are live-verify" (retro line 40). Today 8 markers remain (`grep -c` on `docs/backlog.md`).
10. **Id collisions came before the tooling.** The retro P1 counts 47 renumber commits and 4 duplicate ids
    (retro line 34). The hook and CI check now exist (section F3).
11. **"Done" was claimed without evidence.** The retro P4 counts 42 Done rows whose evidence says unmerged, and 38
    unchecked Done-when items in 23 shipped ADRs (retro line 35). This led to `ledger_gates.py`.
12. **The style rules pull against each other.** The session starts in caveman style (`settings.json:3-13`) and the Stop
    hook caps replies at 150 words (`reply_length_hook.py:12`), yet reports must be "written in full prose"
    (`CLAUDE.md:117-119`). The `[long]` escape hatch exists for that conflict (`reply_length_hook.py:24`).
13. **Some rules have no recorded incident.** The retro lists rules whose incidents are "not found in the repo",
    including the translation rule, no auto-babysit and browser-on-demand (retro line 97). G-574 tracks the backfill
    (`CLAUDE.md:380-381`).
14. **One test is flaky.** `roomfill.test.ts` "under 100 ms" took 103–134 ms on CI and was skipped
    (retro line 81).
15. **There is no pull request template and no update bot.** Neither a pull request template nor Dependabot or Renovate
    configuration was found in the repo (`.github/` holds only `workflows/`).
16. **The audit history is limited.** The clone is shallow at 50 commits, so claims about history before 2026-12-05 rest
    on the retros (Documented), not on git (Demonstrated).

---

## R. Recommended adoption order for RitM (derived from the above)

1. A short `CLAUDE.md` plus `AGENTS.md` pointer, and a Commands table that the `verify` script parses (sections H and C).
2. CI with a single `verify` aggregator job, SHA-pinned actions, `permissions: contents: read`, and the docs check in CI
   (sections C and N).
3. The ledgers: backlog, gaps with archive, and ADR template and index, with `check-docs` referential integrity and
   evidence gates. Start strict, with no legacy exemptions (sections E, F and N).
4. The id allocator, its push hook and the CI id check, before any parallel work begins (section F3).
5. The reply contract, the general-conduct rules, and the rule-citation rule from the first rule onward (sections A5 and
   O).
6. The goal runner and `run-checks.mjs`, then `maker` and the health loop, with a small curated agent set for RitM's
   stack (sections J and I).
7. Burst mode and catch-up only after the core flow is stable, and opt-in rather than the default (sections A3 and Q2).
