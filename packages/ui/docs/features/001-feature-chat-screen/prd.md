# 001-feature-chat-screen: PRD

## Problem Statement

The developer designs features in a terminal: a Claude Code session runs the feature-chat skill while `next dev` shows the preview in another window. Questions arrive as text menus, background builders are invisible until they report, the decision log, design tests and PRD live in files nobody looks at during the chat, and pointing at an element means copying a `file:line` by hand. Nothing of this is reachable from a browser, so the harness can't become the product the founder vision describes (R4, R7, R8).

## Solution

A chat screen in the harness web app at `/p/[project]/[feature]`. On the left, a pane with tabs: the live preview of the feature's app, and the feature's decisions, design tests and PRD with its slices, read from the files the agent writes. On the right, the chat: the transcript with the agent's replies streaming in, questions as clickable cards, background builders as status cards, the agent's tool work collapsed; under it a composer that takes text and the elements the user Alt-clicks in the preview, and stops the agent's turn. The chat agent and the preview run as local processes the harness starts per feature, and everything said is stored in the harness's MySQL database, so a reload or a restart loses nothing. `/` opens the most recently active feature. Projects and features are added with a CLI command until their screens exist.

## User Stories

1. As the developer, when I open `/`, I want to land in the chat of the feature I worked on last, so that I can continue without navigating.
2. As the developer, when no feature exists, I want `/` to tell me how to add one, so that I'm not stuck on a blank page.
3. As the developer, when I open a URL for a project or feature that doesn't exist, I want a clear "No feature here" page, so that I know the address is wrong.
4. As the developer, when I open a feature's chat, I want the live preview of its app beside the chat, so that I see every change as the agent makes it.
5. As the developer, while the preview starts, I want to see that it is starting, and keep chatting meanwhile.
6. As the developer, when the preview fails to start, I want its error line and a Restart button, so that I can recover without asking the agent.
7. As the developer, I want to switch the pane between the preview and the feature's decisions, design tests and PRD without reloading the preview, so that I can read the records mid-chat.
8. As the developer, I want each decision as a card with its question, answer and why, with the agent's own calls badged, so that I can spot and overrule them.
9. As the developer, I want each design test as a card with its Arrange, Act and Assert, so that I can check the journeys before they are locked.
10. As the developer, I want the PRD rendered and its slices listed with type, owned tests, blockers and HITL reasons, so that I can review the breakdown in place.
11. As the developer, when a record doesn't exist yet, I want its tab to say what fills it and when.
12. As the developer, I want to type a message and press Enter to send it, and see the agent's reply stream in as it is written.
13. As the developer, in a new chat, I want a prompt for the feature sentence, so that I know how to start.
14. As the developer, I want to send a message while the agent is mid-turn and see it marked queued until the agent reads it.
15. As the developer, I want a Stop button while the agent's turn runs, which ends the turn but keeps the chat.
16. As the developer, I want the agent's questions as cards with one button per option, the recommended one marked, an "Other" with free text, and checkboxes for multi-select, so that I answer in one click.
17. As the developer, I want each background builder as a card that shows its box, running time and outcome (done, failed with a reason, or stopped).
18. As the developer, I want the agent's tool work collapsed to one line I can expand.
19. As the developer, when I Alt-click an element in the preview, I want it added as a chip to my message (Alt+Shift adds more), so that the agent knows exactly which element I mean.
20. As the developer, when the chat session drops, I want to keep typing while it reconnects, and get a Retry if it doesn't.
21. As the developer, when a part of the screen fails to load, I want a Try again that re-reads it without losing my draft or the preview.
22. As the developer, I want limits on message length and picks, with a clear inline message when I exceed them.
23. As the developer, I want the chat and preview to stop on their own when I've left them idle, and start again when I come back.
24. As the developer, I want the screen to work on my phone as one column with a Chat | App switch.
25. As the developer, I want to add a project and a feature with one command, so that the chat screen has something to open before the project screens exist.
26. As the developer, I want only a signed-in user to see or act on any chat.

## Prior art in this repo

- **Pattern:** the finished frontend these slices put a backend behind: data functions with `STUB:` notes, their types, and the server actions the screen calls.
  - **Source:** `packages/ui/src/lib/features/` (`types.ts`, `feature.ts`, `records.ts`, `preview.ts`, `transcript.ts`, `composer.ts`, `*-actions.ts`, `access.ts`, `limits.ts`)
  - **Relevance:** each slice replaces the body of a stub function there; call sites and types stay. The `STUB:` note on each function is part of its spec.
- **Pattern:** the chat screen and how it reads its data (per-part Suspense, `Loaded`, `LoadError`, optimistic messages, the chat session context).
  - **Source:** `packages/ui/src/app/(app)/p/[project]/[feature]/` (`page.tsx`, `chat-screen.tsx`, `pane/`, `chat/`, `composer/`, `shared/chat-session.tsx`, `shared/loaded.tsx`)
  - **Relevance:** the live-updates slice subscribes the existing client components to the SSE stream instead of adding new UI.
- **Pattern:** a server-only data function calling a stub, and a stubbed session check.
  - **Source:** `packages/ui/src/lib/auth/session.ts`
  - **Relevance:** `requireSession()` (`packages/ui/src/lib/features/access.ts`) wraps it; keep it as the first line of every real function.
- **Pattern:** the stub helper and its states.
  - **Source:** `packages/design-kit/src/stub.ts`, with the states in `packages/design-kit/src/stub-states.ts`
  - **Relevance:** what each slice removes; a slice deletes the stub's JSON in `packages/ui/stubs/001-feature-chat-screen/` when it replaces the function.
- **Pattern:** the pick message the preview posts and its origin handling.
  - **Source:** `packages/design-kit/src/pick.ts`, `packages/design-kit/src/server.tsx`
  - **Relevance:** the preview runtime sets `DESIGN_KIT_PARENT_ORIGIN` when it starts `next dev` (D90); a value that isn't an http(s) origin makes the kit throw.
- **Pattern:** the chat transport as measured.
  - **Source:** `AI-Info/implementation-plans/harness-build-plan.md`, Phase 1 → *Chat sessions* (the flags, `task_started`/`task_notification`, `updatedInput.answers`) and the *Chat transport spike* table (`interrupt`, `can_use_tool`, `--resume`)
  - **Relevance:** what the engine and session slices implement. The plan places the chat process in a preview container; this feature runs it as a local process instead (D85).
- **Pattern:** design tests in real mode against the dev server on port 4000 + RALPH_LOOP_ID.
  - **Source:** `packages/ui/playwright.config.ts`, `packages/ui/tests/design/README.md`
  - **Relevance:** the foundation adds the throwaway database and the seed step to this config (D113).
- **Pattern:** a Node script with a colocated Vitest test.
  - **Source:** `packages/ui/scripts/check-css.mjs`, `packages/ui/scripts/check-css.test.ts`
  - **Relevance:** the shape for `harness:add-feature` and the migration runner.

## Implementation Decisions

- **Database (D109–D111, D113).** MySQL 8.4 in a repo-root `compose.yaml` on 3306 + RALPH_LOOP_ID (`pnpm db:up`). A `server-only` connection module on `mysql2` reads `DATABASE_URL`. Numbered `.sql` migrations under `packages/ui/migrations/`, applied in order by a runner recording each in `schema_migration`; `pnpm --filter @harness/ui db:migrate`. Tables: `project` (slug, repo), `feature` (project, number, slug, title, chat session id, created), `chat_event` (feature, sequence, kind, payload JSON, created). Unit tests and design tests each run against a throwaway database. `pnpm gate` (root and `packages/ui`) brings MySQL up first, since database tests fail without it. Vitest collects only `src/**` and `scripts/**`, so tests live there. `./data` is git-ignored.
- **Paths (D98).** One module maps a `FeatureRef` to its working tree under `HARNESS_DATA_DIR` (default `./data`), `projects/<project>/features/<feature>/`.
- **Features (D88, D94, D95, D107, D108).** `getFeature` and `getLatestFeature` read the tables. `harness:add-feature <project> <repo> <feature>` inserts the project once and the feature, clones the repo at main into the working tree, installs, creates `preview_<project>_<number>` and runs the app's migrate and seed steps against it.
- **Records (D87, D112, D38).** Parsers for `decisions.md` (`**D<n>.**` entries, `_(agent)_`), `tests.md` (`## T<n>.` sections with Arrange/Act/Assert) and `prd.md` + `slices.toml` (via `smol-toml`) in the working tree. Missing file → empty; unreadable or malformed → the function throws and the tab shows its error.
- **Preview runtime (D85, D90, D95, D100, D101, D114).** A `PreviewRuntime` interface with a local-process implementation: `next dev` in the working tree with design mode on, a port from the pool at 5100 + RALPH_LOOP_ID × 100, the preview database's URL and `DESIGN_KIT_PARENT_ORIGIN`. Status is starting until the port answers, failed if it exits or doesn't answer in 60 s (error line: last stderr line).
- **Chat sessions (D27, D58–D60, D65, D80, D86, D92, D96, D102, D104, D114, D116).** An engine interface (start, resume, send user message, interrupt, answer a permission request, an event stream). A session manager keeps one engine process per feature in the registry, writes the user's messages (the first with the `/feature-chat <feature>: ` prefix, picks appended as `Picked:` lines), queues them while a turn runs, sends `interrupt` on stop, and records every event in `chat_event`. The scripted engine (D102) implements the interface for tests; the seed step selects it per feature.
- **Claude engine (D85, D89, D96, D97).** `claude -p --input-format stream-json --output-format stream-json --permission-prompt-tool stdio` with partial messages, run in the working tree on the host's login, implementing the engine interface. `AskUserQuestion` arrives as a `can_use_tool` request.
- **Transcript and live updates (D86, D89, D99).** `getTranscript` folds a feature's `chat_event` rows into `TranscriptEntry`s per D99. An SSE route under the chat's route streams text deltas, new entries, `ChatState` and preview status changes; the screen's client components subscribe and update in place.
- **Questions (D23, D48, D52, D100).** `answerQuestion` validates the answer against the question, answers the pending `can_use_tool` request with `updatedInput.answers` keyed by question text once all questions of the request have answers, and refuses a request that is gone with D48's message.
- **Reconnect and idle stop (D67, D81, D91).** `reconnectChat` starts a new engine process with `--resume <session id>`; a process exit sets the connection to reconnecting, then disconnected if the resume fails. Idle stop: 10 minutes with no SSE connection, no running turn and no running builder stops the chat process and the preview; opening the chat starts both.
- **Access (D93, D106).** `requireSession()` first in every function and action; any signed-in user may do everything.

## Stubs (the backend contract)

| Stub id | Function | What the real thing must do | Slice |
| --- | --- | --- | --- |
| `001-feature-chat-screen/get-feature` | `getFeature` (`src/lib/features/feature.ts`) | The `feature` row by project and feature slug, as `FeatureSummary { title }`, or null (D94, D107) | 2 |
| `001-feature-chat-screen/get-latest-feature` | `getLatestFeature` (`feature.ts`) | The feature with the latest `chat_event`, else the newest feature, or null (D7, D108) | 2 |
| `001-feature-chat-screen/get-decisions` | `getDecisions` (`records.ts`) | Parse `decisions.md` in the working tree into `Decision[]` (D87, D38) | 3 |
| `001-feature-chat-screen/get-design-tests` | `getDesignTests` (`records.ts`) | Parse `tests.md` into `DesignTest[]` (D87, D38) | 3 |
| `001-feature-chat-screen/get-prd` | `getPrd` (`records.ts`) | Read `prd.md` and `slices.toml` into `Prd`, or null (D87, D38, D112) | 3 |
| `001-feature-chat-screen/get-preview` | `getPreview` (`preview.ts`) | The preview's status from the runtime, starting it if stopped (D37, D57, D90, D101) | 4 |
| `001-feature-chat-screen/restart-preview` | `restartPreview` (`preview.ts`) | Stop and start the feature's `next dev` (D76, D100) | 4 |
| `001-feature-chat-screen/get-chat-state` | `getChatState` (`composer.ts`) | Turn running and connection from the session manager (D58) | 5 |
| `001-feature-chat-screen/send-message` | `sendMessage` (`composer.ts`) | Validate (D92), write to the session, record it, queue mid-turn (D59, D96, D104, D116) | 5 |
| `001-feature-chat-screen/stop-turn` | `stopTurn` (`composer.ts`) | Send `interrupt`; no-op when idle (D59, D100) | 5 |
| `001-feature-chat-screen/get-transcript` | `getTranscript` (`transcript.ts`) | Fold `chat_event` rows into entries (D86, D99) | 6 |
| `001-feature-chat-screen/answer-question` | `answerQuestion` (`transcript.ts`) | Answer the `can_use_tool` request (D48, D100) | 9 |
| `001-feature-chat-screen/reconnect-chat` | `reconnectChat` (`composer.ts`) | Resume the session in a new process (D81) | 10 |

## Design tests

`tests.md`: T1–T2. Each slice owns some of them, and its issue carries those journeys word for word.

## Decision Log

`decisions.md`, D1–D116. Each slice copies the entries it builds on word for word.

## Testing Decisions

- Vitest unit tests next to each module: the migration runner (applies once, in order, idempotent), each records parser (a well-formed file, a missing file, a malformed file), the transcript fold (each D99 rule), the port pool (allocation and release), the limits (already in `limits.ts`; extend for the server path), and the session manager against the scripted engine (queueing, interrupt, first-message prefix, `Picked:` lines).
- The Claude engine is tested against a fake `claude` executable on `PATH` that replays recorded stream-json lines; no test calls a real model.
- The preview runtime is tested against a tiny HTTP server script standing in for `next dev`, including one that exits and one that never answers.
- Database tests use a throwaway database per test file on the compose MySQL.
- Copy the colocated test shape of `packages/ui/scripts/check-css.test.ts`.

## Out of Scope

- The project picker, New project, the feature list and New feature (D7, D12, D13, D105).
- The finish step and its lock gate, the fence hook, questions from blocked slices returning to the chat (D105).
- Docker preview containers and the credential broker (D85, D97).
- Other engines than Claude for the chat (D97).
- Roles and per-project permissions (D93).
- Attachments (D28).
