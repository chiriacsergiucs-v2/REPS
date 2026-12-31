---
name: 'maker-counter'
description: 'Use when agents are already assigned to tasks and the picks need a second look: when "maker" calls it for a goal file, on "maker-counter", "check the agents", "is this the right agent", or when deciding which agents to add, edit, merge or remove.'
---

# Maker counter — check the assigned agents

A script rejects picks that cannot work. One fresh agent then checks fit, and a change counts only when it quotes a task need that the assigned agent misses. It suggests; `maker` or the user decides. Never edit the goal file or an agent file from here.

Fewer than three tasks with an agent: skip it, unless the user asked for the check. A project with no agent files has nothing to compare: the script says so; stop.

## Steps

`S` is `${CLAUDE_SKILL_DIR}/scripts/counter.py` (unset: the `scripts/` folder beside this file) and `W` a new folder outside the repository. Write both out in full in each command. Run from the project root.

1. **Describe the tasks.** Write `$W/tasks.json` from the goal file, one entry per task that is not done yet, unchanged picks included. `goal` is the goal file name without `.md`; `id` is the id used there:

   ```json
   {"goal": "phone-drag-speed", "tasks": [
     {"id": "T3", "title": "Remove the long task of the first drag",
      "text": "Change src/viewer so a throttled drag averages 50 fps with no task over 50 ms.",
      "kind": "perf", "writes": true, "needs": [], "reviews": [], "agent": "performance-optimizer"},
     {"id": "T4", "title": "Review the viewer change", "text": "Review the diff in src/viewer. Report findings only.",
      "kind": "review", "writes": false, "needs": [], "reviews": ["T3"], "agent": "code-reviewer"}]}
   ```

   - `text`: what the task asks for, in one or two sentences, from the goal file or the specification it names. Leave out why the agent was chosen.
   - `writes`: true when the agent itself must create or change files. False when it returns text.
   - `needs`: tools the task cannot do without, such as `WebSearch`. `reviews`: ids of the tasks whose work it reviews.
   - `about`: only for an agent that you can start but that has no file in the agent folders, such as one from a plugin: its description. Without it the script reports `no such agent`.
   - `kind`: one short word, one of `build`, `perf`, `test`, `review`, `plan`, `research`, `docs`, `ui`, `db`, `debug`, `deps`, `ci`, or a new word when none fits.
2. **Prepare.** `python3 -I "$S" prepare "$W/tasks.json" --work "$W"`. Add `--agents <folder>` for each agent folder when it is not only `.claude/agents`; subfolders are read too. `FAILED` lines are facts: report them even if you stop here. Do not change the pick yet: the next step names a replacement.
3. **Ask one fresh agent**, `general-purpose` on Haiku, with only this prompt: "Read all of `<W>/packet.md`, in parts if needed, and do what it says. Open no other file. Your final report is only the JSON array it asks for." Save its reply as `$W/answers.json` without changing it. No way to start an agent: stop here and report only the `FAILED` lines. Never answer the packet yourself: you know why each agent was chosen.
4. **Finish.** `python3 -I "$S" finish "$W/answers.json" --work "$W" --log <log>`. The log is `goals/agent-log.jsonl`, or the goal folder the project names. When only the main session has tasks, leave out `answers.json`. An error about the answers: send it to the same agent once; still wrong, report only the `FAILED` lines.
5. **Report** the table's `SUGGEST`, `BLOCKED` and `NO GOOD FIT` rows, and the number kept. Called by `maker`: hand it the table and continue with its step 5. Otherwise stop.

| Verdict | Meaning |
| --- | --- |
| `KEEP` | The pick stands, or a change was dropped for lack of evidence |
| `SUGGEST` | Another agent fits, with the quotes that show it, or the fact that rules the pick out |
| `BLOCKED` | The pick cannot do the task and the check named no replacement |
| `NO GOOD FIT` | The task needs a specialist the library does not have |

## After the work

- Record how it went: `python3 -I "$S" outcome <goal> <task> <agent that ran> accepted|reworked|failed --by maker|user --log <log>`.
- `python3 -I "$S" stats <log>...` lists the agents that reached a threshold: a pick that could not work (1), the same change suggested 6 times and never the reverse, 3 tasks of one kind with no good fit, or offered 30 times and never picked. Editing an agent file restarts its count. The thresholds are judgement, not measured. The user approves every change to the library.

Trial results, and what was dropped: [TRIAL.md](TRIAL.md).
