# Decisions and question rounds

Source: `packages/ui/docs/features/001-feature-chat-screen/decisions.md` (D1–D115) and every `AskUserQuestion` in session `734477d4`. Raw extraction in `data/` (`ask.json`, `rows.json`, `answers.txt`, `timeline.txt`).

The session ran 102.5 min from `/feature-chat` to push (03:06:27–04:48:57). About 39 of its 55 questions could have been skipped.

## Taxonomy of D1–D115

"User" means not marked `_(agent)_`; two of them (D6, D105) have no matching question in the transcript. Stages: F frontend, T tests, B backend grill, P PRD.

| Category | Total | User | Agent | Stage | IDs |
|---|---|---|---|---|---|
| Layout/structure | 12 | 6 | 6 | F12 | D1,2,6–11,14,15,21,47 |
| Visual look | 20 | 8 | 12 | F20 | D16–18,24,25,30,32–35,39,41–46,50,61,68 |
| Copy | 3 | 1 | 2 | F3 | D36,73,82 |
| States | 14 | 7 | 7 | F13 B1 | D51,56,57,63,66,67,69–72,77,78,81,94 |
| Mobile | 2 | 2 | 0 | F2 | D55,74 |
| Interaction | 13 | 6 | 7 | F13 | D19,23,26,27,29,31,52,54,60,62,64,65,80 |
| Data contracts | 8 | 0 | 8 | F6 B2 | D37,38,48,58,59,76,107,108 |
| Backend architecture | 12 | 9 | 3 | B10 P2 | D85–90,95–98,109,114 |
| Backend rules/limits | 8 | 2 | 6 | B8 | D91,92,99–101,103,104,106 |
| Access | 2 | 1 | 1 | F1 B1 | D49,93 |
| Tooling/infra | 12 | 5 | 7 | F7 B1 P4 | D20,22,40,53,75,79,83,102,110–113 |
| Scope rejections | 7 | 7 | 0 | F6 B1 | D3–5,12,13,28,105 |
| Design-test choice | 1 | 1 | 0 | T1 | D84 |
| Slicing | 1 | 0 | 1 | P1 | D115 |
| **Total** | **115** | **55** | **60** | F83 T1 B24 P7 | |

## Question rounds

- 27 rounds, 55 questions, about 2 per round.
- User answering time 32.9 min, 32% of the session (22.9 without the slices OK).
- Per round: median 43 s, mean 73 s, min 8 s, max 602 s ("OK the slice breakdown?").
- 46 questions had a recommended option: taken 39 times (85%), another listed option 4 times (9%), free text 3 times (7%).
- 9 had no recommendation: four gates (structure set, UI set, lock tests, slices OK) and five choices.
- By stage: frontend 18 rounds, 35 questions, 13.0 min; backend 5 rounds, 14 questions, 7.7 min; tests 2 rounds, 2 questions, 1.4 min; PRD 2 rounds, 4 questions, 10.8 min.

## Where the user deviated (the questions that mattered)

1. Route: recommended `/projects/[p]/features/[f]`, chose `/p/[p]/[f]` (D1).
2. Records placement: recommended a chat tab, wrote "tabs over the preview pane" (D14).
3. Creation actions: answered "both, frontend stubs only", then 97 s later "skip it completely" (D7, D12, D13).
4. Badge: recommended "Not yet", chose to move it to the shared components (D40).
5. Mobile label: recommended "Chat | Feature", chose "Chat | App" (D74).
6. Idle stop: recommended 30 min, chose 10 min (D91).
7. Message limits: recommended 20,000 characters and 20 picks, wrote 10,000 and 10 (D92).
8. Access: wrote "just the signed in user. but not sure we are to add this now?", which needed a second question and overturned D49 (D93).

Also telling: the user picked 1 of 4 proposed boxes (D2–D5) and 2 of 4 proposed design tests (D84). "Is the structure set?" got a pasted box label instead of an answer.

## Seeing the UI vs the backend spec

- **Frontend: 63.8 min, D1–D83 (72%).** 69 of the 83 are things the user sees; 14 are not (6 data contracts, 7 tooling, 1 access). Wireframe up about 4 min in; first filled box at 17 min.
- **After the frontend: 38.7 min, D84–D115.** Backend grill 16.4 min; PRD and slicing 19.0 min (10.0 of it the slices-OK wait, about 1.5 the create-slices fix); finish 3.3 min. Four backend answers changed the UI (D92, D94, D106, D108) and needed two more builder runs.

## What defaults or a decision profile could have answered

- 36 accepted recommendations (excluding three that set plan- or package-level direction: pick wiring, runtime, where the MySQL foundation lives).
- Bubble or flat: only asked because the bake used the wrong value.
- Lock the tests: repeats the test choice.
- Slices OK: a profile could approve it.

That is 39 of 55 questions (71%): 13 of 27 rounds removed, about 24 min of answering (about 14 min without the slices OK). Since the user accepted every one of these 39, defaulting them would have needed no corrections. The 16 left to ask: the 8 deviations, the box choice, structure set, records display, UI set, design-test choice, pick wiring, runtime, MySQL location.

## Rewritten decisions

22 entries rewritten 24 times (D7 and D90 twice); 12 were the agent's own calls.

- Scope reversed mid-question (4): D7, D11, D12, D13.
- Later state and copy questions broke earlier calls (8): D37, D58, D59, D69, D42, D65, D52, D64.
- User overruled the agent (3): D70, D74, D36.
- Bake used the wrong value (1): D68.
- Backend answers reached back into the frontend (5): D49 by D93; D54 and D62 (preview on its own port is cross-origin); D102; D7 again (a hard-coded redirect would 404 with real data).
- The PRD's prior-art check found port clashes (3): D90 moved 4000 → 5000 → 5100 (design-test server, kit browser checks on 4200, macOS AirPlay on 5000); D98's data path changed.
