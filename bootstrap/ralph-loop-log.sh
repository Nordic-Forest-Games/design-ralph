#!/usr/bin/env bash
#
# bootstrap/ralph-loop-log.sh: the loop's event log. Meant to be SOURCED; one subcommand
# (`note`) also runs it directly.
#
# Two copies of each loop's log exist, on purpose:
#   bootstrap/.flow-<id>.jsonl      local, gitignored. Every writer appends here: the driver,
#                               the done and blocked scripts, and the two Claude hooks.
#   bootstrap/logs/flow-<id>.jsonl  shared, on origin/main. ralph_flow_push copies the local
#                               file there once per iteration so every VM's log can be read
#                               in one place by bootstrap/ralph_flow.py and /ralph-loop-retro.
#
# Why not append to the tracked file and push it normally: mid slice, local main holds the
# agent's unpushed, ungated commits, which an ordinary push would ship. And a tracked file
# that changes under the agent makes the tree dirty (the seam kill never fires, the done script
# refuses), and its commits could carry log lines. The push below builds the main commit
# with git plumbing, so it never touches local main or the working tree. The local main
# just falls behind and catches up at the next pick or rebase. Each loop owns exactly one
# file there (its RALPH_LOOP_ID, unique per VM),
# so pushes from different VMs never conflict; a rejected push just rebuilds on the new
# origin/main and retries.
#
# Usage when sourced:
#   ralph_flow_event <phase> [extra-json-object]   append one event
#   ralph_flow_push                                copy the local log to origin/main
#   ralph_flow_restore                             seed a missing local log from main
# Usage when executed:
#   ./bootstrap/ralph-loop-log.sh note "<lesson>"      the agent's retro note for this slice
#
# Every function is best effort and returns 0: logging must never fail an iteration.

RALPH_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RALPH_ROOT="$(cd "$RALPH_DIR/.." && pwd)"
RALPH_LOCAL_LOG="$RALPH_DIR/.flow-${RALPH_LOOP_ID:-0}.jsonl"
RALPH_SHARED_LOG="bootstrap/logs/flow-${RALPH_LOOP_ID:-0}.jsonl"

# Iteration, issue and PRD come from the environment ralph-loop.sh exports for the
# iteration, which the claude session and its hooks inherit. Outside an iteration they
# are empty, and the event still parses.
ralph_flow_event() {
  local phase="$1" extra="${2:-}" line
  [[ -n "$extra" ]] || extra='{}'
  line=$(jq -cn \
    --arg ts "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    --arg loop "${RALPH_LOOP_ID:-0}" \
    --arg iter "${RALPH_ITER:-0}" \
    --arg issue "${RALPH_ISSUE:-}" \
    --arg prd "${RALPH_PRD:-}" \
    --arg phase "$phase" \
    --arg feature "${RALPH_FEATURE:-}" \
    --arg engine "${RALPH_ENGINE:-pi}" \
    --argjson extra "$extra" \
    '{id: "\($loop)-\($ts)-\($phase)-\($iter)-\($extra.agent_id // "")",
      ts: $ts, loop: ($loop | tonumber), iter: ($iter | tonumber),
      issue: $issue, prd: $prd, phase: $phase, feature: $feature, engine: $engine} + $extra' 2>/dev/null) || return 0
  printf '%s\n' "$line" >> "$RALPH_LOCAL_LOG" 2>/dev/null || true
  return 0
}

ralph_flow_push() {
  local attempt parent blob tree commit idx_dir
  [[ -s "$RALPH_LOCAL_LOG" ]] || return 0
  for attempt in 1 2 3; do
    git -C "$RALPH_ROOT" fetch -q origin main 2>/dev/null || return 0
    parent=$(git -C "$RALPH_ROOT" rev-parse -q --verify origin/main) || return 0
    # Nothing new since the last push: no commit.
    if git -C "$RALPH_ROOT" show "origin/main:$RALPH_SHARED_LOG" 2>/dev/null | cmp -s - "$RALPH_LOCAL_LOG"; then
      return 0
    fi
    idx_dir=$(mktemp -d) || return 0
    # Inside `if` so a failing step can't trip the caller's `set -e`.
    commit=""
    if blob=$(git -C "$RALPH_ROOT" hash-object -w -- "$RALPH_LOCAL_LOG") &&
      GIT_INDEX_FILE="$idx_dir/index" git -C "$RALPH_ROOT" read-tree "$parent" &&
      GIT_INDEX_FILE="$idx_dir/index" git -C "$RALPH_ROOT" update-index --add --cacheinfo "100644,$blob,$RALPH_SHARED_LOG" &&
      tree=$(GIT_INDEX_FILE="$idx_dir/index" git -C "$RALPH_ROOT" write-tree) &&
      commit=$(git -C "$RALPH_ROOT" commit-tree "$tree" -p "$parent" -m "chore(ralph): loop ${RALPH_LOOP_ID:-0} flow log"); then
      :
    fi
    rm -rf "$idx_dir"
    [[ -n "$commit" ]] || return 0
    if git -C "$RALPH_ROOT" push -q origin "$commit:refs/heads/main" 2>/dev/null; then
      return 0
    fi
    sleep $(( (RANDOM % 5) + 1 ))
  done
  echo "ralph-loop-log: could not push the flow log to origin/main; it stays local until the next try." >&2
  return 0
}

# A fresh VM or clone has no local log, but main may already hold this loop's history.
# Start from that copy, so the next push extends the history instead of replacing it.
ralph_flow_restore() {
  [[ -s "$RALPH_LOCAL_LOG" ]] && return 0
  git -C "$RALPH_ROOT" fetch -q origin main 2>/dev/null || return 0
  git -C "$RALPH_ROOT" show "origin/main:$RALPH_SHARED_LOG" > "$RALPH_LOCAL_LOG" 2>/dev/null || rm -f "$RALPH_LOCAL_LOG"
  return 0
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  case "${1:-}" in
    note)
      [[ -n "${2:-}" ]] || { echo "usage: bootstrap/ralph-loop-log.sh note \"<lesson>\"" >&2; exit 1; }
      ralph_flow_event note "$(jq -cn --arg text "$2" '{text: $text}')"
      echo "ralph-loop-log: note logged"
      ;;
    *)
      echo "usage: bootstrap/ralph-loop-log.sh note \"<lesson>\"" >&2
      exit 1
      ;;
  esac
fi
