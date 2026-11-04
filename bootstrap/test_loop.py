"""Black-box coverage for the imported claim/resume/block/gate/driver contracts."""
import json
import unittest

from test_support import Repo, issue


class PickerTest(unittest.TestCase):
    def test_new_slice_titles_are_claimed_with_feature_and_no_github_prd(self):
        repo = Repo(self)
        result = repo.script('ralph-loop-pick')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('STATUS=found\nISSUE=1\nPRD=\nFEATURE=chat', result.stdout)
        self.assertIn({'name': 'claimed-ralph-1'}, repo.issues()[0]['labels'])

    def test_priority_and_open_hitl_blockers(self):
        repo = Repo(self, [issue(1, body='## Blocked by\n#9\n'),
                           issue(2, labels=('agent-ready', 'ralph-priority-2')),
                           issue(3, labels=('agent-ready', 'ralph-priority-1')),
                           issue(9, labels=())])
        result = repo.script('ralph-loop-pick')
        self.assertIn('ISSUE=3', result.stdout)

    def test_busy_feature_is_deprioritized_even_with_file_based_prd(self):
        repo = Repo(self, [issue(1, '[chat Slice 1] busy', ('claimed-ralph-2',)),
                           issue(2, '[chat Slice 2] avoid collision'),
                           issue(3, '[projects Slice 1] independent')])
        self.assertIn('ISSUE=3', repo.script('ralph-loop-pick').stdout)

    def test_resume_preserves_dirty_work_and_discards_wrong_plan(self):
        repo = Repo(self, [issue(labels=('claimed-ralph-1',))])
        repo.write('bootstrap/.plan.md', 'Issue: #99\nWrong plan')
        repo.write('new-work.txt', 'half a step')
        result = repo.script('ralph-loop-pick')
        self.assertIn('ISSUE=1', result.stdout)
        self.assertFalse((repo.root / 'bootstrap/.plan.md').exists())
        self.assertEqual((repo.root / 'new-work.txt').read_text(), 'half a step')

    def test_fresh_pick_refuses_untracked_work_and_foreign_local_commits(self):
        repo = Repo(self)
        repo.write('leftover.txt', 'do not ship me')
        self.assertIn('STATUS=unknown', repo.script('ralph-loop-pick').stdout)
        repo.git('add', 'leftover.txt')
        repo.git('commit', '-qm', 'unclaimed work')
        self.assertIn('not on origin/main', repo.script('ralph-loop-pick').stdout)
        self.assertNotIn({'name': 'claimed-ralph-1'}, repo.issues()[0]['labels'])

    def test_wait_and_done_and_auth_failure_do_not_spawn_work(self):
        repo = Repo(self, [issue(labels=('claimed-ralph-2',))])
        self.assertIn('STATUS=wait', repo.script('ralph-loop-pick').stdout)
        repo.state.write_text('[]')
        self.assertIn('STATUS=done', repo.script('ralph-loop-pick').stdout)
        self.assertIn('STATUS=unknown', repo.script('ralph-loop-pick', env={'GH_FAIL_LIST': '1'}).stdout)

    def test_claim_race_loser_releases_only_its_own_label(self):
        repo = Repo(self)
        result = repo.script('ralph-loop-pick', env={'GH_COMPETING_ID': '0'})
        self.assertNotIn('STATUS=found', result.stdout)
        self.assertNotIn({'name': 'claimed-ralph-1'}, repo.issues()[0]['labels'])
        self.assertIn({'name': 'claimed-ralph-0'}, repo.issues()[0]['labels'])

    def test_legacy_github_prd_titles_still_work(self):
        repo = Repo(self, [issue(1, '[#42 Slice 1] legacy'), issue(42, '[PRD] Parent')])
        self.assertIn('PRD=42', repo.script('ralph-loop-pick').stdout)


class CompletionTest(unittest.TestCase):
    def setUp(self):
        self.repo = Repo(self, [issue(labels=('agent-ready', 'claimed-ralph-1'))])
        result = self.repo.integrity('start', '1')
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_squash_rebase_gate_push_close_and_release(self):
        repo = self.repo
        repo.commit('a.txt', 'one', 'test: first step (#1)')
        repo.commit('a.txt', 'two', 'feat: finish behavior (#1)')
        repo.write('bootstrap/.plan.md', 'Issue: #1\n- [x] done')
        result = repo.script('ralph-loop-done', '--issueDone', '1')
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(repo.git('rev-list', '--count', f'{repo.base}..origin/main'), '1')
        self.assertEqual(repo.issues()[0]['state'], 'CLOSED')
        self.assertNotIn({'name': 'claimed-ralph-1'}, repo.issues()[0]['labels'])
        self.assertIn('Archived Ralph plan', repo.issues()[0]['comments'][0]['body'])
        self.assertFalse((repo.root / 'bootstrap/.design-tests.json').exists())

    def test_failed_gate_does_not_push_or_close(self):
        repo = self.repo
        repo.commit('a.txt', 'one')
        result = repo.script('ralph-loop-done', '--issueDone', '1', env={'RALPH_GATE_CMD': 'exit 7'})
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(repo.git('rev-parse', 'origin/main'), repo.base)
        self.assertEqual(repo.issues()[0]['state'], 'OPEN')

    def test_foreign_commit_and_no_work_are_rejected(self):
        repo = self.repo
        self.assertNotEqual(repo.script('ralph-loop-done', '--issueDone', '1').returncode, 0)
        repo.commit('other.txt', 'not this slice', 'feat: other work (#2)')
        repo.commit('a.txt', 'one')
        self.assertIn('only this slice', repo.script('ralph-loop-done', '--issueDone', '1').stderr)
        self.assertEqual(repo.git('rev-parse', 'origin/main'), repo.base)

    def test_rebases_and_gates_the_tree_with_a_sibling_change(self):
        repo = self.repo
        sibling = repo.temp / 'sibling'
        repo.run('git', 'clone', '-q', str(repo.remote), str(sibling), check=True)
        repo.run('git', '-C', str(sibling), 'config', 'user.name', 'Sibling', check=True)
        repo.run('git', '-C', str(sibling), 'config', 'user.email', 'sibling@example.invalid', check=True)
        (sibling / 'sibling.txt').write_text('other slice')
        repo.run('git', '-C', str(sibling), 'add', '.', check=True)
        repo.run('git', '-C', str(sibling), 'commit', '-qm', 'feat: sibling (#2)', check=True)
        repo.run('git', '-C', str(sibling), 'push', '-q', check=True)
        repo.commit('a.txt', 'one')
        result = repo.script('ralph-loop-done', '--issueDone', '1', env={'RALPH_GATE_CMD': 'test -f sibling.txt && test -f a.txt'})
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertTrue((repo.root / 'sibling.txt').exists())

    def test_blocked_work_is_stashed_parked_and_unclaimed(self):
        repo = self.repo
        repo.commit('a.txt', 'committed step')
        repo.write('a.txt', 'uncommitted step')
        repo.write('bootstrap/.plan.md', 'Issue: #1\nblocked')
        result = repo.script('ralph-loop-blocked', '1', 'Need a product decision')
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(repo.git('rev-parse', 'HEAD'), repo.base)
        self.assertIn('blocked on #1', repo.git('stash', 'list'))
        self.assertIn('ralph/blocked-1-', repo.git('branch', '-a'))
        self.assertEqual(repo.issues()[0]['labels'], [{'name': 'needs-human'}])
        self.assertFalse((repo.root / 'bootstrap/.design-tests.json').exists())

    def test_log_plumbing_never_pushes_dirty_or_unpushed_slice_work(self):
        repo = self.repo
        repo.commit('a.txt', 'ungated')
        repo.write('a.txt', 'dirty')
        result = repo.run('bash', '-c', 'source bootstrap/ralph-loop-log.sh; ralph_flow_event note \'{"text":"test"}\'; ralph_flow_push')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(repo.git('show', 'origin/main:bootstrap/logs/flow-1.jsonl').count('"phase":"note"'), 1)
        self.assertNotEqual(repo.run('git', 'show', 'origin/main:a.txt').returncode, 0)
        self.assertEqual((repo.root / 'a.txt').read_text(), 'dirty')


class FetchAndDriverTest(unittest.TestCase):
    def test_fetch_prints_file_contract_and_every_comment(self):
        repo = Repo(self, [issue(body='slice body')])
        for name in ('prd', 'decisions', 'tests'):
            repo.write(f'docs/features/chat/{name}.md', f'{name} content')
        issues = repo.issues()
        issues[0]['comments'] = [{'author': {'login': 'human'}, 'createdAt': 'now', 'body': 'human answer'}]
        repo.state.write_text(json.dumps(issues))
        result = repo.script('ralph-fetch-issue', '1')
        self.assertEqual(result.returncode, 0, result.stderr)
        for expected in ('slice body', 'human answer', 'prd content', 'decisions content', 'tests content'):
            self.assertIn(expected, result.stdout)
        (repo.root / 'docs/features/chat/prd.md').unlink()
        self.assertNotEqual(repo.script('ralph-fetch-issue', '1').returncode, 0)

    def test_each_engine_launches_one_simulated_slice_and_stops_at_empty_queue(self):
        for engine in ('pi', 'claude'):
            with self.subTest(engine=engine):
                repo = Repo(self)
                repo.executable(engine, '''#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" > "$GH_STATE.engine"
printf 'built\\n' > feature.txt
git add feature.txt
git commit -qm "feat: simulated engine slice (#$RALPH_ISSUE)"
./bootstrap/ralph-loop-done.sh --issueDone "$RALPH_ISSUE"
''')
                result = repo.script('ralph-loop', env={'RALPH_ENGINE': engine, 'RALPH_PAUSE_SECONDS': '0'}, timeout=30)
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                self.assertIn('queue empty', result.stdout)
                self.assertEqual(repo.issues()[0]['state'], 'CLOSED')
                args = (repo.temp / 'issues.json.engine').read_text()
                self.assertIn('--approve' if engine == 'pi' else '--dangerously-skip-permissions', args)
                self.assertIn('/ralph-tdd 1', args)
                log = repo.git('show', 'origin/main:bootstrap/logs/flow-1.jsonl')
                events = [json.loads(line) for line in log.splitlines()]
                self.assertTrue(any(e['phase'] == 'iteration' and e['engine'] == engine for e in events))


if __name__ == '__main__':
    unittest.main()
