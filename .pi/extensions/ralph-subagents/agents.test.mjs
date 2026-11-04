import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { listAgentNames, loadAgent } from './agents.ts';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'agents-test-'));
  mkdirSync(join(root, '.claude/agents'), { recursive: true });
  mkdirSync(join(root, '.pi'));
  symlinkSync('../.claude/agents', join(root, '.pi/agents'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return { root, agent(name, header) {
    writeFileSync(join(root, '.claude/agents', `${name}.md`), `---\nname: ${name}\n${header}\n---\nRole body.\n`);
    return loadAgent(root, name);
  } };
}

test('Claude allowlists translate tools, preserve MCP names, and ignore Claude model selection', t => {
  const { root, agent } = fixture(t);
  const loaded = agent('worker', 'model: sonnet\ntools: Read, Edit, MultiEdit, Bash, Glob, Skill, Agent, mcp__playwright__browser_snapshot');
  assert.deepEqual(loaded.tools, ['read', 'edit', 'bash', 'find', 'skill', 'mcp__playwright__browser_snapshot']);
  assert.equal(loaded.mcp, true);
  assert.equal(loaded.body, 'Role body.\n');
  assert.deepEqual(listAgentNames(root), ['worker']);
});

test('inherited tools honor deny lists and can exclude all MCP tools', t => {
  const { agent } = fixture(t);
  const loaded = agent('worker', 'disallowedTools: [Edit, Write, "mcp__*"]');
  assert.equal(loaded.tools.includes('edit'), false);
  assert.equal(loaded.tools.includes('write'), false);
  assert.equal(loaded.mcp, false);
});

test('invalid names, missing frontmatter, mismatched names and empty toolsets fail', t => {
  const { root, agent } = fixture(t);
  assert.throws(() => loadAgent(root, '../outside'), /Invalid agent name/);
  assert.throws(() => agent('worker', 'tools: Agent'), /no Pi tools/);
  writeFileSync(join(root, '.claude/agents/worker.md'), 'No frontmatter');
  assert.throws(() => loadAgent(root, 'worker'), /no frontmatter/);
  writeFileSync(join(root, '.claude/agents/worker.md'), '---\nname: other\n---\nBody');
  assert.throws(() => loadAgent(root, 'worker'), /expected worker/);
});

test('every shared project worker can be loaded through the Pi link', () => {
  const root = new URL('../../../', import.meta.url).pathname;
  for (const name of listAgentNames(root)) assert.equal(loadAgent(root, name).name, name);
});
