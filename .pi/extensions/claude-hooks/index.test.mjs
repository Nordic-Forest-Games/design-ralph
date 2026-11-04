import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import hooksExtension from './index.ts';

function fixture(t, hooks) {
  const root = mkdtempSync(join(tmpdir(), 'hooks-test-'));
  mkdirSync(join(root, '.git'));
  mkdirSync(join(root, '.claude'));
  writeFileSync(join(root, '.claude/settings.json'), JSON.stringify({ hooks }));
  const handlers = new Map();
  const events = new EventEmitter();
  hooksExtension({ on(event, handler) { handlers.set(event, handler); }, events });
  const ctx = { cwd: root, sessionManager: { getSessionId: () => 'session', getSessionFile: () => '/transcript' } };
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return { root, handlers, events, ctx };
}
const command = (cmd, matcher) => [{ matcher, hooks: [{ type: 'command', command: cmd }] }];

test('session and tool hooks get Claude names, absolute paths and project/session fields', async t => {
  const f = fixture(t, {
    SessionStart: command('cat > session.json'),
    PreToolUse: command('cat > tool.json', 'Write|Edit'),
  });
  await f.handlers.get('session_start')({}, f.ctx);
  assert.equal(JSON.parse(readFileSync(join(f.root, 'session.json'))).session_id, 'session');
  await f.handlers.get('tool_call')({ toolName: 'write', input: { path: '@src/a.ts', content: 'hi' } }, f.ctx);
  const payload = JSON.parse(readFileSync(join(f.root, 'tool.json')));
  assert.equal(payload.tool_name, 'Write');
  assert.equal(payload.tool_input.file_path, join(f.root, 'src/a.ts'));
  assert.equal(payload.transcript_path, '/transcript');
});

test('both Claude JSON deny shapes and exit 2 without output block', async t => {
  for (const cmd of [
    `echo '{"decision":"block","reason":"old shape"}'`,
    `echo '{"hookSpecificOutput":{"permissionDecision":"deny","permissionDecisionReason":"new shape"}}'`,
    'exit 2',
  ]) {
    const f = fixture(t, { PreToolUse: command(cmd, 'Bash') });
    const result = await f.handlers.get('tool_call')({ toolName: 'bash', input: { command: 'true' } }, f.ctx);
    assert.equal(result.block, true);
    assert.ok(result.reason);
  }
});

test('PostToolUse feedback preserves structured results and matcher filtering', async t => {
  const f = fixture(t, { PostToolUse: command('echo fix-this >&2; exit 2', 'Bash') });
  const event = { toolName: 'bash', input: { command: 'true' }, content: [{ type: 'text', text: 'ok' }], structuredContent: { ok: true } };
  const result = await f.handlers.get('tool_result')(event, f.ctx);
  assert.match(result.content[1].text, /fix-this/);
  assert.deepEqual(result.structuredContent, { ok: true });
  assert.equal(await f.handlers.get('tool_result')({ ...event, toolName: 'read' }, f.ctx), undefined);
});

test('subagent starts/stops are flushed before the next tool hook observes them', async t => {
  const f = fixture(t, {
    SubagentStart: command('sleep 0.05; echo start >> order'),
    SubagentStop: command('echo stop >> order'),
    PreToolUse: command('echo tool >> order'),
  });
  await f.handlers.get('session_start')({}, f.ctx);
  f.events.emit('subagent:start', { agent_id: 'child', agent_type: 'worker' });
  f.events.emit('subagent:stop', { agent_id: 'child', agent_type: 'worker' });
  await f.handlers.get('tool_call')({ toolName: 'bash', input: { command: 'true' } }, f.ctx);
  assert.equal(readFileSync(join(f.root, 'order'), 'utf8'), 'start\nstop\ntool\n');
});

test('malformed settings fail closed on every attempted tool call', async t => {
  const f = fixture(t, {});
  writeFileSync(join(f.root, '.claude/settings.json'), '{bad-json');
  for (let i = 0; i < 2; i++) {
    await assert.rejects(f.handlers.get('tool_call')({ toolName: 'bash', input: {} }, f.ctx), SyntaxError);
  }
});
