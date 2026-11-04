---
user-invocable: true
name: ralph-tdd
description: Headless test-driven build of one slice inside the Ralph loop. Invoked by bootstrap/PROMPT.md as `/ralph-tdd <ISSUE>`. Reads the slice and its PRD (a standalone issue has none), writes or resumes the plan in bootstrap/.plan.md, builds it RED then GREEN with a fresh subagent per write, runs the issue's e2e through one subagent, and ends the iteration through the done or blocked script. Use inside a Ralph loop iteration, or when asked to "run ralph-tdd" on an issue. Do NOT use for interactive feature work with the user present (that's tdd), or to write PRDs and issues (write-a-prd, prd-to-slices).
---

# ralph-tdd: build one slice with no human present

Every loop iteration is a fresh session that the loop ends at a deadline, so nothing in your context survives it. Two things do: the plan file `bootstrap/.plan.md` (the route you decided) and your `#<ISSUE>` commits (how far the build really got). Write the plan before any code and commit in small green steps, and a killed session costs one step instead of the slice.

The method is `/tdd`'s; this skill changes only what happens around it. When you need it, read `packages/skills/tdd/SKILL.md` (sections 5 and 6) and its knowledge files `tests.md`, `mocking.md`, `deep-modules.md`, `interface-design.md` and `refactoring.md`. Don't re-derive them.

## No human is present

- The slice is the spec, with the parent PRD, if it has one, and their Decision Logs behind it. Where `/tdd` says "confirm with the user", decide from those and the code, and write the decision into the plan.
- Never ask a question or offer a choice. Nobody answers, and the session hangs until the loop kills it.
- Below the spec you decide: names, local structure, which helper to reuse, test shape. That's the job, not a block.
- A real block is different: the slice contradicts the code or its PRD, a product or architecture decision isn't in any Decision Log, or a blocker's work isn't actually there. Run `./bootstrap/ralph-loop-blocked.sh <ISSUE> "<what blocks it, what a human must decide>"`. Don't guess past it: the next iteration would resume down the guessed road, and the slice would ship the guess.

## 1. Read the contract, once

`./bootstrap/ralph-fetch-issue.sh <ISSUE>` prints the slice and all comments, then `docs/features/<slug>/{prd,decisions,tests}.md` for a `[<slug> Slice N]` title. Legacy GitHub parent PRDs and standalone issues still work. Read the acceptance criteria, owned stubs and design test specs, Prior art, Decision Log and Blocked by. A human's answer in a comment overrides the body. The runner has pinned the contracts with `python3 bootstrap/design-tests.py start <ISSUE>`; if running manually, do that before writing anything.

## 2. Plan, or resume the plan

**`bootstrap/.plan.md` exists and its first line is `Issue: #<ISSUE>`:** you are resuming.

1. `git log --oneline -E --grep="#<ISSUE>([^0-9]|$)"` lists the steps that landed. Tick every plan step that has its commit, since a kill can land between a commit and its tick.
2. `git status`. A rebase in progress means the last session was killed while resolving a done script conflict: `git rebase --abort` (your commits are local, so nothing is lost) and redo it at section 5. Uncommitted changes are the step the last session was killed in. Read `git diff`: if it is that step's test or code and it makes sense, finish it; otherwise `git stash push -u -m "ralph: half step"` and redo the step. Don't build on changes you can't explain.
3. Read the plan's notes, then continue from the first unticked step. A seam can fall between a RED design-test commit and its freeze: review that committed test, then run its idempotent `freeze` before dispatching GREEN. Never replace an existing baseline or frozen hash to repair a failure. Trust the Verified anchors and open a file when you're about to edit it.

**No plan:** write one before any code.

1. Load the `architecture-patterns` skill and read the slice's Prior art files.
2. Dispatch one Explore subagent to check that every path and symbol the slice and your route rely on exists (in the repo and in `reference-projects/`), and whether any acceptance criterion is already met on main, which every loop pushes to. It reports; you record its findings in the plan.
3. Copy `bootstrap/plan-TEMPLATE.md` to `bootstrap/.plan.md` and fill it in. Steps follow `/tdd`: tracer bullet first, then one behaviour per step.

One planning pass, no research fan out: the slice already names its Prior art, and a wrong anchor fails fast as a red test, which is cheaper than a second research wave on every slice.

## 3. Build, one step at a time

**Owned design tests first, one at a time.** Give a fresh `ralph-design-test-writer` the confirmed spec verbatim and its UI/seed context. It writes `tests/design/<slug>/T<n>-<name>.spec.ts` with its own data, never stub JSON. Run it: RED must be the missing behavior, not broken setup. Commit this RED test locally (`test(design): <behavior> (#<ISSUE>)`), then run `python3 bootstrap/design-tests.py freeze <ISSUE> <slug> T<n>`. This is the one exception to the ordinary green-only commit rule: a different agent implements against that frozen test. Nobody edits the spec or a frozen test. Replace its stubs, turn it green, then move to the next owned spec. The gate checks every owned test was frozen and every owned stub was deleted.

Other acceptance criteria use `/tdd` section 5: each writer is a fresh `ralph-tdd-worker`, one writes the RED unit test and another the GREEN code. You rerun the command and inspect the diff between writes. Then:

- Run the project's typecheck and touched tests (commands from package.json or CLAUDE.md); before the workspace exists use the relevant Python/Node tests. When green, commit, then tick the step.
- The commit subject is a Conventional Commit ending in the issue, like `feat(evals): extract plain chapters (#94)`. The done script finds your work by `#<ISSUE>`, and the next session resumes from it.
- Commits stay local until the done script pushes them, as `/tdd` section 8 says: a pull mid cycle drags other loops' work into a half finished step. A killed session loses nothing, since the next iteration runs in this same checkout.
- Never commit while RED.

Add to the plan's notes anything a fresh session would otherwise get wrong.

## 4. E2E, for UI slices

Dispatch ONE `ralph-e2e-worker` to run the owned executable design tests and any other UI acceptance checks with `e2e-test`, reporting PASS or FAIL per step. Never two browser workers at once. Hand it `http://localhost:$((3000 + RALPH_LOOP_ID))` and the actual start/seed/test commands from the app. You judge its evidence against the criteria; an unavailable browser or failed capture is a failure, never a described render. Screenshots help critique, not the behavioral gate.

## 5. Finish

1. Every step ticked, e2e passed, tree clean. Don't push: the done script does.
2. If something cost this session real time (a wrong anchor, a missing doc, a confusing issue), log one general lesson, then the example: `./bootstrap/ralph-loop-log.sh note "<lesson>"`. `/ralph-loop-retro` reads these.
3. `./bootstrap/ralph-loop-done.sh --issueDone <ISSUE>`. It rebases your commits onto origin/main, runs the full test gate on that tree and pushes to main only if it passes, so don't run the whole suite first. A push of your own would put untested code where every loop pulls.

   **Conflict.** If another loop landed on the same lines, the done script aborts its rebase and says so. Run `git pull --rebase origin main`, resolve each conflict keeping both slices' intent, `git add` the files, `GIT_EDITOR=true git rebase --continue`, rerun typecheck and the touched tests, then run the done script again. Your commits are unpublished, so rebasing them rewrites nothing another loop has. If a conflict needs a product decision, block the slice with the conflict as the reason.

## Hard rules

- Stay on `main`: never create or switch branches, and never push or force push. The done script lands only main, and only trees that passed its gate.
- Don't edit `bootstrap/`, `.pi/extensions/`, `.claude/hooks/`, `.claude/settings.json` or the loop skills from inside the loop. They run this session; changing the running harness is not a safe slice. Make loop maintenance interactively, then restart loops on that version.
- Don't close, relabel or edit issues yourself. The done and blocked scripts do it and keep the claim labels consistent.
