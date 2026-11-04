import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import commandArguments from './index.ts';

async function createInputHandler() {
  let inputHandler;
  await commandArguments({
    on(eventName, handler) {
      if (eventName === 'input') {
        inputHandler = handler;
      }
      return () => {};
    },
  });
  return inputHandler;
}

test('/tech-ranger preserves the original task after the shared loader', async () => {
  const inputHandler = await createInputHandler();
  const task = 'Investigate issues #160 and #163 and make them agent-ready.';
  const loader = readFileSync(
    new URL('../../prompts/tech-ranger.md', import.meta.url),
    'utf8'
  ).trimEnd();
  const result = await inputHandler(
    { type: 'input', text: `/tech-ranger ${task}`, source: 'interactive' },
    { cwd: process.cwd() }
  );

  assert.deepEqual(result, {
    action: 'transform',
    text: `${loader}\n\n${task}`,
  });
});

test('/meta-agent preserves the original multiline task after the shared loader during RPC steering', async () => {
  const inputHandler = await createInputHandler();
  const task = [
    'Review "quoted  text" and \'single quotes\' verbatim.',
    '',
    '## Markdown  task',
    '```sh',
    'printf "%s\\n" "$ARGUMENTS" "$1"  \'two  spaces\'',
    '```',
    'Keep literal $ARGUMENTS and $1  unchanged.',
    '',
  ].join('\n');
  const loader = readFileSync(
    new URL('../../prompts/meta-agent.md', import.meta.url),
    'utf8'
  ).trimEnd();
  const images = [{ type: 'image', data: 'cG5n', mimeType: 'image/png' }];
  const result = await inputHandler(
    {
      type: 'input',
      text: `/meta-agent ${task}`,
      source: 'rpc',
      streamingBehavior: 'steer',
      images,
    },
    { cwd: process.cwd() }
  );

  assert.equal(result.action, 'transform');
  assert.equal(result.text, `${loader}\n\n${task}`);
  if (result.images !== undefined) {
    assert.deepEqual(result.images, images);
  }
});

test('both commands preserve indented multiline tasks verbatim after a newline separator', async () => {
  const inputHandler = await createInputHandler();
  const task = [
    '    - an indented first line',
    '',
    '    A continuation with trailing spaces.  ',
    '',
    '\t  ',
  ].join('\n');

  for (const name of ['tech-ranger', 'meta-agent']) {
    const loader = readFileSync(
      new URL(`../../prompts/${name}.md`, import.meta.url),
      'utf8'
    ).trimEnd();
    const result = await inputHandler(
      { type: 'input', text: `/${name}\n${task}`, source: 'interactive' },
      { cwd: process.cwd() }
    );

    assert.deepEqual(result, {
      action: 'transform',
      text: `${loader}\n\n${task}`,
    });
  }
});

test('leaves bare commands, unrelated prompts, expanded loaders, and extension-injected text native', async () => {
  const inputHandler = await createInputHandler();
  const techRangerLoader = readFileSync(
    new URL('../../prompts/tech-ranger.md', import.meta.url),
    'utf8'
  ).trimEnd();
  const metaAgentLoader = readFileSync(
    new URL('../../prompts/meta-agent.md', import.meta.url),
    'utf8'
  ).trimEnd();
  const ignoredInputs = [
    { text: '/tech-ranger' },
    { text: '/meta-agent' },
    { text: '/tech-ranger \t \n ' },
    { text: '/meta-agent \t \n ' },
    { text: '/help' },
    { text: '/review task' },
    { text: '/tech-ranger-other text' },
    { text: '/meta-agent-other text' },
    { text: 'Please explain how /tech-ranger works.' },
    { text: `${techRangerLoader}\n\nReview the task.` },
    { text: `${metaAgentLoader}\n\nReview the task.` },
    { text: '/tech-ranger task', source: 'extension' },
    { text: '/meta-agent task', source: 'extension' },
  ];

  for (const { text, source = 'interactive' } of ignoredInputs) {
    const result = await inputHandler(
      { type: 'input', text, source },
      { cwd: process.cwd() }
    );

    assert.deepEqual(
      result,
      { action: 'continue' },
      `${source}: ${JSON.stringify(text)}`
    );
  }
});
