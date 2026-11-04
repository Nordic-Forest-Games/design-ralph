/**
 * `subagent` tool: Pi's stand in for Claude's Agent tool, so /ralph-tdd can dispatch its
 * ralph-tdd-worker and ralph-e2e-worker on either engine.
 *
 * Ported, slimmed, from RealEstateAI's .pi/extensions/ralph-subagents (itself a fork of Pi's
 * shipped subagent example). Each task runs as a fresh `pi` child process in this same checkout
 * (no worktree), on the parent's model and thinking level, with the worker's tools from its
 * Claude definition (see agents.ts). Every child runs under supervisor.py, which owns the
 * child's process group and kills it when this Pi dies, even by SIGKILL: Ralph ends iterations
 * with SIGKILL, and the npm subagent packages left orphaned workers editing the tree after it.
 *
 * Start and stop go out on pi.events as `subagent:start` / `subagent:stop`; the claude-hooks
 * extension turns them into Claude's SubagentStart / SubagentStop hooks (the Ralph flow log).
 */
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { Type } from 'typebox';
import { type AgentDefinition, listAgentNames, loadAgent } from './agents.ts';

const MAX_TASKS = 8;
const MAX_CONCURRENCY = 4;
const STDERR_CAP = 64 * 1024;
const TERMINATION_GRACE_MS = 7_000;
const IS_CHILD = process.env.RALPH_PI_CHILD === '1';

type TaskItem = { agent: string; task: string };

type ChildResult = {
  agent: string;
  agentId: string;
  status: 'running' | 'completed' | 'failed' | 'aborted' | 'spawn_failed';
  output: string;
  stderr: string;
  turns: number;
  costUsd: number;
  transcriptPath?: string;
};

const Task = Type.Object({
  agent: Type.String({
    description:
      'Worker name, one of the definitions in .claude/agents (e.g. ralph-tdd-worker, ralph-e2e-worker)',
  }),
  task: Type.String({
    description:
      'The complete brief for that worker. It starts with no context: paste what it needs.',
  }),
});

const Parameters = Type.Object({
  agent: Type.Optional(Task.properties.agent),
  task: Type.Optional(Task.properties.task),
  tasks: Type.Optional(
    Type.Array(Task, {
      maxItems: MAX_TASKS,
      description: `Independent tasks run in parallel (at most ${MAX_TASKS}, ${MAX_CONCURRENCY} at once)`,
    })
  ),
});

function findRepoRoot(cwd: string): string {
  let current = path.resolve(cwd);
  while (true) {
    if (fs.existsSync(path.join(current, '.git'))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      throw new Error(`No git repository above ${cwd}`);
    }
    current = parent;
  }
}

function safePart(value: string): string {
  return value.replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 96) || 'unknown';
}

function assistantText(message: { role?: unknown; content?: unknown }): string {
  if (message.role !== 'assistant' || !Array.isArray(message.content)) {
    return '';
  }
  return message.content
    .filter(
      (part) =>
        part &&
        typeof part === 'object' &&
        part.type === 'text' &&
        typeof part.text === 'string'
    )
    .map((part) => part.text as string)
    .join('\n');
}

function supervisorStatus(resultPath: string): ChildResult['status'] {
  try {
    const status = JSON.parse(fs.readFileSync(resultPath, 'utf8')).status;
    if (
      status === 'completed' ||
      status === 'failed' ||
      status === 'aborted' ||
      status === 'spawn_failed'
    ) {
      return status;
    }
  } catch {
    // Interrupted between the child's exit and the supervisor's write.
  }
  return 'failed';
}

function systemPromptFor(agent: AgentDefinition): string {
  return `${agent.body.trim()}\n\n<pi_runtime>\nYou are ${agent.name}, a fresh Pi child process working in the parent's checkout: never create a worktree, branch or clone. Your tools are exactly the ones in your schema. End with the report your role asks for; it is all the parent sees.\n</pi_runtime>`;
}

function summary(results: readonly ChildResult[]): string {
  return results
    .map((result) => {
      const cost = result.costUsd ? `, $${result.costUsd.toFixed(4)}` : '';
      const body = result.output || result.stderr.trim() || '(no output)';
      return `### ${result.agent} (${result.status}, ${result.turns} turns${cost})\n\n${body}`;
    })
    .join('\n\n---\n\n');
}

export default function (pi: ExtensionAPI) {
  // A child never dispatches further children (Claude subagents can't either).
  if (IS_CHILD) {
    return;
  }

  const active = new Map<string, () => void>();
  let shuttingDown = false;

  pi.on('session_shutdown', async () => {
    shuttingDown = true;
    for (const terminate of active.values()) {
      terminate();
    }
  });

  pi.registerTool({
    name: 'subagent',
    label: 'Subagent',
    description:
      'Dispatch a fresh context worker defined in .claude/agents, in this same checkout. Give one agent + task, or a tasks array for independent work. ' +
      'Each worker starts with no context, so the task must carry the whole brief. A worker that uses the browser runs alone.',
    parameters: Parameters,
    async execute(_toolCallId, params, signal, onUpdate, ctx) {
      const fail = (text: string) => ({
        content: [{ type: 'text' as const, text }],
        details: {},
        isError: true,
      });
      const single =
        typeof params.agent === 'string' || typeof params.task === 'string';
      const parallel = Array.isArray(params.tasks) && params.tasks.length > 0;
      const tasks: TaskItem[] | undefined = parallel
        ? params.tasks
        : params.agent && params.task
          ? [{ agent: params.agent, task: params.task }]
          : undefined;
      if (single === parallel || !tasks) {
        return fail('Provide exactly one of: agent + task, or tasks.');
      }
      if (tasks.length > MAX_TASKS) {
        return fail(
          `Too many tasks (${tasks.length}); the maximum is ${MAX_TASKS}.`
        );
      }

      let repoRoot: string;
      let agents: AgentDefinition[];
      try {
        repoRoot = findRepoRoot(ctx.cwd);
        agents = tasks.map((item) => {
          if (!item.task.trim()) {
            throw new Error(`Empty task for ${item.agent}.`);
          }
          return loadAgent(repoRoot, item.agent);
        });
      } catch (error) {
        const known =
          listAgentNames(findRepoRootSafe(ctx.cwd)).join(', ') ||
          '(none found)';
        return fail(
          `${error instanceof Error ? error.message : String(error)} Known workers: ${known}.`
        );
      }
      if (tasks.length > 1 && agents.some((agent) => agent.mcp)) {
        return fail(
          'A worker with browser (MCP) tools must run alone: there is one browser.'
        );
      }

      const provider = ctx.model?.provider;
      const model = ctx.model?.id;
      const thinking = ctx.thinkingLevel;
      if (!provider || !model || !thinking) {
        return fail(
          'The parent session has no model or thinking level to hand its workers.'
        );
      }

      const runDir = path.join(
        repoRoot,
        '.pi',
        'runtime',
        'subagents',
        safePart(
          process.env.RALPH_ITER
            ? `iter-${process.env.RALPH_LOOP_ID ?? '0'}-${process.env.RALPH_ITER}`
            : ctx.sessionManager.getSessionId()
        )
      );
      const results: ChildResult[] = tasks.map((item) => ({
        agent: item.agent,
        agentId: randomUUID(),
        status: 'running',
        output: '',
        stderr: '',
        turns: 0,
        costUsd: 0,
      }));
      const publish = () =>
        onUpdate?.({
          content: [{ type: 'text', text: summary(results) }],
          details: {},
        });

      const dispatch = async (index: number): Promise<void> => {
        const agent = agents[index];
        const result = results[index];
        const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'pi-subagent-'));
        const supervisorResult = path.join(scratch, 'result.json');
        fs.mkdirSync(runDir, { recursive: true });
        result.transcriptPath = path.join(
          runDir,
          `${agent.name}-${result.agentId}.jsonl`
        );
        const transcript = fs.createWriteStream(result.transcriptPath, {
          flags: 'a',
        });

        const childArgs = [
          '--mode',
          'json',
          '-p',
          '--no-session',
          '--approve',
          '--offline',
          '--provider',
          provider,
          '--model',
          model,
          '--thinking',
          thinking,
          '--tools',
          agent.tools.join(','),
          ...(agent.excludedTools.length ? ['--exclude-tools', agent.excludedTools.join(',')] : []),
          ...(agent.mcp ? [] : ['--no-mcp']),
          '--append-system-prompt',
          systemPromptFor(agent),
          'Do the task above, then end with your report.',
        ];
        pi.events.emit('subagent:start', {
          agent_id: result.agentId,
          agent_type: agent.name,
        });

        const supervisor = path.join(
          path.dirname(fileURLToPath(import.meta.url)),
          'supervisor.py'
        );
        const proc = spawn(
          'python3',
          [
            supervisor,
            '--result',
            supervisorResult,
            '--cwd',
            ctx.cwd,
            '--',
            'pi',
            ...childArgs,
          ],
          {
            cwd: ctx.cwd,
            stdio: ['pipe', 'pipe', 'pipe'],
            env: {
              ...process.env,
              RALPH_PI_CHILD: '1',
              RALPH_PI_WORKER: agent.name,
            },
          }
        );

        let terminated = false;
        const terminate = () => {
          if (terminated) {
            return;
          }
          terminated = true;
          if (proc.exitCode === null) {
            proc.kill('SIGTERM');
          }
          setTimeout(() => {
            if (proc.exitCode === null) {
              proc.kill('SIGKILL');
            }
          }, TERMINATION_GRACE_MS).unref();
        };
        active.set(result.agentId, terminate);
        const onAbort = () => terminate();
        if (signal?.aborted) {
          terminate();
        } else {
          signal?.addEventListener('abort', onAbort, { once: true });
        }

        let pending = '';
        proc.stdout.on('data', (chunk: Buffer) => {
          transcript.write(chunk);
          pending += chunk.toString('utf8');
          const lines = pending.split('\n');
          pending = lines.pop() ?? '';
          for (const line of lines) {
            if (!line.trim()) {
              continue;
            }
            let event: {
              type?: string;
              message?: {
                role?: unknown;
                content?: unknown;
                usage?: { cost?: { total?: number } };
              };
            };
            try {
              event = JSON.parse(line);
            } catch {
              continue;
            }
            if (
              event.type !== 'message_end' ||
              event.message?.role !== 'assistant'
            ) {
              continue;
            }
            result.turns++;
            result.costUsd += event.message.usage?.cost?.total ?? 0;
            const text = assistantText(event.message);
            if (text) {
              result.output = text;
            }
            publish();
          }
        });
        proc.stderr.on('data', (chunk: Buffer) => {
          if (result.stderr.length < STDERR_CAP) {
            result.stderr += chunk
              .toString('utf8')
              .slice(0, STDERR_CAP - result.stderr.length);
          }
        });

        const closed = new Promise<void>((resolve) =>
          proc.once('close', () => resolve())
        );
        proc.once('error', (error) => {
          result.stderr += `\n${String(error)}`;
        });
        try {
          proc.stdin.end(`Task: ${tasks[index].task}\n`);
          await closed;
        } finally {
          signal?.removeEventListener('abort', onAbort);
          active.delete(result.agentId);
          transcript.end();
          result.status = terminated
            ? 'aborted'
            : supervisorStatus(supervisorResult);
          fs.rmSync(scratch, { recursive: true, force: true });
        }
        // While this Pi is going down the stop stays unlogged: an unpaired start is the kill record.
        if (!shuttingDown) {
          pi.events.emit('subagent:stop', {
            agent_id: result.agentId,
            agent_type: agent.name,
          });
        }
        publish();
      };

      let next = 0;
      const lanes = Array.from(
        { length: Math.min(MAX_CONCURRENCY, tasks.length) },
        async () => {
          while (next < tasks.length) {
            await dispatch(next++);
          }
        }
      );
      publish();
      await Promise.all(lanes);

      return {
        content: [{ type: 'text', text: summary(results) }],
        details: { results },
        isError: results.some((result) => result.status !== 'completed'),
      };
    },
  });
}

function findRepoRootSafe(cwd: string): string {
  try {
    return findRepoRoot(cwd);
  } catch {
    return cwd;
  }
}
