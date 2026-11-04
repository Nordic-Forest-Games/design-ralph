# Harness build plan

Oct 29, 2026 · revised Nov 4, 2026 · @Cia

The plan ends at v1.0: a harness you install on a fresh server and use to take a new Next.js + MySQL app from design to deploy. Six phases (0–5) get there, three more (6–8) come after.

The target is `AI-Info/founder-vision.md`. Where the two disagree, the vision wins and this plan changes. Process weight is INVICTUS's: grill-me, a PRD cut into slices, the loop. A piece of RealEstate AI's pipeline comes in only when it is cheap.

## Decisions already made

These hold unless a phase produces evidence against them.

| Area | Decision |
| --- | --- |
| Purpose | Build new web apps from design to deploy. Not used on Klara or INVICTUS |
| Users | You first. Locked-down enterprise mode for non-developers comes after v1.0 |
| Product shape | One service, many projects you switch between. Each project is one app repo. Each feature gets one chat that runs grill-me, design, design tests, the PRD and the slices |
| App stack | Next.js + MySQL, from one template with auth, server-side authorization and the design kit |
| UI kit | Plain CSS: a CSS Module per component, with every colour, size and shadow a token in `tokens.css`. Interactive parts (menu, combobox, select, dialog, tooltip, toast, tabs) come from the template's `components/ui`, built on Base UI. No Tailwind or shadcn: agents write CSS fluently, so a dependency is worth it only for accessible behavior they would otherwise get subtly wrong |
| Harness stack | TypeScript throughout: Node orchestrator, a Next.js UI built from the same template, MySQL for slices, queue and events |
| Repos | This repo (DesignRalph) is the framework repo, a pnpm workspace. Each app is its own repo with a `harness.config.ts` |
| Form factor | A Docker compose service used in the browser, on your machine or a server. No Mac app: a server keeps the loop running overnight, and the same compose file runs on Docker Desktop |
| Distribution | npm packages + one OCI image (previews and workers) with the same version tag; `next` and `latest` channels |
| Design lane | Frontend first, then the backend by the Ralph loop. The chat edits the real app at the latest main. New UI is real components. Data and actions the backend lacks come from stub functions that read `.json` files. When the chat ends, the frontend is done and lands on main with its stubs. Everything on main is visible |
| Design tests | Written by the feature chat itself: a few key tests in one `tests.md`, each Arrange, Act and Assert in English with its own data. In the loop, a TDD writer turns each into a Playwright test and another agent makes it pass, so the implementer never writes its own test. A slice is done when its design tests and its other acceptance criteria pass |
| Slices | MySQL rows, not GitHub issues. Claims with `SKIP LOCKED` + leases, dependencies as rows |
| Integration | Trunk: main only. A feature chat works on main unpushed and lands as one commit at its finish. Rebase, gate, push. Only the gate pushes, enforced by a pre-receive token. Each slice lands as one commit, and the worker resolves its own rebase conflicts in the same iteration |
| Engines | Adapter interface. Claude Code CLI headless (`claude -p`) and Pi with OpenAI (the INVICTUS Pi lane). Engine per role in `harness.config.ts`: chat on Claude, loop on Pi by default. The Agent SDK only on the API-key lane; your own inner loop is optional |
| Chat transport | One long-lived `claude -p --input-format stream-json` process per chat. `claude -p --resume` per message forks the session while a background builder runs (*Chat transport spike*, Phase 1) |
| Credentials | Broker per worker. Your own apps: the Claude subscription through the official `claude` CLI only, or Pi on a ChatGPT login. Anyone else: API key (Anthropic, Bedrock, OpenRouter). Never both set |
| Decision profiles | TBD |
| Kill policy | In the iteration runner: soft kill at a seam (time, context, compaction) + hard container kill |
| Sandboxes | Interface. Docker now, gVisor next, Kata/Firecracker only for multi-tenant |
| Telemetry | Every event tagged with project, feature, harness\_version, engine, model and mode, in one central store |
| Self-building | The harness repo is a project inside a running release of the harness. The code being changed never runs the loop that changes it |

## Architecture

Three places run code: the browser, the harness app and the containers. MySQL and git only hold state, and every model call leaves the host.

&#91;embedded content: where code runs · one host, three outside services\]

```mermaid
flowchart LR
  B["Browser<br/>projects, chat, preview, tweaks"]
  subgraph host["Your Docker host"]
    H["Harness app<br/>UI, orchestrator, preview proxy"]
    DB[("MySQL<br/>harness DB, one DB per container")]
    PV["Preview containers<br/>one per open chat: next dev + chat agent"]
    W["Worker containers<br/>one per slice, full app"]
    G[("Git repos<br/>bare repo per app; only the gate pushes main")]
  end
  M["Model APIs<br/>Claude via the CLI, OpenAI via Pi"]
  GH["GitHub<br/>push mirror"]
  AH["App hosting<br/>the released app"]
  B <--> H
  H --> DB
  H -->|"starts, stops, streams the chat"| PV
  H -->|starts and stops| W
  PV -->|"main: one commit per chat, through the lock gate"| G
  W <-->|"pull, push via the gate"| G
  PV --> M
  W --> M
  G --> GH
  G --> AH
```

The harness app is the only thing that talks to Docker, and it proxies each preview to the browser. The chat agent runs inside its preview container, next to the `next dev` it edits, so a change shows in the preview within seconds.

&#91;embedded content: feature chat and build loop · one chat per feature, slices in the background\]

```mermaid
flowchart TD
  subgraph chat["Feature chat: one per feature, while you watch"]
    GR["Grill-me<br/>UI questions, recommended answers"] <--> FB["Frontend builder<br/>one at a time, in the background"]
    FB --> BK["Bake tweaks"]
    BK --> DT["Design tests<br/>Arrange, Act, Assert in tests.md"]
    DT --> BG["Backend grill<br/>every stub specified"]
    BG --> PR["PRD and slices<br/>each slice replaces stubs"]
  end
  PR -->|"finish: one commit"| MAIN["main<br/>frontend with stubs"]
  PR -->|"finish: label ready"| Q["Slice queue<br/>GitHub issues, then MySQL rows from Phase 2"]
  subgraph build["Build loop: hours, unattended"]
    WK["Worker<br/>real backend, own unit tests"] --> GT["Gate<br/>design tests, criteria, one commit"]
  end
  Q -->|next ready slice| WK
  GT --> MAIN
  GT --> SV["Status view<br/>slices, stubs left"]
  GT -->|"blocked: question"| GR
```

Finishing a chat puts the frontend on main as one commit, then marks its slices ready. Each slice turns stubs into a real backend and lands as one commit. A blocked slice asks its question in the chat it came from.

&#91;embedded content: framework and apps · the improvement loop\]

```mermaid
flowchart LR
  R["Framework repo<br/>orchestrator, UI, skills"] --> REL["Release<br/>npm packages + image"] --> APPS["Your apps<br/>pinned version, own config"]
  APPS -->|every iteration| EV["Event store<br/>tagged project and version"]
  EV --> RT["Retro job<br/>one change with a check"]
  RT --> FQ["Framework queue<br/>built by last stable release"]
  FQ -->|fixed in the harness| R
```

Apps upgrade only through a release: `next` on one app first, then `latest`. The code being changed never runs the loop that changes it.

&#91;embedded content: credential lanes · subscription vs API key\]

```mermaid
flowchart LR
  BR["Credential broker<br/>one per worker"]
  BR --> SUB["Subscription login<br/>claude CLI, Pi on ChatGPT"] --> OWN["Your own apps<br/>personal use only"]
  BR --> KEY["API key<br/>Anthropic, Bedrock, OpenRouter"] --> OTH["Other users<br/>clients, enterprise tenants"]
  KEY -.- NOTE["Set next to an OAuth token, the API key wins and is billed"]
```

All workers on one subscription share its rate limits, so the scheduler pauses the queue on rate-limit errors instead of retrying.

A Claude subscription login works only in Anthropic's own `claude` CLI. Anthropic's terms (Feb 2026) limit consumer OAuth to Claude Code and claude.ai, and the Agent SDK docs forbid offering claude.ai login in SDK-built agents. So the Agent SDK and Pi never get a Claude subscription token. Pi on a ChatGPT login is reported as allowed by OpenAI, but runs on a private Codex backend that can change without notice. Re-check both before Phase 1.

## The feature chat

One chat per feature, run by the `feature-chat` skill. It runs in the feature's preview container, works on main without pushing, and keeps one engine session from the first message to queued slices. The chat holds the conversation; subagents build the UI and write the tests, so one context window can hold a whole feature. When it starts to break, splitting it up is a later phase's question.

| Stage | What happens | Output |
| --- | --- | --- |
| Start | "New feature" in a project. The chat pulls main, records the start commit and starts a preview | Chat and preview |
| Frontend | grill-me asks about what the user sees, one question at a time with a recommended answer, and decides craft itself. As each piece's decisions lock, a `frontend-builder` subagent (Sonnet, high effort) builds it in the background while the chat moves on, one builder at a time, one local commit per piece. Three variants as one select tweak, tweaks for quick changes, a declared stub for every data need or action. Ends when the UI is set and no UI question is open; then the tweaks are baked | UI code, stub functions, stub JSON, `decisions.md` |
| Design tests, then backend | The chat proposes the few tests that prove the feature, usually 3 to 6, and once you confirm the list, writes them itself into one `tests.md`: Arrange, Act and Assert in English with exact values. No test code and no subagent: it takes minutes. Then the chat grills the backend stub by stub until every decision is locked: that is the backend spec. A backend answer that changes a test updates it | `tests.md`, the rest of `decisions.md` |
| PRD and slices | `prd-to-slices` writes the PRD and cuts vertical slices for parallel loops. Each slice replaces one or more stubs with the real backend, owns the design tests it must turn green, and lists its other acceptance criteria and `blocked_by` | `prd.md`, `slices.toml` |
| Finish | Create the slices unlabelled, write `design.md`, squash the chat to one commit, rebase, run the lock gate, push to main, then label the slices ready. No approve button | Frontend on main with its stubs, slices queued |

No question stays open at the finish, and nothing is deferred to the loop: it has nobody to ask.

After the finish:
- Questions from blocked slices come back into the same chat.
- The chat can reopen design. The change lands as another commit, and new stubs become new slices.
- A chat that ends with no stubs needs no slices, and the finish lands it. This replaces the old router between the design and build lanes.

### Overlay in the preview

| Feature | How |
| --- | --- |
| Tweaks | `useTweak(key, spec)` in components: slider, toggle, select, color, text. The design kit draws the popup panel and writes the values to `tweaks.json`; changes apply live, with no agent turn. The end of the frontend stage bakes them into code, so main never holds a tweak |
| Variants | One `select` tweak inside the real page, not a separate canvas |
| Click to select | Design-mode builds stamp each element with `data-src="file:line"`. A click sends it and the component name to the chat input; shift-click picks several |
| Inline text edit | Writes straight to the stub JSON, with no agent turn |
| Stub outline | Stubbed parts are outlined in design mode, so you see what is real |
| History | One local commit per builder piece; undo reverts a piece. The finish squashes them into one |

The agent exposes 2–5 tweaks on each new component and never asks you for a value a tweak could set. Panel state stays out of the chat prompt: Claude Design users report the agent mixing tweak values up with chat instructions.

### Stub data and test data

| | Stub data | Test data |
| --- | --- | --- |
| Purpose | What the preview shows while the backend doesn't exist | Known inputs and answers for design tests: 1500 + 200 → 1700 |
| Lives in | `stubs/<slug>/*.json`, read only through stub functions | Inside each test in `docs/features/<slug>/tests.md` |
| Used by | The preview | Design tests: the Arrange step sets it up through the UI or the test seed step, the Assert step checks its expected values |
| Lifetime | Deleted when a slice replaces the stub | Permanent |

Assertions never use stub data. A test arranges its data through the UI, or through the app's test seed step, which each slice extends for its own tables.

There is no `.fixme`. Each slice owns some design tests, and its issue carries them word for word. In the slice's iteration, a TDD writer (the RED agent) turns each owned test into `tests/design/<slug>/T<n>-*.spec.ts` and commits it, then the implementing agent makes it pass without touching it. The gate runs only the tests of done slices plus the current one. `tests.md` stays byte for byte as confirmed in the chat, and test files as the RED agent committed them, so both integrity checks are hash compares.

## How the harness gets built

Nothing is nested. There are two separate things:
- **The running service:** a release image, say v0.1, running with Docker compose on your host. It never runs from a working copy.
- **The harness repo:** this repo. The service registers it as a project like any app, keeps its own bare repo, and push-mirrors it to GitHub. Code0 in the dev container is just another clone: `git pull` shows what the loop did.

The steps:

1. **Bootstrap (Phases 0–3).** Copy `ralph/`, the hooks, the skills and the Pi lane from INVICTUS into `bootstrap/`, with GitHub issues as the queue as today. The bootstrap loop runs on both engines: `RALPH_ENGINE=claude` and `RALPH_ENGINE=pi`. Delete the folder when Phase 3 is done.

   The Pi lane is INVICTUS's `.pi/` (see its `README.md`). Claude's files stay the single source and `.pi/` only adapts them:
   - `skills/`, `prompts/` and `agents/` are symlinks into `.claude/`
   - `extensions/claude-hooks` runs the hooks from `.claude/settings.json` on Pi events, which gives Pi the seam kill and the commit gate
   - `extensions/ralph-subagents` is the `subagent` tool: a fresh `pi` child per task, killed with its parent
   - `extensions/skill` and `extensions/command-arguments` make `/ralph-tdd 95`-style prompts work as in Claude
   - `settings.json` pins the OpenAI model and thinking level. The ChatGPT login lives in the shared `pi-agent` volume

   Pi and its volume are already in this repo's dev container (`docker_setup/setup-pi.sh`, `update-pi.sh`).
2. **Frontend first (Phase 0).** This terminal is the chat, and `next dev` in the dev container is the preview. Design the feature chat screen first, with stubs, and land it on main with its PRD and slices. The bootstrap loop builds the foundations and then that working chat in Phase 1. The other screens are designed inside it, not a prerequisite for using it.
3. **Design on itself (from v0.1).** v0.1 runs on the host, and harness features are designed in its own chats. Until Phase 2, their slices go to GitHub issues for the bootstrap loop.
4. **Build on itself (from v0.3).** The harness repo's queue is worked by the last tagged release, never by the code being changed.
5. **Release cycle.** Tag, build the image, then `harness upgrade` restarts the service on the new tag. The data volumes (MySQL, repos, chat sessions) persist.
6. **Pilot app (from Phase 1).** Pick one real new app. It is designed in v0.1, built by the TypeScript loop from Phase 2, and runs on `latest`. From Phase 1 on, a phase is done only when its criteria pass on the pilot, not just on the sample app.
7. **Playground.** A throwaway app that runs `next` builds and dev-mode experiments.

Until Phase 1 ships the chat, you author with the ported skills in this terminal.

## Repo layout

| Path | Holds |
| --- | --- |
| `packages/orchestrator` | Scheduler, sandbox provider, engine adapters, preview manager, chat sessions, gate runner, API |
| `packages/ui` | The harness web app, built from the template |
| `packages/design-kit` | Design mode, stub helper, tweak hook and panel, source stamping, design-test helpers |
| `packages/skills` | Skills and subagents the harness runs in chats and workers: grill-me, feature-chat, prd-to-slices, the `frontend-builder` subagent, ralph-tdd, the workers. Linked into this repo's `.claude/skills` and `.claude/agents`, so this terminal and the bootstrap loop use the same files |
| `packages/cli` | The `harness` command |
| `packages/config` | The `harness.config.ts` schema |
| `packages/worker-image` | The one OCI image for previews and workers |
| `templates/next-mysql` | The app template |
| `fixtures/sample-app` | Made from the template, with seeded slices |
| `bootstrap/` | The INVICTUS loop and Pi lane, deleted after Phase 3 |

## Data model

The harness database:

| Table | Holds |
| --- | --- |
| `project` | Repo, template version, engine per role |
| `feature` | Project, number (one sequence per project, given out at "New feature"), slug, stage (designing, building, done), chat session |
| `decision` | Feature, number, question, answer, why |
| `design_test` | Feature, T number, title, owning slice, `tests.md` hash at the finish, test file and its hash at RED |
| `prd` | Feature, version, markdown |
| `slice` | Feature, title, body, acceptance criteria, stubs it replaces, size, status, attempts |
| `slice_dep` | `blocked_by` edges |
| `claim` | Lease, worker, heartbeat |
| `question` | Blocked slice, question, answer |
| `event` | Event schema v1 |

In each app repo: `docs/features/<slug>/{prd,decisions,tests}.md`, `stubs/<slug>/`, and `tests/design/<slug>/`, which the loop's RED agents write. A slug is the feature's three-digit number and at least three words, `003-invoice-line-totals`, so features sort in order and names stay distinct. Workers read the PRD and decisions through git; the orchestrator hands them the slice.

## The gate

The gate runs in the worker container after each slice, in this order. Any failure parks the slice.

1. Squash the slice to one commit and rebase on main. The worker resolves conflicts in the same iteration; after N conflicts the slice is blocked.
2. Typecheck, lint and unit tests.
3. Design tests unchanged: `tests.md` matches its hash at the chat's finish, and each test file matches its hash at the RED commit.
4. Design tests pass in real mode: those of done slices plus this slice's, with this slice's stubs gone.
5. Each other acceptance criterion names the test that proves it, and that test passes.
6. Stubs: the slice removed the stubs it owns.
7. Test integrity (from Phase 3): no deleted or skipped tests and no fewer assertions, unless you approved it.
8. Push to main with the gate token and the slice trailer.

The lock gate at a chat's finish runs step 2 and the existing design tests.

## Phase overview

&#91;embedded content: roadmap · 9 phases, v1.0 after Phase 5\]

```mermaid
flowchart TD
  P0["Phase 0 · Foundations and chat design<br/>Skills, design kit, bootstrap loop, chat screen with stubs"] --> G0{"Ready to build the chat<br/>Chat designed and its backend slices queued"}
  G0 --> P1["Phase 1 · Feature chat<br/>Projects, preview, chat, overlay, design tests, finish"] --> G1{"Starts in the browser (v0.1)<br/>Pilot feature from first message to queued slices"}
  G1 --> P2["Phase 2 · One unattended slice<br/>MySQL queue, worker, both engines, gate, status view"] --> G2{"Built unattended (v0.2)<br/>A pilot feature built, no stubs left"}
  G2 --> P3["Phase 3 · Fleet and kill policy<br/>Parallel workers, seam and context kills, metrics"] --> G3{"Builds itself (v0.3)<br/>4 workers, 50 runs, no flakes"}
  G3 --> P4["Phase 4 · Off the terminal<br/>Inbox, commit graph, overview, logs"] --> G4{"Daily work in the UI (v0.4)<br/>A week without terminal or GitHub"}
  G4 --> P5["Phase 5 · Release and v1.0<br/>Release job, review bot, deploy, init and upgrade"] --> G5{"v1.0 distributable<br/>Fresh VPS to live app via README"}
  subgraph after["After v1.0"]
    P6["Phase 6 · Models and self-improvement<br/>Model per role, cross-project retro, canary releases"] --> G6{"Self-improving<br/>A retro change improves a metric"}
    G6 --> P7["Phase 7 · Lockdown mode<br/>No web tools, default-deny egress, package allowlist, OIDC"] --> G7{"Enterprise pilot<br/>Red-team checklist passes"}
    G7 --> P8["Phase 8 · Scale-out<br/>Several hosts, microVM provider, Forgejo"] --> G8{"More hosts<br/>Second host, no core changes"}
  end
  G5 --> P6
```

Each diamond is a gate. The next phase starts only when its criteria pass, from Phase 1 on with the pilot app.

## Phase 0: Foundations and the harness frontend

Goal: the foundations and the designed feature chat screen, with stubs and queued backend slices. Get to the first usable chat without waiting for the rest of the harness frontend.

**Order of work**

Frontend first, then the backend by the Ralph loop.

1. Port grill-me from INVICTUS, and merge its write-a-prd and prd-to-issues into `prd-to-slices`, in `packages/skills`, with the INVICTUS paths removed and the decision log kept. Write the `feature-chat` skill, its `frontend-builder` subagent and its design-test format. Done interactively in this terminal.
2. Port the INVICTUS loop into `bootstrap/` and its Pi adapters into `.pi/`, and run one slice on each engine. Pi reads the same skills, prompts, agents and hooks as Claude. The port can proceed while step 1 is being validated.
3. Build the workspace, the template's frontend and design kit v0 interactively, and make `packages/ui` from them. This can run in parallel with the bootstrap port, in another clone.
4. Design the feature chat screen in `packages/ui`, with stubs (below), plus only the navigation needed to reach it. Do not wait for the projects, status, inbox, overview or settings designs.
5. Finish that chat with its PRD and slices, queued for the bootstrap loop. Build the minimum foundations, then prioritize chat transport, preview and click-to-select in Phase 1. Design the remaining screens inside the working chat.
6. The bootstrap loop builds the backend: the template's auth, MySQL and gate, the event schema and the migrations, then Phase 1.

**Build**

- `feature-chat` skill with its `frontend-builder` subagent, running the stages in *The feature chat*. From RealEstate AI's `ralph-design` it takes only:
  - three different variants before any critique
  - every faked mechanism declared as a stub
  - the five states: empty, loading, error, partial, success
  - precedence: your words, then the existing system, then the agent's taste

  From Anthropic's `frontend-design` it takes the quality floor and the list of generic-UI tells. No nodes, track claims, flags or branch scripts.
- Workspace with the packages in *Repo layout*. Vitest, CI, Changesets
- App template `templates/next-mysql`: Next.js, MySQL, auth, roles, server-side authorization, database access only from server code, Vitest, Playwright, a `gate` script, a test seed step, the design kit. Agents in an app get the skills from outside the repo, such as the image's user-level skills, never as symlinks inside it: Turbopack crashes on files outside the project root
- Design kit v0:
  - design mode
  - a stub helper (one function per data need or action) and the stub outline. Action stubs echo their input, and the overlay switches a stub's state without a restart
  - `useTweak` with an in-page panel that writes `tweaks.json` through a route that exists only in design mode
  - `data-src` stamping. Alt-click copies `file:line` until Phase 1's chat can receive it
  - design-test conventions: where RED agents write the tests from `tests.md`, and tags
- `fixtures/sample-app` made from the template, plus 10 seeded slices of about 15 minutes each
- Event schema v1 as TypeScript types + MySQL tables: your current event phases plus project, feature, harness\_version, engine, model, mode, cost and context tokens
- Harness database migrations for the tables in *Data model*

**The frontend design session**

- This terminal is the chat, running Claude Code with `feature-chat`. `next dev` in the dev container is the preview at `localhost:$((3000 + RALPH_LOOP_ID))`. Every port a clone binds on the host is a base plus `RALPH_LOOP_ID`, which `run-claude.sh` takes from the clone folder's trailing number, as in INVICTUS (3000 + id) and RealEstate (D17), so sibling clones never collide. The container already runs with `--network host`; on Docker Desktop for Mac, host networking must also be on (Settings → Resources → Network).
- First screen: the feature chat with preview, overlay and stages, and the minimal navigation needed to open it. The projects list and switching, a project's main view, status, inbox, overview, settings and credentials remain the frontend roadmap; their full designs do not block Phase 1.
- Output: the chat screen with stubs, decision log, design tests, PRD and backend slices, landed on main like any finished chat.

**Deliverable:** the chat screen clickable with stubs and its backend slices queued, plus the foundations and a template whose gate passes. Phase 1 builds the usable chat before the remaining screens are designed; those are designed inside v0.1 and implemented in their owning phases.

**Done when**

- [ ] The feature chat screen can be reached in `packages/ui`, with stub data, and its PRD and backend slices are queued; the other screen designs are not a Phase 0 gate
- [ ] `docker compose up` starts the template app + MySQL, and its gate script passes
- [ ] Event schema v1 is written down and the migrations apply to an empty MySQL
- [ ] The bootstrap loop has closed at least one harness slice on each engine

## Phase 1: Feature chat

Goal: design a feature in the browser, from first message to queued slices, in one chat.

Build the first usable chat (start/stream/stop, preview and selection) before designing the rest of the frontend. Use it to design the remaining screens, including the projects and login flows needed to complete v0.1. This intermediate milestone is not the full Phase 1 release gate.

**Build**

- Harness app in `packages/ui` with a single-user login. Projects list: create a project from the template, and switch between ongoing projects
- Preview manager: one preview container per open chat, from image v0 (Node, git, Claude Code, Playwright browsers, skills).
  - It runs `next dev` in design mode against its own database, cloned from the app's migrated and seeded template.
  - The harness proxy routes it to the browser, HMR websockets included.
  - It stops when idle and restarts when the chat opens.
- A main view per project: the app at main, with the stub outlines on or off
- Chat sessions: the chat agent is one long-lived `claude -p --input-format stream-json --output-format stream-json --permission-prompt-tool stdio` process per chat, in the preview container, streamed to the browser over SSE. The evidence is in *Chat transport spike* below.
  - Its session files live on a volume per feature. After a crash or an idle stop, a new process continues with `--resume <session-id>`.
  - One process per session at a time. A second process on the same session forks the history.
  - No idle stop while a background task runs: the resumed session marks that task as stopped and its result is lost. The stream's `task_started` and `task_notification` events show what is running.
  - The stop button sends an `interrupt` control request. The turn ends and the session stays alive.
  - Questions with options arrive as a `can_use_tool` control request for `AskUserQuestion` and render as buttons. The answer goes back as `updatedInput.answers`, keyed by question text.
- The overlay from *Overlay in the preview*, with click-to-select sending to the chat input
- Fence: a PreToolUse hook lets the chat agent write only frontend code, stubs and `docs/features/<slug>/`. Backend files are blocked
- The finish as described in *The feature chat*. It runs when the chat's stages are done; there is no separate approve step. Until Phase 2, slices go to GitHub issues for the bootstrap loop through prd-to-slices' `create-slices.py`
- Preview containers get the Claude login from one read-only volume; the full broker comes in Phase 2
- Release v0.1 as an image, run it on the host, and register this repo and the pilot app

**Chat transport spike** (Nov 4, Claude Code 2.1.318, Sonnet)

| Check | `claude -p --resume` per message | One stream-json process per chat |
| --- | --- | --- |
| Talk while a background subagent runs | Fails. The process stays alive until the subagent finishes and holds back its `result` until then. A second process on the same session forks the history and sees the subagent as stopped | Works. A question got its answer in 1.5 s while the subagent ran, and the subagent's completion started a turn on its own |
| Question with options | Not tested | `can_use_tool` control request with the questions and options; answering it continues the turn |
| Stop button | Kill the process | `interrupt` control request: the turn ends, and the next message still has the full history |
| Resume after `SIGKILL` | Works, same session id | Works the same way: a new process with `--resume` |
| First token after sending | 1.3–1.8 s, process start included | 1.0–1.7 s |

**Deliverable:** v0.1. Features start in the browser.

**Done when**

- [ ] A pilot feature goes from first message to queued slices in one chat, with each change visible in the preview within seconds
- [ ] A tweak changes the preview live with no agent turn, and the bake writes its value into the code
- [ ] The finished feature is on main with its stubs, and every design test is owned by a slice
- [ ] One harness feature is designed in v0.1 itself and built by the bootstrap loop
- [ ] Switching between two projects keeps each one's chats and previews

## Phase 2: One unattended slice

Goal: the loop in TypeScript. Slices from MySQL, one worker, both engines, the gate and the push to main.

&#91;embedded content: one iteration · claim to push, with kill points\]

```mermaid
flowchart LR
  CL["Claim slice<br/>with a lease"] --> SB["Start sandbox<br/>fresh container"] --> EN["Engine session<br/>plan, RED, GREEN, replace stubs"]
  EN -->|after each step| SC["Seam check<br/>deadline, context"]
  SC -->|keep going| EN
  SC --> ST["Stop at seam<br/>back to ready, work kept"]
  ST -->|next iteration| CL
  EN --> GT{"Gate passes?"}
  GT -->|passes| PC["Squash, push, close<br/>only the gate"]
  GT -->|fails| PK["Park and ask<br/>question to the chat"]
```

The seam check runs only when no subagent is live and the tree is clean. If a session hangs, the hard ceiling kills the container and the expired lease returns the slice to ready.

**Build**

- The finish writes the PRD, decisions, design tests and slices to MySQL instead of GitHub. The chat shows the slices once before they queue, and you can edit or drop them
- Slice linter before queueing. It flags:
  - a design test that no slice owns
  - a slice with no stub and no criterion
  - an unlisted prerequisite: a file or table that another open slice creates
  - an oversized slice
- Scheduler: claims a ready slice whose dependencies are done (`SKIP LOCKED`), lease + heartbeat, reclaims expired leases
- `SandboxProvider` interface with `DockerProvider` (dockerode). Image v1 adds Pi and the Pi lane's extensions
- `Engine` interface with two adapters: the Claude CLI (`claude -p --output-format stream-json`) and Pi. Iteration runner. Cost per iteration from the engine's result, and a budget cap
- Ported skills: ralph-tdd, the RED/GREEN worker, the e2e worker. A worker:
  - reads its slice, the PRD, the decisions and the design tests it owns
  - first has a RED agent turn the owned design tests into Playwright tests and commit them, failing
  - then replaces its stubs until they pass, and may add its own unit tests
  - never edits `tests.md`, and the implementing agent never edits a design test. A hook blocks it and the gate checks it
- Gate runner: *The gate*. When blocked, it parks the branch, sets `needs_human` and posts the question in the feature chat
- Bare git repo per app on the host, push-mirrored to GitHub. The pre-receive hook accepts main pushes only with the gate token and a slice trailer
- Credential broker with the subscription lane: the `claude` CLI login and Pi's ChatGPT login
- Status view v0. Per project, it shows features by stage, slices by status, stubs left and design tests passing
- CLI: `harness run --project`, `harness slice add <file.json>`, `harness status`

**Deliverable:** v0.2. One worker runs overnight on the pilot.

**Done when**

- [ ] All slices of a pilot feature reach done with no manual step, and the feature has no stubs left
- [ ] All 10 seeded sample-app slices reach done
- [ ] Gate pass rate is at least 0.9, and every iteration has a recorded cost
- [ ] A worker's edit to a design test fails the gate
- [ ] A slice with a missing prerequisite ends as blocked, with a parked branch and its question in the feature chat
- [ ] Killing the orchestrator mid-run and restarting it loses no work (the lease is reclaimed)
- [ ] Each engine (Claude CLI, Pi) has finished at least one slice

Not yet: parallel workers.

## Phase 3: Fleet and kill policy

Goal: several workers at once, killed only at safe points. From here the harness builds itself.

**Build**

- N concurrent workers with a per-host limit, shared by all projects: the next ready slice from any project is claimed first
- Kill policy in the runner: soft deadline at a seam, context threshold, compaction as a kill signal, hard `kill()` at twice the soft deadline. Outcomes: exited, seam\_kill, context\_kill, hard\_kill
- One database per worker, cloned from a migrated template and dropped on exit. Fixed ports inside the container, Playwright in the same container
- Hooks report to the orchestrator over HTTP, not through marker files
- Test-integrity check in the gate: deleted or skipped tests, or fewer assertions, fail the gate unless approved
- Rate-limit errors pause the queue, per engine. A retry cap per slice: blocked after N failed gates or N rebase conflicts
- Metrics ported from `ralph_flow.py`: queue\_h, work\_h, gate pass rate, kill rates, cost per slice, per project and in total

**Deliverable:** v0.3, which builds the harness itself.

**Done when**

- [ ] 4 workers, 50 iterations: no port or shared-database flakes
- [ ] Every iteration has an outcome class, and no subagent work is lost to a kill, on both engines
- [ ] Two projects run overnight at the same time, and both finish their slices
- [ ] `bootstrap/` is deleted and v0.3 works the harness repo's own queue

## Phase 4: Off the terminal

Goal: run and follow all daily work from the browser, and keep the queue fed.

**Build**

- Needs-human inbox, replacing `decision-ui`: every open question across features on one page. Each answer goes to its feature chat, and the slice returns to ready
- Commit graph with one lane per worker, an overnight timeline, and an iteration drill-down: diff, gate log, cost, transcript summary
- Overview across all projects: slices done, in progress and blocked, queue and work time, gate pass rate, kill rates, and cost per slice, per project and per day
- Iteration log, searchable across projects: events, gate output, transcript summary
- Start, pause and stop loops. Live updates over SSE

**Deliverable:** v0.4, with the UI as your daily surface.

**Done when**

- [ ] A week of running the pilot and the harness itself without opening a terminal or GitHub for daily work
- [ ] A blocked slice is answered in the inbox and reaches done with no other intervention
- [ ] For any night and any project, the overview shows what finished, what blocked and what it cost, without opening a log file
- [ ] Median queue time on the pilot is below twice the median work time (INVICTUS: 3.56 h in the queue vs 0.71 h of work)

## Phase 5: Release and v1.0

Goal: ship a running app from the UI, and make the harness installable on a new server. This phase completes the distributable product.

**Build: release**

- Release job: build the app image from main, run the full suite, the review bot and an anonymous-access probe, tag, then wait for approval in the UI
- Review bot: read-only, a different model family from the builder. It files follow-up slices or sends a slice to `needs_human`, and its precision is tracked
- Deploy to a container on the same host with domain + TLS, and rollback to the previous tag

**Build: distribution**

- `npx @you/harness init` creates a new app from the template, with `harness.config.ts`
- `harness up`: a compose file with the harness app, MySQL and the git server
- Credential setup in the UI (Claude login, ChatGPT login for Pi), with a warning before expiry
- npm packages + image published with the same tag, `next` and `latest` channels, and `harness upgrade` with config migrations
- Central telemetry for all projects. A README and a getting-started guide

**Deliverable:** v1.0.

**Done when**

- [ ] The pilot app is released to production through the UI approval, and rollback has been tested once
- [ ] On a fresh VPS, a new app goes from `init` to a deployed first feature by following only the README
- [ ] An upgrade from 1.0 to 1.0.1 is applied to the pilot with `harness upgrade`

## After v1.0: Phases 6–8

These phases add model choice, enterprise lockdown and more hosts. None of them is needed to use the harness on your own new apps.

### Phase 6: Models and self-improvement

- Model per role in `harness.config.ts`: chat, authoring, worker, reviewer. The engine per role exists from Phase 1
- OpenRouter and Ollama models through the Pi adapter. Your own inner agent loop as an optional third adapter
- Cross-project retro: picks one bottleneck, proposes one change with a falsifiable check, and records it as an experiment that ships on `next` first

**Done when**

- [ ] A retro-proposed change has improved a metric on a project other than the one it came from
- [ ] Cost per accepted slice has been compared across at least two models

### Phase 7: Lockdown mode (enterprise)

- gVisor runtime for every sandbox
- Image with managed settings that deny WebFetch and WebSearch
- Default-deny network egress, with a proxy that allows only the model endpoint, git and the package registry
- Verdaccio with no uplink as the package allowlist
- API-key lane only, OIDC login, separate tenants, a budget per tenant, an audit log
- A non-developer mode of the UI: chat, preview, inbox and status only

**Done when**

- [ ] A written red-team checklist passes: no web tools, no direct egress, no unapproved package installs
- [ ] One friendly office runs a pilot

### Phase 8: Scale-out

- The scheduler places sandboxes on several hosts
- Kata/Firecracker or a managed provider behind `SandboxProvider`
- Forgejo instead of bare repos once more than one person uses a project

**Done when**

- [ ] The per-host limit is measured, not estimated
- [ ] A second host is added with no changes outside the providers

## Rules for every phase

These keep later phases cheap and the loop safe without supervision.

- **Only the gate pushes main.** Agents never push main, change labels, merge or deploy.
- **The loop never edits the harness it runs on.** Framework changes reach apps only through a release.
- **Code enters and leaves a container through git.** No bind mounts of host folders. Only the harness app talks to Docker; no Docker socket inside a preview or worker.
- **Design tests come only from the feature chat**, as Arrange, Act and Assert in `tests.md`. In the loop, a RED agent writes each Playwright test and a different agent makes it pass. Nobody edits `tests.md`, the implementer never edits a test, and the gate compares both hashes.
- **The chat writes frontend only.** The fence hook blocks backend files during design.
- **Assertions never use stub data.** Each design test carries its own data.
- **No pixel or screenshot gates.** The approved UI is the code on main, and design tests check its behavior. Screenshots are only for the agent's own critique.
- **Hooks report over HTTP.** No marker files, so a hook works across a VM boundary.
- **MySQL is a network service.** One server, one database per container.
- **Images are plain OCI images** built from a Dockerfile.
- **One credential per worker.** `ANTHROPIC_API_KEY` is never set next to an OAuth token, and `OPENAI_API_KEY` never next to Pi's ChatGPT login: without the login Pi quietly falls back to the key and bills the API.
- **The event schema only grows.** Fields are added, never renamed or removed.
- **Gates don't depend on the model.** A weaker model shows up as gate failures, not as broken code on main.
- **Phase done = criteria checked in the event log**, then a tag and a changelog.

## Open decisions

Each one is settled at the start of the phase that needs it.

| Decision | Options | Settle by |
| --- | --- | --- |
| Server for the running service | Your existing Hetzner box, or a new VPS sized after the Phase 3 memory measurement | Phase 1 |
| Pilot app | Which new app runs on the harness from Phase 1 | Phase 1 |
| Preview routing | A subdomain per preview through the harness proxy, or a port per preview | Phase 1 |
| Pi headless mode | Print mode per iteration, or RPC mode | Phase 2 |
| Decision profiles | TBD | TBD |
| Release branch | How unfinished features are kept from users, for example a release branch. Until then everything on main is visible | Phase 5 |
| Trunk safety | Whether trunk-only breaks main too often, and what to add if it does (for example a pre-merge integration run) | When the event log shows it |
| Package registry | GitHub Packages or Verdaccio (needed in Phase 7 anyway) | Phase 5 |
| Package and CLI name | The npm scope and command name | Phase 5 |
| Git server | Bare repos with a GitHub mirror, or Forgejo once more than one person uses a project | Phase 5 or 8 |
| Enterprise inference | Anthropic API, Bedrock/Vertex in region, or a local model through Pi | Phase 7 |
