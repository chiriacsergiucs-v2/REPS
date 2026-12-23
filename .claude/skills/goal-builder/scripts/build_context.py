"""Print a compact, checkout-local discovery index. Run from the project root."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile


# Look at common sources only. Project-specific paths still need direct discovery.
SOURCES = {
    "Rules and goal format": (
        "CLAUDE.md", "AGENTS.md", "CONTRIBUTING*", ".claude/CLAUDE.md",
        ".claude/rules/*.md", ".github/pull_request_template.md",
        ".github/PULL_REQUEST_TEMPLATE.md", "goals/README.md", "goals/*template*.md",
        "docs/architecture.md", "REGISTRY.yaml",
    ),
    "Layout": (
        "apps/*", "packages/*", "services/*", "src/*", "lib", "docs", "goals",
        "planning", "scripts", "tests", "e2e", "supabase",
    ),
    "Build and script names": (
        "package.json", "pnpm-workspace.yaml", "Makefile", "pyproject.toml",
        "Cargo.toml", "go.mod", "build.gradle*", "pom.xml", "turbo.json",
        "apps/*/package.json", "packages/*/package.json", "services/*/package.json",
    ),
    "CI event hints": (".github/workflows/*.yml", ".github/workflows/*.yaml", ".gitlab-ci.yml"),
    "Hooks": (".husky/*", ".githooks/*", ".pre-commit-config.yaml", ".claude/settings.json"),
    "Agents (.claude/agents/*.md)": (".claude/agents/*.md",),
    "Skills (directories with SKILL.md)": (
        ".claude/skills/*/SKILL.md", "skills/*/SKILL.md", "skills/*/*/SKILL.md",
    ),
}
LIMIT = 5600
MAX_SOURCE = 512 * 1024
MARKER = "<!-- goal-builder "


def snapshot():
    """Fingerprint actual files and directory membership, including uncommitted changes."""
    digest = hashlib.sha256(Path(__file__).read_bytes())
    entries = {}
    for group, patterns in SOURCES.items():
        paths = {p for pattern in patterns for p in Path(".").glob(pattern)}
        for path in sorted(paths, key=lambda p: (len(p.parts), p)):
            if any(part.is_symlink() for part in (path, *path.parents)):
                continue
            data = b""
            if group == "Layout":
                if not path.is_dir() or path.name == "node_modules":
                    continue
            elif path.is_file():
                with path.open("rb") as source:
                    data = source.read(MAX_SOURCE + 1)
                if len(data) > MAX_SOURCE:
                    raise ValueError(f"{path} exceeds discovery limit")
            else:
                continue
            digest.update(os.fsencode(path) + b"\0" + hashlib.sha256(data).digest())
            entries.setdefault(group, []).append((path, data))
    return digest.hexdigest(), entries


def names(values):
    """Only copy simple identifiers, never command bodies, hook values or free text."""
    if not isinstance(values, dict):
        return "inspect source"
    keys = sorted(k for k in values if re.fullmatch(r"[\w.:@/+-]{1,80}", k))
    if len(keys) != len(values):
        keys.append("[other keys omitted]")
    return " ".join(keys)


def events(text):
    # Only common GitHub Actions forms. Branch, path and activity filters need a live read.
    match = re.search(r"""(?m)^['"]?on['"]?[ \t]*:[ \t]*([^\n#]*)""", text)
    if not match:
        return "inspect source"
    inline = match[1].strip()
    if inline:
        keys = [k.strip(" '\"") for k in inline.strip("[]").split(",")]
    else:
        keys = []
        indent = None
        for line in text[match.end():].splitlines():
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            if not line.startswith(" "):
                break
            depth = len(line) - len(line.lstrip())
            indent = indent or depth
            if depth == indent:
                keys.append(line.strip().split(":")[0].strip(" '\""))
    if not keys or not all(re.fullmatch(r"[a-z_]{1,50}", key) for key in keys):
        return "inspect source"
    return " ".join(keys)


def describe(path, data):
    if path.parent == Path(".claude/agents"):
        header = data.decode("utf-8", errors="replace").splitlines()
        if header and header[0] == "---" and "---" in header[1:]:
            for line in header[1:header.index("---", 1)]:
                match = re.fullmatch(r"model:\s*(sonnet|haiku|opus|inherit)\s*", line)
                if match:
                    return f"{path.stem} ({match[1]})"
        return path.stem
    if path.name == "SKILL.md":
        return str(path.parent)
    if path.name in ("package.json", "settings.json"):
        key = "scripts" if path.name == "package.json" else "hooks"
        try:
            keys = names(json.loads(data).get(key, {}))
        except (ValueError, AttributeError):
            keys = "inspect source"
        if not keys and path.name == "package.json" and path.parent != Path("."):
            return None
        return f"{path} ({keys})" if keys else str(path)
    if path.parent == Path(".github/workflows"):
        return f"{path} ({events(data.decode('utf-8', errors='replace'))})"
    return str(path)


def render(entries):
    lines = ["# Project context", "Discovery hints only. Verify rules, commands and filters at source."]
    # Bound each group so a large workspace cannot crowd out CI or agent metadata.
    for group, rows in entries.items():
        budget = {"Build": 1300, "Skills": 1150, "Agents": 800}.get(group.split()[0], 410)
        items = []
        omitted = 0
        for path, data in rows:
            item = describe(path, data)
            if item is None:
                continue
            if not re.fullmatch(r"[\w .:/@()+\[\]-]+", item) or len(item) > budget:
                omitted += 1
                continue
            items.append(item)
            budget -= len(item) + 2
        if omitted:
            items.append(f"[{omitted} omitted, inspect sources]")
        if items:
            lines.append(f"- **{group}** — " + ", ".join(items))
    text = "\n".join(lines) + "\n"
    if len(text) > LIMIT:
        return text[:LIMIT - 50].rsplit(", ", 1)[0] + "\n[truncated, inspect sources]\n"
    return text


def cache_path():
    git_dir, root = subprocess.check_output(
        ["git", "rev-parse", "--absolute-git-dir", "--show-toplevel"],
        text=True, stderr=subprocess.DEVNULL,
    ).splitlines()
    if Path(root).resolve() != Path.cwd():
        raise ValueError("run from the project root")
    return Path(git_dir) / "goal-builder-project-context.md"


def build(use_cache):
    version, entries = snapshot()
    cache = None
    if use_cache:
        try:
            cache = cache_path()
            if cache.is_symlink() or (cache.exists() and not cache.is_file()):
                cache = None
            elif cache.exists():
                with cache.open(encoding="utf-8") as f:
                    saved = f.read(LIMIT + 256)
                if not saved.startswith(MARKER):
                    cache = None
                else:
                    header, _, body = saved.partition("\n")
                    if header == stamp(version, body) and len(body) <= LIMIT:
                        return body
        except (OSError, UnicodeError, subprocess.CalledProcessError):
            cache = None

    body = render(entries)
    if cache:
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(
                "w", dir=cache.parent, encoding="utf-8", delete=False
            ) as tmp:
                temporary = Path(tmp.name)
                tmp.write(stamp(version, body) + "\n" + body)
            os.replace(temporary, cache)
        except OSError:
            if temporary:
                temporary.unlink(missing_ok=True)
            print("Cache unavailable. Using fresh context in session.", file=sys.stderr)
    return body


def stamp(version, body):
    checksum = hashlib.sha256(body.encode()).hexdigest()
    return f"{MARKER}{version} {checksum} -->"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-cache", action="store_true", help="Only print the index")
    try:
        print(build(not parser.parse_args().no_cache), end="")
    except (OSError, ValueError) as error:
        sys.exit(f"Discovery incomplete. Read the sources directly. {error}")
