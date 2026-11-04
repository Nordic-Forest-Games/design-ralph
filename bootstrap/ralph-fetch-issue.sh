#!/usr/bin/env bash
#
# bootstrap/ralph-fetch-issue.sh <N>: print a slice's full contract in one call: the slice (body and
# every comment), then its parent PRD (body and every comment).
#
# Why a script: `gh issue view --comments` prints nothing when stdout is not a TTY, which is
# how an agent's Bash tool runs it, so comments (blocked notes, archived plans, human answers)
# were silently missing. The JSON API has no such quirk. The parent PRD is included because
# slices point at its Decision Log and Implementation Decisions.
#
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
issue="${1:-}"
[[ "$issue" =~ ^[0-9]+$ ]] || { echo "usage: bootstrap/ralph-fetch-issue.sh <issue-number>" >&2; exit 1; }

print_issue() {
  gh issue view "$1" --json number,title,state,labels,body,comments --jq '
    "# #\(.number) \(.title)",
    "State: \(.state)   Labels: \([.labels[].name] | join(", "))",
    "",
    .body,
    "",
    (if (.comments | length) == 0 then "(no comments)" else
      (.comments[] | "---", "Comment by \(.author.login) at \(.createdAt):", "", .body, "")
    end)'
}

print_issue "$issue"

title=$(gh issue view "$issue" --json title -q .title)
if [[ "$title" =~ ^\[#([0-9]+)\ Slice\  ]]; then
  echo
  echo "================================================================"
  echo "PARENT PRD"
  echo "================================================================"
  print_issue "${BASH_REMATCH[1]}"
elif [[ "$title" =~ ^\[([a-z0-9]+(-[a-z0-9]+)*)\ Slice\  ]]; then
  feature="docs/features/${BASH_REMATCH[1]}"
  for name in prd decisions tests; do
    file="$feature/$name.md"
    [[ -f "$file" ]] || { echo "ERROR: missing contract $file; pull main before building." >&2; exit 1; }
    printf '\n================================================================\n%s\n================================================================\n' "$file"
    cat "$file"
  done
fi
