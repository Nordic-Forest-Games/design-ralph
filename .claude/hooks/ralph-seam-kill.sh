#!/usr/bin/env bash
#
# Ralph seam kill: end a loop iteration that is past its soft deadline, at a point where
# nothing is lost.
#
# Wired on PreToolUse (Agent|Task) and PostToolUse (Bash). After RALPH_ITER_DEADLINE it ends
# the session at the first safe seam:
#   dispatch  right before a subagent starts (the new work hasn't begun);
#   commit    right after a `git commit` (the step just landed);
# and only when no subagent is running and the tracked tree is clean. A plain SIGKILL at a cap
# lands blind, usually in the middle of a RED or GREEN subagent, and throws its work away. The
# next iteration resumes from bootstrap/.plan.md and the `#N` commits. ralph-loop.sh's hard
# ceiling (2x) still catches a session that never reaches a seam.
#
# Inert outside the loop: no RALPH_ITER_DEADLINE, no action. Never blocks a tool call.
set +e

INPUT=$(cat)
[[ -n "${RALPH_ITER_DEADLINE:-}" ]] || exit 0
[[ "$(date +%s)" -ge "$RALPH_ITER_DEADLINE" ]] || exit 0

EVENT=$(jq -r '.hook_event_name // empty' <<<"$INPUT" 2>/dev/null)
TOOL=$(jq -r '.tool_name // empty' <<<"$INPUT" 2>/dev/null)
case "$EVENT/$TOOL" in
  PreToolUse/Agent|PreToolUse/Task) SEAM=dispatch ;;
  PostToolUse/Bash)
    CMD=$(jq -r '.tool_input.command // empty' <<<"$INPUT" 2>/dev/null)
    [[ "$CMD" == *"git commit"* ]] || exit 0
    SEAM=commit
    ;;
  *) exit 0 ;;
esac

ROOT="${CLAUDE_PROJECT_DIR:-.}"
LOG_HELPER="$ROOT/bootstrap/ralph-loop-log.sh"
KILL_HELPER="$ROOT/bootstrap/ralph-loop-kill-self.sh"
[[ -f "$LOG_HELPER" && -f "$KILL_HELPER" ]] || exit 0
# shellcheck source=../../bootstrap/ralph-loop-log.sh
source "$LOG_HELPER" 2>/dev/null || exit 0

# A missing or unreadable log is never evidence that no subagent is running.
[[ -s "$RALPH_LOCAL_LOG" ]] || exit 0
LIVE=$(jq -s --arg s "${RALPH_ITER_START:-}" '
  [.[] | select(.ts >= $s)]
  | (map(select(.phase == "subagent_start") | .agent_id) - map(select(.phase == "subagent_stop") | .agent_id))
  | length' "$RALPH_LOCAL_LOG" 2>/dev/null) || exit 0
[[ "$LIVE" == "0" ]] || exit 0

# Uncommitted tracked changes mean a step is half done. Untracked files don't count: the
# runtime files are gitignored, and scratch files don't hold a step's work.
[[ -z "$(git -C "$ROOT" status --porcelain --untracked-files=no 2>/dev/null)" ]] || exit 0

ralph_flow_event seam_kill "$(jq -cn --arg seam "$SEAM" '{seam: $seam}')"
: > "$ROOT/bootstrap/.seam-kill" 2>/dev/null
# shellcheck source=../../bootstrap/ralph-loop-kill-self.sh
source "$KILL_HELPER" 2>/dev/null && ralph_kill_iteration
exit 0
