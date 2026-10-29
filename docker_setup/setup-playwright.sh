#!/usr/bin/env bash
# Playwright browser cache location.
# Fixed absolute path, baked into the image by the Dockerfile so the browsers
# survive `docker run --rm` and rebuilds. Shared by BOTH the project's
# @playwright/test and the @playwright/mcp server. The old value (0) stored
# browsers inside each playwright-core's own package dir, which only persisted
# for the project (node_modules is bind-mounted) — @playwright/mcp runs from the
# ephemeral npx cache (/home/app/.npm/_npx) and lost its browser on every
# container restart, breaking the e2e MCP smoke until manually reinstalled.
set -euo pipefail

# Prefer the baked absolute store. If the image predates the bake (dir empty),
# fall back to 0 — browsers in the bind-mounted node_modules — so we degrade
# gracefully instead of pointing every Playwright consumer at an empty
# directory. An explicitly-set PLAYWRIGHT_BROWSERS_PATH always wins.
if [ -z "${PLAYWRIGHT_BROWSERS_PATH:-}" ]; then
  if [ -n "$(ls -A /home/app/pw-browsers 2>/dev/null)" ]; then
    export PLAYWRIGHT_BROWSERS_PATH=/home/app/pw-browsers
  else
    export PLAYWRIGHT_BROWSERS_PATH=0
  fi
fi
