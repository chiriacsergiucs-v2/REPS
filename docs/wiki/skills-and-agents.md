# Skills, agents and models

Moved from `CLAUDE.md`, "Skills", "Model and effort" and "Agent skills". Read it before you pick an owner or vendored
skill, a subagent, a model or an effort level, or use the issue tracker or an external peer. The seven core skills and
`caveman` are in `CLAUDE.md`.

## Owner and vendored skills

- `ledger-check` — compare merged pull requests with the ledger and report only discrepancies (`/ledger-check`)
- `watercolor-screen` — draw a new Reps screen in the Watercolor style, painting included (`/watercolor-screen`)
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

## Agent skills

### Issue tracker

GitHub Issues (`chiriacsergiucs-v2/reps`, via `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

Default seven labels, unchanged. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the root, ADRs in `docs/adr/`. See `docs/agents/domain.md`.

### External peers

`auto` mode, model default, effort `high`. See `docs/agents/cross-model.json`.
