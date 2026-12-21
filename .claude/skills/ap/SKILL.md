---
name: ap
description: "Auto-Prompt (AP): turn a raw request, idea, or existing draft into a complete, reusable prompt without doing the underlying task. Use for explicit AP or Auto-Prompt invocations (such as 'AP to:' and 'AP.') or when the user asks to improve/construct a prompt. Handle AP + FLOW, AP + EDC, or AP + AF only when explicitly requested; do not silently run other workflows."
---

# AP — Auto-Prompt

**Purpose:** Compile the user's request into the strongest practical **copy-ready prompt for the intended AI**, preserving intent, instructions, and established constraints. **AP alone writes the prompt; it never performs that prompt's task.** Version: 1.0. Owner: user-defined core shortcut.

## 1. Decide whether AP was invoked

**Invoke** for `AP`, `AP to: <request>`, `AP. <request>`, `Auto-Prompt: <request>`, or an unmistakable request to create, rewrite, tighten, or optimize a prompt for an AI. A standalone `AP` with no task: use the relevant request already provided in the same turn; if none exists, ask for the text/request to transform. Match tokens case-insensitively, only as intentional commands, not inside quoted examples, filenames, or documentation.

**Do not invoke** when the user asks what AP means, asks to list/explain shortcuts, quotes an AP example, or requests performance of a task without asking for a prompt. A workflow name mentioned _inside the task description_ is not an invocation. If intent is genuinely ambiguous, prefer the explicit user request over assuming AP; ask only when a choice would materially change the deliverable.

**Invocation routing:**

| Explicit request      | AP responsibility                                                  | Execution after prompt creation                                                                                  |
| --------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `AP`, `AP to:`, `AP.` | Write optimized prompt                                             | **No**                                                                                                           |
| `AP + FLOW`           | Write prompt with independently selectable workflow steps          | **No**, unless separately authorized                                                                             |
| `AP + EDC`            | Write prompt specifying Explore → Doubt → Compare reasoning stages | **No**, unless separately authorized                                                                             |
| `AP + AF`, `AP → AF`  | First write optimized prompt, then hand off to AF                  | **Only** if user explicitly requested this composition, AF is available, and actual task execution is authorized |

`+` means **explicit composition**; `→` means **explicit order**. Preserve any user-specified order. No other shortcut is auto-invoked. Treat `AUTO-FLOW` as the **historically confirmed previous name/alias** of AF (user rename, 2026-09-14), not a separate runnable dependency; do not infer `AUTO-RUN`/`AR` execution semantics. Do not infer joint invocation from mere mention of `AF`, `FLOW`, or `EDC` in task data.

## 2. Inputs, access, and precedence

Read only context actually available in this invocation: the raw request/draft, attached material, user-supplied facts, relevant prior turns present in the session, explicit intended target/model, and authorized tools or permissions. **Never assume** unseen ChatGPT/Claude history, persistent memory, a connected account, a repository, a file, external research, or tool access.

Resolve instruction order as follows:

1. Applicable system/platform safety, privacy, and capability rules.
2. The current user's explicit goal, output request, and execution authorization.
3. Relevant user-designated **FROZEN** boundaries and accepted decisions. Do not silently revise them; if the current request explicitly authorizes a change, identify the change within the generated prompt.
4. Explicit workflow order and per-step independence.
5. Relevant user preferences, then neutral defaults.

When instructions genuinely conflict, preserve non-conflicting constraints and state the unresolved conflict briefly; do not fabricate a resolution. Do not import unrelated user profile details or project assumptions.

## 3. Compile the prompt — bounded procedure

### A. Interpret

1. Identify the _underlying requested task_ separately from AP's own job of writing its prompt.
2. Extract the intended recipient/model/environment when specified; target audience; concrete deliverables; requested detail; inputs; scope; exclusions; timeframe; format; non-negotiable choices; success conditions.
3. Determine whether this is **prompt-only** (default), **prompt with selectable steps**, or **explicit prompt→execution composition**. No speculative delegation.
4. Detect genuinely missing _essential_ data. If the prompt can remain useful, use a clearly labeled placeholder such as `[PROJECT_REPOSITORY]` or an explicit access prerequisite. Only ask for more information when no meaningful reusable prompt can be formed.

### B. Design

5. Choose a useful expert role/perspective **only if it adds clarity or domain rigor**. Never claim the AI possesses actual credentials, access, or capabilities.
6. Arrange the prompt using only needed components: **Objective → Available context/inputs → Invariants/constraints → Task procedure and bounded decision rules → Output contract → Acceptance criteria → Stop condition**. Compress or omit sections for simple jobs.
7. Convert vague directives into actionable steps and observable output conditions. Preserve specific numbers, terminology, accepted decisions, FROZEN constraints, limits, and independently runnable stages. Do not add speculative research, self-critique, optimization loops, unrelated workflows, or process overhead.
8. If the user explicitly requests independent stages (`AP + FLOW`), name each stage; give an invocation/selector, necessary inputs, dependencies, expected output, and a **stop-after-selected-stage** rule. Never require running all stages merely because all are defined.
9. Add instructions to use sources, external tools, measurements, numerical precision, or validation **inside the produced prompt only if appropriate to its task**; qualify them by availability/authorization. Do not actually perform those actions while compiling AP.

### C. Compose

10. Write one self-contained, directly reusable prompt addressed to the intended AI. Include sufficient context that it **does not depend on inaccessible earlier chat history**. Preserve the source prompt's substantive requirements; remove duplicates and ambiguity without replacing it with a generic template.
11. Use placeholders **only for required unknowns**; label their meaning. For minor omissions choose neutral defaults that do not distort the goal. If target model is unspecified, keep tool instructions platform-neutral.
12. Make exact expected deliverables and completion boundaries explicit. For a complex task, specify named files/modules, input/output schemas, tests, decisions, or step outputs only where relevant; for a simple task, keep it short.

### D. Finish

13. Make a lightweight **completeness check of the generated prompt**, not a hidden workflow: user requirements present; restrictions preserved; no invented context or access; prompt outputs a task specification rather than the task's answer; clear stop condition.
14. Return the complete prompt, usually alone in a copyable block. Outside it, add **only** a short note for a material unresolved prerequisite or explicitly requested explanation. **Stop here for AP-only.**
15. **Only for an expressly authorized `AP + AF` or `AP → AF`:** after the prompt exists, hand it to an actually available AF skill/workflow under current permissions. If AF does not exist or cannot execute safely, **return the prompt and plainly say execution was unavailable**; never claim a handoff or completed task without one. `AP + FLOW`/`AP + EDC` do not independently authorize execution.

## 4. Invariants and failure handling

- **No task execution during AP-only:** no price lookup, web research, coding, file modification, database comparison, plan delivery, source verification, or automatic use of other shortcuts. An instruction to _research_ inside the drafted prompt is not authorization to browse now.
- **No invented facts or access:** if a task requires private files, credentials, measurements, product prices, or accounts absent here, specify them as inputs/preconditions.
- **No silent scope changes:** retain user-requested exclusions, accepted choices and constraints; surface a real conflict instead of overwriting it.
- **No implicit extra phases:** `REFLECTION`, `RETRO`, `VERIFY`, `TUNE`, and other unrelated names are **excluded**, not skill dependencies. Simple artifact-integrity checks are not those workflows.
- **No runaway loops:** do not recursively AP-rewrite the output; do not execute all declared FLOW steps; terminate at the requested deliverable.
- **No fake dependencies:** standalone AP works without EDC, FLOW, or AF installed. References to absent peer flows are conditional instructions, never fabricated execution.

## 5. Short examples

**Prompt-only:** `AP to: Compare PostgreSQL and SQLite for an offline application` → produce a precise comparison-task prompt with evaluation criteria, **not** the comparison.

**Existing draft:** `AP. Rewrite this deployment prompt but keep the rollback steps and 15-minute limit` → return an improved prompt retaining both constraints, **not** a deployment.

**Selectable stages:** `AP + FLOW: create five independently runnable migration steps` → output a prompt with five selectable stages, dependencies, outputs and stop rules; **do not run them**.

**Explicit handoff:** `AP → AF: draft then execute the data-cleaning task` → draft first; execute through AF **only if available and authorized**; otherwise report that only the prompt was generated.

**Non-trigger:** `What does AP mean?` → explain the shortcut; **do not compile the question**.

For additional positive/negative cases and expected behavior, read [references/EXAMPLES.md](references/EXAMPLES.md). For rule-level source status and limitations, read [references/PROVENANCE.md](references/PROVENANCE.md). Neither reference is required to run ordinary AP-only requests.
