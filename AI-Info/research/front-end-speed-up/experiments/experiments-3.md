# Experiments 3: one-off quick fixes on Pi and GPT-6 Luna, with the context handed in

Nov 4, 2026 · written for an agent to run alone while the user is away.

**To run it:** in a fresh session, say: "Run `AI-Info/research/front-end-speed-up/experiments/experiments-3.md` end to end. I'm AFK, so don't ask me anything; log everything." The executor reads this whole file first and follows it. When it is done, the user reads the report at `$REPORT` (below).

## Why

While whiteboxing, most requests are one small change: "make this red", "a bit bigger", "a link instead of a button". Each should land in a few seconds. The Lovable-style chat and the Ralph backend loop stay as they are. This plan tests a third lane next to them: the chat's main agent hands a small fix to a headless Pi process on `openai/gpt-6-luna`, a fast, cheap model on the ChatGPT login the repo already uses (R5). The call looks like this:

```
quickfix --prompt "Make the CTA red" --pick "src/…/hero.tsx:42 (Hero)" --files a.tsx,a.module.css --rows a.tsx:30-60
```

A script expands that call into the prompt: the files' text, the rows that matter, and a contract saying "everything you need is here". Pi then edits without exploring first. The cost to beat is the cold start: process startup, then tool calls to find and read files, then a reply turn after the edit.

**A probe on this VM, Nov 4** (a 2-file toy site, one sample each, Luna, thinking `low`):

| Run | Seconds |
|---|---|
| `pi -p`, bare flags, "Reply ok" | 3.9 |
| `pi -p`, bare flags, edit with the file preloaded through `@style.css` | 6.6 |
| `pi -p`, bare flags, the same kind of edit with nothing preloaded (Pi finds the file) | 9.2 |
| `pi -p` with the project's skills, extensions and context files on | 11.7 |
| Warm `--mode rpc` process: first event of any turn | 2.1–2.3 |
| Warm `--mode rpc` process: edit with the file inlined in the message (two model calls: the edit, then "done") | 5.5–6.0 |

The probe also found a trap: **`pi -p` waits on stdin when stdin is not a TTY.** It hung for 60 s until stdin was closed. Always run it with `</dev/null`.

Experiments 1 and 2 run on other VMs. Experiment 2 measures Claude edit lanes and no-model write-back (its E7). This plan neither depends on their results nor repeats their work. Its Claude control arm (E13) is measured here.

| # | Question | Experiment |
|---|---|---|
| H12 | What does each part of Pi's startup cost, and how much does a warm RPC process save? | E8 |
| H13 | Does handing the files in (paths, whole files, only the rows, or a wide net) beat letting Pi find them, in time and in pass rate? | E9 |
| H14 | Who should pick the files: a deterministic resolver from the pick, a wide grep, or the main agent? How much is lost when that pick is wrong? | E10 |
| H15 | Which turn shape is fastest without wrong writes: tool edits plus a reply, tool edits with the reply cut off, or edit blocks in plain text that the script applies as they stream? | E11 |
| H16 | Which thinking level should Luna use, and does Sol at `low` buy enough quality to matter? | E12 |
| H17 | From the user's message to the change on screen, is "main agent → quickfix" faster than the warm main agent editing the file itself? | E13 |

The targets that define a fast quick fix:

| Measure | Target |
|---|---|
| Warm Pi, files handed in: request → visible | median ≤ 4 s, p90 ≤ 7 s |
| Cold Pi process, files handed in | median ≤ 6 s |
| User's message → visible, through the main agent (E13) | median ≤ 10 s, and ≥ 2× faster than the main agent editing directly |
| Pass rate | ≥ 95% on colour, size and copy items; ≥ 85% on swap and cross-file items |
| Writes outside the allowlist | 0 |

## Paths, ports and names

| Name | Value |
|---|---|
| `REPO` | `/Users/ca_ai/Desktop/Projects/41.DesignRalph/Code2` |
| `EXP` | `$REPO/TEMPFILES/experiments/exp3` (gitignored) during the run; the data now lives in `reference-projects/exp3` |
| `IN`, `RES`, `SCRIPTS` | `$EXP/inputs`, `$EXP/results`, `$EXP/scripts` |
| `WTROOT` | `/home/app/exp3-wt` |
| `START` | The commit `HEAD` points to when the run starts (record it). It holds feature 001's finished chat screen |
| Site A | A static HTML site, built in step 3 as a frozen fixture. Each slot is a copy at `$WTROOT/a<slot>`, `git init`-ed so diffs can be measured |
| Site B | The harness UI at `START`, route `http://localhost:<port>/p/harness/001-feature-chat-screen`. Each slot is a worktree at `$WTROOT/b<slot>` |
| Ports | Site B dev `3301`–`3303`; site A static server `3311`–`3313` |
| Run id | `e<n>-<arm>-<item>-r<rep>`, e.g. `e9-K2-B-C1-r2` |
| `REPORT` | `$REPO/AI-Info/research/front-end-speed-up/experiments/experiments-3-<slug>.md`, where `<slug>` is 2–4 kebab-case words naming the headline finding (e.g. `experiments-3-luna-fixes-in-4s.md`; `experiments-3-partial.md` if it stopped early) |

Worktrees go outside the repo, because Turbopack can pick the outer `pnpm-lock.yaml` as the workspace root when a checkout is nested in `Code2`. `/home/app` is inside the container, so copy everything you want to keep into `$RES` before you remove a slot.

## Pi facts this plan relies on

Check each one in step 1, because `pi --help` and the docs in `$(npm root -g)/@earendil-works/pi-coding-agent/docs/` (`rpc.md`, `rpc-commands.md`, `json.md`, `cli.md`) are authoritative for the installed 1.5.0.

- **Model:** `--model openai/gpt-6-luna --thinking <off|minimal|low|medium|high|xhigh>`. The repo's `.pi/settings.json` defaults to `gpt-6.1-sol` at `xhigh`, so every run passes both flags.
- **Bare startup:** `--offline -na -nc -ns -np -ne --no-mcp --no-session`. These turn off network startup work, project trust, context files (`AGENTS.md`, `CLAUDE.md`), skills, prompt templates, extensions and MCP.
- **The repo's protections live in an extension.** `.pi/extensions/claude-hooks/` runs the project's Claude hooks, including design-test write protection. `-ne` drops it. E8 measures what keeping only that extension costs (`-e <WT>/.pi/extensions/claude-hooks`).
- **RPC:** `pi --mode rpc` reads JSONL commands on stdin: `prompt`, `abort`, `new_session`, `get_state`, `set_model`, `set_thinking_level`. It streams events on stdout: `turn_end`, `toolcall_end`, `tool_execution_end`, `message_update` text deltas, `message_end` with usage, and `agent_settled`. Split stdout on LF only (`rpc.md` warns against Node's `readline`). RPC rejects `@file`, so the script inlines files into the message itself.
- **Usage** is on each assistant `message_end`: `input`, `output`, `cacheRead`, `reasoning`, `cost`. OpenAI caches a prompt prefix of 1024 tokens or more, routed on its first 256 tokens ([OpenAI](https://developers.openai.com/docs/guides/prompt-caching)). So the stable text goes first and the per-fix files last.
- **Login:** `pi auth check --model openai/gpt-6-luna` prints `ready`. `OPENAI_API_KEY` must be unset, or Pi can fall back to a billed key (`.pi/README.md`).

## Rules for the whole run

- **Don't change the main checkout.** Record `git -C $REPO status --porcelain` at the start, and compare after every batch. If it changed: save `git -C $REPO diff` to `$RES/contamination-<batch>.patch`, restore the files, and mark the batch's runs contaminated. This plan file shows as untracked; that is expected.
- **Change `packages/`, `.pi/` and `.claude/` only inside slots.** The quickfix script and every other instrument live in `$SCRIPTS`, not in the repo.
- **Don't commit or push on `main`.** Commits inside a slot are fine and expected: commit before every fix, so each diff is one fix's work only.
- **Don't use fast mode** for any Claude process. It bills usage credits even on a subscription.
- **Freeze every input before its first run** (the site A fixture, the suites, the gold sets, the system prompt, the contract and the resolver outputs used as inputs). Record each `sha256sum` in `$RES/inputs.sha256`. An input changed between reps makes them incomparable.
- **At most three model processes at once,** so load is the same for every arm. Wall time is the main measure.
- **Randomise run order within a batch** (a seeded shuffle, with the seed logged), so drift spreads over the arms.
- **Wait with the tools, not with `sleep`.** Run drivers with `run_in_background`. Wait for a server with `Monitor` and an until-loop on `curl`.
- **Write the log as you go,** to `$EXP/LOG.md`: one timestamped line per step and per anomaly. If the session is cut off, the next one resumes from it.

### Stop conditions

| Condition | Do |
|---|---|
| A run used a model or thinking level other than its arm's (check `get_state` in RPC, and the session or `--mode json` header for `-p`) | Stop the batch. Find the cause, fix the launch, rerun the batch |
| A usage limit, or rate-limit errors (HTTP 429) on 3 runs in a row | Stop launching. Write `$REPORT` with what finished and a "Resume from" line |
| One fix runs over 90 s, or an E13 turn runs over 5 min | Kill it, record a timeout, continue |
| A server isn't serving within 3 min | Record it, skip that slot's runs, continue. If a whole batch fails this way, stop |
| `pi auth check` doesn't print `ready` | Stop. The run needs the ChatGPT login, and the user must run `pi` → `/login openai` |

## Step 1: set up and probe

1. `mkdir -p $IN $RES $SCRIPTS $WTROOT`. Log `pi --version`, `claude --version`, `nproc`, `free -g`, the date, `START`, the baseline `git status --porcelain`, `pi auth check --model openai/gpt-6-luna`, and whether `OPENAI_API_KEY` is set (it must not be).
2. Copy `$REPO/AI-Info/research/front-end-speed-up/data/{common,cost}.py` into `$SCRIPTS` if they exist, for their price table. Never write into `front-end-speed-up/data/`.
3. **Probe** each fact in "Pi facts this plan relies on", and log what is true. Also:
   - Two prompts through one RPC process, with `new_session` between them. Does the second show `cacheRead` > 0? A clean session over a warm process only keeps the cache if the prefix is identical.
   - How Pi's `read` tool formats a file (line numbers, separators). The script inlines files in the same format, so the model sees what it is used to. Record the format in `$IN/pack-format.md`.
   - Whether `abort` sent right after a `turn_end` stops the next model call, and how long `abort` takes to answer.
   - Whether `--no-tools` with a text-only reply still streams `text_delta` events in RPC.

## Step 2: the instruments

All of them live in `$SCRIPTS`. Test each against a scripted file write before any model runs.

**`serve.mjs`, site A's server.** A Node `http` static server with no dependencies. It injects a script into each HTML page that opens an `EventSource` on `/__reload`, and it `fs.watch`es the site. On a CSS change it swaps the stylesheet's `href` with a cache-buster, with no page reload, as livereload does. On an HTML change it reloads the page. Log the event's time.

**`watch.mjs`, the visibility watcher.** The same as experiment 2's. Playwright (`@playwright/test` resolves from `$WT/packages/design-kit/`; for site A, run it from a site B slot's `packages/design-kit/`). Browsers are in `$PLAYWRIGHT_BROWSERS_PATH` (`/home/app/pw-browsers`). It opens the page at 1440×900 and never reloads it itself. It records when a predicate (a JS function over the page) first becomes true, polling every 50 ms. If the predicate is still false 15 s after the fix is done, it reloads once and records `needed_reload`. It also checks the item's **sentinels**: three predicates on unrelated elements that must not change (their text and computed colour and size).

**`quickfix.mjs`, the prototype under test.** This is the "anonymous function that expands into the context". One command:

```
quickfix --root <slot> --prompt <text> [--pick "<file:line> (<component>)"] [--files a,b] [--rows a:10-30,b:5-9]
         [--expand none|paths|whole|rows|wide|auto] [--shape tool|stop|blocks]
         [--model openai/gpt-6-luna] [--thinking low] [--process cold|warm|warm-same] [--catalogue]
```

- **Expand.** It builds the message in this order:
  1. the request and the pick;
  2. per file, a header with its path and line range, then the text in `pack-format.md`'s format;
  3. the contract `$IN/contract-<shape>.md`.

  `paths` lists the files without their text. `rows` gives each `--rows` range ±15 lines, plus the file's first 10 lines for imports. `auto` gets its files and rows from `resolve.mjs --mode rd` (E10). `--catalogue` puts site-wide context into the system prompt instead, so it sits in the cached prefix: the token names and values from the tokens file, and the shared-component index. That context is the same for every fix.
- **System prompt.** `$IN/system.md`, frozen and passed with `--system-prompt`. Keep it short: a front-end fixer on this site, which edits only what the request needs, keeps to the site's tokens and classes, and never asks a question.
- **Process.** `cold` spawns `pi -p … </dev/null` with the message as its argument. `warm` sends it to a pre-started RPC process after a `new_session`. `warm-same` sends it to one RPC process with no reset. For `warm` and `warm-same`, the script talks to a small daemon it starts on first use (`qfd.mjs`, one per slot, listening on a Unix socket in `$EXP/run/`). The daemon keeps one RPC process ready per slot.
- **Shapes.** Each shape has its own frozen contract text:
  - `tool`: Pi's own edit and write tools. "Make every edit in one turn, as parallel tool calls, then reply `done`."
  - `stop`: the same tools. The script sends `abort` at the first `turn_end` whose tool results are all successful edits or writes, so the reply call never runs. The contract says "Don't reply after editing."
  - `blocks`: run with `--no-tools`. The model answers only with Aider-style blocks: the path on its own line, then `<<<<<<< SEARCH`, the old text, `=======`, the new text, `>>>>>>> REPLACE`. The script parses the streamed text. As each block closes, it applies the block if the old text matches exactly once in that file, writing atomically (a temp file, then rename). Otherwise it refuses the block and logs why. Aider's formats and their failure modes are documented at [aider.chat](https://aider.chat/docs/more/edit-formats.html).
- **The allowlist is enforced.** In `blocks`, the script writes only files it handed in. In `tool` and `stop`, the grader catches writes outside the allowlist, which count as wrong writes.
- **It prints one JSON line:** `t0` (when the command started), `t_expanded`, `t_sent`, `t_first_event`, `t_first_write`, `t_done`, the files written, tool calls, reads, model calls, the usage summed over the fix, `api_usd` at Luna's list price ($0.10 / $0.50 per MTok, per [apidog](https://apidog.com/blog/what-is-gpt-6-luna/); log the source and check it), and the raw event stream's path.

**`resolve.mjs`, the file resolvers for E10.** It takes `--root`, `--pick` and `--prompt`, and prints `{files, rows, chars, ms}`.

- **`--mode rd`, deterministic.** For site B:
  1. the picked `file:line` ±20 lines;
  2. that file's imported `*.module.css`, with the rules for every `styles.x` used inside the picked element's JSX span;
  3. the `tokens.css` lines of every `var(--…)` those rules use;
  4. an `rg -F` for the element's visible text across `src/` and `stubs/`, which finds stub JSON and constants;
  5. the top 40 lines of any `components/ui/*` component used in the span, or named in the request ("badge", "link", "tooltip" matched against `components/ui/index.ts`).

  For site A: the picked element's lines, the CSS rules for its classes (`rg '\.<class>\b'`), the tokens they use, and, when the request says "everywhere", "all" or "every page", an `rg -F` for the text across `*.html`. Cap it at 8 files and 25k characters. Target: under 200 ms.
- **`--mode wide`, the wide net.** Every file under the app's source that matches any identifier above (class names, text, component names, tokens), whole, capped at 30 files. It tests "send all the files that might be impacted", and what over-including costs.

**`grade.mjs`, the quality check for a fix.** Run it after each fix, untimed, before the next one goes. It writes `$RES/<run>/checks.json`. A fix **passes** when all of these hold:

- the predicate is true at done;
- the sentinels are unchanged;
- every changed file is on the allowlist;
- no changed line is more than 5 lines outside the item's gold rows, unless the item declares extra lines;
- for site B: no new Biome or typecheck failures on the files touched, compared with the slot's state before the fix. Run typecheck only when a `.ts` or `.tsx` file changed, because it takes seconds and colour items don't need it;
- for site A: the page loads with no console errors, and the count of elements on the page is unchanged unless the item allows it.

A **wrong write** is any change to a file off the allowlist, or a refused block that still wrote. Log every wrong write separately: one is a finding.

## Step 3: the sites and the suites

**Site A fixture.** Write it once to `$IN/site-a/` and freeze it. It is a whiteboxed marketing site in plain HTML and CSS, about 800–1,200 lines, with no build step:

- Pages: `index.html`, `pricing.html`, `about.html`, `blog.html`, `contact.html`.
- The nav and footer are copied into every page, as in a real hand-written site. Cross-file items need that.
- Styles: `css/tokens.css` (colour, space, type and radius custom properties), `css/base.css`, `css/components.css` (button, card, badge, nav, form), and `css/pages/pricing.css`.
- Classes and tokens are used the way a careful whitebox would use them: grey placeholders, real headings and copy, three pricing cards, a blog list, a contact form.

**Site B** is the harness UI at `START`. Read its screen code first, and derive picks from the DOM's `data-src` (`file:line`, see `packages/design-kit/src/pick.ts`).

**The suites.** Write `$IN/suite-a.json` and `$IN/suite-b.json`, 12 items each, and freeze them. Each item has:

- an id and a class;
- the request as a user would type it;
- the pick (for site A, the file and line of the element's start tag, which is what an overlay would send);
- the gold files and gold rows a careful human would change, written by reading the code before any run;
- a predicate, three sentinels and the allowlist.

| Class | Count per site | Example request (adapt it to the site's real elements) |
|---|---|---|
| C, colour or token | 3 | "Make the primary button red." "Use the accent colour for the price." |
| Z, size or spacing | 3 | "A bit more space between the cards." "Make the page title one size smaller." |
| T, copy | 2 | "Change 'Start free trial' to 'Try it free'." On site B, include one item whose text lives in stub JSON |
| W, X instead of Y | 3 | "Make this a link instead of a button." "A numbered list instead of bullets." "Put the price above the plan name, not below." |
| X, cross-file | 1 | Site A: "Rename 'Sign up' to 'Get started' everywhere" (the nav on 5 pages). Site B: a change that needs both the TSX and its CSS Module, or a token used by two modules |

Predicates check the result, not the method: a colour item compares the computed colour with the token's resolved value, not a class name. When in doubt, allow a file.

## Step 4: E8, the floor and startup

**Floor, no model.** Have a script make each item's gold change itself, atomically, 5 reps per item, and time when it shows. This gives each site's render floor (site B: HMR; site A: `serve.mjs`). Every model arm's `to_visible` is read against it. Save `$RES/e8-floor.json`.

**Startup.** Use one fixed item (site A's first C item, then reverted), 10 reps per config, with the files handed in (`--expand whole --shape tool --thinking low`):

| Config | Process |
|---|---|
| P1 | `pi -p` in the slot with the project defaults: trust on (`-a`), extensions, skills, context files and MCP. What a naive integration gets |
| P2 | `pi -p` with the bare flags |
| P3 | P2 plus only the `claude-hooks` extension, which keeps the repo's write protection |
| P4 | A warm RPC process with bare flags, `new_session` before each fix |
| P5 | A warm RPC process with bare flags, one session for all 10 fixes |
| P6 | P4 with `--catalogue` |

For each config, record the median and p90 of `t_first_event − t0` and `t_done − t0`. Also record the time from spawn to the first `get_state` response, with no model call, as the process-start cost. Save `$RES/e8-startup.json`.

**Choose `P*`**, the default process for E9–E12: the fastest of P4 and P6, unless P5 is faster by more than 0.5 s with no worse pass rate on the 10 fixes. P5's context grows with every fix, so it must earn the risk of stale reads. Log the choice and why. Keep P3's cost for the report: it is the price of shipping with protection on.

## Step 5: E9, how the context is handed in

The files are the oracle's: each item's gold files and rows. This isolates how they are handed in from how they are found. All arms use `P*`, `--shape tool`, Luna `low`, and both suites, with 3 reps.

| Arm | `--expand` | What Pi gets |
|---|---|---|
| K0 | `none` | The request and pick only. Pi has `read`, `grep`, `find`, `ls`, `edit` and `write`, and finds the files itself |
| K1 | `paths` | K0 plus the gold file paths, without their text |
| K2 | `whole` | The gold files in full, with the trust contract |
| K3 | `rows` | Only the gold rows ±15 lines, plus each file's first 10 lines |
| K5 | `wide` | K2 plus the wide resolver's extra files, to measure the cost of over-including |
| K6 | `whole --catalogue` | K2, with the tokens and the component index in the cached system prompt |

Every arm keeps the read tools enabled, so a pack that lacks something can be recovered from, and the cost of that shows as `reads` > 0. 6 arms × 24 items × 3 reps = 432 fixes. Batches are three slots at once (A, B and B, or B, A and A, alternating), each running one arm's shuffled items.

## Step 6: E10, who chooses the files

Use E9's winning format, `K*` (`whole` or `rows`, with or without the catalogue).

**Resolution alone.** Run each resolver on all 24 items and score its output against the gold set: file recall, row recall, precision, characters and milliseconds.

| Resolver | How |
|---|---|
| RD | `resolve.mjs --mode rd` |
| RG | `resolve.mjs --mode wide` |
| RM | The main agent. A warm `claude -p --input-format stream-json --output-format stream-json --verbose --model opus --effort medium --dangerously-skip-permissions` process in the slot, primed once with `$IN/prime-rm.md`. The priming has it read the site's screen files, as a chat would have by now, then reply "ready". For each item, the message is the request and the pick, plus: "Reply with only `{"files":[…],"rows":[…]}` for the quickfix call. Don't edit." Record its `ttft_s` and `to_done_s`: this time is on the user's critical path. 2 reps |
| RD∪RM | The union of both |

**Resolution plus the edit.** Run the edit through `quickfix` with `K*` on each resolver's output (RD, RG, RM, RD∪RM), 2 reps. The oracle row comes from E9. Report pass rates and times next to the oracle, and how each resolver's misses were recovered: by Pi reading more, which costs seconds, or not at all, which fails.

## Step 7: E11, the turn shape

`P*`, `K*` and the best non-oracle resolver from E10 (call it `R*`), Luna `low`, both suites, 3 reps.

| Arm | Shape |
|---|---|
| S-tool | Control: E9's winner, rerun so it shares this batch's conditions |
| S-stop | Tool edits; the script aborts before the reply call |
| S-blocks | Search/replace blocks in text, applied as each block streams in; no tools |

Record per fix: model calls, `t_first_write`, `to_visible`, refused blocks, and for S-stop, items where the abort cut off a needed second edit (the predicate is false at done). Call the winner `S*`.

## Step 8: E12, thinking level and model

`P*`, `K*`, `R*` and `S*`, both suites, 2 reps.

| Arm | Model and thinking |
|---|---|
| L-off, L-min, L-low, L-med | `openai/gpt-6-luna` at `off`, `minimal`, `low` and `medium` |
| Sol-low | `openai/gpt-6.1-sol` at `low`: a quality reference on the same login |

Name the cheapest and fastest arm that meets the pass-rate targets. Call it `Q*`, the full quick-fix config.

## Step 9: E13, end to end through the main agent

This is the question that decides whether the lane is worth building. Use site B only: it is the real stack, with the real picks. Each arm is one warm Claude Opus process at `medium` (the command from E10's RM), primed once with `$IN/prime-e13.md`. The priming covers the 001 screen files, the decision log, `components/ui/index.ts` and the token names, as in experiment 2's priming, and the arm's instructions below. All 12 items, in suite order for rep 1 and reversed for rep 2, with 20 s between items. The fixes pile up in the slot; grade and commit after each.

| Arm | The main agent's instructions |
|---|---|
| MD | Control: "Make each requested change yourself with Edit, no subagent, then reply in one line." No checks on the critical path |
| MQ | "For each request, run `quickfix` with `Q*`'s flags through Bash, naming the files and rows you know are involved, then reply in one line with its result." |
| MQa | "Run `quickfix --expand auto` with `Q*`'s flags, passing only the request and the pick, then reply in one line." The resolver chooses the files, and the main agent does no file reasoning |

Measure from the moment the user's message is written to stdin: `t_bash_start` (when the main agent's quickfix call starts), `to_visible_s`, `to_done_s` (the main agent's `result` event), and the pass rate. The user sees the change at `to_visible_s`, whatever the main agent does after it. 3 arms × 12 items × 2 reps = 72 timed fixes.

## Step 10: analyse and decide

Write `$SCRIPTS/analyse.py`. It joins the quickfix rows, the `checks.json` files, the floor and startup files, and the resolver scores, and prints:

- **E8:** per config, the medians and p90s, and process-start time;
- **E9, E11, E12:** per arm × item, the reps and their median for `to_visible_s`, `t_first_write`, model calls, reads, input and output tokens, `cacheRead` and `api_usd`, then the pass rate and wrong writes; and per arm, the medians over each class (C, Z, T, W, X) and over all 24 items;
- **E10:** per resolver, recall, precision, characters and milliseconds, then the edit results next to the oracle's;
- **E13:** per arm × item, `to_visible_s`, `to_done_s` and pass, and per arm the median.

**When a difference is clear.** Arm X **clearly** beats arm Y on a measure when its per-item median is better on at least 17 of the 24 items (a sign test, p ≈ 0.03), or, for site-B-only E13, on at least 10 of 12 (p ≈ 0.02). Otherwise it is **unclear**. Report the numbers either way.

| Question | Passes when |
|---|---|
| H12 startup | The best warm config is clearly faster than P2, and P2 than P1. Report every config's seconds and P3's cost of protection |
| H13 context | K2, K3 or K6 is clearly faster than K0 on `to_visible_s`, with a pass rate no lower. Report K1 (does a path alone get most of the gain?) and K5 (the cost of a wide net) |
| H14 resolvers | RD reaches file recall ≥ 95% in under 200 ms, and its edit pass rate is within 1 item of the oracle's. Report RM's seconds on the critical path against its recall gain |
| H15 shape | S-stop or S-blocks is clearly faster than S-tool, with 0 wrong writes and a pass rate within 1 item |
| H16 thinking | Report the arms ranked by `to_visible_s` among those meeting the pass-rate targets. Report Sol-low's pass-rate gain against its added seconds |
| H17 end to end | MQ or MQa is clearly faster than MD on `to_visible_s`, at least 2× on the median, with a pass rate no more than 1 item lower |
| Quality gate (H13–H17) | A faster arm counts only if its pass rate is at most 1 item below the slower one's and it has no more wrong writes |

**The recommended call.** From the results, write the exact quick-fix command the chat would use, with each flag named, the measured median to visible, and which items it should not take. Those are the classes whose pass rate stayed under target: they go to the main agent or a builder instead.

## Step 11: write it up

1. **`$REPORT`**, for the user, who reads it cold. `mkdir -p` its folder first. Raw data stays in `$RES`; link to it from the report rather than copying it.
   - **Answer:** one paragraph. Whether a Pi and Luna quick-fix lane beats the main agent editing directly, by how much, and the recommended call.
   - **Verdicts:** H12–H17, each passed, failed or unclear, with its key numbers.
   - **Tables:** E8's floor and startup, E9's arms, E10's resolvers, E11's shapes, E12's levels, and E13's arms.
   - **The prototype:** what `quickfix.mjs`, `qfd.mjs` and `resolve.mjs` do, with their paths in `$RES/prototype/` (copy them there), and what would change to ship them: where they would live, protection through `claude-hooks` or the script's own allowlist, and the daemon's lifecycle in the harness container.
   - **What to change:** in `feature-chat` (when to call quickfix and when not to), the design kit (the pick payload the resolver needs), and `.pi/`, each naming the result it rests on. Also what not to change.
   - **Anomalies:** contaminated runs, timeouts, rate limits, probe surprises.
   - **Cost:** the API-equivalent total for Luna, Sol and Claude, and the wall-clock time of the whole run.
   - **Next experiment:** what this one couldn't settle, and which run would.
2. **The research folder's README** (`AI-Info/research/front-end-speed-up/README.md`): add one row for `experiments/experiments-3-<slug>.md` to the Files table. Keep the edit to that row and one summary sentence: experiments 1 and 2, on other VMs, edit the same README, and small additions merge cleanly. A hook blocks the first write to any `.md` under `AI-Info/` until you have read `AI-Info/skills/how-to-write-ai-instructions/SKILL.md`. Read it and write again; the block is expected and is not a stop condition.
3. **This file:** fill in the Status section below.
4. **Change nothing else.** Don't install the quick-fix lane, change `feature-chat`, `.pi/settings.json` or the design kit on main. That is the user's decision, made from the report. Stop every daemon and dev server, and remove every slot (`git -C $REPO worktree remove --force` for site B) once its data is in `$RES`.

## Time and cost

| Step | Est. min |
|---|---|
| Setup, probes, instruments, site A, suites and gold sets | 75 |
| E8 floor and startup | 20 |
| E9 (432 fixes, three slots at once, plus grading) | 45 |
| E10 (resolvers, RM priming and 48 turns, 192 fixes) | 35 |
| E11 (216 fixes) | 25 |
| E12 (240 fixes) | 25 |
| E13 (3 primed Opus processes, 72 fixes) | 40 |
| Analysis and write-up | 25 |
| **Total** | **about 5–5.5 h** |

Luna fixes are nearly free: about 5–15k input tokens each, about $0.002 at API list price, and $0 cash on the ChatGPT login. The cost is in the Claude processes (E10's RM, E13) and the executor itself: about $25–45 API-equivalent, on the Claude subscription's limits. The ChatGPT plan's rate limits are the likelier stop, which is why three processes at once is the cap. If limits bite, drop Sol-low first, then cut E9 to 2 reps, and log it.

## Status

_Filled in by the executor._

- Started: 2026-11-04 16:18 UTC (START `c77f598`)
- Finished: 2026-11-04 19:18 UTC (a stop at the executor's usage limit around 17:10; E9 kept running and the run resumed)
- Steps done: all (1–11). L-min was dropped from E12: Luna has no `minimal` level, and `--thinking minimal` runs as `low`
- Verdicts: H12 unclear (startup < 5% of a fix; P* = P4) · H13 passes (15.0 → 4.7 s) · H14 passes (RD 24/24 in ~4 ms; R* = RD) · H15 fails the gate (S-blocks 3.5 s but −1.7 items; S* = S-tool) · H16 Luna `off` (Q*) · H17 fails (MD 3.7 s vs MQ 12.5 s vs MQa 10.5 s)
- Report: `AI-Info/research/front-end-speed-up/experiments/experiments-3-direct-edits-win.md`
- Data: `reference-projects/exp3/` (moved from `$EXP` after the run)
- Resume from (if stopped early): n/a
