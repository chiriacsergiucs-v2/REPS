# Orchestration and recovery

## Run the full implementation chain

FBO is the parent coordinator. Use the existing goal skills through supported interfaces. Read their current contracts before relying on them. Never assume that writing a skill name, emitting a command or finishing a planning skill executed the next stage.

| Stage | Required action | Exit evidence |
| --- | --- | --- |
| Plan | Pass the original objective, selected findings, limits, target paths, dependencies, risk, acceptance criteria and rollback options to Goal Builder. Reconcile matching goals before creating one. | One complete goal with every selected ID mapped to tasks and checks |
| Route | Share the verified inventory with Maker where needed. Choose inline work, qualified workers and an independent reviewer. | Named responsibilities, file claims and test scope |
| Execute | Give Goal Runner the existing goal path with manual merge and a single-PR constraint. Use subsessions only when appropriate, supported and authorized. | Integrated diff, task outcomes and current revisions |
| Verify | Run the applicable functional, regression, format, lint, type, packaging and documentation checks. Inspect actual results including test counts. | Per-requirement proof on the tested revision |
| Review | Obtain the required independent review, resolve valid findings and repeat invalidated checks. Respect projects requiring review after PR opening. | Current verdicts, reviewer independence and unresolved findings |
| Publish | Reconcile remote state, push one branch and open or update one PR when permitted by the gates. | Actual PR URL, target and head SHA |
| Monitor | Observe required CI and reviews, diagnose failures, repair authorized issues, refresh evidence and update that same PR. | Current checks and approval status |
| Handoff | Report verified results, unresolved blockers, estimated impact and the remaining human merge step. | Accurate terminal state and next action |

Goal Builder's planning stop returns control to FBO. Where supported, pass the completed goal directly to Runner so its new-goal picker is unnecessary. Carry forward already supplied decisions. Do not circumvent mandatory approvals. The parent must drive the next stage after each child returns. Use one publication owner. When Runner handles remote actions, FBO reconciles its result without publishing again.

When a supporting skill is absent, use equivalent available tools and workflow steps within the same authority. Name the fallback. Do not silently downgrade an explicitly requested execution mode or required specialist review. If no valid substitute exists, report the exact blocker and preserve resumable progress.

### Integration and checks

- Inspect the target branch, open PRs, branch claims, local changes, CI configuration, templates and project conventions. Work from the current base on an isolated branch. Never destroy unrelated changes.
- Keep internal waves in one PR. Reconcile shared files and generated artifacts once. Keep explanations, documentation, tests and related configuration consistent. Avoid unrelated refactors.
- Keep proofs for independent requirements distinct even when one suite executes them. Confirm test discovery. A skipped suite, unavailable device, stale log or inaccessible reviewer is never a pass.
- On change, invalidate affected proofs and repeat the necessary checks. Follow stricter project requirements for current head and base. Use the Goal Runner checkpoint helper when available. Do not treat local state as authenticated evidence or merge authorization.
- Bound repair loops by project policy. Otherwise allow up to five implementation repair rounds and two review repair rounds. Stop repeating the same ineffective action. Retry a confirmed infrastructure failure at most once when authorized and no replacement exists. Never hide a failure by weakening a check.

### Publication and recovery

- Before retrying a push or PR creation, check the exact branch, head, base and existing PRs. If a previous operation succeeded, resume from that point. Avoid duplicate PRs and bookkeeping-only pushes.
- Prefer events or subscriptions for CI. Otherwise poll the specific outstanding condition with a bounded timeout. Do not wait on a human merge. Reconcile current remote state after every wake and before reporting. Never count cancelled, superseded or stale jobs as successful.
- Distinguish green CI from required approvals. If CI passes and human approval is outstanding, report that precise state. Never claim merge readiness without the applicable approvals, resolved required reviews and fresh checks.
- If the environment cannot publish, finish all permitted local work, report the verified branch and patch or commit when available, and state which permission or capability prevents publication.
- If a human already merged the change, verify the current base and avoid reapplying it. Never bypass repository rules to finish a run.

## Progress, memory and resumption

During full execution, maintain a minimal parent-owned checkpoint using the existing project ledger where possible. Keep local state outside the tracked diff unless project rules require a tracked goal. Never commit raw feedback, secrets, private conversations or billing records. Read-only modes must not create persistent files.

Store a run ID, source fingerprints, target repository, branch, base and head, user limits, original requirement IDs, selected findings, decisions, dependencies, active workers, verified outputs, test references, PR URL, CI state, pending questions and next action. Use atomic local writes and one writer. Verify restored state against Git, live PRs, input versions and actual artifacts. Reconcile active workers before replacing them. Recheck permissions on resume.

Report meaningful changes at selection, integration, review, publication, CI completion and blockers. Identify verified versus total requirements, deferred IDs and what happens next. Do not confuse work started, completed, verified, green, approved and merged.

For an existing or requested improvement register, retain stable IDs, date, sources, root cause, evidence, decision, proposed solution, implementation state, related PR, verification and observed outcomes. Append new evidence without rewriting history. Detect recurring problems, regressions, ineffective interventions, obsolete fixes and previously rejected ideas with new evidence. Never start a recursive optimization run.
