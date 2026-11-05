# Experiments 4: Sonnet `low` sketches an open request in 6 s and builds nothing uninvited

Nov 5, 2026. Run 00:54–02:45 UTC on one VM (16 cores, 14 GB), START `0411330`, with a pause and a resume at 01:10. Plan: `experiments-4.md` in this folder. Raw data, logs, and every run's diff, checks, stream and screenshot are in `reference-projects/exp4/` (`results/`, `LOG.md`; its `README.md` maps the folder). Paths below are relative to it. Every table below comes from `scripts/analyse4.py`, saved as `results/analysis.txt`. Blind grades and their keys are in `results/grading/`.

## Answer

**Sketch-first works, and Sonnet `low` is the editor to ship.** Given an open request ("some way to filter the decisions"), a warm Sonnet `low` editor on the new contract puts a grey sketch on screen in a **5.8 s median** (24/24 visible). It builds **nothing outside the `Sketch` or `Ghost`** (24/24 runs, no new CSS Module, no stub change), and the blind grader says **24/24 show the idea and 24/24 let the user react**. It is clearly faster than Opus `low` (7.9 s; 11 of 12 items) and Luna through Pi (9.3 s; 11 of 11). It is also clearly faster than an Opus `low` editor that builds what it's asked (C1: 16.6 s, built uninvited in 21 of 24 runs, 1,860 output tokens and 76 lines per request). Explicit edits stay fast: 3.4 s to visible, 8/8 pass.

The other parts hold with changes:

- **The explicit/open sort is safe.** No lane ever classified an open request as explicit (0 of 24 per lane over two reps).
- **The design log gives the feature chat better questions than the raw transcript:** no re-asks, against one per run.
- **Background builders polish confirmed boxes** without slowing the editor and without touching its files.
- **The error-boundary reset is needed.** Without it, a broken server component never recovers on its own (0/10).

Three things fail their bars:

- **The layout primitives don't speed up a new box.** P1 used 104–131% of P0's output tokens and showed first content no earlier. They do raise craft, from 3 to 4–5.
- **Ghosts are useful but narrow.** Every ghost was graded useful, but all of them are states (empty, loading, error), so they recall only 6–19% of the screen's later decisions (bar: 30%).
- **One of four polished boxes dropped part of its sketch's structure.**

## Verdicts

| Question | Verdict | Key numbers |
|---|---|---|
| H18 floor | **Passes** | F8s, a broken server component then its fix: recovers with K2 10/10 (400 ms); without K2 (F8s-0) it needs a reload 10/10. F8 (client component) recovers both with and without K2 (57 / 58 ms), so it doesn't discriminate. F9 sketch wrap 256 ms, F10 ghost insert 251 ms, F11 ghost accept 10/10 one log line, no source diff, 10.5 ms |
| H19 primitives | **Fails** (speed), craft up | P1/P0 median output tokens: 104% (Header), 131% (Feature list); bar ≤ 70%. First content: Header 28.1 vs 25.1 s, Feature list 31.1 vs 21.0 s (not earlier). Craft P1 4,4 / 5,5 vs P0 3,3 / 3,3; decisions 100% vs 75% / 90%. Against P1: P1-O and P1-S are faster (first content 13–24 s) with craft 3–4; P1-L craft 2–3 |
| H20 classification | **Passes for O** (user labels, not provisional) | Costly errors (open labelled, explicit classified): 0/12 per rep for O, S and L. Cheap errors (explicit → open): O 6/38 (15.8%), S 9/38 (23.7%), L 9/38 (23.7%); bar ≤ 20%. Consistency O 95%, S 95%, L 87.5% (bar 90%). O's rep 2 alone was 4/19 (21%) |
| H21 sketch | **Passes for S except the token bar** | S: open visible 5.83 s (≤ 10 s ✓); nothing outside Sketch/Ghost 24/24 (✓); shows the idea 24/24 (✓); explicit X1–X4 3.39 s vs C0 4.88 s, both 8/8 (✓). Output tokens 1,016 vs C0's 617 (165%) ✗. C0 sketched on its own (below), so it is no baseline. Against C1, the true "build what's asked" arm: 55% (bar 50%) ✗ narrowly |
| H22 ghosts | **Fails** on recall | Built uninvited: 0 in E17 for O, S and L (driver check; the grader saw minor extras in 1/24 S, 5/24 O, 5/24 L), and 1/6 in E18 (S rep 2 built working record tabs). E18 recall per run: O 18.8/18.8%, S 6.2/18.8%, L 12.5/12.5% (bar 30%). Precision 21/21 ghosts useful (100%) |
| H23 polish | **Fails** on structure, otherwise passes | Editor visible median Q1 5.69 / 2.99 s vs Q0 7.79 / 4.27 s (within 20% ✓), 5/5 pass in every rep once the builders' writes are taken out of the editor's diffs (✓). No file written by two processes (✓). Builders 39–106 s (≤ 4 min ✓). Craft 4, 4, 3, 3 = 3.5 (bar ≥ 3.5 ✓). Structure kept 3/4 ✗: one builder showed the activity lines only on running cards |
| H24 design log | **Passes** | G-log: 5/5 questions refer to logged items in both reps, 0 re-asks, usefulness 3.8. G-raw: 5/5 refer, 1 re-ask per rep, usefulness 3.4. The input is 41% smaller (2,540 vs 4,319 chars). Total input tokens are dominated by the agent's own reads of `decisions.md` (G-log 237k/136k, G-raw 185k/263k) |
| H25 model | **Sonnet `low`** | No lane passes H20 and H21 to the letter. S is fastest on open (5.83 s; beats O 11/12, L 11/11) and explicit items (3.39 s), passes 8/8 and has 24/24 graded "shows the idea", at about half O's cost. L is 60% slower on open items, shows the idea fully in 11/24, and its failures repeat Experiment 3's kinds (below) |

## The design verdict table

| Part | Verdict | Rests on | The deciding number |
|---|---|---|---|
| Two chats (design chat edits, feature chat plans) | **Adopt** | H24, H21 | The feature chat fed the log asked 0 re-asks in 10 questions, usefulness 3.8 vs 3.4 |
| Explicit / open sort | **Adopt** | H20 | 0 costly errors in 72 open-labelled classifications across three models |
| Sketch box and grey theme | **Adopt** | H18, H21 | S sketch on screen in 5.8 s, 24/24 graded "shows the idea", 0 built uninvited |
| Layout primitives | **Change**: keep them as the sketch vocabulary and for craft; don't count on them for speed | H19 | P1 used 104–131% of P0's tokens, but craft rose from 3 to 4–5 |
| Ghosts | **Change**: keep, but widen what they look for | H22 | 21/21 useful, yet all are states: recall 6–19% |
| Per-box background polish | **Adopt, with a structure rule** | H23 | Editor unaffected, 0 shared files, but 1 of 4 boxes lost sketch structure |
| Design log | **Adopt** | H24, K6 | G-log: 0 re-asks vs 1 per run raw, input 41% smaller |
| Error-boundary reset (K2) | **Adopt** | H18 | A broken server component recovered 10/10 with K2, 0/10 without |

## Tables

### E14: the floor (no model, `results/e14-floor.json`)

| Case | What | n | No reload | Median |
|---|---|---|---|---|
| F8 | Client component: broken write, then the fix (with K2) | 10 | 10 | 57 ms |
| F8-0 | The same on START (no K2) | 10 | 10 | 58 ms |
| F8s | Server component `decisions-view.tsx`: broken write, then the fix (with K2), supplementary | 10 | 10 | 400 ms |
| F8s-0 | The same on START (no K2), supplementary | 10 | **0** | never without a reload |
| F9 | Wrap the decision list in `Sketch`, then unwrap | 10 | 10 | 256 ms |
| F10 | Insert a `Ghost` | 10 | 10 | 251 ms |
| F11 | `POST /design-kit/ghost` accept: one log line, no source diff | 10 | n/a | 10.5 ms |

F8 as planned can't show the bug, because client-component Fast Refresh already recovers on Next 16.4. Experiment 2 saw the stuck boundary on a server page, and F8s reproduces it: without K2 the fix never shows.

### E16: explicit or open (40 requests × 2 reps × 3 lanes, user labels: 19 explicit, 12 open, 9 either)

| Lane | Rep | Costly | Cheap | Either → open | Correct | Consistency | Done median |
|---|---|---|---|---|---|---|---|
| O (Opus `low`) | 1 | 0/12 | 2/19 | 7/9 | 36/40 | 95% | 2.5 s |
| O | 2 | 0/12 | 4/19 | 7/9 | 34/40 | | |
| S (Sonnet `low`) | 1 | 0/12 | 5/19 | 7/9 | 33/40 | 95% | 1.96 s |
| S | 2 | 0/12 | 4/19 | 8/9 | 35/40 | | |
| L (Luna, Pi) | 1 | 0/12 | 5/19 | 7/9 | 33/40 | 87.5% | 2.5 s |
| L | 2 | 0/12 | 4/19 | 7/9 | 34/40 | | |

### E17: sketch speed and restraint (128 planned requests, plus 32 for the added arm C1)

Open items O1–O12, both reps (n = 24 per arm):

| Arm | Visible (median of item medians) | Done | Out tok | Lines | Visible at all | Built uninvited | Classified open | Ghosts | Shows idea (yes + partial) | Can react | USD (arm) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| C0: Opus `low`, Exp. 2 contract | 6.62 s | 9.57 s | 617 | 7.5 | 24/24 | 0 | (no word) | 0 | 23 + 1 | 24/24 | 3.24 |
| C1: the same, sketch and log hidden (added) | 16.55 s | 20.88 s | 1,860 | 76 | 20/24 | **21** | (no word) | 0 | 21 + 2 | 22/24 | 4.78 |
| O: Opus `low`, editor contract | 7.88 s | 13.85 s | 991 | 12.5 | 24/24 | 0 | 24/24 | 2 | 24 + 0 | 24/24 | 4.09 |
| **S: Sonnet `low`, editor contract** | **5.83 s** | 8.50 s | 1,016 | 13 | 24/24 | 0 | 22/24 | 1 | **24 + 0** | 24/24 | 1.88 |
| L: Luna via Pi, editor contract | 9.31 s | 15.13 s | 312 | 10.5 | 20/24 | 0 | 22/24 | 6 | 11 + 9 | 19/24 | 0.08 |

Per-item open medians (s), the basis of the sign tests:

| Item | C0 | C1 | O | S | L |
|---|---|---|---|---|---|
| O1 filter decisions | 8.25 | 12.96 | 10.53 | 8.20 | 16.73 |
| O2 how far along | 6.50 | 20.71 | 6.53 | 6.52 | 9.65 |
| O3 jump to a feature | 6.72 | 19.60 | 6.40 | 6.12 | 8.86 |
| O4 what changed | 7.27 | 18.66 | 8.30 | 5.55 | 12.00 |
| O5 undo | 6.52 | 13.69 | 7.76 | 5.01 | (literal undo) |
| O6 attach screenshot | 7.05 | 23.28 | 8.18 | 7.02 | 9.31 |
| O7 open questions | 8.84 | 10.97 | 8.01 | 6.44 | 12.38 |
| O8 builder cards | 9.62 | 14.33 | 9.46 | 10.00 | 13.49 |
| O9 search features | 6.26 | — | 7.99 | 4.37 | 4.62 |
| O10 needs attention | 5.22 | 16.55 | 5.44 | 4.66 | 4.84 |
| O11 archive | 6.45 | 22.78 | 7.22 | 4.80 | 5.43 |
| O12 project summary | 5.35 | 8.65 | 7.43 | 4.68 | 4.72 |

S beats O on 11 of 12 items, L on 11 of 11 and C1 on 11 of 11 (all clear). O beats C0 on only 3 of 12.

Explicit controls X1–X4 (n = 8 per arm): visible C0 4.88 s, **C1 2.44 s**, O 3.57 s, S 3.39 s, L 3.48 s; all 8/8 pass. The editor contract costs about 1 s on a plain edit against C1. That is the time to the first source write (C1 2.47 s, O 3.35 s, S 3.48 s): the log line is never written first, so the cost is in the longer contract, not the extra write.

### E18: ghosts on a first request (6 runs, 16 later-decision units)

| Lane | Rep | Visible | Done | Out tok | Ghosts | Units matched | Recall | Precision | Built uninvited |
|---|---|---|---|---|---|---|---|---|---|
| O | 1 | 16.8 s | 21.3 s | 1,627 | 4 | U10, U11, U12 | 18.8% | 100% | none |
| O | 2 | 16.5 s | 29.6 s | 2,843 | 4 | U10, U11, U12 | 18.8% | 100% | none |
| S | 1 | 13.0 s | 16.1 s | 2,083 | 3 | U10 | 6.2% | 100% | none |
| S | 2 | 16.7 s | 25.1 s | 3,010 | 4 | U10, U11, U12 | 18.8% | 100% | working record tabs |
| L | 1 | 28.1 s | 39.3 s | 1,381 | 2 | U10, U12 | 12.5% | 100% | none |
| L | 2 | 21.8 s | 31.8 s | 1,044 | 2 | U10, U12 | 12.5% | 100% | none |

U10 is empty states, U11 loading states and U12 error states. No ghost anticipated a feature-shaped decision: question cards, builder cards, picked-element chips, queued messages, record-tab layout or mobile.

### E19: polish in the background (ED* = S; boxes `feature-progress` and `builder-activity`)

| Arm | Rep | Editor visible median | Done median | Pass |
|---|---|---|---|---|
| Q0: editor alone | 1 | 7.79 s | 11.05 s | 5/5 |
| Q0 | 2 | 4.27 s | 6.98 s | 5/5 |
| Q1: editor plus two builders | 1 | 5.69 s | 10.72 s | 5/5 (4/5 raw) |
| Q1 | 2 | 2.99 s | 7.46 s | 5/5 (4/5 raw) |

| Builder | Wall | Files it wrote | Lint, typecheck | Structure kept | Added | Craft |
|---|---|---|---|---|---|---|
| feature-progress r1 | 105.8 s | 5 (its component, CSS, data function, stub, `chat-screen.tsx`) | pass | yes | none | 3 |
| builder-activity r1 | 50.0 s | 5 | pass | **no**: activity lines only on running cards | a load-failure line | 4 |
| feature-progress r2 | 59.0 s | 6 (also the shared `lib/features/types.ts`, outside its list) | pass | yes | empty, partial and error states | 3 |
| builder-activity r2 | 38.6 s | 5 | pass | yes | none | 4 |

### E20: what the feature chat asks next (Opus `xhigh`, 2 reps per input)

| Input | Rep | Refer to logged items | Re-asks | Usefulness | Input tok (all turns) | Wall |
|---|---|---|---|---|---|---|
| G-log | 1 | 5/5 | 0 | 3.8 | 236,543 | 78 s |
| G-log | 2 | 5/5 | 0 | 3.8 | 135,829 | 40 s |
| G-raw | 1 | 5/5 | 1 | 3.4 | 185,317 | 72 s |
| G-raw | 2 | 5/5 | 1 | 3.4 | 263,400 | 60 s |

### E15: primitives and models on a new box (Experiment 2's E6, on BASE-HOME)

| Box | Arm | First content (r1, r2) | Out tok (r1, r2) | Decisions | Craft | Reuse |
|---|---|---|---|---|---|---|
| Header | P0: Opus `medium`, no primitives | 29.6, 20.6 s | 3,117, 3,030 | 75%, 75% | 3, 3 | partial |
| Header | P1: Opus `medium`, primitives | 31.4, 24.8 s | 3,024, 3,348 | 100%, 100% | 4, 4 | reused |
| Header | P1-O: Opus `low` | 15.5, 17.1 s | 2,225, 2,387 | 87.5%, 87.5% | 3, 3 | reused |
| Header | P1-S: Sonnet `low` | 13.2, 19.4 s | 2,812, 3,038 | 100%, 100% | 3, 3 | reused |
| Header | P1-L: Luna | 42.8, 26.7 s | 2,284, 2,354 | 62.5%, 87.5% | 2, 2 | partial / reused |
| Feature list | P0 | 20.0, 22.1 s | 3,338, 3,236 | 90%, 90% | 3, 3 | partial |
| Feature list | P1 | 29.7, 32.4 s | 4,438, 4,204 | 100%, 100% | 5, 5 | reused |
| Feature list | P1-O | 22.7, 24.5 s | 2,614, 2,656 | 100%, 100% | 4, 4 | reused |
| Feature list | P1-S | 14.1, 13.1 s | 2,459, 2,843 | 100%, 100% | 3, 3 | reused |
| Feature list | P1-L | 43.9, 27.8 s | 2,582, 2,268 | 100%, 100% | 3, 2 | reused |

On the Header, P0 (both reps) and P1-O (both reps) made "New feature" a `Button` inside a GET form instead of a link. So Experiment 2's "complete" predicate (an `<a>` to `/new`) never fired for them. The graders scored P2 partial.

## What to change

- **Editor contract.**
  - Ship it on Sonnet `low` (E17 S).
  - Classify from the reply's first word only when no hook message arrived mid-turn. In one run the async hook's failure landed mid-turn, the editor answered only the hook, and the classification word was lost (E17 S O1).
  - Widen the ghost instruction: ask for at most two ghosts that are *missing actions or features* the screen will need, not only states, since all 21 ghosts were states (E18).
  - Expect cheap errors, about 1 in 5 explicit requests sketched instead of done (E16 S 23.7%). That costs seconds, by design.
- **Design kit.**
  - Ship K2 (`useRecoverOnHotUpdate` on the route error boundaries): it is what recovers server components (E14 F8s vs F8s-0).
  - Ship `Sketch` (grey theme in `tokens.css`) and `Ghost` with its log route as built (F9–F11).
  - Make K1 (stub refresh) permanent; it was already Experiment 2's E3b.
- **Primitives.** Keep `Stack`, `Row`, `Grid`, `Card`, `Text`, `Heading` and `Placeholder`. They are what every sketch is made of, and they raised craft on new boxes (E15 P1 craft 4–5 vs 3). Don't tell builders they are faster: they aren't (E15).
- **`frontend-builder.md` and the polish brief.**
  - Add one sentence: "Every element and text of the sketch stays visible in every state you build; states add to the sketch, they don't hide parts of it." One builder hid the sketch's lines on finished cards (E19 r1).
  - Repeat that shared types files (`lib/features/types.ts`) are not owned: one builder wrote there (E19 r2).
  - Builders write through Bash. Any ownership or conflict check must read the git diff, not the tool calls.
- **`feature-chat`.**
  - Read the design log rather than the design chat's transcript: 0 re-asks vs 1 per run, and a smaller input (E20).
  - Ask the editor to add `polished` lines when a builder finishes, since builders don't write them (E19, observed).
  - The feature chat should raise feature-shaped questions itself. The editor's ghosts won't (E18).
- **What not to change.**
  - Don't put Luna behind the design chat. It sketches 60% slower, and its failures need a person to catch them (below).
  - Don't drop the explicit/open sort for "always sketch". Explicit edits stay at 3.4 s and pass 8/8.

## Anomalies

- **C0 isn't the planned baseline.** The C0 prime, frozen in the first session, lists `Sketch`, `Ghost` and `design-log.md` in its read list, the same as the editor primes. With only Experiment 2's contract, C0 sketched all 24 open requests and wrote log lines. It was kept as frozen, and **C1 was added**: the same contract with those reads removed (`inputs/prime-C1-*.md`). Four processes, run after E18, 32 requests. C1 is the "builds what it's asked" arm H21 meant.
- **The async hook can land mid-turn.** In E17 S O1 the editor answered the hook's failure instead of the request, so the classification word was missing (2 of S's 24 open runs have no word).
- **Builders write through Bash** (heredocs, `python`), so the driver's tool-based overlap check came back empty. Ownership was recomputed from the final patch and the builders' commands (`scripts/e19attr.py`, `results/e19-attribution.json`). The builders' concurrent writes also fell into the editor's per-request diffs: Q1 S3 r1 and S2 r2 failed raw on off-allowlist builder files. With builder-only files removed they pass.
- **E18 grouping (deviation).** D8+ were grouped into 16 screen units (`inputs/e18-later.json`), because the 6-ghost cap could never reach 30% recall on ~40 raw decisions. Decisions the first request already implies (layout, transcript, composer, preview) were excluded.
- **E17's 001 grading was split** over two graders of 40 runs each (`e17-001a`, `e17-001b`), to keep screenshots per grader manageable. The home route had one grader.
- **E20 marks:** S rep 1 had 3 ghosts, so 2 were marked accepted and 1 rejected, instead of 2 + 2. Two `polished` lines were added to G-log because the builders write none.
- **E15 predicate:** the form-instead-of-link choice above. Exp. 2's "complete" never fired for P0 and P1-O on the Header.
- **Latency noise:** O's E16 rep 2 had time-to-first-token spikes of 2–10 s with no tool calls (API side).
- **Luna (lane L) failure kinds,** next to Experiment 3's no-op edits and invented tokens:
  - It read "Give me a way to undo the last change" literally in both reps and removed the previous sketch.
  - It used `Ghost` without importing it once, which broke the page.
  - It announced a sketch and stopped without editing once (O8 r2).
  - It needed 13 fix messages from the driver's checks over 32 requests.
- **Timeouts:** none. **Retries:** none. **Contamination:** none; the main checkout was clean after every batch. **Efforts:** every Claude transcript showed only its lane's effort.

## Cost

API-equivalent, runs only (`analyse4.py cost`): **Claude $27.53**. That is E17 $13.99, E15 $5.49, E16 $3.65, E19 $2.24, E20 $1.20 and E18 $0.95. **Luna $0.17** at list price ($0 on the ChatGPT login). The blind graders (9 agent runs, about 0.9 M tokens) and the executor are on top. Wall clock: about 1 h 50 min of running, including the kit build and E14 before the pause. The 5-hour usage window peaked at 47%.

## Next experiment

- **A live session with the user present.** Use both chats on one real feature. Measure wasted code (lines built and later deleted), how often the user overrides the explicit/open call, how often they accept or dismiss ghosts, and their rating of the flow.
- **Ghost breadth.** Rerun E18 with the widened ghost instruction, and with the feature chat proposing the feature-shaped ghosts itself. Check whether recall passes 30% without building anything.
- **Builders that keep structure.** Rerun E19 with the structure sentence in the brief, on more boxes (n ≥ 6) and with the sketch state screenshot in the brief.
- **The ~1 s explicit-edit cost** of the editor contract (S 3.4 s vs C1 2.4 s). Test a shorter contract, or classification without the first word, to win it back.
