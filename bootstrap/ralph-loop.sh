#!/usr/bin/env bash
#
# bootstrap/ralph-loop.sh: autonomous issue runner. One loop per clone or VM, each with its own
# RALPH_LOOP_ID (from .env.claude), all sharing the GitHub issue queue.
#
# WHAT IT DOES
#   Each iteration: push the previous iteration's log, run the picker (which CLAIMS one slice
#   with this loop's `claimed-ralph-<id>` label, on main), then launch a fresh `claude` with
#   bootstrap/PROMPT.md as its first turn. No context carries over between iterations; the plan in
#   bootstrap/.plan.md and the `#N` commits in git do. Slices land on main, never a branch or PR.
#
#   RALPH_ENGINE (from .env.claude, default pi) picks the agent: `claude`, or `pi` (pi.dev,
#   configured in .pi/). Pi runs the same prompt, skills, workers and hooks through the .pi/
#   extensions, so everything below holds for both; see .pi/README.md.
#
#   Two deadlines per iteration:
#     SOFT_DEADLINE  past it, .claude/hooks/ralph-seam-kill.sh ends the session at the next
#                    safe seam: right before a subagent starts, or right after a git commit,
#                    and only with no subagent running and nothing uncommitted. Nothing in
#                    flight is lost, and the next iteration resumes from the plan.
#     HARD_CEILING   the `timeout` SIGKILL, for a session that never reaches a seam.
#   A session also ends itself early via ralph-loop-done.sh or ralph-loop-blocked.sh.
#
#   Stops when the picker reports STATUS=done, when bootstrap/.ralph-status holds `status=DONE`,
#   after repeated STATUS=unknown, or on Ctrl-C. STATUS=wait (other loops still hold claims
#   that may unblock slices) sleeps and retries instead of exiting.
#
# HOW TO RUN
#   1. Label the issues the loop may build `agent-ready`: PRD slices or standalone issues, never
#      a PRD itself (HITL slices stay unlabelled).
#   2. Give every clone or VM a unique RALPH_LOOP_ID in .env.claude. `gh auth status` must pass.
#   3. Inside the dev container shell (`./run-claude.sh`):   ./bootstrap/ralph-loop.sh
#
# FILES (bootstrap/)
#   PROMPT.md                 first turn of every iteration (template: @@ISSUE@@ @@LOOP_ID@@)
#   ralph-loop-pick.sh        claim the next slice, on main
#   ralph-loop-done.sh        slice done: proof of work, rebase + test gate + push to main, close, release claim
#   ralph-loop-blocked.sh     slice blocked: park its commits off main, hand it to a human, release claim
#   ralph-loop-kill-self.sh   end this iteration's claude (sourced)
#   ralph-loop-log.sh         event log and its push to origin/main (sourced)
#   ralph-fetch-issue.sh      print a slice, its parent PRD and all comments
#   ralph_flow.py             turn the shared logs into metrics (used by /ralph-loop-retro)
#   .ralph-status .seam-kill .plan.md .flow-<id>.jsonl .gate.log   runtime files, gitignored
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR/.."   # repo root, so ./bootstrap/... and npm scripts resolve from any cwd
# shellcheck source=ralph-loop-log.sh
source "$SCRIPT_DIR/ralph-loop-log.sh"

PICKER="./bootstrap/ralph-loop-pick.sh"
PROMPT_FILE="./bootstrap/PROMPT.md"
STATUS_FILE="./bootstrap/.ralph-status"
SEAM_MARKER="./bootstrap/.seam-kill"
SOFT_DEADLINE="${RALPH_SOFT_DEADLINE:-1400}" # seconds; reference default retained
WAIT_SECONDS="${RALPH_WAIT_SECONDS:-300}"
MAX_UNKNOWN=5
RALPH_ENGINE="${RALPH_ENGINE:-pi}"
case "$RALPH_ENGINE" in
  claude|pi) ;;
  *) echo "ralph-loop: RALPH_ENGINE must be claude or pi (got $RALPH_ENGINE)." >&2; exit 2 ;;
esac
[[ "$SOFT_DEADLINE" =~ ^[1-9][0-9]*$ && "$WAIT_SECONDS" =~ ^[0-9]+$ && "${RALPH_PAUSE_SECONDS:-10}" =~ ^[0-9]+$ ]] || {
  echo 'ralph-loop: deadlines must be positive seconds, waits and pauses nonnegative seconds.' >&2
  exit 2
}
HARD_CEILING=$(( SOFT_DEADLINE * 2 ))
[[ "$HARD_CEILING" -gt "$SOFT_DEADLINE" ]] || { echo 'ralph-loop: deadline overflow.' >&2; exit 2; }

# claude and pi are full screen TUIs. A SIGKILL can't restore raw mode or the alternate screen,
# so reset the terminal after every iteration and on exit. A killed pi also can't pop the Kitty
# keyboard mode or turn off modifyOtherKeys (the first two sequences); both are harmless when
# unsupported or already off.
restore_terminal() {
  stty sane 2>/dev/null || true
  printf '\033[<u\033[>4;0m\033[?1049l\033[?25h\033[0m\033[?1000l\033[?1002l\033[?1003l\033[?1006l\033[?2004l' 2>/dev/null || true
}

# The push at the top of each iteration ships the previous iteration's tail. These exits never
# reach another top, so push here too. `|| true`: a failing trap must not skip the reset.
on_exit() {
  ralph_flow_push || true
  restore_terminal
}
trap on_exit EXIT

field() { grep -E "^$1=" <<<"$2" | head -n1 | cut -d= -f2- || true; }

rm -f "$STATUS_FILE"
ralph_flow_restore

iteration=0
unknown_streak=0
while true; do
  iteration=$((iteration + 1))

  if [[ -f "$STATUS_FILE" ]] && grep -q '^status=DONE$' "$STATUS_FILE"; then
    echo
    echo "ralph-loop: DONE after $((iteration - 1)) iteration(s)."
    exit 0
  fi

  ralph_flow_push

  picker_start=$SECONDS
  set +e
  picker_out=$("$PICKER")
  set -e
  picker_status=$(field STATUS "$picker_out")
  issue=$(field ISSUE "$picker_out")
  prd=$(field PRD "$picker_out")
  feature=$(field FEATURE "$picker_out")
  message=$(field MESSAGE "$picker_out")
  export RALPH_ITER="$iteration" RALPH_ISSUE="$issue" RALPH_PRD="$prd" RALPH_FEATURE="$feature"
  ralph_flow_event picker "$(jq -cn --argjson s $(( SECONDS - picker_start )) --arg st "${picker_status:-}" \
    '{picker_s: $s, status: $st}')"

  case "$picker_status" in
    found) unknown_streak=0 ;;
    done)
      echo
      echo "ralph-loop: queue empty (picker STATUS=done), exiting after $((iteration - 1)) iteration(s)."
      echo "status=DONE" > "$STATUS_FILE"
      exit 0
      ;;
    wait)
      echo "ralph-loop: ${message:-nothing pickable while other loops hold claims}; retrying in ${WAIT_SECONDS}s." >&2
      sleep "$WAIT_SECONDS"
      continue
      ;;
    *)
      unknown_streak=$((unknown_streak + 1))
      echo "ralph-loop: picker STATUS=${picker_status:-none}: ${message:-no usable output} (${unknown_streak}/${MAX_UNKNOWN})" >&2
      if [[ $unknown_streak -ge $MAX_UNKNOWN ]]; then
        echo "ralph-loop: giving up; fix the picker's complaint above and restart." >&2
        exit 1
      fi
      sleep 60
      continue
      ;;
  esac

  # Pin the contract before either engine can write. Resume keeps the same baseline.
  python3 bootstrap/design-tests.py start "$issue"

  ts=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  # For the hooks: the seam kill reads the deadline and scopes its live subagent count to this
  # iteration by start time; the subagent hook only logs while RALPH_ITER is set.
  export RALPH_ITER_START="$ts" RALPH_ITER_DEADLINE=$(( $(date +%s) + SOFT_DEADLINE ))

  # Render the prompt template. sed to stdout, never in place, so PROMPT.md stays a pristine
  # template and the tree stays clean.
  prompt_text=$(sed -e "s/@@ISSUE@@/${issue}/g" -e "s/@@LOOP_ID@@/${RALPH_LOOP_ID:-0}/g" "$PROMPT_FILE")

  rm -f "$SEAM_MARKER"   # a stale marker would misreport this iteration as a seam kill

  # This iteration's identity for ralph-loop-kill-self.sh. Not exported: `env` puts it on
  # claude and its descendants only, after `timeout`, so neither this runner nor the timeout
  # wrapper can ever be the kill target.
  iter_token=$(cat /proc/sys/kernel/random/uuid 2>/dev/null || echo "$$-$iteration-$RANDOM$RANDOM")

  echo
  echo "============================================================"
  echo "ralph-loop: iteration $iteration  (loop ${RALPH_LOOP_ID:-0}, engine $RALPH_ENGINE)"
  parent="${feature:-standalone}"; [[ -z "$prd" ]] || parent="PRD #$prd"
  echo "  issue:    #${issue}  (${parent})  on main"
  echo "  started:  $ts"
  echo "  deadline: seam kill after ${SOFT_DEADLINE}s, SIGKILL at ${HARD_CEILING}s"
  echo "  Ctrl-C to bail."
  echo "============================================================"

  iter_start=$SECONDS
  set +e
  if [[ "$RALPH_ENGINE" == pi ]]; then
    # --approve trusts .pi/ for this run (its extensions are the skill, subagent and hook
    # bridges); model and thinking come from .pi/settings.json.
    timeout --foreground --signal=KILL "$HARD_CEILING" \
      env RALPH_ITER_TOKEN="$iter_token" \
      pi --approve "$prompt_text"
  else
    timeout --foreground --signal=KILL "$HARD_CEILING" \
      env RALPH_ITER_TOKEN="$iter_token" \
      claude --dangerously-skip-permissions "$prompt_text"
  fi
  exit_code=$?
  set -e
  restore_terminal
  elapsed=$(( SECONDS - iter_start ))

  # exit 137 is ambiguous: the hard ceiling, a seam kill and a done/blocked self kill all
  # SIGKILL. So tell them apart on disk: the marker means seam kill, elapsed at the ceiling
  # means cap fire, anything else ended on its own (done/blocked events say which).
  if [[ -f "$SEAM_MARKER" ]]; then outcome=seam_kill
  elif [[ $elapsed -ge $(( HARD_CEILING - 5 )) ]]; then outcome=cap_fire
  else outcome=exited; fi
  echo
  echo "ralph-loop: iteration $iteration ended (exit=$exit_code, elapsed=${elapsed}s, outcome=$outcome)"
  ralph_flow_event iteration "$(jq -cn --argjson e "$elapsed" --argjson soft "$SOFT_DEADLINE" \
    --argjson hard "$HARD_CEILING" --argjson x "$exit_code" --arg o "$outcome" --arg engine "$RALPH_ENGINE" \
    '{elapsed_s: $e, soft_s: $soft, cap_s: $hard, exit: $x, outcome: $o, engine: $engine}')"

  [[ $exit_code -eq 130 ]] && { echo "ralph-loop: interrupted."; exit 130; }

  # Let the just finished push and issue close land before the next picker reads GitHub.
  sleep "${RALPH_PAUSE_SECONDS:-10}"
done
