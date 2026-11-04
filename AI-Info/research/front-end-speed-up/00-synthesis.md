# Synthesis: why feature 001 took so long, and how to make the chat near-instant

Nov 4, 2026. Analysis only: nothing in the repo was changed.

**Measured Nov 4, 2026** (`experiments/experiment-1-effort-fix-dominates.md`): builders at `medium` took 70–80% less time than 001's (1.2–3.3 min per box), and building three boxes in parallel worked (2.8–4.0 min for all three). Per-box briefs and context packs saved only seconds on top. Estimate: 001's 49.6 builder-minutes would drop to about 10–14.

**Headline:** feature `001-feature-chat-screen` took 102.5 min in session `734477d4` (03:06–04:49), plus a reset first attempt of 48.5 min in session `959d7e09` (02:17–03:06): 151.5 min for one feature. With the two proposals below, the same feature would take about **25 min** until the user is released (about 20 min of frontend, about 3 min of backend questions, the rest background).

## Update: reaching Lovable parity (Nov 4, 2026)

Full text: `10-lovable-parity.md`, with its research notes in `11`–`16`. The baseline below is unchanged except where marked "corrected Nov 4, 2026".

- **The answer:** parity comes from removing model turns, not from a faster preview, a new stack or a forked builder. The warm `next dev` already re-renders in under a second, and 96% of 001's builder time was the model generating. Keep the stack and add opinions: a design brief and kit catalogue in `frontend-builder.md`, screen patterns, a box scaffolder and an adherence lint. Every open-source builder breaks a settled decision, so borrow pieces (Dyad's Apache-2.0 CLI runtime recipe, Onlook's write-back as a reference, Chef's errors-only deploy, v0-sdk's bridge messages) and copy nothing from Dyad's FSL `src/pro/`. The backend is already stricter than Lovable's; it lacks a checked contract pack at the lock and a few cheap loop gates.
- **gptengineer.js was not Lovable's open-source repo.** It was a closed, minified bridge script on Lovable's CDN and is now an empty file; `lovable.js` replaced it. The open-source ancestor is the archived Python CLI `gpt-engineer`, opinionated about the LLM workflow, not a web stack. Lovable's opinions live in its template, its prompt and `lovable-tagger`.
- **Effort:** the image is rebuilt, and a probe `frontend-builder` ran at `medium`. Still above medium: the main chat (`xhigh`, from `--effort xhigh` in the `cdv` alias), Explore and general-purpose subagents (`xhigh`, inherited from the session), Pi (`xhigh`, `.pi/settings.json`) and the Ralph loop's Claude engine (`high`, from `settings.json`). Check that `CLAUDE_CODE_EFFORT_LEVEL` is absent; `env | grep EFFORT` is never empty, because Claude Code sets `CLAUDE_EFFORT` itself. The builders' saving is not yet measured.
- **Cost:** 001's chat cost $20.03 at API list prices. On the subscription every lever below costs no extra cash except optional fast mode.

| Stage | What | Build | Target (estimate, not measured) |
|---|---|---|---|
| 0 | Chat at medium and an explicit Explore effort; parallel builders owning separate files; `subagentPromptCacheTtl: 1h`; show, then ask, with one batched direction round; per-box briefs; a prompt contract; the decision log once per box | S each | Frontend ~20 min (63.8 measured) |
| 1 | The editor: small edits by the main agent that hot-reload as they land; stamp and pick payload v2 (column, call site); a health bridge; token preview and variants; text edits with no model | S–M | Agent edit tens of seconds, overlay edit ~1 s |
| 2 | Opinions: design brief and catalogue, 6–10 screen patterns, the scaffolder, the adherence lint; measured with the spike in `10` | M | Reads before the first edit halved |
| 3 | The seam: contract pack, lock lint, background paperwork agent, generated contract tests, loop gates | S–M | User's wait after the frontend ~3 min (38.7 measured) |
| Later | CSS declaration write-back, annotations, an isolated component route, a shadcn-format registry, Dyad's CLI recipe in the Phase 1 transport | S to M–L | – |

## Where the time went (session 734477d4)

| Bucket | Min | Share |
|---|---|---|
| User answering questions (27 rounds, 55 questions) | 40.8 | 40% |
| Main agent idle while one builder ran | 33.6 | 33% |
| Main agent writing (decision log 5.7, questions 4.7, PRD and slices 2.6) | 25.9 | 25% |
| Tools (gate, push, issues) | 2.2 | 2% |

Details: `02-time-timeline.md`, `03-subagents.md`, `04-decisions-and-questions.md`, numbers in `01-findings.md`.

## Root causes

1. **Builders ran at `xhigh` effort.** During 001 the Docker image had not been rebuilt after commit `8f11156`, so it still set `CLAUDE_CODE_EFFORT_LEVEL=xhigh`, which overrides the builder's `effort: medium`. Thinking was 33.2 of the builders' 49.6 min, mostly before the first edit. The image is now rebuilt, and a probe builder ran at `medium`. The main chat, Explore and general-purpose subagents and Pi still run at `xhigh`, and the Ralph loop's Claude engine at `high` from `settings.json`. Verify: `CLAUDE_CODE_EFFORT_LEVEL` is absent from the environment, then a probe agent with `effort: low` shows `"effort":"low"` in its subagent transcript. (corrected Nov 4, 2026: the image is rebuilt, and the old check, `env | grep EFFORT` is empty, could never pass because Claude Code itself sets `CLAUDE_EFFORT`; see `13-research-speed-and-cost.md`)
2. **One builder at a time, each starting cold.** The main agent sat idle 33.6 min. Each builder read 37–63 files (the decision log, grown to 38k characters, by 8 of 9 builders) before its first edit. Parallel boxes would have saved about 16 min, parallel states builders about 13 min.
3. **Asking before showing.** 27 rounds took 40.8 min of the user's time; the user took the recommended answer 85% of the time. About 39 of 55 questions (71%) could have been defaults.
4. **Backend paperwork inside the chat.** Design tests, backend grill, PRD and slicing took 38.7 min of the user's time, and none of it was needed to see the UI. Five backend answers reached back into the frontend.
5. **Not the cause:** checks (lint, typecheck, e2e) took 2 min in total; the preview (Turbopack HMR) is sub-second.

## What the others do

None renders faster than a warm `next dev` with HMR. They are fast because each edit costs little or no model time (`05`–`07`):

- **Direct edits with no model:** Lovable Visual Edits (source locations from its tagger, client-side AST, write back changed lines) and v0 Design Mode. Cursor's visual editor and Claude Design's knobs preview with no model but save through the agent. (corrected Nov 4, 2026: Cursor and Claude Design persist through the model, and Lovable's "stable IDs" are source locations; see `12-research-visual-editing.md`, `11-research-lovable-lineage.md`)
- **A light lane for small edits:** Replit Lite/Fast mode (10–60 s vs 3–10+ min), v0 Quick Edit, Dyad Turbo Edits.
- **The main agent writes code itself,** with relevant files already in its prompt, parallel tool calls, "write files as fast as possible" (Lovable; its subagents only research).
- **Progress during the reply:** bolt writes each file to the preview as its action closes.
- **Deterministic fixers instead of model checks:** v0's stream rewrites under 100 ms, fixers under 250 ms.

## Proposal 1: an instant frontend lane (63.8 → about 20 min)

Full text: `08-proposal-instant-chat.md`.

| # | Change | Saves | Build |
|---|---|---|---|
| 1 | Rebuild the image; chat and builders at medium effort (corrected Nov 4, 2026: the rebuild is done and builders run at medium; the chat still needs `--effort medium` in the `cdv` alias; see `13-research-speed-and-cost.md`) | ~10 min | S |
| 2 | The main agent fills each box itself in small edits that hot-reload as they land; builders only for big parallel work | ~20 min | M |
| 3 | Show, then ask: build the recommended option first, ask once per box, defaults from a decision profile | 14–20 min | S |
| 4 | States and mobile per box by parallel builders kept warm with SendMessage, each briefed with only its own decisions | 12–15 min | S |
| 5 | Write the decision log once per box, not per answer | ~4 min | S |
| next | No-model text and token edits in the overlay (`data-src` → source, written back with a parser) | small edits ~1 s | M/L |

Targets: wireframe ≤ 45 s (measured 4.3 min); first real box ≤ 3 min (17.3 min); new box done ≤ 3 min (8.8–27.5 min); small edit ≤ 20 s by the agent, ~1 s in the overlay.

Keep: the real app, shared components, styling only through tokens, declared stubs, the wireframe first, asking about scope.

## Proposal 2: hand the heavy work to the background (38.7 → about 3 min of the user's time)

Full text: `09-proposal-delegate-backend.md`.

- **Design tests stay with the user:** they are the loop's spec and must not come from the implementing AI (founder vision R11). Drafted during the bake, confirmed by the user.
- **The backend grill shrinks:** of 001's 24 grill decisions, 4 that show in the UI are asked in the states pass (D91, D92, D94, D108); 4 direction questions go in one batched round with "Accept all recommended" and "Later" (D85, D86, D90, D93); 16 are made by the agent and logged as `_(agent)_`.
- **Two commits:** the chat squashes, gates and pushes the frontend and releases the user; a background agent writes the PRD, slices and prior-art checks, files the issues, and lands commit 2. A "Later" question goes to an inbox; slices that depend on it stay unlabelled.
- **Minimum spec at the lock:** every UI state the backend can cause (with copy), every number the UI shows, typed stubs with `Real:` notes and error copy, the runtime facts the frontend depends on, the tests, the direction answers.

## Tension between the proposals

Filling boxes in the main agent is faster to first pixel but fills its context; builders run in parallel but start cold. The middle ground both support: the main agent fills the first pass of each box, then warm parallel builders do states and mobile.

## Open questions for the user

- Decision profiles (founder vision R14): which defaults the chat may take without asking.
- Whether no-model overlay edits (proposal 1, "next") are worth an M/L build now.
- Whether a "Later" inbox exists before Phase 4, or "Later" questions return to the same chat.
