#!/usr/bin/env python3
"""Pin chat contracts and RED tests across bootstrap iterations.

start ISSUE                 Snapshot main's contracts before the engine writes (idempotent on resume).
freeze ISSUE SLUG Tn         Pin one owned, committed RED test before a different agent implements it.
check ISSUE                 Gate: contracts and pinned tests unchanged, none added, all owned tests pinned, stubs gone.
guard PATH                  Hook: reject writes to locked contracts or tests; inert outside an iteration.

State is local and gitignored, not a security boundary against a malicious agent.
The final gate catches shell edits as well as Write/Edit calls.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tomllib

ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT / "bootstrap/.design-tests.json"


def git(*args: str) -> str:
    return subprocess.check_output(["git", "-C", str(ROOT), *args], text=True).strip()


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def blob(ref: str, path: str) -> bytes:
    return subprocess.check_output(["git", "-C", str(ROOT), "show", f"{ref}:{path}"])


def tracked(ref: str) -> list[str]:
    return git("ls-tree", "-r", "--name-only", ref).splitlines()


def contract(path: str) -> bool:
    return bool(re.fullmatch(r"docs/features/[^/]+/(?:tests\.md|slices(?:-\d+)?\.(?:toml|created\.json))", path))


def design_test(path: str) -> bool:
    return path.startswith("tests/design/") and path.endswith(".spec.ts")


def load(issue: str | None = None) -> dict:
    if not STATE.exists():
        raise ValueError("No contract baseline. Run bootstrap/design-tests.py start ISSUE before building.")
    state = json.loads(STATE.read_text())
    if issue is not None and state["issue"] != issue:
        raise ValueError(f"Baseline belongs to #{state['issue']}, not #{issue}; finish or block that slice first.")
    return state


def save(state: dict) -> None:
    temporary = STATE.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(state, indent=2, sort_keys=True) + "\n")
    temporary.replace(STATE)


def start(issue: str) -> None:
    if STATE.exists():
        load(issue)
        return
    if git("status", "--porcelain") or git("rev-list", "--count", "origin/main..HEAD") != "0":
        raise ValueError("A new baseline needs a clean, synced main before any slice writes. Do not repin over work.")
    base = git("rev-parse", "HEAD")
    paths = tracked(base)
    state = {"issue": issue, "base": base, "contracts": {}, "tests": {}, "owned": {}, "stubs": [], "red": {}}
    for path in paths:
        if contract(path):
            state["contracts"][path] = digest(blob(base, path))
        elif design_test(path):
            state["tests"][path] = digest(blob(base, path))
        if not re.fullmatch(r"docs/features/[^/]+/slices(?:-\d+)?\.created\.json", path):
            continue
        numbers = json.loads(blob(base, path))
        spec_path = path.replace(".created.json", ".toml")
        spec = tomllib.loads(blob(base, spec_path).decode())
        slug = spec["slug"]
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
            raise ValueError(f"Invalid feature slug in {spec_path}")
        for item in spec["slice"]:
            if str(numbers.get(str(item["key"]))) != issue:
                continue
            if state["owned"] or state["stubs"]:
                raise ValueError(f"Issue #{issue} appears in more than one slice manifest")
            state["owned"][slug] = item.get("design_tests", [])
            state["stubs"] = item.get("stubs", [])
    save(state)


def freeze(issue: str, slug: str, number: str) -> None:
    state = load(issue)
    if not re.fullmatch(r"T[1-9][0-9]*", number) or int(number[1:]) not in state["owned"].get(slug, []):
        raise ValueError(f"#{issue} does not own {slug}/{number}")
    matches = sorted((ROOT / "tests/design" / slug).glob(f"{number}-*.spec.ts"))
    if len(matches) != 1:
        raise ValueError(f"Expected exactly one tests/design/{slug}/{number}-*.spec.ts, got {len(matches)}")
    path = matches[0].relative_to(ROOT).as_posix()
    sha = digest(matches[0].read_bytes())
    if path in state["tests"]:
        raise ValueError(f"{path} already existed at the chat finish; do not rewrite it")
    if path in state["red"]:
        if state["red"][path]["sha256"] != sha:
            raise ValueError(f"{path} changed after RED")
        return
    if digest(blob("HEAD", path)) != sha or git("status", "--porcelain"):
        raise ValueError("Commit the RED test with a clean tree before freezing it")
    if not re.search(rf"#{re.escape(issue)}(?:\D|$)", git("log", "-1", "--format=%s")):
        raise ValueError("The RED commit must name this issue")
    state["red"][path] = {"sha256": sha, "commit": git("rev-parse", "HEAD")}
    save(state)


def check(issue: str) -> None:
    state = load(issue)
    expected = {**state["contracts"], **state["tests"],
                **{path: value["sha256"] for path, value in state["red"].items()}}
    for path, sha in expected.items():
        target = ROOT / path
        if not target.is_file() or digest(target.read_bytes()) != sha:
            raise ValueError(f"Locked contract/test changed: {path}")
    # Also protect contracts/tests that another slice landed while this one was running.
    main_paths = tracked("origin/main")
    for path in main_paths:
        if contract(path) or design_test(path):
            if not (ROOT / path).is_file() or (ROOT / path).read_bytes() != blob("origin/main", path):
                raise ValueError(f"Main's contract/test changed: {path}")
    # Specs and manifests come only from a finished chat; the loop cannot add new ones either.
    written = {p.relative_to(ROOT).as_posix() for p in (ROOT / "docs/features").rglob("*") if p.is_file()}
    added = {p for p in written if contract(p)} - set(state["contracts"]) - set(main_paths)
    if added:
        raise ValueError(f"Contracts not from a finished chat: {sorted(added)}")
    current = {p.relative_to(ROOT).as_posix() for p in (ROOT / "tests/design").rglob("*.spec.ts")}
    allowed = set(state["tests"]) | set(state["red"]) | {p for p in main_paths if design_test(p)}
    if current - allowed:
        raise ValueError(f"Design tests not pinned by RED: {sorted(current - allowed)}")
    for slug, numbers in state["owned"].items():
        for number in numbers:
            prefix = f"tests/design/{slug}/T{number}-"
            if sum(path.startswith(prefix) for path in state["red"]) != 1:
                raise ValueError(f"Owned test {slug}/T{number} has no frozen RED test")
    for stub in state["stubs"]:
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*/[a-z0-9]+(?:-[a-z0-9]+)*", stub):
            raise ValueError(f"Invalid stub id: {stub}")
        if (ROOT / "stubs" / f"{stub}.json").exists():
            raise ValueError(f"Owned stub remains: stubs/{stub}.json")


def guard(raw: str) -> None:
    if not os.environ.get("RALPH_ITER"):
        return
    state = load(os.environ.get("RALPH_ISSUE"))
    target = Path(raw)
    if not target.is_absolute():
        target = ROOT / target
    try:
        path = target.resolve().relative_to(ROOT.resolve()).as_posix()
    except ValueError:
        return
    if contract(path) or path in state["tests"] or path in state["red"]:
        raise ValueError(f"{path} is locked; the implementing agent must not edit the design contract or test.")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    for name in ("start", "check", "freeze"):
        command = sub.add_parser(name)
        command.add_argument("issue")
        if name == "freeze":
            command.add_argument("slug")
            command.add_argument("number")
    sub.add_parser("guard").add_argument("path")
    args = parser.parse_args()
    try:
        if args.command == "guard":
            guard(args.path)
        else:
            if not re.fullmatch(r"[1-9][0-9]*", args.issue):
                raise ValueError("Issue must be a positive number")
            if args.command == "start":
                start(args.issue)
            elif args.command == "check":
                check(args.issue)
            else:
                freeze(args.issue, args.slug, args.number)
    except (ValueError, KeyError, OSError, subprocess.CalledProcessError) as error:
        print(f"design-test integrity: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
