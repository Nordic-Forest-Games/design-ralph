# Harness build plan

Oct 29, 2026 · @Cia

The plan ends at v1.0: a harness you install on a fresh server and use to take a new Next.js + MySQL app from design to deploy. Seven phases (0–6) get there, three more (7–9) come after.

## Decisions already made

These hold unless a phase produces evidence against them.

| Area | Decision |
| --- | --- |
| Purpose | Build new web apps from design to deploy. Not used on Klara or INVICTUS |
| Users | You first. Locked-down enterprise mode for non-developers comes after v1.0 |
| App stack | Next.js + MySQL, from one template with auth and server-side authorization |
| Harness stack | TypeScript throughout: Node orchestrator, Next.js UI, MySQL for queue and events |
| Repos | Framework repo `harness/` (pnpm workspace). Each app is its own sibling repo with a `harness.config.ts` |
| Distribution | npm packages + worker OCI image with the same version tag; `next` and `latest` channels |
| Queue | MySQL rows, claims with `SKIP LOCKED` + leases, dependencies as rows instead of parsed markdown |
| Integration | Git master per app: rebase, gate, push. Only the gate pushes, enforced by a pre-receive token |
| Engines | Adapter interface. Claude Agent SDK and Pi first; your own inner loop is optional |
| Kill policy | In the iteration runner: soft kill at a seam (time, context, compaction) + hard container kill |
| Sandboxes | Interface. Docker now, gVisor next, Kata/Firecracker only for multi-tenant |
| Credentials | Broker per worker: subscription token for your apps, API key (Anthropic, Bedrock, OpenRouter) for anyone else. Never both set |
| Loops | Fast design loop (seconds) and slow build loop (hours), joined by "lock design" and a router |
| Telemetry | Every event tagged with project, harness\_version, engine, model and mode, in one central store |
| Self-building | The harness repo has its own queue, worked by the last stable harness release |

## Architecture

Three places run code: the browser, the harness app and the agent containers. MySQL and git only hold state, and every model call leaves the host.

&#91;embedded content: where code runs · one host, two outside services\]

```mermaid
flowchart LR
  B["Browser<br/>chat + preview"]
  subgraph host["Your Docker host"]
    H["Harness app<br/>UI, orchestrator, grill-me"]
    DB[("MySQL<br/>queue, events")]
    PV["Preview containers<br/>design agent + next dev"]
    W["Worker containers<br/>one per slice, full app"]
    G[("Git repos<br/>bare repo per app; only the gate pushes master")]
  end
  M["Model API<br/>every agent"]
  AH["App hosting<br/>the released app"]
  B --> H
  H --> DB
  H -->|starts and stops| PV
  H -->|starts and stops| W
  H -->|"design branch, plan.md"| G
  G -->|pull| PV
  W <-->|"pull, push via the gate"| G
  PV -->|live preview| B
  H -->|"grill-me, authoring"| M
  W --> M
  G --> AH
```

The harness app starts and stops both kinds of container and pushes the design branch and plan. Containers pull from git, workers push to master only through the gate, and releases go from git to app hosting.

&#91;embedded content: two loops · design in seconds, build in hours\]

```mermaid
flowchart TD
  subgraph fast["Fast loop: seconds, while you watch"]
    C["Chat panel<br/>click to comment, type"] --> D["Design agent<br/>one session, design/ only"] --> P["Live preview<br/>next dev, reloads in seconds"]
  end
  A["Authoring agent<br/>PRD, questions, slices"]
  Q["Slice queue<br/>MySQL rows with leases"]
  subgraph slow["Slow loop: hours, unattended"]
    W["Worker iteration<br/>plan, RED, GREEN, review"] --> GT["Done gate<br/>rebase, tests, push"] --> CV["Checkpoint view<br/>commit graph, cost, inbox"]
  end
  D -->|lock design| A
  A --> Q
  Q -->|next ready slice| W
  CV -->|your answers| C
```

Locking a design hands it to authoring. A failed gate sends the slice to your inbox, and your answer or a new chat request goes back into the loop through the router.

&#91;embedded content: framework and apps · the improvement loop\]

```mermaid
flowchart LR
  R["Framework repo<br/>orchestrator, UI, skills"] --> REL["Release<br/>npm packages + worker image"] --> APPS["Your apps<br/>pinned version, own config"]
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
  BR --> SUB["Subscription token<br/>Claude setup-token, Codex login"] --> OWN["Your own apps<br/>personal use is allowed"]
  BR --> KEY["API key<br/>Anthropic, Bedrock, OpenRouter"] --> OTH["Other users<br/>clients, enterprise tenants"]
  KEY -.- NOTE["Set next to an OAuth token, the API key wins and is billed"]
```

All workers on one subscription share its rate limits, so the scheduler pauses the queue on rate-limit errors instead of retrying.

## How the harness gets built

Your existing Ralph loop builds Phases 0–2. From Phase 3 on, the harness builds itself, and a real new app (the pilot) runs on it.

1. **Bootstrap (Phases 0–2).** Copy `ralph/`, the hooks and the skills from INVICTUS into `harness/bootstrap/`, with GitHub issues as the queue as today. Delete the folder when Phase 2 is done.
2. **Self-hosting (from Phase 3).** Tag v0.2 after Phase 2. From then on, the harness repo's queue is worked by the last tagged release, never by the code being changed.
3. **Pilot app (from Phase 3).** Pick one real new app. It runs on `latest`. From Phase 3 on, a phase is done only when its criteria pass on the pilot, not just on the sample app.
4. **Playground.** A throwaway app that runs `next` builds and dev-mode experiments.

Until Phase 4 replaces them, you author the harness's own PRDs and slices with your current grill-me, write-a-prd and prd-to-issues skills.

## Phase overview

&#91;embedded content: roadmap · 10 phases, v1.0 after Phase 6\]

```mermaid
flowchart TD
  P0["Phase 0 · Foundations<br/>Repo, app template, event schema, bootstrap loop"] --> G0{"Ready to build<br/>Template app passes its gate"}
  G0 --> P1["Phase 1 · One unattended slice<br/>Scheduler, Docker worker, Claude adapter, gate runner, CLI"] --> G1{"First unattended slice<br/>10 slices done, pass rate ≥ 0.9"}
  G1 --> P2["Phase 2 · Fleet and kill policy<br/>Parallel workers, seam and context kills, Pi adapter"] --> G2{"Builds itself (v0.2)<br/>4 workers, 50 runs, no flakes"}
  G2 --> P3["Phase 3 · Off the terminal<br/>Board, overview, logs, inbox, commit graph; pilot app"] --> G3{"Daily work in the UI (v0.3)<br/>A week without terminal or GitHub"}
  G3 --> P4["Phase 4 · Authoring front door<br/>Grill, PRD and slices in the UI, slice linter"] --> G4{"Queue kept fed (v0.4)<br/>Queue time under 2× work time"}
  G4 --> P5["Phase 5 · Design first<br/>Chat, live preview, lock design, router"] --> G5{"Starts in the canvas (v0.5)<br/>Locked design in one sitting"}
  G5 --> P6["Phase 6 · Release and v1.0<br/>Release job, review bot, deploy, init and upgrade"] --> G6{"v1.0 distributable<br/>Fresh VPS to live app via README"}
  subgraph after["After v1.0"]
    P7["Phase 7 · Models and self-improvement<br/>Model per role, cross-project retro, canary releases"] --> G7{"Self-improving<br/>A retro change improves a metric"}
    G7 --> P8["Phase 8 · Lockdown mode<br/>No web tools, default-deny egress, package allowlist, OIDC"] --> G8{"Enterprise pilot<br/>Red-team checklist passes"}
    G8 --> P9["Phase 9 · Scale-out<br/>Several hosts, microVM provider, Forgejo"] --> G9{"More hosts<br/>Second host, no core changes"}
  end
  G6 --> P7
```

Each diamond is a gate. The next phase starts only when its criteria pass, from Phase 3 on with the pilot app.

## Phases 0–2: the headless core

These three phases replace `ralph-loop.sh`, the picker and the done/blocked scripts with TypeScript, with no UI yet.

&#91;embedded content: one iteration · claim to push, with kill points\]

```mermaid
flowchart LR
  CL["Claim slice<br/>with a lease"] --> SB["Start sandbox<br/>fresh container"] --> EN["Engine session<br/>plan, RED, GREEN"]
  EN -->|after each step| SC["Seam check<br/>deadline, context"]
  SC -->|keep going| EN
  SC --> ST["Stop at seam<br/>back to ready, work kept"]
  ST -->|next iteration| CL
  EN --> GT{"Gate passes?"}
  GT -->|passes| PC["Push and close<br/>only the gate"]
  GT -->|fails| PK["Park and ask<br/>question to inbox"]
```

The seam check runs only when no subagent is live and the tree is clean. If a session hangs, the hard ceiling kills the container and the expired lease returns the slice to ready.

### Phase 0: Foundations

Goal: the base every later phase builds on. Nothing runs unattended yet.

**Build**

- `harness/` pnpm workspace: `cli`, `orchestrator`, `ui`, `config`, `worker-image`. Vitest, CI, Changesets
- App template `templates/next-mysql`: Next.js, MySQL, auth, roles, server-side authorization, database access only from server code, Vitest, Playwright, a `gate` script
- `fixtures/sample-app` made from the template, plus 10 seeded slices of about 15 minutes each
- Event schema v1 as TypeScript types + MySQL tables: your current event phases plus project, harness\_version, engine, model, mode, cost and context tokens
- Harness database migrations: project, issue, issue\_dep, claim, event
- The bootstrap loop copied in

**Deliverable:** a repo where `pnpm test` passes and the template app runs.

**Done when**

- [ ] `docker compose up` starts the template app + MySQL, and its gate script passes
- [ ] Event schema v1 is written down and the migrations apply to an empty MySQL
- [ ] The bootstrap loop has closed at least one harness issue

### Phase 1: One unattended slice

Goal: one worker, one engine, the whole loop from claim to push in TypeScript.

**Build**

- Scheduler: claims a ready slice whose dependencies are done (`SKIP LOCKED`), lease + heartbeat, reclaims expired leases
- `SandboxProvider` interface with `DockerProvider` (dockerode). Worker image v0: Node, git, Claude Code, Playwright browsers, skills
- `Engine` interface + Claude Agent SDK adapter. Iteration runner. Cost per iteration from the SDK result, and a budget cap
- Ported skills: ralph-tdd, the RED/GREEN worker, the e2e worker
- Gate runner: done (rebase, gate, push, close) and blocked (park branch, `needs_human`, a question)
- Bare git repo per app on the host. The pre-receive hook accepts master pushes only with the gate token and an issue trailer
- Credential broker with the subscription lane only
- CLI: `harness run --project`, `harness slice add <file.json>`, `harness status`

**Deliverable:** the CLI runs one worker overnight on the sample app.

**Done when**

- [ ] All 10 seeded slices reach done with no manual step
- [ ] Gate pass rate is at least 0.9, and every iteration has a recorded cost
- [ ] A slice with a missing prerequisite ends as blocked, with a parked branch and a question
- [ ] Killing the orchestrator mid-run and restarting it loses no work (the lease is reclaimed)

Not yet: parallel workers, UI, Pi.

### Phase 2: Fleet and kill policy

Goal: several workers at once, killed only at safe points, on two engines.

**Build**

- N concurrent workers with a per-host limit, shared by all projects: the next ready slice from any project is claimed first
- Kill policy in the runner: soft deadline at a seam, context threshold, compaction as a kill signal, hard `kill()` at twice the soft deadline. Outcomes: exited, seam\_kill, context\_kill, hard\_kill
- One database per worker, cloned from a migrated template and dropped on exit. Fixed ports inside the container, Playwright in the same container
- Hooks report to the orchestrator over HTTP, not through marker files
- Test-integrity check in the gate: deleted or skipped tests, or fewer assertions, fail the gate unless approved
- Rate-limit errors pause the queue. A retry cap per slice: blocked after N failed gates
- Pi adapter behind the same `Engine` interface
- Metrics ported from `ralph_flow.py`: queue\_h, work\_h, gate pass rate, kill rates, cost per slice, per project and in total

**Deliverable:** v0.2, which can build the harness itself.

**Done when**

- [ ] 4 workers, 50 iterations: no port or shared-database flakes
- [ ] Every iteration has an outcome class, and no subagent work is lost to a kill
- [ ] Each engine has finished at least one slice
- [ ] Two projects run overnight at the same time, and both finish their slices
- [ ] `bootstrap/` is deleted and v0.2 works the harness repo's own queue

## Phases 3–5: from terminal to design first

The UI comes before authoring and design, so you leave the terminal early. Authoring comes before the canvas because the canvas's output (a locked design) needs a defined place to go.

### Phase 3: Off the terminal

Goal: run and follow all daily work from the browser.

**Build**

- Next.js UI in `packages/ui`, served by the harness app, with a single-user login. It reads slice state and events from MySQL and the commit graph from git. Every action goes through the orchestrator's API
- Projects list and a slice board per project: ready, in progress, done, blocked
- Commit graph with one lane per worker, an overnight timeline, and an iteration drill-down: diff, gate log, cost, transcript summary
- Needs-human inbox, replacing `decision-ui`: answer several questions on one page. Each answer is attached to its slice, which returns to ready
- Overview across all projects: slices done, in progress and blocked, queue and work time, gate pass rate, kill rates, and cost per slice, per project and per day
- Iteration log, searchable across projects: events, gate output, transcript summary
- Start, pause and stop loops. Live updates over SSE
- Pilot app chosen and registered. Its first slices are written as JSON with the old skills until Phase 4

**Deliverable:** v0.3, with the UI as your daily surface.

**Done when**

- [ ] A week of running the pilot and the harness itself without opening a terminal or GitHub for daily work
- [ ] A blocked slice is answered in the inbox and reaches done with no other intervention
- [ ] For any night and any project, the overview shows what finished, what blocked and what it cost, without opening a log file

### Phase 4: Authoring front door

Goal: shorten the time slices wait in the queue, the measured bottleneck (INVICTUS: 3.56 h in the queue vs 0.71 h of work).

**Build**

- Grill-me as structured questions in the UI, answered in batches on one page. The answers become the PRD's decision log
- write-a-prd and prd-to-issues as structured output: slices with `blocked_by`, acceptance criteria as checkable statements, a size estimate
- Slice linter before queueing: unlisted prerequisites (files or tables another open slice creates), oversized slices, missing acceptance criteria
- Review screen: read the PRD and its slices, then edit, drop or approve slices before they are queued
- Slices are generated as soon as a PRD section is locked, not after the whole PRD

**Deliverable:** v0.4, from idea to queued slices without leaving the UI.

**Done when**

- [ ] A pilot feature goes from idea to queued slices entirely in the UI
- [ ] Median queue time on the pilot is below twice the median work time
- [ ] Two weeks with no slice blocked for an unlisted prerequisite

### Phase 5: Design first

Goal: every app and feature starts from a design you can see and click.

**Build**

- Preview sandbox: `next dev` against seeded MySQL, started on demand, stopped when idle
- Design agent: one long-lived engine session that may only touch `design/` and the component kit. Each turn is committed to a `design/*` branch
- Chat panel next to the preview iframe, a click-to-comment overlay, design versions as branches
- "Lock design" starts authoring with the screens attached, so each slice references a screen
- Router: visual changes go to the design lane, behavior or data changes become new slices
- Screenshot comparison of built screens against the locked design (advisory, not a gate yet)

**Deliverable:** v0.5. A new app starts in the canvas.

**Done when**

- [ ] A new pilot screen goes from blank to locked design in one sitting, with each change visible within seconds
- [ ] Locking produces slices that each reference a screen, and the comparison report covers every built screen

## Phase 6: Release and v1.0

Goal: ship a running app from the UI, and make the harness installable on a new server. This phase completes the distributable product.

**Build: release**

- Release job: build the app image from master, run the full suite, the review bot and an anonymous-access probe, tag, then wait for approval in the UI
- Review bot: read-only, a different model family from the builder. It files follow-up slices or sends a slice to `needs_human`, and its precision is tracked
- Deploy to a container on the same host with domain + TLS, and rollback to the previous tag

**Build: distribution**

- `npx @you/harness init` creates a new app from the template, with `harness.config.ts`
- `harness up`: a compose file with the harness app, MySQL and the git server
- Credential setup in the UI (Claude setup-token, Codex login), with a warning before expiry
- npm packages + worker image published with the same tag, `next` and `latest` channels, and `harness upgrade` with config migrations
- Central telemetry for all projects. A README and a getting-started guide

**Deliverable:** v1.0.

**Done when**

- [ ] The pilot app is released to production through the UI approval, and rollback has been tested once
- [ ] On a fresh VPS, a new app goes from `init` to a deployed first feature by following only the README
- [ ] An upgrade from 1.0 to 1.0.1 is applied to the pilot with `harness upgrade`

## After v1.0: Phases 7–9

These phases add model choice, enterprise lockdown and more hosts. None of them is needed to use the harness on your own new apps.

### Phase 7: Models and self-improvement

- Model per role in `harness.config.ts`: design, authoring, worker, reviewer
- OpenRouter and Ollama models through the Pi adapter. Your own inner agent loop as an optional third adapter
- Cross-project retro: picks one bottleneck, proposes one change with a falsifiable check, and records it as an experiment that ships on `next` first

**Done when**

- [ ] A retro-proposed change has improved a metric on a project other than the one it came from
- [ ] Cost per accepted slice has been compared across at least two models

### Phase 8: Lockdown mode (enterprise)

- gVisor runtime for every sandbox
- Worker image with managed settings that deny WebFetch and WebSearch
- Default-deny network egress, with a proxy that allows only the model endpoint, git and the package registry
- Verdaccio with no uplink as the package allowlist
- API-key lane only, OIDC login, separate tenants, a budget per tenant, an audit log
- A non-developer mode of the UI: canvas, inbox and checkpoints only

**Done when**

- [ ] A written red-team checklist passes: no web tools, no direct egress, no unapproved package installs
- [ ] One friendly office runs a pilot

### Phase 9: Scale-out

- The scheduler places sandboxes on several hosts
- Kata/Firecracker or a managed provider behind `SandboxProvider`
- Forgejo instead of bare repos once more than one person uses a project

**Done when**

- [ ] The per-host limit is measured, not estimated
- [ ] A second host is added with no changes outside the providers

## Rules for every phase

These keep later phases cheap and the loop safe without supervision.

- **Only the gate pushes master.** Agents never push, change labels, merge or deploy.
- **The loop never edits the harness it runs on.** Framework changes reach apps only through a release.
- **Code enters and leaves a sandbox through git.** No bind mounts of host folders, no Docker socket inside a worker.
- **Hooks report over HTTP.** No marker files, so a hook works across a VM boundary.
- **MySQL is a network service.** One server, one database per worker.
- **Images are plain OCI images** built from a Dockerfile.
- **One credential per worker.** `ANTHROPIC_API_KEY` is never set next to an OAuth token.
- **The event schema only grows.** Fields are added, never renamed or removed.
- **Gates don't depend on the model.** A weaker model shows up as gate failures, not as broken code on master.
- **Phase done = criteria checked in the event log**, then a tag and a changelog.

## Open decisions

Each one is settled at the start of the phase that needs it.

| Decision | Options | Settle by |
| --- | --- | --- |
| Server for Phases 1–6 | Your existing Hetzner box, or a new VPS sized after the Phase 2 memory measurement | Phase 1 |
| Claude adapter internals | Agent SDK `query()` in process, or the `claude -p` CLI | Phase 1 |
| Pilot app | Which new app runs on the harness from Phase 3 | Phase 3 |
| Package registry | GitHub Packages or Verdaccio (needed in Phase 8 anyway) | Phase 6 |
| Package and CLI name | The npm scope and command name | Phase 6 |
| Git server | Bare repos, or Forgejo once more than one person uses a project | Phase 6 or 9 |
| Enterprise inference | Anthropic API, Bedrock/Vertex in region, or a local model through Pi | Phase 8 |
