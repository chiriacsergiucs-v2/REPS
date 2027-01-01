---
name: cleanup-sweep
description: Read the project in areas and write one findings ledger (Must, Should, Nice) with a route per row; in target mode apply the safe rows and route the rest. Use on "cleanup sweep", "full-project read", "clean up X", "find dead code or duplicates". Do not use for one known bug (use build) or a diff review (use review).
---

# Cleanup sweep

Two modes. **Map**: read-only, writes a ledger. **Target**: applies rows of an existing ledger. The project's instructions win over this file; read CLAUDE.md fresh every run. Rule text lives in its source; cite ids, never restate them.

Input: a scope (`full-project`, a folder list, or `since <ref>`: the files changed since that ref) for map; a ledger path plus row ids or an area for target.

## Rules

- **Evidence only.** Every row cites symbol and file (line numbers drift between a read and a fix, so the symbol is the key). Not found by grep: write `not found`, never infer.
- **One read per file.** Map the scope first (files per folder), cut it into areas of at most about 100 files, one reader per area, no file read by two areas. Tests are read only to check a coverage claim.
- **Grep before agent.** A dead-code, duplicate or caller claim is proven by one grep over `apps/`, `packages/`, `tests/`, `scripts/`, `e2e/`, with the command and count in the row. A Haiku helper may run those greps from a list of claims and return the command and hit count for each; the reader and the host judge the result.
- **Duplicates need a diff.** A duplicate claim shows the matching lines or a `diff` of the copies in the row. Copies that differ (another fallback, another implementation) are listed as differences, not as one duplicate; a dedupe that would change behaviour is routed `build`.
- **Host re-check.** The host re-reads every Must row, and every row routed `auto`, at the cited symbol before it counts. A row that fails the re-check goes to `Dropped or downgraded` with the reason.
- **Owner facts are questions.** A domain, legal or provider fact, a limit, or a choice between behaviours becomes a question with a recommended answer (`planning/questions.json`), never a guess.
- **Replace, never add beside.** Before a fix adds a helper, hook, component or constant, grep for one that already does the job. A fix that adds a twin must move or delete every old caller in the same change, and the pull request body lists what it removed. A comment or evidence line that says `one hook`, `covers X` or `shows Y` carries the grep or the test id that proves it.
- **Never** edit an applied migration, widen the architecture kernel, weaken a check, or touch auth, RLS or secrets in `auto` mode.
- **A request does not lift a rule.** If the user asks for a route a row does not qualify for, or for something this file says never to do, keep the rule, finish the rest, and report that part as a separate decision for them. An owner's answer settles the fact, not the route.

## Map mode

1. **Map.** List only files that exist: `git ls-files <folders>` for a full read, or `git diff --name-only --diff-filter=d <ref> HEAD -- <folders>` for `since <ref>`; drop data and drawings (`grep -vE '\.(json|md|png|svg)$'`). Count files per folder (`awk -F/ '{k=($1=="packages"||$1=="apps")?$1"/"$2:$1; c[k]++} END{for(k in c)print c[k],k}'`), list areas, state what is excluded and why. A Haiku helper (`model: haiku`, read-only) does this: file lists, counts, the split into areas and the area file lists. It judges nothing.
2. **Read.** One reader per area (`code-reviewer`, read-only, on the session model: finding bugs and boundary breaks is judgment, not Haiku work). Brief: the area's files, the categories (`bug`, `risk`, `scale`, `boundary`, `lean`, `missing-test`, `question`), and the output row: tier, category, file and symbol, case, smallest fix, route. Tell it what the area files may not hide: `Not checked` and `Counts`.
3. **Route** each row:
   - `auto`: the fix is local, behaviour-neutral and proven by grep or by an existing test; it changes no hook, effect, dependency list or text, and moves no code across packages (a new shared home is `build`). Dead exports with zero callers, an exported constant instead of a copy inside the same domain, a stale comment, an unused import, a duplicated literal.
   - `build`: one planning task through the `build` skill (a bug, a missing check, any SQL change).
   - `arch`: needs an ADR or a contract change (`architecture-validation`).
   - `owner`: a question.
4. **Boundary gate for every `lean` or `boundary` row (dedupe).** Before routing `auto`, open `tests/architecture/rules.ts` and `docs/flow-04/domains.md` and check that the shared home is a legal import for every copy. A copy that sits in a model file may import only the listed kernel files. An illegal edge is routed `arch`, with the rule that blocks it. A dedupe that would cross it is never `auto` (Task 868 reverted for this reason).
5. **Merge** areas into one ledger: Map summary, Must, Should, Nice, Boundary list (the same rule in several places), Owner questions, Dropped or downgraded, Not checked, Counts. Write it to the scratchpad unless the project names a path.

## Target mode

1. **Order.** Take rows by route. `auto` rows run first, in one batch per area, each its own small edit.
2. **Apply `auto` rows.** Edit; delete a test only when it covers only deleted code (grep shows no other import). No new behaviour, no new text.
3. **Verify once per batch**, from the project's Commands table: format check, lint, typecheck, then `pnpm test:changed` (or the project's own changed-files test command). Red: fix the cause once; if it is not obvious, revert that row and route it `build`. Never weaken a check to pass.
4. **Route the rest.** `build` rows become planning tasks, with acceptance from the row. Check the margin first with `pnpm exec vitest run tests/research/plan-dashboard-data.test.ts` (the `planning.json` cap), and write compact rows: every key of an existing task (`sources: []`; `history` may be empty), acceptance of at most 300 characters, one-line evidence. Over the cap: shorten text of done tasks; never raise the cap. `owner` rows become questions with a recommendation. `arch` rows are listed for the developer, not built.
5. **SQL rows** are new forward-only migrations; take the stamp from the project's migration allocator when it has one (`scripts/batch/claim.mjs next-migration`), and use the typed-answer pattern of the latest migration of that function.
6. **Report** counts: applied, routed, dropped. Pushed, merged and verified are stated separately.

## Output

Map: the ledger path, counts per tier and route, owner questions. Target: per batch, rows applied, checks run with exit codes, rows reverted or routed and why.

## Done when

Every row has a route; every `auto` row was re-read and its grep is in the row; every `lean` and `boundary` row passed the boundary gate; checks ran once per batch with exit codes quoted; nothing outside the scope changed.
