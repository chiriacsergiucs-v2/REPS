---
name: 'maker'
description: 'Pick the best subagent for each task in a goal file, from .claude/agents/ or the agent sources CLAUDE.md names, and record it in the goal file. Use on "maker", "/maker", "pick an agent for X".'
---

# Maker — pick the agent

Picks the right subagent for each task and writes the choice into the goal file. It does not brief, run, verify, ask about tests or open pull requests: goal-runner does those. The project's instructions win over this file; read them fresh every run, never from memory.

Input: a goal file (its Tasks table), or a single task description.

## Steps

1. **Find the agents.** Read the project's `.claude/agents/` (name, description, tools, model of each file). If the project's instructions name agent source repos or folders, read those too. Record where each agent came from. Nothing found: the choice is `general-purpose`, or the main session for a tiny task.
2. **Read the task.** Its title, files, flow tag, example and checks, from the goal file.
3. **Match.** For each task pick the agent whose description fits the task kind and files best: implementer for building, test writer for tests, reviewer for review, investigator for bugs, and so on. Judge by the agent's own description, not by its name alone.
4. **Keep or replace.** The default implementer stays unless another agent is a clearly better match for this task; then replace it and say why in one line.
5. **Separation.** A reviewer is never the agent that wrote the code it reviews. A fix agent for a check may be the implementer.
6. **Skills.** If the project has a skill for the task's flow, note its path in the Agents column. At most 2-3 skills per task; more dilute the result.
7. **Record.** Write each pick into the goal file's Tasks and Agents columns as `<agent> — <reason> — <source>`. Change nothing else in the file.

## Rules

- Use only agents and skills that exist; never invent a name.
- No project-specific rules live here. Briefing a worker with the project's rules is goal-runner's job.
- Two tasks that share a file are not parallel: flag it in the reply so goal-runner sequences them.

## Output

One line per task: `<task> — <agent> — <reason>`, plus any shared-file flag. Then stop.

Defaults (change if needed):

- No agent fits: `general-purpose`.
- Tiny task (1-2 files with an example): main session.

Done when every task in the goal has an agent and a reason, or a single task has its pick.
