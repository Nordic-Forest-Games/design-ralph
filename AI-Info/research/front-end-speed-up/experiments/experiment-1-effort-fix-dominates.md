# Experiment 1: the effort fix is the speed-up

Nov 4, 2026. Feature 001's three wireframe boxes, rebuilt 27 times from the same starting code and the same locked decisions, changing one thing at a time. Plan: `AI-Info/research/front-end-speed-up/experiments/experiments-1.md`. Raw data: `TEMPFILES/experiments/exp1/` (`results/runs.jsonl`, `results/analysis.md`, `results/grading/`, one folder per run with its transcript, diff, checks and screenshot; the step log is `LOG.md`).

## Answer

**Keep `frontend-builder.md` at Sonnet with `effort: medium`. That setting, now that the image honours it, is the whole speed-up. Leave the feature chat's brief style as it is, and build the boxes in parallel.** At `medium` the builders took 70–80% less time than 001's (1.2, 2.0 and 3.3 min against 6.1, 6.9 and 10.9) and thought 86–97% less, with the decisions still implemented. On top of that, quoting the box's decisions in the brief (B) and inlining a full context pack (C) each saved seconds, not minutes. C also costs the chat more to write (up to 80k characters per brief) than it saves the builder, so don't adopt it. A pack the builder reads from one file was not tested.

**Building the three boxes at once works.** Give each builder its own slot file and an ownership row, and the three finish in 2.8–4.0 min against 6.5 min one after another, with no file edited by two builders and all checks green. Three changes are worth making:
- In the parallel briefs, say "run `biome --write` only on files you own". Builders formatted each other's files in both reps.
- In `frontend-builder.md`'s `<check>`, say "run typecheck and lint after your last edit". One builder reported a stale green typecheck.
- Plan a short merge pass after a parallel build: two markdown renderers, duplicated badge styles and types.

Don't move builders to Opus for speed. It took 2× as long at 3× the cost, though it was graded best on craft (4 of 5 on every box against 3 for C).

## Verdicts

| Question | Verdict | Key numbers |
|---|---|---|
| H1: builders at `medium` faster without being worse | **Passes on speed; one check failure.** Strictly the rule fails for the pane | Wall −80%, −71%, −70% (pane, transcript, composer); thinking −97%, −91%, −86%; every request at `medium`. 5 of 6 runs pass the checks. A2's pane broke `types.ts` with a `sed` after its last typecheck and reported it green |
| H2: quote the box's decisions (B vs A) | **Fails** | Wall −6%, −11%, −3%; read calls before the first edit −30%, −9%, +7%. Only the pane is clear, and none reaches −15% wall. Quality gate holds: decisions 98–100%, craft 3.2 vs 2.8 |
| H3: full context pack (C vs B) | **Fails** | Wall −19% (pane, clear), −11% (transcript, clear), −2% (composer). Read calls −29%, −30%, −53%; characters read before the first edit −74%, −73%, −62%. The plan needs −50% read calls and −15% wall on two boxes; one box meets each. Quality gate holds |
| H4: three boxes at once | **Passes**, with a caveat about formatters | Wall 2.82 and 4.02 min, against a limit of 1.3 × 3.28 = 4.26. No file written by two builders' edits; lint, typecheck and route green with all three boxes in. Formatters crossed ownership in both reps |
| H5: Opus at `medium` with the pack (D vs C) | **Report only:** slower and dearer, better craft | Wall 2.22, 3.51, 5.86 vs C's 0.93, 1.60, 3.09 min; $0.75, $0.98, $1.78 vs $0.22, $0.33, $0.60. Craft 4, 4, 4 vs 3, 3, 3; decisions 100% |

## Why the brief barely matters now

At `xhigh`, 001's builders spent 3.5–4.9 min before their first edit, 3.1–4.6 of them thinking. At `medium`, the first edit comes 0.2–0.6 min in whatever the brief says. C cuts reading hard (a quarter to a third of the characters, a fraction of the files) but there is little left to cut. What remains of a run is writing the files and running the checks, and every variant writes about the same amount: 10–12k output tokens for the pane, 27–29k for the composer. Stage 2 of `10-lovable-parity.md` targets "reads before the first edit halved"; C meets that target, and it buys 0.1–0.3 min per box.

## Experiment 1: per box and variant

Mean of two reps, reps in brackets. D ran once. "Craft" and "decisions" are the blind graders' scores (see Grades).

| Box | Measure | 001 (`xhigh`) | A (original brief) | B (decisions quoted) | C (context pack) | D (Opus + pack) |
|---|---|---|---|---|---|---|
| pane | wall min | 6.06 | 1.23 (1.23, 1.23) | 1.15 (1.18, 1.13) | 0.93 (0.93, 0.94) | 2.22 |
| | first edit min (thinking) | 3.50 (3.14) | 0.22 (0.08) | 0.18 (0.08) | 0.14 (0.07) | 0.65 (0.54) |
| | read calls / files / chars before it | 18 / 37 / 64k | 5 / 13.5 / 38k | 3.5 / 13.5 / 31k | 2.5 / 2.5 / 8k | 4 / 6 / 18k |
| | output k (thinking k) | 50.0 (30.3) | 12.0 (0.8) | 11.4 (0.6) | 9.6 (0.4) | 15.5 (3.6) |
| | API $ | 0.99 | 0.30 | 0.25 | 0.22 | 0.75 |
| | checks pass | – | 1/2 | 2/2 | 2/2 | 1/1 |
| | decisions % · craft | – | 98 · 2.5 | 100 · 3.5 | 100 · 3.0 | 100 · 4 |
| transcript | wall min | 6.91 | 2.02 (2.36, 1.68) | 1.80 (1.75, 1.86) | 1.60 (1.61, 1.58) | 3.51 |
| | first edit min (thinking) | 4.38 (4.13) | 0.58 (0.43) | 0.44 (0.28) | 0.33 (0.27) | 1.58 (1.41) |
| | read calls / files / chars before it | 10 / 47 / 86k | 5.5 / 30.5 / 51k | 5 / 25.5 / 39k | 3.5 / 8.5 / 10k | 4 / 12 / 15k |
| | output k (thinking k) | 58.5 (34.5) | 18.2 (3.0) | 16.4 (2.3) | 14.6 (2.5) | 23.1 (8.1) |
| | API $ | 1.11 | 0.41 | 0.36 | 0.33 | 0.98 |
| | checks pass | – | 2/2 | 2/2 | 2/2 | 1/1 |
| | decisions % · craft | – | 100 · 2.5 | 100 · 3.0 | 96 · 3.0 | 100 · 4 |
| composer | wall min | 10.88 | 3.28 (3.48, 3.07) | 3.17 (3.32, 3.02) | 3.09 (3.14, 3.05) | 5.86 |
| | first edit min (thinking) | 4.89 (4.55) | 0.59 (0.39) | 0.76 (0.56) | 0.83 (0.72) | 2.50 (2.28) |
| | read calls / files / chars before it | 17 / 61 / 164k | 7 / 38 / 91k | 7.5 / 31.5 / 65k | 3.5 / 20 / 25k | 6 / 27 / 31k |
| | output k (thinking k) | 85.7 (51.4) | 28.9 (7.1) | 28.2 (6.9) | 27.4 (8.7) | 37.7 (13.9) |
| | API $ | 2.03 | 0.70 | 0.64 | 0.60 | 1.78 |
| | checks pass | – | 2/2 | 2/2 | 2/2 | 1/1 |
| | decisions % · craft | – | 100 · 3.5 | 98 · 3.0 | 100 · 3.0 | 100 · 4 |

Other differences:
- **Decision log reads.** 001's builders opened `decisions.md` 1, 1 and 2 times, and A's once per box, as their briefs say. B's and C's never opened it.
- **Report length.** C asks for at most 150 words. Its reports were 244, 262 and 437 words, against 527, 665 and 742 for A; none met the cap.
- **Planning.** C's composer planned more before its first edit (0.83 min) and still finished first (3.09 min).

## Experiment 2: three builders at once

One worktree at the wireframe with D1–D54 locked, variant A's briefs (the plan's rule: no brief variant passed), and an ownership row per builder. Before launch the screen was split into three slot files, one per box, and `react-markdown` installed. Running that prep took 1.2 s.

| | Rep 1 | Rep 2 |
|---|---|---|
| Wall, launch to last report | **2.82 min** | **4.02 min** |
| Builders (pane, transcript, composer) | 1.36, 2.01, 2.22 | 1.35, 2.02, 3.38 |
| Start offsets (each prompt is written in turn) | 13, 24, 36 s | 15, 26, 38 s |
| Files written by two builders' edit calls | none | none |
| Lint, typecheck, route with all three in | pass | pass |
| Formatter writes across ownership | composer's folder-wide `biome check --write` reformatted the other two slots while the transcript was still being built | composer formatted all of `packages/ui/src`; the pane's `get-*.ts` glob matched the other two builders' files |
| Craft (pane, transcript, composer) | 3, 4, 4 | 4, 4, 3 |
| API $ | 1.11 | 1.16 |

The graders found both builds fit together: the iframe id contract held, and the composer's sent-message type matches the transcript's user message field for field. Rep 2's composer has two small bugs: Stop stays visible after stopping, and every sent message gets the same id. The cost is duplication: two markdown renderers, three badge styles, `PickedElement` defined twice. A merge pass is needed after the three finish. Reading the whole D1–D54 log, the transcript builder also built D50–D52 in both reps, though its brief lists none of them.

## Grades

Four blind graders, one per box and one for experiment 2, each given the brief, the decisions, 001's accepted diff as a reference, and each run's diff, screenshot and checks under a shuffled label. Full tables: `results/grading/{pane,transcript,composer,e2}.md`; the label keys are in `results/grading-keys/`.

- **Decisions.** Nearly all were met everywhere. 18 of the 21 single-box runs implement every decision; the other three score 92–96%, each from one `partial` caused by a bug listed below.
- **Craft.** A 2.8, B 3.2, C 3.0, D 4.0, experiment 2 3.7 (mean of the three boxes). With one grader and two reps, differences under a point between A, B and C are noise. D's lead is consistent: it scored 4 on every box.
- **Unrequested additions.** Most come from A's transcript builder: 6 and 5 small ones, such as a header badge on questions, a Cancel button, helper lines and empty-state copy. The commonest across runs is a `danger` tone added to the shared Badge, in 5 of 7 composer runs.
- **Bugs that passed every check**, 3 of 21 single-box runs:
  - A2 transcript: a CSS variable that doesn't resolve leaves its cards without padding.
  - C1 transcript: overflows the column, pushing the composer off-screen and opening at the top.
  - B2 composer: the stubbed send drops `kind`, so a sent message vanishes.

  Add A2 pane's broken typecheck, and 4 of 21 runs shipped something wrong. Builders don't look at their render (the definition forbids screenshots), so a visual bug passes unseen.

## Effect on a whole feature (estimate)

An estimate, not measured. It assumes 001's other six builders (states passes, bake) speed up like the three box builders did.

| | 001 measured | Variant A, serial | Variant A, boxes in parallel |
|---|---|---|---|
| Builder minutes (9 builders) | 49.6 | ~13.5 (49.6 × 6.53 / 23.9) | ~10.4 (three boxes in 3.4 min instead of 6.5) |
| Main agent idle on a builder | 33.6 | ~9 | ~7 |

The serial estimate is about 36 builder-minutes off the feature, and the parallel one about 39. Most of the "Frontend ~20 min" target in `00-synthesis.md` (stage 0) now looks reachable from effort and parallel boxes alone. Untouched are the user's 40.8 min of answering and the main agent's 25.9 min of writing, which this experiment didn't touch.

## Anomalies

- **Contaminated runs:** none. The main checkout's status only ever showed this report's own folder.
- **Timeouts and skipped runs:** none.
- **A stale green check.** A2's pane builder reported "lint and typecheck pass" after a final `sed` broke a type; independent checks caught it (`results/e1-A-pane-r2/notes.md`).
- **Measurement fix mid-run.** Decision-log reads first counted writes whose STUB notes mention `decisions.md`. They are now counted as non-write calls only; 001's baseline is 1, 1, 2 under the fixed rule.
- **The builder tested is `frontend-builder.md` at HEAD (`6ccfc3a`),** not the one 001 ran with.
- **The plan's check-on-every-prompt held:** all 27 prompts matched their frozen briefs byte for byte. Brief hashes are in `results/briefs.sha256`.
- **Judgment calls in the briefs** are logged in `LOG.md`:
  - The composer's second `pnpm test:e2e` mention was rewritten for the checkout too.
  - C's plan excerpts name only the section each brief cites.
  - The composer C pack adds the files its named changes land in, up to the 80k cap.
  - Experiment 2 needed four edits beyond the plan's list: a slot file instead of `page.tsx`, a per-box types file, the preview iframe's id as a contract between pane and composer, and the transcript's pane-reuse bullet dropped.

## Cost and time

At API list prices:

| Item | Cost |
|---|---|
| 27 builder runs | $13.37 (experiment 1 $7.59, experiment 2 $2.27, D $3.51) |
| 4 graders (Opus) | $8.45 |
| The executing session (Opus) | about $25 |
| **Total** | **about $47**, inside the plan's $35–60 |

Wall clock 15:43 to about 17:15 UTC: 1.5 h, against the plan's 2.5–3 h.

## Next experiment

- **Main agent at `medium`.** The chat itself still runs at `xhigh` (`00-synthesis.md`), and its 25.9 min of writing is now a larger share than the builders' time. Run a fresh feature chat end to end at `medium` and measure the whole wait, not just the boxes.
- **A render check.** 3 of 21 runs had a visible bug that lint, typecheck and a 200 didn't catch. Try a cheap screenshot-and-look step, by the builder or by the chat, and measure both its time and the bug rate.
- **States and bake builders.** Six of 001's nine builders weren't replayed. Replay the states passes in parallel to check the whole-feature estimate.
- **Parallel briefs, revised.** Add "format only your own files" to the ownership row and B-style decision quotes, so the transcript stops building D50–D52. Then time the merge pass the chat needs afterwards.
- **More reps for craft.** With two reps and one grader per box, craft differences under a point are noise. If brief style matters for quality rather than speed, five reps per cell would show it.
