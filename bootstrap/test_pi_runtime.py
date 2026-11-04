"""Load the actual installed Pi runtime, with an empty agent home and no model request."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent.parent


@unittest.skipUnless(shutil.which('pi'), 'Install Pi to run the runtime discovery smoke test')
class PiRuntimeTest(unittest.TestCase):
    def test_all_claude_skills_and_commands_are_discovered_and_adapters_register(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'resources.json'
            env = {**os.environ, 'PI_CODING_AGENT_DIR': str(Path(directory) / 'home'),
                   'PI_SKIP_VERSION_CHECK': '1', 'PI_TELEMETRY': '0'}
            for name in ('RALPH_ITER', 'RALPH_PI_CHILD'):
                env.pop(name, None)
            result = subprocess.run(
                ['pi', '--offline', '--no-mcp', '--approve', '--mode', 'rpc', '--no-session',
                 '-e', str(ROOT / '.pi/tests/runtime-probe.ts'), '--bootstrap-probe-output', str(output)],
                cwd=ROOT, env=env, input='', text=True, capture_output=True, timeout=20)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertTrue(output.exists(), result.stdout + result.stderr)
            resources = json.loads(output.read_text())
            names = {re.search(r'^name:\s*(\S+)', path.read_text(), re.M)[1]
                     for path in (ROOT / '.claude/skills').glob('*/SKILL.md')}
            discovered = {item['name'].removeprefix('skill:') for item in resources['commands'] if item['source'] == 'skill'}
            self.assertEqual(discovered, names, 'A symlink alone does not prove Pi can parse the shared skill frontmatter')
            self.assertTrue({'skill', 'subagent'} <= set(resources['tools']))
            prompts = {item['name'] for item in resources['commands'] if item['source'] == 'prompt'}
            self.assertEqual(prompts, {path.stem for path in (ROOT / '.claude/commands').glob('*.md')})


if __name__ == '__main__':
    unittest.main()
