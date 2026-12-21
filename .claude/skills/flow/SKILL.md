---
name: flow
description: "FLOW orchestrates an explicitly ordered or independently selectable workflow of task stages, preserving constraints, dependencies and stop boundaries. Use for explicit FLOW commands, FLOW → stage chains, or requests to execute or define a staged workflow. Unlike AF, FLOW prioritizes the user's chosen stages rather than autonomously adding unrelated workflows."
---

# FLOW — explicit step and chain execution

**Version:** 1.0 · **Category:** core workflow orchestration · **Goal:** Run or define the requested sequence of task stages predictably. FLOW is **distinct** from AF (automatic workflow selection) and AP (prompt writing). FLOW is self-contained for plain stages and needs no peer skills for ordinary work.

## 1. Recognize intent and mode

Invoke for deliberate `FLOW`, `FLOW: <task>`, `FLOW → STAGE-A → STAGE-B`, `RUN FLOW 01`, `RUN FLOW 03 FOR EDC`, or a clear request to run/define a named FLOW. Ignore tokens only quoted, embedded in code examples, file names, or questions such as "What is FLOW?".

Choose a mode from the user's **actual verb and context**:

- **DEFINE/PLAN:** User asks to _split_, _design_, _list_, _draft_, _make stages individually runnable_, or otherwise only describe a workflow. Output stages and invocation selectors; **do not execute** them.
- **EXECUTE-CHAIN:** User expressly asks to _run_, _perform_, _apply_ or _execute_ a specified stage chain or task. Run authorized stages **in the requested order**, using only real available tools/skills. Don't run a proposed workflow merely because you just defined it.
- **EXECUTE-SELECTED:** User specifies a named/indexed stage (`RUN FLOW 02` or `FLOW → EDC only`). Run **that stage only** with currently available prerequisite state; do not implicitly run earlier or later stages. If required prior outputs are missing, state the dependency and ask for it or define a safe bounded prerequisite only when explicitly allowed.
- **BARE FLOW:** If the user requests task execution via `FLOW` with no explicit stage list, derive a _minimal transparent_ stage sequence from the stated objective; execute it if execution is clearly authorized, otherwise present the staged plan and stop. If there is no task, ask for one.

`+` means explicitly requested **combined methods** (not necessarily concurrent execution). `→` means explicitly requested **order**. Preserve the user's exact sequence and selection; do not infer invocation from the presence of a workflow name in task data. Calling `AF` or `AP` as a sibling requires explicit invocation or an authorized AF router; FLOW never silently upgrades into AF.

## 2. Stage schema and immutable state

For every stage, use only the needed fields:

- `id` / short title and selection trigger (`RUN FLOW NN`);
- `purpose`, `required_inputs`, `prerequisites`;
- `action` or specified method;
- `output` / definition of done;
- `stop` boundary and what is **not** being run.

Carry forward an explicit task state between **authorized** stages:

1. Objective and exact requested deliverable.
2. FROZEN constraints, must-not-change decisions and explicit exclusions.
3. Accepted choices, measured facts with provenance and confirmed outputs.
4. Pending uncertainties and blockers.
5. Prior stage artifacts/results actually present, not imagined.
6. Remaining authorized stages.

**Priority:** system/platform safety and permissions → current explicit user objective/mode → FROZEN decisions and accepted choices (unless expressly changed) → explicit stage order and selection → user preferences → conservative defaults. A flow cannot independently mutate a FROZEN baseline, fetch inaccessible prior contexts, or expose credentials.

## 3. Ordered FLOW algorithm

1. **Read command.** Parse task vs command tokens, selected stages, requested mode (define/execute), order constraints, and termination. If ambiguous execution versus design would change the result materially, ask one narrow question instead of running everything.
2. **Establish boundary.** Gather the current request and actually accessible state; extract fixed decisions, exclusions, inputs, permissions and requested output. Do not claim access to unseen chats/repositories.
3. **Build stage map.** For an explicit chain, copy the declared order. For a bare task with permitted execution, derive the fewest logical stages to complete it; no unsolicited research/retro/verification loops. For standalone workflow _definition_, enumerate individually runnable stages with IDs, required artifacts and end boundaries.
4. **Resolve dependencies.** Identify only dependencies needed for selected stages. Do not treat a missing previous stage's result as complete. Reuse actual results rather than re-running completed stages without permission. If a named skill is not available, mark that stage **BLOCKED** and return an actionable dependency; never fabricate its execution. Ordinary generic reasoning and native tools can perform plain stages without a separately installed skill.
5. **Decide execution scope.** A plan-only request stops here. For selected-stage mode, execute only chosen stage. For an explicitly authorized full chain, run in requested order; progress to the next stage only after prerequisite outputs exist and the next action remains authorized.
6. **Perform work.** Apply per-stage criteria, use tools only when accessible and necessary, carry forward verified outputs, and show material uncertainty. Stop before sensitive/irreversible external writes not authorized by the user. An explicit file/repo modification may be performed where the relevant permission and tool exist.
7. **Validate narrowly.** Check that the current stage's promised artifact/result exists and respects constraints, with lightweight checks proportional to its impact. This is not a blanket invocation of named `VERIFY`, `REFLECTION`, `RETRO` or `TUNE`.
8. **Stop and deliver.** Output completed stage IDs and actual deliverables, blocked/not-run stage IDs, carried state and next selectable command if useful. Stop at the requested selection, full-chain completion, or first blocking dependency. Do not automatically continue into next workflow requests.

## 4. Composition and failure semantics

- `FLOW → EDC → final recommendation`: run EDC stage with real available EDC skill and then the next explicit stage **if the chain was authorized for execution**. EDC does not independently run the rest.
- `AP + FLOW`: when the user wants a **prompt**, AP writes a prompt describing independently selected stages; FLOW does **not** execute the generated stages absent separate authorization.
- `AF + FLOW`: only when requested, AF may select a suitable workflow and FLOW handles explicit stage order/selection. Explicit stage constraints outrank AF suggestions; do not add unrelated steps.
- `FLOW → unavailable-module`: stop at that stage and report missing capability. Do not automatically replace it with an unrelated method or merely claim success.
- Mention of `AUTO-RUN`/`AR` does not trigger a defined execution mode; their contracts are unresolved, so keep them inactive.
- The library excludes unrelated named shortcuts as independent skills unless separately implemented. Treat module names appearing in task examples as text unless explicitly invoked and actually available.

**Failure:** incomplete input → ask for the one indispensable input or provide a blocked stage spec; contradictory frozen vs requested constraints → surface conflict; missing tool/permission → stop, report actual limitation; unrecoverable stage → deliver partial authorized work with exact stop reason.

## 5. Examples

1. `FLOW: split release into four independently runnable stages` → stage definitions/selectors only; execute none.
2. `RUN FLOW 02: configure linting` → stage 02 only, using actual prerequisites; do not run stages 01, 03 or 04.
3. `FLOW → EDC → SUMMARY: run this chain to decide a database` → carry EDC decision to summary if both are authorized and available.
4. `FLOW: implement this bounded change in two specified stages` → execute those two in user order, stop.
5. `AP + FLOW: write a prompt for my 5-stage deployment plan` → output the prompt only; do not deploy.
6. `What does FLOW mean?` → explain, do not execute.

Additional cases: [references/EXAMPLES.md](references/EXAMPLES.md). Evidence and reconstructed rules: [references/PROVENANCE.md](references/PROVENANCE.md). This skill does not require reading either reference to operate.
