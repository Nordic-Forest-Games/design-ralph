#!/usr/bin/env bash
#
# bootstrap/ralph-loop-blocked.sh <N> "<reason>": hand a slice the loop can't finish to a human.
#
# Use when the slice is underspecified, a decision can't be inferred from the issue, PRD or
# code, or a dependency isn't built. Commenting and stopping is not enough on its own: the
# claim label would stay, and the picker would hand the same slice back every iteration.
#
# It stashes any uncommitted work (recoverable with `git stash list`) and parks unpushed commits
# on a pushed `ralph/blocked-<N>-<sha>` branch, putting main back on origin/main: otherwise
# the half built slice would ride along with the next slice's push. Then it comments the reason
# (and the parked branch) on the issue, swaps `agent-ready` for `needs-human` and releases this
# loop's claim (so no loop picks it until a human relabels it), posts and deletes the plan, logs
# a `blocked` event for /ralph-loop-retro, and ends the session.
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR/.."
# shellcheck source=ralph-loop-kill-self.sh
source "$SCRIPT_DIR/ralph-loop-kill-self.sh"
# shellcheck source=ralph-loop-log.sh
source "$SCRIPT_DIR/ralph-loop-log.sh"

issue="${1:-}"
reason="${2:-}"
if [[ ! "$issue" =~ ^[0-9]+$ || -z "$reason" ]]; then
  echo "usage: bootstrap/ralph-loop-blocked.sh <issue-number> \"<what blocks it, and what a human must decide or do>\"" >&2
  exit 1
fi

MY="claimed-ralph-${RALPH_LOOP_ID:-0}"
PLAN="bootstrap/.plan.md"

# A session killed while resolving a done-script conflict leaves a rebase open. Aborting it
# returns the slice's own unpushed commits, which are parked below.
git rebase --abort >/dev/null 2>&1 || true

if [[ -n "$(git status --porcelain)" ]]; then
  git stash push -u -m "ralph loop ${RALPH_LOOP_ID:-0}: blocked on #$issue" >/dev/null
  echo "ralph-loop: stashed uncommitted work (git stash list)"
fi

parked=""
git fetch -q origin main 2>/dev/null || true
if [[ "$(git branch --show-current)" == main && -n "$(git rev-list origin/main..HEAD 2>/dev/null)" ]]; then
  parked="ralph/blocked-$issue-$(git rev-parse --short HEAD)"
  git branch -f "$parked" HEAD
  if git push -q origin "$parked" 2>/dev/null; then
    where="pushed to origin as \`$parked\`"
  else
    where="kept as the local branch \`$parked\` in loop ${RALPH_LOOP_ID:-0}'s clone (the push failed)"
  fi
  git reset -q --keep origin/main
  echo "ralph-loop: parked the unpushed #$issue commits on $parked; main is back on origin/main"
fi

{
  printf '**Ralph loop %s stopped on this slice.**\n\n%s\n\n' "${RALPH_LOOP_ID:-0}" "$reason"
  if [[ -n "$parked" ]]; then
    printf 'Its unpushed commits are %s, off main.\n\n' "$where"
  fi
  printf 'Relabel it `agent-ready` once this is resolved.\n'
  if [[ -f "$PLAN" ]]; then
    printf '\n<details><summary>Plan at the time</summary>\n\n'
    cat "$PLAN"
    printf '\n</details>\n'
  fi
} | gh issue comment "$issue" --body-file - >/dev/null

gh label create needs-human --color "d93f0b" --description "The Ralph loop stopped; a human must decide or unblock" --force >/dev/null 2>&1 || true
gh issue edit "$issue" --remove-label agent-ready --remove-label "$MY" --add-label needs-human >/dev/null
rm -f "$PLAN" bootstrap/.design-tests.json

ralph_flow_event blocked "$(jq -cn --arg r "$reason" --arg p "$parked" '{reason: $r, parked: $p}')"
echo "ralph-loop: #$issue handed to a human (needs-human); ending this iteration"
ralph_kill_iteration
