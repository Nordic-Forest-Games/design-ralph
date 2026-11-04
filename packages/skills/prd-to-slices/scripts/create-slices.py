#!/usr/bin/env python3
"""Preview a feature's slices from a TOML spec, create them as GitHub issues, then label them ready."""

import argparse
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import tomllib
from typing import NotRequired, TypedDict, cast

class Slice(TypedDict):
    key: int
    title: str
    type: str
    hitl_reason: NotRequired[str]
    blocked_by: list[int | str]
    decisions: list[int]
    stories: list[int]
    what: str
    before: str
    after: str
    stubs: list[str]
    design_tests: list[int]
    acceptance: list[str]
    mocks: str
    prior: list[str]


class Feature(TypedDict):
    slug: str
    root: Path
    prefix: str  # the app root relative to the repo root, "" or "packages/ui/"
    decisions: dict[int, str]
    stories: dict[int, str]
    tests: dict[int, str]
    stub_ids: set[str]


def validate_mentions(identity: str, field: str, text: str) -> None:
    """Reject bare GitHub mentions outside matched backtick runs."""
    runs = list(re.finditer(r"(\\*)(`+)", text))
    prose_parts: list[str] = []
    cursor = 0
    for index, opener in enumerate(runs):
        if opener.start(2) < cursor or len(opener[1]) % 2:
            continue
        closer = next((run for run in runs[index + 1:] if run[2] == opener[2]), None)
        if closer is not None:
            prose_parts.append(text[cursor:opener.start(2)])
            cursor = closer.end()
    prose = "".join(prose_parts) + text[cursor:]
    mention = re.search(r"(?<!\w)@[A-Za-z0-9][A-Za-z0-9-]*", prose)
    if mention:
        raise ValueError(f"{identity}: {field} contains bare GitHub mention {mention[0]}")


def validate_slices(items: list[Slice]) -> None:
    """Reject invalid slice fields before reading the feature or writing anything."""
    for position, item in enumerate(items, 1):
        key = item.get("key")
        valid_key = type(key) is int and key > 0
        identity = f"slice {key if valid_key else position}"
        if not valid_key:
            raise ValueError(f"{identity}: key must be a positive integer")

        text_fields = ("title", "type", "what", "before", "after", "mocks")
        if item.get("type") == "HITL":
            text_fields += ("hitl_reason",)
        for field in text_fields:
            value = item.get(field)
            if not isinstance(value, str) or not value.strip():
                raise ValueError(f"{identity}: {field} must be a nonempty string")
            validate_mentions(identity, field, value)
        if item["type"] not in ("AFK", "HITL"):
            raise ValueError(f"{identity}: type must be AFK or HITL")

        may_be_empty = ("blocked_by", "stubs", "design_tests")
        for field in ("blocked_by", "decisions", "stories", "stubs", "design_tests", "acceptance", "prior"):
            values = item.get(field)
            if not isinstance(values, list) or (field not in may_be_empty and not values):
                requirement = "a list" if field in may_be_empty else "a nonempty list"
                raise ValueError(f"{identity}: {field} must be {requirement}")
            for value in values:
                if field in ("decisions", "stories", "design_tests"):
                    valid = type(value) is int
                elif field == "blocked_by":
                    valid = type(value) is int or isinstance(value, str)
                else:
                    valid = isinstance(value, str) and bool(value.strip())
                if not valid:
                    raise ValueError(f"{identity}: {field} has an invalid list element")
                if isinstance(value, str):
                    validate_mentions(identity, field, value)


def repo_root(spec_path: Path) -> Path:
    result = subprocess.run(
        ["git", "-C", str(spec_path.resolve().parent), "rev-parse", "--show-toplevel"],
        capture_output=True, text=True, encoding="utf-8", check=True,
    )
    return Path(result.stdout.strip())


def app_root(spec_path: Path) -> Path:
    """The app holding docs/features/<slug>/: the repo root, or a package inside it."""
    feature_dir = spec_path.resolve().parent
    if feature_dir.parent.name == "features" and feature_dir.parent.parent.name == "docs":
        return feature_dir.parent.parent.parent
    return repo_root(spec_path)


def parse_decisions(text: str) -> dict[int, str]:
    """Entries start with **D<n>.** and run to the next entry or heading."""
    return {
        int(match[1]): match[0].rstrip()
        for match in re.finditer(
            r"^\*\*D(\d+)\.\*\*.*?(?=^\*\*D\d+\.\*\*|^#{1,6}\s|\Z)",
            text, re.MULTILINE | re.DOTALL,
        )
    }


def parse_stories(text: str) -> dict[int, str]:
    """Numbered user stories at line start: '3. As a reader, ...'."""
    return {
        int(match[1]): match[2].rstrip()
        for match in re.finditer(
            r"^(\d+)\. (As (?:an?|the) .*?)(?=^\d+\.[ \t]|^#{1,6}\s|"
            r"^\*\*[^\n]+\*\*[ \t]*$|\n[ \t]*\n|\Z)",
            text, re.MULTILINE | re.DOTALL,
        )
    }


def parse_tests(text: str) -> dict[int, str]:
    """Design test journeys: sections starting '## T<n>.' that run to the next level-2 heading."""
    return {
        int(match[1]): match[0].rstrip()
        for match in re.finditer(r"^## T(\d+)\..*?(?=^## |\Z)", text, re.MULTILINE | re.DOTALL)
    }


def read_feature(spec_path: Path, slug: str) -> Feature:
    root = app_root(spec_path)
    feature_dir = root / "docs" / "features" / slug
    files = {name: feature_dir / name for name in ("decisions.md", "prd.md")}
    for path in files.values():
        if not path.is_file():
            raise ValueError(f"spec: {path.relative_to(root)} not found")
    stub_dir = root / "stubs" / slug
    stub_ids = {
        f"{slug}/{path.relative_to(stub_dir).with_suffix('').as_posix()}"
        for path in stub_dir.rglob("*.json")
    } if stub_dir.is_dir() else set()
    tests_path = feature_dir / "tests.md"
    prefix = root.relative_to(repo_root(spec_path)).as_posix()
    return Feature(
        slug=slug, root=root, prefix="" if prefix == "." else f"{prefix}/",
        decisions=parse_decisions(files["decisions.md"].read_text(encoding="utf-8")),
        stories=parse_stories(files["prd.md"].read_text(encoding="utf-8")),
        tests=parse_tests(tests_path.read_text(encoding="utf-8")) if tests_path.is_file() else {},
        stub_ids=stub_ids,
    )


def other_owners(spec_path: Path, field: str) -> dict[str | int, str]:
    """Stubs or tests already owned by the feature's other specs, such as slices-2.toml."""
    owners: dict[str | int, str] = {}
    for other in sorted(spec_path.resolve().parent.glob("slices*.toml")):
        if other == spec_path.resolve():
            continue
        with other.open("rb") as source:
            for item in tomllib.load(source).get("slice", []):
                for value in item.get(field, []):
                    owners[value] = f"{other.name} slice {item.get('key')}"
    return owners


def validate_references(spec_path: Path, items: list[Slice], feature: Feature) -> list[Slice]:
    """Check every reference and return the slices with dependencies first."""
    slices: dict[int, Slice] = {}
    for item in items:
        if item["key"] in slices:
            raise ValueError(f"slice {item['key']}: duplicate key {item['key']}")
        slices[item["key"]] = item

    checked_issues: set[str] = set()
    for item in items:
        identity = f"slice {item['key']}"
        for field, entries in (("decisions", feature["decisions"]), ("stories", feature["stories"])):
            for number in item[field]:
                if number not in entries:
                    raise ValueError(f"{identity}: {field} references unknown number {number}")
                validate_mentions(identity, field, entries[number])
        for stub in item["stubs"]:
            if stub not in feature["stub_ids"]:
                raise ValueError(f"{identity}: stub {stub!r} has no stubs/{stub}.json")
        for test in item["design_tests"]:
            if test not in feature["tests"]:
                raise ValueError(
                    f"{identity}: design test T{test} not found in docs/features/{feature['slug']}/tests.md"
                )
        for blocker in item["blocked_by"]:
            if type(blocker) is int:
                if blocker not in slices:
                    raise ValueError(f"{identity}: blocked_by references unknown slice {blocker}")
                if blocker == item["key"]:
                    raise ValueError(f"{identity}: blocked_by cannot reference itself ({blocker})")
            else:
                if not re.fullmatch(r"#[1-9][0-9]*", blocker):
                    raise ValueError(f"{identity}: blocked_by has invalid issue reference {blocker!r}")
                if blocker not in checked_issues:
                    try:
                        subprocess.run(
                            ["gh", "issue", "view", blocker[1:], "--json", "number"],
                            capture_output=True, text=True, encoding="utf-8", check=True,
                        )
                    except (OSError, subprocess.CalledProcessError) as error:
                        detail = error.stderr.strip() if isinstance(error, subprocess.CalledProcessError) else str(error)
                        raise ValueError(
                            f"{identity}: blocked_by cannot read issue {blocker}: {detail or str(error)}"
                        ) from error
                    checked_issues.add(blocker)

    available_by_field: tuple[tuple[str, set[str] | set[int], str], ...] = (
        ("stubs", feature["stub_ids"], "stub"), ("design_tests", set(feature["tests"]), "design test"),
    )
    for field, available, noun in available_by_field:
        owners = other_owners(spec_path, field)
        for item in items:
            for value in item[field]:
                label = f"T{value}" if field == "design_tests" else repr(value)
                if value in owners:
                    raise ValueError(f"slice {item['key']}: {noun} {label} is also owned by {owners[value]}")
                owners[value] = f"slice {item['key']}"
        unowned = sorted(value for value in available if value not in owners)
        if unowned:
            labels = [f"T{value}" if field == "design_tests" else repr(value) for value in unowned]
            raise ValueError(f"spec: {noun}s owned by no slice: {', '.join(labels)}")

    path: list[int] = []
    visited: set[int] = set()
    ordered: list[Slice] = []

    def visit(key: int) -> None:
        if key in path:
            cycle = path[path.index(key):] + [key]
            raise ValueError(
                "blocked_by dependency cycle: " + " -> ".join(f"slice {number}" for number in cycle)
            )
        if key in visited:
            return
        path.append(key)
        for blocker in slices[key]["blocked_by"]:
            if type(blocker) is int:
                visit(blocker)
        path.pop()
        visited.add(key)
        ordered.append(slices[key])

    for key in slices:
        visit(key)
    return ordered


def waves(ordered: list[Slice]) -> dict[int, list[int]]:
    """Wave n holds the slices whose longest local blocker chain has n - 1 links."""
    level: dict[int, int] = {}
    for item in ordered:
        local = [blocker for blocker in item["blocked_by"] if type(blocker) is int]
        level[item["key"]] = 1 + max((level[blocker] for blocker in local), default=0)
    grouped: dict[int, list[int]] = {}
    for key, wave in level.items():
        grouped.setdefault(wave, []).append(key)
    return {wave: sorted(keys) for wave, keys in sorted(grouped.items())}


def blocked_refs(item: Slice, numbers: dict[int, int]) -> list[str]:
    return [
        f"#{numbers[blocker]}" if type(blocker) is int else blocker
        for blocker in item["blocked_by"]
    ]


def issue_title(slug: str, item: Slice) -> str:
    return f"[{slug} Slice {item['key']}] {item['title']}"


def render_slice(item: Slice, feature: Feature, numbers: dict[int, int]) -> str:
    """Render the issue body. The '## Blocked by' block keeps the format the loop's picker parses."""
    slug, prefix = feature["slug"], feature["prefix"]
    blocked = ", ".join(blocked_refs(item, numbers))
    slice_type = f"HITL — {item['hitl_reason']}" if item["type"] == "HITL" else item["type"]
    stubs = "\n".join(
        f"- `{stub}`: replace the body of the function that calls `stub('{stub}')`, "
        f"then delete `{prefix}stubs/{stub}.json`."
        for stub in item["stubs"]
    ) or "None: this slice replaces no stub."
    tests = "\n\n".join(
        re.sub(r"^## ", "### ", feature["tests"][number]) for number in item["design_tests"]
    )
    tests = (
        f"{tests}\n\nA TDD writer turns each into a Playwright test before the backend is built, "
        f"and another agent makes it pass. Nobody edits these specs, and the implementer never "
        f"edits the tests."
        if tests else "None: this slice owns no design test."
    )
    return "\n".join([
        "## Parent PRD", "",
        f"`{prefix}docs/features/{slug}/prd.md`, with the full decision log in "
        f"`{prefix}docs/features/{slug}/decisions.md`.", "",
        "## What to build", "", item["what"], "",
        "## Stubs to replace", "", stubs, "",
        "## Design tests to turn green", "", tests, "",
        "## Decision Log", "",
        "\n\n".join(feature["decisions"][number] for number in item["decisions"]), "",
        "## User journey context", "",
        f"**Before**: {item['before']}", "",
        f"**After**: {item['after']}", "",
        "## Type", "", slice_type, "",
        "## Acceptance criteria", "",
        "\n".join(f"- [ ] {criterion}" for criterion in item["acceptance"]), "",
        "## Mocks and fakes", "", item["mocks"], "",
        "## Prior art in this repo", "",
        "\n".join(f"- Reference: {reference}" for reference in item["prior"]), "",
        "## Blocked by",
        f"- Blocked by {blocked}" if blocked else "None — can start immediately", "",
        "## User stories addressed", "",
        "\n".join(f'- **US{number}**: "{feature["stories"][number]}"' for number in item["stories"]), "",
    ])


def state_path(spec_path: Path) -> Path:
    return spec_path.with_name(f"{spec_path.stem}.created.json")


def load_state(spec_path: Path, items: list[Slice]) -> dict[int, int]:
    path = state_path(spec_path)
    if not path.exists():
        return {}
    try:
        state = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise ValueError(f"{path.name}: {error}") from error
    if not isinstance(state, dict):
        raise ValueError(f"{path.name}: must be a JSON object")
    valid_keys = {str(item["key"]) for item in items}
    numbers: dict[int, int] = {}
    for key, number in state.items():
        if key not in valid_keys:
            raise ValueError(f"{path.name}: unknown or noncanonical slice key {key!r}")
        if type(number) is not int or number <= 0:
            raise ValueError(f"{path.name}: issue number for slice {key} must be a positive integer")
        if number in numbers.values():
            raise ValueError(f"{path.name}: duplicate issue number {number}")
        numbers[int(key)] = number
    return numbers


def create_slices(spec_path: Path, out_dir: Path, ordered: list[Slice], feature: Feature) -> None:
    """Create unlabelled issues in dependency order, saving each one for reruns."""
    numbers = load_state(spec_path, ordered)
    path = state_path(spec_path)
    for item in ordered:
        if item["key"] in numbers:
            continue
        body_path = out_dir / f"slice{item['key']:02d}.md"
        body_path.write_text(render_slice(item, feature, numbers), encoding="utf-8")
        result = subprocess.run(
            ["gh", "issue", "create", "--title", issue_title(feature["slug"], item),
             "--body-file", str(body_path)],
            capture_output=True, text=True, encoding="utf-8", check=True,
        )
        match = re.search(r"https?://[^\s]+/issues/([1-9][0-9]*)\b", result.stdout)
        if not match:
            raise ValueError(f"slice {item['key']}: gh issue create returned no issue URL")
        numbers[item["key"]] = int(match[1])
        temporary = path.with_suffix(".json.tmp")
        temporary.write_text(
            json.dumps({str(key): number for key, number in numbers.items()}, indent=2) + "\n",
            encoding="utf-8",
        )
        temporary.replace(path)
        print(result.stdout.strip())


def label_ready(spec_path: Path, items: list[Slice]) -> None:
    """Label every created AFK slice agent-ready, so a Ralph loop may claim it."""
    numbers = load_state(spec_path, items)
    missing = [item["key"] for item in items if item["key"] not in numbers]
    if missing:
        raise ValueError(f"slices {missing} are not created yet; run --create first")
    for item in items:
        if item["type"] == "AFK":
            subprocess.run(
                ["gh", "issue", "edit", str(numbers[item["key"]]), "--add-label", "agent-ready"],
                capture_output=True, text=True, encoding="utf-8", check=True,
            )
            print(f"#{numbers[item['key']]} agent-ready")


def load_spec(spec_path: Path) -> tuple[str, list[Slice]]:
    with spec_path.open("rb") as source:
        spec = tomllib.load(source)
    slug = spec.get("slug")
    if not isinstance(slug, str) or not re.fullmatch(r"[0-9]{3}(?:-[a-z0-9]+){3,}", slug):
        raise ValueError("spec: slug must be three digits and at least three kebab-case words, like 003-invoice-line-totals")
    items = spec.get("slice")
    if not isinstance(items, list) or not items:
        raise ValueError("spec: slice must be a nonempty list of tables")
    for position, item in enumerate(items, 1):
        if not isinstance(item, dict):
            raise ValueError(f"slice {position}: must be a table")
    return slug, cast(list[Slice], items)


def execute(spec_path: Path, mode: str, out_dir: Path | None) -> None:
    """Check the whole batch before writing previews or touching GitHub."""
    slug, items = load_spec(spec_path)
    validate_slices(items)
    if mode == "label-ready":
        label_ready(spec_path, items)
        return
    feature = read_feature(spec_path, slug)
    ordered = validate_references(spec_path, items, feature)
    out = out_dir or Path(tempfile.gettempdir()) / f"slices-{slug}"
    out.mkdir(parents=True, exist_ok=True)

    if mode == "create":
        create_slices(spec_path, out, ordered, feature)
        return

    numbers = {item["key"]: 9000 + item["key"] for item in items}
    for item in items:
        body = render_slice(item, feature, numbers)
        path = out / f"slice{item['key']:02d}.md"
        path.write_text(body, encoding="utf-8")
        print(
            f"{path} type={item['type']} blockers={blocked_refs(item, numbers)} "
            f"stubs={len(item['stubs'])} tests={len(item['design_tests'])} "
            f"size={len(body.encode('utf-8'))}B :: {issue_title(slug, item)}"
        )
    grouped = waves(ordered)
    print("waves: " + " | ".join(
        f"{wave}: {', '.join(str(key) for key in keys)}" for wave, keys in grouped.items()
    ))
    print(f"widest wave: {max(len(keys) for keys in grouped.values())}, waves: {len(grouped)}")


HELP = """Workflow
  1. Preview (the default). Reads the feature, checks the batch, writes each
     rendered body to sliceNN.md in --out (default: <tmp>/slices-<slug>/) and
     prints one summary line per slice, then the waves: the slices that can
     run in parallel once the waves before them are done. Local blockers show
     as placeholder numbers (9000 + key). GitHub is only read, for '#123' blockers.
  2. --create: creates the issues in dependency order WITHOUT a label, so no
     loop claims one before its PRD is on main. Saves key -> issue number in
     <spec stem>.created.json beside the spec after each issue; a rerun skips
     saved slices. If gh may have succeeded but nothing was saved, look on
     GitHub before rerunning.
  3. Commit and push the feature (the .created.json included), then
     --label-ready: labels every created AFK slice agent-ready. HITL slices
     stay unlabelled.

Run from the app repo; the spec must be inside it. Needs Python 3.11+, git,
and gh authenticated for the repo (gh auth status).

What it reads (from the app root: the directory holding docs/features/, the repo root or a package)
  docs/features/<slug>/decisions.md   entries starting **D<n>.**
  docs/features/<slug>/prd.md         stories numbered at line start: "3. As a ..."
  stubs/<slug>/**/*.json              stub ids: <slug>/<path without .json>
  docs/features/<slug>/tests.md       design test journeys: sections starting "## T<n>."

Checks before anything is written
  Field types; unique keys; known decision and story numbers; each stub and
  design test exists; every stub and design test of the feature is owned by
  exactly one slice, counting the feature's other slices*.toml specs; local
  blockers exist, no self or cyclic dependency; '#123' blockers are readable; no bare @mentions
  outside backticks.

Title: [<slug> Slice <key>] <title>. The body's sections are script-owned.

TOML spec (docs/features/<slug>/slices.toml; a reopened feature adds slices-2.toml)

```toml
slug = "003-invoice-line-totals"

[[slice]]
key = 1                      # unique positive int; stable across reruns
title = "Save invoice lines" # short, no prefix
type = "AFK"                 # AFK, or HITL plus hitl_reason = "why a human is needed"
blocked_by = []              # local keys (ints) and/or existing issues ("#123")
decisions = [1, 4]           # D numbers from decisions.md, copied verbatim
stories = [1]                # US numbers from prd.md, copied verbatim
what = "End-to-end behavior of this slice, not a layer list."
before = "What the user sees and does right before."
after = "Where the journey continues afterwards."
stubs = ["003-invoice-line-totals/add-invoice-line"]
design_tests = [1]           # T numbers from tests.md; their journeys are copied verbatim
acceptance = ["Each criterion names the test that proves it."]
mocks = "Each external boundary and its fake, or None."
prior = ["Pattern — `path/to/file.ts` — what to mirror."]
```
"""


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, epilog=HELP, formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("spec", type=Path, help="the feature's slices TOML")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--create", action="store_true", help="create the issues, unlabelled")
    mode.add_argument("--label-ready", action="store_true", help="label created AFK issues agent-ready")
    parser.add_argument("--out", type=Path, help="where rendered bodies go (default: <tmp>/slices-<slug>)")
    args = parser.parse_args()
    chosen = "create" if args.create else "label-ready" if args.label_ready else "preview"
    try:
        execute(args.spec, chosen, args.out)
    except (OSError, ValueError, tomllib.TOMLDecodeError, subprocess.CalledProcessError) as error:
        message = error.stderr.strip() if isinstance(error, subprocess.CalledProcessError) else str(error)
        print(f"error: {message or str(error)}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
