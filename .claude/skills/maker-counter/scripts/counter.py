"""Check the agent maker assigned to each task and suggest a better one when the evidence holds.

Python 3.9+, standard library only. Makes no model call: it prepares what one fresh agent reads
and checks what it answers. Steps: prepare, finish. Later: outcome, stats.
"""

import argparse
import datetime
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import sys

SHORTLIST = 8
AGENT_CHARS = 1200  # of each agent file; 4000 gave no better answers in the trial
GENERAL = "general-purpose"
WRITE_TOOLS = {"Write", "Edit", "MultiEdit", "NotebookEdit"}
READ_ONLY = ["Read", "Grep", "Glob", "Bash", "WebFetch", "WebSearch"]
BUILT_IN = {
    GENERAL: (None, "Catch-all worker for any multi-step task that no more specific agent fits."),
    "Explore": (READ_ONLY, "Read-only search across many files; locates code, does not review it."),
    "Plan": (READ_ONLY, "Read-only software architect that designs implementation plans."),
}
MAIN = {"main session", "main", "inline", "parent"}
STOP = set("the and for with from that this when use used using agent specialist expert into not are any all code "
           "proactively task tasks file files work".split())

HEAD = """# Check the agent assigned to each task

Read this file only. For each task, `pick` the agent that fits best: the assigned one, another one listed for the task,
or `NONE` when the task needs a specialist and no listed agent is one. Keep the assigned agent unless the task states a
need that it does not meet and the other agent does. A nicer description, a narrower title or a cheaper model is no
reason to change. `general-purpose` is right for research, for work that spans several fields and for work that no listed
agent is made for.

Answer with one JSON array and no other text, one entry per task:
`[{"task": "<id>", "pick": "<agent or NONE>", "need": "<words copied from the task>",
"meets": "<words copied from the picked agent's text>", "lacks": "<what the assigned agent is missing>"}]`
When you keep the assigned agent, give only `task` and `pick`. For `NONE` leave out `meets`. Copy `need` and `meets` exactly,
at least three words each: a script looks them up in the task's title and text and in the agent's description and body, and a
change whose words are not found is dropped.
"""


def fail(message):
    sys.exit(f"counter: {message}")


def read(path):
    try:
        return Path(path).read_text(encoding="utf-8-sig", errors="replace")
    except OSError as error:
        fail(f"cannot read {path}: {error.strerror}")


def read_agent(path):
    """Name, description, tools and text of one Markdown agent, or None when it has no header."""
    text = read(path)
    match = re.match(r"---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|$)", text, re.S)
    if not match:
        return None
    fields, key = {}, None
    for line in match.group(1).splitlines():
        top = re.match(r"([A-Za-z][\w-]*):\s*(.*)$", line)
        if top:
            key = top.group(1)
            value = re.sub(r"(^|\s+)#.*$", "", top.group(2)) if "ools" in key else top.group(2)
            fields[key] = "" if re.match(r"[>|][-+\d]*(\s+#.*)?$", value) else value
        elif key and line.strip():
            item = re.sub(r"^\s*-\s+", "", line).strip()
            item = re.sub(r"(^|\s+)#.*$", "", item) if "ools" in key else item
            fields[key] += ("," if line.lstrip().startswith("- ") else " ") + item

    def names(field):
        found = re.split(r",\s*(?![^()]*\))", fields[field].strip(" []"))
        return [n.strip(" \"'") for n in found if n.strip(" \"'")]

    tools = [re.sub(r"\(.*\)$", "", n) for n in names("tools")] if fields.get("tools", "").strip() else None
    return {
        "name": fields.get("name", "").strip(" \"'") or path.stem,
        "description": fields.get("description", "").strip(" \"'"),
        "tools": None if tools and "*" in tools else tools,  # None: inherits every tool
        "denied": [n for n in names("disallowedTools") if "(" not in n] if fields.get("disallowedTools") else [],
        "text": text,
        "body": text[match.end():],
        "hash": hashlib.sha256(text.encode()).hexdigest()[:8],
        "path": str(path),
    }


def without_file(name, tools, description, origin):
    return {"name": name, "description": description, "tools": tools, "denied": [], "text": description, "body": "",
            "hash": origin, "path": origin}


def load_agents(folders, tasks, warn=False):
    agents = {name: without_file(name, *about, "built-in") for name, about in BUILT_IN.items()}
    for folder in folders:
        for path in sorted(Path(folder).glob("**/*.md")):
            agent = read_agent(path)
            if agent:
                if warn and agent["name"] in agents:
                    print(f"SAME NAME: {agent['name']} in {agents[agent['name']]['path']} and {path}; using the last",
                          file=sys.stderr)
                agents[agent["name"]] = agent
    if len(agents) == len(BUILT_IN):
        fail(f"no agent files in {', '.join(map(str, folders))}: nothing to compare")
    for task in tasks:
        if task.get("about") and task["agent"] not in agents:
            agents[task["agent"]] = without_file(task["agent"], None, str(task["about"]), "session")
    return agents


def has_tool(agent, tool):
    if any(d == tool or (d.startswith("mcp__") and tool.startswith(d.rstrip("*"))) for d in agent["denied"]):
        return False
    if agent["tools"] is None:
        return True
    return any(t == tool or (t.startswith("mcp__") and tool.startswith(t.rstrip("*"))) for t in agent["tools"])


def can_write(agent):
    if agent["tools"] is None:
        return has_tool(agent, "Write") or has_tool(agent, "Edit")
    return any(has_tool(agent, t) for t in WRITE_TOOLS)


def hard_fail(task, agent, tasks):
    """The reason this agent cannot do this task, or None. Facts only, no judgement."""
    if agent is None:
        return "no such agent in the agent folders"
    if task.get("writes") and not can_write(agent):
        return "task writes files, agent has no write or edit tool"
    for tool in task.get("needs", []):
        if not has_tool(agent, tool):
            return f"agent has no {tool} tool"
    for other in tasks:
        if other["id"] in task.get("reviews", []) and other["agent"] == agent["name"] != GENERAL:
            return f"reviewer also wrote {other['id']}"
    return None


def stem(word):
    """plan, planner and planning are one word here."""
    base = re.sub(r"(ing|ers|er|ed|es|s)$", "", word)
    if len(base) < 3:
        return word
    return base[:-1] if len(base) > 3 and base[-1] == base[-2] else base


def words(text):
    return {stem(w) for w in re.findall(r"[a-z][a-z0-9]{2,}", text.lower()) if w not in STOP}


def shortlist(task, agents, tasks):
    """Agents that can do the task, best word match first. Ranks; excludes only on a hard fact."""
    able = [a for a in agents.values() if a["name"] not in BUILT_IN and not hard_fail(task, a, tasks)]
    seen, size = {}, {}
    for agent in able:
        own = words(agent["name"].replace("-", " ") + " " + agent["description"])
        size[agent["name"]] = math.sqrt(len(own) or 1)  # a long description matches more words by chance
        for word in own:
            seen.setdefault(word, set()).add(agent["name"])
    wanted = words(f"{task['title']} {task.get('text', '')} {task.get('kind', '')}")
    score = {a["name"]: 0.0 for a in able}
    for word in wanted & set(seen):
        for name in seen[word]:
            score[name] += math.log(1 + len(able) / len(seen[word])) / size[name]
    return sorted(score, key=lambda n: (-score[n], n))[:SHORTLIST]


def task_block(task):
    lines = [f"### Task {task['id']}: {task['title']}", "", task.get("text", "").strip()]
    lines.append(f"Writes files: {'yes' if task.get('writes') else 'no'}.")
    if task.get("needs"):
        lines.append("Needs tools: " + ", ".join(task["needs"]) + ".")
    return "\n".join(lines)


def agent_blocks(names, agents):
    out = []
    for name in sorted(names):
        text = agents[name]["text"]
        cut = "\n[cut here]" if len(text) > AGENT_CHARS else ""
        out.append(f"<agent name=\"{name}\">\n{text[:AGENT_CHARS].strip()}{cut}\n</agent>")
    return "\n\n".join(out)


def load_json(path):
    try:
        return json.loads(read(path))
    except ValueError as error:
        fail(f"{path} is not valid JSON: {error}")


def load_answers(path):
    """The first array of answers in the reply, whatever text stands around it."""
    text = read(path)
    for start in (m.start() for m in re.finditer(r"\[", text)):
        try:
            found = json.JSONDecoder().raw_decode(text[start:])[0]
        except ValueError:
            continue
        if found and all(isinstance(a, dict) and "task" in a and isinstance(a.get("pick"), str) for a in found):
            return found
    fail(f"{path} has no JSON array of answers that each name a task and a pick")


def prepare(args):
    data = load_json(args.tasks)
    tasks = data.get("tasks") if isinstance(data, dict) else None
    if not tasks or not data.get("goal") or not all(
            isinstance(t, dict) and "id" in t and t.get("title") and isinstance(t.get("agent"), str) for t in tasks):
        fail(f"{args.tasks} needs a goal and tasks, each with an id, a title and an agent")
    for task in tasks:
        task["id"] = str(task["id"])
        task["text"], task["needs"] = task.get("text") or "", task.get("needs") or []
        if not (isinstance(task["text"], str) and isinstance(task["needs"], list)
                and all(isinstance(n, str) for n in task["needs"]) and isinstance(task.get("reviews") or [], list)):
            fail(f"task {task['id']}: text must be a string, needs and reviews must be lists")
        task["reviews"] = [str(r) for r in task.get("reviews") or []]
    folders = args.agents or [".claude/agents"]
    agents = load_agents(folders, tasks, warn=True)
    if len({t["id"] for t in tasks}) != len(tasks):
        fail("two tasks share an id")
    rows, blocks, shown = {}, [], set()
    for task in tasks:
        name = task["agent"]
        row = rows[task["id"]] = {"maker": name, "failed": None, "listed": []}
        if name.lower() in MAIN:
            continue
        row["failed"] = hard_fail(task, agents.get(name), tasks)
        listed = shortlist(task, agents, tasks)
        if not row["failed"] and name not in listed:
            listed = listed[:SHORTLIST - 1] + [name]
        row["listed"] = sorted({*listed, GENERAL})
        shown.update(row["listed"])
        note = f" It cannot do this task: {row['failed']}. Pick another." if row["failed"] else ""
        blocks.append(f"{task_block(task)}\nAgents: {', '.join(row['listed'])}.\nAssigned: {name}.{note}")
        if row["failed"]:
            print(f"FAILED {task['id']} {name}: {row['failed']}")
    work = Path(args.work)
    work.mkdir(parents=True, exist_ok=True)
    (work / "state.json").write_text(
        json.dumps({"goal": data["goal"], "agents": folders, "tasks": tasks, "rows": rows}, indent=1), encoding="utf-8")
    if not blocks:
        print("Nothing to check: the main session does every task.")
        return
    packet = "\n\n".join([HEAD, "## Tasks", *blocks, "## Agents", agent_blocks(shown, agents)])
    (work / "packet.md").write_text(packet, encoding="utf-8")
    print(f"{work / 'packet.md'}: {len(blocks)} tasks, {len(shown)} agents, about {len(packet) // 2000}k tokens to read")


def flat(text):
    return re.sub(r"[\W_]+", " ", text.lower()).strip()


def quoted(quote, *texts):
    """At least three whole words that stand together in one of the texts."""
    return len(flat(quote).split()) >= 3 and any(f" {flat(quote)} " in f" {flat(t)} " for t in texts)


def named(pick, row):
    """The agent the answer means, whatever its capitals, or None."""
    return {n.lower(): n for n in (*row["listed"], row["maker"], "NONE")}.get(pick.strip().lower())


def judge(row, answer, task, agents):
    """Verdict, alternative and reason. A change counts only when its quotes are really there."""
    pick = named(answer["pick"], row)
    if row["failed"]:
        if pick in (None, "NONE", row["maker"]):
            return "BLOCKED", None, row["failed"]
        return "SUGGEST", pick, row["failed"]
    if pick is None:
        return "KEEP", None, f"change dropped: {answer['pick']} is not one of its agents"
    if pick == row["maker"]:
        return "KEEP", None, "fits"
    need, meets, lacks = (answer[k].strip() if isinstance(answer.get(k), str) else "" for k in ("need", "meets", "lacks"))
    if not quoted(need, task["title"], task.get("text", "")):
        return "KEEP", None, "change dropped: its need is not in the task"
    if not lacks:
        return "KEEP", None, "change dropped: nothing said about the assigned agent"
    if pick == "NONE":
        return "NO GOOD FIT", None, f"needs \"{need}\"; assigned: {lacks}"
    agent = agents[pick]
    if not (quoted(meets, agent["description"], agent["body"]) and quoted(meets, agent["text"][:AGENT_CHARS])):
        return "KEEP", None, "change dropped: its quote is not in the agent file"
    return "SUGGEST", pick, f"needs \"{need}\"; it has \"{meets}\"; assigned: {lacks}"


def finish(args):
    state = load_json(Path(args.work) / "state.json")
    agents = load_agents(state["agents"], state["tasks"])
    wanted = {i for i, row in state["rows"].items() if row["listed"] or row["failed"]}
    given = load_answers(args.answers) if args.answers else []
    found = {str(a["task"]): a for a in given}
    if set(found) != wanted or len(given) != len(wanted):
        fail(f"need one answer for each of {sorted(wanted)}, got {[a['task'] for a in given]}")
    git = subprocess.run(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], capture_output=True, text=True)
    repo = Path(git.stdout.strip()).parent.name if git.returncode == 0 else Path.cwd().name  # one name for all worktrees
    lines = []
    print("| Task | Assigned | Verdict | Alternative | Why |\n| --- | --- | --- | --- | --- |")
    for task in state["tasks"]:
        row = state["rows"][task["id"]]
        pick = None
        verdict, other, reason = "KEEP", None, "main session, not checked"
        if task["id"] in wanted:
            pick = named(found[task["id"]]["pick"], row)
            verdict, other, reason = judge(row, found[task["id"]], task, agents)
        cells = [f"{task['id']} {task['title']}", row["maker"], verdict, other or "", reason]
        print("| " + " | ".join(re.sub(r"\s+", " ", c).replace("|", "\\|") for c in cells) + " |")
        lines.append(json.dumps({
            "type": "check", "date": datetime.date.today().isoformat(), "repo": repo,
            "goal": state["goal"], "task": task["id"], "kind": task.get("kind", ""), "maker": row["maker"],
            "pick": pick, "verdict": verdict, "failed": row["failed"], "reason": reason,
            "agents": {n: agents[n]["hash"] for n in sorted({*row["listed"], row["maker"]} & set(agents))}}))
    if args.log:
        append(args.log, lines)


def append(log, lines):
    """Add each row unless the latest row for its task says the same, whatever the date."""
    Path(log).parent.mkdir(parents=True, exist_ok=True)
    text = read(log) if Path(log).exists() else ""
    latest = {}

    def undated(row):
        return {k: v for k, v in row.items() if k != "date"}

    for row in log_rows(text, log):
        latest[tuple(row.get(k) for k in ("type", "repo", "goal", "task"))] = undated(row)
    fresh = []
    for line in lines:
        row = json.loads(line)
        if latest.get(tuple(row.get(k) for k in ("type", "repo", "goal", "task"))) != undated(row):
            fresh.append(line + "\n")
    with open(log, "a", encoding="utf-8") as out:
        out.write(("\n" if text and not text.endswith("\n") and fresh else "") + "".join(fresh))


def log_rows(text, path):
    """The usable rows of a log; anything else is named on stderr and skipped."""
    needed = {"check": {"repo", "goal", "task", "kind", "maker", "pick", "verdict", "failed", "agents"},
              "outcome": {"goal", "task", "final"}}
    for number, line in enumerate(text.splitlines(), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except ValueError:
            row = None
        if isinstance(row, dict) and row.get("type") in needed and needed[row["type"]] <= set(row):
            yield row
        else:
            print(f"skipped {path} line {number}: not a log row", file=sys.stderr)


def outcome(args):
    append(args.log, [json.dumps({"type": "outcome", "date": datetime.date.today().isoformat(), "goal": args.goal,
                                  "task": args.task, "final": args.final, "by": args.by, "result": args.result})])


def stats(args):
    """What the log suggests for the agent library. A person decides."""
    tasks, picks, chosen = {}, {}, set()
    for path in args.log:
        for row in log_rows(read(path), path):
            if row["type"] == "outcome":
                chosen.add(row["final"])
                continue
            key = (row["repo"], row["goal"], row["task"])
            for kept, name in ((tasks, key), (picks, (*key, row["maker"]))):
                kept.pop(name, None)  # a rerun replaces the first run
                kept[name] = row
    rows = list(tasks.values())
    current = {}
    for row in picks.values():
        current.update({(row["repo"], n): h for n, h in row["agents"].items()})
    pairs, passed, no_fit, out = {}, {}, {}, []

    def unedited(row):  # an edited agent starts again
        return {n for n, h in row["agents"].items() if h == current[(row["repo"], n)]}

    for row in picks.values():  # a suggestion counts even after maker took it and the check ran again
        maker, pick = row["maker"], row["pick"]
        chosen.update({maker, pick} & unedited(row))
        if row["verdict"] == "SUGGEST" and not row["failed"] and {maker, pick} <= unedited(row):
            pairs[(maker, pick)] = pairs.get((maker, pick), 0) + 1
    for row in rows:
        maker, pick, same = row["maker"], row["pick"], unedited(row)
        for name in same - {maker, pick}:
            passed[name] = passed.get(name, 0) + 1
        if row["failed"]:
            out.append(f"FIX: {maker} on {row['goal']} {row['task']}: {row['failed']}")
        if row["verdict"] in ("NO GOOD FIT", "BLOCKED"):
            no_fit.setdefault(row["kind"], []).append(row["task"])
    for (maker, pick), count in sorted(pairs.items(), key=lambda p: -p[1]):
        if count >= 6 and (pick, maker) not in pairs:
            out.append(f"EDIT OR MERGE: {maker} was assigned and {pick} suggested {count} times, never the reverse")
    out += [f"ADD: {len(ids)} {kind or 'unlabelled'} tasks with no good fit" for kind, ids in no_fit.items() if len(ids) >= 3]
    out += [f"REMOVE: {n} was offered {c} times and never picked" for n, c in sorted(passed.items())
            if c >= 30 and n not in chosen and n not in BUILT_IN]
    print(f"{len(rows)} checked tasks")
    print("\n".join(out) or "Nothing has reached its threshold.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(required=True)
    one = commands.add_parser("prepare", help="check every pick and write the packet")
    one.add_argument("tasks")
    one.add_argument("--work", required=True)
    one.add_argument("--agents", action="append", help="agent folder, repeatable (default .claude/agents)")
    one.set_defaults(run=prepare)
    two = commands.add_parser("finish", help="print the verdicts and append the log")
    two.add_argument("answers", nargs="?")
    two.add_argument("--work", required=True)
    two.add_argument("--log")
    two.set_defaults(run=finish)
    three = commands.add_parser("outcome", help="log which agent ran and how it went")
    for name in ("goal", "task", "final"):
        three.add_argument(name)
    three.add_argument("result", choices=["accepted", "reworked", "failed"])
    three.add_argument("--by", choices=["maker", "user"], default="maker")
    three.add_argument("--log", required=True)
    three.set_defaults(run=outcome)
    four = commands.add_parser("stats", help="list the agents whose log passed a threshold")
    four.add_argument("log", nargs="+")
    four.set_defaults(run=stats)
    args = parser.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
