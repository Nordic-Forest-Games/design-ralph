#!/usr/bin/env bash
#
# bootstrap/ralph-loop-pick.sh: pick AND claim the next slice. Every slice is built on main.
#
# CLAIMS (several loops on several VMs share one queue)
#   A loop claims a slice by adding its own label `claimed-ralph-<RALPH_LOOP_ID>`. That label is
#   the single source of truth for both:
#     * dedup: no loop picks an issue that carries any `claimed-ralph-*` label;
#     * resume: after a kill, the next iteration finds its slice by its own label, no local state.
#   The done and blocked scripts remove the label. Every loop pushes to main, so two loops on
#   one PRD tend to touch the same files; the done script rebases each slice onto the latest
#   origin/main before it pushes, and the sort below keeps that rare.
#
# MAIN
#   The loop never creates or switches to another branch. A clone left on one (a human's, or a
#   pre-main agent/* branch) is moved to main when its tree is clean; that branch keeps its
#   commits. A fresh pick starts from origin/main and refuses local commits no claim owns, so
#   one slice's leftovers can't ride along with the next slice's push.
#
# ORDER
#   0. Be on main.
#   1. Resume: I hold an open claim. Re-hand it, and drop a plan written for another issue.
#   2. No claim: drop any leftover plan, it belongs to a closed or released issue.
#   3. Fresh pick: any open `agent-ready` issue but a PRD, unclaimed, every Blocked-by issue
#      closed. That is a PRD's slices and standalone issues alike: the issue's own label is the
#      one switch. Sorted: the issue's lowest `ralph-priority-<N>` first, any priority before
#      none, then PRDs no other loop is on, then group (a slice's PRD number, a standalone
#      issue's own number), then issue number. The first unblocked one is claimed.
#      Claim, wait, re-read: if two loops claimed at once, the lowest id keeps it.
#   4. Nothing pickable: STATUS=wait while another loop holds a claim (finishing it may
#      unblock something), else STATUS=done.
#
# Conventions parsed (writer: packages/skills/prd-to-slices/scripts/create-slices.py):
#   * a PRD title starts "[PRD]"; a PRD is never built itself, only its slices
#   * a slice title starts "[<slug> Slice <X>]"; the PRD lives in docs/features/<slug>/
#   * legacy "[#<PRD> Slice <X>]" and standalone issues still work
#   * every "Blocked by" line or heading in an issue body adds every #N in its paragraph as a blocker
#   * the `agent-ready` label on each issue the loop may build, never on a PRD
#   * an optional `ralph-priority-<N>` label on an issue, added by a human, not a skill
#
# Output (stdout, key=value; progress goes to stderr):
#   STATUS=found|wait|done|unknown
#   ISSUE=<n> PRD=<n>     (found; PRD is empty for a standalone issue; main is checked out)
#   MESSAGE=<text>        (wait, unknown)

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
source "bootstrap/ralph-blockers.sh"

ID="${RALPH_LOOP_ID:-0}"
MY="claimed-ralph-$ID"
PLAN="bootstrap/.plan.md"

emit_found()   { echo "STATUS=found"; echo "ISSUE=$1"; echo "PRD=$2"; echo "FEATURE=${3:-}"; exit 0; }
emit_wait()    { echo "STATUS=wait"; echo "MESSAGE=$1"; exit 0; }
emit_done()    { echo "STATUS=done"; exit 0; }
emit_unknown() { echo "STATUS=unknown"; echo "MESSAGE=$1"; exit 0; }
log() { echo "ralph-loop-pick: $*" >&2; }

command -v gh >/dev/null 2>&1 || emit_unknown "gh CLI not installed."
command -v jq >/dev/null 2>&1 || emit_unknown "jq not installed."
gh auth status >/dev/null 2>&1 || emit_unknown "gh CLI not authenticated. Run 'gh auth login' or set GH_TOKEN."
[[ "$ID" =~ ^[0-9]+$ ]] || emit_unknown "RALPH_LOOP_ID must be a number, got '$ID'."

tree_is_dirty() { [[ -n "$(git status --porcelain)" ]]; }

plan_issue() { grep -m1 -oE '^Issue: #[0-9]+' "$PLAN" 2>/dev/null | grep -oE '[0-9]+' || true; }

# One snapshot of every open issue. Blocker checks read it instead of one gh call per blocker:
# a blocker is satisfied when it is not open, whatever its labels (a HITL checkpoint without
# `agent-ready` still blocks until a human closes it).
open_json=$(gh issue list --state open -L 1000 --json number,title,body,labels) \
  || emit_unknown "gh issue list failed (network?)."
open_numbers=" $(jq -r '[.[].number] | map(tostring) | join(" ")' <<<"$open_json") "

blockers_closed() {
  local b
  for b in $(extract_blockers "$1"); do
    [[ "$open_numbers" == *" $b "* ]] && return 1
  done
  return 0
}

prd_of_title() { [[ "$1" =~ ^\[#([0-9]+)\ Slice\  ]] && echo "${BASH_REMATCH[1]}" || true; }
feature_of_title() { [[ "$1" =~ ^\[([a-z0-9]+(-[a-z0-9]+)*)\ Slice\  ]] && echo "${BASH_REMATCH[1]}" || true; }

# Move the clone to main. A dirty tree on another branch is someone's work: leave it.
ensure_main() {
  local current
  current=$(git branch --show-current)
  [[ "$current" == main ]] && return 0
  tree_is_dirty && emit_unknown "Dirty tree on $current; the loop builds on main. Commit or stash the work, then re-run."
  log "switching from ${current:-a detached HEAD} to main ($current keeps its commits)"
  git switch main >&2 || emit_unknown "git switch main failed."
}

# Bring main up to origin/main before claiming a fresh slice. Local commits here belong to
# no claim (the done script pushes a slice's commits, the blocked script parks them), so stop
# rather than let them ride along with the next slice's push.
sync_main() {
  local ahead
  tree_is_dirty && emit_unknown "Dirty tree on main and no claim owns it. Commit or stash the leftover work."
  git fetch -q origin main || emit_unknown "git fetch origin main failed (network?)."
  ahead=$(git rev-list --count origin/main..HEAD)
  [[ "$ahead" == 0 ]] || emit_unknown "Local main has $ahead commit(s) not on origin/main and no claim owns them. Push or move them, then re-run."
  git merge -q --ff-only origin/main >&2 || emit_unknown "Fast-forwarding main to origin/main failed."
}

# Create this loop's claim label on first use. --force makes it idempotent.
gh label create "$MY" --color "5319e7" --description "Ralph loop $ID is building this" --force >/dev/null 2>&1 || true

# ===== 0. Be on main =====
ensure_main

# ===== 1. Resume my claim =====
mine=$(jq -r --arg my "$MY" '[.[] | select(any(.labels[].name; . == $my)) | .number] | sort | .[0] // empty' <<<"$open_json")
if [[ -n "$mine" ]]; then
  title=$(jq -r --argjson n "$mine" '.[] | select(.number == $n) | .title' <<<"$open_json")
  prd=$(prd_of_title "$title")
  planned=$(plan_issue)
  if [[ -n "$planned" && "$planned" != "$mine" ]]; then
    log "plan on disk is for #$planned, not my claim #$mine; deleting it"
    rm -f "$PLAN"
  fi
  # Pick up other loops' pushes between steps, never inside one: a dirty tree is the step the
  # last iteration was killed in, and /ralph-tdd decides what to do with it. Local commits
  # can't fast-forward; the done script rebases them.
  if ! tree_is_dirty; then
    git fetch -q origin main 2>/dev/null && git merge -q --ff-only origin/main >&2 2>/dev/null || true
  fi
  log "resuming my claim #$mine"
  emit_found "$mine" "$prd" "$(feature_of_title "$title")"
fi

# ===== 2. No claim: any plan on disk is orphaned =====
if [[ -f "$PLAN" ]]; then
  log "no claim but a plan is on disk (for #$(plan_issue)); deleting it"
  rm -f "$PLAN"
fi

# ===== 3. Fresh pick =====
candidates=$(jq -r '
  def has(l): any(.labels[].name; . == l);
  def claimed: any(.labels[].name; startswith("claimed-ralph-"));
  def is_prd: .title | test("^\\[PRD\\]");
  def prd_of: (.title | capture("^\\[#(?<p>[0-9]+) Slice ") | .p | tonumber) // null;
  def feature_of: (.title | capture("^\\[(?<f>[a-z0-9]+(?:-[a-z0-9]+)*) Slice ") | .f) // null;
  def group_of: feature_of // (prd_of | if . == null then null else "#\(.)" end);
  def priority: [.labels[].name | capture("^ralph-priority-(?<n>[0-9]+)$") | .n | tonumber] | min;
  . as $all
  | [.[] | select(claimed) | group_of | select(. != null)] as $busy
  | [.[] | select(has("agent-ready") and (claimed | not) and (is_prd | not))
     | prd_of as $p | group_of as $g
     | {n: .number, p: ($p // ""), f: (feature_of // ""),
        g: (if $p != null then $p elif $g != null then
              ([$all[] | select(group_of == $g) | .number] | min)
            else .number end),
        busy: (if $g != null and any($busy[]; . == $g) then 1 else 0 end),
        prio: priority}]
  | sort_by((.prio == null), .prio, .busy, .g, .n)
  | .[] | "\(.n)|\(.p)|\(.f)"' <<<"$open_json")

synced=false
while IFS='|' read -r num prd feature; do
  [[ -n "$num" ]] || continue
  body=$(jq -r --argjson n "$num" '.[] | select(.number == $n) | .body // ""' <<<"$open_json")
  if ! blockers_closed "$body"; then
    log "#$num is blocked by an open issue"
    continue
  fi
  # Sync before the first claim, never after: a claim on a main we can't start from strands.
  [[ "$synced" == true ]] || { sync_main; synced=true; }
  log "claiming #$num with $MY"
  if ! gh issue edit "$num" --add-label "$MY" >/dev/null 2>&1; then
    log "could not label #$num; trying the next one"
    continue
  fi
  sleep 2
  winner=$(gh issue view "$num" --json labels \
    --jq '[.labels[].name | select(startswith("claimed-ralph-")) | ltrimstr("claimed-ralph-") | tonumber] | min // empty' \
    2>/dev/null || true)
  if [[ "$winner" == "$ID" ]]; then
    log "won #$num"
    emit_found "$num" "$prd" "$feature"
  fi
  log "lost #$num to loop ${winner:-?}; dropping $MY"
  gh issue edit "$num" --remove-label "$MY" >/dev/null 2>&1 || true
done <<<"$candidates"

# ===== 4. Nothing pickable =====
others=$(jq -r --arg my "$MY" \
  '[.[] | select(any(.labels[].name; startswith("claimed-ralph-") and . != $my)) | "#\(.number)"] | join(", ")' \
  <<<"$open_json")
if [[ -n "$others" ]]; then
  emit_wait "nothing pickable now; other loops hold $others (if a loop died, remove its claimed-ralph-<id> label)"
fi
emit_done
