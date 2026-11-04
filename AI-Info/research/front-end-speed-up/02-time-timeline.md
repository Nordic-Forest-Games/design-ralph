# Timeline: where the main session's time went

Source: the main transcript of session `734477d4` and the git reflog. Scripts and raw output in `data/` (`buckets.py` → `buckets.txt`, `builders.py` → `builders.txt`, `timeline.txt`, `answers.txt`, `prior_session.txt`, `intervals.json`).

Session: 03:06:27 → 04:48:57, **102.5 min**. An earlier attempt at the same feature, session `959d7e09`, ran 02:17:29–03:05:57 (48.5 min), produced commit `0ae7686` "chat screen in three layouts", and was reset at 03:03:43. From 02:17 to 04:49 is **151.5 min**.

## Phases (minutes)

| Phase | a: user | b: idle on builder | c: main generating | d: main tools | Total |
|---|---|---|---|---|---|
| Setup | 0.3 | 0 | 0.6 | 0 | 0.9 |
| 1a wireframe | 3.3 | 0 | 3.9 | 0.1 | 7.3 |
| 1b box builds | 6.0 | 18.2 | 3.8 | 0 | 28.1 |
| 1c states pass | 10.5 | 11.0 | 2.4 | 0 | 24.0 |
| Bake | 0.2 | 0 | 0.2 | 0 | 0.4 |
| Design tests | 1.4 | 0 | 1.2 | 0 | 2.6 |
| Backend grill | 7.7 | 4.4 | 3.5 | 0 | 15.5 |
| PRD + prior-art checks + slices | 10.8 | 0 | 6.4 | 0 | 17.3 |
| Finish | 0 | 0 | 1.4 | 1.3 | 2.7 |
| Detour: too short in height | 0.5 | 0 | 0.7 | 0 | 1.2 |
| Detour: create-slices.py fix | 0 | 0 | 1.6 | 0.1 | 1.8 |
| Detour: gate vs running preview | 0 | 0 | 0.2 | 0.4 | 0.6 |
| **Total** | **40.8 (40%)** | **33.6 (33%)** | **25.9 (25%)** | **2.2 (2%)** | 102.5 |

## What actually made it slow (second by second)

- **33.6 min**: a builder ran and the main agent sat idle with nothing to ask.
- **28.0 min**: only the user was deciding; nothing else ran.
- **28.1 min**: the main agent worked; 3.2 min of that overlapped a builder.
- **12.8 min**: the user decided while a builder ran, so that time was hidden.

1. **Builders ran one at a time.** 9 builders, never more than 1 at once, 49.6 min of run time. The 6 UI builders ran back to back from 03:17:42 to 04:07:32, 42.1 min of the 53.3-min UI stage. Each box took 4.6–10.9 min; only 2.2 min of all builder time was tool execution, the rest was the model generating. Finished decisions sat in the queue 6.1 min (transcript), 16.2 min (composer) and 15.4 min (composer states). Launching the three boxes together would have finished 16.1 min sooner; the three states builders together, 12.6 min sooner.
2. **Question rounds.** 27 rounds, 55 questions, open 32.9 min in total (median 43 s per round).
3. **Main agent writing.** 25.9 min over 153 steps, median 7 s: reading and verifying 6.2, logging to decisions.md 5.7 (32 steps), composing questions 4.7, direct edits 3.2, prd.md and slices.toml 2.6, builder briefs 2.0. Thinking was 9.8 of the 25.9.
4. **Tools were not the problem.** 116 calls took 2.2 min. Longest: the gate rerun 31 s, the failed gate 26 s, labelling 25 s, creating the issues 17 s.

## Five biggest single time sinks

1. The one-at-a-time builder chain: about 29 min recoverable; 29.2 min of main idle in the UI stage.
2. Waiting for the OK on the slice breakdown: 10.0 min (04:35:36–04:45:38).
3. The composer box: 27.5 min from its first question to the builder's report (16.2 queued + 10.9 building, 8.8 with the main agent idle).
4. The pane-states window: 7.1 min (03:47:49–03:54:58), user and builder both busy.
5. The backend round on access, 404 and database: 4.6 min.

## Time to first visible change

| Milestone | Clock | Elapsed |
|---|---|---|
| Preview up | 03:07:19 | 0.9 min |
| Wireframe returns 200 | 03:10:43 | 4.3 min |
| User pointed at it | 03:11:17 | 4.8 min |
| Reworked wireframe | 03:13:48 | 7.3 min |
| First real box | 03:23:46 | 17.3 min |

Question round → builder report: pane 8.8 min, transcript 13.4, composer 27.5. The states pass ran 32.4 min (03:35:09 → 04:07:32).

## Slowest main generation steps

1. slices.toml: 102 s (11.3k output tokens)
2. prd.md: 52 s
3. Checking the design-test config: 39 s (32 s thinking)
4. Composing the backend question round: 39 s
5. Planning the wireframe: 37 s
6. Reading the kit's API: 29 s
7. Logging D94–D104: 29 s
8. Logging D89–D92: 27 s
9. Applying the prior-art fixes: 27 s
10. Reworking the wireframe: 27 s

## Counts

- User: 5 prompts, 5 messages typed mid-turn, 1 interrupt, 27 rounds of answers.
- Main agent: 142 API responses, 8 turns ended normally, 6 turns started by a builder finishing.
- Tool calls: Bash 98, AskUserQuestion 27, Agent 12 (9 builders, 3 Explore), Skill 2, Write 2, Edit 1, Read 1.

## Longest 15 gaps (minutes)

| # | Min | Span | Waiting on |
|---|---|---|---|
| 1 | 10.0 | 04:35–04:45 | User: OK the slice breakdown |
| 2 | 8.8 | 03:37–03:45 | Composer builder |
| 3 | 7.1 | 03:47–03:54 | User, then their tweak values |
| 4 | 6.5 | 03:56–04:02 | Transcript-states builder |
| 5 | 4.8 | 03:19–03:23 | Pane builder |
| 6 | 4.7 | 03:26–03:31 | Transcript builder |
| 7 | 4.6 | 04:13–04:18 | User: access/404/database round |
| 8 | 4.5 | 04:03–04:07 | Composer-states builder |
| 9 | 4.4 | 04:21–04:26 | "UI from backend answers" builder |
| 10 | 2.0 | 03:24–03:26 | User: HITL reason, test titles, Badge |
| 11 | 1.4 | 03:11–03:12 | User: where the records panel goes |
| 12 | 1.3 | 03:33–03:34 | User: how Alt-click picks reach the composer |
| 13 | 1.2 | 04:33–04:34 | Main agent writing slices.toml |
| 14 | 1.2 | 03:31–03:32 | User: 4-question composer round |
| 15 | 1.1 | 04:08–04:09 | User: which design tests |
