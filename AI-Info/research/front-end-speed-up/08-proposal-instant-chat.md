# Instant feature chat (frontend only)

Baseline: feature 001 (`analysis/FINDINGS.md`). The chat does only the frontend.

## 1. Time budget

| Moment | Measured | Target |
| --- | --- | --- |
| First visible UI | template 0.9 min, wireframe 4.3, first real box 17.3 | wireframe ≤ 45 s, first filled box ≤ 3 min |
| Small edit | main agent 40 s (plus a manual reload, because HMR missed it); queued for a builder 7–19 min | overlay ≤ 1 s, agent ≤ 20 s |
| New box | question → report 8.8 / 13.4 / 27.5 min | first content ≤ 60 s, done ≤ 3 min |
| States + mobile | 32.4 min, run in series | in the background, ~4 min of the user's time |
| Whole frontend | 63.8 min (+48.5 for an attempt that was reset) | ~20 min |

## 2. Why builders ran at xhigh

**Cause:** the image was stale. Commit 8f11156 removed `ENV CLAUDE_CODE_EFFORT_LEVEL=xhigh` from the Dockerfile, but the image wasn't rebuilt: `docker image inspect` showed it was built on 2026-10-29 with the variable, and PID 1 and the chat's `claude` both carried it. The docs rank this variable above frontmatter `effort`. Every builder request in 001 had `"output_config":{"effort":"xhigh"}`. The earlier probe (`…959d7e09…-effort-probe`) found the same: with the variable set, `probe-low` ran at xhigh.

**Status:** the image is now rebuilt. PID 1 carries only `CLAUDE_CODE_DISABLE_ADAPTIVE_THINKING=1`, and a probe `frontend-builder` sent `"effort":"medium"`. Still above medium: the main chat at `xhigh` (the `cdv` alias passes `--effort xhigh`), Explore and general-purpose subagents at `xhigh` (they inherit the session's level), Pi at `xhigh` (`.pi/settings.json`), and the Ralph loop's Claude engine at `high` (it passes no `--effort`, so `/home/app/.claude/settings.json` applies). (corrected Nov 4, 2026: the image is rebuilt; see `13-research-speed-and-cost.md`, `10-lovable-parity.md`)

**Verify:** after `./run-claude.sh --build`, `CLAUDE_CODE_EFFORT_LEVEL` is absent from the environment (corrected Nov 4, 2026: `env | grep EFFORT` is never empty, because Claude Code itself exports `CLAUDE_EFFORT` to Bash; see `13-research-speed-and-cost.md`). Run a probe agent (`effort: low`), then `grep -o '"effort":"[a-z]*"' /home/app/.claude/projects/<proj>/<session>/subagents/agent-*.jsonl | sort | uniq -c`. Expect `low` for the probe and `medium` for builders. Keep the variable out of the Phase 1 preview image.

## 3. Levers

Savings are against 001's measurements.

| # | What changes | Saves | Quality risk | Build |
| --- | --- | --- | --- | --- |
| L1 | **Effort.** Rebuild the image. Pass `effort: low` for the bake and tiny fixes. Run the chat at `--effort medium` for the frontend (corrected Nov 4, 2026: the rebuild is done and builders run at medium; the chat still runs at `xhigh` until the `cdv` alias changes; see `13-research-speed-and-cost.md`) | Builder thinking took 33.2 of 49.6 min: ~15–20 min saved, ~10 on the user's clock. Main thinking 9.8 → ~4 min | Low | S |
| L2 | **Main agent fills boxes.** feature-chat *1b*: main writes each box's success state with Edit. Builders only do background work | Most of the 27.7 min cold start and the 33.6 min main sat idle | Main context grows (~40k tokens for 001) | M |
| L3 | **Parallel builders.** Each brief owns a set of files. Layout, `components/ui` and tokens stay with main. Commit with `git add <files>` | 12.6 min (states), 16.1 (boxes), from the counterfactuals | A clash on a shared file: the builder reports it instead | S |
| L4 | **Warm builder.** Send a box's follow-ups to its builder with SendMessage, naming the files changed since | It skips re-reading 37–63 files: ~1–3 min per follow-up | Stale reads; Edit refuses a stale write | S |
| L5 | **Context pack.** Condense design-rules and stubs-and-tweaks into frontend-builder's body or a `skills:` preload, so they are cached rather than read each time. A script writes `context.md` (components, props, tokens, stubs). Briefs paste only the box's decisions instead of "read decisions.md" (37.6k chars). `subagentPromptCacheTtl: 1h` in settings, or `cacheTtl: 1h` on the agent (corrected Nov 4, 2026: the global setting exists; see `13-research-speed-and-cost.md`) | ~208k tokens, ~1 min per start | A missed global decision: always include those | S–M |
| L6 | **Show, then ask.** grill-me *Asking* and feature-chat 1a/1b: build the recommended option, then ask once per box ("I did A, B, C; change any?"). Add a decision profile (R14) from 001's accepted answers. Still ask about scope, data and behavior | 14–24 of the 32.9 min spent answering (39 of 55 questions skippable; 85% took the recommendation) | Anchoring: offer a `select` where the fork is real | S (profile M) |
| L7 | **Batch the decision log.** Write it at each box's end from context, or have a background sonnet agent at low effort draft it from the transcript | ~4 of the 5.7 min of logging, and most of the 24 rewrites | Wording lost to compaction: write before each box closes | S |
| L8 | **States and mobile with the box.** Once a box's look is approved, its warm builder does the five states and mobile in the background | The 24.0 min 1c pass shrinks to ~4 min of review | Starts only after approval | S |
| L9 | **Async checks.** A PostToolUse hook on `Edit\|Write` runs biome, typecheck and a curl of the route, with `asyncRewake: true` (wakes only on failure) | The model steps around checks, ~10–20 s per edit | Errors surface a step later | S |
| L10 | **Small HMR edits.** One file at a time, leaf first. Kit: watch `stubs/**/*.json` and call `router.refresh()`, since stub JSON never hot-reloads. Check HMR through the proxy | First content in a box: 6–11 min → < 1 min | Brief error overlays | S |
| L11 | **Overlay edits with no LLM.** Double-click text, then `POST /design-kit/edit {src, before, after}`. The route parses the file at `data-src` (Babel or SWC) and replaces the exactly matching JSXText, else the stub JSON string, else it sends a pick chip. For styles: token dropdowns on the element's CSS Module rule, written back with postcss | "Bigger", "rename": 40 s – 19 min → ~1 s. Most tweaks become unneeded | Wrong node: match exactly or refuse. Tokens only | M text, L styles |
| L12 | **Fast mode** for main, set with `--settings '{"fastMode": true}'` from the first message | ~10–15 of the 25.9 min main spent generating | None, but it bills usage credits rather than the subscription (R5) | S |

## 4. Keep

- The real app at main, the `components/ui` primitives, and CSS Modules on tokens (R8, R12).
- Declared stubs with final types: they are the loop's contract.
- The wireframe first. The attempt that skipped it was reset after 48.5 min.
- Asking about scope, data and behavior; a commit per box; states before the finish.

**What Lovable gives up that we shouldn't:** states beyond success, shared accessible primitives, a backend contract instead of inline mocks, and edits on tokens rather than raw classes.

## 5. Top five

| Rank | Change | Build | Saves |
| --- | --- | --- | --- |
| 1 | Rebuild the image; run the chat at medium (L1) | S | ~10 min |
| 2 | Main fills boxes in small HMR-visible edits (L2, L10) | M | ~20 min |
| 3 | Show then ask, with profile defaults (L6) | S | ~14–20 min |
| 4 | States and mobile per box by parallel warm builders, briefed with only their decisions (L8, L3–L5) | S | ~12–15 min |
| 5 | Batch the decision log (L7) | S | ~4 min |

**Then:** a frontend like 001's takes **~20 min (15–25)** instead of 63.8: ~3 min for the wireframe, ~4 min per box, ~4 min to review states. Next is L11, which takes small edits to about 1 s.
