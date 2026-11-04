# Feature chat 001: where the time went (findings from 6 agents)

Session 734477d4: 03:06:27 → 04:48:57 = 102.5 min. An earlier attempt (session 959d7e09, 02:17–03:06, 48.5 min, "chat screen in three layouts", reset) makes 151.5 min total for one feature.

## Main session buckets (min)
| Phase | user | idle on builder | main generating | tools | total |
|---|---|---|---|---|---|
| Setup | 0.3 | 0 | 0.6 | 0 | 0.9 |
| 1a wireframe | 3.3 | 0 | 3.9 | 0.1 | 7.3 |
| 1b boxes | 6.0 | 18.2 | 3.8 | 0 | 28.1 |
| 1c states | 10.5 | 11.0 | 2.4 | 0 | 24.0 |
| Bake | 0.2 | 0 | 0.2 | 0 | 0.4 |
| Design tests | 1.4 | 0 | 1.2 | 0 | 2.6 |
| Backend grill | 7.7 | 4.4 | 3.5 | 0 | 15.5 |
| PRD + checks + slices | 10.8 | 0 | 6.4 | 0 | 17.3 |
| Finish | 0 | 0 | 1.4 | 1.3 | 2.7 |
| Detours | 0.5 | 0 | 2.5 | 0.5 | 3.6 |
| Total | 40.8 | 33.6 | 25.9 | 2.2 | 102.5 |

- Wireframe viewable at 4.3 min; first real box at 17.3 min. Question→builder report: 8.8 / 13.4 / 27.5 min for the three boxes. States pass 32.4 min.
- Frontend stage (D1–D83) 63.8 min; after it (tests, backend grill, PRD, slices, finish) 38.7 min.
- Main generation 25.9 min over 153 steps: decision logging 5.7, composing questions 4.7, reading/verifying 6.2, prd+slices 2.6, briefs 2.0; thinking 9.8 of it. Slowest step: slices.toml 102 s.

## Builders (9 frontend-builder on sonnet-5-5, 3 Explore on opus-5-5)
- 49.6 min builder wall time, strictly one at a time; main idle 40.8 min of it. Running the 3 boxes in parallel would have saved 16.1 min; the 3 states builders 12.6 min.
- **All requests ran at effort `xhigh`**, although `packages/skills/agents/frontend-builder.md` line 5 sets `effort: medium`. Thinking = 33.2 min (67% of builder time), 232k thinking tokens; 13 single thinking blocks ≥ 60 s, 11 before the first edit.
- Cold start: 27.7 min before first edits (25.1 of it thinking). Each large builder read 37–63 files (64–164k chars). Decision log read by 8/9 builders (grew 5.8k → 37.6k chars; 171k chars read). stubs-and-tweaks.md 8/9, design-rules.md 7/9. ~208k tokens of repeated reading.
- Checks are cheap: lint 0.2–0.5 s, typecheck ~1 s, vitest ~1.2 s, e2e 3–18 s; all checks 1.95 min total; 6 failures fixed in 42 s total.
- Writing: 6,955 lines in 9 min. 739 lines were comments. Reports: 6,953 words.

## Questions and decisions
- 115 decisions: 55 user, 60 agent. 83 in frontend, 1 tests, 24 backend grill, 7 PRD.
- 27 AskUserQuestion rounds, 55 questions; user answering time 32.9 min (median 43 s per round; slices OK took 10 min).
- 46 questions had a recommendation: user took it 39 times (85%), other option 4, free text 3.
- Deviations that mattered (8): route `/p/…`; records as tabs over the preview; skip project/feature lists; Badge to shared; "Chat | App"; idle 10 min; limits 10,000/10; access "just signed in, not now?".
- Estimated 39/55 questions (71%) skippable by defaults or a decision profile: ~13 rounds and ~14–24 min of answering.
- 22 entries rewritten 24 times: scope reversal, states pass breaking earlier calls, backend answers reaching back into the frontend (cross-origin picks, 404/redirect), port clashes found by the prior-art check.

## Research: how others get instant views
- Nobody renders faster than a warm `next dev` + Turbopack HMR (bolt HMR "tens of ms", Lovable OJ). The minutes are model time per edit.
- Lovable: Visual Edits (no LLM: `file:line:col` source locations + client-side AST; styles/text written back, HMR); only the main agent writes code, subagents are read-only researchers; relevant files injected into the prompt ("NEVER read files already in useful-context"), parallel tool calls, "write files as fast as possible"; warm sandboxes; prompt caching kept on one provider; line-replace edits; a Vite template with 49 shadcn components preinstalled (TanStack Start since June 1, 2026); Relace fast apply. (corrected Nov 4, 2026: the IDs are source locations, not stored IDs, and the template changed; see `11-research-lovable-lineage.md`)
- v0: composite model (frontier + Quick Edit + AutoFix while streaming), LLM Suspense stream rewrites < 100 ms, deterministic fixers < 250 ms, Design Mode direct edits.
- Replit Lite/Fast mode: 10–60 s vs 3–10+ min for the full agent. Dyad Turbo Edits. Cursor visual editor: DOM changes live, agent writes back. Claude Design: knobs + inline edits.
- bolt: files written to the preview as each action closes during the reply, so the preview updates file by file.
- Claude Code levers: main agent edits small things itself (docs: subagents start cold, separate cache); fast mode (Opus up to 2.5x, set at session start); effort low for edit turns (effort change keeps cache on Opus 5.5; model change does not); warm builder resumed via SendMessage instead of fresh ones; `skills:` frontmatter to preload references, context pack index of components/tokens/stubs, brief only the box's decision IDs, `omitClaudeMd`; `subagentPromptCacheTtl: 1h` for all subagents or `cacheTtl: 1h` per agent (corrected Nov 4, 2026: the global setting exists; see `13-research-speed-and-cost.md`); async PostToolUse hooks for lint/typecheck; Next.js MCP `get_errors`; several small edits so HMR shows progress early.

## Raw files
`data/`: buckets.txt, builders.txt, timeline.txt, answers.txt, ask.json, rows.json, final_table.txt, thinking_output.txt, decisions_reads.txt, checks_detail.txt, seq_<id>.txt.
