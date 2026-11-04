# Bootstrap Ralph loop

Temporary INVICTUS loop for building DesignRalph through Phase 3. Source snapshot:
`reference-projects/invictus-reader` at `fb5b230f191d7ad7d643724dec0600140528f072`.
The TypeScript orchestrator replaces this folder later; this port is not that orchestrator.

## Run

Use a **dedicated clone** in the dev container, not the working tree of an active feature chat.
The picker refuses unclaimed dirty work and local commits. A feature chat squashes from its
start commit, so even agents editing different files must not share its checkout.

```bash
# Check the port without a model call or any real GitHub writes:
./bootstrap/check.sh

# Log in once if needed (credentials persist in the existing Docker volumes):
# pi → /login openai → Sign in with ChatGPT
# claude → /login
# gh auth status

# Work the real agent-ready queue. Pi is the default; one engine per clone:
./bootstrap/ralph-loop.sh
RALPH_ENGINE=claude ./bootstrap/ralph-loop.sh
```

`run-claude.sh` supplies `RALPH_LOOP_ID` from the clone's trailing number. Every clone needs a
unique ID; previews bind `3000 + RALPH_LOOP_ID`. The shell loop reads exported environment
variables, not `.env.claude` itself; the container launcher loads that file.

Keep API keys unset when using the subscription logins. Pi uses its ChatGPT login; a Claude
subscription goes only to the official Claude CLI, never to Pi or an SDK. Both CLIs are already
installed by the existing Docker setup.

| Setting | Default | Purpose |
| --- | --- | --- |
| `RALPH_ENGINE` | `pi` | `pi` or `claude` |
| `RALPH_SOFT_DEADLINE` | `1400` seconds | Stop at the next clean seam; hard ceiling is twice this |
| `RALPH_WAIT_SECONDS` | `300` | Wait while other loops hold claims |
| `RALPH_PAUSE_SECONDS` | `10` | Pause after an iteration |
| `RALPH_GATE_CMD` | unset | Explicit project gate override; otherwise `pnpm gate`, or foundation checks before package.json exists |

Only label issues you want built `agent-ready`. HITL issues stay unlabelled. Priority labels
`ralph-priority-N` put lower N first. To stop at an iteration boundary, write `status=DONE` to
`bootstrap/.ralph-status`. Ctrl-C follows INVICTUS behavior: if Pi itself exits with zero, the
loop may advance; interrupt again during the pause or use the status file.

## Kept from INVICTUS

- One fresh engine session per iteration, one claimed issue per clone; the plan and local
  issue-tagged commits carry progress across a kill.
- GitHub label claims, resume-own-claim first, real blocker parsing (including unlabelled HITL
  issues), priorities, claim re-read and lowest-ID tie-break, wait versus empty-queue exit.
- Soft deadline at a clean commit/dispatch seam with no live subagent; 2× SIGKILL backstop.
  Token-scoped ancestry identifies the owning engine, never an unrelated interactive session.
- A dedicated done script: clean tree, proof of work, no foreign commits, rebase, gate the exact
  tree, push, retry rejected pushes, archive the plan, close and release the claim.
- Blocking stashes unfinished work, parks local commits on `ralph/blocked-N-sha`, posts the
  question, changes labels and releases the claim. It does not leave half a slice on main.
- JSON issue/comment fetching, flow events, retro metrics, and git-plumbing log publication.
  Log publication pushes **only** `bootstrap/logs/flow-ID.jsonl` on top of origin/main; it cannot
  accidentally publish the worker's dirty or ungated code. This is the bootstrap's explicit
  telemetry-only push exception, not the Phase 2 pre-receive token gate.
- Pi's shared-resource links, skill loader, command-argument adapter, Claude hook bridge,
  fresh child tool, inherited parent model/thinking, browser-worker serialization and Linux
  parent-death/process-group supervision. Claude worker model hints remain Claude-only.
- The small-step TDD method, independent RED/GREEN writers, mirror-first architecture check,
  observed browser evidence and metric-driven loop retro. No new planning pipeline.

## Changed for DesignRalph

- Runtime paths are `bootstrap/`, trunk is `main`, docs use `AI-Info/`, and Pi is the default.
- New titles `[slug Slice N]` group by feature and fetch the PRD/decisions/test specs from git.
  Existing `[#PRD Slice N]` and standalone issues remain supported. The writer remains
  `packages/skills/prd-to-slices/scripts/create-slices.py`; integration tests cover that format.
- Gates delegate through `bootstrap/gate.sh`, not INVICTUS npm/Jest/evals/Supabase commands.
  A package.json with no `gate` script fails rather than silently using foundation-only checks.
- Local step commits are preserved for resume, then squashed to **one published slice commit**.
  An old issue-tagged commit in history is not enough to close an issue without new work.
- TDD/architecture/e2e skills use the Next.js/MySQL plan and actual repo patterns. Reader routes,
  seeded users, Supabase/RLS, Deno, Biome hooks and INVICTUS MCP authentication were not imported.
  There is no browser MCP configured yet; e2e verification can use the app's Playwright CLI.

## Added

- The independent `ralph-design-test-writer`: confirmed English spec → one Playwright RED test
  with its own data → local RED commit → freeze → a different agent implements. Other unit-test
  cycles keep INVICTUS's green-only commit rule. The final gate never publishes a RED slice.
- `design-tests.py` snapshots contracts before the engine starts and preserves them on resume.
  It reads ownership from the committed slice TOML and created-issue map. It checks frozen test
  hashes, all owned tests frozen, no unowned test additions, no new specs or slice manifests
  (only a finished chat adds those) and owned stub JSON removed. Hooks
  give early Write/Edit feedback; the gate also catches changes made through shell commands.
  This is integrity checking against mistakes, not a sandbox against a malicious agent.
- Feature/engine fields on flow events, strict handling of new untracked work, and deadline
  overrides for isolated testing. Existing event fields and metric definitions are retained.
- Pi hook errors/empty exit-2 denials fail closed; Claude tool denials propagate to Pi's tool
  exclusions, including MCP. Regression tests also exposed and fixed buffered child output and
  TERM-ignoring descendants surviving their group leader's exit.
- Offline regression coverage with bare local git remotes, a fake GitHub CLI and fake engines;
  actual Pi resource-discovery tests without model requests; Linux process-lifecycle tests.
  The shared PRD skill's description uses folded YAML so Pi can discover it too (same wording).

## Files and contracts

| File | Role |
| --- | --- |
| `ralph-loop.sh` | Driver and engine selection |
| `ralph-loop-pick.sh`, `ralph-blockers.sh` | Pick/claim/resume and dependency parser |
| `ralph-loop-done.sh`, `gate.sh` | Squash, rebase, verify, push and close |
| `ralph-loop-blocked.sh` | Park work and ask a human |
| `ralph-loop-kill-self.sh` | Token-scoped iteration kill |
| `ralph-loop-log.sh`, `ralph_flow.py` | Events, telemetry-only publication and metrics |
| `ralph-fetch-issue.sh` | Full issue/comments plus file-based contracts or legacy PRD |
| `design-tests.py` | `start`, per-test `freeze`, `check`, hook `guard`; `--help` for usage |
| `PROMPT.md`, `plan-TEMPLATE.md` | Fresh iteration prompt and resumable plan |
| `../.claude/hooks/ralph-*` | Seam kill, child flow and design-test write guard |
| `../.pi/README.md` | Pi resource sharing and adapter behavior |

Local runtime files (`.plan.md`, `.design-tests.json`, `.gate.log`, `.flow-ID.jsonl`,
`.seam-kill`, `.ralph-status`) are gitignored. Shared flow logs stay tracked. Do not copy the
reference project's logs, claims, plans, sessions or credentials.

Port or maintain the running loop **interactively**. A loop must not edit `bootstrap/`, its
hook scripts, Pi extensions or its own skills while executing them. Phase 0's live completion
criterion remains separate from passing isolated tests: each real engine must complete a
harness slice through the gated queue before that checkbox is marked done.
