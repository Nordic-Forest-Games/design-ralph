# Experiments 2: a warm main agent puts small edits on screen in about 3 seconds

Nov 4, 2026 · run by an agent alone at `c77f598`, on one VM (16 cores, 14 GB). Plan: `AI-Info/research/front-end-speed-up/experiments/experiments-2.md`. Raw data: `TEMPFILES/experiments/exp2/results/` (`runs.jsonl`, one folder per run, `analysis.md`), step log: `TEMPFILES/experiments/exp2/LOG.md`.

## Answer

This stack can be near-instant for everything except new boxes. The preview isn't the problem: a file write shows in 40–240 ms. The time goes on the path the change takes, and three changes close most of the gap:

1. **Let the warm main agent make small and medium edits itself, at Opus `low`, instead of briefing a builder.** Today's path (Opus `xhigh` chat → `frontend-builder`) puts a small edit on screen in 26.5 s median. Opus `low` editing directly takes 3.7 s (medium edits 9.5 s vs 34.4 s), with every edit passing.
2. **Add an edit contract plus an async check hook.** Under a short contract, with lint, typecheck and curl moved into an `asyncRewake` hook, the same agent gets small edits on screen in 2.8 s and medium edits in 6.1 s, and finishes in 5.0 s and 8.5 s. No edit failed.
3. **Write text and tokens back with no model.** A design-mode route edits literal JSX text, stub strings and tokens in 0.04–0.25 s, with 0 wrong writes in 50 tries. Two more fixes in the design kit make these times hold: a stub refresh, without which stub edits never show (205 ms with it), and an error-boundary reset (see *Anomalies*).

New boxes are where this falls short: first content in 7–40 s, done in 33–88 s, and in half the runs the page stayed stale until a reload.

## Verdicts

| # | Question | Verdict | Key numbers |
|---|---|---|---|
| H6 | The floor, no model | **Passed** | F1–F4 37–241 ms median, no reloads. Stub JSON never hot-reloads; the E3b refresh brings it to 205 ms. Writing `tweaks.json` from outside the page never shows |
| H7 | Warm main vs today | **Passed** | On the 4 shared edits Ml (Opus low) is faster on 4/4 against both T and B: 4.6 s vs 26.5 s (5.8×) and 14.1 s (3.1×). All three pass 8/8 |
| H8 | Model and effort | **All direct lanes pass and meet both targets** | Ranked by small then medium: Ml 3.7/9.5, H 4.1/25.7, Sl 4.7/10.9, Mm 4.9/16.2, Mx 5.2/26.1 s. Cheapest that meets both: Haiku ($0.005/edit), but it is slow on medium edits. Sonnet low ($0.03) is nearly as fast as Ml ($0.05) |
| H9 | Contract, hook, pick | **Passed for contract + hook; the contract alone is faster but had one more failure; the pick is worth ~0 s here** | KH beats K on 7/8 edits and E5-0 on 8/8, with no failures. K beats E5-0 on 7/8 but missed one new lint error |
| H10 | Visible steps for builders | **Failed** | B2's first content is not earlier than B1's (HDR 31.7/12.8 vs 24.0/40.4 s; LIST 28.9/18.1 vs 20.4/23.7 s), and 3 of 4 B2 runs stayed stale until a reload. Craft 3.5 vs 3.75. M2 (warm Opus medium) clearly beats B1 on first content (both reps, both boxes) |
| H11 | No-model write-back | **Passed** | 0 wrong writes in 40 text and 10 token calls. Literal and stub text 17/17 correct (all stub-text items, repeated ones included: 17/26 = 65%). Median 206 ms, p90 236 ms |

## E3: the floor (no model)

Time from an atomic file write to the change on screen, 10 reps per case, in a page that never reloads:

| Case | File | Median | p90 | Reloads needed |
|---|---|---|---|---|
| F1 | Client component TSX | 37 ms | 41 ms | 0/10 |
| F2 | Server component TSX | 241 ms | 267 ms | 0/10 |
| F3 | CSS Module | 37 ms | 43 ms | 0/10 |
| F4 | `tokens.css` | 135 ms | 141 ms | 0/10 |
| F5 | Stub JSON | never | – | 10/10 |
| F5b | Stub JSON with E3b | 205 ms | 225 ms | 0/10 |
| F6 | `tweaks.json` written through its route | never | – | 10/10 |
| F7 | F1 with a plain write | 40 ms | 40 ms | 0/10 |

E3b took about 15 minutes and ~80 lines (`results/e3b-stub-refresh.patch`). It is a design-mode route streaming a server-sent event when a file under `stubs/` changes, plus a client component next to the overlay that calls `router.refresh()`. Every later worktree carried it.

## E4: edit lanes

Median seconds from request to visible change. Small edits are S1–S5 and medium edits M1–M3, two reps each; T and B ran S2, S5, M1 and M2 only. 96 timed edits:

| Lane | Who edits | S visible | M visible | S done | M done | Pass | $ / edit |
|---|---|---|---|---|---|---|---|
| T | Opus xhigh chat, briefs a builder (today) | 26.5 | 34.4 | 33.3 | 56.0 | 8/8 | 0.25 |
| B | Cold `frontend-builder` per edit | 13.1 | 17.4 | 17.4 | 32.0 | 8/8 | 0.10 |
| Mx | Warm Opus xhigh | 5.2 | 26.1 | 12.2 | 35.7 | 16/16 | 0.09 |
| Mm | Warm Opus medium | 4.9 | 16.2 | 9.1 | 21.0 | 16/16 | 0.08 |
| **Ml** | **Warm Opus low** | **3.7** | **9.5** | 7.3 | 13.7 | 16/16 | 0.05 |
| Sl | Warm Sonnet low | 4.7 | 10.9 | 7.9 | 15.3 | 16/16 | 0.03 |
| H | Warm Haiku (effort shows medium) | 4.1 | 25.7 | 7.3 | 19.6 | 16/16 | 0.005 |

On medium edits, Opus speeds up as effort drops: xhigh 26.1 s, medium 16.2 s, low 9.5 s, with no loss of quality on this suite. Ml beats Mx and Mm on 8/8 edits; against Sl and H it wins 6/8, which is unclear by the plan's rule. Per-edit numbers, both reps, tokens and sign tests are in `results/analysis.md`.

## E5: contract, check hook and pick (L\* = Ml)

| Arm | Change | S visible | M visible | S done | M done | Pass | $ / edit |
|---|---|---|---|---|---|---|---|
| E5-0 | Ml rerun | 5.9 | 9.5 | 12.4 | 19.4 | 16/16 | 0.052 |
| E5-K | + contract | 3.9 | 8.7 | 7.0 | 11.2 | 15/16 | 0.051 |
| **E5-KH** | + contract + async check hook | **2.8** | **6.1** | **5.0** | **8.5** | 16/16 | 0.054 |
| E5-KnoP | Contract, no pick | 3.2 | 7.4 | 6.5 | 12.9 | 16/16 | 0.050 |

- KH's agent ran no checks itself, and its median output fell from 439 tokens to 271. The hook (`$IN/hook.json`, `asyncRewake: true`, PostToolUse on `Edit|Write`) only sees Edit and Write calls. Under KH about half the agent's tool calls were Edit; in E4 most agents edited through Bash (`python3`, `sed -i`), which this hook never sees. Ship the contract line that asks for Edit together with the hook.
- K's one failure (M1-r1) was a new Biome a11y error. The agent's own lint printed it, and the agent missed it.
- The pick: the arm without it was not slower (3.2 vs 3.9 s), and reads were 0 in both. A primed agent finds the spot from the request alone. This suite doesn't test a cold or larger context.
- E5-0 rep 2 ran after the usage-limit pause, with slower first tokens (up to 13.6 s). That drift falls on the control arm, so it flatters K and KH a little. In rep 1 alone, all before the pause, KH is still faster than E5-0 on all 8 edits (M3 by the write-time estimate: 9.8 vs 21.9 s).

## E6: a new box

The project home at `/p/[project]`: Header and Feature list boxes, 2 reps per arm. Times in seconds; "complete" is when every decision checks out in the DOM, and "never" means it needed a reload:

| Arm | Box | First content r1 / r2 | Complete r1 / r2 | Done r1 / r2 | Decisions | Craft r1 / r2 |
|---|---|---|---|---|---|---|
| B1 cold builder | Header | 24.0 / 40.4 | 24.0 / 40.4 | 34.8 / 54.5 | 88 / 100 % | 3 / 4 |
| B1 | List | 20.4 / 23.7 | 20.8 / 23.8 | 42.8 / 33.2 | 100 / 100 % | 4 / 4 |
| B2 builder, visible steps | Header | 31.7 / 12.8 | 31.7 / never | 57.6 / 53.0 | 88 / 100 % | 4 / 4 |
| B2 | List | 28.9 / 18.1 | never / never | 87.8 / 85.3 | 100 / 100 % | 3 / 3 |
| M2 warm Opus medium | Header | 20.5 / 15.4 | never / never | 63.9 / 57.1 | 100 / 100 % | 4 / 4 |
| M2 | List | 14.9 / 7.0 | 23.6 / never | 43.7 / 35.5 | 100 / 100 % | 4 / 3 |

- Grading was blind: one `general-purpose` grader per box, with labels shuffled (`results/grading/`). Every run reused `components/ui` and tokens. The partials were a button nested in a link (B1 Header r1) and empty-state copy written early (B2 Header r1). Both of B2's List empty states "look like an unfilled wireframe box".
- All runs met the box targets: first content within 30 s in 10 of 12 runs (B1 Header r2 40.4 s, B2 Header r1 31.7 s), and done within 3 min in all.
- The stale-until-reload runs are not slow code. Every one of their final diffs, applied as a single write, shows in 0.17–0.43 s. The cause is in *Anomalies*.

## E7: no-model write-back (spike)

Built in the `e7` worktree (`results/e7/e7-spike.patch`): `data-src` now carries the column, `POST /design-kit/edit` parses the file with `@babel/parser` and falls back to a stub string, and `POST /design-kit/token` edits a token. Corpus: 40 visible text elements on the 001 route (`results/e7/e7-corpus.json`; the screen has only 4 visible literal-text elements).

| Where the text lives | n | Correct | Refused | Wrong |
|---|---|---|---|---|
| Literal JSX text at the stamp | 3 | 3 | 0 | 0 |
| A stub string (once) | 14 | 14 | 0 | 0 |
| A stub string repeated across states | 9 | 0 | 9 | 0 |
| Prop into a shared component (`Button`, `Badge`) | 5 | 0 | 5 | 0 |
| A TS string constant | 3 | 0 | 3 | 0 |
| Computed (`D${n}`, initials) | 5 | 0 | 5 | 0 |
| Markdown fragment of a stub string | 1 | 0 | 1 | 0 |
| **Tokens** | 10 | 9 | 1 (a token that doesn't exist) | 0 |

Median to visible: 206 ms for text (p90 236 ms) and 38–103 ms for tokens. Refusals are the safe failure, but they leave 23 of 40 texts to the agent. The next route to add is "prop text at the call site": the stamp's owner passes literal JSX children, as with `<Button>Send</Button>` in `composer.tsx`.

## Lane routing

What the feature chat should do for each kind of change:

| Change | Path | Median to visible | Source |
|---|---|---|---|
| Literal or stub text, from the overlay | No-model `/design-kit/edit` | 0.21 s | Measured (E7 spike) |
| Token, from the overlay | No-model `/design-kit/token` | 0.04–0.1 s | Measured (E7 spike) |
| Other text (props, constants) | Warm main agent, Opus low + contract + hook | ~2.7 s (S1) | Measured (E5-KH) |
| Small edit (S) | Warm main agent, Opus low + contract + hook | 2.8 s | Measured (E5-KH) |
| Medium edit (M) | Same | 6.1 s | Measured (E5-KH) |
| Stub data edit | Same, with the E3b stub refresh | 4.0 s (S5) | Measured (E5-KH) |
| New box | Warm main agent at medium, with the error-boundary reset (below) | first content ~15 s, complete ~25–40 s | Measured first content; complete estimated (needed the reset in 3/4 runs) |
| New box, the most reliable today | Cold `frontend-builder`, plain brief (B1) | 23.9 s complete | Measured |
| States pass | Builder or warm main agent at medium | ~30–60 s | Estimated (not measured) |

## What to change

These are recommendations only; nothing here was applied to main.

- **`feature-chat`:** let the main agent make S and M edits itself, with no builder (H7, E4: 3.7 s vs 26.5 s). Add the edit contract to its instructions (H9). Keep builders for new boxes, or let the warm main agent fill boxes at medium (E6: M2 reached first content soonest, with the same decisions and craft). Drop the "small adjustments go to the tweak panel" step for agent-made changes: an outside write to `tweaks.json` never shows (F6).
- **`frontend-builder.md`:** don't add the "visible steps" instruction (H10 failed: first content no earlier, more stale pages, and weaker empty states).
- **Design kit:**
  1. Ship E3b, the stub refresh (F5 → F5b).
  2. Reset `(app)/error.tsx` (or any route error boundary) on the next successful hot update in design mode, for example by keying it on a dev build counter. This is the cause of every stale run (*Anomalies*).
  3. Move the overlay launcher, or make it ignore pointer events outside its button: at 1440×900 it covers the composer's Send button.
  4. Add E7's routes and the column in `data-src`, and keep the refuse-don't-guess rule.
- **`cdv` alias:** change `--effort xhigh` to `--effort low` for the frontend stage's edit loop (E4: Opus low is fastest and passed every edit). Keep a higher effort for grilling and planning; this run measured edits only.
- **What not to change:** keep picks in the composer (worth ~0 s here, but harmless and likely useful in a bigger context). Don't move the edit loop to Haiku: it is cheapest, but its medium-edit median is 2.7× Ml's and its M1 run needed a reload.

## Anomalies

- **Stale page after a broken intermediate write (cause found).** When an agent writes a component that uses something it hasn't imported yet, the render throws. `(app)/error.tsx` then shows "This page didn't load … Try again", and that boundary stays in error after the code is fixed, until a reload or a click on "Try again". Reproduced on the E6 base; missing imports, syntax errors and quick double writes all recover by themselves. This explains the needed-reload runs: E4 B-M1-r2 and H-M1-r2, and E6 M2 Header r1/r2, B2 Header r2, B2 List r1/r2 and M2 List r2.
- **Predicate fixes, each validated before reuse and logged:**
  - E3 F4 and E7 colour tokens: the build turns oklch into lab, so colours are now compared in sRGB.
  - M3: hover can't reach Send because the overlay covers it, and Base UI opens tooltips on keyboard focus only. The check now hides the overlay, then tries hover, then keyboard focus. Seven runs were regraded offline, all as passes, and their time to visible is estimated from the write (b1 and b2's M3, E5-K and E5-KH M3 r1).
  - M1: a screen-reader-only ", 8 logged" suffix was rejected; Sl-M1-r2 passes on regrade, with its time unknown.
  - E7 items 7 and 30: a double space in the new string; rerun correct.
- **Usage limit:** a 429 ("5-hour limit") hit at 17:05 UTC in E5 batch 2. Its partial data is in `results/aborted-e5b2-ratelimit` and the batch reran after the 18:20 reset. An earlier E5 batch 2 start was aborted on purpose to fix the M3 check (`results/aborted-e5b2`).
- No timeouts, no contamination of the main checkout, and every transcript showed the arm's effort (Haiku with no `--effort` shows medium).
- Agents mostly edit through Bash, so read and write counts are classified from each command (`analyse.py`'s `kind_of`).
- Small overlaps: an offline regrade's dev server ran during the first ~2 min of E4 batch 3, and a predicate check ran during E5 batch 2's priming.

## Cost and time

- **API-price equivalent of the runs: $27.15** at `cost.py`'s rates. That splits into E4 $14.59, E5 $9.30 and E6 $3.26, and includes 24 priming turns ($12.11). The two graders and the executor's own tokens were not metered.
- **Wall clock:** 15:58–19:00 UTC, including the 76-minute usage-limit pause, so about 1 h 45 min of running.

## Next experiment

- New boxes with the error-boundary reset in place: rerun E6's M2 and B1 to get real "complete" times, and add the states pass.
- The contract + hook lane on a cold or long chat: a primed agent in a real 1–2 hour chat, so the pick's worth and cache behaviour show up.
- E7's prop-text route (`<Button>Send</Button>` at the owner's call site), measured on the same corpus.
- A hook that also sees Bash writes (a file watcher instead of PostToolUse), compared with KH.
