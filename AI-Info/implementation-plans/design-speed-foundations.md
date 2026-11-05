# Design speed foundations

Nov 5, 2026. The pieces of the fast design experience that Experiments 1–3 already proved, built on main while Experiment 4 runs on the other VM. Why this design: `AI-Info/research/front-end-speed-up/founder-synthesize-discussion.md`.

Experiment 4 builds its own throwaway copies of some of these pieces in worktrees, from its own start commit in `Code2`. Nothing here changes that run, and none of it waits on the 001 backend slices. Item 4 changes the pick line that slice 5 builds, so it updates that slice's text too.

## Status

Update the row when an item starts, and add its commit when it lands.

| # | Item | Status | Commit |
|---|---|---|---|
| 1 | Error-boundary reset | done | 57f6b32 |
| 2 | Stub refresh | done | c1073e3 |
| 3 | Layout primitives | done | 58cd3a5 |
| 4 | Pick carries text and owner | done | 7bbf397 |
| 5 | No-model text and token edits | done | 7b81e24, 9720ccd |
| 6 | Overlay launcher off the Send button | done | 6839f0a |
| 7 | Biome on every Edit and Write | done | e61e603 |

## Sources

| Short name | File in `AI-Info/research/front-end-speed-up/experiments/` |
|---|---|
| Exp 1 | `experiment-1-effort-fix-dominates.md` |
| Exp 2 | `experiments-2-main-agent-edits-in-3s.md` |
| Exp 3 | `experiments-3-direct-edits-win.md` |
| Exp 4 | `experiments-4.md` (the plan; its report lands later) |

Experiment 2's code and inputs are in `reference-projects/exp2/` (`e3b/`, `results/e7/`, `inputs/`, `scripts/`). Read from there, and never write into `reference-projects/`.

## Rules for every item

- **Both apps.** The design kit is shared, but each app mounts its own routes and owns its own `components/ui` and `error.tsx`. Changes in `packages/ui` don't flow back to `templates/next-mysql` (`packages/ui/CLAUDE.md`), so land each item in both, or say in the item why not.
- **Design mode only.** Every route answers 404 outside design mode, as `packages/design-kit/src/route.ts` does. Production builds behave as they do today.
- **Tests in the existing style:** unit tests in `packages/design-kit/test/`, browser checks in `packages/design-kit/e2e/`. Run `pnpm gate`, and `pnpm test:e2e` after any kit change.
- **One commit per item,** conventional (`feat(design-kit): …`), on main.

## 1. Error-boundary reset

**Why.** A broken intermediate write (a component used before it's imported) trips `(app)/error.tsx`, and the boundary keeps showing "This page didn't load" after the code is fixed, until a reload or a click on "Try again". It caused every stale run in Experiment 2: E4's B-M1-r2 and H-M1-r2, and six of E6's twelve new-box runs (Exp 2, *Anomalies*). Exp 4 calls this K2.

**Build.** In design mode, an error boundary that is showing an error calls its `retry()` on the next successful hot update. Put the logic in the kit, so each `error.tsx` needs one line.

- Find out first why the boundary sticks. Next's own docs say boundaries retry on the next edit after a render error (`node_modules/next/dist/docs/03-architecture/fast-refresh.md`, *Error Resilience*), yet Experiment 2 reproduced the stuck state on 16.4. `reference-projects/exp2/scripts/repro-broken.mjs` reproduces it.
- `retry` is the stable prop since 16.3 (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md`). Prefer it to `reset`: `retry` re-fetches, and the stuck error may come from a server component.

**Where.** The kit; `(app)/error.tsx` in both apps, and any other `error.tsx` or `global-error.tsx`.

**Done when**
- [x] A browser check passes 10 of 10 times: a broken write, then the fixing write 1 s later, and the fix shows with no reload (Exp 4's F8)
- [x] The same check fails without the change, so it really tests the bug
- [x] Outside design mode, `error.tsx` behaves as before

**Found.** Only a server component's error sticks. Next's `ErrorBoundaryHandler` clears its error only when the pathname changes, and Fast Refresh remounts failed boundaries only after a client module update, while a server edit goes through `hmrRefresh`. A client component's error recovers by itself. With the reset, the fix shows 154 ms (median) after the fixing write, 10 of 10; without it, 0 of 10.

## 2. Stub refresh

**Why.** `next dev` doesn't hot-reload `stubs/`, so a stub JSON edit never shows without a reload. With Experiment 2's E3b refresh, it shows in 205 ms (Exp 2, *E3*, F5 against F5b). Experiment 3 hit the same wall on B-T2, in every arm (Exp 3, *E8*). Exp 4 calls this K1.

**Build.** Port `reference-projects/exp2/e3b/`: `stub-events.ts` is a route that streams a server-sent event when a file under `stubs/` changes, and `stub-refresh.tsx` calls `router.refresh()` on that event. `apply.sh` shows the wiring: the package export, `<StubRefresh />` next to the overlay in `server.tsx`, and the route file.

**Where.** The kit; `src/app/design-kit/stub-events/route.ts` in both apps.

**Done when**
- [x] A browser check: change a string in a stub JSON file, and it shows without a reload
- [x] The route answers 404 outside design mode
- [x] The event stream closes when the page goes away, with no watcher left behind

## 3. Layout primitives

**Why.** A new box is slow because of typing, not thinking: 3,600–5,500 output tokens, over half of it CSS, with 150–620 thinking tokens (founder discussion, *What's a new box*). Primitives on tokens are estimated to cut that by 30–50%. The estimate is untested: Exp 4's E15 measures it (H19).

**Build.** The API is exactly Exp 4's K3, so Experiment 4's primes and results carry over:

| Component | Props |
|---|---|
| `Stack` | `gap`, `align`, `pad` |
| `Row` | `gap`, `align`, `justify`, `wrap` |
| `Grid` | `cols` or `min`, `gap` |
| `Card` | `pad`, `tone` |
| `Text` | `size`, `tone`, `weight` |
| `Heading` | `level` |
| `Placeholder` | `label`, `height` |

- Spacing props take the token step: `gap={3}` is `--space-3`. `tokens.css` has `--space-1` to `--space-8`. Read it first, and map `tone`, `size` and `weight` to token names that exist.
- Plain CSS Modules, styled only from tokens, exported from `components/ui/index.ts`.
- Add a line to `packages/skills/feature-chat/references/design-rules.md`: use the primitives for layout, and write a CSS Module only for what they can't express. Otherwise builders keep writing layout CSS.

**Where.** `src/components/ui/` and the `ui-gallery` route in both apps; `design-rules.md`.

**Done when**
- [x] Each primitive renders on `ui-gallery` in both apps
- [x] Unit tests: each prop maps to its token, and a step outside the scale is a type error
- [x] `design-rules.md` points at them
- [ ] When the Exp 4 report lands: if E15 changes the API or the verdict, note it here and follow up

## 4. Pick carries text and owner

**Why.** In Experiment 3, the file lookup found the right files 24 of 24 times because the pick carried the element's visible text (Exp 3, *E10*). Without the owner, a pick on the shared `checkbox.tsx` got every checkbox in the app restyled (Exp 3, *E13*, B-Z1). Today, an Alt-click on the Recommended badge gives `badge.tsx:11 (Badge)`, while the code to change is in `question-card.tsx`. Experiment 2 found the pick worth about 0 s for a warm agent with the screen in context (Exp 2, *E5*). Builders and long chats don't have that context.

**Build.**
- `DesignKitPickMessage` (`packages/design-kit/src/pick.ts`) gains:
  - `text`: the element's `innerText`, trimmed, at most about 120 characters;
  - `owner`: the `file:line` and component name of the call site outside `components/ui/`, when the picked element is stamped from `components/ui/`.

  `isPickMessage` accepts both.
- 001 carries them through: `PickedElement` (D59), the composer stub, and the `Picked:` line format (D104). Log the change as a new decision in `packages/ui/docs/features/001-feature-chat-screen/decisions.md`.
- Slice 5 builds the `Picked:` line, so update its text in `slices.toml` and on GitHub issue #5, its test line included, before the loop starts it.

**Where.** The kit; 001's composer, decisions and slice 5.

**Done when**
- [x] Unit tests in `test/pick.test.ts` cover `text`, `owner`, and a pick with no owner
- [x] A browser check: Alt-click a `Badge` inside another component, and the message names that component's file as the owner
- [x] Slice 5 and issue #5 show the new format

**Found.** The owner comes from React's owners, not the DOM: a component laid out with the primitives often renders no stamp of its own, so the nearest stamp outside `components/ui/` is its parent's. `jsxDEV` records each component element's props against its call site, and the pick walks `_debugOwner` to the first call site outside `components/ui/`. A Base UI clone has no recorded call site, so it gives the line of the component that cloned it (a `<Button>` in a `<Tooltip>` gives the `<Tooltip>` line). Under a server component it falls back to the nearest stamp outside `components/ui/`. The element's fiber can be the previous render's copy and report an old line, so the pick takes the copy whose props match `__reactProps$` (`pick-current-render.spec.ts` fails without it). Open: the composer drops a Shift-pick whose `src` is already picked (D62), so a second `Button` from another owner is lost.

## 5. No-model text and token edits

**Why.** Experiment 2's E7 spike wrote text and token edits straight into the source with no model: 0 wrong writes in 50 tries, a median of 206 ms for text and 38–103 ms for tokens (Exp 2, *E7*, H11). A sketch writes its text in the JSX, so almost every text edit on a sketch can take this path (founder discussion, *How the design took shape*).

**Build.**
- **5a.** Port `reference-projects/exp2/results/e7/e7-spike.patch`, minus the stub-refresh parts that item 2 already landed:
  - the column in `data-src`;
  - `POST /design-kit/edit`, which edits literal JSX text at the stamp, or a stub string that occurs exactly once;
  - `POST /design-kit/token`.

  Keep refuse-don't-guess: anything else answers 409 with its reason. `@babel/parser` is a new dependency. It passes the stack rule, because parsing TSX is behaviour agents get subtly wrong. Pin it exactly.
- **5b.** Prop text at the call site, as in `<Button>Send</Button>` in `composer.tsx`. E7 refused all 5 such items (Exp 2, *Next experiment*).
- **5c.** The overlay UI: edit an element's text in place, and save it through the edit route. How the user picks a token to change is undecided: settle it with the founder before building it.

**Where.** The kit; the `edit` and `token` routes in both apps.

**Done when**
- [x] A unit test runs `reference-projects/exp2/inputs/e7-corpus.json`: 0 wrong writes, at least 17 of 40 correct after 5a, and the 5 prop-text items correct after 5b. Replace items that no longer fit the screen, and say why
- [x] A browser check: edit a text in place, and it shows with no reload
- [x] Both routes answer 404 outside design mode

**Found.**
- **The corpus: 22 of 40 correct, 18 refused, 0 wrong.** That is 3 literal, 14 stub and 5 prop-text items. All 40 items still show on the 001 route, so none was replaced. Their stamps were collected again on `1c574de` (`test/fixtures/e7-corpus.json`), and the test runs on a frozen copy of the files they touch (`e7-app.json`).
- **`data-src` has no column.** The line and the text are enough to find the element, and two equal texts on one line are refused. So the pick format and D104 stay as they are, and nothing clashes with item 4.
- **The token route edits `:root` only**, because K4's sketch theme declares the colour tokens again under `[data-fidelity="sketch"]`.
- **5b finds the call site through the owner.** The overlay sends the owner's owner from React's fibers (`edit-client.ts`), and the call site must sit in that component. The picked element's stamped ancestors tell two equal call sites apart, like the two "Send answer" buttons in `question-card.tsx`. Once item 4 lands, its `owner` can replace this fiber lookup.
- **5c, as settled with the founder:** Alt-double-click a text to edit it in an input laid over it. The panel's Tokens group lists the picked element's tokens first (the `var()` its own rules read), then every `:root` token.
- **Timings:** a call-site edit answers in about 60 ms warm and 400 ms on the first call, which loads Babel. A token edit answers in about 90 ms.

## 6. Overlay launcher off the Send button

**Why.** At 1440×900, the overlay's dock (`.dock` in `overlay-css.ts`, fixed 16 px from the bottom right) covers the composer's Send button (Exp 2, *What to change*, and the M3 anomaly).

**Build.** Move the dock off the bottom-right corner, and keep its box no bigger than its button.

**Where.** `packages/design-kit/src/overlay-css.ts`.

**Done when**
- [x] A browser check at 1440×900 on the 001 route, with the overlay on: the element at the centre of Send is Send

**Found.** The closed pill moved to the top centre, the empty middle of both apps' headers: the bottom left is Next's dev indicator, the bottom centre the toast, and the top corners the brand and the user menu. The dock's box is the pill's, and only the pill or panel takes clicks. Centred, the open panel covered the template's sign-in form, so it anchors top right. The check runs at 390×844 too, where the old pill also covered Send, in a `harness-ui` project of the kit's e2e that serves `packages/ui` on its own dev port (Next refuses a second `next dev` in one app).

## 7. Biome on every Edit and Write

**Why.**
- In Experiment 1, builders ran `biome check --write` over whole folders, and reformatted other builders' files in both parallel reps (Exp 1, *Experiment 2: three builders at once*).
- In Experiment 2, moving the checks into a hook made the agent faster: small edits went from 3.9 s to 2.8 s, and median output fell from 439 to 271 tokens (Exp 2, *E5*).

A hook formats only the file just written, so it can't touch another builder's files.

**Build.**
- `.claude/hooks/biome-on-write.sh`, run on PostToolUse with matcher `Edit|Write`. It runs `biome check --write --no-errors-on-unmatched --files-ignore-unknown=true` on the one file in `tool_input.file_path`, and lets `biome.json` decide which files count.
- Silent on success. If errors remain after the fixes, it prints them to stderr and exits 2, so the agent fixes them.
- Run it synchronously. An async format could race the agent's next edit to the same file.
- In `frontend-builder.md`'s `<check>`, replace "run lint" with: the hook formats and lints each file you write. Don't run `biome --write` yourself: it formats other builders' files. Keep the typecheck and the curl.

**Risks to check.**
- **Stale reads.** A hook that rewrites a file just after the agent's write can make the agent's next Edit to it fail as "modified since read", which forces a re-read and costs seconds ([claude-code issue 51361](https://claudeissues.com/issue/51361-edit-tool-fails-when-linter-formatter-modifies-file-between-read-and-edit), [issue 41797](https://claudeissues.com/issue/41797-docs-hooks-and-bash-tool-docs-omit-stale-read-warning-for-formatter-linter-workf)). Newer Claude Code versions reportedly handle this, and this repo has 2.1.318.
  - If the check below fails, move the hook to `Stop` and `SubagentStop`, over the files that agent wrote this turn. That still formats only the writer's own files.
- **Removed imports.** `noUnusedImports` is an error in `biome.json`. An agent often adds an import in one edit and its use in the next. If `--write` deletes the import in between, turn off that rule's fix for the hook.
- **Pi.** `.pi/extensions/claude-hooks` runs Claude's PostToolUse hooks. Check that it fires for Pi's edit and write tools too.

**Where.** `.claude/settings.json` and `.claude/hooks/` in this repo; `packages/skills/agents/frontend-builder.md`. App agents get the hook once the image carries their hooks, which this plan doesn't cover.

**Done when**
- [x] A test of the script: a badly formatted `.tsx` comes out formatted, a file Biome ignores is untouched, and a remaining lint error exits 2 with it on stderr
- [x] In a warm `claude -p` session, two Edits in a row to one file, where the hook reformats after the first: the second applies with no Read in between
- [x] An import added in one edit survives until its use lands in the next
- [x] The Pi extension runs the hook on a Pi write
- [x] `frontend-builder.md` updated

**Found.** The hook takes ~39 ms per file: it calls Biome's platform binary directly, and reads the path without `jq` when it can. A second Edit after a reformat applies with no Read: Claude Code marks the file `contentNotInModelContext` but allows the Edit. `--write` keeps an unused import (its fix is unsafe), but the error alone sent the agent off to check the file, so the hook skips `noUnusedImports` and `noUnusedVariables`. Only `pnpm gate` catches those now, because the tsconfig has no `noUnusedLocals`. The Pi bridge needed no change.

## After Experiment 4

These wait for its report (`experiments-4-<slug>.md`), because it measures them:

| Piece | Waits on |
|---|---|
| Sketch wrapper and grey theme (K4) | H18, H21 |
| `Ghost` and its route (K5) | H22 |
| Design log (K6) | H24 |
| The editor contract and the explicit/open rule | H20 |
| The editor's model | H25 |
| `feature-chat` as two chats, and slices 5–10 with a process per chat | All of the above |
