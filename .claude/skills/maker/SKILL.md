---
name: 'maker'
description: 'Pick the best subagent for each task in a goal file, from .claude/agents/ or the agent sources CLAUDE.md names, and record it in the goal file. Use on "maker", "/maker", "pick an agent for X".'
---

# Maker — pick the agent

Picks the right subagent for each task and writes the choice into the goal file. It does not brief, run, verify, ask about tests or open pull requests: goal-runner does those. The project's instructions win over this file; read them fresh every run, never from memory.

Input: a goal file (its Tasks table), or a single task description.

## Steps

1. **Find the agents.** Read the project's `.claude/agents/` (name, description, tools, model of each file). If the project's instructions name agent source repos or folders, read those too. Record where each agent came from. Nothing found: the choice is `general-purpose`, or the main session for a tiny task.
2. **Read the task.** Its title, files, flow tag, mechanical tag, example and checks, from the goal file.
3. **Match.** For each task pick the agent whose description fits the task kind and files best: implementer for building, test writer for tests, reviewer for review, investigator for bugs, and so on. Judge by the agent's own description, not by its name alone.
4. **Keep or replace.** The default implementer stays unless another agent is a clearly better match for this task; then replace it and say why in one line.
5. **Separation.** A reviewer is never the agent that wrote the code it reviews. A fix agent for a check may be the implementer.
6. **Skills.** If the project has a skill for the task's flow, note its path in the Agents column. At most 2-3 skills per task; more dilute the result.
7. **Model.** A task tagged `mechanical: yes` whose agent pins no model runs on Haiku. Every other task keeps the agent's own model, else the session model. A reviewer, a security reviewer and the agent named in a check's `Fix agent:` line are never Haiku. An agent that fixes lint or build errors as its own `mechanical: yes` task may be Haiku. A task that failed once on Haiku is not given to Haiku again.
8. **Record.** Write each pick into the goal file's Tasks and Agents columns as `<agent> (<model>) — <reason> — <source>`. Change nothing else in the file.

## Haiku scouts (optional)

Only for very large goals: 30 or more tasks, or 15 or more agent files. Smaller goals run inline. A dry run with 10 tasks and 6 agent files showed each scout used about 55k tokens to read about 1k tokens of material, so below this size scouts cost more than reading inline.

- **Who.** Read-only subagents on the Haiku model, started in one parallel batch. A scout never writes the goal file and never makes the final pick.
- **Steps 1, 2, 6.** One scout per agent source (Step 1), per task row (Step 2) and per flow tag (Step 6). Each returns a small table only: agent name, description, tools, model; or task title, files, flow tag, mechanical tag, checks; or flow tag and skill path.
- **Step 3.** One scout per task may propose an agent with a one-line reason. The main model reads each proposal and rules on it. Steps 4 and 5 are never scout work.
- **Steps 7 and 8.** The main model sets the model and writes the goal file.
- **Verify.** A scout's table is not evidence. Spot-check at least one row per scout against the source file before using it. A scout that returns nothing, or a row that does not match its source: redo that part inline.
- **Shared files.** Compare the tasks' file lists with a shell command, not a model. List each file that appears in two tasks.

## Rules

- Use only agents and skills that exist; never invent a name.
- No project-specific rules live here. Briefing a worker with the project's rules is goal-runner's job.
- Two tasks that share a file are not parallel: flag it in the reply so goal-runner sequences them.

## Output

One line per task: `<task> — <agent> (<model>) — <reason>`, plus any shared-file flag. Then stop.

Defaults (change if needed):

- No agent fits: `general-purpose`.
- Tiny task (1-2 files with an example): main session.

Done when every task in the goal has an agent and a reason, or a single task has its pick.
