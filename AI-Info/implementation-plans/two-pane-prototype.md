# Two-pane prototype

Nov 5, 2026. A throwaway page with one preview and two chat panes, a design chat and a grill, so the founder can try Experiment 4's two-chat design live before 001 is redesigned for it. Why: `AI-Info/research/front-end-speed-up/experiments/experiments-4-sonnet-sketches-in-6s.md` (the design verdict table) and `founder-synthesize-discussion.md`.

Everything except the page lands in its real place on main. The page (`prototypes/two-chat/`) is deleted once the loop's two-chat version of 001 works. Slices #5–#10 are not touched here: what the prototype teaches goes into their rewrite.

## Status

Update the row when an item starts, and add its commit when it lands.

| # | Item | Status | Commit |
|---|---|---|---|
| 1 | Kit: `Sketch`, `Ghost` and the ghost route | done | 5150c64 |
| 2 | Editor role and the design log format | done | e9c89ec |
| 3 | Async check hook | done | 8097b48 |
| 4 | Grill role | done | 1702f50 |
| 5 | The page | done | c7c1e9f |
| 6 | Verified end to end | done, except a live ghost | 0b103fb, c568b97, beb2661 |

## Sources

Experiment 4's data is in `reference-projects/exp4/` (its `README.md` maps it). Read from there, never write into it. The founder approved borrowing from it for this plan.

| Short name | Path |
|---|---|
| Kit patch | `reference-projects/exp4/results/step2-base.patch` (K1–K6 on top of `0411330`; K1–K3 are already on main in another form) |
| Contract | `reference-projects/exp4/inputs/editor-contract.md` |
| Prime | `reference-projects/exp4/inputs/prime-editor-001.md` (the contract is pasted inside it) |
| Hook | `reference-projects/exp4/inputs/check-hook4.sh`, `hook4.json` |
| Driver | `reference-projects/exp4/scripts/drive4.mjs`: the stream-json client, timings and the classification word |

## Interfaces

Items 2–5 run in parallel, so these names are fixed here. Change one only by updating this section first.

| What | Fixed as |
|---|---|
| Design log | `packages/ui/docs/features/<slug>/design-log.md`. One line per change: `- [<tag>] <box>: <what> ← "<request>"`. Tags: `explicit`, `sketch`, `ghost`, `ghost-accepted`, `ghost-rejected`, `confirmed`, `polished`. Header text as in the kit patch's `001-feature-chat-screen/design-log.md`. The format's reference is `packages/skills/feature-chat/references/design-log.md` |
| Ghost route | `POST /design-kit/ghost {id, label, action: 'accept' \| 'dismiss', feature?}`. The feature is `DESIGN_KIT_FEATURE` when set, else the body's `feature`. Design mode only |
| Editor role | `packages/skills/feature-chat/references/design-editor.md`: the contract, then a `## Prime` section holding the prime message with `{slug}`, `{route}` and `{url}` placeholders. The page sends the filled prime as the editor's first user message and waits for `ready` |
| Editor process | `claude -p --input-format stream-json --output-format stream-json --verbose --include-partial-messages --dangerously-skip-permissions --model sonnet --effort low`, cwd the repo root, env `DESIGN_EDITOR=1` and `DESIGN_EDITOR_URL=<preview url of the route>` |
| Check hook | `.claude/hooks/design-editor-check.sh`, PostToolUse `Edit\|Write`, `asyncRewake: true`. Exits 0 at once unless `DESIGN_EDITOR=1` |
| Grill role | `packages/skills/feature-chat/references/two-chat.md`, which `feature-chat/SKILL.md` points to when the first message starts `two-chat` |
| Grill process | `claude -p --input-format stream-json --output-format stream-json --verbose --include-partial-messages --dangerously-skip-permissions --disallowedTools AskUserQuestion --model opus --effort xhigh`, cwd the repo root. First user message: `/feature-chat two-chat <slug>: <the user's text>` |
| New log lines to the grill | Put in front of a grill message, when there are any since the last one: `<design-log-new>` + the lines + `</design-log-new>`, then the user's text |
| Grill to editor | A line in a grill reply that starts `→ design: ` is a request for the design chat. The page shows a button that copies it into the design composer |

## Rules for every item

- **`packages/ui` only.** The template gets `Sketch`, `Ghost` and the route when the two-chat flow is settled, not now: the prototype pilots on the harness UI.
- **Design mode only.** Every route answers 404 outside design mode, as `packages/design-kit/src/route.ts` does.
- **AI instruction files** (items 2 and 4): read `AI-Info/skills/how-to-write-ai-instructions/SKILL.md` first.
- **Tests in the existing style:** unit tests in `packages/design-kit/test/`, browser checks in `packages/design-kit/e2e/`.
- **One commit per item,** conventional, on main. Stage only your own paths (`git add <paths>`), because other items are written in the same checkout at the same time. Don't run `pnpm gate` while other items are in flight. Check your own files instead, and leave the full gate to item 6.

## 1. Kit: `Sketch`, `Ghost` and the ghost route

**Why.** A sketch is how the editor answers an open request: a grey box built from the layout primitives, on screen in 5.8 s (Exp 4, *E17*). A ghost shows what the user will likely need without building it (*E18*: 21 of 21 graded useful).

**Build.** Port K4 and K5 from the kit patch onto main:
- `Sketch` (`name`): a wrapper with `data-fidelity="sketch"` and `data-box=<name>`, plus a small label. CSS scoped to `[data-fidelity="sketch"]` in `tokens.css` redefines the colour, shadow and radius tokens to greys and flat values, so the primitives and `components/ui` render grey inside it unchanged.
- `Ghost` (`id`, `label`, `reason`): a dashed, labelled box with Accept and Dismiss, which post to the ghost route.
- The ghost route in the kit, mounted at `src/app/design-kit/ghost/route.ts`. It appends one line to the design log and changes no source file. It takes the feature as *Interfaces* says. The patch's version reads it only from the URL, which fails on any route that isn't `/p/<project>/<feature>`.
- Both components exported from `components/ui/index.ts` and shown on `ui-gallery`.

Main already has K1 (stub refresh), K2 (error-boundary reset) and K3 (the layout primitives). Take nothing of those from the patch.

**Done when**
- [x] A browser check: a `Button` inside a `Sketch` computes grey colours; outside it, unchanged
- [x] A browser check: Accept on a `Ghost` appends one log line and changes no file under `src/`; Dismiss hides it and appends its line
- [x] Unit tests for the route: 404 outside design mode, 400 on a bad body, `DESIGN_KIT_FEATURE` wins over the body
- [x] `pnpm --filter @harness/design-kit test`, the kit's e2e and `packages/ui`'s lint and typecheck pass

**Found.** The route answers 404 when `docs/features/<feature>/` doesn't exist, and appends to a missing log without a header, since the editor writes the header. `Ghost` sends a feature from the URL only on `/p/<project>/<feature>`, so elsewhere it needs `DESIGN_KIT_FEATURE`. A Base UI popup portalled to `body` opens outside the `Sketch`, so it isn't grey.

## 2. Editor role and the design log format

**Why.** Sonnet `low` on Experiment 4's contract was the fastest editor: 5.8 s to a sketch, 3.4 s for an explicit edit, nothing built uninvited (*H25*).

**Build.**
- `references/design-editor.md`: Experiment 4's contract, with these changes from its report (*What to change*) and from running live:
  - Ghosts: at most two, for *missing actions or features* the screen will need, not only empty, loading and error states (all 21 ghosts in E18 were states).
  - Start the reply to the user's request with `explicit` or `open` even when a hook message arrived first; deal with the hook's failure after (E17 S O1 lost the word).
  - The user is present and talks to the grill in the other pane. Don't ask questions: sketch when a request is unclear.
  - When the user says a box is right ("keep it", "confirmed", "that's it"), write a `confirmed` log line for it and change nothing else.
  - Create the design log with its header if it doesn't exist.
- Its `## Prime` section: the prime message, adapted from Experiment 4's: read the route's page and the components it renders, `components/ui/index.ts`, the token names in `tokens.css`, the feature's `decisions.md` and `design-log.md` if they exist, then reply `ready`. Drop "the user is away".
- `references/design-log.md`: the format, as *Interfaces* says.

**Done when**
- [x] Both files exist, and the contract's changes from Experiment 4 are each one sentence with its reason

**Found.** The contract sits under its own `## Contract` heading. The first message is the filled prime block, a blank line, then the contract. A "keep it" is answered `explicit` and logged `confirmed`, so the page sees only two words. The contract grew from 289 to 384 words; Experiment 4 put about 1 s of an explicit edit down to its length, so watch the explicit timings in round 1.

## 3. Async check hook

**Why.** The contract tells the editor not to run checks itself. A hook that checks in the background kept small edits at 2.8 s (Exp 2, *E5*). Main has only `biome-on-write.sh`, which formats and lints each written file.

**Build.** Port `check-hook4.sh` as `.claude/hooks/design-editor-check.sh`, registered as *Interfaces* says:
- Exits 0 at once unless `DESIGN_EDITOR=1`, so the grill, builders and loops never run it.
- Runs `packages/ui`'s typecheck and `scripts/check-css.mjs`, and fetches `DESIGN_EDITOR_URL`. Biome is left to `biome-on-write.sh`.
- Silent on success. On failure, prints what failed to stderr and exits 2.

**Done when**
- [x] A test of the script: without `DESIGN_EDITOR` it exits 0 without running anything; with it, a type error exits 2 with the error on stderr; an unreachable URL exits 2

**Found.** It checks only writes to `.ts`, `.tsx`, `.css` and `.json` under `packages/ui/`, so a design log line doesn't start a second typecheck. Only no response or a 5xx fails the fetch, and it skips the fetch when `DESIGN_EDITOR_URL` is unset. The test (`bootstrap/test_hooks.py`, `DesignEditorCheckTest`) runs against a tiny `packages/ui` in a temp folder.

## 4. Grill role

**Why.** The feature chat stays on Opus `xhigh`, grills and plans, and never edits. Fed the design log rather than the editor's transcript, it re-asked nothing, against one re-ask per run (Exp 4, *E20*). The founder wants long free-form discussion with it, not only option clicks.

**Build.** `references/two-chat.md`, and one line in `feature-chat/SKILL.md` pointing to it when the first message starts `two-chat`. It replaces Stage 1 and changes these:
- You never edit UI code or stubs: the design chat does. Write only `docs/features/<slug>/`.
- New design log lines arrive in a `<design-log-new>` block. `confirmed` boxes and the ghost answers are what to grill. A `sketch` is provisional: discuss it, but don't lock its details. `explicit` edits are craft unless they touch a shared component or a token.
- Raise feature-shaped questions yourself, such as missing actions, flows and screens. The editor's ghosts find only states (E18).
- Free-form discussion: answer long messages in kind. Use grill-me's one question at a time with a recommendation, asked in prose with numbered options, since `AskUserQuestion` is off.
- A decision that changes the UI goes back as one `→ design: <request>` line.
- Setup: the slug comes in the first message. Use `git pull --rebase --autostash`, because the editor's work is uncommitted.
- The finish commits the editor's uncommitted work with the rest.
- Stages 2–4 run as today.

**Done when**
- [x] `two-chat.md` exists, and `SKILL.md`'s pointer is one line

**Found.** Every step where `SKILL.md` would brief a builder (1b, 1c, the tweak bake, a backend answer that changes the UI) becomes a `→ design:` line. `--autostash` applies to every `git pull --rebase` in two-chat mode. The grill never writes the design log.

## 5. The page

**Why.** One preview and two panes in one browser tab is the experience to try. A plain page is a session of work; the real 001 screen needs slices #1, #2 and #4–#8 first.

**Build.** `prototypes/two-chat/`: `server.mjs` (Node built-ins only, no dependencies), `index.html` with its CSS and JS inline, and a short `README.md`.
- `node prototypes/two-chat/server.mjs --slug <slug> --route <path>`, serving on `3300 + RALPH_LOOP_ID`.
- **Preview.** It starts `pnpm --filter @harness/ui dev` with `DESIGN_KIT_PARENT_ORIGIN=<this page's origin>` and `DESIGN_KIT_FEATURE=<slug>`. If the preview port already answers, it uses that server and warns that picks and ghosts need those two variables.
- **Layout.** The preview in an iframe on the left; the design pane above the grill pane on the right.
- **Processes.** One long-lived process per pane, as *Interfaces* says. Borrow the stream-json client from the driver.
  - The editor is primed at start. The grill starts on the first grill message.
  - Session ids are saved in `prototypes/two-chat/.state/` (gitignored). A restart resumes both with `--resume` and doesn't prime again.
- **Each pane:**
  - streams replies as they arrive, with one short line per tool call;
  - queues a message sent while a turn runs;
  - has a Stop button that sends an `interrupt` control request.
- **Design pane.**
  - An Alt-click pick from the preview is added to the message as a `Picked:` line, in slice 5's format.
  - Each reply shows its classification word and its timings: sent → first file write → done.
  - Every turn's timings are appended to `.state/<slug>-turns.jsonl`, for the founder's round notes.
- **Grill pane.**
  - A tall textarea; Ctrl/Cmd+Enter sends.
  - New design log lines go in front of the next message, as *Interfaces* says, with a badge counting them.
  - Each `→ design:` line gets a button that copies it into the design composer.

**Done when**
- [x] `node --check` passes and Biome is clean on the folder
- [x] With fake engines (a script that answers stream-json), a browser check: the iframe loads, a design message streams back with its word and timings, a queued message waits for the turn, Stop interrupts, and a grill message carries the new log lines

**Found.** Run its check with `node prototypes/two-chat/test/check.mjs` (about 25 s, fake engines, a static stand-in for the preview). The page must be opened on `localhost`, because picks are posted to that origin only. Beyond the plan:
- POSTs are taken only from a local host and the same origin, since both chats run with `--dangerously-skip-permissions`.
- An editor whose prime reply isn't `ready` counts as unprimed, and its session id is saved only after a good prime. A resumed session that dies before any output is started fresh once, primed, and sent the lost message again.
- A control request from the engine gets an error reply, so a turn can't hang on a question.
- A turn the check hook starts shows as "woken by a hook".
- Stop closes the turn after 15 s if no result comes.
- Replies live in memory only: after a restart the sessions resume, but the panes start empty.

## 6. Verified end to end

**Build.** Nothing new. With items 1–5 on main, run the real thing once, on a throwaway slug and the 001 route, and undo its edits afterwards.

**Done when**
- [x] `pnpm gate` and `pnpm test:e2e` pass
- [x] With real engines, an open request in the design pane puts a `Sketch` in the preview, with its word, timings and a log line, and an explicit request edits in place
- [x] An Alt-click pick reaches the design composer
- [ ] A ghost's Accept writes its log line: not run live, because the editor made no `Ghost` in three open requests. The kit's e2e covers it
- [x] A grill message gets a streamed reply that saw the new log lines
- [x] A restart resumes both sessions
- [x] The tree is back to the commits of items 1–5, with nothing left from the run

**Found.** Run on `1e3ab45` with `999-two-chat-smoke-run` on the 001 route, then undone.

| Turn | Sent → first write | Visible | Done |
|---|---|---|---|
| Prime | – | – | 9.0 s |
| Open: filter the decisions | 8.3 s | 10.4 s | 18.1 s |
| Open: how far along | 4.7 s | 7.1 s | 13.2 s |
| Explicit: rename, first try | 5.9 s | – | 8.8 s |
| Explicit: rename, second try | 3.6 s | – | 5.8 s |
| Grill, first reply | – | – | 49.0 s |
| Grill, second reply | – | – | 17.8 s |

- **Slower than Experiment 4's 5.8 s to a sketch.** In both sketches that added an import, the editor wrote the JSX before the import, and the preview broke until the next write. The contract now says to write the import with its first use (`0b103fb`).
- **The grill's `--autostash` pull** stashed and re-applied the editor's uncommitted edits, so an edit landing in that moment could conflict. In two-chat mode it no longer pulls until the finish's commit (`0b103fb`); start the page on an up-to-date main.
- **One explicit reply began with a sentence of narration,** so the page read no word.
- **No ghosts in three open requests,** in line with Experiment 4's Sonnet arm (1 in 24). The widened ghost wording made no visible difference here.
- **Text written after a tool call comes in one burst at the end of the turn** on Claude Code 2.1.318: a probe streamed text over 1.5–6.8 s with no tool call, and all within about 15 ms at the end after one. The grill reads files before it answers, so its replies appear all at once, after 18–49 s. The page can't fix this.
- **The grill wrote only its `decisions.md`,** and after a restart it remembered its earlier question.
- **The page:** replies render a small markdown subset, the prime reply carries no word, and a pick into an empty composer leaves the first line free for the request (`c568b97` and the commit after it).

