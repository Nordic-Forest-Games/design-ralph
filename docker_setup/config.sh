#!/usr/bin/env bash
# Shared configuration for all docker setup scripts.
# Source this file, do not execute it directly.

# Paths (container)
CLAUDE_LOCAL="/home/app/.claude"
CLAUDE_PERSIST="/home/app/.claude-persist"
PEON_BACKUP="/opt/peon-ping-backup"
WORKSPACE="${PWD:-/workspace}"

# Docker
IMAGE_NAME="designralph-dev"
# Shared by every project on this machine: log in once, every container has it.
CLAUDE_CREDS_VOLUME="claude-credentials"
# Name PREFIX for the per-clone volume that persists the global npm prefix
# (/home/app/.npm-global: Claude Code, pi, pnpm) across runs, so the per-start
# Claude Code and pi updates are a fast incremental check rather than a full
# re-download. run-claude.sh appends the clone's folder name (one volume per
# clone, no cross-project write races). Seeded from the image on first mount;
# reset on --build.
CLAUDE_NPM_VOLUME="designralph-npm-global"
# pi's agent home (auth.json, trust.json, sessions). One volume shared by every
# DesignRalph clone, so `/login` once in any container logs them all in. Not
# shared with other projects, since it holds their sessions too. Sessions and
# trust are keyed by working directory, which differs per clone.
PI_AGENT_VOLUME="designralph-pi-agent"
PI_AGENT_HOME="/home/app/.pi/agent"

# Peon-ping relay
PEON_RELAY_HOST="host.docker.internal"
PEON_RELAY_PORT="19998"

# Credential sync interval (seconds)
SYNC_INTERVAL=30

# macOS Keychain
KEYCHAIN_SERVICE="Claude Code-credentials"

# Git defaults
DEFAULT_GIT_USERNAME="x-access-token"
