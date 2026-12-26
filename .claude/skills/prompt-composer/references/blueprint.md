# Prompt composer blueprint

Built from the Android master prompt. Files are in the skill folder: `spec.yaml`, `examples/config.*.yaml`, `compose.py`. The unit inventory and assembled outputs are not stored. Purpose and "lost if removed" texts are my inference.

## 1. Component tree

- **C1 Mission**
  - C1.1 Run settings (domain)
  - C1.2 Objective (core)
  - C1.3 Priorities (domain)
  - C1.4 Completion intent (core)
  - C1.5 Preservation boundary (core)
- **C2 Autonomy**
  - C2.1 No user input (core)
  - C2.2 Missing-information loop (core)
  - C2.3 Hard limits (core)
- **C3 Orchestration**
  - C3.1 Parent role (optional)
  - C3.2 Parallelism (optional)
  - C3.3 Worker contract (optional)
  - C3.4 Isolation and integration (optional)
  - C3.5 Workstreams (domain)
- **C4 Defaults**
  - C4.1 Revisable defaults (optional)
- **C5 Understand**
  - C5.1 Forensics of what exists (optional)
  - C5.2 Capability register (core)
  - C5.3 Domain research (optional)
  - C5.4 Option evaluation (optional)
- **C6 Design**
  - C6.1 Organizing structure (domain)
  - C6.2 Experience areas (domain)
  - C6.3 Quality attribute engineering (optional)
- **C7 Build**
  - C7.1 Implementation rules (domain)
  - C7.2 Completion gate (core)
- **C8 Verify**
  - C8.1 Deferred test authoring (core)
  - C8.2 Ordered campaign (domain)
  - C8.3 Failure loop (core)
  - C8.4 Independent audit (optional)
- **C9 Record and deliver**
  - C9.1 Decision ledger (core)
  - C9.2 Deliverables (domain)
  - C9.3 Final report (domain)
  - C9.4 Completion conditions (core)
  - C9.5 Final directive (core)

core = keep for any task; domain = keep, content comes from slots; optional = removable.

## 2. Component cards

### C1.1 Run settings (domain)
- Purpose: Fix the operating mode up front
- Lost if removed: Reader guesses autonomy and deliverable
- Slots: title, run_settings
- Requires: none

```text
# MASTER PROMPT: {{title}}
{{run_settings}}
```

### C1.2 Objective (core)
- Purpose: State the end state
- Lost if removed: No target to judge choices by
- Slots: objective
- Requires: none

```text
## Objective
{{objective}}
```

### C1.3 Priorities (domain)
- Purpose: Rank what good looks like
- Lost if removed: Trade-offs decided at random
- Slots: priorities
- Requires: none

```text
## Priorities
{{priorities}}
```

### C1.4 Completion intent (core)
- Purpose: Stop early delivery of plans
- Lost if removed: Run ends at research or design
- Slots: none
- Requires: none

```text
Deliver the complete result in this run. Research, documents, drafts and recommendations are intermediate work; continue through execution and verification.
```

### C1.5 Preservation boundary (core)
- Purpose: say what must stay as it is and where new work is kept apart. Added after a side-by-side run: without it the composed prompt redesigned the existing desktop view.
- Slots: preserve
- Requires: none

C9.2 also now lists standard deliverables, some only when their part is on. Template text: `spec.yaml`.

### C2.1 No user input (core)
- Purpose: Run without pausing
- Lost if removed: Stalls on questions
- Slots: none
- Requires: none

```text
## Autonomy contract
Work without requesting user input, preferences, selections, approvals, confirmations, reviews or permission to continue. Resolve every decision yourself. Record each material decision in the decision ledger and present it for acknowledgment at the end; acknowledgment never blocks execution.
```

### C2.2 Missing-information loop (core)
- Purpose: Resolve unknowns with evidence
- Lost if removed: Guessing or stalling
- Slots: evidence_sources
- Requires: none

```text
When information is missing, in order:
{{evidence_sources}}
Then compare viable alternatives, select the most defensible, document evidence, uncertainty and consequences, and continue. Prefer reversible decisions when evidence is inconclusive.
```

### C2.3 Hard limits (core)
- Purpose: Bound the autonomy
- Lost if removed: Overreach and invented results
- Slots: none
- Requires: none

```text
Never invent observed behavior, findings or verification results. Where external access is unavailable, use local evidence, record the limitation and continue all independently achievable work. Respect platform, security and authorization limits. Incur no additional spending and perform no irreversible external operation. When an operation is unavailable, pursue permitted alternatives. Never reduce scope silently.
```

### C3.1 Parent role (optional)
- Purpose: One owner for state and decisions
- Lost if removed: Diverging decisions
- Slots: none
- Requires: C3.3

```text
## Orchestrator
Act as the permanent parent orchestrator. You own execution state, scope and requirement preservation, research coordination, design consistency, dependencies, shared contracts, decisions, conflicts, integration, quality, final verification and completion reporting. Workers report only to you, never ask the user, and forward doubts and blockers; you decide and reply.
```

### C3.2 Parallelism (optional)
- Purpose: Use available capacity
- Lost if removed: Slower sequential run
- Slots: none
- Requires: C3.1

```text
Keep a current execution graph. Run every independent workstream concurrently with no artificial limit, bounded by real capacity, isolation and dependencies. Spawn workers as work appears and replace finished ones. Parallelize research aggressively and building where contracts allow. If workers are unavailable, run the same work by other parallel tooling or in sequence without dropping scope. Never claim workers or parallel runs that did not happen.
```

### C3.3 Worker contract (optional)
- Purpose: Make hand-offs complete
- Lost if removed: Unusable worker results
- Slots: none
- Requires: C3.1

```text
Each worker receives: context, ownership boundaries, inputs and dependencies, approved shared contracts, expected deliverables, acceptance criteria, constraints, reporting rules.
Each worker returns: completed work, modified items, decisions with evidence, dependencies introduced, remaining uncertainty, integration instructions, verification status, outstanding issues.
```

### C3.4 Isolation and integration (optional)
- Purpose: Prevent collisions
- Lost if removed: Overlapping writes
- Slots: none
- Requires: C3.1

```text
Prevent overlapping writes through isolated copies, exclusive ownership or parent-controlled integration. Avoid duplicate work and incompatible decisions; keep a single authoritative direction.
```

### C3.5 Workstreams (domain)
- Purpose: Name the parallel work
- Lost if removed: Areas missed
- Slots: workstreams
- Requires: C3.1

```text
## Parallel workstreams
Launch eligible streams immediately; subdivide as complexity appears.
{{workstreams}}
Workers may discover more; reconcile their outputs.
```

### C4.1 Revisable defaults (optional)
- Purpose: Remove early questions
- Lost if removed: Early decisions relitigated
- Slots: defaults
- Requires: none

```text
## Defaults
Starting decisions; revise them when evidence says so.
{{defaults}}
```

### C5.1 Forensics of what exists (optional)
- Purpose: Learn current behavior before changing it
- Lost if removed: Features silently lost
- Slots: forensics_targets, hidden_places
- Requires: none

```text
## Study what exists
Before freezing decisions, inspect (do not rely only on what is visible on the surface):
{{forensics_targets}}
Trace every capability from where it starts to its visible outcome. Also inventory what is easy to miss:
{{hidden_places}}
```

### C5.2 Capability register (core)
- Purpose: Single list the end is checked against
- Lost if removed: Gate and audit have no baseline
- Slots: register_columns
- Requires: none

```text
## Capability register
List every capability with: {{register_columns}}
Give each one an explicit disposition. Preserve intended behavior; record defects separately.
```

### C5.3 Domain research (optional)
- Purpose: Borrow what works
- Lost if removed: Design from habit
- Slots: research_sources, research_questions
- Requires: none

```text
## Domain research
Determine the domain from evidence. When access allows, research:
{{research_sources}}
Investigate how they handle:
{{research_questions}}
Separate documented from observed behavior; record sources, dates, findings, limits and applicability. Challenge conclusions against the real workflows and turn them into decisions.
```

### C5.4 Option evaluation (optional)
- Purpose: Choose tools or suppliers on evidence
- Lost if removed: First familiar option wins
- Slots: option_subject, option_kinds, option_criteria
- Requires: none

```text
## Evaluate {{option_subject}}
Use the current approach as baseline. Consider:
{{option_kinds}}
For each viable candidate check:
{{option_criteria}}
Verify claims against primary sources, reject candidates that lose required capabilities, compare on representative workloads, adopt a new one only for a clear net gain, keep it replaceable and record the rejected ones.
```

### C6.1 Organizing structure (domain)
- Purpose: Shape around user intentions
- Lost if removed: Old structure copied
- Slots: structure_rules
- Requires: none

```text
## Structure
{{structure_rules}}
```

### C6.2 Experience areas (domain)
- Purpose: Area-specific quality rules
- Lost if removed: Generic result
- Slots: design_areas
- Requires: none

```text
{{design_areas}}
```

### C6.3 Quality attribute engineering (optional)
- Purpose: Treat one attribute as architecture
- Lost if removed: Fixed too late
- Slots: quality_name, quality_rules
- Requires: none

```text
## {{quality_name}}
Treat this as a design requirement. Identify critical paths before building. Set measurable targets from guidance, real capacity and representative workloads; measure at final verification and keep measurements apart from estimates.
{{quality_rules}}
```

### C7.1 Implementation rules (domain)
- Purpose: How the thing is built
- Lost if removed: Placeholders and breakage
- Slots: build_rules
- Requires: none

```text
## Build
Implement real, connected functionality for every capability; no placeholders or unfinished flows. Preserve what must not change.
{{build_rules}}
```

### C7.2 Completion gate (core)
- Purpose: Whole build before testing
- Lost if removed: Partial work gets tested and shipped
- Slots: gate_checks, deferred_checks
- Requires: C5.2

```text
## Completion gate
Continue until everything is built. Before testing, reconcile the capability register against the work and confirm:
{{gate_checks}}
Resolve omissions immediately. Do not write tests and do not run incremental {{deferred_checks}} during building, and do not stop at scaffolding or partial delivery.
[?W2]If a confirmation cannot be satisfied after permitted recovery, record it as blocked and continue with the rest.
```

### C8.1 Deferred test authoring (core)
- Purpose: Write tests once the build is whole
- Lost if removed: Churn on half-built work
- Slots: test_areas
- Requires: C7.2

```text
## Verification
Start only after all work is integrated. Write the full set of tests or acceptance checks now:
{{test_areas}}
```

### C8.2 Ordered campaign (domain)
- Purpose: One dependency-ordered pass
- Lost if removed: Unordered partial checks
- Slots: check_order
- Requires: none

```text
Find and record the exact check commands or procedures from the project itself, then run one consolidated campaign in this order, respecting real dependencies:
{{check_order}}
```

### C8.3 Failure loop (core)
- Purpose: Fix causes and prove it
- Lost if removed: Failures hidden or gates weakened
- Slots: none
- Requires: none

```text
For each failure: diagnose the cause, correct the work or the invalid test, re-run affected checks, verify dependent behavior, and continue until resolved or genuinely blocked. Never weaken checks or remove functionality to pass. Do not repeat successful full runs without reason. If infrastructure is unavailable, try permitted recovery, then record the check as unverified with the reason.
[?W1]After {{retry_limit}} attempts on one failure or finding, record it as blocked with what was tried.
```

### C8.4 Independent audit (optional)
- Purpose: Challenge the integrated result
- Lost if removed: Self-confirmation
- Slots: audit_perspectives
- Requires: C5.2

```text
## Independent audit
Have reviewers, where available, challenge the result from these viewpoints:
{{audit_perspectives}}
Use realistic complex cases. Compare capability by capability and classify each as verified, unverified, blocked or missing. Resolve every actionable finding and repeat affected checks.
[?W5]With no independent reviewer, do one separate pass per viewpoint and label the audit as self-review.
[?W7]Also search the original for capabilities the register missed.
```

### C9.1 Decision ledger (core)
- Purpose: Make autonomous choices reviewable
- Lost if removed: Choices untraceable
- Slots: none
- Requires: none

```text
## Decision ledger
Maintain it throughout. Each material decision has a stable ID, phase, problem, evidence, references, alternatives, choice, rationale, rejected options, functional, technical and compatibility consequences, risk, reversibility, affected capabilities and items, verification evidence and acknowledgment status (pending). Include decisions about missing information and conflicting evidence. Separate facts, judgments and open uncertainty; group by impact.
[?W8]A decision is material if it changes scope, behavior, cost, compatibility or is hard to reverse.
```

### C9.2 Deliverables (domain)
- Purpose: Name what must exist at the end
- Lost if removed: Work without artifacts
- Slots: deliverables
- Requires: none

```text
## Deliverables
{{deliverables}}
```

### C9.3 Final report (domain)
- Purpose: Short summary with links
- Lost if removed: Reader must dig
- Slots: report_items
- Requires: none

```text
Give a concise final report containing:
{{report_items}}
Keep detail in the supporting documents.
```

### C9.4 Completion conditions (core)
- Purpose: Define done
- Lost if removed: False claims of completion
- Slots: completion_conditions
- Requires: none

```text
## Completion conditions
Completion requires:
{{completion_conditions}}
If a mandatory condition stays blocked, name it exactly and keep all completed work. Never call incomplete or unverified delivery complete.
```

### C9.5 Final directive (core)
- Purpose: Restate the run shape at the end
- Lost if removed: Weaker recency of key rules
- Slots: none
- Requires: none

```text
## Directive
Start now.
[?C3.2]Launch independent workstreams without artificial limits.
[?C5.1]Study what exists first.
[?C5.3]Research deeply.
Decide and record, build everything, integrate, test at the end, verify and fix.
[?C8.4]Audit the final result.
Deliver. Do not pause for acknowledgment, split delivery across user-triggered runs or push feasible work to a later conversation. Stop only after verified completion or when all authorized recovery paths are exhausted.
```

## 3. Flow

Full diagram and numbered steps: `flow02-pattern-report.md` section 9. Component order: C1 → C2 → C3 → C4 → C5 → C6 → C7 → C8 → C9; loops live in C2.2, C7.2, C8.3, C8.4.

## 4. Configuration

`off:` lists optional parts to drop, `slots:` fills values, `switches_on:` adds fixes. Presets: full = `off: []`; lean = every optional part off: `[C3.1, C3.2, C3.3, C3.4, C4.1, C5.1, C5.3, C5.4, C6.3, C8.4]`.

## 5. Assembly rules

- Order: component ID order, then enabled switch texts.
- Run: `python compose.py <config.yaml> > prompt.md`.
- Empty slot or unmet requirement: the assembler stops with the ID.
- Turning a part off: also turn off what requires it. C5.2 and C7.2 are core and cannot be removed.
- Conflicts between parts: none declared. Conflicts between rules: switch W4 ranks them.

## 6. Source weaknesses (switches, all off in the Android config)

| Switch | Name | Fixes |
|---|---|---|
| W1 | Retry limit | No attempt limit in failure and audit loops |
| W2 | Gate blocked exit | Completion gate has no way out when blocked |
| W3 | Checkpoint and resume | One continuous run with no resume point |
| W4 | Rule precedence | Rules are not ranked |
| W5 | Reviewer fallback | Self-review can pass as independent |
| W6 | Mandatory gates may run early | Deferred checks conflict with required repo gates |
| W7 | Missed-capability sweep | Register completeness depends on the first study |
| W8 | Material decision defined | Material decision is undefined |

## 7. Checks (desk and script checks; no AI ran a composed prompt)

- **PASS** Coverage: 455/455 units map to exactly one subcomponent; unmapped: []
- **PASS** Round trip: errors: []; 314/455 units sit on source lines reproduced verbatim; the other 141 are core units rewritten as template text (checked by reading, not mechanically)
- **PASS** Transfer relocation: errors []; source-domain terms []; empty slots []
- **PASS** Transfer migration: errors []; source-domain terms []; empty slots []
- **PASS** Removal: 10 optional parts, each off with its dependents, on both test inputs: no errors, no references left

Fix rounds used: 1 of 3 (software wording left in the non-software output, found by reading, not by the first check).

Limits:
- Round trip is not behavior-equivalence: 141 units are rewritten and were only compared by reading.
- "Similar result" is untested until a composed prompt is actually run.
- Domain slots (design areas, checks, deliverables) must be written for each new task; the quality of the result depends on them.
- Removal checks look for set phrases; a subtler reference could slip through.

## 8. Mapping: unit → component

| Component | Units |
|---|---|
| C1.1 | U1-9 |
| C1.2 | U10-14 |
| C1.3 | U15-29 |
| C1.4 | U30-32 |
| C2.1 | U33-45 |
| C2.2 | U46-53 |
| C2.3 | U54-60 |
| C3.1 | U61-66, U74-79 |
| C3.2 | U67-73, U89-90 |
| C3.3 | U80-87 |
| C3.4 | U88, U91-92 |
| C3.5 | U119-138 |
| C4.1 | U93-118 |
| C5.1 | U139-159 |
| C5.2 | U160-164 |
| C5.3 | U165-191 |
| C5.4 | U192-218 |
| C6.1 | U219-235 |
| C6.2 | U236-301 |
| C6.3 | U320-335 |
| C7.1 | U302-319 |
| C7.2 | U336-352 |
| C8.1 | U353-360 |
| C8.2 | U361-371 |
| C8.3 | U372-383 |
| C8.4 | U397-407 |
| C9.1 | U384-396 |
| C9.2 | U408-419 |
| C9.3 | U420-427 |
| C9.4 | U428-442 |
| C9.5 | U443-455 |

No unit was dropped.
