"""Local, parent-owned goal evidence. Never executes commands from the plan."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile


def require(condition, message):
    if not condition:
        raise ValueError(message)


def label(value):
    return isinstance(value, str) and bool(value.strip())


def ids(items):
    return (isinstance(items, list) and bool(items) and all(map(label, items))
            and len(items) == len(set(items)))


def unique_pairs(pairs):
    result = dict(pairs)
    require(len(result) == len(pairs), "duplicate JSON key")
    return result


def read(path):
    data = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_pairs)
    require(isinstance(data, dict), f"expected object in {path}")
    return data


def write(path, data):
    with tempfile.NamedTemporaryFile("w", dir=path.parent, delete=False) as f:
        json.dump(data, f, indent=2, sort_keys=True)
        f.write("\n")
    os.replace(f.name, path)


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def digest(file):
    require(file.is_file() and not file.is_symlink() and file.stat().st_size,
            f"missing, empty or linked output: {file}")
    h = hashlib.sha256()
    with file.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def output_summary(args, plan, state):
    files = plan["outputs"]
    require(label(plan["version"]) and isinstance(files, dict) and files
            and all(map(label, files)) and all(map(label, files.values())),
            "expected output IDs, paths and source version")
    paths = [Path(p).resolve() for p in files.values()]
    require(len(paths) == len(set(paths)), "duplicate output path")
    saved = state.setdefault("outputs", {})
    if args.action == "save":
        require(ids(args.items) and set(args.items) <= files.keys(), "unknown output")
        for key in args.items:
            saved[key] = [plan["version"], files[key], digest(Path(files[key]))]
        write(args.state, state)
        return {"saved": args.items}
    pending = []
    for key, path in files.items():
        record = saved.get(key)
        try:
            if record and record == [plan["version"], path, digest(Path(path))]:
                continue
        except (ValueError, OSError):
            pass
        pending.append(key)
    return {"reusable": len(files) - len(pending), "pending": pending}


def checks(plan):
    require(label(plan["context"]), "missing verification context")
    require(ids(plan["writers"]), "name all writers")
    needed = set()
    for kind in ("asks", "tasks"):
        rows = plan[kind]
        require(isinstance(rows, dict) and rows, f"missing {kind}")
        for key, proofs in rows.items():
            require(label(key) and ids(proofs), f"missing proof mapping for {key}")
            needed.update(proofs)
    require(isinstance(plan["checks"], dict) and needed == plan["checks"].keys()
            and all(map(label, plan["checks"].values())), "check definitions mismatch")
    require("review" not in needed, "review is reserved")
    return needed | {"review"}


def evidence(args, plan, state):
    required = checks(plan)
    revision = [git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}")
                for ref in ("HEAD", args.base)]
    require(not git("status", "--porcelain", "--untracked-files=normal"),
            "dirty checkout, reconcile and reverify first")
    current = {"plan": plan, "revision": revision}
    if state.get("context") != current:
        state.update(context=current, results={})
    results = state["results"]
    if args.action == "record":
        require([args.head, args.tested_base] == revision, "stale evidence")
        require(args.check in required and label(args.proof), "unknown check or empty proof")
        results[args.check] = [args.result, args.proof, args.reviewer]
    passed = set()
    for key, row in results.items():
        require(key in required and isinstance(row, list) and len(row) == 3
                and label(row[1]), "invalid evidence row")
        result, _, reviewer = row
        if result == "pass":
            if key == "review":
                writers = {name.strip().casefold() for name in plan["writers"]}
                require(label(reviewer) and reviewer.strip().casefold() not in writers,
                        "independent reviewer required")
            passed.add(key)
    if args.action == "record":
        write(args.state, state)
    summary = {"head": revision[0], "base": revision[1],
               "outstanding": sorted(required - passed)}
    for kind in ("asks", "tasks"):
        summary[kind] = {key: sorted(set(proofs + ["review"]) - passed)
                         for key, proofs in plan[kind].items()}
    if args.action == "status" and "outputs" in plan:
        summary.update(output_summary(args, plan, state))
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path)
    parser.add_argument("state", type=Path)
    actions = parser.add_subparsers(dest="action", required=True)
    actions.add_parser("pending")
    actions.add_parser("save").add_argument("items", nargs="+")
    sub = actions.add_parser("record")
    for command in (actions.add_parser("status"), sub):
        command.add_argument("base", help="current target ref, e.g. origin/main")
    sub.add_argument("head", help="full tested commit ID")
    sub.add_argument("tested_base", help="full tested target ID")
    sub.add_argument("check")
    sub.add_argument("result", choices=["pass", "fail", "blocked"])
    sub.add_argument("proof", help="short evidence reference or blocker")
    sub.add_argument("--reviewer")
    args = parser.parse_args()
    require(args.plan.resolve() != args.state.resolve(), "use a separate state file")
    plan = read(args.plan)
    state = read(args.state) if args.state.exists() else {}
    if args.action in ("pending", "save"):
        summary = output_summary(args, plan, state)
    else:
        summary = evidence(args, plan, state)
    print(json.dumps(summary))
    if args.action in ("status", "pending"):
        return bool(summary.get("outstanding") or summary.get("pending"))
    return False


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError, TypeError, AttributeError,
            IndexError, subprocess.CalledProcessError) as error:
        print(f"invalid checkpoint or checkout: {error}", file=sys.stderr)
        sys.exit(2)
