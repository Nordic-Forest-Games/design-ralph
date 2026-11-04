---
user-invocable: true
name: ralph-loop-retro
description: Measure the Ralph loop and turn the numbers into one change that makes it better. Snapshots the loop's shared flow logs into a ledger, scores the improvements already in flight against their checks, names the one bottleneck the data points at, and proposes a fix catalogued with a check the next retro can test. Use when the user says "ralph-loop-retro", "ralph retro", "how's the loop doing", "why is the loop slow", "loop stats", or after a batch of loop runs. Do NOT use for qualitative friction in interactive sessions (workflow-retro), for quick mid-session notes (quick-workflow-retro), or to write issues (prd-to-slices).
---

# ralph-loop-retro: measure the loop, then improve one thing

The loop runs unattended, so its cost is invisible until measured. Every loop pushes an event log to `bootstrap/logs/flow-<loop id>.jsonl` on main: what the picker did, how each iteration ended, every subagent, every done or blocked slice, and the agents' own notes. `bootstrap/ralph_flow.py` turns those logs into numbers. **The script counts; you read, judge and propose.** A model tallying JSON lines by eye gets it wrong without noticing, and at this volume the honest figures are counts and percentiles, not trends.

The catalogue (`AI-Info/workflow-retrospectives/ralph-loop-catalogue.json`) is what makes this a loop instead of a ritual: every change goes in with a check that names a ledger metric, a direction and a target, and the next retro marks it `worked` or `no-effect` from the numbers.

## 1. Numbers first, then score what's in flight

Run, in order, and quote the output instead of recounting:

1. `python3 bootstrap/ralph_flow.py --verify`. Malformed lines mean a log was damaged; repair it from main's git history before trusting anything else.
2. `python3 bootstrap/ralph_flow.py --snapshot --with-gh`. Appends this run's row to `ralph-flow-ledger.jsonl` and prints the metrics, the agents' notes, the blocked reasons and a per-issue table. Drop `--with-gh` if GitHub is unreachable, and say so.
3. `python3 bootstrap/ralph_flow.py --stats`. This run next to the last one.

Then, for each catalogue entry with `status: open`, apply its own `check` to the numbers and set it to `worked`, `no-effect`, or leave it `open` with the reason (`evaluated` field, dated). A metric that moved over a handful of iterations isn't evidence yet; say so instead of banking a win. **Report this before anything else:** a loop that never visibly pays out stops being run.

## 2. Read the qualitative signal

- The agents' notes: lessons the loop itself logged.
- The blocked reasons: each one is an issue the authoring skills could have prevented.
- For issues with many iterations or cap fires in the per-issue table: their archived plan comment on GitHub (`gh issue view <N> --json comments`). Unticked steps are what never landed; the notes section says what tripped the agent.

## 3. Name the ONE bottleneck

Read the numbers against this table and name the single constraint before proposing anything. A fix aimed at the wrong one moves nothing.

| If the data shows | The bottleneck is | Where the fix lives |
|---|---|---|
| `cap_fire_rate` above 0.2, or `subagents_killed` above 0 | sessions reach no safe seam | `bootstrap/ralph-loop.sh` deadlines; step size in `ralph-tdd` |
| `iters_per_issue_p50` above 2 with mostly seam kills | slices are too big for one iteration | the size rule in `prd-to-slices` |
| `blocked_rate` above 0.1, or notes about unclear issues | issues don't carry what the loop needs | `feature-chat`, `grill-me`, `prd-to-slices` (Decision Log, Prior art) |
| `gate_pass_rate` below 0.9 | agents reach done on red, or tests are flaky | `ralph-tdd` build step, or the flaky test |
| `elapsed_p50` high with few subagents and no cap fires | iterations are slow inside | `ralph-tdd` planning and e2e steps |
| `waits` high, or `queue_h_p50` most of `cycle_h_p50` | the queue, not the loop: too few parallel slices | authoring: wider dependency fans in `prd-to-slices` |

## 4. Agree the problem, then stop

Present the bottleneck with its numbers and the metric that crossed. Ask which to work on. Don't research or propose a fix yet: research goes wherever it's pointed, and a fix floated now anchors you both on the first plausible cause.

## 5. Ground it, then propose

Read the code or skill the change would touch and say where it lands and what it collides with. Loop changes have coupled files (picker and the authoring skills' title formats, the hooks and `settings.json`, the done script and the commit format): name each one the change touches.

Propose exact edits, not descriptions. Prefer a subtraction (a step removed, a judgment replaced by a script) over a new rule: every added line spends instruction budget. Each proposal declares its kind and check:

| Kind | Hypothesis | Check |
|---|---|---|
| `retune` | a deadline or size is wrong | the named metric passes its target, e.g. `cap_fire_rate` below 0.1 |
| `eliminate` | a cost shouldn't be paid at all | that metric drops toward zero |
| `automate` | a model step can be a script | the script exists and its metric improves |
| `shape` | the issues starve or serialise the loops | `waits` or `queue_h_p50` falls |

On approval: apply it, commit, and append an entry to the catalogue with `id`, `metric`, `kind`, `hypothesis`, `check`, `change`, `files`, `date`, `status: open`. Commit the ledger row with it.

## Hard rules

- **The script counts.** Every number you report comes from `ralph_flow.py` output.
- **One bottleneck end to end per session.** Half worked findings are how a retro becomes theatre.
- **Append, never rewrite.** Ledger rows and catalogue entries are immutable; supersede an entry with a new dated one. Rewriting a tracker erodes the history the checks are judged against.
- **Every change carries a check tied to a ledger metric**, so the next retro can tell whether it worked.
