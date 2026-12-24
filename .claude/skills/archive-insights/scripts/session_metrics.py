#!/usr/bin/env python3
"""Sum the `result` events of one session into a sessions[] row."""
import argparse
import json
import re
from pathlib import Path

FIELDS = {"input": "inputTokens", "output": "outputTokens", "cacheRead": "cacheReadInputTokens",
          "cacheWrite": "cacheCreationInputTokens", "costUSD": "costUSD"}


def summarize(events, session, exclude_marker):
    row = {"id": session["id"], "title": session.get("title", ""), "date": session["created_at"][:10],
           "turns": 0, "humanTurns": 0, "durationMs": 0, **{k: 0 for k in FIELDS}}
    seen = set()
    for event in events:
        result = event.get("result") or {}
        body = result.get("internal_anthropic_catchall") or {}
        if result.get("uuid") in seen:
            continue
        seen.add(result.get("uuid"))
        if exclude_marker and exclude_marker in str(body.get("result", "")):
            continue
        usage = body.get("model_usage_since_last_result")
        if usage is None or "duration_ms" not in body:
            return None  # a partial total would look like a cheap session
        if not usage:
            continue  # a turn that failed before any model call measures nothing
        if any(source not in model for model in usage.values() for source in FIELDS.values()):
            return None
        row["turns"] += body.get("num_turns", 0)
        row["humanTurns"] += (body.get("origin") or {}).get("kind") == "human"
        row["durationMs"] += body["duration_ms"]
        for model in usage.values():
            for key, source in FIELDS.items():
                row[key] += model[source]
    row["costUSD"] = round(row["costUSD"], 4)
    return row if row["turns"] else None


def _body(content):
    """The JSON of a session tool's result, also when the harness saved it to a file."""
    text = content if isinstance(content, str) else "".join(c.get("text", "") for c in content or [])
    path = re.search(r"saved to:?\s*(/\S+?tool-results/[^\s'\"]+?\.(?:txt|json))", text)
    if path:  # the inline text is then only a preview
        if not Path(path.group(1)).exists():
            return None
        text = Path(path.group(1)).read_text()
        if text.lstrip().startswith("["):
            text = "".join(c.get("text", "") for c in json.loads(text))
    at = text.find('{"ccr"')
    if at < 0:
        return None
    try:
        # session records can carry raw control characters inside strings
        return json.JSONDecoder(strict=False).raw_decode(text[at:])[0]["ccr"]
    except (ValueError, KeyError):
        return None


def harvest(root, exclude_marker):
    """Rows for every session whose events were all fetched, read from transcript files under root."""
    calls, sessions, events, complete, cursors = {}, {}, {}, set(), {}
    for path in sorted(Path(root).rglob("*.jsonl")):
        for line in path.read_text(errors="replace").splitlines():
            try:
                content = json.loads(line)["message"]["content"]
            except (ValueError, KeyError, TypeError):
                continue
            for block in content if isinstance(content, list) else []:
                if block.get("type") == "tool_use":
                    name = block.get("name", "").rsplit("__", 1)[-1]
                    if name in ("list_sessions", "list_events"):
                        calls[block["id"]] = (name, block.get("input", {}))
                elif block.get("type") == "tool_result" and block.get("tool_use_id") in calls:
                    name, args = calls[block["tool_use_id"]]
                    doc = _body(block.get("content"))
                    if doc is None:
                        continue
                    if name == "list_sessions":
                        sessions.update({x["id"]: x for x in doc.get("data", [])})
                    else:
                        sid, before = args.get("session_id"), args.get("before_id")
                        # only an unbroken chain of pages, newest to oldest, proves all was read
                        if args.get("after_id") or (before and before not in cursors.get(sid, ())):
                            continue
                        cursors.setdefault(sid, set()).add(doc.get("first_id"))
                        events.setdefault(sid, []).extend(doc.get("data", []))
                        if not doc.get("has_more"):
                            complete.add(sid)
    out = {"sessions": [], "incomplete": [], "unusable": []}
    for sid, found in events.items():
        meta = sessions.get(sid)
        if meta is None or meta.get("session_status") == "SESSION_STATUS_RUNNING":
            continue
        if sid not in complete:
            out["incomplete"].append(sid)
            continue
        row = summarize(found, meta, exclude_marker)
        if row:
            out["sessions"].append(row)
        else:
            out["unusable"].append(sid)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--transcripts", default=str(Path.home() / ".claude/projects"))
    ap.add_argument("--exclude", default="")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    found = harvest(a.transcripts, a.exclude)
    Path(a.out).write_text(json.dumps(found))
    print({k: len(v) for k, v in found.items()})


if __name__ == "__main__":
    main()
