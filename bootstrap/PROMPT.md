# Ralph loop: build slice #@@ISSUE@@

You are one iteration of an unattended loop. Loop @@LOOP_ID@@ has claimed slice #@@ISSUE@@
(label `claimed-ralph-@@LOOP_ID@@`). You work on `main`, which every loop shares. No human
reads this session, so never ask a question or wait for an answer: a question hangs the
iteration until it is killed.

Run `/ralph-tdd @@ISSUE@@`. It reads the slice, writes or resumes the plan in `bootstrap/.plan.md`,
and builds. End the iteration with exactly one of:

- **Done:** `./bootstrap/ralph-loop-done.sh --issueDone @@ISSUE@@`. It rebases your local
  `#@@ISSUE@@` commits onto origin/main, runs the tests, pushes to main, closes the slice and
  ends the session. Don't push yourself. If it refuses, fix what it names and run it again.
- **Blocked:** `./bootstrap/ralph-loop-blocked.sh @@ISSUE@@ "<what blocks it, what a human must decide>"`.
  Only for a real block (see `/ralph-tdd`), never because the slice is long.

Running out of time is not an ending you handle: past its deadline the loop stops the session at
the next commit or subagent start, and the next iteration resumes from the plan and git log. So
commit each green step as you go.

If the slice already looks finished (its `#@@ISSUE@@` commits exist and the plan is fully
ticked), a previous iteration just didn't reach the done script: run it now.
