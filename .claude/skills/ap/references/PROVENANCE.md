# AP rule provenance and evidence limits

## Evidence classifications

- **USER_SPECIFIED:** current uploaded `AP_KNOWLEDGE_TO_CLAUDE_SKILL_PROMPT_v3.0.md`, especially `CANONICAL KNOWLEDGE SEED — AP`, `AP EXECUTION ALGORITHM`, and `BEHAVIOR TEST CASES`. Governs prospective behavior.
- **HISTORICALLY_CONFIRMED:** an explicit earlier _user_ definition/instruction represented in the available conversation-history summaries. This label establishes the summarized user instruction, **not** full-transcript access.
- **OBSERVED:** older concrete usage or assistant behavior reported in accessible history summaries; not necessarily general policy.
- **RECONSTRUCTED:** implementation mechanism added to make the skill unambiguous, testable, and independently usable.
- **UNKNOWN:** cannot be established from available evidence; no invented implementation.

## Source inventory

1. **Current uploaded specification** (2026-10-10): `AP_KNOWLEDGE_TO_CLAUDE_SKILL_PROMPT_v3.0.md`, sections `CONFIGURATION`, `CANONICAL KNOWLEDGE SEED — AP`, `SOURCE COLLECTION AND RECONSTRUCTION`, `COMPLETE KNOWLEDGE EXTRACTION CONTRACT`, `AP EXECUTION ALGORITHM TO ENCODE`, `CLAUDE-NATIVE FILES TO GENERATE`, `BEHAVIOR TEST CASES`.
2. **2026-09-14 conversation-history summary:** user proposed `ap` = Auto-Prompt, selecting the best role/perspective and key points for efficient, useful prompts; assistant provided a prompt structure and a prompt-only default. **Provenance:** explicit user proposal (historically confirmed in summary); assistant elaborations observed.
3. **2026-09-15 conversation-history summary:** explicit user definition: `AP = Auto-Prompt` strengthens/structures a request before execution; `AF = Auto-Flow` selects workflows/tools for task execution; `AP + AF` means optimize first, execute second. **Provenance:** historically confirmed from summarized user instruction.
4. **2026-09-15 and 2026-09-24 usage summaries:** a price-search request beginning with AP produced an optimized prompt; a NestJS development request combined AP and AF for downstream work. **Provenance:** observed usages, not proof of universal syntax/permissions.
5. **2026-10-10 summarized conversations:** user explicitly narrowed the config to seven core identifiers and requested independent, stepwise, per-flow skill extraction; assistant emphasized AP prompt-only default and preserving FROZEN constraints. **Provenance:** user instructions historically supported where explicitly stated; assistant expansions observed.
6. **Current official public Claude documentation:** Anthropic Agent Skills overview and Claude Code skill documentation specify `SKILL.md` YAML metadata and project/user skill directories. These validate **packaging only**, not historic AP semantics.

## Rule-by-rule classification

| Substantive rule                                                         | Status                                       | Evidence or implementation choice                                                                                               |
| ------------------------------------------------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| AP identity = Auto-Prompt, rewrite requests to effective prompts         | USER_SPECIFIED; HISTORICALLY_CONFIRMED       | Current canonical seed; 2026-09-14/15 summarized explicit user definitions                                                      |
| AP alone returns prompt, does not execute task                           | USER_SPECIFIED; OBSERVED                     | Canonical seed § Primary behavior; 2026-09-14 summary of assistant prompt-only rule; 2026-09-15 prompt-generation usage         |
| Explicit AP + AF builds then executes subject to real authorization      | USER_SPECIFIED; HISTORICALLY_CONFIRMED       | Canonical composition; 2026-09-15 user definition                                                                               |
| AP + FLOW specifies independent stages, doesn't auto-run                 | USER_SPECIFIED                               | Canonical composition and AP algorithm §§ B/D; 2026-10-10 instruction to preserve per-flow selection                            |
| AP + EDC inserts Explore → Doubt → Compare into target prompt            | USER_SPECIFIED                               | Canonical composition; no evidence for silently executing EDC                                                                   |
| Preserve known relevant constraints, accepted choices, FROZEN boundaries | USER_SPECIFIED                               | Canonical seed item 3 and input precedence; no cross-system history assumed                                                     |
| Role when useful, ordered input/procedure/output/stop design             | USER_SPECIFIED; OBSERVED                     | Current algorithm A–D; Sep 14 assistant structure was observed                                                                  |
| No unrelated REFLECTION/RETRO/VERIFY/TUNE                                | USER_SPECIFIED                               | Canonical exclusions and stop rule; no implementation of excluded flows                                                         |
| `AP to:` and `AP.` case-insensitive parsing; quoted-name non-trigger     | USER_SPECIFIED; RECONSTRUCTED                | Explicit spellings in canonical seed; case/quotation safety are conservative implementation details                             |
| `AP → AF` explicit-order syntax                                          | USER_SPECIFIED                               | Current composition semantics; past `ap af` shorthand is observed but **not** treated as universal execution authorization      |
| Output mostly one directly reusable prompt; critical caveat only         | USER_SPECIFIED; RECONSTRUCTED                | Canonical output defaults; copyable wrapper is presentation choice                                                              |
| Flow selectors `RUN STEP <n>`                                            | RECONSTRUCTED                                | Concrete convention for independent stages; user did not designate a canonical selector string                                  |
| No assumptions about network, connected files, external sessions         | USER_SPECIFIED                               | Current source/access contract                                                                                                  |
| `AUTO-FLOW` = alias of AF                                                | HISTORICALLY_CONFIRMED (additional evidence) | User explicitly requested rename of AUTO-FLOW to AF on 2026-09-14; prior provisional AP seed is superseded by confirmed history |
| `AUTO-RUN` and `AR` semantics/alias relationship                         | UNKNOWN                                      | Current seed expressly marks unresolved and inactive                                                                            |

## Contradiction / drift policy

A reported older price-search output sometimes included extra EDC-style steps even for plain AP; that is **observed assistant behavior**, not user authorization to silently invoke EDC. The current explicit seed wins: AP-only does not run or inject unrelated workflow stages. Likewise, examples of informal `ap af` phrasing do not prove every mention authorizes execution. Explicit composition and verified capability remain required.

## Limitations

The available history source is summarized past-conversation evidence, not a complete archive or original line-addressable transcripts. The current uploaded file is a complete specification for **prospective AP behavior**, but it does not establish exhaustive historical usage. No Claude runtime session was used to behavior-test this skill. Installing the ZIP is a separate user action.

## Packaging references

- Anthropic Agent Skills overview: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- Anthropic Claude Code skill guide: https://code.claude.com/docs/en/skills
- Anthropic skills guide: https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills
