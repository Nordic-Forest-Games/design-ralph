#!/usr/bin/env bash
# Update Claude Code to the latest npm release at container start.
#
# Invoked from run-claude.sh's post-`gosu app` command, so it runs as the
# `app` user and the global install lands in the app-owned, volume-persisted
# /home/app/.npm-global prefix (NPM_CONFIG_PREFIX). The in-image auto-updater
# is disabled (DISABLE_AUTOUPDATER=1); this script is our controlled
# replacement for it.
#
# Designed to NEVER block the shell: any failure (offline, registry down,
# install error) is a warning and we exit 0 with whatever is already present.
#
# Escape hatches:
#   CLAUDE_SKIP_UPDATE=1        skip the check entirely (e.g. offline work)
#   CLAUDE_CODE_VERSION=x.y.z   target a specific version/tag (default: latest)

set -uo pipefail

PKG="@anthropic-ai/claude-code"
WANT="${CLAUDE_CODE_VERSION:-latest}"

if [ "${CLAUDE_SKIP_UPDATE:-0}" = "1" ]; then
  echo "[update] CLAUDE_SKIP_UPDATE=1 — skipping Claude Code update check"
  exit 0
fi

current_version() {
  claude --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -n1
}

CUR="$(current_version || true)"

# Resolve the target version from the registry (needs network). If this fails
# we're almost certainly offline — keep the installed version and move on.
LATEST="$(npm view "${PKG}@${WANT}" version 2>/dev/null | tail -n1 || true)"

if [ -z "${LATEST}" ]; then
  echo "[update] Could not reach npm registry — keeping Claude Code ${CUR:-unknown}"
  exit 0
fi

if [ "${CUR}" = "${LATEST}" ]; then
  echo "[update] Claude Code ${CUR} is already latest"
  exit 0
fi

echo "[update] Updating Claude Code ${CUR:-none} -> ${LATEST}..."
if npm install -g "${PKG}@${LATEST}" --no-fund --no-audit --loglevel=error; then
  echo "[update] Claude Code now $(current_version || echo "${LATEST}")"
else
  echo "[update] WARNING: update failed — continuing with ${CUR:-existing} version"
fi

exit 0
