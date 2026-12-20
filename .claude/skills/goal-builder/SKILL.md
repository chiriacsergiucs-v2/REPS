---
name: 'goal-builder'
description: 'Build the goal file for a request when no existing goal matches it: description to cross-check, asks, repo flows, tiered checks, tasks, agents. Use on "goal builder", "build a goal for X"; goal-runner calls it.'
---

# Goal builder

Turns a request into one goal file that goal-runner can drive to verified completion. This skill owns all goal creation; goal-runner never builds goals itself. It writes the file and stops: it never runs the goal, opens a pull request for the work, or merges. The project's instructions, skills, agents and goal format win over this file; read them fresh every run, never from memory.

Input: a request (any size), or `complete <goal file>` to fill the sections a goal made elsewhere lacks (Description, Flows, Commands, Agents, Checks).

## Rules

- **Only when nothing matches.** Before building, search the project's goal paths (the path its instructions name, else `goals/`, plus any goals index) for a goal whose id, title, description or asks match the request. A match: stop, return that goal's path, build nothing.
- **No invention.** Cite a function, file or command only after reading it. Unknown fact: `not found` or an open ask, never a guess.
- **No questions** except the tests question (step 8) and facts no source settles. Ask with the question tool, recommended option first. Other choices: decide in this order: the user's answer, a FROZEN or repo rule, the stated goal, the recommended option; log each as `Ruling: <what> — <why> — <cost if wrong>`.
- **Cost first.** Prefer fewer, larger tasks and the cheapest checks that prove the asks.

## Steps

1. **Triage.** Question, lookup, typo, one-file change: answer or do it directly, build nothing. Several deliverables the project ships separately: one goal file each, ordered by dependency.
2. **Match check** (rule above).
3. **Discover the project.** Read instructions (CLAUDE.md, AGENTS.md, CONTRIBUTING), the skills and agents directories (and any agent source repos the instructions name), CI config, package manifest scripts, hooks (commit-time and agent), modes and toggles, where work and decisions are recorded, landing rules (branch, PR, label, merge), reply format, hard rules, and the project's goal format and goal path if it has one. Also read the environment's branch rule (a fixed work branch, push limits): if one branch is fixed, steps 9-10 plan one branch and one pull request, tasks write disjoint files in the shared checkout (no worktrees), and a task that edits a hot file runs last in the same pull request. Write a short profile with each entry's source file or `not found`.
4. **Ground in the code.** Search the request's domain terms. Record starting points as file:line, each read first, with one line on what it does. Mark each named feature `exists (file:line)` or `gap`. Find helpers and an example per task to copy.
5. **Ask ledger.** Number every distinct ask (A1…An) from the user's exact words, deliverables included. Every ask must map to at least one check (step 12).
6. **Flows.** Map: flow name, trigger (file glob or task kind), the project's skill or command, who runs it, cost class. Cover build, design (implement a screen from a reference, compare with it), database or API change, tests, review, security review, shipping, and any flow the project defines. A skill runs in the main session; a worker sees only its brief, so briefs name skill file paths.
7. **Commands.** List every check command the instructions or CI require. Tag each cheap (format, lint, type-check), medium (unit tests) or heavy (end-to-end, build, bundles, images). Note any that run only in CI or only for certain paths. CI config is the tie-breaker. Name the affected-scope source: the project's script listing affected packages for a base ref, else changed package folders. A global change (lockfile, root config, CI, scripts) means the full set. No check command found: ask how the project is verified; never invent one. A command that needs full git history (a docs check) lists `git fetch --unshallow` as its prerequisite.
8. **Tests question**, once per goal: Affected checks (Recommended), Full set, Skip tests (the skip is stated in each PR). Record the answer.
9. **Tasks.** The fewest tasks that each carry their own test. Fold setup, config and docs into the task that needs them; split only where a reviewer could reject one and accept the next. Per task: ID, title, files (globs or `unknown`), needs, example (file:line), flow tag from step 6, checks, agent (step 11), mechanical yes/no, status `todo`. A task is `mechanical: yes` only when all hold: files are known (not `unknown`), 1-3 files, an example to copy exists, no design judgment, and it touches no auth, security, personal data or shared file. Otherwise `no`.
10. **Conflict scan.** Tasks sharing a file, or with `unknown` files, depend on each other: set `needs`.
11. **Agents.** A plan with two or more independent tasks is parallel or batched: call the project's `maker` skill to pick a subagent per task from the project's agents folder or the sources its instructions name, and write it to the Agents column. Sequential plan: skip maker, use the main session or `general-purpose`. At most 2-3 skills per brief.
12. **Checks.** At least one per ask and per produced file, each on its own lines as `Cn: <statement>`, `- Command:` (exit 0 passes) or `- Evidence:` (only when no command can prove it: review, pull request, approval), and `- Fix agent:` (must exist). A user-facing ask needs a command check that finds the feature the way a user would. Order: produced files, tests, standard block (tagged commands, cheap then medium then heavy, scoped by step 7), review by a non-writer, bookkeeping, pull requests. Never rewrite a command from habit: copy it as the project defines it. Also: (a) add one check for every file or section that states a count, total, header or index the work changes (inventory header, totals line, progress log); (b) before writing a check command, run it once on the current tree, and rewrite one that fails on files the goal does not touch (a glob matching older files) to the goal's own id range; (c) write the reviewer's acceptance criteria into the Checks up front (for UI or drawing work: contrast, minimum text size, tap target size, unsourced facts marked as sample, no files deleted); (d) checks hold only commands or evidence lines, no notes, doubts or meta-text.
13. **Description.** Write 4-6 lines that say what the goal is, so the user can cross-check it: what it delivers, in scope, out of scope, what done looks like, and the A-ids it covers. It is derived from the asks, never from the tasks.
14. **Self-validate.** Every ask maps to a check; every skill, agent and command named exists as written; every glob matches a real name; every hard rule the work touches has a check or review evidence; the Description does not contradict the asks (fix the file, not the user's words). Classify gaps as breaks-the-checks or coverage hole and fix them.
15. **Write** the goal file at the project's goal path, else `goals/<slug>.md`, in the format below, and run the project's formatter on it if one applies. Reply with the Description, the path, and any open question. Stop.

## Format

```text
# Goal: <title>
## Description
  <4-6 lines, step 13>
## Context
  Request: <date, the user's exact words>
  Objective
  Project profile: <entry: source>
  Tests answer: <step 8>
  Decided / Rulings
  Flows: <step 6>
  Commands: <command | class | runs where | scope>
  Hard rules the work touches
  Stop conditions: destroying data or files, a security-sensitive action, an unknown fact, a check failing outside the work
## Asks      A1…An
## Tasks     table (step 9)
## Checks    Cn blocks (step 12); a results table: command | scope | SHA | result | time
## Limits    Max loops: 5 unless the project sets another
## Log
```

If the project defines its own goal format, use it and add any section above it lacks.

## Done when

The file is on disk; every ask maps to a check; the Description is present; nothing was run, opened or merged.
