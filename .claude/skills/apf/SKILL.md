---
name: 'apf'
description: "APF: shorthand for AP + FLOW. Compile a request into one reusable prompt with independently selectable stages (RUN FLOW NN), without executing. Trigger only on explicit, unquoted 'APF', 'APF to:' or 'APF.'."
---

# APF — Auto-Prompt + FLOW

`APF` is the short token for `AP + FLOW`. It behaves exactly like the AP skill's `AP + FLOW` route. **APF writes the prompt; it never performs the prompt's task or runs any stage.**

## Trigger

- Only an explicit, unquoted `APF`, `APF to:` or `APF.`. Tokens inside quotes, code, filenames, examples or questions ("What is APF?") are text, not commands.
- A bare `APF` applies to the request already in this turn; if none, ask for the text to transform.
- `AP + FLOW` written out in full still works via the AP skill and means the same thing.

## Procedure

Follow the AP skill's procedure (Interpret → Design → Compose → Finish) and shared conventions, with the FLOW route fixed:

1. Separate the underlying task from the job of writing its prompt. Extract target model, audience, deliverables, inputs, scope, exclusions, format, non-negotiables, success conditions.
2. Split the task into stages. For each stage give:
   - selector `RUN FLOW NN` (01, 02, …)
   - name
   - inputs
   - dependencies on earlier stages (or "none")
   - output
   - stop rule: stop after the selected stage and wait.
3. Stages must be independently selectable. Never require running all stages; never add implicit phases (REFLECTION, RETRO, VERIFY, TUNE).
4. Preserve specific numbers, terminology, FROZEN constraints and accepted decisions. Placeholders only for required unknowns (`[PROJECT_REPOSITORY]`).
5. Tool, source or validation instructions go inside the prompt, qualified by availability. Do not perform them now.
6. Write one self-contained prompt that does not depend on chat history.
7. Quick check: requirements present, restrictions kept, no invented context, stages selectable, clear stop condition.
8. Return the prompt in one copyable block. Outside it, only a short note for a material unresolved prerequisite. Stop.

## Invariants

- No task execution: no research, coding, file changes, or running any FLOW stage.
- Never recursively rewrite the output.
- Works without the FLOW skill installed; FLOW references are conditional instructions in the drafted prompt.

## Examples

- `APF: five independently runnable migration steps` → prompt with `RUN FLOW 01`–`05`; none executed.
- `APF to: research, draft and review a grant proposal` → three-stage prompt; nothing researched or drafted.
- `What is APF?` → explain; don't compile the question.
