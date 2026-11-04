import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * Worker definitions are Claude's own: `.pi/agents` is a symlink to `.claude/agents`, so both
 * engines run the same worker bodies. Pi reads the Claude frontmatter and translates its tool
 * names; it ignores `model:` (a Pi child runs on its parent's model and thinking level).
 */
export interface AgentDefinition {
  name: string;
  body: string;
  sourcePath: string;
  /** Pi `--tools` entries. */
  tools: string[];
  /** Denials also reach --exclude-tools, including individual MCP tools behind a wildcard. */
  excludedTools: string[];
  /** True when the worker may use MCP tools; otherwise the child runs with `--no-mcp`. */
  mcp: boolean;
}

/** Claude tool name to Pi tool name. Claude tools with no Pi twin (Agent, Task, WebFetch, TodoWrite) are dropped. */
const PI_TOOL: Record<string, string> = {
  Read: 'read',
  Edit: 'edit',
  MultiEdit: 'edit',
  Write: 'write',
  Bash: 'bash',
  Grep: 'grep',
  Glob: 'find',
  LS: 'ls',
  Skill: 'skill',
};

/** What a Claude worker with no `tools:` line inherits, in Pi names. */
const ALL_TOOLS = [
  'read',
  'bash',
  'edit',
  'write',
  'grep',
  'find',
  'ls',
  'skill',
];
const ALL_MCP = 'mcp__*';

export function agentsDir(repoRoot: string): string {
  return path.join(repoRoot, '.pi', 'agents');
}

export function listAgentNames(repoRoot: string): string[] {
  try {
    return fs
      .readdirSync(agentsDir(repoRoot))
      .filter((file) => file.endsWith('.md'))
      .map((file) => file.slice(0, -3))
      .sort();
  } catch {
    return [];
  }
}

function splitFrontmatter(source: string): {
  frontmatter: string;
  body: string;
} {
  const match = /^﻿?---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!match) {
    throw new Error('agent definition has no frontmatter');
  }
  return { frontmatter: match[1], body: source.slice(match[0].length) };
}

function listField(frontmatter: string, field: string): string[] | undefined {
  const value = new RegExp(`^${field}:\\s*(.+?)\\s*$`, 'm').exec(
    frontmatter
  )?.[1];
  if (value === undefined) {
    return undefined;
  }
  return value
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((item) => item.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
}

function translate(claudeTools: string[]): string[] {
  const tools: string[] = [];
  for (const tool of claudeTools) {
    const piTool = tool.startsWith('mcp__') ? tool : PI_TOOL[tool];
    if (piTool && !tools.includes(piTool)) {
      tools.push(piTool);
    }
  }
  return tools;
}

export function loadAgent(repoRoot: string, name: string): AgentDefinition {
  if (!/^[A-Za-z0-9_-]+$/.test(name)) {
    throw new Error(`Invalid agent name: ${name}`);
  }
  const sourcePath = path.join(agentsDir(repoRoot), `${name}.md`);
  const { frontmatter, body } = splitFrontmatter(
    fs.readFileSync(sourcePath, 'utf8')
  );
  const declaredName = /^name:\s*(\S+)\s*$/m.exec(frontmatter)?.[1];
  if (declaredName !== name) {
    throw new Error(
      `${sourcePath} declares name ${declaredName ?? '(none)'}, expected ${name}`
    );
  }
  if (!body.trim()) {
    throw new Error(`${sourcePath} has an empty body`);
  }

  const declared = listField(frontmatter, 'tools');
  const excludedTools = translate(listField(frontmatter, 'disallowedTools') ?? []);
  const tools = (declared ? translate(declared) : [...ALL_TOOLS, ALL_MCP])
    .filter((tool) => !excludedTools.includes(tool));
  if (tools.length === 0) {
    throw new Error(`${sourcePath} leaves the worker no Pi tools`);
  }
  return {
    name,
    body,
    sourcePath,
    tools,
    excludedTools,
    mcp: tools.some((tool) => tool.startsWith('mcp__')),
  };
}
