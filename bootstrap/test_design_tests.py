import unittest

from test_support import Repo


class DesignTestIntegrityTest(unittest.TestCase):
    def setUp(self):
        self.repo = repo = Repo(self)
        repo.write('docs/features/chat/tests.md', '## T1. Message survives reload\n\nArrange, Act, Assert.\n')
        repo.write('docs/features/chat/slices.toml', 'slug = "chat"\n[[slice]]\nkey = 1\ndesign_tests = [1]\nstubs = ["chat/get-messages"]\n')
        repo.write('docs/features/chat/slices.created.json', '{"1": 1}\n')
        repo.write('stubs/chat/get-messages.json', '{"success": []}\n')
        repo.git('add', '.')
        repo.git('commit', '-qm', 'feat: finished chat design')
        repo.git('push', '-q')
        result = repo.integrity('start', '1')
        self.assertEqual(result.returncode, 0, result.stderr)

    def red(self):
        self.repo.commit('tests/design/chat/T1-message.spec.ts', 'test the confirmed behavior', 'test(design): message (#1)')
        return self.repo.integrity('freeze', '1', 'chat', 'T1')

    def green(self):
        self.repo.git('rm', '-q', 'stubs/chat/get-messages.json')
        self.repo.git('commit', '-qm', 'feat: replace messages stub (#1)')

    def test_owned_test_must_be_frozen_and_owned_stub_removed(self):
        repo = self.repo
        self.assertIn('no frozen RED test', repo.integrity('check', '1').stderr)
        result = self.red()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('Owned stub remains', repo.integrity('check', '1').stderr)
        self.green()
        self.assertEqual(repo.integrity('check', '1').returncode, 0)

    def test_specs_and_frozen_tests_cannot_be_changed_through_shell_either(self):
        repo = self.repo
        self.assertEqual(self.red().returncode, 0)
        self.green()
        repo.write('tests/design/chat/T1-message.spec.ts', 'weakened test')
        self.assertIn('Locked contract/test changed', repo.integrity('check', '1').stderr)
        self.assertNotEqual(repo.integrity('freeze', '1', 'chat', 'T1').returncode, 0)
        repo.git('restore', 'tests/design/chat/T1-message.spec.ts')
        repo.write('docs/features/chat/tests.md', 'weakened spec')
        self.assertIn('Locked contract/test changed', repo.integrity('check', '1').stderr)

    def test_freeze_rejects_unowned_or_uncommitted_tests(self):
        repo = self.repo
        self.assertIn('does not own', repo.integrity('freeze', '1', 'chat', 'T2').stderr)
        repo.write('tests/design/chat/T1-message.spec.ts', 'not committed')
        self.assertNotEqual(repo.integrity('freeze', '1', 'chat', 'T1').returncode, 0)

    def test_extra_unpinned_tests_cannot_ride_along(self):
        repo = self.repo
        self.assertEqual(self.red().returncode, 0)
        self.green()
        repo.write('tests/design/chat/T2-unowned.spec.ts', 'unowned')
        self.assertIn('not pinned by RED', repo.integrity('check', '1').stderr)

    def test_new_contracts_cannot_be_added_by_the_loop(self):
        repo = self.repo
        self.assertEqual(self.red().returncode, 0)
        self.green()
        for path in ('docs/features/invented/tests.md', 'docs/features/chat/slices-2.toml'):
            repo.write(path, 'written by the loop, not a chat')
            self.assertIn('not from a finished chat', repo.integrity('check', '1').stderr)
            (repo.root / path).unlink()
        self.assertEqual(repo.integrity('check', '1').returncode, 0)

    def test_resume_cannot_repin_contracts_or_switch_issue(self):
        repo = self.repo
        baseline = (repo.root / 'bootstrap/.design-tests.json').read_text()
        repo.write('docs/features/chat/tests.md', 'changed after first iteration')
        self.assertEqual(repo.integrity('start', '1').returncode, 0)
        self.assertEqual((repo.root / 'bootstrap/.design-tests.json').read_text(), baseline)
        self.assertNotEqual(repo.integrity('start', '2').returncode, 0)
        self.assertNotEqual(repo.integrity('check', '1').returncode, 0)

    def test_hook_is_inert_interactively_but_blocks_specs_manifests_and_frozen_tests_in_loop(self):
        repo = self.repo
        self.assertEqual(self.red().returncode, 0)
        env = {'RALPH_ITER': '1', 'RALPH_ISSUE': '1'}
        for path in ('docs/features/chat/tests.md', 'docs/features/chat/slices.toml', 'tests/design/chat/T1-message.spec.ts'):
            self.assertEqual(repo.integrity('guard', path).returncode, 0)
            self.assertEqual(repo.integrity('guard', path, env=env).returncode, 2)
        self.assertEqual(repo.integrity('guard', 'src/chat/data.ts', env=env).returncode, 0)

    def test_changed_frozen_test_cannot_pass_done_even_when_project_gate_passes(self):
        repo = self.repo
        self.assertEqual(self.red().returncode, 0)
        self.green()
        repo.commit('tests/design/chat/T1-message.spec.ts', 'tampered', 'test: weaken test (#1)')
        base = repo.git('rev-parse', 'origin/main')
        result = repo.script('ralph-loop-done', '--issueDone', '1')
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(repo.git('rev-parse', 'origin/main'), base)
        self.assertEqual(repo.issues()[0]['state'], 'OPEN')


if __name__ == '__main__':
    unittest.main()
