import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadExtension } from '../../tests/load-extension.mjs';
const subagents = await loadExtension(new URL('./index.ts', import.meta.url));

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'subagent-test-'));
  mkdirSync(join(root, '.git'));
  mkdirSync(join(root, '.pi/agents'), { recursive: true });
  mkdirSync(join(root, 'bin'));
  writeFileSync(join(root, '.pi/agents/worker.md'), '---\nname: worker\ntools: Read, Bash\nmodel: sonnet\n---\nWorker role.');
  writeFileSync(join(root, '.pi/agents/browser.md'), '---\nname: browser\ndisallowedTools: Edit, Write\n---\nBrowser role.');
  const binary = join(root, 'bin/pi');
  writeFileSync(binary, `#!/usr/bin/env python3
import json, os, sys
brief = sys.stdin.read()
with open(os.path.join(os.getcwd(), 'child.json'), 'w') as out:
    json.dump({'args': sys.argv[1:], 'brief': brief, 'child': os.environ.get('RALPH_PI_CHILD')}, out)
print(json.dumps({'type': 'message_end', 'message': {'role': 'assistant', 'content': [{'type': 'text', 'text': 'Worker report'}], 'usage': {'cost': {'total': 0.25}}}}), flush=True)
`);
  chmodSync(binary, 0o755);
  const oldPath = process.env.PATH;
  process.env.PATH = `${join(root, 'bin')}:${oldPath}`;
  t.after(() => { process.env.PATH = oldPath; rmSync(root, { recursive: true, force: true }); });
  const events = new EventEmitter();
  const lifecycle = [];
  events.on('subagent:start', data => lifecycle.push(['start', data.agent_id]));
  events.on('subagent:stop', data => lifecycle.push(['stop', data.agent_id]));
  let tool;
  subagents({ registerTool(value) { tool = value; }, on() {}, events });
  const ctx = { cwd: root, model: { provider: 'openai', id: 'parent-model' }, thinkingLevel: 'xhigh', sessionManager: { getSessionId: () => 'test-session' } };
  return { root, tool, ctx, lifecycle };
}

test('fresh child inherits the parent model/thinking, receives its brief, reports output and pairs lifecycle events', async t => {
  const f = fixture(t);
  const result = await f.tool.execute('call', { agent: 'worker', task: 'One complete brief.' }, undefined, undefined, f.ctx);
  assert.equal(result.isError, false);
  assert.match(result.content[0].text, /Worker report/);
  assert.equal(result.details.results[0].costUsd, 0.25);
  const child = JSON.parse(readFileSync(join(f.root, 'child.json')));
  for (const value of ['--no-session', '--approve', '--offline', 'parent-model', 'xhigh', '--no-mcp', 'read,bash']) assert.ok(child.args.includes(value));
  assert.equal(child.child, '1');
  assert.equal(child.brief, 'Task: One complete brief.\n');
  assert.deepEqual(f.lifecycle.map(e => e[0]), ['start', 'stop']);
  assert.equal(f.lifecycle[0][1], f.lifecycle[1][1]);
});

test('invalid task shapes and missing workers fail without starting children', async t => {
  const f = fixture(t);
  for (const args of [{}, { agent: 'worker' }, { agent: 'missing', task: 'brief' },
                       { agent: 'worker', task: 'brief', tasks: [{ agent: 'worker', task: 'brief' }] }]) {
    assert.equal((await f.tool.execute('call', args, undefined, undefined, f.ctx)).isError, true);
  }
  assert.deepEqual(f.lifecycle, []);
});

test('browser workers cannot share a parallel task batch', async t => {
  const f = fixture(t);
  const result = await f.tool.execute('call', { tasks: [{ agent: 'browser', task: 'Look.' }, { agent: 'worker', task: 'Write.' }] }, undefined, undefined, f.ctx);
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /browser.*alone/);
  assert.deepEqual(f.lifecycle, []);
});
