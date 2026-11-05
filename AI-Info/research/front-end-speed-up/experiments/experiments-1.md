# Experiments 1: replaying feature 001's boxes to find what makes a builder fast

Nov 4, 2026 · written for an agent to run alone while the user is away.

**To run it:** in a fresh session, say: "Run `AI-Info/research/front-end-speed-up/experiments/experiments-1.md` end to end. I'm AFK, so don't ask me anything; log everything." The executor reads this whole file first and follows it. When it is done, the user reads the report in `AI-Info/research/front-end-speed-up/experiments/` (`$REPORT` below).

## Why

Feature 001's chat took 102.5 min. Its three box builders took 6.1, 6.9 and 10.9 min each, ran one at a time, and spent most of that thinking at `xhigh` before their first edit, after reading 37 to 63 files. The research (`AI-Info/research/front-end-speed-up/`, start with `00-synthesis.md` then `10-lovable-parity.md`) proposes fixes but has measured none of them. This experiment rebuilds the same three boxes from the same starting code and the same decisions, changing one thing at a time, and measures the builders. It needs no user: the decisions are already locked in 001's records.

It answers five questions:

| # | Question | Compares |
|---|---|---|
| H1 | Did the image rebuild (builders at `medium`) make builders faster without making them worse? | Variant A vs the original 001 builders |
| H2 | Does a brief that quotes the box's decisions, instead of pointing at the whole log, cut reading and time? | B vs A |
| H3 | Does a full context pack (rules, catalogue, files inlined, a "trust the context" contract) cut them further? | C vs B |
| H4 | Can the three boxes be built at once, each builder owning its own files, without conflicts? | Experiment 2 vs serial |
| H5 (optional) | Is Opus at `medium` with the same pack faster or better than the Sonnet builder? | D vs C |

## What is already prepared

Check these exist before anything else. If one is missing, regenerate it as described, and note that you did in the log.

- **Pinned snapshots** of 001's work-in-progress commits, from the reflog (the final commit squashed them). `git for-each-ref refs/experiments/` must list:

  | Ref | Commit | State |
  |---|---|---|
  | `refs/experiments/001/pane-start` | `dcfad98` | Wireframe with four boxes, D1–D22 logged. The pane builder launched 14 s later |
  | `refs/experiments/001/pane-end`, `transcript-start` | `d1c2d8b` | Pane built |
  | `refs/experiments/001/transcript-end`, `composer-start` | `513b5eb` | Transcript built |
  | `refs/experiments/001/composer-end` | `3232558` | Composer built |
  | `refs/experiments/001/pre-feature`, `feature-final` | `1dd297b`, `1bd16b1` | Before and after the whole feature |

- **Frozen inputs** in `TEMPFILES/experiments/exp1/inputs/` (now `reference-projects/exp1/inputs/`):
  - `briefs/original-{pane,transcript,composer}.md`: the three builders' briefs exactly as 001's chat sent them.
  - `decisions-{pane,transcript,composer}-start.md`: the decision log exactly as it was at each builder's launch (D1–D22, D1–D38, D1–D54). The commits lag the log: D31–D38 and D41–D54 were appended after the last commit and before the launch, so these files are the commit's log plus the appends replayed from the main transcript (`*-decision-appends.md`).
  - `original-transcripts/`: the three original builder transcripts (`afa2e4` pane, `a81cd4` transcript, `ad9123` composer) with their `.meta.json`, copied because Claude Code deletes old transcripts.

  If an input is missing, rebuild it from session `734477d4`'s transcripts in `~/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/`. A brief is the first user message in the builder's `subagents/agent-<id>.jsonl`. The appends are the `cat >> …decisions.md <<'EOF'` heredocs in the main `734477d4-….jsonl`, between the start commit's time and the launch.

## Baseline (001, all at `xhigh`, from `front-end-speed-up/03-subagents.md`)

| Box | Builder | Wall min | Output tokens | Thinking tokens | Before first edit min (of it thinking) |
|---|---|---|---|---|---|
| pane | `afa2e4` | 6.1 | 50,017 | ~30k | 3.5 (3.1) |
| transcript | `a81cd4` | 6.9 | 58,529 | ~35k | 4.4 (4.1) |
| composer | `ad9123` | 10.9 | 85,684 | ~51k | 4.9 (4.5) |

The three ran serially from 03:17:42 to 03:45:55: 28.2 min. Your measurement script must reproduce these numbers from `inputs/original-transcripts/` before you trust it on new runs (step 2).

## Paths, ports and names

| Name | Value |
|---|---|
| `REPO` | `/Users/ca_ai/Desktop/Projects/41.DesignRalph/Code0` |
| `EXP` | `$REPO/TEMPFILES/experiments/exp1` (gitignored) during the run; the data now lives in `reference-projects/exp1` |
| `IN`, `RES`, `SCRIPTS` | `$EXP/inputs`, `$EXP/results`, `$EXP/scripts` |
| `WTROOT` | `/home/app/exp1-wt` |
| `REPORT` | `$REPO/AI-Info/research/front-end-speed-up/experiments/experiment-1-<slug>.md`, where `<slug>` is 2–4 kebab-case words naming the headline finding, chosen at write-up (e.g. `experiment-1-context-pack-halves-reads.md`; `experiment-1-partial.md` if it stopped early) |
| Run id | `e1-<variant>-<box>-r<rep>` (e.g. `e1-B-composer-r2`); experiment 2 builders `e2-r<rep>-<box>` |
| Ports per box | pane: dev `3101`, kit e2e `4301`; transcript: `3102`, `4302`; composer: `3103`, `4303`; experiment 2: `3110`, `4310` |
| Route | `http://localhost:<port>/p/harness/001-feature-chat-screen` |

Worktrees go outside the repo because a checkout nested in `Code0` has a second `pnpm-lock.yaml` above it, and Turbopack's workspace-root guess could pick the outer one. `/Users/ca_ai/Desktop/Projects/41.DesignRalph` itself is not writable. `/home/app` is inside the container, so copy everything you want to keep into `$RES` before removing a worktree.

## Rules for the whole run

- **Don't change the main checkout.** Builders run with the main repo as their working directory, so a relative path lands there. Record `git -C $REPO status --porcelain` at the start, and compare after every batch. If it changed, save `git -C $REPO diff` to `$RES/<run>/contamination.patch`, restore only the files the builder touched, and mark the run contaminated: it is excluded from the averages. The plan file itself is uncommitted and will show in the status; that is expected.
- **Change nothing under `packages/skills/` or `.claude/`.** The builder's definition (`frontend-builder.md`: Sonnet, `effort: medium`) is what is being measured.
- **Don't commit or push on `main`.** Commits inside a detached experiment worktree are fine.
- **Don't use fast mode.** It bills usage credits even on a subscription.
- **Freeze every brief before the first run**, and record each brief's `sha256sum` in `$RES/briefs.sha256`. A brief edited between reps makes the reps incomparable.
- **Wait with the tools, not with `sleep`.** Builders run in the background and notify you when done; don't poll their output files. Wait for a dev server with `Monitor` and an until-loop on `curl`.
- **Write the log as you go**, to `$EXP/LOG.md`: one timestamped line per step and per anomaly. If the session is cut off, the next one resumes from it.

### Stop conditions

| Condition | Do |
|---|---|
| A builder transcript shows an `"effort"` other than `medium` (`grep -o '"effort":"[a-z]*"' … \| sort \| uniq -c`) | Stop launching. The premise (H1) is broken; write up what you found |
| A usage-limit or rate-limit error | Stop launching. Write `$REPORT` with what finished and a "Resume from" line naming the next batch |
| A builder runs over 25 min | Stop it (`TaskStop`), record it as a timeout, continue |
| `pnpm install` fails or a dev server isn't serving the route within 3 min | Record it, skip that run, continue. If a whole batch fails this way, stop |
| A hook blocks a builder's write | Record it in the run's notes; don't change the hook |

## Step 1: set up

1. `mkdir -p $RES $SCRIPTS $WTROOT`. Record in `LOG.md`: `claude --version`, `nproc`, `free -g`, the date, `git -C $REPO rev-parse HEAD`, and the baseline `git status --porcelain`.
2. Copy `$REPO/AI-Info/research/front-end-speed-up/data/*.py` into `$SCRIPTS`. Never write into `front-end-speed-up/data/`: those outputs are the baseline. Don't `import full` (it runs the whole 001 analysis on import and rewrites its output files); copy the functions you need instead.

### Making a run's worktree

```bash
RUN=e1-A-pane-r1; BOX=pane; PORT=3101; E2E=4301; WT=$WTROOT/$RUN
git -C $REPO worktree add --detach $WT refs/experiments/001/$BOX-start
cp $IN/decisions-$BOX-start.md $WT/packages/ui/docs/features/001-feature-chat-screen/decisions.md
git -C $WT commit -qam "exp1 start"     # so the run's diff is the builder's work only
(cd $WT && pnpm install --frozen-lockfile)
```

Start the dev server with `run_in_background`: `cd $WT && PORT=$PORT pnpm --filter @harness/ui dev > $RES/$RUN/dev.log 2>&1`. Wait until the route answers 200 (follow redirects with `-L` if it redirects, and note that), then request it once more so the builder finds a warm server, as in 001.

## Step 2: the measurement script, calibrated

Write `$SCRIPTS/exp1_measure.py`. It takes transcript paths (each `agent-<id>.jsonl` with its `.meta.json`) and writes one JSON row per transcript. Reuse `timeline.analyse()` and the logic of `full.first_src_write()` so definitions match `03-subagents.md`. Deduplicate usage by message id: one API message is spread over several transcript lines.

| Field | Definition |
|---|---|
| `wall_min` | First to last transcript timestamp |
| `first_edit_min` | Start to the start of generation of the first source write (Edit/Write, or a Bash write, excluding `package.json`, the lockfile, `/tmp` and the scratchpad) |
| `reads_before_edit` | Read-type tool calls (`Read`, `Grep`, `Glob`, Bash reads per `common.bash_cat`) before that point |
| `files_before_edit`, `chars_before_edit` | Distinct paths read, and characters of their tool results |
| `decision_log_reads` | Tool calls whose input names `decisions.md` |
| `output_tokens`, `thinking_tokens` | Summed `usage.output_tokens` and `usage.output_tokens_details.thinking_tokens` |
| `input_tokens` | `input_tokens + cache_creation_input_tokens + cache_read_input_tokens` |
| `effort`, `model` | Distinct values seen in the transcript |
| `checks`, `checks_failed` | Check runs per `common.CHECK_RES`, and how many exited non-zero |
| `api_usd` | API-price equivalent, using the rates in `cost.py` (Sonnet or Opus by model; 5-minute cache writes for subagents) |

Run it on `$IN/original-transcripts/`. It must give wall, output and thinking within 5% of the baseline table, and a before-first-edit time within 0.2 min. If it doesn't, fix the script, not the table. Save the calibrated rows as `$RES/baseline-001.json`.

## Step 3: build the briefs

Write `$SCRIPTS/make_briefs.py`, run it once, and freeze its output in `$IN/briefs/` (`{A,B,C,D}-{pane,transcript,composer}.md`, with `<WT>`, `<PORT>` and `<E2E>` left as placeholders that the launcher fills per run). Every variant starts from the original brief and applies the replay edits; B, C and D add to that.

**Replay edits (all variants).** They keep the original's meaning in a separate checkout:

- `repo root /Users/ca_ai/Desktop/Projects/41.DesignRalph/Code0` becomes `repo root <WT>`. `http://localhost:3000` becomes `http://localhost:<PORT>`. A `.claude/skills/…` path becomes `<WT>/.claude/skills/…`. The composer's "`pnpm test:e2e` (root)" becomes "`KIT_E2E_PORT=<E2E> pnpm test:e2e`, run from `<WT>`".
- Prepend this paragraph:

  > This build runs in its own checkout. Your repo root is `<WT>`: start every Bash command with `cd <WT> &&`, and use absolute paths under `<WT>` for Read, Edit and Write. Don't touch `/Users/ca_ai/Desktop/Projects/41.DesignRalph/Code0`; another session is using it.

**Decisions per box,** quoted in full from that box's `decisions-<box>-start.md` (each `**Dn.**` block):

| Box | Implements | Context the brief cites |
|---|---|---|
| pane | D5, D14–D22 | D1, D8, D11 |
| transcript | D9, D23, D24, D25, D27, D30 | D31–D38 |
| composer | D10, D26, D27, D28, D29, D54, and follow-ups D39, D40, D50, D51, D52, D53 | none |

**A: original.** The replay edits only. It still says "Read the whole log first".

**B: per-box decisions.** A, with the sentence pointing at the whole log replaced by: "The decisions this box needs are quoted below in full. Don't open `decisions.md`." Then a `## Decisions` section with the blocks from the table above. This isolates the cost of reading the growing log (8 of 9 builders in 001 read it; 171k characters in total).

**C: context pack.** B, plus the following, in this order, under `## Context` headings. Keep it under 80k characters; if it runs over, drop neighbour examples first.

1. The contract, verbatim:

   > Everything this box needs is in this brief: the decisions, the rules your instructions name, the component catalogue, and the files you will change as they are now. Trust it. Read a file only when the brief doesn't hold what you need, and don't re-read a file it quotes. Make independent tool calls in parallel. Write each file in one go once you know what goes in it. Keep comments to what the code can't say. Report in at most 150 words, in your report format.

2. The full text of `packages/skills/feature-chat/references/design-rules.md` and `stubs-and-tweaks.md` from the worktree, introduced with "Your instructions say to read these two files; here they are, so don't open them."
3. The component catalogue: `packages/ui/src/components/ui/index.ts` in full, and the custom-property names (names only) in `packages/ui/src/styles/tokens.css`.
4. In full: every file the original brief names that exists at the start commit, plus `src/lib/features/types.ts` and one existing data function with its stub JSON, if they exist. For the composer, also `packages/design-kit/src/overlay.tsx`. For folders a brief names (`pane/`, `chat/`, `shared/`), a file listing instead of contents.

This tests the research's main claim (`16-research-opinionated-stack.md`): context given up front replaces cold reading and the thinking that follows it.

**D: Opus with the pack (optional).** C, with the body of `packages/skills/agents/frontend-builder.md` (everything after its frontmatter) prepended under "## Your role", because a general-purpose agent doesn't load the builder's definition. A proxy for "the main agent fills the box itself", minus the warm context the main agent would have.

## Step 4: experiment 1, the replay

18 runs: 3 variants × 3 boxes × 2 reps. Each batch is one variant's three boxes, launched at once in one message, each in its own worktree with its own dev server. That keeps machine load the same in every batch, which matters because wall time is the main measure. Order the batches **A1, B1, C1, C2, B2, A2**, so drift over the afternoon (load, API latency) spreads evenly over the variants.

**Launch,** for each run: `Agent` with `subagent_type: "frontend-builder"`, `description` = the run id (it lands in the transcript's `.meta.json`, which is how you find the transcript), `prompt` = the frozen brief with `<WT>`, `<PORT>` and `<E2E>` filled. Don't pass `model` or `effort`: the builder's frontmatter is what is under test. Write the launch time to `LOG.md`.

**Capture,** when a run's notification arrives:

1. Save its final report as `$RES/<run>/report.md`.
2. Find its transcript: `grep -l '"description":"<run>"' ~/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/*/subagents/*.meta.json`. Copy the `.jsonl` and `.meta.json` into `$RES/<run>/`.
3. In the worktree: `git add -A`, then `git diff --cached --stat` to `diffstat.txt` and `git diff --cached` to `diff.patch`.
4. Run the checks yourself and save them to `checks.json` (exit code and the last 20 lines of each): `pnpm --filter @harness/ui lint`, `pnpm --filter @harness/ui typecheck`, and the route's status code.
5. Take a screenshot at 1440×900 to `screenshot.png`. Copy `$SCRIPTS/shot.mjs` into `$WT/packages/design-kit/` and run it from there with `node`, so `@playwright/test` resolves. The browsers are in `$PLAYWRIGHT_BROWSERS_PATH` (`/home/app/pw-browsers`). If it fails, note it and go on.
6. When all three runs of the batch are captured: compare the main checkout's status with the baseline, stop the three dev servers, and `git -C $REPO worktree remove --force $WT`.

Run `exp1_measure.py` on each batch as it finishes, append the rows to `$RES/runs.jsonl`, and write a one-line summary per run to `LOG.md`. Check `effort` at once (stop condition).

## Step 5: experiment 2, three builders at once

Two reps. The brief style is the winner of experiment 1: C if H3 passed, otherwise B if H2 passed, otherwise A. Record which one you used and why.

**Start state.** One worktree at `refs/experiments/001/pane-start` (the wireframe, before any box was built), with `decisions-composer-start.md` (D1–D54). In this version every box's decisions are locked before any builder starts, as they would be if the chat asked them up front. Dev server on port 3110.

**Slot prep.** Before launch, commit this as "exp2 slots" in the worktree, so no two builders need the same file:

- `page.tsx` passes `{ project, feature }` from `params` to `ChatScreen`. `ChatScreen` (a server component) renders `<PaneSlot>`, `<TranscriptSlot>` and `<ComposerSlot>` from `./pane/slot.tsx`, `./chat/slot.tsx` and `./composer/slot.tsx` in place of the four wireframe `Box`es, keeping the grid classes. Each slot is an async server component that starts out returning its original `Box`es, so each builder fetches its own stubs without editing `page.tsx` or `chat-screen.tsx`.
- `src/lib/features/types.ts` holds only `FeatureRef { project: string; feature: string }`. Each builder puts its types in its own `src/lib/features/{pane,chat,composer}-types.ts`.
- Add `react-markdown` and `remark-gfm` with `pnpm --filter @harness/ui add react-markdown remark-gfm`, so no builder edits `package.json` or the lockfile while the others run.
- Check that lint, typecheck and the route pass after the prep. Time the prep and log it: it is work the chat would do before launching.

**Ownership,** stated in each brief:

| Builder | Owns | Must not edit |
|---|---|---|
| pane | `pane/**`, `pane-types.ts`, `get-preview`, `get-decisions`, `get-design-tests`, `get-prd` and their stub JSON | everything else |
| transcript | `chat/**`, `chat-types.ts`, `get-transcript`, `answer-question` and their stub JSON | everything else |
| composer | `composer/**`, `composer-types.ts`, `send-message`, `stop-turn`, any chat-state stub and their stub JSON, and for D54 `packages/design-kit/src/overlay.tsx` with any new kit files and the kit's e2e spec | everything else |

All three must leave `src/components/ui/` alone and report any change they would want there as a question. Tweaks need no shared file (`useTweak` in code; the panel writes `tweaks.json`).

**Brief edits for parallel.** Starting from the chosen variant's briefs:

- **All:** add "The other two boxes are being built at the same time by two other builders. Edit only the files you own (listed below), and don't read their folders." Then the ownership row.
- **Pane:** drop the dependency step (already installed).
- **Transcript:** drop the sentence about D31–D38 and reusing the left pane's conventions. Keep D31–D38 out of its decisions.
- **Composer:** keep only the Composer section (D10, D26–D29, D54); drop the queued follow-ups (they edit the other boxes and shared components). Replace "The new message shows in the transcript right away (optimistic)" with "Return the sent entry from the action; wiring it into the transcript happens after all three builders finish."

Freeze these three briefs as `$IN/briefs/E2-{pane,transcript,composer}.md`, with hashes, before the first rep.

**Run.** Launch all three in one message (`description` = `e2-r<rep>-<box>`). When all three are done, capture as in step 4, but per builder for the report and transcript, and once for the shared worktree's diff, checks and screenshot. Don't fix anything that fails: record it.

**Measures:**
- Wall time from launch to the last report.
- Each builder's row from `exp1_measure.py`.
- Conflicts: files written by more than one builder (from each transcript's write targets) and files outside a builder's ownership row.
- Whether lint, typecheck and the route pass with all three boxes in.

## Step 6: variant D (optional)

Run it only if no usage-limit warning has appeared so far. One batch of three: `Agent` with `subagent_type: "general-purpose"`, `model: "opus"`, `effort: "medium"` (this plan asks for that effort explicitly), and the frozen D briefs. Capture and measure as in step 4.

## Step 7: grade quality blind

A faster builder that skips decisions is not a win, so every run is graded. Launch one grader per box, all three at once: `Agent`, `subagent_type: "general-purpose"`. For each box, give each of its runs a shuffled label (R1, R2, …) and keep the mapping in `$RES/grading/<box>-key.json`, which the grader never sees. Give the grader:

- the box's original brief and the decision blocks it implements;
- the original 001 diff for the box as a reference: `git -C $REPO diff refs/experiments/001/<box>-start refs/experiments/001/<box>-end -- packages ':!**/decisions.md'`;
- for each label: the paths to `diff.patch`, `screenshot.png` and `checks.json`.

Ask it to write `$RES/grading/<box>.md` with one row per label:
- each decision implemented: yes, partial or no;
- unrequested additions, listed;
- whether it reused shared components and tokens or re-made them;
- craft from 1 to 5, judged on the screenshot and the code;
- a one-line verdict.

Tell it not to guess which variant produced a run. Experiment 2's diff gets graded the same way, as a fourth job covering all three boxes.

## Step 8: analyse and decide

Write `$SCRIPTS/exp1_analyse.py`. Join `runs.jsonl`, `baseline-001.json`, the checks and the unblinded grades, and print per box × variant: both reps and their mean for every measure field, the check pass rate, decisions implemented (in %), unrequested additions, and craft.

Apply these rules. With two reps a difference is called **clear** only if both reps of one variant beat both reps of the other on that measure; otherwise it is **unclear**. Report the numbers either way.

| Question | Passes when |
|---|---|
| H1 effort fix | A's mean wall per box is ≥ 30% below the 001 builder's, and its thinking tokens ≥ 50% below, with checks passing |
| H2 per-box decisions | B vs A: reads before first edit −30% or more and wall −15% or more, clear on at least two boxes |
| H3 context pack | C vs B: reads before first edit −50% or more and wall −15% or more, clear on at least two boxes |
| Quality gate (H2, H3, H5) | The faster variant's decisions implemented within 5 points of the slower one's, craft not lower by more than 0.5, checks pass at least as often |
| H4 parallel | Experiment 2's wall ≤ 1.3 × the longest same-variant box wall in experiment 1, no file written by two builders, and checks green with all three boxes in |
| H5 Opus | Report only: wall, API cost and grades against C |

Also work out the effect on a whole feature: from the measured per-box walls, what 001's 49.6 builder minutes and 33.6 idle minutes would have been with the winning variant, serial and parallel. Label it an estimate.

## Step 9: write it up

1. **`$REPORT`**, for the user, who reads it cold (`mkdir -p` its `experiments/` folder first). Raw data stays in `$RES`; link to it from the report rather than copying it:
   - **Answer:** one paragraph on what to change in `frontend-builder.md` and the feature chat's briefs, and what not to change.
   - **Verdicts:** H1–H5, each passed, failed or unclear, with its key numbers.
   - **Tables:** the per-box × variant table, experiment 2's result, and the grades.
   - **Anomalies:** contaminated runs, timeouts, skipped runs.
   - **Cost:** API-equivalent total, and the wall-clock time of the whole experiment.
   - **Next experiment:** what this one couldn't settle and which run would.
2. **The research folder's README** (`AI-Info/research/front-end-speed-up/README.md`): add a row for `experiments/experiment-1-<slug>.md` to the Files table and its sources under Sources, and say in the summary paragraph that it holds measured after-numbers while `01`–`09` are the 001 baseline. If a verdict moves a headline in `00-synthesis.md` (for example, the estimated 20-minute frontend), add a dated line there that points to the report. A hook blocks the first write to any `.md` under `AI-Info/` until you have read `AI-Info/skills/how-to-write-ai-instructions/SKILL.md`; read it and write again. That block is expected, not a stop condition.
3. **This file:** fill in the Status section below.
4. **Changes nothing else.** Don't edit `frontend-builder.md`, the feature-chat skill or the briefs it writes. Changing them is the user's decision, based on the report.

## Time and cost

| Step | Est. min |
|---|---|
| Setup, calibration, briefs | 35 |
| Experiment 1 (6 batches of about 8 min) | 50 |
| Experiment 2 (2 reps, plus prep) | 30 |
| Variant D (optional) | 10 |
| Grading | 15 |
| Analysis and write-up | 20 |
| **Total** | **about 2.5–3 h** |

At API prices it comes to about $35–60 equivalent: 24 Sonnet builder runs at roughly $0.5–1 each, 3 Opus runs, 4 graders and the executor itself. On the subscription it costs no cash but uses plan limits, which is why the usage-limit stop condition exists.

## Status

_Filled in by the executor._

- Started: Nov 4, 2026, 15:43 UTC
- Finished: Nov 4, 2026, about 17:15 UTC (1.5 h; about $47 at API prices)
- Batches done: all. Experiment 1 A1, B1, C1, C2, B2, A2 (18 runs); experiment 2 two reps (6 builders); variant D (3 runs); 4 blind graders. No contaminated runs, timeouts or skips
- Verdicts: H1 passes on speed (wall −70% to −80%, thinking −86% to −97%), but one A pane run failed typecheck · H2 fails · H3 fails (reading cut 62–74%, wall barely) · H4 passes (2.82 and 4.02 min ≤ 4.26; formatters crossed ownership) · H5 report: Opus 2× slower, 3× dearer, craft 4 vs 3
- Report: `AI-Info/research/front-end-speed-up/experiments/experiment-1-effort-fix-dominates.md`
- Data: `reference-projects/exp1/` (moved from `$EXP` after the run)
- Resume from (if stopped early): not needed
