# Two-chat prototype

A throwaway page for trying Experiment 4's two-chat design live: the preview on the left, a design chat above a grill on the right. Plan: `AI-Info/implementation-plans/two-pane-prototype.md`, item 5. Delete this folder once the loop's two-chat version of 001 works.

## Run it

From the repo root, on an up-to-date main (`git pull --rebase` first: the grill doesn't pull during the session):

```sh
node prototypes/two-chat/server.mjs --slug 001-feature-chat-screen --route /p/harness/001-feature-chat-screen
```

Open `http://localhost:3300` (`3300 + RALPH_LOOP_ID`). Use `localhost`, not `127.0.0.1`: the preview posts picks to that origin only.

The server starts the preview with `pnpm --filter @harness/ui dev` on `3000 + RALPH_LOOP_ID`, with `DESIGN_KIT_PARENT_ORIGIN` set to the page's origin and `DESIGN_KIT_FEATURE` to the slug. If that port already answers, it uses that server instead and warns: picks and ghosts work only if it was started with those two variables. It creates `packages/ui/docs/features/<slug>/` so ghosts can log before the editor's first change. Ctrl+C stops the preview and both chats.

## The panes

Each pane is one long-lived `claude -p` stream-json process, started as the plan's *Interfaces* says, with the repo root as its working directory. Replies stream in as they arrive, rendered as simple markdown, with one short line per tool call. A message sent while a turn runs is queued and goes when the turn ends. Stop sends an `interrupt` control request: the turn ends and the session lives on.

- **Design** (Sonnet `low`): the editor. At start the server primes it with the `## Prime` block of `packages/skills/feature-chat/references/design-editor.md` (placeholders filled, then the contract) and sends nothing else until it replies `ready`. Alt-click in the preview puts a `Picked:` line below your request; Shift+Alt-click adds another. Enter sends. Each reply shows its classification word (`explicit` or `open`) and its timings: sent → first file write (the first Edit or Write) → done.
- **Grill** (Opus `xhigh`): the feature chat in two-chat mode. It starts on your first message, sent as `/feature-chat two-chat <slug>: …`. The badge counts the design log lines added since your last grill message, and they go in front of the next one in a `<design-log-new>` block. Ctrl/Cmd+Enter sends. A reply line starting `→ design: ` gets a button that copies the request into the design composer.

On Claude Code 2.1.318, text written after a tool call in the same turn isn't streamed: it arrives in one burst at the end of the turn. A probe showed it: without tools a reply's deltas spread over 1.5–6.8 s; after a tool call they all came within about 15 ms, at the end. So the grill's replies, which usually read files first, appear all at once; the tool lines show progress meanwhile.

## State and timings

`prototypes/two-chat/.state/` (gitignored):

- `<slug>.json`: both session ids, and how many design log lines the grill has seen. A restart resumes both sessions with `--resume` and doesn't prime again. Delete it to start both chats fresh.
- `<slug>-turns.jsonl`: one line per design turn, for round notes: the request, the word, `sent_to_first_write_s`, `sent_to_done_s`, `sent_to_first_text_s`, how it ended, its tools and files written. The prime and hook-woken turns are there too, with their `kind`.

`CLAUDE_BIN` replaces the `claude` binary, `TWO_CHAT_STATE_DIR` the state folder and `TWO_CHAT_EDITOR_ROLE` the editor role file.

## The check

```sh
node prototypes/two-chat/test/check.mjs
```

It runs the server on fake engines (`test/fake-claude.mjs`, which speaks stream-json) with a static stand-in for the preview, as `RALPH_LOOP_ID=57` (page 3357, preview 3057), and drives the page with Playwright from `packages/design-kit`. It checks the iframe, the prime, a streamed design reply with its word and timings, a queued message, Stop, a grill message carrying new log lines, markdown in replies, picks and a restart. It takes about 25 s, and leaves nothing behind.
