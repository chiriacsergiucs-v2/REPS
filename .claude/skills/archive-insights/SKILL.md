---
name: "archive-insights"
description: "Use on '/archive-insights' or 'archive insights': run /insights if needed, add the full report to the private 'Claude Code Insights Archive' artifact newest on top, and update its action checklist, problem list, and goals."
---

# Archive insights

Cloud files do not carry over between sessions, so the artifact is the only history. Losing or altering an old entry is the worst failure: when in doubt, publish nothing and say why. Scripts are in `scripts/` beside this file; `<skill>` below is this file's directory, so run them by absolute path from your working directory. Scripts do all copying; never retype report text or numbers.

## 0. Run it cheaply

Steps 2 to 6 run in **one fresh subagent** (`general-purpose`, model `sonnet`), not in this conversation: every turn here re-reads the whole session. Brief it with the report path, session name, local time, `<skill>` and these steps. It returns only the artifact link, counts, and any error or question. It cannot ask the user: where a step says ask, it stops and returns the question, and you ask. Do step 1 and step 7 yourself. No subagent tool: do all steps here.

Never print the page or the report into context. Work on saved files and script output.

## 1. Get the report

If `/insights` already ran in this session, use the path it printed. Otherwise:

1. Run `claude -p "/insights" > /dev/null` in an empty temporary directory, with a 9 minute timeout. Its output stays out of context. It can write a report under `~/.claude/usage-data/` even when it prints an authentication error.
2. No new report: invoke the `insights` skill if the Skill tool lists it.

Take the newest HTML report written during this session. Accept it only if it covers at least one session and has written analysis, not only zeros and "No data". Otherwise publish nothing and tell the user: type `/insights`, then `/archive-insights`. Never archive an older or empty file.

If the user only asked to refresh the page (ticks, actions), skip to step 2 and build without `--report`.

## 2. Read the archive

List the user's artifacts and match the exact title `Claude Code Insights Archive`.

- One match: save its current `index.html` with `read_file` `paths` (saves a file; never `read_artifact`, which prints the whole page). A partial read: publish nothing.
- No match: this is the first entry; build without `--page` and create the artifact. A failed listing: stop, so a second archive is not created.
- Several matches: ask which one.

If the page declares `db`, `db_list` the collections `actions` and `reports`. A report with `completed: true` is finished: do not raise, re-describe or add sources to anything from it.

## 3. Sources

Use only the insight reports the user chose to archive. Never read session records, transcripts or other sessions (`list_sessions`, `list_events`, `session_metrics.py`). Measured sessions already in the data block stay as they are; add none.

## 4. Write the patch

```sh
python3 <skill>/scripts/archive_page.py --list --page index.html --report report.html
```

It prints each existing item as id, title, start of detail and source hashes (first 8 characters), and the new report's items as candidates `c1`, `c2`…. Write `patch.json`: `{"actions": [], "problems": [], "goals": []}`. Use every candidate once, except one matching an item whose sources include a `completed` report: leave that out.

- Compare the detail, not only the title; the same title often means a different item.
- Same thing as an existing item, even if worded differently: `{"id": "a3", "from": "c5"}`. The script adds the source.
- New item: `{"id": "a9", "from": "c6"}`. The script copies title, detail, kind and date. Never retype them.
- Actions that are new also need `estimate`: `{timeSaved, tokensSaved, occurrences, reason}`, per occurrence, honest ranges, one short sentence of reasoning.
- New problems may add `actions`: the action ids that address them.
- Never reuse an id for something else.

## 5. Build and check

```sh
python3 <skill>/scripts/archive_page.py --page index.html --patch patch.json --out new.html \
  --report report.html --name "<session name>" --when "<YYYY-MM-DD HH:MM, Europe/Bucharest>"
```

If the session name cannot be read, use the repository name plus session ID. Exit 2: already archived; publish nothing for the report. Exit 1: publish nothing and report the errors. The script verifies the result; open `new.html` in a browser only after changing `assets/`.

## 6. Publish

1. If the page does not declare `db` yet, declare it first: `db: {rules: [{path: "actions", read: "owner", write: "owner"}, {path: "reports", read: "owner", write: "owner"}]}`.
2. Publish `new.html` as `index.html` with `publish_files` to the same artifact and keep it private; never share it. If it changed since it was read, read, rebuild and retry once. If it is too large, stop and ask; do not trim.

Passwords, keys or tokens in a report are published as is (the user's choice).

## 7. Report

Give the artifact link, entry count, open and done action counts, and send the original report HTML to the user as a file.
