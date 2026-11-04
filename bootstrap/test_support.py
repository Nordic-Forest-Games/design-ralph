"""Isolated git/GitHub fixtures: never touch the real queue, origin or engine credentials."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import textwrap

SOURCE = Path(__file__).resolve().parent.parent
GH = textwrap.dedent('''\
    #!/usr/bin/env python3
    import json, os, subprocess, sys
    from pathlib import Path
    args = sys.argv[1:]
    path = Path(os.environ['GH_STATE'])
    data = json.loads(path.read_text())
    with open(os.environ['GH_CALLS'], 'a') as out:
        out.write(json.dumps(args) + '\\n')
    def persist(): path.write_text(json.dumps(data))
    def output(value):
        if '--json' in args:
            keys = args[args.index('--json') + 1].split(',')
            value = [{k: x.get(k) for k in keys} for x in value] if isinstance(value, list) else {k: value.get(k) for k in keys}
        rendered = json.dumps(value)
        flag = '--jq' if '--jq' in args else '-q' if '-q' in args else None
        if flag:
            result = subprocess.run(['jq', '-r', args[args.index(flag) + 1]], input=rendered, text=True, capture_output=True)
            sys.stdout.write(result.stdout)
            sys.exit(result.returncode)
        print(rendered)
    if args[:2] == ['auth', 'status'] or args[:2] == ['label', 'create']:
        sys.exit(0)
    if args[:2] == ['issue', 'list']:
        if os.environ.get('GH_FAIL_LIST'): sys.exit(1)
        wanted = args[args.index('--state') + 1].upper() if '--state' in args else 'OPEN'
        output([x for x in data if x['state'] == wanted])
        sys.exit(0)
    issue = next(x for x in data if x['number'] == int(args[2]))
    if args[:2] == ['issue', 'view']:
        output(issue)
    elif args[:2] == ['issue', 'edit']:
        for i, arg in enumerate(args):
            if arg == '--add-label' and not any(x['name'] == args[i+1] for x in issue['labels']):
                issue['labels'].append({'name': args[i+1]})
            elif arg == '--remove-label':
                issue['labels'] = [x for x in issue['labels'] if x['name'] != args[i+1]]
        if os.environ.get('GH_COMPETING_ID'):
            issue['labels'].append({'name': 'claimed-ralph-' + os.environ['GH_COMPETING_ID']})
        persist()
    elif args[:2] == ['issue', 'close']:
        issue['state'] = 'CLOSED'
        persist()
    elif args[:2] == ['issue', 'comment']:
        file = args[args.index('--body-file') + 1]
        body = sys.stdin.read() if file == '-' else Path(file).read_text()
        issue['comments'].append({'author': {'login': 'test'}, 'createdAt': '2026-01-01T00:00:00Z', 'body': body})
        persist()
    else:
        raise SystemExit('Unexpected gh call: ' + repr(args))
    ''')


def issue(number=1, title='[chat Slice 1] Build chat', labels=('agent-ready',), body=''):
    return {'number': number, 'title': title, 'labels': [{'name': x} for x in labels],
            'body': body, 'state': 'OPEN', 'comments': []}


class Repo:
    def __init__(self, testcase, issues=None):
        temporary = tempfile.TemporaryDirectory()
        testcase.addCleanup(temporary.cleanup)
        self.temp = Path(temporary.name)
        self.root = self.temp / 'app'
        self.root.mkdir()
        self.remote = self.temp / 'remote.git'
        self.bin = self.temp / 'bin'
        self.bin.mkdir()
        self.state = self.temp / 'issues.json'
        self.calls = self.temp / 'gh-calls.jsonl'
        self.state.write_text(json.dumps(issues or [issue()]))
        self.env = {**os.environ, 'PATH': f'{self.bin}{os.pathsep}{os.environ["PATH"]}',
                    'GH_STATE': str(self.state), 'GH_CALLS': str(self.calls),
                    'RALPH_LOOP_ID': '1', 'RALPH_ITER_TOKEN': '', 'RALPH_GATE_CMD': 'true',
                    'PYTHONDONTWRITEBYTECODE': '1', 'GIT_TERMINAL_PROMPT': '0'}
        for key in ('RALPH_ITER', 'RALPH_ISSUE', 'RALPH_ITER_DEADLINE', 'RALPH_ITER_START'):
            self.env.pop(key, None)
        self.executable('gh', GH)
        self.executable('sleep', '#!/bin/sh\nexit 0\n')
        shutil.copytree(SOURCE / 'bootstrap', self.root / 'bootstrap', ignore=shutil.ignore_patterns('.*', '__pycache__'))
        (self.root / '.gitignore').write_text('bootstrap/.*\n__pycache__/\n.pi/runtime/\n')
        self.run('git', 'init', '-q', '--bare', '--initial-branch=main', str(self.remote), check=True)
        self.run('git', 'init', '-q', '--initial-branch=main', check=True)
        self.git('config', 'user.email', 'loop-test@example.invalid')
        self.git('config', 'user.name', 'Loop Test')
        self.git('remote', 'add', 'origin', str(self.remote))
        self.git('add', '.')
        self.git('commit', '-qm', 'Initial fixture')
        self.git('push', '-qu', 'origin', 'main')
        self.base = self.git('rev-parse', 'HEAD')

    def executable(self, name, source):
        path = self.bin / name
        path.write_text(source)
        path.chmod(0o755)

    def run(self, *args, check=False, env=None, input=None, timeout=20):
        return subprocess.run(args, cwd=self.root, env={**self.env, **(env or {})},
                              input=input, capture_output=True, text=True, timeout=timeout, check=check)

    def git(self, *args):
        return self.run('git', *args, check=True).stdout.strip()

    def script(self, name, *args, **kwargs):
        return self.run('bash', f'bootstrap/{name}.sh', *args, **kwargs)

    def integrity(self, *args, **kwargs):
        return self.run('python3', 'bootstrap/design-tests.py', *args, **kwargs)

    def write(self, path, text):
        target = self.root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text)

    def commit(self, path, text, subject='feat: build behavior (#1)'):
        self.write(path, text)
        self.git('add', path)
        self.git('commit', '-qm', subject)

    def issues(self):
        return json.loads(self.state.read_text())
