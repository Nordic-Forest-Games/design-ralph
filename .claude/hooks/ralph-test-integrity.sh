#!/usr/bin/env bash
# Fast feedback for Write/Edit. The gate also checks hashes, including shell edits.
set -euo pipefail
[[ -n "${RALPH_ITER:-}" ]] || exit 0
input=$(cat)
file=$(jq -r '.tool_input.file_path // .tool_input.path // empty' <<<"$input")
[[ -n "$file" ]] || exit 0
python3 "${CLAUDE_PROJECT_DIR:-.}/bootstrap/design-tests.py" guard "$file"
