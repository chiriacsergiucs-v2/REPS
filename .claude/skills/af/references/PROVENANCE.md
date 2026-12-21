# AF / AUTO-FLOW — provenance

## Evidence

- **HISTORICALLY_CONFIRMED:** On 2026-09-14, the user explicitly requested renaming `AUTO-FLOW` to `AF`. Earlier and later usage identified automatic selection/application of task-suitable workflows as its purpose. This establishes the `AUTO-FLOW` alias, **not** a separate skill or a relationship with `AUTO-RUN` or `AR`.
- **HISTORICALLY_CONFIRMED:** User requests dated 2026-09-24 used "AF auto flow AP" to route software-design work; user requests dated 2026-10-09 distinguished AF's automatic selection/ordering/execution from FLOW's explicitly selected stages.
- **USER_SPECIFIED:** The supplied `sources/prompts/AP_KNOWLEDGE_TO_CLAUDE_SKILL_PROMPT_v3.0.md` mandates exact-only scope, explicit composition, no hidden REFLECTION/RETRO/VERIFY/TUNE, and conditional AP→AF execution. The historical alias evidence updates its **provisional** `AUTO-FLOW` status without changing the archived original compiler prompt.
- **OBSERVED:** AF-like usage selected decision/research/step workflows while retaining accepted/FROZEN project choices; the `promptv2` source states "AF — automatically choose the correct build sequence, dependencies, tool usage, validation steps, and recovery actions" (lines 14–23).
- **RECONSTRUCTED:** The specific input/action classification, minimal-route heuristic, tool permission gate, bounded recovery, completion report and 15-step algorithm are portable implementation choices, not asserted to be verbatim user definitions.
- **UNKNOWN:** Any global AF permission to make irreversible changes, any requirement to invoke every available subflow, persistence across platforms, unlimited retries, or `AUTO-RUN`/`AR` semantics. These are deliberately unsupported.

## Source pointers

- ChatGPT historical user messages 2026-09-14 (rename) and 2026-09-24/2026-10-09 (composition and distinct FLOW).
- Repository `promptv2`, lines 14–23 and 514–540; original source stays unchanged.
- AP compiler seed `sources/prompts/AP_KNOWLEDGE_TO_CLAUDE_SKILL_PROMPT_v3.0.md`, composition and source-status sections.

Historical references available as summaries do not establish access to full original conversation transcripts. Avoid presenting them as verbatim extracts.
