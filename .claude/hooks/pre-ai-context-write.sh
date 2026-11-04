#!/usr/bin/env bash
set +e
# PreToolUse BLOCK: fires when editing .md files in AI-Info/ or any CLAUDE.md
# 5-minute cooldown, reset on SessionStart

# Paths the hook skips, relative to the repo root: a directory skips everything under it,
# a file skips only that file.
EXCLUDE=(
  "AI-Info/research"
)

INPUT=$(cat)
FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // .tool_input.file // empty' 2>/dev/null)
TRANSCRIPT=$(echo "$INPUT" | jq -r '.transcript_path // .session_id // empty' 2>/dev/null)
KEY=$(echo -n "${TRANSCRIPT:-default}" | md5sum 2>/dev/null | cut -d' ' -f1)
MARKER="/tmp/claude-hook-ai-context-${KEY}"
COOLDOWN=300

# Only match .md files inside AI-Info/ or any CLAUDE.md
[[ "$FILE" == *.md ]] && { [[ "$FILE" == */AI-Info/* ]] || [[ "$FILE" == */CLAUDE.md ]]; } || exit 0

for EX in "${EXCLUDE[@]}"; do
  EX="${EX%/}"
  [[ "$FILE" == */"$EX" || "$FILE" == */"$EX"/* ]] && exit 0
done

# Check cooldown
if [[ -f "$MARKER" ]]; then
  LAST=$(cat "$MARKER" 2>/dev/null)
  NOW=$(date +%s)
  if (( NOW - LAST < COOLDOWN )); then
    exit 0
  fi
fi

# Set timer
date +%s > "$MARKER"

echo '{"decision":"block","reason":"Read AI-Info/skills/how-to-write-ai-instructions/SKILL.md before editing this file. It contains principles for writing effective AI instruction files."}'
