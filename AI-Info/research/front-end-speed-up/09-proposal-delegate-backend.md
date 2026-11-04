# Proposal: the chat does the frontend, the backend paperwork goes to the background

Measured on 001: 102.5 min. Frontend 63.8 min. After it, 38.7 min: tests 2.6, backend grill 15.5, PRD + checks + slices 17.3 (10.0 of it waiting on "Slices OK?"), the create-slices fix 1.8, finish 2.7.

## 1. What leaves the chat

| Stage today | Min | Goes to | Off the wait |
| --- | --- | --- | --- |
| Design tests | 2.6 | Stays. Drafted during the bake, confirmed in one round | ~1.2 |
| Backend grill | 15.5 | 4 UI-visible questions go into 1c. 4 direction questions go in one round at the lock. 16 go to a background agent. The "UI from backend answers" builder folds into the 1c builders | ~12 (net of ~3.5 added back) |
| PRD, prior-art checks, slices, OK wait | 17.3 + 1.8 | Background agent, after the push | 19.1 |
| Issues, labels | ~0.7 | Background agent | 0.7 |
| Squash, gate, push | ~2 | The chat, after the user is released | ~2 |

About 35 min off the wait. A later short chat happens only when the inbox holds something.

## 2. Backend grill: the user or the profile

**Rule:** the user decides direction: runtime, storage and kept data, who may see what, and everything the UI shows (copy, limits, states). The agent decides the rest, citing the plan or an earlier feature where one settles it, and logs it as `_(agent, <profile>)_`. The profile (R14) supplies the recommendations. It never decides the first two classes.

| Class | 001 decisions | Asked where |
| --- | --- | --- |
| UI-visible (user) | D91 idle stop, D92 limits, D94 404, D108 what `/` shows | Frontend 1c, as states with copy |
| Backend direction (user) | D85 runtime, D86 transcript storage, D90 preview routing (an open decision in the plan), D93 access | One batched round at the lock, recommended answers preselected |
| Profile or plan-settled (agent) | D87, D95 (plan's data model), D88, D89 (follows D78), D96–D104, D105 (plan's phase split), D106, D107 | Background agent |

8 user, 16 agent; 001 asked the user 13 times.

**Reaching the user without blocking:**
- **Batched at the lock:** one round of 4 with "Accept all recommended", about 30–90 s at an 85% take rate.
- **Inbox:** costs no wait. Slices that cite an open decision stay unlabelled, and the rest start. Until Phase 4 builds the inbox, the questions are posted in the same chat.
- **Blocked-slice path:** costs an iteration and a parked branch, and the answer arrives hours late. Keep it for the unforeseen.

**Proposed:** the batched round, with a "Later" option that routes a question to the inbox or the chat. Direction questions the background agent finds go the same way and hold their slices; 001's D109–D111 (MySQL driver, server, location) are examples. The plan's "no question stays open at the finish" becomes "no slice is labelled ready while a decision it cites is open".

## 3. Design tests: keep them in the chat

They take 2.6 min, and they are the only part of the loop's spec the user writes. If an agent drafts them and the user confirms in one click, an 85% accept rate makes them the agent's tests in all but name, which R11 guards against. The rule holds: the chat drafts, the user confirms, the RED writer converts, another agent implements.

Two changes:
- **Draft them during the bake,** so only the ~1-min confirmation is left.
- **Write them without naming the mechanism:** "the agent is set to answer 'Hello' with…", not "the scripted test engine" (D102). A later backend decision then can't change a locked test, and `tests.md` lands, hashed, in commit 1.

## 4. The minimum spec at the lock, and the finish

Before the user leaves, the chat locks:
1. The user's sentence and the user's scope cuts (D7).
2. Every UI decision, including the states the backend causes: not found, empty, over a limit, signed out, failed, idle or restarting. Each has exact copy.
3. Every number the UI shows.
4. Every stub: a `STUB:` note with "Real: …", a typed signature, its JSON, and each error it can return with that error's copy.
5. Every runtime fact the frontend code depends on: origin, URL, env var (D90 for D54).
6. The confirmed tests.
7. The direction answers, or "Later".

**Pre-grill subagent, during 1c:** it drafts the stub-by-stub answers with the profile and returns only the class 1–2 questions and any answer that touches frontend code. Its draft seeds the background agent.

**Finish:**
- **Commit 1, by the chat:** squash from `Start` into `feat(<slug>): <title>`, holding the UI, `stubs/`, the decisions so far, `tests.md` and `design.md`. Then rebase, gate and push. Stop the preview first, since 001 lost 0.7 min to a port clash. The user is free at the lock click.
- **Commit 2, by the background agent:** `docs(<slug>): backend decisions, PRD and slices`. It holds the backend decisions (numbering continues), `prd.md`, `slices.toml` and `slices.created.json`. The agent creates the issues, gates and pushes, labels ready the slices with no open decision, and posts a digest to the chat: its decisions and the slice table, each one overrulable.

## 5. Risks

| Risk | Mitigation |
| --- | --- |
| The loop has nobody to ask | The background agent walks all seven grill branches for every stub, and a lint refuses `agent-ready` when a branch is missing. ralph-tdd's block rule stays |
| Backend answers change the UI (5 of 24: D92, D94, D106, D108, cross-origin picks) | UI-visible states move into 1c, and the pre-grill flags reach-backs before the lock. If one slips through, the background agent never edits UI: it posts the reach-back, and the chat reopens design as another commit |
| Stub contracts frozen too early | The contract is only what the UI reads. A slice may add fields and change internals. Changing a field the UI reads blocks the slice. Before slicing, the background agent posts any mismatch between the types and its decisions as a question |
| Agent decisions nobody reviews | The digest offers an overrule. Before the claim, an overrule rewrites the entry; after it, the overrule becomes a new slice. The retro tracks the overrule rate per profile |
| The background agent fails | The status view shows a `paperwork` stage, and the run is retried. The frontend is already on main with its stubs (R13) |
| The working tree is reopened too soon | A chat on that slug waits until commit 2 lands |

## 6. The new flow

| # | Stage | Who | User min (001-like) |
| --- | --- | --- | --- |
| 0 | Setup | user + chat | 0.9 |
| 1 | Frontend 1a–1c and the bake, with the pre-grill subagent running during 1c | user + chat + builders | ~65 (62.9 + ~2) |
| 2 | Lock: the tests and the direction batch | user + chat | ~2.5 |
| 3 | Squash, gate, push | chat | 0 |
| 4 | Backend decisions, PRD, prior art, slices, issues, commit 2, labels | background agent | 0 (~15 wall) |
| 5 | Build | loop | 0 |
| 6 | "Later" questions, blocked questions, overrules | user, any time | ~2–5 |

**Expected:** about 68 min until the user is released, against 102.5 measured, a third less. Slices queue about 15 min after the push.

**Changes this implies (not made):**
- `feature-chat`: stages 2–4.
- `prd-to-slices` step 4: the user's OK no longer blocks.
- `grill-me`: the profile rule.
- The plan: its line "nothing deferred", and the stage table.
