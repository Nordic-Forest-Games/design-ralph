# Experiments 2: what makes a front-end change near-instant

Nov 4, 2026 · written for an agent to run alone while the user is away.

**To run it:** in a fresh session, say: "Run `AI-Info/research/front-end-speed-up/experiments/experiments-2.md` end to end. I'm AFK, so don't ask me anything; log everything." The executor reads this whole file first and follows it. When it is done, the user reads the report at `$REPORT` (below).

## Why

The goal is a front end that changes almost as soon as the user asks: a small change in a few seconds, a new box showing content within half a minute. The Ralph loop stays the backend, and the feature chat stays the frontend. The research (`AI-Info/research/front-end-speed-up/`, start with `00-synthesis.md` then `10-lovable-parity.md`) says the preview is not what is slow. A warm `next dev` re-renders in under a second. What is slow is the model time before each change lands. The research proposes cures for that but has measured none of them.

`experiments-1.md` is running on another VM. It replays feature 001's three box builders to measure brief styles and parallel builders. This plan covers what that one leaves out: how long it takes from **a request to a change on screen**, for small edits as well as new boxes, and which path gets there fastest. It neither depends on experiment 1's results nor repeats its work.

**Nothing from the other VM is here.** 001's transcripts, its work-in-progress commits (`dcfad98`, `d1c2d8b`, `513b5eb`, `3232558`) and `TEMPFILES/experiments/exp1/` exist only there. Every baseline in this plan is measured on this VM, in this plan. Don't look for those files or reference them. The numbers in `front-end-speed-up/01`–`03` are fine to quote as context, but no hypothesis is judged against them.

| # | Question | Experiment |
|---|---|---|
| H6 | What is the floor: how fast does a file write show in the browser, per file type, with no model involved? Does stub JSON hot-reload at all? | E3 |
| H7 | Is a warm main agent editing directly much faster than today's path, where the chat delegates to a `frontend-builder`? | E4 |
| H8 | Which model and effort should make small edits: Opus at `xhigh`, `medium` or `low`, Sonnet at `low`, or Haiku? | E4 |
| H9 | Do an edit contract (preview first, trust the context, a two-line reply), async check hooks and the pick's `file:line` cut the time to visible further? | E5 |
| H10 | Does building a new box in small visible writes put content on screen much sooner, without making the box take longer or come out worse? | E6 |
| H11 | Can text and token edits be written back with no model, at about 1 s, without one wrong write? | E7 |

The targets that define "near-instant" for this plan:

| Change | Time from request to visible change |
|---|---|
| Text or token, through the overlay | ≤ 1 s (no model) |
| Small agent edit (class S below) | median ≤ 15 s |
| Medium agent edit (class M) | median ≤ 45 s |
| New box | first content ≤ 30 s, done ≤ 3 min |

## Paths, ports and names

| Name | Value |
|---|---|
| `REPO` | `/Users/ca_ai/Desktop/Projects/41.DesignRalph/Code1` |
| `EXP` | `$REPO/TEMPFILES/experiments/exp2` (gitignored) during the run; the data now lives in `reference-projects/exp2` |
| `IN`, `RES`, `SCRIPTS` | `$EXP/inputs`, `$EXP/results`, `$EXP/scripts` |
| `WTROOT` | `/home/app/exp2-wt` |
| `START` | The commit `HEAD` points to when the run starts (record it). It holds feature 001's finished chat screen |
| Route | `http://localhost:<port>/p/harness/001-feature-chat-screen` (E3–E5, E7); `http://localhost:<port>/p/harness` (E6) |
| Ports | worktree slot 1: dev `3201`; slot 2: `3202`; slot 3: `3203`; spike: `3210` |
| Run id | `e<n>-<arm>-<item>-r<rep>`, e.g. `e4-Mm-S2-r1`; a warm process that serves several edits is `e4-Mm-r<rep>` |
| `REPORT` | `$REPO/AI-Info/research/front-end-speed-up/experiments/experiments-2-<slug>.md`, where `<slug>` is 2–4 kebab-case words naming the headline finding (e.g. `experiments-2-main-agent-edits-in-9s.md`; `experiments-2-partial.md` if it stopped early) |

Worktrees go outside the repo, because Turbopack can pick the outer `pnpm-lock.yaml` as the workspace root when a checkout is nested in `Code1`. `/home/app` is inside the container, so copy everything you want to keep into `$RES` before you remove a worktree.

## Why agents run headless in their own worktree

Every model run in this plan is a headless `claude -p` process started with its worktree as the working directory, not an `Agent` call from your session. There are three reasons:

- **Isolation.** A subagent works in your session's directory, so a relative path lands in the main checkout. A process started in the worktree can't do that.
- **Variants without touching main.** `.claude/agents` and `.claude/skills` are relative symlinks into `packages/skills/`, so each worktree carries its own copy. An arm can change a skill, an agent or `.claude/settings.json` (a hook) inside its worktree only.
- **It is the shipped path.** The harness plans to run the unmodified CLI as one long-lived stream-json process per chat (`10-lovable-parity.md`). A warm main agent is exactly that process, kept open between requests.

The base command, which step 1 checks:

```bash
cd $WT && claude -p --input-format stream-json --output-format stream-json --verbose \
  --include-partial-messages --dangerously-skip-permissions \
  --model <opus|sonnet|haiku> --effort <level> [--agent <name>] [--append-system-prompt-file <f>]
```

Messages go in on stdin as `{"type":"user","message":{"role":"user","content":"…"}}`, one per line. The process stays open between messages, which keeps its prompt cache warm.

## Rules for the whole run

- **Don't change the main checkout.** Record `git -C $REPO status --porcelain` at the start, and compare after every batch. Any change: save `git -C $REPO diff` to `$RES/contamination-<batch>.patch`, restore the files, and mark the batch's runs contaminated. This plan file shows as untracked; that is expected.
- **Change `packages/skills/`, `.claude/` and `packages/design-kit/` only inside worktrees,** and only where an arm says so. E7's spike is throwaway: it never reaches main.
- **Don't commit or push on `main`.** Commits inside a detached worktree are fine and expected.
- **Don't use fast mode.** It bills usage credits even on a subscription.
- **Freeze every input before its first run** (edit suite, prompts, briefs, contracts, hooks) and record its `sha256sum` in `$RES/inputs.sha256`. An input changed between reps makes them incomparable.
- **At most three model processes at once,** in every batch, so machine load is the same for every arm. Wall time is the main measure.
- **Wait with the tools, not with `sleep`.** Run drivers with `run_in_background` and wait for them to finish. Wait for a dev server with `Monitor` and an until-loop on `curl`.
- **Write the log as you go,** to `$EXP/LOG.md`: one timestamped line per step and per anomaly. If the session is cut off, the next one resumes from it.

### Stop conditions

| Condition | Do |
|---|---|
| A transcript shows an `"effort"` other than the arm's (`grep -o '"effort":"[a-z]*"' … \| sort \| uniq -c`) | Stop the batch. Find out why (`CLAUDE_CODE_EFFORT_LEVEL` in the environment overrides everything), log it, fix the launch, rerun the batch |
| A usage-limit or rate-limit error | Stop launching. Write `$REPORT` with what finished and a "Resume from" line |
| One edit runs over 5 min, or a box run over 20 min | Kill it, record a timeout, continue |
| A dev server isn't serving the route within 3 min | Record it, skip that run, continue. If a whole batch fails this way, stop |
| A hook blocks a write | Record it in the run's notes; don't change the hook, unless the arm is about hooks |

## Step 1: set up and probe

1. `mkdir -p $IN $RES $SCRIPTS $WTROOT`. Log `claude --version`, `nproc`, `free -g`, the date, `START`, the baseline `git status --porcelain`, and `env | grep -i effort`. `CLAUDE_CODE_EFFORT_LEVEL` must be absent. `CLAUDE_EFFORT` is set by Claude Code itself and doesn't matter.
2. Copy `$REPO/AI-Info/research/front-end-speed-up/data/{common,timeline,cost}.py` into `$SCRIPTS` if they exist, for their transcript helpers and price table. Never write into `front-end-speed-up/data/`.
3. **Make a worktree** (the same recipe for every slot):

   ```bash
   WT=$WTROOT/<name>; git -C $REPO worktree add --detach $WT $START
   (cd $WT && pnpm install --frozen-lockfile)
   ```

   Start its dev server with `run_in_background`: `cd $WT && PORT=<port> pnpm --filter @harness/ui dev > $RES/<name>-dev.log 2>&1`. Wait until the route answers 200 (use `-L` if it redirects, and log that). If it needs a signed-in session, get one through the stub auth (`packages/ui/stubs/auth/`) and log how. Then request it once more, so every run finds a warm server.
4. **Probe the headless runner** with one throwaway worktree, and log each answer. Adjust the base command to what is true, and record the final command in `$IN/runner.md`:
   - stream-json input: send two messages to one process; the second turn's usage must show `cache_read_input_tokens` > 0.
   - `--effort low` shows `"effort":"low"` in the session's transcript under `~/.claude/projects/<cwd with / replaced by ->/`.
   - `--agent frontend-builder` runs with the builder's model and effort. If the flag doesn't load it, use `--model sonnet --effort medium --append-system-prompt-file` with the agent file's body.
   - A worktree's `.claude/settings.json` hooks fire, and `$CLAUDE_PROJECT_DIR` is the worktree.
   - Background subagents in `-p` mode: launch a `frontend-builder` in the background, and record whether the stream stays open until it reports, or the turn ends first. Lane T's "done" time depends on it (E4).

## Step 2: the instruments

All of them live in `$SCRIPTS`. Test each against a scripted file write before any model runs.

**`watch.mjs`, the visibility watcher.** Playwright (`@playwright/test` resolves from `$WT/packages/design-kit/`; browsers in `$PLAYWRIGHT_BROWSERS_PATH`, `/home/app/pw-browsers`). It opens the route at 1440×900 and never reloads. It takes a predicate (a JS function over the page) and records, in epoch ms, when the predicate first becomes true (`page.waitForFunction`, 50 ms polling). If the predicate is still false 20 s after the change is done, it reloads once and records whether it is true then (`needed_reload`). It also records any Next error overlay that appeared and how long it stayed.

**`drive.mjs`, the run driver.** It starts or reuses a headless `claude` process, sends a message and records:

| Field | Definition |
|---|---|
| `t0` | When the message was written to stdin |
| `t_first_write` | First change to a file under `$WT/packages/ui/{src,stubs}` or `$WT/packages/design-kit/src` (`fs.watch`, recursive) |
| `t_visible` | From the watcher, for the request's predicate |
| `t_done` | The turn's `result` event, or for lane T the later of that and the builder's report (see the step 1 probe) |
| `to_visible_s`, `to_done_s` | `t_visible − t0`, `t_done − t0` |
| `ttft_s` | `t0` to the first streamed token |
| `tool_calls`, `reads`, `writes`, `checks` | Counted from the stream; checks are Bash calls running lint, typecheck, test or `curl` |
| `output_tokens`, `thinking_tokens`, `input_tokens`, `cache_read`, `cache_write` | From the turn's usage (deduplicate by message id); `input_tokens` counts fresh, cache-write and cache-read input |
| `api_usd` | API-price equivalent from `cost.py`'s rates, or from the pricing page if `cost.py` isn't here |

Write one JSON row per request to `$RES/runs.jsonl`, and keep the raw stream as `$RES/<run>/stream.jsonl`.

**`grade_edit.sh`, the quality check for an edit.** Run it after each request, untimed, before the next one goes. It saves `$RES/<run>/checks.json` with:
- the predicate's result at done;
- `git diff --stat` since the edit started (commit the worktree before each request, so each diff is the request's work only);
- whether every changed file is on the edit's allowlist;
- whether `package.json` or the lockfile changed;
- `pnpm --filter @harness/ui lint` and `typecheck`, each compared with their state before the request. Only new failures count.

An edit **passes** when the predicate is true, every file is on the allowlist, no dependency was added, and nothing new fails.

## Step 3: the edit suite

Write `$IN/edit-suite.json` and freeze it. Each item has an id, a class, the user's request as they would type it, the pick (the `data-src` and component the overlay would attach, found by Alt-click or from the DOM), a predicate, and a file allowlist. Read the code at `START` first. If an item below doesn't fit the screen as built, replace it with one of the same class and kind, and log why.

| Id | Class | Request | Kind |
|---|---|---|---|
| S1 | S | "Rename the Send button to 'Send now'." | Copy in a client component |
| S2 | S | "Make the decision number on each record card use the accent colour." | Token swap in a CSS Module |
| S3 | S | "A bit more space between the record cards." | Spacing token step |
| S4 | S | "Make the record card title one size smaller." | Type-scale token step |
| S5 | S | "Change the first decision's title to 'Route lives under /p/…'." | Stub JSON copy (`get-decisions.json`) |
| M1 | M | "Show how many decisions there are next to the Decisions tab name." | Data already in a stub, shown in a server component |
| M2 | M | "Put the badge on the right end of the record card's top row, and the number on the left." | Layout in TSX and CSS |
| M3 | M | "When the input is empty, grey out Send and show 'Type a message' as a tooltip on it." | Behaviour and a shared component (`Tooltip`) |

Predicates check the result, not the method. S2 compares the computed colour with the accent token's resolved value, not a class name. Allowlists list every file a careful human would touch. When in doubt, allow the file.

The message the driver sends is the request followed by the pick, as the composer would attach it: `Picked: <data-src> (<component>)`. E5's no-pick arm drops that line.

## Step 4: E3, the floor (no model)

Use one worktree on port 3201. For each case, a script writes the file atomically (write a temp file next to it, then rename it over the original), and the watcher times when the change shows. Ten reps per case, alternating between two values, with 3 s between reps.

| Case | File | Change |
|---|---|---|
| F1 | A client component's TSX (`composer.tsx`) | Button text |
| F2 | A server component's TSX (one the route renders on the server; find it) | Heading text |
| F3 | A CSS Module | One declaration's token |
| F4 | `src/styles/tokens.css` | One custom property's value |
| F5 | A stub JSON (`get-decisions.json`) | One string |
| F6 | `tweaks.json` through `POST /design-kit/tweaks` | One tweak value |
| F7 | F1 with a plain, non-atomic write | Button text |

Record per case the median and p90 of `to_visible`, the `needed_reload` count, and the error-overlay count. Save the results as `$RES/e3-floor.json`.

**E3b, the stub refresh spike.** If F5 needs a reload, add a dev-only stub watcher in the worktree, and nowhere else. It is a design-mode route streaming server-sent events when a file under `stubs/` changes, plus a client hook in the overlay that calls `router.refresh()` on each event. Time-box it to 30 min. Rerun F5 with it and record the same numbers. Save the patch as `$RES/e3b-stub-refresh.patch`. This tests the research's claim (`08-proposal-instant-chat.md`, L10) that stub JSON never hot-reloads, and how cheap the fix is. Keep the patch: E4–E7 apply it to every worktree if it worked, so S5 and E7's stub edits are measured with it, and E3 says how much it is worth on its own.

## Step 5: E4, edit lanes

Each lane is one way of making the edit. A warm lane gets its edits in one long-lived process, in the suite's order for rep 1 and reversed for rep 2. The edits pile up in the worktree: the suite touches different spots, so the order matters little, and the reverse order cancels what is left. Between requests the driver waits 20 s, the time a user takes to look, then runs `grade_edit.sh`, commits, and sends the next one.

| Lane | Who makes the edit | Launch |
|---|---|---|
| T (today) | The feature chat at today's level: a warm Opus at `xhigh` that follows `feature-chat` and briefs a `frontend-builder` when the skill says to | `--model opus --effort xhigh` |
| B | A cold `frontend-builder` per edit, briefed with the request and the pick (a new process per edit, so no warmth) | `--agent frontend-builder` |
| Mx | A warm Opus editing directly | `--model opus --effort xhigh` |
| Mm | Same | `--model opus --effort medium` |
| Ml | Same | `--model opus --effort low` |
| Sl | A warm Sonnet editing directly | `--model sonnet --effort low` |
| H | A warm Haiku editing directly | `--model haiku` (log the effort it shows) |

**Priming.** Every warm lane starts with one frozen priming message, `$IN/prime.md`, whose cost and time are recorded separately (`e4-<lane>-prime-r<rep>`). It stands in for the warmth a real chat has by the time the user makes small edits. It tells the agent:

- it is the feature chat for `001-feature-chat-screen`, in the frontend stage, with the user watching the preview at the route;
- to read the feature's `decisions.md`, the screen's components under `p/[project]/[feature]/`, `components/ui/index.ts`, the token names in `tokens.css`, and the two references in `.claude/skills/feature-chat/references/`, then reply "ready";
- for lane T only, to read `.claude/skills/feature-chat/SKILL.md` and handle each request as stage 1b/1c says, which means briefing a builder where the skill says to;
- for the direct lanes, to make each requested change itself, without a subagent, then run lint and typecheck on what it touched and `curl` the route, and reply in two lines;
- never to ask a question: the user is away. Where a request is ambiguous, pick the reading the screen's decisions favour, and say which.

Lane B gets no priming. Its brief per edit is the request, the pick, the feature's slug and the route.

**Cost control.** T and B take minutes per edit, so they get the S2, S5, M1 and M2 edits only, two reps each. The other five lanes get all eight edits, two reps each: 96 timed edits in all.

**Batches,** three processes at a time, each in a fresh worktree from `START` on ports 3201–3203. A lane's first appearance is its rep 1, its second its rep 2. The order spreads drift over the afternoon across the lanes:

| Batch | Lanes |
|---|---|
| 1 | T, Mm, Sl |
| 2 | B, Mx, H |
| 3 | Ml, Mm, T |
| 4 | Sl, B, Mx |
| 5 | H, Ml |

## Step 6: E5, the edit contract, check hooks and the pick

Use the fastest E4 direct lane whose pass rate is at most one edit below the best direct lane's. Name it `L*` and log why. Four arms, each a warm `L*` process with the same priming, all eight edits, two reps:

| Arm | Change |
|---|---|
| E5-0 | Control: `L*` exactly as in E4, rerun now so it shares this batch's conditions |
| E5-K | Adds the edit contract `$IN/contract.md` to the priming message, verbatim below |
| E5-KH | The contract, plus an async check hook in the worktree's `.claude/settings.json`. The contract's checks sentence becomes "Don't run lint, typecheck or curl yourself; a hook does, and tells you if something failed." |
| E5-KnoP | The contract with no pick line in the requests |

The contract:

> Change the preview first and talk after: make the edit as soon as you know it, in as few writes as possible, the visible part first. Trust your context: you read these files already; don't read one again unless your edit failed or the file changed since. Make independent tool calls in parallel. Use tokens and the shared components only. After the edit, run lint and typecheck on the files you touched and `curl` the route. Reply in at most two lines: what changed, and any reading of the request you had to pick.

**The hook** for E5-KH: a `PostToolUse` hook on `Edit|Write` that runs Biome on the changed file, an incremental typecheck and a `curl` of the route, in the background, and wakes the agent only on failure. Check the current option names (`async`, `asyncRewake` or whatever the docs now call them) at `https://code.claude.com/docs/en/hooks` before you write it. Record the final hook in `$IN/hook.json`. Leave the worktree's other hooks in place.

Batches: `[E5-0, E5-K, E5-KH]` for rep 1, then `[E5-KnoP, E5-0, E5-K]`, then `[E5-KH, E5-KnoP]` for rep 2.

## Step 7: E6, a new box, visible early

A new screen gives the builders a box that nobody has built before: the project home at `/p/[project]`, which doesn't exist yet. Its decisions are fixed here, so no user is needed. Freeze them as `$IN/project-home-decisions.md`:

- **P1.** Route `/p/[project]`, a server component. It reads `getProjectHome(project)`, a stub returning `{ project: { name, status: 'live' | 'paused' }, features: { slug, name, stage: 'frontend' | 'backend' | 'done', summary, updatedAt }[] }`.
- **P2. Header box:** the project name as the page heading, a `Badge` with its status, and a primary `Button` "New feature" linking to `/p/[project]/new`. Make the link only, not the route.
- **P3.** Under the heading, one line: "`N` features · last change `<relative time>`".
- **P4. Feature list box:** one card per feature, newest first, showing its name, a stage badge (Frontend, Backend, Done), the relative time of its last change and its one-line summary.
- **P5.** Each card links to `/p/[project]/[feature]`.
- **P6.** No features: "No features yet. Start one with New feature."
- **P7.** Success state at desktop width only, plus P6's empty state. Use tokens and `components/ui` only.

**Prep,** committed once in a worktree as "exp2 project-home wireframe": a page at that route with two labelled wireframe boxes (Header and Feature list), styled as feature-chat stage 1a makes them. Also commit the typed stub function, its types and `stubs/<slug>/get-project-home.json`, with a `success` state of five features and an `empty` state, so the box runs measure UI work only. That is how the contract pack would arrive at this stage (`15-research-backend-handoff.md`). Check that lint, typecheck and the route pass. Each run starts from this commit.

| Arm | Who builds the box | Brief |
|---|---|---|
| B1 | A cold `frontend-builder` | The box's decisions quoted in full, the route and the files; written the way feature-chat writes a brief |
| B2 | A cold `frontend-builder` | B1, plus: "Write in visible steps. First replace the wireframe box with the JSX and the real copy from the stub, unstyled; then the CSS Module; then the details. Each step is its own write, so the user sees the box fill in." |
| M2 | A warm Opus at `medium` editing directly, primed as in E4 but on the project-home files and decisions | B2's text as the user's request |

Both boxes × 3 arms × 2 reps = 12 runs, in batches of three (one per arm, the same box). Add two predicates per box to the driver: `first_content`, when the box's wireframe label is gone or one string from the stub shows inside it; and `complete`, when all of the box's decisions are checkable in the DOM (P2 and P3, or P4 and P5, plus P6 forced through the stub state cookie). Record `to_first_content_s`, `to_complete_s` and `to_done_s`.

**Grade blind.** Run one grader per box, a `general-purpose` agent. Give each run of the box a shuffled label, and keep the mapping in `$RES/grading/e6-<box>-key.json`, which the grader never sees. Hand it each label's diff, a 1440×900 screenshot and `checks.json`. Per label, it writes to `$RES/grading/e6-<box>.md`:
- each decision implemented: yes, partial or no;
- unrequested additions;
- whether it reused `components/ui` and tokens or remade them;
- craft from 1 to 5;
- a one-line verdict.

Tell it not to guess which arm produced a run.

## Step 8: E7, no-model write-back (spike)

Use one worktree on port 3210. This is a throwaway build: it measures whether the research's "about 1 s, never a wrong write" claim for overlay edits holds on this stack (`12-research-visual-editing.md`). Time-box the build to 75 min. If the time runs out, measure what works and say so.

Build, in the worktree only:
1. **The column in the stamp:** `data-src="file:line:col"` from the `jsxDEV` source argument (`packages/design-kit/src/jsx-dev-runtime.ts`). Keep `pick.ts` compatible with it.
2. **`POST /design-kit/edit {src, before, after}`,** design mode only. Parse the file at `src` with `@babel/parser`, which you may add as a dev dependency in the worktree for the spike. Find the JSX element starting at line:col, require exactly one direct `JSXText` child whose trimmed text equals `before`, splice `after` into those exact bytes, and write the file atomically. Failing that, look for `before` as a whole JSON string value in exactly one file under `stubs/` and replace it there (E3b's refresh shows it). Otherwise answer 409 with a reason. Never write anything else.
3. **`POST /design-kit/token {name, value}`:** replace the value of exactly one `--name:` declaration in `tokens.css`. Otherwise answer 409.

**The corpus.** With the route open, collect 40 elements whose own text is visible and that carry `data-src`. Take a mix: literal JSX text, text from a stub, text passed as a prop into a shared component such as `Button`, and text from a constant (for example `FEATURE_SENTENCE`). Label each with where its text really lives, found by reading the code, before calling the route. For each one, call the route with a new string, then record:
- the outcome: **correct** (visible, and the diff is exactly that span); **refused** (409, no diff); or **wrong** (any other diff, or a 200 that changes nothing visible);
- `to_visible` from the request.

Then run 10 token edits through the token route. Revert the worktree after each call. Save the corpus, the outcomes and the patch to `$RES/e7/`.

## Step 9: analyse and decide

Write `$SCRIPTS/analyse.py`. It joins `runs.jsonl`, the `checks.json` files, `e3-floor.json`, E7's outcomes and the unblinded grades, and prints:
- **E3:** per case, median and p90 to visible, reloads needed, error overlays;
- **E4 and E5:** per lane or arm × edit, both reps and the median for `to_visible_s`, `to_done_s`, `ttft_s`, tool calls, reads, output and thinking tokens, and `api_usd`, then the pass rate; and per lane, the median over S edits and over M edits;
- **E6:** per arm × box, `to_first_content_s`, `to_complete_s`, `to_done_s`, and the grades;
- **E7:** the share correct, refused and wrong per corpus kind, and the median and p90 to visible.

**When a difference is clear.** In E4 and E5, lane X **clearly** beats lane Y on a measure when its per-edit median is better on at least 7 of the 8 edits (a sign test, p ≈ 0.035), or on all 4 for the T and B lanes. In E6, X beats Y clearly when both reps beat both of Y's reps on both boxes. Otherwise the difference is **unclear**. Report the numbers either way.

| Question | Passes when |
|---|---|
| H6 floor | F1–F4 median to visible ≤ 300 ms with no reloads needed. Report F5–F7 as found, and whether E3b brings F5 under 1 s |
| H7 warm main vs today | The best direct lane clearly beats T and B on `to_visible_s`, at least 3× faster on the median over their shared edits, with a pass rate no lower |
| H8 model and effort | Report the lanes ranked by S and M medians among those passing ≥ 9 of 10 S edits and ≥ 5 of 6 M edits. Name the cheapest that meets the S and M targets |
| H9 contract, hook, pick | E5-K vs E5-0 and E5-KH vs E5-K: clearly faster `to_visible_s`, with no more failures at done. E5-KnoP vs E5-K: report the pick's worth in seconds and reads |
| H10 visible steps | B2 vs B1: `to_first_content_s` ≤ 50% of B1's, clear, with `to_complete_s` not more than 15% slower and craft within 0.5. Report M2 against both |
| H11 no-model edits | 0 wrong writes; ≥ 60% of literal-text and stub-text items correct; median to visible ≤ 1 s |
| Quality gate (H7–H10) | A faster lane or arm counts only if its pass rate is at most one edit below the slower one's, or, in E6, its decisions implemented are within 5 points and its craft within 0.5 |

**Lane routing.** From the results, write the table the feature chat would follow: for each kind of change (text, token, S edit, M edit, new box, states), which path makes it fastest while still passing, and its measured median to visible. Mark each cell measured or estimated.

## Step 10: write it up

1. **`$REPORT`**, for the user, who reads it cold. `mkdir -p` its folder first. Raw data stays in `$RES`; link to it from the report rather than copying it.
   - **Answer:** one paragraph. How close this stack gets to near-instant, and the three changes that get it closest, with their measured times.
   - **Verdicts:** H6–H11, each passed, failed or unclear, with its key numbers.
   - **Tables:** E3's floor, E4's lanes, E5's arms, E6's arms with their grades, E7's outcomes, and the lane-routing table.
   - **What to change:** in `feature-chat`, `frontend-builder.md`, the design kit and the `cdv` alias, each naming the result it rests on. Also what not to change.
   - **Anomalies:** contaminated runs, timeouts, skipped runs, probe surprises.
   - **Cost:** the API-equivalent total, and the wall-clock time of the whole run.
   - **Next experiment:** what this one couldn't settle, and which run would.
2. **The research folder's README** (`AI-Info/research/front-end-speed-up/README.md`): add one row for `experiments/experiments-2-<slug>.md` to the Files table. Keep the edit to that row and one summary sentence: experiment 1, on the other VM, edits the same README, and small additions merge cleanly. A hook blocks the first write to any `.md` under `AI-Info/` until you have read `AI-Info/skills/how-to-write-ai-instructions/SKILL.md`. Read it and write again; the block is expected and is not a stop condition.
3. **This file:** fill in the Status section below.
4. **Change nothing else.** Don't apply any finding to `feature-chat`, `frontend-builder.md`, the design kit or settings on main. That is the user's decision, made from the report. Remove every worktree (`git -C $REPO worktree remove --force`) once its data is in `$RES`.

## Time and cost

| Step | Est. min |
|---|---|
| Setup, probes, instruments, edit suite | 50 |
| E3 floor, plus E3b | 30 |
| E4 (5 batches; priming plus 8 edits per warm process, about 10 min each; T and B slower) | 65 |
| E5 (3 batches) | 35 |
| E6 (4 batches, plus prep and grading) | 45 |
| E7 spike and corpus | 90 |
| Analysis and write-up | 25 |
| **Total** | **about 5.5–6 h** |

At API prices it comes to about $40–70 equivalent. Warm edits are cheap, since each one reads mostly from the cache. The cost sits in lanes T and B, in E6's builders, in priming and in the executor itself. On the subscription it costs no cash but uses plan limits, which is why the usage-limit stop condition exists. If the limits are tight, drop E5-KnoP first and lane H second, and log it.

## Status

_Filled in by the executor._

- Started: 2026-11-04 15:58 UTC at `c77f598`
- Finished: 2026-11-04 19:00 UTC (paused 17:05–18:21 at the 5-hour usage limit; E5 batch 2 rerun after the reset)
- Steps done: 1–10, all experiments (E3 + E3b, E4 96 edits, E5 64 edits, E6 12 boxes + blind grading, E7 50 write-backs)
- Verdicts: H6 passed · H7 passed · H8 every direct lane meets the targets (Opus low fastest, Haiku cheapest) · H9 passed for contract + hook (contract alone: faster, one more failure) · H10 failed · H11 passed
- Report: `AI-Info/research/front-end-speed-up/experiments/experiments-2-main-agent-edits-in-3s.md`
- Data: `reference-projects/exp2/` (moved from `$EXP` after the run)
- Resume from (if stopped early): –
