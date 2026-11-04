# Subagents: where the builders' time went

Source: the 12 subagent transcripts of session `734477d4` (`subagents/agent-*.jsonl`). Scripts and raw output in `data/` (`final_table.txt`, `full_output.txt`, `rows.json`, `thinking_output.txt`, `main_idle_output.txt`, `decisions_reads.txt`, `checks_detail.txt`, `fixloops_output.txt`, `writes_output.txt`, `seq_<id>.txt`).

12 subagents: 3 Explore, 9 frontend-builder. Builders ran on sonnet-5-5, Explore on opus-5-5, **every API request at effort `xhigh`**. The main reason for the wait is the builders' long thinking at maximum effort, not reading files or running checks.

## Per subagent (minutes, UTC)

"Explore" is everything before the first source edit, with its thinking in brackets; Write, Checks and Think count only after that edit. Tools: Rd = Read tool, Br/Bw/Bc = Bash read/write/check, W/E = Write/Edit tool.

| id | Type | Did | Time | Wall | In / Out (thinking) | Tools | Explore (think) | Write | Checks | Think | Other |
|---|---|---|---|---|---|---|---|---|---|---|---|
| a24b86 | Explore | Map UI tokens and components | 03:06–03:08 | 1.2 | 0.35M / 8k | Rd13 Br11 | 1.2 (0.2) | – | – | – | – |
| afa2e4 | builder | Build preview tabs, records pane | 03:17–03:23 | 6.1 | 2.14M / 50k (30k) | Br17 Bw8 Rd3 Bc3 | 3.5 (3.1) | 1.1 | 0.05 | 1.1 | 0.4 |
| a81cd4 | builder | Build transcript with question cards | 03:24–03:31 | 6.9 | 2.36M / 59k (35k) | Bw12 Br11 W/E2 Bc2 | 4.4 (4.1) | 1.5 | 0.12 | 0.7 | 0.2 |
| ad9123 | builder | Composer, chips, plus queued fixes | 03:35–03:45 | 10.9 | 7.33M / 86k (51k) | Bw24 Br22 Bc5 W/E1 | 4.9 (4.5) | 2.1 | 0.57 | 2.9 | 0.4 |
| a89a74 | builder | Pane states plus mobile layout | 03:47–03:54 | 7.2 | 2.59M / 56k (34k) | Br19 Bw6 Bc4 Rd3 | 4.4 (4.0) | 1.0 | 0.64 | 0.7 | 0.5 |
| a723dc | builder | Transcript states, two pane fixes | 03:56–04:02 | 6.5 | 3.38M / 53k (31k) | Br14 Bw14 Bc3 | 4.0 (3.7) | 1.2 | 0.12 | 0.7 | 0.5 |
| a40c14 | builder | Composer states plus follow-ups | 04:02–04:07 | 4.6 | 2.08M / 40k (22k) | Br16 Bw7 Bc2 Rd1 | 2.9 (2.5) | 0.8 | 0.04 | 0.5 | 0.3 |
| ad95d2 | builder | Bake four tweak values in | 04:08 | 0.6 | 0.42M / 5k (1k) | Br6 Rd1 Bw1 W/E1 Bc1 | 0.3 (0.1) | 0.1 | 0.01 | 0.1 | 0.0 |
| a60ee8 | builder | Limits, 404, session, kit origin | 04:20–04:26 | 6.1 | 3.81M / 48k (26k) | Bw16 Br15 Rd3 Bc3 | 2.8 (2.5) | 1.2 | 0.38 | 1.3 | 0.3 |
| a976c2 | builder | Home redirects to last feature | 04:26–04:27 | 0.8 | 0.39M / 5k (2k) | Br4 Rd3 Bw1 Bc1 | 0.5 (0.4) | 0.1 | 0.02 | 0.0 | 0.1 |
| a1fd94 | Explore | Verify PRD citations: UI, stubs | 04:32–04:33 | 0.9 | 0.20M / 5k | Br10 Rd1 | 0.9 (0.5) | – | – | – | – |
| a244b3 | Explore | Verify PRD citations: kit, plan | 04:32–04:34 | 2.0 | 0.40M / 10k (4k) | Br16 Rd2 | 2.0 (1.2) | – | – | – | – |

## Findings

1. **Total wall time:** 53.6 min (49.6 builders, 4.0 Explore). For 40.8 of those minutes the main agent was idle with no question open; 6.4 it waited on a question to the user; 6.4 it worked. Each of the 7 large builders left the user waiting 4.4–8.8 min.
2. **A builder's first minutes:** the 7 large builders made 10–18 read calls (37–63 file reads, 64k–164k characters) before their first edit. Reading took 2.6 min across all builders; the thinking that followed took 25.1 min.
   - Re-read by most builders: the decision log (8 of 9), `stubs-and-tweaks.md` (8), `design-rules.md`, `stub.ts`, `stubbed.tsx`, `page.tsx` and `get-preview.json` (7 each), `types.ts` (3, plus 3 via a `lib/features/*.ts` glob).
   - The decision log grew from 5.8k to 37.6k characters; 171k characters of it were read in total. Six briefs said "Read the whole decision log first".
   - Files read by 3 or more builders: about 830 kB re-read (roughly 208k tokens).
3. **Checks are cheap:** lint 0.2–0.5 s, typecheck 0.8–1.2 s, vitest ~1.2 s, e2e 3.3–17.8 s (median 5.5), curl 0.1–18.9 s. All check runs: 1.95 min. 6 runs failed (5 real, 1 deliberate break to prove a new e2e test); each fix loop got back to green in 2–17 s, about 42 s in total.
4. **Output:**

| Builder | Lines | Min | Min per UI file |
|---|---|---|---|
| afa2e4 | 886 | 6.1 | 0.29 |
| a81cd4 | 1300 | 6.9 | 0.38 |
| ad9123 | 1552 | 10.9 | 0.39 |
| a89a74 | 811 | 7.2 | 0.34 |
| a723dc | 856 | 6.5 | 0.36 |
| a40c14 | 671 | 4.6 | 0.27 |
| ad95d2 | 63 | 0.6 | 0.07 |
| a60ee8 | 758 | 6.1 | 1.52 |
| a976c2 | 46 | 0.8 | 0.77 |

The worst, a60ee8, changed 4 UI files and spent the rest on 6 design-kit files, 12 lib or stub files and a skill doc. Writing took 9.05 min for 6,955 lines in all.

## Top waste patterns

1. **Thinking at `xhigh`: 33.2 min**, 67% of builder time, 232k thinking tokens at about 119 tokens/s. 13 single thinking blocks of 60 s or more, 11 before the first edit. `packages/skills/agents/frontend-builder.md` line 5 says `effort: medium`, but every request was sent with `xhigh`. Cause (from `08-proposal-instant-chat.md`): the Docker image predated commit `8f11156` and still set `CLAUDE_CODE_EFFORT_LEVEL=xhigh`, which outranks the agent's frontmatter (corrected Nov 4, 2026: the image is now rebuilt and a probe builder ran at `medium`; see `13-research-speed-and-cost.md`).
2. **Every builder starts cold: 27.7 min** before its first edit, 25.1 of it thinking. Briefs pointing at the whole decision log, plus the same rules and components each time, feed it.
3. **One builder at a time with the main agent idle: 40.8 min.**
4. **Long reports: 1.3 min.** 6,953 words of final reports (805–1,009 each for the big builders), which the main agent then reads. The first Explore spent 0.48 of its 1.16 min writing a 1,277-word report.
5. **Doc comments: about 1.0 min.** 739 of 6,955 lines were comments; 81 doc-comment blocks of 4+ lines; 13–24% of lines in the later builders.

Minor: file moves under 0.5 min, but the Badge was moved twice and one move broke a CSS import (one HTTP 500). Stub JSON took 0.6 min.
