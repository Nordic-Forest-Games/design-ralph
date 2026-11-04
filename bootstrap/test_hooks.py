import json
from pathlib import Path
import time
import unittest

from test_support import Repo, SOURCE


class SeamAndKillTest(unittest.TestCase):
    def setUp(self):
        self.repo = repo = Repo(self)
        self.env = {'CLAUDE_PROJECT_DIR': str(repo.root), 'RALPH_ITER': '1', 'RALPH_ITER_DEADLINE': '1',
                    'RALPH_ITER_START': '2026-01-01T00:00:00Z'}
        self.log = repo.root / 'bootstrap/.flow-1.jsonl'
        self.marker = repo.root / 'bootstrap/.seam-kill'
        self.log.write_text(json.dumps({'ts': '2026-01-01T00:00:00Z', 'phase': 'picker'}) + '\n')

    def seam(self, event='PreToolUse', tool='Agent', command=''):
        return self.repo.run('bash', str(SOURCE / '.claude/hooks/ralph-seam-kill.sh'), env=self.env,
                             input=json.dumps({'hook_event_name': event, 'tool_name': tool, 'tool_input': {'command': command}}))

    def test_clean_dispatch_and_commit_are_safe_seams(self):
        self.assertEqual(self.seam().returncode, 0)
        self.assertTrue(self.marker.exists())
        self.marker.unlink()
        self.assertEqual(self.seam('PostToolUse', 'Bash', 'git commit -m step').returncode, 0)
        self.assertTrue(self.marker.exists())

    def test_live_worker_dirty_tree_future_deadline_and_noncommit_are_not_seams(self):
        with self.log.open('a') as out:
            out.write(json.dumps({'ts': '2026-01-01T00:00:01Z', 'phase': 'subagent_start', 'agent_id': 'live'}) + '\n')
        self.seam()
        self.assertFalse(self.marker.exists())
        with self.log.open('a') as out:
            out.write(json.dumps({'ts': '2026-01-01T00:00:02Z', 'phase': 'subagent_stop', 'agent_id': 'live'}) + '\n')
        self.repo.write('bootstrap/PROMPT.md', 'dirty step')
        self.seam()
        self.assertFalse(self.marker.exists())
        self.repo.git('restore', 'bootstrap/PROMPT.md')
        self.seam('PostToolUse', 'Bash', 'git status')
        self.assertFalse(self.marker.exists())
        self.env['RALPH_ITER_DEADLINE'] = str(int(time.time()) + 600)
        self.seam()
        self.assertFalse(self.marker.exists())

    def test_missing_flow_log_is_not_evidence_of_no_live_workers(self):
        self.log.unlink()
        self.seam()
        self.assertFalse(self.marker.exists())

    def test_kill_target_is_the_top_token_owner_not_the_interactive_parent(self):
        command = ('printf "OWNER=%s\\n" "$$"; '
                   'bash -c \'source bootstrap/ralph-loop-kill-self.sh; ralph_kill_target\'; :')
        result = self.repo.run('bash', '-c', command, env={'RALPH_ITER_TOKEN': 'isolated-test-token'})
        owner, target = result.stdout.splitlines()
        self.assertEqual(owner.removeprefix('OWNER='), target)
        outside = self.repo.run('bash', '-c', 'source bootstrap/ralph-loop-kill-self.sh; ralph_kill_target')
        self.assertEqual(outside.stdout, '')

    def test_subagent_flow_is_inert_interactively_and_additive_in_loop(self):
        hook = str(SOURCE / '.claude/hooks/ralph-subagent-flow.sh')
        self.log.unlink()
        payload = json.dumps({'hook_event_name': 'SubagentStart', 'agent_id': 'child', 'agent_type': 'worker'})
        self.repo.run('bash', hook, env={'CLAUDE_PROJECT_DIR': str(self.repo.root)}, input=payload)
        self.assertFalse(self.log.exists())
        self.repo.run('bash', hook, env={**self.env, 'RALPH_FEATURE': 'chat', 'RALPH_ENGINE': 'pi'}, input=payload)
        event = json.loads(self.log.read_text())
        self.assertEqual((event['phase'], event['agent_id'], event['feature'], event['engine']), ('subagent_start', 'child', 'chat', 'pi'))


class GateSelectionTest(unittest.TestCase):
    def test_manifest_without_gate_fails_and_workspace_gate_delegates_to_pnpm(self):
        repo = Repo(self)
        repo.write('package.json', '{"scripts": {}}')
        result = repo.script('gate', env={'RALPH_GATE_CMD': ''})
        self.assertNotEqual(result.returncode, 0)
        repo.write('package.json', '{"scripts": {"gate": "the-real-workspace-gate"}}')
        repo.executable('pnpm', '#!/bin/sh\nprintf "pnpm:%s\\n" "$1"\n')
        self.assertIn('pnpm:gate', repo.script('gate', env={'RALPH_GATE_CMD': ''}).stdout)

    def test_no_manifest_uses_foundations_and_explicit_override_wins(self):
        repo = Repo(self)
        repo.write('bootstrap/check.sh', '#!/bin/sh\necho foundations\n')
        self.assertIn('foundations', repo.script('gate', env={'RALPH_GATE_CMD': ''}).stdout)
        self.assertIn('override', repo.script('gate', env={'RALPH_GATE_CMD': 'echo override'}).stdout)

    def test_zero_or_invalid_deadline_and_unknown_engine_fail_before_picking(self):
        repo = Repo(self)
        for env in ({'RALPH_SOFT_DEADLINE': '0'}, {'RALPH_SOFT_DEADLINE': 'bad'}, {'RALPH_ENGINE': 'other'}):
            self.assertEqual(repo.script('ralph-loop', env=env).returncode, 2)
        self.assertFalse(repo.calls.exists())


if __name__ == '__main__':
    unittest.main()
