#!/usr/bin/env bash
# One gate entry point. An app manifest without a gate is an error, not permission to skip it.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
if [[ -n "${RALPH_GATE_CMD:-}" ]]; then
  exec bash -c "$RALPH_GATE_CMD"
elif [[ -f package.json ]]; then
  jq -e '.scripts.gate | type == "string" and length > 0' package.json >/dev/null || {
    echo 'ERROR: package.json must define scripts.gate (typecheck, lint, unit and existing design tests).' >&2
    exit 1
  }
  exec pnpm gate
else
  # Phase 0 before the workspace exists. Replaced automatically by pnpm gate above.
  exec ./bootstrap/check.sh
fi
