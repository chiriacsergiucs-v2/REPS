# Chat report

## Output contract

Keep the user-facing result proportionate to the task. For a complex run, provide the following sections in the report or a linked artifact. Avoid duplicating long tables in the chat and PR. Include sufficient sanitized evidence for reviewers.

### Executive summary

State the objective, largest bottleneck, largest quality risk, biggest avoidable cost, selected intervention, verified result and most important limitation. For full execution lead with the actual outcome and PR link when one exists.

### Evidence and baseline

Describe the input, coverage, unique incident count, uncertainty, missing measurements and sources. Separate claims made in feedback from the behavior independently observed.

### Findings and decisions

| ID | Finding | Source | Root cause | Frequency | Severity | Confidence |
| --- | --- | --- | --- | --- | --- | --- |

| ID | Proposal | Verdict | Rationale | Better alternative or missing evidence |
| --- | --- | --- | --- | --- |

### Recommendations and impact

| Priority | Fix | Speed | Quality | Cost | Effort | Risk | Confidence |
| --- | --- | --- | --- | --- | --- | --- | --- |

| Metric | Baseline | Projected | Observed after change | Delta | Evidence class |
| --- | --- | --- | --- | --- | --- |

Give a combined estimate only where defensible. Include important assumptions, overlaps and break-even conditions. Do not report projected gains as measured outcomes.

### Implementation and verification

For each accepted finding give the target component, mechanism, exact behavior change, dependencies, drawbacks, failure paths, acceptance criteria, verification method and rollback. In planning modes include the optimal implementation order. In full runs report the actual changes and remaining gaps.

| Finding | Task | Changed paths | Evidence | Tested revision | Status | Next action |
| --- | --- | --- | --- | --- | --- | --- |

List rejected, deferred and already implemented items with reasons. Finish with one accurate outcome such as **ready for manual merge**, **awaiting review**, **CI pending**, **blocked**, **partially implemented**, **no change justified** or **analysis complete**. Include the branch, PR URL, head, required checks and approvals when applicable. Distinguish repository publication from updating installed copies.
