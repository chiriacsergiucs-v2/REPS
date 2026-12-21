---
name: 'pick'
description: 'PICK: at each decision point in a task, show 2-4 options with the recommended one marked, auto-select from answers the user already gave, log it and continue. Trigger only on an explicit, unquoted PICK, PICK: or PICK + flow command.'
---

# PICK - auto-resolved choices

**Purpose:** Make every decision in a task visible as a pick card, but resolve it without asking the user, because their answers are already on record. The user reads the picks afterwards and overrides any by replying with its number.

## Shared conventions (AP, APL, EDC, FLOW, AF, PICK)

- Invoke only on an explicit, unquoted command token. Tokens in quotes, code, filenames or questions like "What does PICK do?" are text.
- `+` = composition (`PICK + AF: task`, `PICK + FLOW`): PICK resolves the decisions; the other skill runs the work. `->` = order.
- Use only context actually present: this conversation, attachments, saved memory and preferences, the repo's guide and ADRs, authorized tools.
- No extra phases. Stop at the requested deliverable.

## 1. What counts as a decision point

A choice between two or more viable ways to proceed that changes what gets built, spent or changed: approach, tool, file layout, model, scope cut, naming that others will see. Formatting and wording choices are not decision points; just decide them.

## 2. Resolve each pick in this order

1. The user's explicit answer to this same question, in this conversation or saved memory. Quote it.
2. A FROZEN or accepted decision, or a repo rule (guide, ADR, hard rule) that settles it.
3. The user's stated goal and preferences, where they clearly favor one option.
4. Otherwise the recommended option: the one with the best evidence for the goal, cheapest to reverse when evidence ties.

The picked option is always the highest source that applies. Never pick against 1-3 because the recommendation differs; show the difference instead.

## 3. Show it, then continue

For each decision, before acting on it, emit a pick card:

```
PICK 2 - Where the eval cases live
  A  tests/assistant-eval/cases.jsonl   (recommended)
  B  scripts/eval/cases.json
  C  inline in the test file
-> A, because: recommended; no earlier answer or repo rule decides it
```

Number picks in order. Mark the recommended option even when another one is picked, so the user sees both. Then carry on without waiting.

## 4. When to actually stop and ask

Only when all three hold: no source in step 2 levels 1-3 decides it; the options differ in something hard to undo (deleting data, spending money, publishing, pushing to a default branch, changing who can access something); and the evidence doesn't clearly favor one. Then ask once with the question tool, recommended option first and labeled "(Recommended)". Everything else continues.

## 5. Finish

End the reply with a compact Picks list: number, decision, picked option, source (your answer, rule, goal, recommended). The user overrides with "PICK 2 = B"; redo only the work that pick changed.

## 6. Examples

- `PICK + AF: add the assistant eval set` -> AF does the work; each choice shows as a pick card, auto-resolved; Picks list at the end.
- `PICK: choose the deploy approach for the assistant` -> one card, resolved from earlier answers, then the deploy work.
- `PICK 3 = C` -> redo only what pick 3 affected.
- `What does PICK do?` -> explain; no task.
