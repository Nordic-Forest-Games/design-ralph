#!/usr/bin/env bash
# pi coding agent (pi.dev): keep the shared agent home volume writable by the app user.
#
# Docker only copies the image's ownership into a brand new volume it seeds itself, so a volume
# created any other way (run-claude.sh's `docker volume create`, or one older than the
# Dockerfile's mkdir) lands root owned and pi fails to write auth.json. Cheap to redo every start.
set -euo pipefail

mkdir -p "${PI_AGENT_HOME}"
chown -R app:app "${PI_AGENT_HOME}"

if [ -f "${PI_AGENT_HOME}/auth.json" ]; then
  echo "[pi] agent home ready (logged in)"
else
  echo "[pi] agent home ready: run 'pi', then '/login openai' and pick Sign in with ChatGPT"
fi
