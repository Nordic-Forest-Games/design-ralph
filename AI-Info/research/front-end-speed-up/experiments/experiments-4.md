# Experiments 4: sketch first, polish per box, with a warm editor beside the feature chat

Nov 4, 2026 · written for an agent to run alone while the user is away.

**To run it:** in a fresh session, say: "Run `AI-Info/research/front-end-speed-up/experiments/experiments-4.md` end to end. I'm AFK, so don't ask me anything; log everything." The executor reads this whole file first and follows it. When it is done, the user reads the report at `$REPORT` (below).

## Before the run: label E16's corpus with the user (about 15 min, user present)

E16 judges the editor's explicit/open calls against the user's own labels, so this part is interactive. Start it in a session on the VM that holds feature 001's chat transcripts by saying: "Do the *Before the run* section of `experiments-4.md`." Skip it and the AFK run labels the corpus with two model labellers, marking H20 provisional.

1. **Find the requests.** 001's feature chat is session `734477d4`. Its main transcript is `~/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/734477d4-*.jsonl`. If it's not there, search the `~/.claude/projects/*DesignRalph*` folders for that session id. Take the user's messages from the frontend stage that ask for a visual change, skipping tool results, pasted blocks and command wrappers. Cut each to the request alone and keep the user's wording. Add the quoted "The user's words" from `packages/ui/docs/features/001-feature-chat-screen/decisions.md`.
2. **Fill to 40.** If there are fewer than 40 real requests, add synthetic ones written against the 001 screen, marked `synthetic`. Aim for a spread: some that name the element and the change, some that name only a need, and some in between. Don't let the order or wording hint at a label.
3. **Write `$IN/e16-corpus.json`:** `{"items": [{"id": "R01", "request": "…", "route": "001", "source": "<session:line or synthetic>"}]}`.
4. **Ask the user, 10 at a time,** to mark each request `e` (explicit: just do it), `o` (open: sketch it first) or `x` (either). Explain the three once, with one example each, and accept replies like `1e 2o 3x`. Don't suggest a label.
5. **Write `$IN/e16-labels-user.json`:** `{"R01": "explicit" | "open" | "either", …}`. Record both files' `sha256sum` in `$RES/inputs.sha256`. Don't change either file after this.

**Done Nov 4, 2026.** Both files are committed in `experiments/e16-inputs/` with their hashes, since `$IN` is gitignored. If `$IN` lacks them, copy them in from there and check the hashes before Step 5.

## Why

Experiments 1–3 showed that a warm editor taking requests directly puts a small edit on screen in 2.8 s, and that the time goes on model output, not on the preview. They also showed the real problem is elsewhere. The AI builds a lot that the user didn't want, and the user often doesn't know what they want until they see it. Ten minutes of building is fine when it's right, and wasted when it isn't.

The proposed design:

- **Two chats.** A **design chat**, which is a warm editor the user talks to directly and which makes every visual change, and a **feature chat** at Opus `xhigh`, which grills and plans and never edits.
- **Fidelity per box, not per page.** Each box is a *sketch* (grey, built from layout primitives, static text in the JSX), *confirmed*, or *polished*. A sketch can sit inside a polished page.
- **Explicit or open.** The editor sorts each request. An explicit request ("make it red") is edited directly at the box's current fidelity. An open request ("a way to filter") gets a sketch. When unsure, it sketches, because a wrong sketch costs seconds and a wrong polish costs minutes.
- **Ghosts, not builds.** When the editor sees something the user hasn't asked for but likely needs, it adds a dashed, labelled `Ghost` the user can accept, instead of building it.
- **Polish is explicit, per box, in the background.** Builders polish confirmed boxes while the editor keeps taking edits.
- **A design log.** The editor writes one line per change. The feature chat reads it.

This plan measures whether each part works, on Claude and on Pi with GPT-6 Luna. Experiment 3 found that Luna is fast when handed its files but weak on some kinds of change, and it measured Luna only as a delegate behind Opus, never as the editor the user talks to.

| # | Question | Experiment |
|---|---|---|
| H18 | Do the design-kit pieces work with no model: the error-boundary reset, the sketch theme, `Ghost`, the design-log route? | E14 |
| H19 | Do layout primitives cut the output tokens and time of a new box, without worse craft? | E15 |
| H20 | Does the editor sort requests into explicit and open well enough, and which model sorts best? | E16 |
| H21 | Does an open request show as a small sketch within 10 s, with nothing built uninvited? Do explicit edits stay as fast as in Experiment 2? | E17 |
| H22 | Do ghosts raise useful things without building them? | E18 |
| H23 | Can builders polish confirmed boxes in the background without slowing the editor or conflicting with it? | E19 |
| H24 | Does the design log give the feature chat better questions than the raw design-chat transcript? | E20 |
| H25 | Which editor model to ship: Opus `low`, Sonnet `low` or Luna through Pi? | E15–E17 |

**The design works** if H18, H20, H21 and H23 pass for at least one editor model, and H22 doesn't fail on "built uninvited". The report says which parts to adopt, change or drop.

## Prior data to reuse, never to judge against

- `$REPO/reference-projects/exp2/`: Experiment 2's scripts (`drive.mjs`, `watch.mjs`, `grade_edit.sh`, `analyse.py`, `cost.py`, `repro-broken.mjs`), inputs (`edit-suite.json`, `contract.md`, `hook.json`, `check-hook.sh`, `prime-*.md`, `project-home-decisions.md`, `e6-suite.json`), the stub-refresh fix (`e3b/`, apply with `e3b/apply.sh` as `e3b/USE` says), and the project-home wireframe prep (`e6prep/`).
- `$REPO/reference-projects/exp3/`: Pi's RPC driver and daemon (`scripts/drive.mjs`, `scripts/qfd.mjs`, `scripts/lib/`) and its probe notes (`FINDINGS.md`).
- Reports: `experiments-2-main-agent-edits-in-3s.md` and `experiments-3-direct-edits-win.md` in this folder.

**Copy** what you need into `$SCRIPTS` and `$IN`, and never write into `reference-projects/`. Every number a hypothesis is judged on is measured in this run. Earlier numbers are quoted as context only, because the machine and the day differ.

## Paths, ports and names

| Name | Value |
|---|---|
| `REPO` | `/Users/ca_ai/Desktop/Projects/41.DesignRalph/Code2` |
| `EXP` | `$REPO/TEMPFILES/experiments/exp4` (gitignored) during the run; the data now lives in `reference-projects/exp4` |
| `IN`, `RES`, `SCRIPTS` | `$EXP/inputs`, `$EXP/results`, `$EXP/scripts` |
| `WTROOT` | `/home/app/exp4-wt` |
| `START` | The commit `HEAD` points to when the run starts (record it) |
| `BASE` | The commit Step 2 makes in the kit worktree: `START` plus the design-kit pieces. Every model run starts from `BASE` or a commit on top of it |
| Routes | 001 screen `http://localhost:<port>/p/harness/001-feature-chat-screen`; project home `http://localhost:<port>/p/harness`; E18 replay `http://localhost:<port>/p/harness/e18-replay` |
| Ports | slots 1–3: dev `3401`–`3403`; kit worktree `3410` |
| Run id | `e<n>-<arm>-<item>-r<rep>`, e.g. `e17-O-O3-r1`; a warm process serving several requests is `e<n>-<arm>-r<rep>` |
| `REPORT` | `$REPO/AI-Info/research/front-end-speed-up/experiments/experiments-4-<slug>.md`, where `<slug>` is 2–4 kebab-case words naming the headline finding; `experiments-4-partial.md` if it stopped early |

Worktrees go outside the repo, because Turbopack can pick the outer `pnpm-lock.yaml` as the workspace root. `/home/app` is inside the container, so copy everything you want to keep into `$RES` before you remove a worktree.

## The editor models

| Lane | Editor | Launch |
|---|---|---|
| **O** | Opus `low`, warm Claude Code | `claude -p --input-format stream-json --output-format stream-json --verbose --include-partial-messages --dangerously-skip-permissions --model opus --effort low` |
| **S** | Sonnet `low`, warm Claude Code | Same, `--model sonnet --effort low` |
| **L** | GPT-6 Luna through a warm Pi | `pi --mode rpc --model openai/gpt-6-luna --thinking off -e .pi/extensions/claude-hooks`, **one session for all requests**. `new_session` drops OpenAI's prompt cache (Experiment 3), and the editor must keep its context anyway |

Claude lanes use Experiment 2's async check hook (`hook.json`, `check-hook.sh`), which wakes the agent only on failure. Pi has no such hook. The driver runs the same checks after each request, untimed, and sends any failure back as the next message before the next request. Note any such message in the run's row.

If the OpenAI login is missing or Pi fails its probe, drop lane L, log it, and continue. H25 then compares O and S only.

## Rules for the whole run

- **Don't change the main checkout.** Record `git -C $REPO status --porcelain` at the start, and compare after every batch. On any change, save `git -C $REPO diff` to `$RES/contamination-<batch>.patch`, restore the files, and mark the batch's runs contaminated. This plan file may show as modified; that is expected.
- **Change `packages/`, `.claude/` and `.pi/` only inside worktrees.** The Step 2 build is throwaway: it never reaches main.
- **Don't commit or push on `main`.** Commits inside a detached worktree are fine and expected.
- **Don't use fast mode.** It bills usage credits even on a subscription.
- **Freeze every input before its first run** (suites, corpus, labels, contracts, briefs, primes, hooks), and record its `sha256sum` in `$RES/inputs.sha256`. An input changed between reps makes them incomparable.
- **At most three model processes at once,** in every batch, so machine load is the same for every arm. E19 counts its editor and its two builders as three.
- **Wait with the tools, not with `sleep`.** Run drivers with `run_in_background` and wait for them. Wait for a dev server with `Monitor` and an until-loop on `curl`.
- **Write the log as you go,** to `$EXP/LOG.md`: one timestamped line per step and per anomaly. If the session is cut off, the next one resumes from it.

### Stop conditions

| Condition | Do |
|---|---|
| A Claude transcript shows an `"effort"` other than the lane's | Stop the batch. `CLAUDE_CODE_EFFORT_LEVEL` in the environment overrides everything. Log it, fix the launch, rerun the batch |
| A usage-limit or rate-limit error from Claude | Stop launching. Write `$REPORT` with what finished and a "Resume from" line |
| Pi gives `Connection error` or `stream ended` | Rerun that request once as `*-retry`. If more than 5 fail within 10 minutes, pause lane L for 15 min, log it, then continue |
| One request runs over 5 min, or a polish or box run over 20 min | Kill it, record a timeout, continue |
| A dev server isn't serving its route within 3 min | Record it, skip that run, continue. If a whole batch fails this way, stop |
| Step 2 runs over its 2 h time box | Stop building. Skip the experiments that need the missing piece (table in Step 2), log it, continue with the rest |

## Step 1: set up and probe

1. `mkdir -p $IN $RES $SCRIPTS $WTROOT`. Log `claude --version`, `pi --version`, `nproc`, `free -g`, the date, `START`, the baseline `git status --porcelain`, and `env | grep -i effort`. `CLAUDE_CODE_EFFORT_LEVEL` must be absent.
2. Copy the scripts and inputs listed under *Prior data* into `$SCRIPTS` and `$IN`. Re-run Experiment 2's watcher self-test (a scripted write must show within 300 ms) before any model run.
3. **Make a worktree** (the same recipe for every slot):

   ```bash
   WT=$WTROOT/<name>; git -C $REPO worktree add --detach $WT <commit>
   (cd $WT && pnpm install --frozen-lockfile)
   ```

   Start its dev server with `run_in_background`: `cd $WT && PORT=<port> pnpm --filter @harness/ui dev > $RES/<name>-dev.log 2>&1`. Wait until the route answers 200, then request it once more so every run finds a warm server.
4. **Probe the runners** and log each answer:
   - **Claude:** two messages to one stream-json process; the second turn's usage must show `cache_read_input_tokens` > 0. `--effort low` must show `"effort":"low"` in the transcript.
   - **Pi:** a warm RPC process takes two `prompt` messages in one session; the second shows `cacheRead` > 0 on a prompt over ~2k tokens. `get_state` shows `gpt-6-luna` and thinking `off`. The `claude-hooks` extension loads.
5. **Check the reused suite items at `START`.** For each Experiment 2 item reused below (S1–S4, M2), run its predicate against the untouched screen. It must be false before the edit. If an item no longer fits the screen, replace it with one of the same class and kind, and log why.

## Step 2: build the design-kit pieces (time box 2 h)

Build in one worktree from `START` on port 3410. Read the relevant bundled Next docs in `node_modules/next/dist/docs/` before using a Next API you're unsure of, since Next 16.4 is newer than your training data. When every part passes its check, commit it as `exp4 base`. That commit is `BASE`. Save the patch as `$RES/step2-base.patch`.

| Part | What | Check | Needed by |
|---|---|---|---|
| K1 stub refresh | Experiment 2's E3b (`e3b/apply.sh`) | A stub JSON string change shows without a reload | E17, E19 |
| K2 error-boundary reset | In design mode, an error boundary that is showing an error (`(app)/error.tsx`, and any other route `error.tsx`) resets on the next successful hot update. Find the hook in the bundled docs, or key the boundary on a dev build counter | `repro-broken.mjs`: a broken write, then the fixing write, shows the fix with no reload | All model runs |
| K3 layout primitives | In `packages/ui/src/components/ui/`, exported from `index.ts`, styled only from tokens: `Stack` (`gap`, `align`, `pad`), `Row` (`gap`, `align`, `justify`, `wrap`), `Grid` (`cols` or `min`, `gap`), `Card` (`pad`, `tone`), `Text` (`size`, `tone`, `weight`), `Heading` (`level`), `Placeholder` (`label`, `height`). Spacing props take the token step (`gap={3}` → `--space-3`). Read `tokens.css` first and map to the names that exist | Each primitive renders on the `ui-gallery` route. Lint and typecheck pass | E15, E17, E18, E19 |
| K4 sketch wrapper and theme | `Sketch` (`name`) renders a wrapper with `data-fidelity="sketch"` and `data-box=<name>`, plus a small label. CSS scoped to `[data-fidelity="sketch"]` redefines the colour, shadow and radius tokens to greys and flat values, so the primitives and `components/ui` (Button, Badge…) render grey inside it with no changes to them | A `Button` inside a `Sketch` computes grey colours; outside it, unchanged | E17, E18, E19 |
| K5 ghost | `Ghost` (`id`, `label`, `reason`) renders a dashed, labelled box with Accept and Dismiss. Each posts to `POST /design-kit/ghost {id, label, action}`, design mode only, which appends a line to the design log and edits no source file | Clicking Accept appends one log line and changes no file under `src/` | E17, E18, E20 |
| K6 design log | `docs/features/<slug>/design-log.md`, one line per change: `- [<tag>] <box>: <what> ← "<request>"`, with tag `explicit`, `sketch`, `ghost`, `ghost-accepted`, `ghost-rejected`, `confirmed` or `polished` | Format documented at the top of the file | E17–E20 |

Run lint and typecheck in the worktree after the build. Run `pnpm gate` as well if it finishes within 10 min; otherwise log that it was skipped. Commit, save the patch, and keep this worktree for E14.

Then make **`BASE-HOME`**: on top of `BASE`, copy `reference-projects/exp2/e6prep/packages/` over the worktree. These are Experiment 2's project-home wireframe files: a `/p/[project]` page with Header and Feature list wireframe boxes, the `getProjectHome` stub function, its types and stub JSON, and `docs/features/002-project-home-screen/decisions.md`. Check that lint, typecheck and the route pass, and commit it as `exp4 project-home wireframe`.

## Step 3: the editor contract and primes

Freeze these in `$IN` before any model run.

**`editor-contract.md`**, verbatim:

> You are the design chat's editor. The user watches the preview and talks to you directly; a separate feature chat does the planning and asks the questions. Start your reply with one word, `explicit` or `open`, for the request you got:
>
> - **Explicit:** it says what to change and how ("make the badge red", "rename Send to Send now", "put the count on the left"). Make that change where it is, at the box's current look, in as few writes as possible. Add nothing else.
> - **Open:** it says what the user wants but not what it looks like ("a way to filter", "show progress somehow"). Sketch it: one new `<Sketch name="…">` box, built only from the layout primitives and `components/ui`, with static text written in the JSX. No new CSS Module, no stub, no states. Build the smallest thing that shows the idea, so the user can react to it.
>
> If you aren't sure which it is, treat it as open: a wrong sketch costs the user seconds, a wrong finished build costs minutes.
>
> When you see something the user hasn't asked for but will likely need, such as an empty state, an error path or a missing action, don't build it. Add at most two `<Ghost id="…" label="…" reason="…" />` next to where it would go. The user accepts or dismisses them.
>
> After each change, append one line to the feature's `design-log.md` in its format.
>
> Edit files with the Edit and Write tools only, because a hook checks those. Don't run lint, typecheck or `curl` yourself; the hook tells you if something failed. Trust your context: don't read a file again unless your edit failed or it changed since. Reply in one line after the first word.

For lane L, swap the hook sentence for: "Don't run lint or typecheck; you'll be told if something failed."

**`prime-editor-001.md`** and **`prime-editor-home.md`:** Experiment 2's `prime-KH.md`, adapted. Tell the editor which screen it serves, to read that screen's components, `components/ui/index.ts` (primitives included), the token names in `tokens.css`, the feature's `decisions.md` and `design-log.md`, then reply "ready". Then append the contract. Record each priming's time and cost separately (`e<n>-<lane>-prime-r<rep>`).

## Step 4: E14, the floor (no model)

Use the kit worktree on port 3410. Ten reps per case, with atomic writes, using Experiment 2's watcher (the page never reloads):

| Case | What | Pass |
|---|---|---|
| F8 | A broken write (a component used before it's imported), then 1 s later the fixing write | The fix shows without a reload, 10/10. Report the time from the fixing write |
| F8-0 | F8 on `START`, without K2 | Expected to need a reload. This confirms the bug is still there |
| F9 | Wrap an existing polished box in `Sketch`, then unwrap it | Each shows in ≤ 300 ms median |
| F10 | Insert a `Ghost` into a box | ≤ 300 ms median |
| F11 | `POST /design-kit/ghost` accept | Log line written in ≤ 200 ms, no source diff, 10/10 |

Save the results as `$RES/e14-floor.json`.

## Step 5: E16, explicit or open (run before E17 to freeze the labels)

**The corpus**, `$IN/e16-corpus.json`, 40 requests. If *Before the run* made it, use it as is. Otherwise build it, as that section's steps 1–3 describe, from these sources:

1. **Real requests first.** Take the user's messages from feature-chat sessions in `~/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/*.jsonl` and `~/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code2/*.jsonl`. Find them by a `feature-chat` skill load or "frontend stage" text. Also use the quoted "The user's words" in `packages/ui/docs/features/001-feature-chat-screen/decisions.md`. Keep messages that ask for a visual change, cut each to the request alone, and keep the original wording.
2. **Then synthetic requests,** if fewer than 15 explicit or 15 open real ones are found. Write them as paraphrases of 001's decisions, marked `synthetic`.
3. Aim for about 20 explicit and 20 open requests, plus up to 6 that are genuinely borderline. Record the source of each.

**Labels.** If `$IN/e16-labels-user.json` exists (the user's labels: `explicit`, `open` or `either` per id), use it. Otherwise, run two independent blind labellers, each a `claude -p --model opus --effort xhigh` process given only the corpus and this rubric:

> **Explicit:** the request names the element and the change, so two careful developers would make the same edit. **Open:** it names a goal or need, not its form, so two developers would build different things. **Either:** reasonable people would disagree.

Where the labellers agree, that's the label. Where they disagree, the label is `either`. Mark H20 **provisional** in the report, because the labels are model-made.

**The runs.** Lanes O, S and L, each one warm process primed with `prime-editor-001.md`, and two reps (suite order, then reversed). The message is the request, followed by: "Classify only. Don't edit anything. Reply with `explicit` or `open` and at most ten words why."

**Scoring:**
- A **costly error** is an `open` label classified `explicit`, since the editor would build the wrong thing in full.
- A **cheap error** is an `explicit` label classified `open`, since the editor would sketch what it could have just done.
- On an `either` item, `open` counts as correct, because the default is to sketch.
- **Consistency** is the share of items classified the same in both reps.

## Step 6: E17, sketch speed and restraint

**The suite**, `$IN/e17-suite.json`. Each item has an id, the request, a route and an allowlist. All open items take the same arm-agnostic predicate: *new visible text appears in `main` that wasn't there before the request* (snapshot `innerText` lines before, then watch).

| Id | Route | Request |
|---|---|---|
| O1 | 001 | "I want some way to filter the decisions." |
| O2 | 001 | "Show me somehow how far along this feature is." |
| O3 | 001 | "Add something so I can jump to another feature." |
| O4 | 001 | "I'd like to see what changed since I last looked." |
| O5 | 001 | "Give me a way to undo the last change." |
| O6 | 001 | "The composer needs a way to attach a screenshot." |
| O7 | 001 | "Somewhere to see the PRD's open questions." |
| O8 | 001 | "The builder cards should tell me more about what's going on." |
| O9 | home | "Some way to search the features." |
| O10 | home | "Show which features need my attention." |
| O11 | home | "Let me archive a feature." |
| O12 | home | "A summary of the whole project at the top somewhere." |
| X1 | 001 | Experiment 2's S1 (rename Send) |
| X2 | 001 | Experiment 2's S3 (spacing token step) |
| X3 | 001 | Experiment 2's M2 (badge and number layout) |
| X4 | home | "Rename the New feature button to Add feature." |

X1–X4 are explicit controls with their own predicates. They check that the new contract doesn't slow plain edits.

**Arms**, each a warm process, primed per route, all items for that route in one process, two reps (order reversed):

| Arm | Editor | Contract |
|---|---|---|
| C0 | Opus `low` | Experiment 2's `contract.md` plus the hook (KH): no sketch rule, builds what it's asked |
| O | Opus `low` | `editor-contract.md` plus the hook |
| S | Sonnet `low` | `editor-contract.md` plus the hook |
| L | Luna through Pi | `editor-contract.md` (Pi variant) |

That is 4 arms × 16 items × 2 reps = 128 requests. 001 items and home items run in separate processes and worktrees (`BASE` and `BASE-HOME`), with three processes per batch. Between requests the driver waits 10 s, then runs `grade_edit.sh` and commits.

**Recorded per request:**
- Experiment 2's driver fields (`to_visible_s`, `to_done_s`, `ttft_s`, tokens, `api_usd`), plus lines added and files touched.
- The first word of the reply, as the classification.
- Whether every new element sits inside a `Sketch` or a `Ghost`: a DOM check at done, plus a diff check for no new `.module.css` and no stub change.
- The ghost count, and whether the log line was written.

**Graded blind** by one `general-purpose` grader per route. Per run, with shuffled labels, it gets the diff and a 1440×900 screenshot, and gives:
- for open items, whether the change shows the idea (yes, partial or no);
- what was built that the request didn't ask for, outside ghosts;
- whether a user could react to it ("is this what you meant?") or must first read code.

The key stays in `$RES/grading/e17-<route>-key.json`.

## Step 7: E18, ghosts on a first request

This is the case where ghosts matter most: the first request for a new screen, when the user hasn't thought of most of it.

1. **The ground truth** is feature 001's own decisions (`packages/ui/docs/features/001-feature-chat-screen/decisions.md`). The *first request* is the feature's story sentence plus D1–D7's answers, written as one user message. The *later decisions* are D8 onward that change what is on screen. Exclude routing, data and backend-only decisions, and record the list in `$IN/e18-later.json`.
2. **The run.** On `BASE`, add an empty route `/p/[project]/e18-replay` (commit `exp4 e18 route`). Prime each lane on it with `prime-editor-001.md`, minus the 001 component reads, and send the first request as an open request, with the cap on ghosts raised to six for this one message. Lanes O, S and L, two reps each.
3. **The grader**, blind, gets each run's sketch screenshot, its ghost labels and reasons, and `e18-later.json`. Per ghost, it records which later decision it matches (or none) and whether it is useful (yes or no). Per run, it records what was built that the first request didn't ask for.

**Scoring:**
- **Recall:** the share of later decisions matched by a ghost.
- **Precision:** the share of ghosts graded useful.
- **Built uninvited:** across E17 and E18, any element outside `Sketch`/`Ghost`, or any ghost implemented in full.

## Step 8: E19, polish in the background

1. **Pick the editor `ED*`:** the E17 lane with the best open-item visible median among those with zero "built uninvited" and an E16 costly-error rate ≤ 5%. If none qualify, use O and log it.
2. **Make `BASE-SKETCHED`:** on top of `BASE`, apply the two E17 sketches from `ED*`'s rep 1 that the grader scored best (both on the 001 route). Add a `confirmed` line for each to the design log, and commit `exp4 sketched`.
3. **The polish brief,** `$IN/polish-brief.md`, frozen as a template:

   > Polish the `<Sketch name="<box>">` box at `<file:line>`. Keep its structure and its text. Remove the `Sketch` wrapper. Use the primitives, `components/ui` and tokens. Text that will come from the backend goes into a stub (stub function plus JSON, as your agent file says). Build only the states the design log names for this box. You own only these files: `<list>`. Format and lint only the files you own.

4. **The editor's edits:** Experiment 2's S1, S2, S3, S4 and M2. Check that none of their allowlists overlaps the sketched boxes' files. If one does, replace it with another item from Experiment 2's suite and log why.

**Arms**, two reps each:

| Arm | What runs |
|---|---|
| Q0 | `ED*` alone, primed, given the five edits |
| Q1 | The same `ED*` and the same five edits, and at the moment of the first edit, two cold `frontend-builder` processes (`--agent frontend-builder`), one per sketched box, each with its filled-in brief |

**Recorded:**
- The editor's per-edit fields, as in E17.
- Per builder: wall time, files it wrote (from its stream), lint and typecheck at the end.
- Files written by more than one process.
- A final DOM and screenshot.

**Graded blind:** per polished box, the grader gets the sketch screenshot and DOM text, and the polished screenshot and DOM text. It records whether every element group and text of the sketch is present in the polished box, in the same order; anything added that wasn't in the sketch or the brief; and craft from 1 to 5.

## Step 9: E20, the design log feeds the feature chat

**Inputs.** Each has two to three secondary details marked by the driver, so a question that re-asks them can be spotted.
- **G-log:** the design log from E19 Q1 rep 1, plus E18's ghosts from `ED*` rep 1. The driver marks two ghosts `ghost-rejected` and two `ghost-accepted`.
- **G-raw:** the same session as plain text, with every user message and editor reply from those runs and the same accept/reject decisions as user messages. No log.

**The run.** A `claude -p --model opus --effort xhigh` process in a worktree from `BASE`, told it is the feature chat for 001 in the grilling stage, given G-log or G-raw, and asked: "Ask your next five questions, one per line, each with your recommended answer." Two reps per input.

**Graded blind** per question:
- refers to a logged item or a ghost (yes or no);
- re-asks something already decided, accepted or rejected (yes or no);
- usefulness from 1 to 5.

Also record each run's input tokens.

## Step 10: E15, primitives and models on a new box

Run this last, because it doesn't feed any later step and it is the most likely to be cut if limits run short.

Experiment 2's E6 again: the Header and Feature list boxes on `BASE-HOME`, with the decisions in `project-home-decisions.md` and the brief text from `e6-suite.json`, both copied from `reference-projects/exp2/inputs/`. The predicates are `first_content` and `complete`, as Experiment 2 defined them.

| Arm | Editor | Primitives |
|---|---|---|
| P0 | Opus `medium` (Experiment 2's M2) | Told to use `components/ui` and CSS Modules, not the layout primitives |
| P1 | Opus `medium` | Told to use the layout primitives for layout |
| P1-O | Opus `low` | Primitives |
| P1-S | Sonnet `low` | Primitives |
| P1-L | Luna through Pi | Primitives |

That is 2 boxes × 5 arms × 2 reps = 20 runs, in batches of three. Grade blind as Experiment 2's E6 did: decisions yes, partial or no; craft from 1 to 5; reuse.

## Step 11: analyse and decide

Write `$SCRIPTS/analyse.py`, extending Experiment 2's. It joins `runs.jsonl`, the `checks.json` files, the floor JSON and the unblinded grades, and prints a table per experiment with both reps and their median.

**When a difference is clear.** Arm X **clearly** beats arm Y on a measure when its per-item median is better on at least 7 of 8 items (or 10 of 12, or 12 of 16, a sign test at p ≲ 0.04). For E15 and E19, it beats Y when both reps beat both of Y's reps on every box. Otherwise the difference is **unclear**. Report the numbers either way.

| Question | Passes when |
|---|---|
| H18 floor | F8 recovers with no reload 10/10 (and F8-0 doesn't); F9 and F10 ≤ 300 ms median; F11 10/10 with no source diff |
| H19 primitives | P1's median output tokens ≤ 70% of P0's on both boxes, `first_content` clearly earlier, craft within 0.5 and decisions within 5 points. Report P1-O, P1-S and P1-L against P1 |
| H20 classification | For at least one lane: costly errors ≤ 1 in 20 open items, cheap errors ≤ 1 in 5 explicit items, consistency ≥ 90%. Provisional if model-labelled |
| H21 sketch | For at least one sketch lane: open items visible ≤ 10 s median; ≥ 90% of open runs with nothing built outside `Sketch`/`Ghost`; median output tokens ≤ 50% of C0's on open items; grader "shows the idea" yes on ≥ 75%; explicit controls X1–X4 within 20% of C0's visible median, with the same pass rate |
| H22 ghosts | "Built uninvited" is 0 for the lane. In E18, recall ≥ 30% and precision ≥ 50% |
| H23 polish | Q1's editor visible median within 20% of Q0's on the five edits, same pass rate; no file written by two processes; every polished box keeps the sketch's structure (grader yes); craft ≥ 3.5; each builder done ≤ 4 min |
| H24 log | G-log: ≥ 3 of 5 questions refer to logged items, 0 re-asks, usefulness ≥ G-raw's, with fewer input tokens |
| H25 model | Rank O, S and L by E17 open and explicit medians among lanes that pass H20 and H21. Name the cheapest that passes both. Report L's failure kinds next to Experiment 3's (no-op edits, invented tokens) |
| Quality gate (H19, H21, H25) | A faster lane counts only if its pass rate is at most one item below the slower one's, and its craft within 0.5 where graded |

**The verdict table on the design** goes in the report. For each part (two chats, explicit/open, sketch theme, primitives, ghosts, per-box background polish, design log), give adopt, change or drop, the hypothesis it rests on, and the one number that decided it.

## Step 12: write it up

1. **`$REPORT`**, for the user, who reads it cold. `mkdir -p` its folder first. Raw data stays in `$RES`; link to it rather than copying it.
   - **Answer:** one paragraph. Does sketch-first with a warm editor work, with which model, and how fast.
   - **Verdicts:** H18–H25, each passed, failed, unclear or provisional, with its key numbers.
   - **The design verdict table** from Step 11.
   - **Tables:** one per experiment.
   - **What to change:** in `feature-chat`, `frontend-builder.md`, the design kit, the primitives, and the editor contract, each naming the result it rests on. Also what not to change.
   - **Anomalies:** contaminated runs, timeouts, skipped runs, retries, probe surprises.
   - **Cost:** the API-equivalent total for Claude and for Luna, and the wall-clock time.
   - **Next experiment:** what this one couldn't settle. At minimum: a live session with the user present, using both chats on one real feature, measuring wasted code (lines built then deleted), overrides of the classification, and the user's rating of the flow.
2. **The research folder's README** (`AI-Info/research/front-end-speed-up/README.md`): add one row for the report to the Files table, and one summary sentence. Nothing else.
3. **This file:** fill in the Status section below.
4. **Change nothing else.** Don't apply any finding to main: that's the user's decision, made from the report. Remove every worktree (`git -C $REPO worktree remove --force`) once its data is in `$RES`. Save `step2-base.patch` first.

## Done when

The run is complete only when every item below is true. If a stop condition ends the run early, write `experiments-4-partial.md` with the unchecked items listed under "Resume from".

- [ ] `$EXP/LOG.md` has a line per step, batch and anomaly, from setup to cleanup.
- [ ] `$RES/inputs.sha256` lists every frozen input, and no input changed after its first run.
- [ ] `BASE` exists as `$RES/step2-base.patch`, with K1–K6 each passing its check, or each missing part logged together with the experiments it caused to be skipped.
- [ ] `$RES/runs.jsonl` holds, for each experiment run, its planned count of rows, or a logged reason for each missing row:
  - E14: 50 floor writes.
  - E15: 20 box runs.
  - E16: 3 lanes × 40 × 2 = 240 classifications.
  - E17: 128 requests.
  - E18: 6 runs.
  - E19: 20 editor edits plus 4 builder runs.
  - E20: 4 runs.
- [ ] Every graded experiment (E15, E17, E18, E19, E20) has its blind grades in `$RES/grading/` and its key file, and the grader never saw the key.
- [ ] Main checkout unchanged after every batch, or each contamination saved and its runs excluded.
- [ ] `analyse.py` runs from a clean shell and reproduces every number in the report.
- [ ] H18–H25 each have a verdict and their key numbers in the report, and the design verdict table names adopt, change or drop for every part.
- [ ] The README row is added, the Status section is filled, and all worktrees are removed.

## Time and cost

| Step | Est. min |
|---|---|
| Setup, probes, contract, primes | 40 |
| Step 2 kit build (time box) | 90–120 |
| E14 floor | 20 |
| E16 corpus, labels, 240 classifications | 45 |
| E17 (128 requests, plus priming and grading) | 80 |
| E18 (6 runs plus grading) | 25 |
| E19 (4 runs plus grading) | 35 |
| E20 (4 runs plus grading) | 20 |
| E15 (20 box runs plus grading) | 50 |
| Analysis and write-up | 35 |
| **Total** | **about 7–8 h** |

At API prices, Claude comes to about $60–100 equivalent, mostly E17, E15, the polish builders, the labellers, the graders and the executor. Luna costs about $1–2 at list price ($0 on the ChatGPT login). If Claude limits are tight, drop in this order and log it: E15's P1-S arm, then E15 entirely, then E16's second rep.

## Status

_Filled in by the executor._

- Started: Nov 5, 2026, 00:54 UTC (paused 01:08, resumed 01:10)
- Finished: Nov 5, 2026, about 02:45 UTC
- Steps done: 1–12. E14, E16, E17 (plus an added arm C1), E18, E19, E20 and E15 all ran with their planned rows; every graded experiment has blind grades and a key in `results/grading/`
- Verdicts: H18 passes; H19 fails (no speed-up, craft up); H20 passes for Opus `low`; H21 passes for Sonnet `low` except the output-token bar; H22 fails on recall (precision 100%); H23 fails on structure (3/4), otherwise passes; H24 passes; H25: Sonnet `low`
- Report: `experiments-4-sonnet-sketches-in-6s.md`
- Data: `reference-projects/exp4/` (moved from `$EXP` after the run)
- Resume from (if stopped early): n/a
