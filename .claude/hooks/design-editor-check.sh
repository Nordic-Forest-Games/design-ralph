#!/usr/bin/env bash
#
# Design editor check: after the design chat's editor writes a file in packages/ui, check the
# CSS for raw colours, typecheck the package and fetch the preview route.
#
# Wired on PostToolUse (Edit|Write) with asyncRewake, so the editor's turn never waits for it
# (Experiment 2 kept small edits at 2.8 s this way) and a failure wakes the editor with what broke:
# exit 2, the failures on stderr. Silent on success. Only the editor's process sets
# DESIGN_EDITOR=1, so the feature chat, builders and loops exit at once. Biome is
# biome-on-write.sh's job. Writes outside packages/ui's code, such as the design log, check
# nothing: the source write before them already started a check.
set +e

if [[ "${DESIGN_EDITOR:-}" != 1 ]]; then
  cat >/dev/null # drain stdin: a large Write payload would otherwise hit a closed pipe
  exit 0
fi

INPUT=$(cat)
if [[ $INPUT =~ \"file_path\":[[:space:]]*\"(/[^\"\\]+)\" ]]; then
  FILE=${BASH_REMATCH[1]}
else
  FILE=$(jq -r '.tool_input.file_path // .tool_input.path // empty' <<<"$INPUT" 2>/dev/null)
fi
UI="${CLAUDE_PROJECT_DIR:-$PWD}/packages/ui"
case "$FILE" in
  "$UI"/*.ts | "$UI"/*.tsx | "$UI"/*.css | "$UI"/*.json) ;;
  *) exit 0 ;;
esac
cd "$UI" || exit 0

OUT=""
R=$(node scripts/check-css.mjs 2>&1) || OUT+="$R
"
if ! R=$(pnpm -s typecheck 2>&1); then
  ERRORS=$(grep -E 'error TS' <<<"$R" | head -20)
  OUT+="typecheck failed:
${ERRORS:-$(tail -20 <<<"$R")}
"
fi
if [[ -n "${DESIGN_EDITOR_URL:-}" ]]; then
  CODE=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$DESIGN_EDITOR_URL")
  if [[ "$CODE" == 000 ]]; then
    OUT+="fetch of $DESIGN_EDITOR_URL failed: no response
"
  elif ((CODE >= 500)); then
    OUT+="fetch of $DESIGN_EDITOR_URL returned $CODE
"
  fi
fi

if [[ -n "$OUT" ]]; then
  printf '%s' "$OUT" >&2
  exit 2
fi
exit 0
