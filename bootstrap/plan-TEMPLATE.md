Issue: #<N>

<!-- Written by /ralph-tdd at the start of a slice, copied to bootstrap/.plan.md (gitignored).
     The picker reads the `Issue: #N` line above to spot a plan left over from another issue,
     so keep it as the first line, exactly in that form. -->

## Route

Two to four sentences: what this slice builds, which existing modules it extends, and the
architecture-patterns file it mirrors.

## Verified anchors

Code this build relies on, each checked by opening the file. A fresh session trusts these
instead of re-reading everything, and a wrong one shows up as a fast red test.

- `path/to/file.ts:line` · what it provides

## Confirmed absent

What was looked for and isn't there, so the next session doesn't hunt for it or assume it.

- 

## Decisions that shape this build

Pointers to the slice's or PRD's Decision Log (`D3`, `D7`), plus any decision this plan makes
below that altitude, with its reason.

- 

## Steps

One test and its minimal code per step, tracer bullet first. Small: a kill between two steps
should cost at most one step. Tick a step only once its commit (with `#<N>` in the subject) exists.

- [ ] Owned design tests: independent RED writer → run RED → local RED commit → freeze → separate implementer → GREEN (one spec at a time)
- [ ] 1. Tracer: <failing test> then <minimal code>
- [ ] 2.
- [ ] E2E: executable owned design tests and UI criteria through one e2e subagent (UI slices only)
- [ ] `./bootstrap/ralph-loop-done.sh --issueDone <N>` (rebases, gates, pushes to main)

## Notes for the next session

Short, appended as you go: anything a fresh session must know that the code and commits don't say.
