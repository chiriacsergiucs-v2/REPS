---
name: 'maker'
description: 'Pick the best subagent for each task in a goal file, from .claude/agents/ or the agent sources CLAUDE.md names, and record it in the goal file. Use on "maker", "/maker", "pick an agent for X".'
---

# Maker — pick the agent

Pick an agent for each task and write the choice into the goal file. Goal Runner owns briefing, execution, verification, test questions and PRs. Project instructions take precedence. Read them fresh unless Goal Runner or Goal Builder already read the current versions in this run and checkout.

Input: a goal file (its Tasks table), or a single task description.

## One agent inventory per run

Use Builder's preloaded agent filenames and model hints to locate candidates. The index may be partial. Verify eligibility from agent definitions. Never rebuild project context here.

Reuse the inventory only within the same run and checkout. Cover all declared agent sources, starting with `.claude/agents/`. Check for added, removed or edited agents, including uncommitted changes. Drop removed entries. Extract frontmatter for missing, changed or uncertain entries in one local pass. With no inventory, scan all declared sources once. For Markdown agents:

```sh
awk '
  FNR == 1 { header = ($0 ~ /^---[[:space:]]*$/); print FILENAME; next }
  header && /^---[[:space:]]*$/ { header = 0 }
  header { print }
' /dev/null $(find .claude/agents -name '*.md')
```

Keep name, description, tools, model and source in session for the caller and all tasks. Inspect missing or ambiguous metadata directly. Read full instructions only for shortlisted agents. Recheck availability, pins and scope before reusing a pick. Use shell tools to expand paths and detect overlap, including new files. Do not start scouts per task, source or flow.

## Pick once per task

1. Read the title, files, flow, mechanical tag, example and checks. Flag shared files and unknown scope for sequential work. Reuse a suitable existing pick unless the task or agent changed.
2. Route the task first, then match by description, tools and role. Work the Haiku rule below covers goes to the best-matching agent run on Haiku: pass the model on the call, which overrides the agent's pin, and record `haiku`. Keep the default implementer unless another fits better. Use only actual agents, with `general-purpose` where available or the main session as fallback. Reserve a separate non-writer with the required risk expertise for review. Check independence against all participating writers, including the parent and any replacement worker. Flag unmet coverage for Runner. Never assign a specialist based solely on model tier. The implementer may fix its own failures.
3. Apply project requirements first. Respect concrete model pins, except for Haiku work (see Routing). If a pin conflicts with the role or required capability, choose another eligible agent. For `inherit` or missing model, use the routing below when an explicit choice is supported. Otherwise record the actual fallback. A model listed here is a requested assignment, never proof of usage.
4. Record `<agent> (<model>) — <reason> — <source>` and up to two relevant skill paths in the goal's agent fields only. Return one line per task with its pick and overlap flags. For a single description return the pick directly and stop.
5. **Check the picks.** When this run picked or changed an agent other than the main session for three or more tasks, run the `maker-counter` skill once on the goal's open tasks. Not installed, or no agent files: say so in one line and stop. Act on its table:
   - `BLOCKED`, or a `FAILED` line without a table: pick again.
   - `SUGGEST`: read its reason, two quotes or a fact such as a missing tool. Take the suggested agent when the reason is true and no project rule or pin says otherwise. Record it as `<agent> (<model>) — <the need>, was <old agent> — <source>`. Otherwise keep your pick and say why.
   - `NO GOOD FIT`: keep the pick and name the missing specialist in the reply.

   Add one line to the reply: picks checked, picks changed. If the counter stopped early, say which part ran. Commit its log, when there is one, with the goal file. Stop.

## Routing

- **Inline** for tiny edits with an example when briefing costs more than doing them. Prefer existing deterministic tools for inventory, extraction, classification, path checks and formatting. Avoid a worker for a single reproducible command.
- **Haiku** for work a command or a direct comparison proves, with no design, security, authorization or personal-data judgment: `mechanical: yes` tasks (1–3 known, unshared files, an exact example); format, lint and docs-check fixes left after the auto-fixer; read-only lookups that one search command cannot answer; and drafting ledger rows, changelog lines, PR bodies or reports from recorded evidence, which the parent checks. An agent definition's pin alone must not push this work to a larger model: pick the specialist whose description covers the files or task and pass Haiku; with no clear specialist, `builder` for a small checkable change, `Explore` for a lookup, else `general-purpose`. A project rule that requires an agent or model still wins. Recheck old tags against actual scope. Reviewers, security decisions, test writing, translations and debugging stay above Haiku. A failed Haiku task goes to Sonnet or the parent once.
- **Sonnet** by default for bounded implementation, debugging, check fixes and independent review. Keep related tasks with one qualified worker when they share context.
- **Opus** for project-mandated work, complex architecture, ambiguous cross-package contracts or unresolved high-impact trade-offs. Use this tier for difficult debugging after a bounded attempt leaves competing high-impact causes. Match the required expertise before increasing model cost.
