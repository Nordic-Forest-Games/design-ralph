#!/usr/bin/env bash
#
# SubagentStart / SubagentStop hook: log each subagent's start and stop to the Ralph flow log.
#
# The seam kill hook counts starts without a matching stop to know whether a subagent is still
# running, and ralph_flow.py counts the starts a SIGKILL left unpaired (a kill takes claude and
# every subagent down, so SubagentStop never fires: the missing stop IS the kill record).
#
# Inert outside the loop: RALPH_ITER is only set inside a ralph-loop.sh iteration, so a
# human's subagents are never logged. Best effort: never prints, never fails.
set +e

INPUT=$(cat)
[[ -n "${RALPH_ITER:-}" ]] || exit 0

LOG_HELPER="${CLAUDE_PROJECT_DIR:-.}/bootstrap/ralph-loop-log.sh"
[[ -f "$LOG_HELPER" ]] || exit 0
# shellcheck source=../../bootstrap/ralph-loop-log.sh
source "$LOG_HELPER" 2>/dev/null || exit 0

EVENT=$(jq -r '.hook_event_name // empty' <<<"$INPUT" 2>/dev/null)
AGENT_ID=$(jq -r '.agent_id // empty' <<<"$INPUT" 2>/dev/null)
AGENT_TYPE=$(jq -r '.agent_type // empty' <<<"$INPUT" 2>/dev/null)
[[ -n "$AGENT_ID" ]] || exit 0

case "$EVENT" in
  SubagentStart) PHASE=subagent_start ;;
  SubagentStop) PHASE=subagent_stop ;;
  *) exit 0 ;;
esac

ralph_flow_event "$PHASE" "$(jq -cn --arg id "$AGENT_ID" --arg type "$AGENT_TYPE" '{agent_id: $id, agent_type: $type}')"
exit 0
