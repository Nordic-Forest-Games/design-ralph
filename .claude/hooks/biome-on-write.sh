#!/usr/bin/env bash
#
# Biome on write: format and lint the one file an Edit or Write just changed.
#
# Wired on PostToolUse (Edit|Write), synchronously: an async format could race the agent's next
# edit to the same file. It touches only the file just written, so parallel builders never
# format each other's files, and biome.json decides which files count (ignored ones are left
# alone). Silent when the file is clean after the safe fixes; otherwise the errors left go to
# stderr with exit 2, and the agent fixes them. Edits made through Bash never reach it.
#
# Unused imports and variables are skipped: an agent adds an import in one edit and its use in
# the next, and an error in between pushes it to delete the import. `pnpm gate` still checks them.
set +e

INPUT=$(cat)
# jq 1.6 takes ~19 ms to start, as long as Biome's whole check, so a plain absolute path is
# read with a regex; anything else (escapes, a relative `path`) falls back to jq.
if [[ $INPUT =~ \"file_path\":[[:space:]]*\"(/[^\"\\]+)\" ]]; then
  FILE=${BASH_REMATCH[1]}
else
  FILE=$(jq -r '.tool_input.file_path // .tool_input.path // empty' <<<"$INPUT" 2>/dev/null)
fi
ROOT="${CLAUDE_PROJECT_DIR:-$PWD}"
cd "$ROOT" 2>/dev/null || exit 0
[[ -n "$FILE" && -f "$FILE" ]] || exit 0
# Biome crashes on a path outside its root, and a file outside the project isn't ours to check.
[[ "$FILE" != /* || "$FILE" == "$ROOT"/* ]] || exit 0

# The platform binary itself: the node launcher in node_modules/.bin adds ~20 ms per file.
BINS=("$ROOT"/node_modules/@biomejs/biome/../cli-*/biome)
BIOME=${BINS[0]}
[[ ${#BINS[@]} -eq 1 && -x "$BIOME" ]] || BIOME="$ROOT/node_modules/.bin/biome"
[[ -x "$BIOME" ]] || exit 0

OUT=$("$BIOME" check --write --no-errors-on-unmatched --files-ignore-unknown=true \
  --skip=correctness/noUnusedImports --skip=correctness/noUnusedVariables \
  --diagnostic-level=error --colors=off "$FILE" 2>&1)
case $? in
  0) exit 0 ;;
  1) echo "$OUT" >&2; exit 2 ;; # errors left after the fixes
  *) echo "$OUT" >&2; exit 1 ;; # Biome itself failed: report it without blocking
esac
