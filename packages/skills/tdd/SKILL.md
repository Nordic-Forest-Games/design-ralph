---
name: tdd
description: Test-driven development with red-green-refactor loop. Use when user wants to build features or fix bugs using TDD, mentions "red-green-refactor", wants integration tests, or asks for test-first development. Do NOT use inside a Ralph loop iteration (that's ralph-tdd).
user_invocable: false
---

# Test-Driven Development

## Philosophy

**Tests verify behavior through public interfaces, not implementation details.** Code can change entirely; tests shouldn't.

A good test reads like a spec — "user can save a note with a tag" tells you exactly what capability exists. It survives refactors because it doesn't care about internal structure. A bad test mocks internal collaborators, asserts on call counts, or queries the DB directly to verify what should be checked through the interface; it breaks on refactor without behavior changing.

See [tests.md](tests.md) for examples and [mocking.md](mocking.md) for boundary rules.

## Anti-pattern: horizontal slices

**Don't write all tests first, then all implementation.** Tests written in bulk test *imagined* behavior, not actual behavior. They lock in the shape of things (data structures, signatures) before the implementation has taught you what shape matters. They become insensitive to real change — pass when behavior breaks, fail when behavior is fine.

Vertical slices instead. One test → one implementation → repeat. Each test responds to what the previous cycle taught you.

```
WRONG: RED { test1, test2, test3 } → GREEN { impl1, impl2, impl3 }
RIGHT: RED test1 → GREEN impl1 → RED test2 → GREEN impl2 → ...
```

## Scope discipline

If the user asks during the loop about something outside the current spec — push back. There may be a better-designed approach in the backlog. Don't silently absorb scope creep.

## Workflow

### 1. Inspect existing architecture first

Before designing the interface or writing any test, read 2–3 modules in the codebase that solve a similar problem. Match the patterns you find — naming, file layout, how dependencies flow, how server-only data access maps MySQL rows to domain types, how hooks compose with providers. Never invent a new pattern unless the user has explicitly approved it.

Why: matching existing architecture compounds. Inventing a new pattern fragments the codebase, makes future searches harder, and signals to the next contributor that the new pattern is endorsed when it isn't.

To find those modules, load the `architecture-patterns` skill. It names the file to mirror for each kind of change, says what each layer may import, and lists nearby files that are known debt, so you don't copy a pattern the codebase is moving away from.

### 2. Plan

After the architecture probe:

- [ ] Confirm with user what interface changes are needed
- [ ] Confirm which behaviors to test (prioritize — you can't test everything, focus on critical paths and complex logic)
- [ ] Look for opportunities for [deep modules](deep-modules.md) — small interface, lots of implementation behind it
- [ ] Design the interface for [testability](interface-design.md) — accept dependencies, return results
- [ ] List the behaviors to test (not implementation steps)
- [ ] If UI: describe what the user sees step-by-step, using the feature's confirmed labels, routes and known input/output data.
- [ ] Create a plan and execute according to best practices. Adhere strictly to the spec.

### 3. UI gate

If UI: always confirm with e2e testing and screenshots — compare to spec.

### 4. Tracer bullet

One test that confirms one thing end-to-end:

```
RED:   write the test → fails for the right reason
GREEN: write the minimum code to pass → passes
```

This proves the path works.

### 5. Incremental loop

For each remaining behavior:

```
RED:   next test → fails
GREEN: minimum code → passes
```

Rules:
- Hand each RED write and each GREEN write (tracer bullet included) to its own fresh subagent with `model: "sonnet"`, and inspect the result yourself in between: re-run the test and read `git diff`. A fresh context can only test through the public interface and can't write ahead for later tests. Sonnet is enough for a briefed write and costs less; the review in between stays with you. Its report is a claim, not proof. If you are already a subagent, write directly.
- Brief each subagent instead of sending it off to read: paste the behavior, the test file, the files it must read, the commit subject and this skill's per-cycle checklist. Reading is the slowest part of a subagent's run (about 40% of it in #91), and "read the issue and the skill" makes every subagent read all of it again.
- Run writer subagents one at a time; read-only ones (reviews, research) can run alongside them. Writers share one checkout: the typecheck covers the whole project, so one writer's RED test blocks every other writer's commit, and the commit hooks stage from one shared git index.
- One test at a time
- Only enough code to pass the current test
- Don't anticipate future tests
- Tests focused on observable behavior

### 6. Refactor

Only when GREEN. See [refactoring.md](refactoring.md) for candidates: duplication, deep-module opportunities, what new code reveals about old code. Run tests after each refactor step. Never refactor while RED — get to GREEN first.

### 7. Test commands

Read the app's package.json and CLAUDE.md for its focused test, typecheck, dev-server and seed commands; don't invent scripts that aren't there. Before the workspace exists, use `python3 -m unittest` or `node --test` on the touched module. `./bootstrap/gate.sh` selects the full gate, not a per-cycle check.

For UI behavior use `e2e-test`. Each clone's preview is on `3000 + RALPH_LOOP_ID`. There is no inherited INVICTUS login or seed data. Screenshots are for critique; executable tests assert behavior with their own data.

### 8. Commits

Atomic and continuous — small commits throughout the loop. GREEN per behavior → `feat:`/`test:`; refactor that passes → `refactor:` (separate from behavior); pre-test scaffolding → `chore:` before the test. Never commit while RED (poisons `git bisect`); each commit must pass typecheck + the touched file's unit tests. Commits stay local until §9, which pulls and pushes once. Don't push or pull mid-loop, and tell subagents not to: a `git pull --rebase` brings sibling clones' changes into a half-finished cycle and refuses to run while a writer has the tree dirty. Pushing early buys nothing: there is no CI, and the checkout lives on the host, so local commits survive a killed session. Use Conventional Commits. In the bootstrap loop, `ralph-tdd` adds `(#<ISSUE>)` to every subject and the done script squashes the slice before pushing.

### 9. Finish the issue

When acceptance criteria and executable UI tests pass, finish through the project's gate. Inside the Ralph loop, follow `ralph-tdd`: no human confirms the plan, and only the done script rebases, gates, pushes main and closes the issue. Design tests have a dedicated RED writer and are frozen before implementation; don't apply this skill's ordinary test-refactoring step to them.

## Per-cycle checklist

```
[ ] Test describes behavior, not implementation
[ ] Test uses public interface only
[ ] Test would survive an internal refactor
[ ] Code is minimal for this test
[ ] No speculative features added
[ ] Architecture matches existing patterns (no silent invention)
[ ] Cycle ends with a local commit (only while GREEN) per Conventional Commits
```
