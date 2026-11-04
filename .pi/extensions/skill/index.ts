import { readFileSync } from 'node:fs';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { Type } from 'typebox';
import { formatSkillContent } from './content.ts';

type DiscoveredSkill = {
  name: string;
  filePath: string;
};

function skillRegistry(
  skills: readonly DiscoveredSkill[]
): Map<string, DiscoveredSkill> {
  const registry = new Map<string, DiscoveredSkill>();
  for (const skill of skills) {
    if (!registry.has(skill.name)) {
      registry.set(skill.name, skill);
    }
  }
  return registry;
}

export default function (pi: ExtensionAPI): void {
  let registry = new Map<string, DiscoveredSkill>();

  pi.on('before_agent_start', (event) => {
    registry = skillRegistry(event.systemPromptOptions.skills ?? []);
  });

  pi.registerTool({
    name: 'skill',
    label: 'Skill',
    description:
      'Load the full instructions for a Pi-discovered skill by name. Use this when a Ralph prompt tells you to run a named slash skill.',
    parameters: Type.Object({
      name: Type.String({
        minLength: 1,
        description: 'Exact Pi skill name, for example ralph-tdd',
      }),
      arguments: Type.Optional(
        Type.String({ description: 'Optional arguments passed to the skill' })
      ),
    }),
    async execute(_toolCallId, params) {
      if (registry.size === 0) {
        throw new Error(
          'No Pi skills are loaded. This session may have started with --no-skills; restart without --no-skills.'
        );
      }
      const skill = registry.get(params.name);
      if (!skill) {
        throw new Error(
          `Unknown skill "${params.name}". Available skills: ${[...registry.keys()].sort().join(', ')}`
        );
      }
      let content: string;
      try {
        content = formatSkillContent(
          readFileSync(skill.filePath, 'utf8'),
          params.arguments
        );
      } catch (error) {
        throw new Error(
          `Unable to load Pi skill "${skill.name}" from ${skill.filePath}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
      return {
        content: [{ type: 'text', text: content }],
        details: {
          name: skill.name,
          filePath: skill.filePath,
          arguments: params.arguments ?? '',
        },
      };
    },
  });
}
