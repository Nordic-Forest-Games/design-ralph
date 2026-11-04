## Pi in this project

This project's skills, commands and worker definitions are written for Claude Code and shared with it: `.pi/skills`, `.pi/prompts` and `.pi/agents` are symlinks into `.claude/`. When they use Claude's names, do the Pi equivalent:

| The instructions say | In Pi |
|---|---|
| run `/<name> <args>` (e.g. `/ralph-tdd 95`), or load a skill | call `skill` with that name and arguments, then follow what it returns |
| dispatch a subagent, or the Agent or Task tool | call `subagent` with a worker from `.claude/agents` and a complete brief |
| an Explore subagent | `subagent` with `ralph-tdd-worker` and a brief that says: read only, check and report, edit nothing |
| `model: "sonnet"` (or any model) for a subagent | ignore it: workers run on your model and thinking level |
| Glob | `find` |

The hooks in `.claude/settings.json` run here too, so a blocked call or hook feedback after a tool means the same as it does in Claude: read it and act on it.

Keep Pi specific changes in `.pi/`. The shared skills, agents and `.claude/` files also drive the Claude engine, so editing them for Pi's sake changes both.
