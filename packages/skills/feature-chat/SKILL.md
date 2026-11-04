---
name: feature-chat
description: Run one feature from idea to queued backend slices in a single chat. Design the frontend with the user on the real app while background builders build it, lock every decision, write the design test journeys, grill the backend, cut slices, then land everything on main as one commit. Use when the user starts a new feature or screen, says "new feature", "feature chat", "let's design X", or wants to change what an existing feature does. Do NOT use for a one-line UI fix, or to grill a plan that has no UI (grill-me).
---

# Feature chat

One chat per feature. The user and you design the frontend on the real app, every question gets answered, and the chat ends with one commit on main: the finished frontend running on stubs, the design test journeys, the decisions and the PRD. Slices filed as GitHub issues then let a Ralph loop in another clone build the backend. That loop asks nobody and decides nothing, so the decisions and the design tests are its whole spec.

| Path | Holds |
| --- | --- |
| `docs/features/<slug>/decisions.md` | The decision log, written as you go. Its first line is `Start: <sha>` |
| `docs/features/<slug>/design.md` | The handoff, written at the finish |
| `docs/features/<slug>/prd.md`, `slices.toml`, `slices.created.json` | From `prd-to-slices` |
| `stubs/<slug>/` | Stub data, one JSON file per stub |
| `docs/features/<slug>/tests.md` | Design tests: Arrange, Act, Assert in English, with exact values |

Your context has to hold the whole feature, so you talk and `frontend-builder` subagents write the UI code in the background while you keep talking.

## Setup

1. Work on main. Run `git pull --rebase`, so the next step sees every feature that has landed.
2. Agree a slug: three digits, then at least three kebab-case words that name the feature (`003-invoice-line-totals`). The number is one above the highest in `docs/features/`, or `001`, and orders the features; three words keep names distinct once a project has many. A chat in another clone may take the same number before either pushes: the names still differ, so keep yours. If the user means a feature that already has a folder, this reopens it: keep its slug, continue its decision numbering, and new stubs become new slices.
3. Write the current HEAD as `Start: <sha>` on the first line of `docs/features/<slug>/decisions.md`. Nothing is pushed until the finish step, which squashes everything after that commit.
4. Make sure the preview is running (`next dev`, usually http://localhost:3000; the project's CLAUDE.md says how to start it) and give the user the URL.
5. Load `grill-me`: it is how you ask and log, in every stage. Read `references/stubs-and-tweaks.md` now. Builders read `references/design-rules.md` themselves.
6. Have an Explore subagent read the theme tokens, the shared components, and the screens this feature extends or resembles. You need to know which screen it builds on and which components it reuses.

## Stage 1: the frontend

Goal: the target UI built in the real app, with every UI decision locked.

- Start from the user's sentence: "As a <who>, when I <where>, I want <what>, so that <why>". Ask for it if it's missing.
- Grill what the user sees and does: each screen, each action and its result, the five states (empty, loading, error, partial, success), and the copy.
- As soon as the decisions for one piece of UI are locked, start a `frontend-builder` in the background and go on to the next piece. Brief it with the slug, the piece, the decision numbers it implements, the files or routes, and the stubs and tweaks it needs. Point it at `decisions.md` rather than pasting the entries.
- **One builder at a time.** Two builders in one working tree overwrite each other's files. Queue the next piece, and changes the user asks for meanwhile, for the next brief.
- When a builder reports: commit its work (`design(<slug>): <piece>`) so each piece can be undone with a revert, log its craft calls as `_(agent)_` decisions, and tell the user what to look at. Its open questions become your next questions.
- The first screen of a new surface gets three variants that differ in approach, as one `select` tweak. Let the user look before anyone critiques. A single option shown first fixes everyone on it.
- Small adjustments ("bigger", "less space") that a tweak already covers: point the user to the panel instead of starting a builder.
- When the user pastes a `file:line` from an alt-click, that is the element they mean.

The stage ends when the user says the UI is set **and** no UI question is open. Then send a builder to bake the tweaks (`references/stubs-and-tweaks.md`, *Bake*), and commit `design(<slug>): bake tweaks`.

## Stage 2: design tests, then the backend

1. Write the design tests yourself in `tests.md`, as Arrange, Act and Assert in the format in `references/design-tests.md`. Propose the few that prove the feature works, one line each, and when the user confirms the list, write the journeys out. That takes minutes, not a subagent.
2. Grill the backend, stub by stub (`git grep -n "STUB:"`):
   - where the data comes from and what is stored
   - its shape: each stub's types, which a builder chose as craft but which are the contract the backend implements
   - every rule and calculation, with a worked example
   - validation, and each error the user can get
   - who may see it and who may change it
   - side effects: email, other systems, anything that must happen once
   - expected volumes and limits
   
   These answers are the backend spec. Lock every one.
3. A backend answer that changes what the user sees, such as an error message, is a UI decision: send a builder for it.
4. Update any test a backend answer changed, and tell the user what changed. The tests are then locked: commit `design(<slug>): design tests`.

Before leaving this stage, read `decisions.md` once more. **No question stays open and nothing is deferred.** The loop has nobody to ask: it either parks the slice or guesses. If the user can't decide, recommend an answer and get a yes.

## Stage 3: PRD and slices

Load `prd-to-slices` and follow it up to the user's OK on the breakdown. Don't create the issues yet: the finish step does that in order.

## Stage 4: finish

1. Create the issues without the `agent-ready` label: `prd-to-slices` step 5. No loop can claim them yet, so none starts before its PRD is on main.
2. Write `design.md`:
   ```markdown
   # <Feature title>
   `<slug>` · start <sha> · session <$CLAUDE_CODE_SESSION_ID, if set> · <date>

   <the user's sentence>

   ## Screens and components
   - <route or file>: <what changed>

   ## Records
   Decisions: decisions.md (D1–Dn). Stubs: n, in prd.md's stub table. Design tests: tests.md (T1–Tn). Slices: #a–#b.
   ```
   No transcript: rejected variants and overturned answers are the context that misleads a fresh session.
3. Check:
   - `git grep -n "useTweak(" -- src` finds nothing outside the design kit.
   - The `STUB:` notes match the PRD's stub table.
   - `git diff --stat <start>` touches only frontend code, `stubs/` and `docs/features/`.
4. Squash: `git reset --soft <start> && git commit -m "feat(<slug>): <title>"`.
5. Run `git pull --rebase` and resolve any conflict yourself, keeping both sides' intent. Run the project's gate (typecheck, lint, unit tests, existing design tests; the project's CLAUDE.md names the command), fix failures into the same commit, and push. If the push is rejected because main moved, pull, gate and push again.
6. Label the AFK slices `agent-ready`: `prd-to-slices` step 6. The loop picks them up from here.
7. Report: the commit, the issue numbers, the stub and test counts, and any HITL slice that needs the user.

## Rules

- **Frontend only.** Write UI code, stub functions with their JSON, and `docs/features/<slug>/`. Never migrations, real backend logic or server configuration: the backend is the loop's job, built against the tests and checked by the gate, and backend code written here skips both.
- **Every faked data need or action is a declared stub.** An undeclared fake gets no slice, so the feature ships fake.
- **Design tests come only from this chat** and don't change once confirmed. In the loop, a TDD writer turns each one into a Playwright test and another agent makes it pass, so the implementer never writes its own test.
- **Screenshots are for critique, never for a check.** Behavior is checked by design tests.
- **Push only in the finish step.** The squash rewrites only unpushed commits, and a half-designed feature on main is what every loop clone pulls.
