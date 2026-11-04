"""Linux-only process tests; fake Pi children, no model calls."""
import json
import os
from pathlib import Path
import select
import signal
import subprocess
import sys
import tempfile
import time
import unittest

SUPERVISOR = Path(__file__).resolve().parent.parent / '.pi/extensions/ralph-subagents/supervisor.py'


def alive(pid):
    try:
        return Path(f'/proc/{pid}/stat').read_text().split(') ', 1)[1][0] != 'Z'
    except FileNotFoundError:
        return False


def wait_for(predicate, timeout=8):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if predicate():
            return True
        time.sleep(0.02)
    return False


@unittest.skipUnless(sys.platform == 'linux', 'Pi process supervision uses Linux prctl in the dev container')
class SupervisorTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.result = self.root / 'result.json'

    def launch(self, code):
        proc = subprocess.Popen([sys.executable, str(SUPERVISOR), '--result', str(self.result),
                                 '--cwd', str(self.root), '--', sys.executable, '-c', code],
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        def cleanup():
            if proc.poll() is None:
                proc.terminate()
                try: proc.wait(timeout=8)
                except subprocess.TimeoutExpired: proc.kill(); proc.wait()
            for stream in (proc.stdin, proc.stdout, proc.stderr):
                if stream: stream.close()
        self.addCleanup(cleanup)
        return proc

    def test_completed_and_failed_exit_statuses_are_recorded(self):
        for code in (0, 7):
            proc = self.launch(f'import sys; print(sys.stdin.read()); sys.exit({code})')
            stdout, _ = proc.communicate(b'task text', timeout=5)
            self.assertEqual(proc.returncode, code)
            self.assertIn(b'task text', stdout)
            result = json.loads(self.result.read_text())
            self.assertEqual(result['status'], 'completed' if code == 0 else 'failed')
            self.assertEqual(result['exitCode'], code)

    def test_output_is_streamed_before_the_child_exits(self):
        proc = self.launch('import time; print("early event", flush=True); time.sleep(2)')
        proc.stdin.close()
        ready, _, _ = select.select([proc.stdout], [], [], 1)
        self.assertTrue(ready, 'Buffered forwarding hid the child output until exit')
        self.assertEqual(proc.stdout.readline().strip(), b'early event')
        self.assertIsNone(proc.poll())

    def descendants(self):
        ready = self.root / 'descendant.pid'
        code = ("import subprocess,sys,time; "
                "p=subprocess.Popen([sys.executable,'-c',"
                f"\"import os,signal,time; signal.signal(signal.SIGTERM,signal.SIG_IGN); open({str(ready)!r},'w').write(str(os.getpid())); time.sleep(60)\"]); "
                "time.sleep(60)")
        return ready, code

    def test_termination_kills_descendants_even_if_the_group_leader_exits_first(self):
        ready, code = self.descendants()
        proc = self.launch(code)
        self.assertTrue(wait_for(ready.exists))
        pid = int(ready.read_text())
        self.addCleanup(lambda: os.kill(pid, signal.SIGKILL) if alive(pid) else None)
        proc.terminate()
        proc.wait(timeout=8)
        self.assertFalse(alive(pid), 'A TERM-ignoring grandchild survived the supervisor')
        self.assertEqual(json.loads(self.result.read_text())['status'], 'aborted')

    def test_parent_sigkill_triggers_supervisor_cleanup(self):
        ready, code = self.descendants()
        args = [sys.executable, str(SUPERVISOR), '--result', str(self.result), '--cwd', str(self.root),
                '--', sys.executable, '-c', code]
        wrapper = subprocess.Popen([sys.executable, '-c',
                                    f'import subprocess; p=subprocess.Popen({args!r}, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); p.wait()'])
        self.addCleanup(lambda: wrapper.kill() if wrapper.poll() is None else None)
        self.assertTrue(wait_for(ready.exists))
        pid = int(ready.read_text())
        self.addCleanup(lambda: os.kill(pid, signal.SIGKILL) if alive(pid) else None)
        wrapper.kill()
        wrapper.wait(timeout=3)
        self.assertTrue(wait_for(self.result.exists))
        self.assertFalse(alive(pid), 'A grandchild survived the parent Pi SIGKILL')
        self.assertEqual(json.loads(self.result.read_text())['status'], 'aborted')


if __name__ == '__main__':
    unittest.main()
