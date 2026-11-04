"""Black-box tests for the slice CLI. GitHub is a stub executable on PATH; the feature is a temp git repo."""

import json
import os
from pathlib import Path
import subprocess
import tempfile
import textwrap
import unittest

CLI = Path(__file__).resolve().with_name("create-slices.py")
SLUG = "003-invoice-line-totals"

GH_STUB = textwrap.dedent("""\
    #!/usr/bin/env python3
    import json, os, sys
    args = sys.argv[1:]
    with open(os.environ["GH_STUB_CALLS"], "a", encoding="utf-8") as calls:
        calls.write(json.dumps(args) + "\\n")
    if args[:2] == ["issue", "create"]:
        count = int(os.environ.get("GH_STUB_FIRST", "7001"))
        log = [json.loads(line) for line in open(os.environ["GH_STUB_CALLS"], encoding="utf-8")]
        number = count - 1 + sum(call[:2] == ["issue", "create"] for call in log)
        body = open(args[args.index("--body-file") + 1], encoding="utf-8").read()
        with open(os.environ["GH_STUB_BODIES"], "a", encoding="utf-8") as bodies:
            bodies.write(json.dumps({"number": number, "title": args[args.index("--title") + 1], "body": body}) + "\\n")
        print(f"https://github.com/example/app/issues/{number}")
    elif args[:2] in (["issue", "edit"], ["issue", "view"]):
        print(json.dumps({"number": int(args[2])}))
    else:
        print("unsupported: " + repr(args), file=sys.stderr)
        sys.exit(1)
    """)

DECISIONS = textwrap.dedent("""\
    Start: abc1234

    **D1.** Q: Where is the total shown? → A: Under the last line. → Why: Totals read down the column.

    **D2.** _(agent)_ Q: Rounding? → A: Each line to 2 decimals,
    then sum. → Why: Matches the bookkeeping export.

    ## Backend

    **D3.** Q: Negative amounts? → A: Refused with "Amount can't be negative". → Why: Credits are a separate document.
    """)

PRD = textwrap.dedent("""\
    ## User Stories

    1. As a freelancer, I want to add invoice lines so that I can bill my work.
    2. As a freelancer, I want to see the total so that I know what I'm billing.

    ## Out of Scope
    """)

TESTS = textwrap.dedent("""\
    # Design tests: 003-invoice-line-totals

    ## T1. Lines add up into the total (D1, D2)

    **Arrange:** Invoice 1042 has no lines.
    **Act:** On `/invoices/1042`, add "Design" 1500 and "Hosting" 200.
    **Assert:** "Total" shows "1 700,00 kr".

    ## T2. A negative amount is refused (D3)

    **Arrange:** Invoice 1042 has no lines.
    **Act:** Add "Refund" -200.
    **Assert:** "Enter an amount of 0 or more" shows, and no line is added.
    """)


def slice_spec(key: int, **overrides: object) -> dict[str, object]:
    base: dict[str, object] = {
        "key": key, "title": f"Slice number {key}", "type": "AFK", "blocked_by": [],
        "decisions": [1], "stories": [1], "what": "Do the thing end to end.",
        "before": "The user is on the invoice.", "after": "The user sees the result.",
        "stubs": [], "design_tests": [], "acceptance": ["It works, proven by the design test."],
        "mocks": "None", "prior": ["Pattern — `src/a.ts` — mirror it."],
    }
    base.update(overrides)
    return base


def to_toml(slug: str, slices: list[dict[str, object]]) -> str:
    lines = [f'slug = "{slug}"', ""]
    for item in slices:
        lines.append("[[slice]]")
        lines.extend(f"{key} = {json.dumps(value, ensure_ascii=False)}" for key, value in item.items())
        lines.append("")
    return "\n".join(lines)


def default_slices() -> list[dict[str, object]]:
    return [
        slice_spec(1, stubs=[f"{SLUG}/get-totals"],
                   design_tests=[1],
                   decisions=[1, 2], stories=[2]),
        slice_spec(2, blocked_by=[1], stubs=[f"{SLUG}/add-line"],
                   design_tests=[2], decisions=[3]),
        slice_spec(3, blocked_by=[1], type="HITL", hitl_reason="A human checks the PDF export."),
    ]


class CreateSlicesTest(unittest.TestCase):
    def setUp(self) -> None:
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name) / "app"
        self.feature = self.root / "docs" / "features" / SLUG
        self.feature.mkdir(parents=True)
        subprocess.run(["git", "init", "-q", str(self.root)], check=True)
        (self.feature / "decisions.md").write_text(DECISIONS, encoding="utf-8")
        (self.feature / "prd.md").write_text(PRD, encoding="utf-8")
        stubs = self.root / "stubs" / SLUG
        stubs.mkdir(parents=True)
        for name in ("get-totals", "add-line"):
            (stubs / f"{name}.json").write_text('{"success": {}}', encoding="utf-8")
        (self.feature / "tests.md").write_text(TESTS, encoding="utf-8")

        self.bin = Path(temporary.name) / "bin"
        self.bin.mkdir()
        gh = self.bin / "gh"
        gh.write_text(GH_STUB, encoding="utf-8")
        gh.chmod(0o755)
        self.calls = Path(temporary.name) / "calls.jsonl"
        self.bodies = Path(temporary.name) / "bodies.jsonl"
        self.out = Path(temporary.name) / "out"
        self.spec = self.feature / "slices.toml"
        self.write_spec(default_slices())

    def write_spec(self, slices: list[dict[str, object]], slug: str = SLUG, name: str = "slices.toml") -> None:
        (self.feature / name).write_text(to_toml(slug, slices), encoding="utf-8")

    def run_cli(self, *args: str) -> subprocess.CompletedProcess[str]:
        env = {**os.environ, "PATH": f"{self.bin}{os.pathsep}{os.environ['PATH']}",
               "GH_STUB_CALLS": str(self.calls), "GH_STUB_BODIES": str(self.bodies)}
        return subprocess.run(
            ["python3", str(CLI), str(self.spec), *args],
            capture_output=True, text=True, encoding="utf-8", env=env, cwd=self.root.parent,
        )

    def gh_calls(self) -> list[list[str]]:
        if not self.calls.exists():
            return []
        return [json.loads(line) for line in self.calls.read_text(encoding="utf-8").splitlines()]

    def assert_error(self, result: subprocess.CompletedProcess[str], fragment: str) -> None:
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn(fragment, result.stderr)
        self.assertEqual(self.gh_calls(), [])

    # App inside a package

    def test_feature_in_a_package_reads_there_and_renders_repo_paths(self) -> None:
        package = self.root / "packages" / "ui"
        package.mkdir(parents=True)
        (self.root / "docs").rename(package / "docs")
        (self.root / "stubs").rename(package / "stubs")
        self.feature = package / "docs" / "features" / SLUG
        self.spec = self.feature / "slices.toml"
        result = self.run_cli("--out", str(self.out))
        self.assertEqual(result.returncode, 0, result.stderr)
        body = (self.out / "slice01.md").read_text(encoding="utf-8")
        self.assertIn(f"`packages/ui/docs/features/{SLUG}/prd.md`", body)
        self.assertIn(f"then delete `packages/ui/stubs/{SLUG}/get-totals.json`.", body)

    # Preview

    def test_preview_renders_each_slice_without_github(self) -> None:
        result = self.run_cli("--out", str(self.out))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.gh_calls(), [])
        body = (self.out / "slice01.md").read_text(encoding="utf-8")
        self.assertIn(f"`docs/features/{SLUG}/prd.md`", body)
        self.assertIn(f"- `{SLUG}/get-totals`: replace the body of the function that calls "
                      f"`stub('{SLUG}/get-totals')`, then delete `stubs/{SLUG}/get-totals.json`.", body)
        self.assertIn("### T1. Lines add up into the total (D1, D2)\n\n**Arrange:** Invoice 1042 has no lines.", body)
        self.assertIn('**Assert:** "Total" shows "1 700,00 kr".\n\nA TDD writer turns', body)
        self.assertNotIn("T2.", body)
        self.assertIn("**D2.** _(agent)_ Q: Rounding? → A: Each line to 2 decimals,\nthen sum.", body)
        self.assertIn('- **US2**: "As a freelancer, I want to see the total so that I know what I\'m billing."', body)
        self.assertIn("## Blocked by\nNone — can start immediately", body)
        second = (self.out / "slice02.md").read_text(encoding="utf-8")
        self.assertIn("## Blocked by\n- Blocked by #9001", second)
        self.assertIn("**D3.** Q: Negative amounts?", second)
        third = (self.out / "slice03.md").read_text(encoding="utf-8")
        self.assertIn("HITL — A human checks the PDF export.", third)
        self.assertIn("None: this slice replaces no stub.", third)
        self.assertIn("None: this slice owns no design test.", third)
        self.assertIn(f"[{SLUG} Slice 1] Slice number 1", result.stdout)
        self.assertIn("waves: 1: 1 | 2: 2, 3", result.stdout)
        self.assertIn("widest wave: 2, waves: 2", result.stdout)

    def test_preview_reads_external_blockers_from_github(self) -> None:
        slices = default_slices()
        slices[0]["blocked_by"] = ["#42"]
        self.write_spec(slices)
        result = self.run_cli("--out", str(self.out))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.gh_calls(), [["issue", "view", "42", "--json", "number"]])
        self.assertIn("- Blocked by #42", (self.out / "slice01.md").read_text(encoding="utf-8"))

    # Checks

    def test_rejects_unknown_decision(self) -> None:
        slices = default_slices()
        slices[0]["decisions"] = [9]
        self.write_spec(slices)
        self.assert_error(self.run_cli(), "slice 1: decisions references unknown number 9")

    def test_rejects_unknown_stub(self) -> None:
        slices = default_slices()
        slices[0]["stubs"] = [f"{SLUG}/get-totals", f"{SLUG}/nope"]
        self.write_spec(slices)
        self.assert_error(self.run_cli(), f"stubs/{SLUG}/nope.json")

    def test_rejects_unknown_design_test(self) -> None:
        slices = default_slices()
        slices[0]["design_tests"] = [1, 9]
        self.write_spec(slices)
        self.assert_error(self.run_cli(), f"design test T9 not found in docs/features/{SLUG}/tests.md")

    def test_rejects_unowned_stub_and_test(self) -> None:
        slices = default_slices()
        slices[1]["stubs"] = []
        self.write_spec(slices)
        self.assert_error(self.run_cli(), f"stubs owned by no slice: '{SLUG}/add-line'")
        slices = default_slices()
        slices[1]["design_tests"] = []
        self.write_spec(slices)
        self.assert_error(self.run_cli(), "design tests owned by no slice: T2")

    def test_rejects_a_design_test_owned_twice(self) -> None:
        slices = default_slices()
        slices[2]["design_tests"] = [2]
        self.write_spec(slices)
        self.assert_error(self.run_cli(), "design test T2 is also owned by slice 2")

    def test_counts_ownership_in_the_features_other_specs(self) -> None:
        slices = default_slices()
        self.write_spec([slices[0]], name="slices.toml")
        slices[1]["blocked_by"] = []
        self.write_spec([slices[1]], name="slices-2.toml")
        self.spec = self.feature / "slices-2.toml"
        result = self.run_cli("--out", str(self.out))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.write_spec([slices[0], slice_spec(2, stubs=[f"{SLUG}/add-line"],
                                               design_tests=[slices[0]["design_tests"][0]])],
                        name="slices-2.toml")
        self.assert_error(self.run_cli(), "is also owned by slices.toml slice 1")

    def test_rejects_dependency_cycle(self) -> None:
        slices = default_slices()
        slices[0]["blocked_by"] = [2]
        self.write_spec(slices)
        self.assert_error(self.run_cli(), "blocked_by dependency cycle: slice 1 -> slice 2 -> slice 1")

    def test_rejects_bad_fields(self) -> None:
        cases = [
            ({"type": "HITL"}, "slice 1: hitl_reason must be a nonempty string"),
            ({"what": "Ping @someone"}, "bare GitHub mention @someone"),
            ({"acceptance": []}, "slice 1: acceptance must be a nonempty list"),
            ({"stubs": "x"}, "slice 1: stubs must be a list"),
            ({"decisions": ["1"]}, "slice 1: decisions has an invalid list element"),
            ({"design_tests": ["T1"]}, "slice 1: design_tests has an invalid list element"),
        ]
        for override, fragment in cases:
            with self.subTest(fragment=fragment):
                slices = default_slices()
                slices[0].update(override)
                self.write_spec(slices)
                self.assert_error(self.run_cli(), fragment)

    def test_rejects_bad_slug_and_missing_prd(self) -> None:
        for slug in ("Invoice Line Totals", "invoice-line-totals", "3-invoice-line-totals", "003-invoice-totals"):
            with self.subTest(slug=slug):
                self.write_spec(default_slices(), slug=slug)
                self.assert_error(self.run_cli(), "slug must be")
        self.write_spec(default_slices())
        (self.feature / "prd.md").unlink()
        self.assert_error(self.run_cli(), f"docs/features/{SLUG}/prd.md not found")

    # Create and label

    def test_create_makes_unlabelled_issues_in_dependency_order(self) -> None:
        slices = default_slices()
        self.write_spec([slices[1], slices[2], slices[0]])
        result = self.run_cli("--create", "--out", str(self.out))
        self.assertEqual(result.returncode, 0, result.stderr)
        created = [json.loads(line) for line in self.bodies.read_text(encoding="utf-8").splitlines()]
        self.assertEqual([item["title"] for item in created], [
            f"[{SLUG} Slice 1] Slice number 1", f"[{SLUG} Slice 2] Slice number 2",
            f"[{SLUG} Slice 3] Slice number 3",
        ])
        self.assertIn("- Blocked by #7001", created[1]["body"])
        self.assertTrue(all("--label" not in call for call in self.gh_calls()))
        state = json.loads((self.feature / "slices.created.json").read_text(encoding="utf-8"))
        self.assertEqual(state, {"1": 7001, "2": 7002, "3": 7003})

        rerun = self.run_cli("--create", "--out", str(self.out))
        self.assertEqual(rerun.returncode, 0, rerun.stderr)
        self.assertEqual(sum(call[:2] == ["issue", "create"] for call in self.gh_calls()), 3)

    def test_label_ready_labels_only_afk_slices(self) -> None:
        early = self.run_cli("--label-ready")
        self.assert_error(early, "are not created yet")
        self.assertEqual(self.run_cli("--create", "--out", str(self.out)).returncode, 0)
        result = self.run_cli("--label-ready")
        self.assertEqual(result.returncode, 0, result.stderr)
        edits = [call for call in self.gh_calls() if call[:2] == ["issue", "edit"]]
        self.assertEqual(edits, [
            ["issue", "edit", "7001", "--add-label", "agent-ready"],
            ["issue", "edit", "7002", "--add-label", "agent-ready"],
        ])


if __name__ == "__main__":
    unittest.main()
