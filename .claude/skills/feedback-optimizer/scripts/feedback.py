"""Parse local reports without rendering HTML, and compare matched metrics."""
import argparse
import hashlib
from html.parser import HTMLParser
import json
import math
from pathlib import Path


class Report(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = 0
        self.text = []
        self.children = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "title"):
            self.skip += 1
        if not self.skip and tag == "iframe" and dict(attrs).get("srcdoc"):
            self.children.append(dict(attrs)["srcdoc"])

    def handle_endtag(self, tag):
        if tag in ("script", "style", "title"):
            self.skip = max(0, self.skip - 1)

    def handle_data(self, data):
        if not self.skip and data.strip():
            self.text.append(data.strip())


def reports(text, source, depth=0):
    if depth > 8:
        raise ValueError(f"{source}: too many nested reports")
    page = Report()
    page.feed(text)
    page.close()
    if page.text:
        yield source, "\n".join(page.text)
    for n, child in enumerate(page.children, 1):
        yield from reports(child, f"{source}#frame-{n}", depth + 1)


def ingest(paths):
    rows = {}
    for path in paths:
        if path.stat().st_size > 16 * 1024 * 1024:
            raise ValueError(f"{path}: split input above 16 MiB")
        text = path.read_text(encoding="utf-8-sig")
        items = (reports(text, str(path)) if path.suffix.lower() in {".htm", ".html"}
                 else [(str(path), text)])
        found = False
        for source, body in items:
            if not body.strip():
                continue
            found = True
            key = hashlib.sha256(body.encode()).hexdigest()
            rows.setdefault(key, {"text": body, "sources": []})["sources"].append(source)
        if not found:
            raise ValueError(f"{path}: no readable report")
    return rows


def candidate(packet, target, baseline):
    """Validate the diagnosis envelope against trusted parent inputs."""
    summary = packet["summary"]
    if (packet["schema"] != "skill-feedback/v1" or packet["target"] != str(target.resolve())
            or packet["baseline"] != baseline or summary["stage"] != "diagnosis"
            or summary["candidate"] is not None or summary["advance"] is not True
            or set(summary["counts"]) != {"diagnosis"}):
        raise ValueError("unexpected handoff scope, stage or baseline")
    counts = summary["counts"]["diagnosis"]
    rows = packet["findings"]
    if not rows or len(rows) != counts["total"] - counts["base"]:
        raise ValueError("diagnosis counts do not match failures")
    seen = set()
    for row in rows:
        key = (row["case"], row["assertion"])
        evidence = row["evidence"]
        fields = (*key, row["requirement"], row["source"], row["trace"],
                  evidence["quote"], evidence["reason"], evidence["challenge"])
        if (row["variant"] != "base" or evidence["verdict"] != "fail"
                or not all(isinstance(v, str) and v.strip() for v in fields) or key in seen):
            raise ValueError("invalid or duplicate finding")
        seen.add(key)
    return {"target": str(target.resolve()), "baseline": baseline, "findings": rows}


def ratio(a, b):
    return None if a is None or not b else a / b


def impact(old, new):
    if not old.get("scope") or old["scope"] != new.get("scope"):
        raise ValueError("specify the same nonempty scope")
    for row in (old, new):
        for key in ("hours", "cost", "accepted", "verified", "required", "setup"):
            value = row.get(key)
            if value is not None and (type(value) not in (int, float)
                                      or not math.isfinite(value) or value < 0):
                raise ValueError(f"invalid {key}")
        for key in ("accepted", "verified", "required"):
            if row.get(key) is not None and type(row[key]) is not int:
                raise ValueError(f"invalid count {key}")
        if row.get("verified") is not None and row.get("required") is not None:
            if row["verified"] > row["required"]:
                raise ValueError("verified count exceeds scope")
    if old.get("required") != new.get("required"):
        raise ValueError("requirement counts differ")

    def change(a, b, direction=1):
        factor = ratio(b, a)
        return None if factor is None else direction * (factor - 1)

    def per(key, denom):
        return [ratio(r.get(key), r.get(denom)) for r in (old, new)]

    coverage = per("verified", "required")
    savings = None
    if old.get("cost") is not None and new.get("cost") is not None:
        savings = old["cost"] - new["cost"]
    return {
        "time_reduction": change(old.get("hours"), new.get("hours"), -1),
        "throughput_change": change(*per("accepted", "hours")),
        "cost_reduction": change(old.get("cost"), new.get("cost"), -1),
        "cost_per_accepted": per("cost", "accepted"),
        "coverage": coverage,
        "coverage_delta_pp": None if None in coverage else 100 * (coverage[1] - coverage[0]),
        "break_even_runs": (math.ceil(new["setup"] / savings)
                            if new.get("setup") is not None and savings and savings > 0 else None),
    }


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    sub = cli.add_subparsers(dest="action", required=True)
    sub.add_parser("ingest").add_argument("files", nargs="+", type=Path)
    sub.add_parser("impact").add_argument("files", nargs=2, type=Path)
    handoff = sub.add_parser("candidate")
    handoff.add_argument("packet", type=Path)
    handoff.add_argument("target", type=Path)
    handoff.add_argument("baseline")
    args = cli.parse_args()
    try:
        if args.action == "ingest":
            result = ingest(args.files)
        elif args.action == "candidate":
            result = candidate(json.loads(args.packet.read_text(encoding="utf-8")),
                               args.target, args.baseline)
        else:
            result = impact(*(json.loads(p.read_text(encoding="utf-8")) for p in args.files))
        print(json.dumps(result, ensure_ascii=False, allow_nan=False))
    except (OSError, ValueError, AttributeError, OverflowError, TypeError, KeyError) as error:
        cli.error(str(error))
