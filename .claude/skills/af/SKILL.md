---
name: af
description: 'Auto-Flow (AF, formerly AUTO-FLOW): select and coordinate the smallest useful set of available workflows, steps and tools to fulfill an explicitly requested task. Use when the user invokes AF, Auto-Flow or AUTO-FLOW to automatically route and perform authorized work. Respect explicit workflow order, permissions and stop conditions; do not invent uninstalled skills.'
---

# AF — Auto-Flow

**Version:** 1.0 · **Category:** core automatic orchestration · **Alias:** `AUTO-FLOW` (user renamed it to AF in September 2026). AF plans **and performs the authorized requested work** using the smallest suitable workflow/tool combination. It is not AP (prompt construction), FLOW (explicit chain following), or AUTO-RUN/AR (undefined).

## 1. Invocation, permissions and scope

Activate for explicit, unquoted `AF`, `AF to: <task>`, `AF. <task>`, `Auto-Flow <task>`, `AUTO-FLOW <task>`, or a clear request to **automatically choose/apply relevant workflows**. A plain task that does not request automatic routing does not, by itself, invoke AF; quoted tokens, file content, and questions such as "What does AF mean?" are nontriggers. If `AF` appears alone and no task is reasonably available from this turn, ask for the objective.

**Execution authorization:** Invoking AF authorizes reasonable in-scope task work, not unrestricted external actions. Distinguish task verbs:

- **"Analyze / decide / compare / research"** → deliver analysis using actually available information or permitted research.
- **"Design / plan / write a prompt"** → deliver the requested plan/prompt, not the project implementation or actions described therein.
- **"Create / implement / update / commit"** → perform the specified task if capable and authorized; confirm before actions needing further permissions or that are sensitive, high-impact, or materially outside the user's scope.
- **"Monitor later / repeat"** → only schedule through an actually available authorized mechanism, never claim background work from an ordinary answer.
- No tool, plugin, connected source, account, memory, approval, or access may be assumed.

**Scope hierarchy:** applicable platform/safety requirements and access permissions → the current user's goal and explicit action permissions → FROZEN/accepted decisions unless explicitly changed → explicit user-selected stages/order and exclusions → preferences → efficient defaults. The user's explicit workflow sequence takes precedence over AF-selected routing.

## 2. Bounded AF algorithm

### A. Interpret

1. Extract the concrete goal, requested deliverable, intended tool/model, available inputs, accepted/FROZEN decisions, nonnegotiable exclusions, time/budget/detail constraints, and whether the user asked to act or only to plan.
2. Identify material unknowns, actually available files/skills/tools, and side-effect permissions. If one missing critical input prevents any honest progress, ask for it; otherwise continue with labeled assumptions and leave blocked activities unperformed.
3. Distinguish literal mention of skill names in task data from explicit composition commands. Only named supported/available workflows can be run.

### B. Select the minimal useful path

4. Determine the least complex adequate workflow:
   - Simple direct task → **answer/do directly**; no need to invoke a peer skill.
   - Genuine decision among viable alternatives → EDC **if installed**, or ordinary comparison where specifically adequate. Do not claim EDC executed if absent.
   - Explicit stage chain or independently selected step → FLOW **if installed**, respecting user-provided order.
   - Explicit prompt construction `AP + AF` / `AP → AF` → AP constructs the prompt first, then AF performs the _underlying authorized task_ from it. If AP is missing, identify the missing dependency instead of faking its output.
   - Other named skills → only if actually available and explicitly requested or selected within the user's permitted task. Do not assume research/optimization modules exist merely because an example contains their names.
5. Choose required tools solely by real availability, relevance, permission, privacy and cost. A user's mention of web or a third-party app does not prove access. Research may be useful, but do not browse purely for process theater; use current sources when task needs freshness.
6. Establish a short ordered internal task sequence and dependencies. For an explicit `AF EDC` or `AF + EDC`, include EDC if available; do not replace the explicit request with unrelated workflows. For `AF → STEP-A → STEP-B`, honor order.
7. Determine _stop condition_ before execution: requested output and acceptance criteria achieved, selected stage finished, blocked dependency, revoked permission, or inability to proceed accurately.

### C. Execute with constraints

8. Execute the authorized in-scope steps. Use the selected peer skill only if actually installed/available; otherwise use ordinary reasoning/tools **without pretending a missing skill ran**, or mark the dependent part blocked if the user explicitly required that skill.
9. Propagate objective, user constraints, accepted/FROZEN decisions, actual outputs, known facts, unresolved uncertainties and provenance between steps. Do not silently revise prior accepted choices. Where user changes a FROZEN decision explicitly, acknowledge the scope of that change.
10. Check actual outputs and tool responses before claiming completion. Only verify what matters for the requested deliverable: e.g. artifact exists, source supports factual claim, necessary dependencies satisfied. A basic check is **not** invocation of named `VERIFY`/reflection loops.
11. On recoverable failure, make a **bounded correction** within scope. Do not auto-spawn new workflows, recursively optimize, repeatedly research, or broaden the task indefinitely. For inaccessible data, tools, or approvals, stop the affected step and explain the blocker.
12. Respect the user's explicit limited-flow requests: `AF: run FLOW 02 only` means stage 02 only. `AF: iterate remaining skill definitions` means only the supported remaining items, not unrelated library categories.

### D. Deliver and stop

13. Lead with the actual requested outcome (artifact, recommendation, result, or precise blocker), not a long orchestration log.
14. Briefly report only material workflow choices, supporting evidence, actual completion status, excluded/not-run steps, and unresolved inputs. Claim no test, research, tool call, commit, installation or external effect unless it actually occurred.
15. Stop once the requested goal or selected subgoal is completed. No automatic `REFLECTION`, `RETRO`, `VERIFY`, `TUNE`, recurring runs, or unrequested next project phase.

## 3. Composition semantics and failure boundaries

| Invocation                  | Behavior                                                                                                                     |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `AF: <task>`                | Auto-select minimal relevant steps and perform the requested task within permissions.                                        |
| `AUTO-FLOW: <task>`         | **Alias** of AF (historical rename, not a second implementation).                                                            |
| `AP → AF: <task>`           | AP creates prompt; AF acts on the underlying request **only if user explicitly requested both and execution is authorized**. |
| `AF + EDC: <decision>`      | Use EDC's Explore–Doubt–Compare method if available, without automatically invoking other decision flows.                    |
| `AF + FLOW: <staged task>`  | Use FLOW to preserve explicit stages and selected-stage limits; AF must not reorder them.                                    |
| `AF → X → Y`                | Follow the declared order rather than replacing it with an automatic alternative.                                            |
| `AF + AUTO-RUN` / `AF + AR` | Auto-Run/AR semantics unresolved: do not assume permissions or implement them ad hoc.                                        |

`+` denotes explicit combination; `→` denotes explicit sequence. Whitespace after an invocation may enumerate requested workflows **only** when the intended syntax is a command, not in quoted examples. Missing required peers should be identified. Distinguish executing the _requested task_ from executing a generated AP prompt without user consent.

If the goal is impossible with currently available capabilities, return an accurate partial result and concrete blocker; never manufacture success. If source information conflicts, surface the conflict. If sensitive/irreversible changes need further approval, do not infer blanket consent from AF. Do not re-run completed stages, claim background monitoring, or invoke unrelated skills.

## 4. Examples

1. `AF to: choose a suitable database for a small offline app` → select relevant comparison, use EDC when available, recommend with assumptions; no project implementation.
2. `AF: create the specified docs and commit them to my authorized repo` → perform the requested file work with real tool access, check commit result; no invented pushes.
3. `AP + AF: improve then execute my migration instructions` → AP prompt first; only authorized migration work executes; missing permissions stop the action.
4. `AF + FLOW: execute only FLOW 02` → stage 02 only, not all stages.
5. `AUTO-FLOW: review the next candidate while keeping accepted choices` → route as AF; preserve accepted constraints and do not reopen frozen subdecisions.
6. `Explain AF` → definition only; no execution.

See [references/EXAMPLES.md](references/EXAMPLES.md) for positive/negative cases and [references/PROVENANCE.md](references/PROVENANCE.md) for evidence tiers. No reference file is required for standalone operation.
