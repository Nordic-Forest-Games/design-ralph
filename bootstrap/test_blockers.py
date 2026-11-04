"""The blocker parser can be sourced and called without running the picker."""

import subprocess
import unittest
from pathlib import Path


PARSER = Path(__file__).resolve().with_name("ralph-blockers.sh")


class BlockersTest(unittest.TestCase):
    def test_extract_blockers_from_issue_body(self):
        vectors = [
            (
                "prose before heading (#231 regression)",
                "This fixes the regression in #231.\n\n## Blocked by\n#230\n",
                [230],
            ),
            (
                "adjacent blocker headings",
                "## Blocked by\n#230\n## Blocked by\n#229\n",
                [229, 230],
            ),
            (
                "paragraph ends at blank line",
                "Blocked by #12\nand #13.\n\nUnrelated reference #99.\n",
                [12, 13],
            ),
            (
                "blank line directly under heading",
                "### Blocked by\n\n- #5\n- #6\n",
                [5, 6],
            ),
            (
                "no blockers",
                "## Summary\nRelated to #99, but no blockers.\n",
                [],
            ),
            (
                "prose and section both contribute",
                "Blocked by #1.\n\n## Blocked by\n#2\n",
                [1, 2],
            ),
            (
                "duplicates removed and numbers sorted",
                "## Blocked by\n#13, #2, #13, #12, #2\n",
                [2, 12, 13],
            ),
        ]
        for name, body, expected in vectors:
            with self.subTest(name=name):
                result = subprocess.run(
                    [
                        "bash", "-c",
                        'set -euo pipefail\nsource "$1"\nextract_blockers "$2"',
                        "test-blockers", str(PARSER), body,
                    ],
                    capture_output=True,
                    text=True,
                    check=False,
                )
                self.assertEqual(
                    result.returncode,
                    0,
                    "Sourcing bootstrap/ralph-blockers.sh and calling extract_blockers failed.\n"
                    f"stdout: {result.stdout!r}\nstderr: {result.stderr!r}",
                )
                self.assertEqual(
                    [int(number) for number in result.stdout.split()],
                    expected,
                )


if __name__ == "__main__":
    unittest.main()
