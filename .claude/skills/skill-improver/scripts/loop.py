"""Private per-skill evaluation workspace. Claude dispatches workers and judges."""
import argparse
import hashlib
import json
from pathlib import Path
import secrets


def check(ok, message):
    if not ok:
        raise ValueError(message)


def text(value):
    return isinstance(value, str) and bool(value.strip())


def unique(pairs):
    obj = dict(pairs)
    check(len(obj) == len(pairs), "duplicate JSON key")
    return obj


def read(path):
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique)


def write(path, obj):
    with path.open("x", encoding="utf-8") as file:
        json.dump(obj, file, ensure_ascii=False, indent=2)
        file.write("\n")


def fingerprint(folder):
    check((folder / "SKILL.md").is_file(), f"missing SKILL.md in {folder}")
    manifest = []
    for path in sorted(folder.rglob("*")):
        check(not path.is_symlink(), f"linked skill resource: {path}")
        if path.is_file() and "__pycache__" not in path.parts:
            manifest.append((str(path.relative_to(folder)),
                             hashlib.sha256(path.read_bytes()).hexdigest()))
    return hashlib.sha256(json.dumps(manifest).encode()).hexdigest()


def discover(root, targets):
    root = root.resolve(strict=True)
    found = set()
    for target in targets:
        path = (root / target).resolve()
        check(path.is_relative_to(root), f"outside root: {target}")
        if not path.exists():
            matches = [p.parent for p in root.rglob("SKILL.md")
                       if p.parent.name.casefold() == target.casefold()]
            check(len(matches) == 1, f"unknown or ambiguous skill: {target}")
            path = matches[0]
        if path.name == "SKILL.md" and path.is_file():
            path = path.parent
        skills = [path] if (path / "SKILL.md").is_file() else [
            p.parent for p in path.rglob("SKILL.md")
            if not set(p.relative_to(path).parts) & {".git", ".venv", "node_modules", "dist"}]
        check(skills, f"no skills under {target}")
        for folder in skills:
            check(folder.resolve().is_relative_to(root), "linked target outside root")
            found.add(folder.resolve())
    return {str(p.relative_to(root)): fingerprint(p) for p in sorted(found)}


def validate(cases):
    check(isinstance(cases, list), "case list required")
    prompts, ids = set(), set()
    kinds = {"typical", "boundary", "missing", "conflict", "injection", "regression"}
    splits = {"diagnosis": 0, "selection": 0, "holdout": 0}
    for c in cases:
        key, split = c["id"], c["split"]
        check(text(key) and key not in ids and split in splits, "invalid case id or split")
        check(text(c["prompt"]) and text(c["source"]), "missing prompt or source")
        normal = " ".join(c["prompt"].casefold().split())
        check(normal not in prompts, "duplicate prompt across cases")
        check(c["kind"] in kinds, "unsupported case kind")
        assertions = c["assertions"]
        check(isinstance(assertions, dict) and len(assertions) >= 2
              and all(text(k) and text(v) for k, v in assertions.items())
              and len(set(assertions.values())) == len(assertions), "invalid assertions")
        ids.add(key)
        prompts.add(normal)
        splits[split] += 1
    check(kinds <= {c["kind"] for c in cases}, "missing scenario kind")
    check(splits["diagnosis"] >= 4 and splits["selection"] >= 3
          and splits["holdout"] >= 2, "need at least 4/3/2 cases")


def prepare(run, skill, cases):
    validate(cases)
    base = skill.resolve(strict=True)
    check(not run.resolve().is_relative_to(base), "workspace inside target")
    run.mkdir(mode=0o700, parents=True, exist_ok=False)
    write(run / "plan.json", {"skill": str(base), "baseline": fingerprint(base), "cases": cases})
    write(run / "fingerprint.json", plan_hash(run))


def jobs(run, stage, candidate=None):
    check(plan_hash(run) == read(run / "fingerprint.json"), "changed plan")
    plan = read(run / "plan.json")
    base = Path(plan["skill"])
    check(fingerprint(base) == plan["baseline"], "baseline changed")
    variants = {"base": base}
    candidate_hash = None
    if stage != "diagnosis":
        check(candidate is not None, "candidate directory required")
        candidate = candidate.resolve(strict=True)
        check(not candidate.is_relative_to(base) and not base.is_relative_to(candidate)
              and not run.resolve().is_relative_to(candidate), "overlapping directories")
        candidate_hash = fingerprint(candidate)
        check(candidate_hash != plan["baseline"], "unchanged candidate")
        previous = "diagnosis" if stage == "selection" else "selection"
        prior = read(run / previous / "result.json")
        check(prior["advance"] and prior["plan"] == plan_hash(run), "previous gate failed")
        if stage == "holdout":
            check(candidate_hash == prior["candidate"], "candidate changed after selection")
        variants["candidate"] = candidate
    else:
        check(candidate is None, "diagnosis takes only the baseline")
    path = run / stage
    path.mkdir()
    key, queue = {}, {}
    for case in plan["cases"]:
        # Repeat diagnosis cases in selection to verify repairs, score selection separately.
        if case["split"] != stage and not (stage == "selection" and case["split"] == "diagnosis"):
            continue
        for variant, folder in variants.items():
            token = secrets.token_hex(8)
            key[token] = [variant, case["id"]]
            queue[token] = {"skill": str(folder), "prompt": case["prompt"]}
    write(path / "key.json", {"jobs": key, "plan": plan_hash(run),
                              "candidate": candidate_hash, "path": str(candidate or "")})
    write(path / "jobs.json", queue)


def plan_hash(run):
    return hashlib.sha256((run / "plan.json").read_bytes()).hexdigest()


def context(run, stage):
    plan = read(run / "plan.json")
    key = read(run / stage / "key.json")
    check(key["plan"] == plan_hash(run), "changed plan")
    check(fingerprint(Path(plan["skill"])) == plan["baseline"], "baseline changed")
    if key["candidate"]:
        check(fingerprint(Path(key["path"])) == key["candidate"], "candidate changed")
    return plan, key


def blind(run, stage, outputs):
    plan, key = context(run, stage)
    cases = {c["id"]: c for c in plan["cases"]}
    check(outputs.keys() == key["jobs"].keys(), "missing or extra executions")
    packets, mapping, actors = {}, {}, set()
    for job, (_, cid) in key["jobs"].items():
        row, c = outputs[job], cases[cid]
        check(all(text(row[k]) for k in ("actor", "model", "transcript", "trace")),
              "incomplete run evidence")
        actor = row["actor"].strip().casefold()
        check(actor not in actors, "reuse of executor context")
        actors.add(actor)
        bid = secrets.token_hex(8)
        packets[bid] = {k: c[k] for k in ("prompt", "assertions")}
        packets[bid]["transcript"] = row["transcript"]
        mapping[bid] = job
    models = {row["model"] for row in outputs.values()}
    check(len(models) == 1, "unmatched executor models")
    if stage != "diagnosis":
        initial = read(run / "diagnosis" / "result.json")
        check(initial["executor_model"] in models, "executor model changed")
    path = run / stage
    write(path / "private.json", {"mapping": mapping, "outputs": outputs})
    write(path / "blind.json", dict(sorted(packets.items())))


def grade(run, stage, grades):
    plan, key = context(run, stage)
    path = run / stage
    private, packets = read(path / "private.json"), read(path / "blind.json")
    actors = {r["actor"].strip().casefold() for r in private["outputs"].values()}
    check(text(grades["judge"]) and grades["judge"].strip().casefold() not in actors
          and text(grades["model"]), "independent judge required")
    check(grades["items"].keys() == private["mapping"].keys() == packets.keys(),
          "incomplete blind coverage")
    cases = {c["id"]: c for c in plan["cases"]}
    scores = {"base": {}, "candidate": {}}
    failures = []
    for bid, job in private["mapping"].items():
        variant, cid = key["jobs"][job]
        c, row = cases[cid], private["outputs"][job]
        item, packet = grades["items"][bid], packets[bid]
        check(packet == {"prompt": c["prompt"], "assertions": c["assertions"],
                         "transcript": row["transcript"]}, "blind packet drift")
        check(item.keys() == c["assertions"].keys(), "missing or extra assertion")
        for aid, verdict in item.items():
            quote, status = verdict["quote"], verdict["verdict"]
            check(status in ("pass", "fail") and text(quote)
                  and (quote in row["transcript"] or (quote == "ABSENT" and status == "fail"))
                  and text(verdict["challenge"]) and text(verdict["reason"]),
                  "unsupported verdict or missing cross-examination")
            scores[variant][(cid, aid)] = status == "pass"
            if status == "fail":
                failures.append({"variant": variant, "case": cid, "assertion": aid,
                                 "requirement": c["assertions"][aid], "source": c["source"],
                                 "trace": row["trace"], "evidence": verdict})
    base, new = scores.values()
    check(base and (stage == "diagnosis" or base.keys() == new.keys()), "unpaired results")
    regressions = [k for k in base if base[k] and new and not new[k]]
    counts = {}
    for split in sorted({cases[c]["split"] for c, a in base}):
        rows = [k for k in base if cases[k[0]]["split"] == split]
        counts[split] = {"total": len(rows), "base": sum(base[k] for k in rows),
                         "candidate": sum(new[k] for k in rows) if new else None}
    if stage == "diagnosis":
        advance = bool(failures)
    elif stage == "selection":
        advance = (not regressions and all(counts[s]["candidate"] > counts[s]["base"]
                                           for s in ("diagnosis", "selection")))
    else:
        advance = not regressions
    result = {"stage": stage, "plan": key["plan"], "candidate": key["candidate"],
              "counts": counts, "regressions": regressions, "advance": advance,
              "judge": grades["judge"], "model": grades["model"],
              "executor_model": next(iter(private["outputs"].values()))["model"]}
    write(path / "grades.json", grades)
    if stage == "diagnosis":
        write(path / "feedback.json", {"schema": "skill-feedback/v1",
              "target": plan["skill"], "baseline": plan["baseline"], "summary": result,
              "findings": failures})
    write(path / "result.json", result)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    discover_cmd = sub.add_parser("discover")
    discover_cmd.add_argument("root", type=Path)
    discover_cmd.add_argument("targets", nargs="+")
    init = sub.add_parser("prepare")
    init.add_argument("run", type=Path)
    init.add_argument("skill", type=Path)
    init.add_argument("cases", type=Path)
    for name in ("jobs", "blind", "grade"):
        cmd = sub.add_parser(name)
        cmd.add_argument("run", type=Path)
        cmd.add_argument("stage", choices=("diagnosis", "selection", "holdout"))
        if name == "jobs":
            cmd.add_argument("candidate", nargs="?", type=Path)
        else:
            cmd.add_argument("data", type=Path)
    args = parser.parse_args()
    if args.action == "discover":
        return discover(args.root, args.targets)
    if args.action == "prepare":
        return prepare(args.run, args.skill, read(args.cases))
    if args.action == "jobs":
        return jobs(args.run, args.stage, args.candidate)
    if args.action == "blind":
        return blind(args.run, args.stage, read(args.data))
    return grade(args.run, args.stage, read(args.data))


if __name__ == "__main__":
    try:
        result = main()
        if result is not None:
            print(json.dumps(result, indent=2))
    except (OSError, KeyError, TypeError, AttributeError, ValueError) as error:
        raise SystemExit(f"Evaluation blocked: {error}")
