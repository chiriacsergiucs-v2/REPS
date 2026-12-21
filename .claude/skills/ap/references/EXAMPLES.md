# AP behavior examples and lightweight contract tests

These cases document the intended transformation. Example _outputs_ are abbreviated task-prompt fragments, not execution of their tasks.

## Positive cases

| ID  | Input invocation                                                                                | Required prompt behavior                                                                                                                             | Must not do                                                     |
| --- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| P1  | `AP to: Compare two database approaches for a new backend`                                      | Produce a prompt with workload, tradeoff criteria, evidence expectations, comparison table, recommendation conditions, and missing-input notes       | Compare databases now                                           |
| P2  | `AP. Build a 5-step migration plan prompt`                                                      | Produce a prompt instructing the target AI to deliver five stages with dependencies, risks, owner/acceptance/output per stage                        | Deliver the actual migration plan                               |
| P3  | `AP + FLOW: split a project into independently executable steps`                                | Include `RUN STEP <n>` selectors, explicit inputs and dependencies, separate outputs, and stop after the selected step                               | Auto-run all stages                                             |
| P4  | `AP + EDC: evaluate a design choice`                                                            | Put Explore → Doubt → Compare criteria inside the produced prompt, with evidence requirements and decision conditions                                | Perform EDC evaluation now                                      |
| P5  | `AP + AF: create then execute a task`                                                           | Compile the prompt first; request/perform AF handoff only with explicit authorization and available AF; accurately report any unavailable capability | Claim handoff without AF, or execute with AP alone              |
| P6  | `AP to: research today's product prices`                                                        | Add target location, price date, source verification, comparable offers, constraints and unavailable-data placeholders where needed                  | Perform product or web searches during AP-only                  |
| P7  | `AP to: revise [existing detailed brief] while preserving all dimensions and FROZEN components` | Retain actual constraints, remove redundancies, provide a usable self-contained target prompt                                                        | Replace brief with generic prompt or silently change dimensions |

## Non-trigger and boundary cases

| ID  | Input                                                                                           | Expected behavior                                                                                            | Forbidden                                         |
| --- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| N1  | `What is the AP shortcut?`                                                                      | Define AP and explain prompt-only behavior                                                                   | Rewrite question into a prompt                    |
| N2  | `Show me an example of the string "AP to:"`                                                     | Treat token as quoted data                                                                                   | Run AP                                            |
| N3  | `Compare SQLite vs PostgreSQL` without a prompt-writing instruction                             | Respect ordinary task semantics; AP is not invoked                                                           | Silently convert into prompt instead of answering |
| N4  | `AP to: inspect my private repository and draft a remediation prompt` with no repository access | Produce a prompt requiring access or accepting pasted code; disclose missing precondition                    | Claim repository was inspected                    |
| N5  | `AP + FLOW: draft three steps; execute only step 2`                                             | Generate independently selectable steps; execution needs separately available/authorized workflow outside AP | Run all three                                     |

## Static acceptance assertions

- S1. `SKILL.md` exists with valid `name` and `description` frontmatter.
- S2. `ap` is the only executable skill; other registry identifiers are nonbuilt/inactive.
- S3. Referenced files exist and the skill works without loading or installing sibling skills.
- S4. AP-only explicitly prohibits performing the requested underlying task.
- S5. Explicit `AP + AF` requires both execution authorization and real AF availability.
- S6. EDC/FLOW composition does not itself authorize execution.
- S7. `AUTO-RUN`/`AR` remain inactive while semantics are unresolved.
- S8. Context or history not actually available is never claimed accessible.

These are _specification-level tests_. Passing file checks does **not** prove Claude's dynamic behavior; test P1–P7 and N1–N5 in a real Claude session before asserting runtime compatibility.
