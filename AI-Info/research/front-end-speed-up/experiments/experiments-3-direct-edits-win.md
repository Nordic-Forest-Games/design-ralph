# Experiments 3: a Pi + Luna quick-fix lane loses to the warm main agent editing directly

Nov 4, 2026, run 16:18–19:18 UTC on one VM, START `c77f598`. Plan: `AI-Info/research/front-end-speed-up/experiments/experiments-3.md`. Raw data, logs and every run's diff, checks and event stream: `TEMPFILES/experiments/exp3/` (`results/`, `LOG.md`, `FINDINGS.md`). The analysis tables are `results/analysis-e8-e12.md` and `results/e13-analysis.md`, from `scripts/analyse.py`.

## Answer

**Don't build the lane as planned.** With the files handed in, a warm Pi process on `openai/gpt-6-luna` makes a small fix visible in about 4.7–5.7 s, at a median of 0.04–0.08 cents per fix at list price ($0 on the ChatGPT login). But the warm Opus main agent that already has the screen in context makes the same edit itself in **3.7 s to visible** (p90 5.7 s, 24/24 pass). Routing through quickfix takes **12.5 s** (MQ, p90 22.1 s), 3.4× slower and slower on every item: Opus still spends ~4 s writing the command, then waits for the whole Luna fix. Letting the resolver pick the files (MQa) takes 10.5 s. H17 fails decisively.

The useful results are elsewhere:

- Hand the files in: 15 s → 4.7 s to visible.
- Put the tokens where the model can see them.
- Use streamed search/replace blocks, the fastest shape measured (3.5 s, p90 5.8 s), once its duplicate-match failure is fixed.

**The recommended call, if a quick-fix lane is used at all** (when the main agent is busy, cold, or lacks the files):

```
quickfix --process warm --expand auto --auto-pack whole --catalogue --shape tool \
         --model openai/gpt-6-luna --thinking off \
         --prompt "<request>" --pick "<file:line> (<Component>)" --pick-text "<visible text>"
```

Measured median to visible: 4.7 s with oracle files (E9 K6), 5.2–5.7 s with RD's files (E10, E12), and 10.5 s through the main agent (MQa). Don't send it W items on a plain-HTML site: "a link instead of a button" failed ~90% everywhere. Don't send it copy that lives in stub JSON either, because stub JSON never hot-reloads (see below). Don't send it a pick on a shared `components/ui/*` element until the pick carries its owner: MQa restyled every checkbox on B-Z1.

## Verdicts

| Question | Verdict | Key numbers |
|---|---|---|
| H12 startup | **Unclear** (and moot) | To visible: P1 5.46 s, P2 5.06 s, P3 8.24 s, P4 4.96 s, P5 5.49 s, P6 5.33 s (n = 10 each; no config is clearly faster on 10 samples). Process start: 141 ms bare, 183 ms with project defaults, 152 ms with hooks. The hooks extension costs ~55 ms per edit. Startup is < 5% of a fix |
| H13 context | **Passes** | K2, K3, K5 and K6 are each clearly faster than K0 (19–23 of 24 items): 15.0 s → 4.2–4.9 s. K1 (paths only) gets about half the gain (10.4 s). K5 (wide net) costs 4.5× the tokens for no speed or pass gain |
| H14 resolvers | **Passes** | RD: file recall 24/24 in ~4 ms, edit pass 94% vs the oracle's 89%. RM: same recall, but +3.3 s median (p90 6.7 s) on the critical path, and its site B paths were relative to the wrong folder |
| H15 shape | **Fails** (gate) | S-blocks is clearly faster (3.5 vs 5.7 s, 19 of 24 items, p90 5.8 vs 10.5 s) but passes 1.7 items fewer and has 1 wrong write. S-stop doesn't move visible (it only cuts done, 7.7 → 5.0 s) and breaks multi-edit fixes |
| H16 thinking | **Luna `off`** | off/low/medium within noise (4.8–5.2 s; pass 94–96%); Luna reasons ~0 tokens at every level. Sol `low`: 1 item fewer passes, +1 s, ~17× the price |
| H17 end to end | **Fails** | MD 3.7 s vs MQ 12.5 s vs MQa 10.5 s to visible; MD is faster on 12/12 items against MQ; pass 24/24 vs 22/24 vs 22/24 (2 wrong writes) |

## Tables

**E8 floor** (a scripted gold write, 5 reps × 24 items, `results/e8-floor.json`): site A (livereload) 0.050 s median, p90 0.061 s; site B (Next 16.4 HMR) 0.079 s, p90 0.228 s. B-T2 (copy in stub JSON) **never** shows without a reload; with an immediate reload, it shows in 0.30 s. The analysis counts B-T2 as `done + 0.30 s`.

**E8 startup** (A-C1, whole files, tool shape, Luna low, 10 reps, `results/e8-startup.json`):

| Config | First event | Visible (median / p90) | Done (median / p90) | Pass |
|---|---|---|---|---|
| P1 `pi -p`, project defaults | 2.85 s | 5.46 / 6.93 s | 8.28 / 9.53 s | 9/10 |
| P2 `pi -p`, bare | 2.36 s | 5.06 / 8.48 s | 7.36 / 11.25 s | 9/10 |
| P3 bare + claude-hooks | 2.80 s | 8.24 / 9.04 s | 9.37 / 11.99 s | 7/10 |
| **P4 warm RPC, new_session** (P\*) | 2.20 s | 4.96 / 6.04 s | 7.18 / 7.86 s | 9/10 |
| P5 warm RPC, one session | 2.44 s | 5.49 / 6.19 s | 7.83 / 8.51 s | 8/10 |
| P6 P4 + catalogue | 2.58 s | 5.33 / 7.33 s | 7.99 / 11.54 s | 10/10 |

**E9 context** (P4, tool, Luna low, oracle files, 3 reps × 24 items):

| Arm | Visible (median of item medians) | p90 | Model calls | Reads | Pass | Wrong writes | Input tokens | $ / fix |
|---|---|---|---|---|---|---|---|---|
| K0 none | 15.0 s | 21.5 s | 5 | 3 | 88% | 4 | 6.7k | 0.00077 |
| K1 paths | 10.4 s | 14.7 s | 3.5 | 2 | 89% | 0 | 5.0k | 0.00061 |
| K2 whole | 4.7 s | 10.6 s | 2 | 0 | 89% | 0 | 2.9k | 0.00041 |
| K3 rows | 4.2 s | 9.0 s | 2 | 0 | 83% | 0 | 2.6k | 0.00033 |
| K5 wide | 4.9 s | 10.5 s | 2 | 0 | 90% | 1 | 13.2k | 0.00151 |
| **K6 whole + catalogue** (K\*) | 4.7 s | 9.3 s | 2 | 0 | 89% | 0 | 4.0k | 0.00049 |

**E10 resolvers** (`results/e10-resolvers.json`, `results/e10-analysis.md`):

| Resolver | File recall | Row recall | Precision | Time | Edit: visible | Edit: pass | Wrong writes |
|---|---|---|---|---|---|---|---|
| Oracle (K6) | — | — | — | — | 4.7 s | 89% | 0 |
| **RD** (R\*) | 24/24 | 0.90 | 0.30 | ~4 ms | 5.7 s | 94% | 0 |
| RG wide | 24/24 | 1.00 | 0.11 | ~5 ms | 5.6 s | 92% | 1 |
| RM (Opus) | 24/24 | 1.00 | 0.55–0.60 | 3.3 s (p90 6.7 s) | 5.8 s | 94% | 0 |
| RD ∪ RM | 24/24 | 1.00 | 0.29 | 3.3 s | 4.9 s | 88% | 0 |

**E11 shape** (P4, K6, RD, Luna low, 3 reps):

| Shape | Visible | p90 | First write | Done | Model calls | Pass | Wrong writes | Refused blocks |
|---|---|---|---|---|---|---|---|---|
| S-tool (S\*) | 5.7 s | 10.5 s | 5.1 s | 7.7 s | 2 | 92% | 0 | — |
| S-stop | 4.8 s | 8.3 s | 4.9 s | 5.0 s | 1 | 86% | 0 | — |
| S-blocks | 3.5 s | 5.8 s | 3.5 s | 4.0 s | 1 | 85% | 1 | 9 |

**E12 level** (P4, K6, RD, tool, 2 reps):

| Arm | Visible | p90 | Pass | C / Z / T / W / X | $ / fix (list) |
|---|---|---|---|---|---|
| **L-off** (Q\*) | 5.2 s | 9.5 s | 96% | 100 / 100 / 88 / 92 / 100% | 0.00084 |
| L-low | 4.8 s | 11.1 s | 94% | 92 / 100 / 100 / 92 / 75% | 0.00072 |
| L-med | 4.9 s | 9.4 s | 94% | 92 / 100 / 100 / 92 / 75% | 0.00085 |
| Sol-low | 5.8 s | 8.5 s | 92% | 83 / 83 / 100 / 100 / 100% | 0.0146 |

L-min was dropped: Luna has no `minimal` level, and `--thinking minimal` silently runs as `low`.

**E13 end to end** (site B, warm Opus `medium`, 12 items × 2 reps, suite order then reversed, fixes piled up):

| Arm | Visible (median of item medians) | p90 | Bash start | Done | Pass |
|---|---|---|---|---|---|
| **MD** Opus edits directly | **3.7 s** | 5.7 s | — | 5.0 s | 24/24 |
| MQ Opus → quickfix with its files | 12.5 s | 22.1 s | 3.8 s | 21.3 s | 22/24 |
| MQa Opus → quickfix `--expand auto` | 10.5 s | 19.7 s | 1.6 s | 16.2 s | 22/24 (2 wrong writes) |

MD is faster than MQ on 12 of 12 items, and faster than MQa on 12 of 12; on the median MQ is 3.4× and MQa 2.9× slower. MQ's two failures are a no-op and a stub copy that never landed. MQa's two are wrong writes: on B-Z1 (a pick on the shared `checkbox.tsx`), RD handed in the shared `checkbox.module.css` and Luna changed it, which would restyle every checkbox in the app. In MQa, Opus starts the Bash call in 1.6 s, but the fix still takes ~9 s.

## The prototype

Copied to `TEMPFILES/experiments/exp3/results/prototype/`.

- **`quickfix.mjs`** expands one call into a self-contained prompt, in this order:
  1. the request;
  2. the pick, with its visible text;
  3. each file, whole or as row windows;
  4. a frozen contract.

  With `--catalogue`, the site's tokens and the shared-component index go into the system prompt. It runs Pi cold (`pi -p --mode json … </dev/null`) or through the daemon. It has three shapes:
  - Pi's edit tools.
  - The same tools, with an abort at the first `turn_end` that is all edits.
  - Aider-style SEARCH/REPLACE blocks, applied atomically as each block closes in the stream, only to handed-in files and only on an exactly-once match.

  It prints one JSON line of timings, usage and price. A missing path is resolved to the one `packages/<x>/` folder holding it, because the main agent names harness files from `packages/ui/`.
- **`qfd.mjs`** is a per-slot daemon on a Unix socket. It keeps one `pi --mode rpc` process (bare flags) warm and relays JSONL both ways. After each fix it sends `new_session`, off the critical path.
- **`resolve.mjs`**: RD searches, in-process, the pick's ±20 lines, the CSS Module rules used in the element's span, their tokens, the visible text across `src/` and `stubs/`, and named shared components. It is capped at 8 files and 25k characters and takes ~4 ms. RG (`--mode wide`) is the wide net, up to 30 files.

**To ship it** (only for the cases in "What to change"):

- **Where it lives:** `packages/skills/`, next to the feature chat.
- **Daemon lifecycle:** the harness container starts the daemon with each app preview and stops it with the preview.
- **Protection:** keep the script's own allowlist (handed-in files only), and add `-e .pi/extensions/claude-hooks` (55 ms per edit) so design-test write protection holds.
- **Shape:** prefer the blocks shape once the applier handles duplicate matches.

## What to change

- **`feature-chat`: keep editing small fixes in the main agent.** Don't route them to quickfix (E13: 3.7 s vs 12.5 s). A delegated fix might only help when the main agent is mid-turn on something else, and that wasn't measured.
- **Design kit: send the element's visible text with the pick** (`innerText`, ~120 chars), and the **owner component's `data-src`** when the picked element is a shared `components/ui/*` one. Today an Alt-click on the Recommended badge gives `badge.tsx:11 (Badge)`, while the code to change is in `question-card.tsx`. RD's 24/24 recall rests on the pick text (E10).
- **Design kit: refresh the preview when a stub JSON file changes.** `next dev` doesn't hot-reload `stubs/`. Every arm needed a reload on B-T2, including the main agent editing directly (E8, E13).
- **Any fast-model prompt: put the token list in front of the model** (the catalogue, or `tokens.css`). Without it, Luna invented `--color-red` and `--color-error` for "make the button red" (E8: 4 of the first 5 failures; P6 passed 10/10).
- **`.pi/`: nothing to change for this.** `settings.json`'s Sol `xhigh` is for the Ralph loop, and Sol `low` didn't beat Luna on small fixes (E12).
- **Don't change:** the warm main agent's direct-edit path, or the `.pi` extensions. Don't add the S-stop shape: it breaks multi-edit fixes.

## Anomalies

- **Network:** 20 runs failed with OpenAI `Connection error` or `stream ended`, 16 of them in 17:54–17:58. They were rerun (`*-retry`), and the analysis uses the reruns. One E9 run timed out at 90 s on a dead stream.
- **Contamination:** none. The check flagged the executor's own new report folder (untracked) after e9-b1 to e9-b3; `git diff` of the main checkout stayed empty throughout.
- **E13 MQ restart:** MQ rep 1 was aborted after one item. The main agent named files relative to `packages/ui/`, quickfix packed them as missing, and Luna went exploring (25 s). The path fallback was added to `quickfix.mjs` and MQ restarted from scratch. The aborted rows are kept in `results/e13/rows-aborted-MQ.jsonl`. The fallback never fires on E9–E12 inputs.
- **E13 grading:** with fixes piled up, the stock grader blamed later fixes for Biome errors left by earlier ones (MD 17/24). `scripts/regrade-e13.py` checks Biome against each fix's parent commit (MD 24/24). In E13 the gold-row check is reported but doesn't fail a fix, because earlier fixes shift line numbers.
- **Probe surprises:**
  - `new_session` drops OpenAI's prompt cache (Pi sets `prompt_cache_key = sessionId`), so nothing, the catalogue included, is cached under P4.
  - `pi -p` hangs on a piped stdin (confirmed).
  - Luna has no `minimal` level.
- **Model behaviour:** for "make this a link instead of a button" on an `<a class="btn">`, Luna makes a no-op edit and still replies `done`. A-W1 failed in ~90% of runs everywhere. P5's shared session also produced no-op edits from stale context.
- **Suite caveats:** RD was adjusted once (to use the pick text) after a first pass over the same 24 items. With 2–3 reps per item, class pass rates move in ~4–8% steps.

## Cost

- **Luna:** **$0.87** API-equivalent at Pi's list prices ($0.10 / $0.50 per MTok, matching apidog), over ~1,100 fixes. **Sol** (48 fixes): **$0.84**. Cash on the ChatGPT login: $0. No 429s.
- **Claude** (Opus `medium`, never fast mode): E10 RM ≈ $3.1 (4 primings + 96 turns); E13 ≈ $9.3 (6 primings + 72 turns). The executor session itself wasn't metered.
- **Wall clock:** 16:18–19:18 UTC, about 3.0 h. This includes a stop at the executor's usage limit around 17:10, during which E9 kept running.

## Next experiment

- **The case where quickfix might win:** the main agent is busy (mid-turn, or a builder is running) and a small fix arrives. Measure the queue wait for MD against an immediate quickfix call made with no main-agent turn at all, the harness calling quickfix straight from the overlay. E13's MQa still had Opus in the loop.
- **S-blocks with duplicate-safe matching:** when a SEARCH matches N times and the request is plural, apply it to all of them, or ask for more context lines. Then rerun E11. It is the only shape that got the p90 under 6 s.
- **A stable `prompt_cache_key` per slot,** so P4 keeps the cache and the catalogue becomes cheap.
- **MD at lower effort, or Sonnet as the main agent,** since direct edits by the main agent are the lane to optimise.
