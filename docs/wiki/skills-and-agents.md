# Skills, agents and models

Moved from `CLAUDE.md`, "Skills", "Model and effort" and "Agent skills". Read it before you pick an owner or vendored
skill, a subagent, a model or an effort level, or use the issue tracker or an external peer. The seven core skills and
`caveman` are in `CLAUDE.md`.

## Owner and vendored skills

- `ledger-check` — compare merged pull requests with the ledger and report only discrepancies (`/ledger-check`)
- `maker`, `goal-builder`, `goal-runner` — owner skills (D-733): pick a subagent per task; build a goal file when none matches; run a goal's tasks, goal files in `goals/<slug>.md`; `cleanup-sweep` — read the project in areas into a Must/Should/Nice ledger with a route per row, then apply the safe rows after a boundary gate (`.claude/skills/cleanup-sweep/`)
- `maker-counter` — owner skill copied from `ai-config`: checks the agents `maker` assigned to a goal's tasks and suggests a
  better one; `maker` runs it by itself after three or more picks
- `apl` — owner skill copied from `ai-config`; runs only on its explicit command
- `feedback-optimizer` (analyzes feedback and fixes through one human-merge pull request) — owner skill copied from
  `ai-config`; to evaluate or improve a named skill, use `skill-creator` (account skill, not in this repository)
- Vendored third-party skills: listed with source and licence in `.claude/vendored-skills.json`; they rank below code
  and tests in Precedence (D-717)
- Vendored third-party agents (curated subset): `.claude/agents/`, listed with source and licence in
  `.claude/vendored-agents.json`; same rank as vendored skills (D-717)
- Triggers for the vendored skills and agents, "use when" and "do not use when", in `.claude/vendored-triggers.md`
  (repo-owned index; the vendored files stay unedited, D-717)

## Model and effort

In the Claude app, use Opus for work spanning several packages or an ADR and Sonnet for single-file fixes and reviews.
Keep the default effort; raise it one level only for a hard task, then lower it again.

## Haiku workers

Owner instruction 2027-01-01. Repository-owned agents `.claude/agents/explore.md` (overrides the built-in `Explore`) and
`builder.md` run on Haiku; `code-reviewer` (Sonnet) reviews. Try one agent, or lower effort, before delegating.

- Delegate independent searches and small checkable changes. Keep one writer on coupled files.
- `maker` picks the agent. For its Haiku work that is the best-matching specialist with `model: haiku` on the call;
  review, security, test writing, translations and debugging keep their pins.
- A brief has: **Goal**, **Files**, **Done when** (a command), **Out of scope**.
- The orchestrator reruns "Done when" before it accepts the work; a status line is only a claim.
- Failure ladder: one narrower brief with the error attached, then `typescript-pro` or `debugger` (Sonnet), then ask the
  owner.
- `.claude/hooks/agent-gate.mjs` refuses a generic subagent without a model; `stop-check.mjs` checks changed files and
  related unit tests before the builder, or any Haiku subagent but Explore that used Edit, Write or Bash, may stop; UI tests belong in "Done when".
- After the first runs, confirm in the transcripts that workers ran on Haiku
  ([claude-code#100082](https://github.com/anthropics/claude-code/issues/100082)).

## Agent skills

### Issue tracker

GitHub Issues (`chiriacsergiucs-v2/reps`, via `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

Default seven labels, unchanged. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the root, ADRs in `docs/adr/`. See `docs/agents/domain.md`.

### External peers

`auto` mode, model default, effort `high`. See `docs/agents/cross-model.json`.
