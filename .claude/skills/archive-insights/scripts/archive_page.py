#!/usr/bin/env python3
"""Merge a JSON patch (and optionally a new report) into the Insights Archive page."""
import argparse
import hashlib
import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[1] / "assets"
MARK = "<!--entries-->\n"
START = '<details class="entry"'
DATA_RE = re.compile(r'<script type="application/json" id="insights-data">(.*?)</script>', re.S)
LISTS = ("actions", "problems", "goals")
NEEDED = {"actions": ("title", "detail", "sources", "kind", "addedAt", "estimate"),
          "problems": ("title", "detail", "sources"), "goals": ("title", "detail", "sources")}
UI = ('<div id="actions-bar"></div>\n<section id="problems"></section>\n'
      '<section id="goals"></section>\n')


def empty_data():
    return {"version": 1, "reports": {}, "actions": [], "problems": [], "goals": [], "sessions": []}


def empty_page(report_html):
    """A first archive page, with the report's own styles and scripts."""
    styles = "".join(re.findall(r"<style[^>]*>.*?</style>", report_html, re.S))
    scripts = "".join(re.findall(r"<script[^>]*>.*?</script>", report_html, re.S))
    return ('<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            f"<title>Claude Code Insights Archive</title>\n{styles}\n"
            "<style>.entry{margin:0 0 24px;border:1px solid #e2e8f0;border-radius:10px;background:#fff}"
            ".entry>summary{cursor:pointer;padding:14px 16px;font-weight:600}.entry-body{padding:0 12px 16px}"
            f".collapsible-content{{display:block!important}}</style>\n</head>\n<body>\n{MARK}{scripts}\n</body>\n</html>\n")


def data_of(page):
    m = DATA_RE.search(page)
    return json.loads(m.group(1)) if m else empty_data()


def split_page(page):
    at = page.index(MARK) + len(MARK)
    head, rest = page[:at], page[at:]
    starts = [m.start() for m in re.finditer("^" + re.escape(START), rest, re.M)]
    if not starts:
        return head, [], rest
    # entries hold no <script>, so the last one closes before the first page script
    stop = rest.find("\n<script", starts[-1])
    end = rest.rindex("</details>\n", starts[-1], stop + 1 if stop >= 0 else len(rest)) + len("</details>\n")
    bounds = starts + [end]
    return head, [rest[a:b] for a, b in zip(bounds, bounds[1:])], rest[end:]


def entry_meta(block):
    h = re.search(r'data-hash="([^"]+)"', block).group(1)
    d = re.search(r'class="subtitle">[^<]*?(\d{4}-\d\d-\d\d) to (\d{4}-\d\d-\d\d)', block)
    if not d:
        raise ValueError(f"no date range in report {h[:12]}")
    return {"hash": h, "first": d.group(1), "last": d.group(2)}


def _plain(markup):
    return html.unescape(" ".join(re.sub(r"<[^>]+>", " ", markup).split()))


def _pairs(report_html, title, body):
    return [(_plain(t), _plain(b)) for t, b in re.findall(
        rf'class="{title}">(.*?)</div>.*?class="{body}">(.*?)</(?:div|code)>', report_html, re.S)]


def _glance(report_html):
    return [_plain(m) for m in re.findall(r'<div class="glance-section">(.*?)<a ', report_html, re.S)]


def discoveries_of(report_html):
    titles = re.findall(r'<div class="friction-title">(.*?)</div>', report_html, re.S)
    return _glance(report_html) + [f"Friction: {_plain(t)}" for t in titles]


def candidates(report_html):
    """Report items as patch candidates, so report text is never retyped."""
    found = [("problems", None, t, b) for t, b in _pairs(report_html, "friction-title", "friction-desc")]
    found += [("goals", None, t, b) for t, b in _pairs(report_html, "horizon-title", "horizon-possible")]
    for line in re.findall(r'<code class="cmd-code">(.*?)</code>', report_html, re.S):
        text = html.unescape(line).strip()
        found.append(("actions", "claude-md", "Add to CLAUDE.md: " + " ".join(text.split())[:60], text))
    for kind, card, title, body, code in (
            ("feature", "feature-card", "feature-title", "feature-why", "example-code"),
            ("pattern", "pattern-card", "pattern-title", "pattern-summary", "copyable-prompt")):
        for block in report_html.split(f'class="{card}"')[1:]:
            for t, b in _pairs(block, title, body)[:1]:
                example = re.search(rf'<code class="{code}">(.*?)</code>', block, re.S)
                if example:  # keep the example's line breaks, so it can be copied
                    b += "\n" + html.unescape(example.group(1)).strip()
                found.append(("actions", kind, t, b))
    for g in _glance(report_html):
        if g.startswith("Quick wins"):
            text = g.partition(": ")[2]
            found.append(("actions", "quickwin", "Quick win: " + text[:60], text))
    return {f"c{i}": dict(zip(("list", "kind", "title", "detail"), c)) for i, c in enumerate(found, 1)}


def expand(patch, data, cands, digest, today):
    """Turn {"id", "from": "c3"} items into full ones."""
    for key in LISTS:
        known = {x["id"] for x in data[key]}
        for item in patch.get(key, []):
            ref = item.pop("from", None)
            if ref is None:
                continue
            if ref not in cands or cands[ref]["list"] != key:
                raise ValueError(f"{item['id']}: no {key} candidate {ref}")
            item["sources"] = item.get("sources", []) + [digest]
            if item["id"] in known:
                continue
            for field in ("title", "detail", "kind"):
                if cands[ref][field]:
                    item.setdefault(field, cands[ref][field])
            if key == "actions":
                item.setdefault("addedAt", today)


def summary(page, report_html):
    """What a patch writer needs, without the page in context."""
    data = data_of(page) if page else empty_data()
    out = {"existing": {k: [[x["id"], x["title"], x.get("detail", "")[:90],
                             [h[:8] for h in x.get("sources", [])]] for x in data[k]] for k in LISTS}}
    if report_html:
        out["candidates"] = [[c, v["list"], v["kind"], v["title"], v["detail"][:90]] for c, v in candidates(report_html).items()]
    return json.dumps(out, ensure_ascii=False, separators=(",", ":"))


def build_entry(report_html, name, when, discoveries):
    start = report_html.index('<div class="container">')
    end = report_html.find("<script", start)
    if end < 0:
        end = report_html.index("</body>", start)
    body = report_html[start:end].rstrip()
    items = []
    for text in discoveries:
        label, sep, tail = text.partition(": ")
        items.append(f"<li><strong>{html.escape(label)}:</strong> {html.escape(tail)}</li>" if sep
                     else f"<li>{html.escape(text)}</li>")
    digest = hashlib.sha256(report_html.encode()).hexdigest()
    return (f'{START} data-hash="{digest}" open>\n<summary>{html.escape(name)} · {html.escape(when)} '
            f'(Europe/Bucharest)</summary>\n<div class="entry-body">\n<ul class="discoveries">\n'
            + "\n".join(items) + f"\n</ul>\n{body}\n</div>\n</details>\n")


def merge_data(old, patch):
    out = json.loads(json.dumps(old))
    out["reports"].update(patch.get("reports", {}))
    for key in LISTS:
        by_id = {x["id"]: x for x in out[key]}
        for new in patch.get(key, []):
            unknown = [h for h in new.get("sources", []) if h not in out["reports"]]
            if unknown:
                raise ValueError(f"{new['id']}: unknown report hash {unknown}")
            have = by_id.get(new["id"])
            if have is None:
                # ids can never be removed, so a half-made item must not get in
                missing = [f for f in NEEDED[key] if not new.get(f)]
                if missing:
                    raise ValueError(f"{new['id']}: new item lacks {missing}")
                by_id[new["id"]] = new
                out[key].append(new)
                continue
            for field in ("title", "detail", "kind"):
                if new.get(field):
                    have[field] = new[field]
            for field in ("sources", "actions"):
                if field in new or field in have:
                    have[field] = list(dict.fromkeys(have.get(field, []) + new.get(field, [])))
    seen = {s["id"]: s for s in out["sessions"]}
    seen.update({s["id"]: s for s in patch.get("sessions", [])})
    out["sessions"] = list(seen.values())
    out["skipped"] = list(dict.fromkeys(out.get("skipped", []) + patch.get("skipped", [])))
    return out


def _block(name, content):
    return f"<!--ai:{name}-->\n{content}<!--/ai:{name}-->\n"


def _strip(page):
    return re.sub(r"<!--ai:(\w+)-->\n.*?<!--/ai:\1-->\n", "", page, flags=re.S)


def _asset(name):
    path = ASSETS / name
    return path.read_text() if path.exists() else ""


def render(page, data, entry):
    head, entries, tail = split_page(_strip(page))
    if entry:
        entries = [re.sub(r'^(<details class="entry" data-hash="[^"]+") open>', r"\1>", e) for e in entries]
        entries.insert(0, entry)
    css = _block("css", f"<style>\n{_asset('page.css')}</style>\n")
    head = head.replace("</head>", css + "</head>", 1)
    head = head.replace(MARK, _block("ui", UI) + MARK)
    payload = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    js = _block("js", f'<script type="application/json" id="insights-data">{payload}</script>\n'
                      f"<script>\n{_asset('page.js')}</script>\n")
    at = tail.rindex("</body>")
    return head + "".join(entries) + tail[:at] + js + tail[at:]


class _Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip, self.out = 0, []

    def handle_starttag(self, tag, attrs):
        self.skip += tag in ("script", "style", "title")

    def handle_endtag(self, tag):
        self.skip -= tag in ("script", "style", "title")

    def handle_data(self, data):
        if not self.skip and data.strip():
            self.out.append(" ".join(data.split()))


def _texts(markup):
    p = _Text()
    p.feed(markup)
    return p.out


def verify(old, new, report_html):
    errors = []
    _, before, _ = split_page(_strip(old))
    _, after, _ = split_page(_strip(new))
    if len(after) != len(before) + bool(report_html):
        errors.append(f"entry count {len(before)} -> {len(after)}")
    for block in before:
        want = re.sub(r'^(<details class="entry" data-hash="[^"]+") open>', r"\1>", block) if report_html else block
        if want not in after:
            errors.append(f"old entry changed or lost: {block[:80]!r}")
    if report_html and after:
        have = "\n".join(_texts(after[0]))
        missing = [t for t in _texts(report_html) if t not in have]
        if missing:
            errors.append(f"{len(missing)} report strings missing, first: {missing[0]!r}")
    was, now = data_of(old), data_of(new)
    for key in (*LISTS, "sessions"):
        lost = {x["id"] for x in was[key]} - {x["id"] for x in now[key]}
        if lost:
            errors.append(f"{key} ids lost: {sorted(lost)}")
    return errors


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--list", action="store_true", help="print existing ids and report candidates, then stop")
    for flag in ("--patch", "--out"):
        ap.add_argument(flag)
    for flag in ("--page", "--report", "--name", "--when", "--discoveries"):
        ap.add_argument(flag)
    a = ap.parse_args(argv)
    if not (a.page or a.report):
        ap.error("--page or --report is needed")
    page = Path(a.page).read_text() if a.page else None
    if a.list:
        print(summary(page, Path(a.report).read_text() if a.report else None))
        return 0
    if not (a.patch and a.out):
        ap.error("--patch and --out are needed")
    patch = json.loads(Path(a.patch).read_text())
    report = Path(a.report).read_text() if a.report else None
    page = page if page is not None else empty_page(report)
    try:
        entry = None
        if report:
            found = json.loads(Path(a.discoveries).read_text()) if a.discoveries else discoveries_of(report)
            entry = build_entry(report, a.name, a.when, found)
            digest = entry_meta(entry)["hash"]
            if f'data-hash="{digest}"' in page:
                print("already archived", file=sys.stderr)
                return 2
        blocks = split_page(_strip(page))[1] + ([entry] if entry else [])
        data = data_of(page)
        for block in blocks:
            meta = entry_meta(block)
            data["reports"][meta.pop("hash")] = meta
        if report:
            expand(patch, data, candidates(report), digest, a.when[:10])
        data = merge_data(data, patch)
        new = render(page, data, entry)
        errors = verify(page, new, report)
    except ValueError as exc:
        errors = [str(exc)]
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    Path(a.out).write_text(new)
    print(f"ok: {len(split_page(new)[1])} entries, {len(data['actions'])} actions")
    return 0


if __name__ == "__main__":
    sys.exit(main())
