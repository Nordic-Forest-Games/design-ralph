/**
 * Runs the hooks in .claude/settings.json from Pi, so both engines share one set of hook scripts.
 *
 * Pi has no hook config of its own; extensions see its events instead. This maps them to Claude's
 * hook events and feeds each matching command the JSON a Claude hook reads on stdin:
 *
 *   Pi session_start                 SessionStart   (main session only, as in Claude)
 *   Pi tool_call                     PreToolUse     exit 2 or {"decision":"block"} blocks the call
 *   Pi tool_result                   PostToolUse    exit 2 stderr (or a block reason) reaches the model
 *   subagent:start / subagent:stop   SubagentStart / SubagentStop  (from the ralph-subagents tool)
 *
 * Pi tool names become Claude's (bash to Bash, subagent to Agent, find to Glob, ...) so the
 * matchers work unchanged, and a `path` input also arrives as an absolute `file_path`. That is
 * what carries the Ralph seam kill, subagent flow log and design-test guard
 * over to Pi. Only "command" hooks run; they run one after another, with their configured timeout.
 */
import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type {
  ExtensionAPI,
  ExtensionContext,
} from '@earendil-works/pi-coding-agent';

type HookCommand = { type?: string; command?: string; timeout?: number };
type HookGroup = { matcher?: string; hooks?: HookCommand[] };
type HookConfig = Record<string, HookGroup[]>;
type HookRun = { code: number | null; stdout: string; stderr: string };

const CLAUDE_TOOL: Record<string, string> = {
  bash: 'Bash',
  read: 'Read',
  edit: 'Edit',
  write: 'Write',
  grep: 'Grep',
  find: 'Glob',
  ls: 'LS',
  subagent: 'Agent',
  skill: 'Skill',
};
const DEFAULT_TIMEOUT_S = 60;
const IS_CHILD = process.env.RALPH_PI_CHILD === '1';

function findRepoRoot(cwd: string): string | undefined {
  let current = path.resolve(cwd);
  while (true) {
    if (fs.existsSync(path.join(current, '.git'))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return undefined;
    }
    current = parent;
  }
}

function loadHooks(root: string): HookConfig {
  try {
    const settings = JSON.parse(
      fs.readFileSync(path.join(root, '.claude', 'settings.json'), 'utf8')
    );
    return settings && typeof settings.hooks === 'object' ? settings.hooks : {};
  } catch (error) {
    // A malformed hook config must not silently disable the loop's safety hooks.
    if (fs.existsSync(path.join(root, '.claude', 'settings.json'))) {
      throw error;
    }
    return {};
  }
}

function matches(
  matcher: string | undefined,
  toolName: string | undefined
): boolean {
  if (!matcher || matcher === '*' || toolName === undefined) {
    return true;
  }
  try {
    return new RegExp(`^(?:${matcher})$`).test(toolName);
  } catch {
    return matcher === toolName;
  }
}

function runCommand(
  command: string,
  input: string,
  root: string,
  timeoutS: number
): Promise<HookRun> {
  return new Promise((resolve) => {
    const proc = spawn('bash', ['-c', command], {
      cwd: root,
      env: { ...process.env, CLAUDE_PROJECT_DIR: root },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => proc.kill('SIGKILL'), timeoutS * 1000);
    proc.stdout.on(
      'data',
      (chunk: Buffer) => (stdout += chunk.toString('utf8'))
    );
    proc.stderr.on(
      'data',
      (chunk: Buffer) => (stderr += chunk.toString('utf8'))
    );
    proc.once('error', (error) => {
      clearTimeout(timer);
      resolve({ code: null, stdout, stderr: `${stderr}${String(error)}` });
    });
    proc.once('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
    proc.stdin.on('error', () => {});
    proc.stdin.end(input);
  });
}

/** A block decision from Claude's JSON output, in either the old or the PreToolUse specific shape. */
function blockReason(stdout: string): string | undefined {
  try {
    const output = JSON.parse(stdout.trim());
    if (output?.decision === 'block') {
      return String(output.reason ?? 'Blocked by a hook.');
    }
    const specific = output?.hookSpecificOutput;
    if (specific?.permissionDecision === 'deny') {
      return String(specific.permissionDecisionReason ?? 'Blocked by a hook.');
    }
  } catch {
    // Plain text output: not a decision.
  }
  return undefined;
}

export default function (pi: ExtensionAPI) {
  let root: string | undefined;
  let hooks: HookConfig = {};
  // Subagent hooks run off the event bus; tool hooks wait for them, so the seam kill never counts
  // live subagents from a flow log that a start or stop row hasn't reached yet.
  let subagentHooks: Promise<unknown> = Promise.resolve();

  const ensureLoaded = (cwd: string) => {
    if (root) {
      return;
    }
    const found = findRepoRoot(cwd);
    if (found) {
      hooks = loadHooks(found);
      root = found;
    }
  };

  const base = (event: string, ctx: ExtensionContext | undefined) => ({
    session_id: ctx?.sessionManager.getSessionId() ?? '',
    transcript_path: ctx?.sessionManager.getSessionFile() ?? '',
    cwd: ctx?.cwd ?? root ?? process.cwd(),
    hook_event_name: event,
  });

  /** Run every hook of `event` whose matcher fits `toolName`; return the feedback that blocks or reports. */
  const run = async (
    event: string,
    toolName: string | undefined,
    payload: Record<string, unknown>
  ): Promise<string[]> => {
    if (!root) {
      return [];
    }
    const feedback: string[] = [];
    const input = JSON.stringify(payload);
    for (const group of hooks[event] ?? []) {
      if (!matches(group.matcher, toolName)) {
        continue;
      }
      for (const hook of group.hooks ?? []) {
        if (hook.type !== 'command' || !hook.command) {
          continue;
        }
        const result = await runCommand(
          hook.command,
          input,
          root,
          hook.timeout ?? DEFAULT_TIMEOUT_S
        );
        const reason = blockReason(result.stdout);
        if (reason) {
          feedback.push(reason);
        } else if (result.code === 2 || result.code === null) {
          feedback.push(result.stderr.trim() || result.stdout.trim() || 'Hook blocked or failed to finish.');
        }
      }
    }
    return feedback;
  };

  const toolInput = (input: Record<string, unknown>, ctx: ExtensionContext) => {
    const mapped: Record<string, unknown> = { ...input };
    if (typeof input.path === 'string') {
      mapped.file_path = path.resolve(ctx.cwd, input.path.replace(/^@/, ''));
    }
    return mapped;
  };

  pi.on('session_start', async (_event, ctx) => {
    ensureLoaded(ctx.cwd);
    if (!IS_CHILD) {
      await run('SessionStart', undefined, {
        ...base('SessionStart', ctx),
        source: 'startup',
      });
    }
  });

  pi.on('tool_call', async (event, ctx) => {
    ensureLoaded(ctx.cwd);
    await subagentHooks;
    const toolName = CLAUDE_TOOL[event.toolName] ?? event.toolName;
    const feedback = await run('PreToolUse', toolName, {
      ...base('PreToolUse', ctx),
      tool_name: toolName,
      tool_input: toolInput(event.input as Record<string, unknown>, ctx),
    });
    if (feedback.length) {
      return { block: true, reason: feedback.join('\n\n') };
    }
    return undefined;
  });

  pi.on('tool_result', async (event, ctx) => {
    ensureLoaded(ctx.cwd);
    await subagentHooks;
    const toolName = CLAUDE_TOOL[event.toolName] ?? event.toolName;
    const text = event.content
      .filter((part) => part.type === 'text')
      .map((part) => (part as { text: string }).text)
      .join('\n');
    const feedback = await run('PostToolUse', toolName, {
      ...base('PostToolUse', ctx),
      tool_name: toolName,
      tool_input: toolInput(event.input, ctx),
      tool_response: { output: text, isError: event.isError },
    });
    if (!feedback.length) {
      return undefined;
    }
    return {
      content: [
        ...event.content,
        {
          type: 'text' as const,
          text: `PostToolUse hook feedback:\n${feedback.join('\n\n')}`,
        },
      ],
      structuredContent: event.structuredContent,
    };
  });

  for (const [channel, hookEvent] of [
    ['subagent:start', 'SubagentStart'],
    ['subagent:stop', 'SubagentStop'],
  ] as const) {
    pi.events.on(channel, (data) => {
      const agent = data as { agent_id?: string; agent_type?: string };
      const payload = {
        ...base(hookEvent, undefined),
        agent_id: agent.agent_id,
        agent_type: agent.agent_type,
      };
      subagentHooks = subagentHooks
        .then(() => run(hookEvent, agent.agent_type, payload))
        .catch(() => undefined);
    });
  }
}
