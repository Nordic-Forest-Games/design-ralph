# Pi

INVICTUS's Pi lane, ported alongside `bootstrap/`. Pi is the default bootstrap engine;
`RALPH_ENGINE=claude` selects the official Claude CLI instead. Both use the same queue and gate.

## Shared resources, not separate skill copies

| Pi resource | Source |
| --- | --- |
| `.pi/skills` | Symlink to `../.claude/skills`, including every current and future shared skill |
| `.pi/prompts` | Symlink to `../.claude/commands` |
| `.pi/agents` | Symlink to `../.claude/agents` |
| Hooks | Commands from `.claude/settings.json`, adapted to Pi events |
| Worker bodies | The same Markdown/frontmatter Claude reads in `packages/skills/agents` |

The actual skill implementations live in `packages/skills` (the two instruction-authoring
skills still live in `AI-Info/skills`). Do not maintain Pi-specific copies of their prose.
Pi's native `/skill:feature-chat`, `/skill:ralph-tdd 123`, etc. load those exact files.
`skill` also lets the model load a named skill when a shared instruction says `/ralph-tdd 123`.
A runtime-discovery test verifies every Claude skill is actually parseable/discoverable in Pi,
not just present behind a symlink.

`/meta-agent <task>` and `/tech-ranger <task>` use the shared commands. The argument adapter
preserves multiline text, attachments and streaming delivery. Other commands stay native.

## Login and run

The dev container already installs/updates Pi and mounts its persistent agent home. Run `pi`,
trust this project, then `/login openai` → **Sign in with ChatGPT** if needed. Keep
`OPENAI_API_KEY` unset for subscription runs: without the login Pi can fall back to a billed key.
No Claude subscription token is ever handed to Pi.

```bash
./bootstrap/ralph-loop.sh                  # Pi by default
RALPH_ENGINE=pi ./bootstrap/ralph-loop.sh  # explicit
```

`settings.json` retains INVICTUS's `openai/gpt-6.1-sol`, `xhigh` thinking and regular TUI.
Worker children inherit the parent's actual provider, model and thinking; `model: sonnet` in a
shared Claude worker definition does not switch Pi to Anthropic. CLI overrides still work.
Run `/reload` after editing skills, commands or extensions; restart the loop after loop changes.

## Extensions

- `skill/`: load a Pi-discovered skill by name and preserve its arguments.
- `command-arguments/`: keep tasks after the two shared command loaders intact.
- `claude-hooks/`: translate Pi tool names and paths into Claude hook input; run SessionStart,
  PreToolUse, PostToolUse and subagent lifecycle hooks. Child sessions skip SessionStart cleanup.
  The parent waits for queued child lifecycle hooks before its next tool hook, preserving the
  seam kill's view of live subagents. Malformed settings or failed/denying hooks do not silently
  disable protection. Only command hooks in project `settings.json` are supported, not
  `settings.local.json`, prompt hooks or every possible Claude hook event.
- `ralph-subagents/`: one fresh Pi child per brief, supervised in its own Linux process group.
  A parent SIGKILL terminates its children, including TERM-ignoring descendants. Each child gets
  its Claude worker's translated allow/deny tool lists, writes a JSONL transcript under
  `.pi/runtime/subagents/`, and cannot dispatch nested children. Independent non-browser tasks
  may run in parallel (up to four lanes/eight tasks); browser workers run alone. The tool waits
  for its tasks: it is not Claude's detached background-Agent UI.

The hook bridge is what gives Pi the same seam kill, subagent flow log, design-test write
protection and Biome on each written file as Claude. There are no INVICTUS-only MCP auth paths here. Configure
browser MCP for both engines when the app needs it; until then the e2e worker uses the app's
Playwright CLI. The existing Docker browser pins are unchanged.

## Checks and limits

`./bootstrap/check.sh` runs the shared slice tests, loop/git/GitHub fixtures, Pi adapter tests,
actual offline Pi resource discovery, and Linux child-process tests, without a model call or a
real queue write. Node 24 and the installed Pi package supply TypeScript/TypeBox for the tests;
no app workspace dependency is added for the adapters.

Process supervision uses Linux `prctl`: run inside the dev container, not directly on macOS.
As in INVICTUS, a Ctrl-C handled by the Pi TUI can return zero and let the outer loop continue;
interrupt again during its pause or write `status=DONE` to `bootstrap/.ralph-status`.

See `bootstrap/README.md` for source revision, kept/changed/added inventory, gate behavior and
runtime-state recovery. `.pi/APPEND_SYSTEM.md` translates the remaining Claude wording for Pi.
