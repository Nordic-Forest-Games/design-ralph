// Explicit test extension, never auto-discovered. No model request or credential read.
import { writeFileSync } from 'node:fs';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

export default function (pi: ExtensionAPI) {
  pi.registerFlag('bootstrap-probe-output', { type: 'string', description: 'Write bootstrap resource diagnostics.' });
  pi.on('session_start', (_event, ctx) => {
    const output = pi.getFlag('bootstrap-probe-output');
    if (typeof output !== 'string') throw new Error('Missing probe output path');
    writeFileSync(output, JSON.stringify({
      tools: pi.getAllTools().map(tool => tool.name).sort(),
      commands: pi.getCommands().map(command => ({ name: command.name, source: command.source })),
      model: ctx.model?.id,
      thinking: ctx.thinkingLevel,
    }, null, 2));
    ctx.shutdown();
  });
}
