# Front-end speed-up research

Why the feature chat for `001-feature-chat-screen` took 102.5 min (151.5 with a reset first attempt), what Lovable and other builders do to show UI near-instantly, and two proposals to get the chat's frontend to about 20 min and the user's whole wait to about 25 min. A second pass (`10`–`16`) answers how DesignRalph reaches Lovable's front-end experience with the Ralph loop as its backend: by cutting the model turns each edit costs, not by changing the stack or forking an open-source builder, in four stages that are nearly all free on a subscription. It also corrects the first pass where marked "corrected Nov 4, 2026". `01`–`09` hold feature 001's baseline timings. `experiments/` holds measured after-numbers: experiment 1 replayed 001's three boxes 27 times and found that builders at `medium` cut builder time by 70–80%, that brief style adds seconds, and that the boxes can be built in parallel. Analysis only, Nov 4, 2026: nothing in the repo was changed.

Start with `00-synthesis.md`, then `10-lovable-parity.md`.

Experiments 3 (Nov 4, 2026) found that a warm main agent editing directly shows a small fix in 3.7 s, while routing it through a Pi + Luna quick-fix lane takes 12.5 s.

Experiments 4 (Nov 5, 2026) found that a warm Sonnet `low` design-chat editor sketches an open request in 5.8 s with nothing built uninvited, and that its explicit/open sort never builds an open request in full.

## Files

| File | Holds |
| --- | --- |
| `00-synthesis.md` | The answer: the Lovable-parity update, where the time went, root causes, what others do, both proposals in short, open questions |
| `01-findings.md` | All measured numbers in one place: phase buckets, builders, questions, research highlights |
| `02-time-timeline.md` | The main session's timeline: phase × bucket table, 15 longest gaps, slowest generation steps, time to first visible change |
| `03-subagents.md` | Per-subagent table (time, tokens, thinking, reads, checks) and the top waste patterns, incl. the `xhigh` effort finding |
| `04-decisions-and-questions.md` | Taxonomy of D1–D115, question-round statistics, where the user deviated, what a decision profile could skip, rewritten decisions |
| `05-research-lovable.md` | gpt-engineer → Lovable: Visual Edits, main-agent-only writes, OJ, caching, fast apply; the 5 most applicable |
| `06-research-other-builders.md` | bolt, v0, Claude Design, Dyad, Replit, Cursor, e2b, Sandpack, fast-apply models: mechanism × latency table |
| `07-research-claude-code-levers.md` | Claude Code levers ranked by seconds saved: direct edits, fast mode, effort, warm builders, context packs, async hooks |
| `08-proposal-instant-chat.md` | Proposal 1: an instant frontend lane, 12 levers with savings, risk and build size; the `xhigh` root cause and how to verify it |
| `09-proposal-delegate-backend.md` | Proposal 2: moving design-test drafting, the backend grill, PRD, slices and issues out of the user's wait |
| `10-lovable-parity.md` | The Lovable-parity report: effort status, gptengineer.js vs gpt-engineer, stack options, open-source builders, levers, no-model edits, the backend seam, cost, the four stages |
| `11-research-lovable-lineage.md` | Notes: gpt-engineer, gptengineer.js and lovable.js, `lovable-tagger`, Lovable's template and prompts, its current architecture, what to copy |
| `12-research-visual-editing.md` | Notes: DOM-to-source mapping, no-model write-back for text, CSS Modules and tokens, browser bridges, variants, the HMR path, a tool catalogue |
| `13-research-speed-and-cost.md` | Notes: the effort verdict, Claude Code levers, model speeds, fast apply, subscription terms, cost per feature by lane |
| `14-research-open-source-builders.md` | Notes: 12 open-source builders checked on GitHub, how each works, fork vs borrow, which engine paths the terms allow |
| `15-research-backend-handoff.md` | Notes: how other builders keep the backend correct, the Ralph loop vs the state of the art, the contract pack at the lock |
| `16-research-opinionated-stack.md` | Notes: what being opinionated bought Lovable, Tailwind vs CSS Modules evidence, options A–D, the spike to settle it |
| `experiments/experiment-1-effort-fix-dominates.md` | Experiment 1, measured: 001's boxes rebuilt at `medium` with the original brief, quoted decisions and a full context pack, three boxes in parallel, and Opus. Verdicts H1–H5, blind grades, a whole-feature estimate |
| `experiments/experiments-2-main-agent-edits-in-3s.md` | Experiment 2, measured: a warm Opus `low` main agent with an edit contract and async check hook puts small edits on screen in 2.8 s (today's builder path: 26.5 s); the floor, new boxes, no-model write-back, and what to change |
| `experiments/experiments-3-direct-edits-win.md` | Experiments 3: a Pi + GPT-6 Luna quick-fix lane (startup, context handed in, resolvers, turn shape, thinking level) against the warm main agent editing directly |
| `experiments/experiments-4-sonnet-sketches-in-6s.md` | Experiments 4, measured: sketch-first with a warm design-chat editor (Opus `low`, Sonnet `low`, Luna via Pi), the explicit/open sort, ghosts, background polish per box, the design log, layout primitives and the design-kit floor; verdicts H18–H25 and the design verdict table |
| `data/` | The analysis scripts (`*.py`) and their raw output (`*.txt`, `*.json`) the numbers come from; `usage.py` and `cost.py` give `13`'s token and cost figures |

## Sources

- Main transcript: `~/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/734477d4-7d9d-4ea0-b297-17be48b9e665.jsonl`; subagents in the folder of the same name, `subagents/`.
- The feature's records: `packages/ui/docs/features/001-feature-chat-screen/` (decisions, tests, PRD, slices); commit `1bd16b1`.
- The process measured: `packages/skills/feature-chat/`, `grill-me/`, `prd-to-slices/`, `agents/frontend-builder.md`.
- Lovable-parity research: the report `TEMPFILES/research/reports/Lovable parity with Ralph backend.md` (copied as `10`) and its notes in `TEMPFILES/research/research_notes/Lovable parity with Ralph backend/` (copied as `11`–`16`).
- The effort check: session `34faf7d5`'s subagent transcripts (the probe builder), the container's PID 1 environment, `docker_setup/setup-shell.sh`, `.pi/settings.json`, `bootstrap/ralph-loop.sh` and `/home/app/.claude/settings.json`.
- Web sources are linked inline in `05`–`07` and `10`–`16`.
- Experiments 4: the plan `experiments/experiments-4.md`; all data (inputs, scripts, per-run results, blind grades and keys, base-commit patches, `LOG.md`) in `reference-projects/exp4/`, moved from `TEMPFILES/experiments/exp4/`; its `README.md` maps the folder.
- Experiment 1: the plan `AI-Info/research/front-end-speed-up/experiments/experiments-1.md`; pinned commits `refs/experiments/001/*`; frozen inputs, scripts, per-run transcripts, diffs, checks, screenshots, grades and `LOG.md` in `reference-projects/exp1/`; builder transcripts of session `d13cdc21` in `~/.claude/projects/-Users-ca-ai-Desktop-Projects-41-DesignRalph-Code0/d13cdc21-2c20-4ecf-814a-3f88c2699c5c/subagents/`.

## Keeping this README current

Update this README in the same change as any file in this folder:

- **Adding a file:** give it the next number (`17-…`), add a row to the Files table saying what it holds, and add its sources under Sources if they are new.
- **Changing a file's conclusions:** update the summary paragraph at the top and `00-synthesis.md` if the headline numbers, root causes or recommendations moved.
- **Deleting or renaming a file:** remove or rename its row; fix references to it in the other files (`grep -n "<old name>" *.md`).
- **New measurements** (e.g. after the proposals are tried): add them as a new numbered file rather than overwriting the baseline, and say in the summary which numbers are baseline and which are after.
- Keep the table one line per file, and the date in the summary paragraph at the top set to the last substantive change.
