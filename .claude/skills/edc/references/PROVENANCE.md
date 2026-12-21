# EDC — evidence and reconstruction

## Evidence classes

- **HISTORICALLY_CONFIRMED:** Repeated user invocations and explanations in ChatGPT history dated September 1, 5 and 15, 2026, identify EDC as "Explore → Doubt → Compare" and require challenging assumptions before comparing/recommending. Usage included `EDC + SWEEP`, `EDC + OPT5`, and conditional structural/cost comparisons.
- **USER_SPECIFIED:** The 2026-10-10 AP compiler seed identifies EDC as a core flow, asks to preserve FROZEN decisions, honor explicit composition, and prevent hidden additional workflow execution. The user limited this skill library to seven identifiers.
- **OBSERVED:** Historical EDC responses compared cost, practicality, reliability, fabrication and alternatives, distinguishing known facts from assumptions. The user's independent flow requests required stopping after the selected flow.
- **RECONSTRUCTED:** This skill's exact trigger parsing, 15-step algorithm, hard-constraint candidate gate, source-evidence labels, optional weighting policy, missing-input branch, reusable output format, and stop conditions formalize the known behavior; they are not asserted as verbatim original instructions.
- **UNKNOWN:** Any universally required candidate count, numeric scoring formula, automatic research policy, or automatic invocation of external companion shortcuts. They are deliberately not required.

## Source pointers

- ChatGPT conversation history, user EDC definition and invocation, 2026-09-01 ("Explore-Doubt-Compare this").
- ChatGPT conversations, 2026-09-05 / 2026-09-15, user EDC definitions and examples.
- `promptv2` in this repository, lines 14–23: AF/EDC descriptions (EDC explores candidates, doubts assumptions and failure modes, compares alternatives, selects supported design).
- `sources/prompts/AP_KNOWLEDGE_TO_CLAUDE_SKILL_PROMPT_v3.0.md`, canonical EDC seed (other-identifier section) and precedence requirements.

Do not treat these pointers as proof of unavailable exact messages outside the accessible history summary. Preserve original prompt exports unchanged.
