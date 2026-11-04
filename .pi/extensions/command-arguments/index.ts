import { readFileSync } from 'node:fs';
import type {
  ExtensionAPI,
  InputEvent,
  InputEventResult,
} from '@earendil-works/pi-coding-agent';

export default function (pi: ExtensionAPI): void {
  pi.on('input', (event: InputEvent): InputEventResult => {
    if (event.source === 'extension') {
      return { action: 'continue' };
    }

    const match: RegExpMatchArray | null = event.text.match(
      /^\/(tech-ranger|meta-agent)\s([\s\S]*)$/
    );
    if (!match?.[2].trim()) {
      return { action: 'continue' };
    }

    const commandName: string = match[1];
    const prompt: string = match[2];
    const loader: string = readFileSync(
      new URL(`../../prompts/${commandName}.md`, import.meta.url),
      'utf8'
    );
    return {
      action: 'transform',
      text: `${loader.trimEnd()}\n\n${prompt}`,
    };
  });
}
