import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadExtension } from '../../tests/load-extension.mjs';
import { formatSkillContent } from './content.ts';
const skillExtension = await loadExtension(new URL('./index.ts', import.meta.url));

function register() {
  let tool, before;
  skillExtension({
    registerTool(value) { tool = value; },
    on(event, handler) { if (event === 'before_agent_start') before = handler; },
  });
  return { tool, before };
}

test('Pi and Claude expose exactly the same skill, prompt and agent directories', () => {
  for (const [pi, claude] of [['skills', 'skills'], ['prompts', 'commands'], ['agents', 'agents']]) {
    const piPath = new URL(`../../${pi}`, import.meta.url);
    const claudePath = new URL(`../../../.claude/${claude}`, import.meta.url);
    assert.equal(realpathSync(piPath), realpathSync(claudePath));
    assert.deepEqual(readdirSync(piPath).sort(), readdirSync(claudePath).sort());
  }
});

test('skill tool loads the first discovered definition, strips frontmatter and preserves arguments', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'skill-test-'));
  try {
    const file = join(dir, 'SKILL.md');
    writeFileSync(file, '---\nname: demo\ndescription: A demo\n---\n\nFollow these steps.\n');
    const { tool, before } = register();
    before({ systemPromptOptions: { skills: [
      { name: 'demo', filePath: file }, { name: 'demo', filePath: '/not-the-winner' },
    ] } });
    const result = await tool.execute('1', { name: 'demo', arguments: '42\nkeep  spaces' });
    assert.equal(result.content[0].text, 'Follow these steps.\n\nUser: 42\nkeep  spaces');
    assert.equal(result.details.filePath, file);
    assert.equal(readFileSync(file, 'utf8').startsWith('---'), true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('empty or unknown registries fail explicitly, and reload replaces the registry', async () => {
  const { tool, before } = register();
  await assert.rejects(tool.execute('1', { name: 'missing' }), /No Pi skills/);
  before({ systemPromptOptions: { skills: [{ name: 'known', filePath: '/missing' }] } });
  await assert.rejects(tool.execute('2', { name: 'missing' }), /Available skills: known/);
  await assert.rejects(tool.execute('3', { name: 'known' }), /Unable to load/);
  before({ systemPromptOptions: { skills: [] } });
  await assert.rejects(tool.execute('4', { name: 'known' }), /No Pi skills/);
});

test('frontmatter parsing also supports BOM, CRLF and no arguments', () => {
  assert.equal(formatSkillContent('\uFEFF---\r\nname: x\r\n---\r\nBody', ''), 'Body');
  assert.equal(formatSkillContent('Body'), 'Body');
});
