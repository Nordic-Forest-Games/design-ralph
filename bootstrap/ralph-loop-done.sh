#!/usr/bin/env bash
#
# bootstrap/ralph-loop-done.sh: end an iteration because the slice is done, or end the whole loop.
#
#   ./bootstrap/ralph-loop-done.sh --issueDone <N>
#     Lands slice #N on main and closes it so the queue advances, but only after every gate
#     passes:
#       * on main with a clean tree: the gate must judge exactly what gets pushed;
#       * proof of work: a commit naming #N (digit bounded, #17 is not #170);
#       * only this slice: every unpushed commit names #N, so no other work rides along;
#       * green tests: typecheck + unit, plus evals / edge functions when the slice touches them.
#     It rebases the local commits onto origin/main, runs the tests on that tree, and pushes.
#     A rejected push means another loop landed during the tests, so it goes round again until
#     the push lands: every push to main passed the gate on exactly the tree it pushed. A
#     failed gate or a rebase conflict would fail the same way again, so those stop for the
#     agent. Then: posts the plan as an issue comment, closes #N with the commit, releases this
#     loop's claim, deletes the plan, closes the PRD (if #N is a slice of one) once no slice of
#     it is open, and ends the session.
#
#   ./bootstrap/ralph-loop-done.sh
#     Marks the whole loop done. The runner exits before its next iteration.
#
# The push lives here, not with the agent: main is what every loop and human pulls, so it
# must only receive trees that just passed the gate, with no gap between the two.
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR/.."
# shellcheck source=ralph-loop-kill-self.sh
source "$SCRIPT_DIR/ralph-loop-kill-self.sh"
# shellcheck source=ralph-loop-log.sh
source "$SCRIPT_DIR/ralph-loop-log.sh"

MY="claimed-ralph-${RALPH_LOOP_ID:-0}"
PLAN="bootstrap/.plan.md"
GATE_LOG="bootstrap/.gate.log"

# Test output goes to a file, not into the agent's context; only the tail is shown on failure.
# Run right after the rebase, so origin/main...HEAD is exactly the slice's commits.
run_gate() {
  {
    python3 bootstrap/design-tests.py check "$issue" &&
      ./bootstrap/gate.sh
  } > "$GATE_LOG" 2>&1
}

# Keep small local commits for resume, but publish one commit for the whole slice.
squash_slice() {
  local count subject
  count=$(git rev-list --count origin/main..HEAD)
  [[ "$count" -gt 0 ]] || { echo "ERROR: no unpushed work for #$issue." >&2; return 1; }
  if [[ "$count" -gt 1 ]]; then
    subject=$(git log -1 --format=%s)
    git reset --soft origin/main
    git commit -q -m "$subject"
  fi
}

# Post the plan on the issue before deleting it, so the route the build followed (and which
# steps never landed) outlives the slice. Prints true, false or absent; never fails.
archive_plan() {
  local issue="$1"
  [[ -f "$PLAN" ]] || { echo absent; return 0; }
  if { printf '> **Archived Ralph plan.** Written and ticked by loop %s while building #%s. Its file:line anchors were true at close and go stale later. Unticked steps never landed.\n\n' \
         "${RALPH_LOOP_ID:-0}" "$issue"; cat "$PLAN"; } | gh issue comment "$issue" --body-file - >/dev/null 2>&1; then
    echo true
  else
    echo false
  fi
}

case "${1:-}" in
  --issueDone)
    issue="${2:-}"
    [[ "$issue" =~ ^[0-9]+$ ]] || { echo "usage: bootstrap/ralph-loop-done.sh --issueDone <issue-number>" >&2; exit 1; }
    title=$(gh issue view "$issue" --json title -q .title)
    prd=""   # a standalone issue has no PRD to close
    [[ "$title" =~ ^\[#([0-9]+)\ Slice\  ]] && prd="${BASH_REMATCH[1]}"
    names_issue="#${issue}([^0-9]|\$)"

    branch=$(git branch --show-current)
    if [[ "$branch" != main ]]; then
      echo "ERROR: on ${branch:-a detached HEAD}, but the loop lands slices from main. Move the #$issue commits onto main, then retry." >&2
      exit 1
    fi
    if [[ -n "$(git status --porcelain)" ]]; then
      echo "ERROR: uncommitted changes. Commit them (with #$issue in the subject) or discard them, then retry." >&2
      exit 1
    fi
    git fetch -q origin main || { echo "ERROR: git fetch origin main failed (network?). Retry." >&2; exit 1; }
    if [[ -z "$(git log -E --grep="$names_issue" -n1 --format=%h origin/main..HEAD)" ]]; then
      echo "ERROR: no commit naming #$issue. Commit the work with #$issue in the subject, then retry." >&2
      exit 1
    fi
    foreign=$(git log --invert-grep -E --grep="$names_issue" --format='  %h %s' origin/main..HEAD)
    if [[ -n "$foreign" ]]; then
      printf 'ERROR: these unpushed commits do not name #%s, and only this slice may go to main:\n%s\nIf they are this slice'"'"'s work, reword them to end in (#%s). If not, block the slice and say whose they are.\n' \
        "$issue" "$foreign" "$issue" >&2
      exit 1
    fi

    gate_s=0
    while true; do
      if ! git rebase -q origin/main >/dev/null 2>&1; then
        git rebase --abort >/dev/null 2>&1 || true
        echo "ERROR: #$issue's commits conflict with origin/main; nothing was pushed. Resolve it as /ralph-tdd section 5 says, then retry." >&2
        exit 1
      fi
      squash_slice
      echo "ralph-loop: running the test gate on $(git rev-parse --short HEAD) (output in $GATE_LOG)"
      gate_start=$SECONDS
      if run_gate; then gate_pass=true; else gate_pass=false; fi
      gate_s=$(( gate_s + SECONDS - gate_start ))
      if [[ "$gate_pass" != true ]]; then
        ralph_flow_event issue_done "$(jq -cn --argjson s "$gate_s" '{gate_s: $s, gate_pass: false}')"
        tail -n 60 "$GATE_LOG" >&2
        echo "ERROR: test gate failed (full output in $GATE_LOG); nothing was pushed. Get to green, commit with #$issue, and retry." >&2
        exit 1
      fi
      git push -q origin HEAD:main && break
      echo "ralph-loop: push rejected, another loop landed during the gate; rebasing and gating again"
      until git fetch -q origin main; do
        echo "ralph-loop: git fetch failed; retrying in 10s" >&2
        sleep 10
      done
    done
    sha=$(git log -E --grep="$names_issue" -n1 --format=%h HEAD)

    plan_archived=$(archive_plan "$issue")
    echo "ralph-loop: #$issue landed on main in $sha; closing it"
    gh issue close "$issue" --comment "Done in $sha" >/dev/null || true
    gh issue edit "$issue" --remove-label "$MY" >/dev/null 2>&1 || true
    rm -f "$PLAN" bootstrap/.design-tests.json
    ralph_flow_event issue_done "$(jq -cn --argjson s "$gate_s" --arg a "$plan_archived" --arg sha "$sha" \
      '{gate_s: $s, gate_pass: true, plan_archived: $a, sha: $sha}')"

    # Close the PRD once none of its slices is open, whatever their labels (an open HITL
    # checkpoint keeps the PRD open).
    if [[ -n "$prd" ]]; then
      open_slices=$(gh issue list --state open -L 1000 --json title \
        --jq "[.[] | select(.title | startswith(\"[#${prd} Slice \"))] | length" 2>/dev/null || echo 1)
      if [[ "$open_slices" == "0" ]]; then
        echo "ralph-loop: every slice of PRD #$prd is closed; closing the PRD"
        gh issue close "$prd" --comment "All slices complete on main; the last landed in $sha." >/dev/null 2>&1 || true
      fi
    fi
    ;;
  "")
    echo "status=DONE" > bootstrap/.ralph-status
    echo "ralph-loop: whole loop done; ending this iteration"
    ;;
  *)
    echo "ralph-loop-done.sh: unknown arg '$1'" >&2
    exit 1
    ;;
esac

# End this iteration's claude now instead of idling until the hard ceiling.
ralph_kill_iteration
