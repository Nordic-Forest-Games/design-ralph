#!/usr/bin/env bash
# Update pi (@earendil-works/pi-coding-agent) to the latest npm release at container start.
#
# The twin of update-claude-code.sh, run right after it from run-claude.sh as the `app` user,
# so the install lands in the volume persisted /home/app/.npm-global prefix. That volume is
# seeded from the image only once, so without this script a container would keep the pi
# version of the image that first seeded it.
#
# Never blocks the shell: any failure (offline, registry down, install error) is a warning and
# we exit 0 with whatever is already installed.
#
# Escape hatches:
#   PI_SKIP_UPDATE=1        skip the check entirely (e.g. offline work)
#   PI_VERSION=x.y.z        target a specific version or tag (default: latest)

set -uo pipefail

PKG="@earendil-works/pi-coding-agent"
WANT="${PI_VERSION:-latest}"

if [ "${PI_SKIP_UPDATE:-0}" = "1" ]; then
  echo "[update] PI_SKIP_UPDATE=1, skipping pi update check"
  exit 0
fi

current_version() {
  pi --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -n1
}

CUR="$(current_version || true)"

LATEST="$(npm view "${PKG}@${WANT}" version 2>/dev/null | tail -n1 || true)"

if [ -z "${LATEST}" ]; then
  echo "[update] Could not reach npm registry, keeping pi ${CUR:-unknown}"
  exit 0
fi

if [ "${CUR}" = "${LATEST}" ]; then
  echo "[update] pi ${CUR} is already latest"
  exit 0
fi

echo "[update] Updating pi ${CUR:-none} -> ${LATEST}..."
# --ignore-scripts per pi's docs: it needs no install scripts.
if npm install -g --ignore-scripts "${PKG}@${LATEST}" --no-fund --no-audit --loglevel=error; then
  echo "[update] pi now $(current_version || echo "${LATEST}")"
else
  echo "[update] WARNING: pi update failed, continuing with ${CUR:-no} pi"
fi

exit 0
