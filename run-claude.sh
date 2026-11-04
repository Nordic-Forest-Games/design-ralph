#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/docker_setup/config.sh"

ENV_FILE="${ENV_FILE:-${SCRIPT_DIR}/.env.claude}"

# Parse arguments
BUILD=false
for arg in "$@"; do
  case $arg in
    --build)
      BUILD=true
      shift
      ;;
    --help|-h)
      echo "Usage: ./run-claude.sh [OPTIONS]"
      echo ""
      echo "Options:"
      echo "  --build    Rebuild the Docker image (no cache) before running"
      echo "             This will stop any existing containers using the image"
      echo "  --help     Show this help message"
      echo ""
      echo "Shared Credentials:"
      echo "  Claude OAuth credentials are stored in Docker volume '${CLAUDE_CREDS_VOLUME}'."
      echo "  This means you only need to log in once and all projects share the auth."
      echo "  Token is also auto-refreshed from macOS Keychain on each run."
      echo ""
      echo "Examples:"
      echo "  ./run-claude.sh          # Run normally"
      echo "  ./run-claude.sh --build  # Rebuild image and run"
      exit 0
      ;;
  esac
done

if [ ! -f "${ENV_FILE}" ]; then
  echo "Env file not found: ${ENV_FILE}"
  echo "Create one (e.g., copy .env.claude) with GIT_TOKEN/GIT_USERNAME and ANTHROPIC_API_KEY (or leave empty for web login)."
  exit 1
fi

PROJECT_DIR="$(pwd)"

# Per-clone npm-global volume name (prefix from config.sh + sanitized clone
# folder name). Keeps each clone's Claude Code and pi install isolated.
PROJECT_SLUG="$(printf '%s' "$(basename "${PROJECT_DIR}")" | tr -c 'a-zA-Z0-9_.-' '-')"
NPM_VOLUME="${CLAUDE_NPM_VOLUME}-${PROJECT_SLUG}"

# Loop id for this clone: the trailing number of the clone folder name
# (Code0 is 0, Code1 is 1). No number means 0. Every service that binds a
# port adds it to its base port, so sibling clones never collide on the
# shared host network. Passed with -e, which wins over a RALPH_LOOP_ID in
# .env.claude, so the folder name is the only source.
LOOP_DIGITS="$(basename "${PROJECT_DIR}" | grep -oE '[0-9]+$' || true)"
RALPH_LOOP_ID="$((10#${LOOP_DIGITS:-0}))"

# Persistent Claude config directory (stores theme, settings, etc.)
CLAUDE_CONFIG_DIR="${SCRIPT_DIR}/.claude-container-config"
mkdir -p "${CLAUDE_CONFIG_DIR}"

# Handle --build flag
if [ "$BUILD" = true ]; then
  echo "[build] Rebuilding image with --no-cache..."

  # Stop and remove any containers using this image
  RUNNING_CONTAINERS=$(docker ps -q --filter ancestor="${IMAGE_NAME}" 2>/dev/null || true)
  if [ -n "$RUNNING_CONTAINERS" ]; then
    echo "[build] Stopping running containers..."
    docker stop $RUNNING_CONTAINERS
  fi

  ALL_CONTAINERS=$(docker ps -aq --filter ancestor="${IMAGE_NAME}" 2>/dev/null || true)
  if [ -n "$ALL_CONTAINERS" ]; then
    echo "[build] Removing containers..."
    docker rm $ALL_CONTAINERS 2>/dev/null || true
  fi

  # Drop this project's persisted npm-global volume so the freshly built image
  # (which bakes @latest via --no-cache) re-seeds it with a clean, current install.
  if docker volume inspect "${NPM_VOLUME}" >/dev/null 2>&1; then
    echo "[build] Resetting '${NPM_VOLUME}' volume so the new image reseeds Claude Code..."
    docker volume rm "${NPM_VOLUME}" >/dev/null 2>&1 || true
  fi

  # Rebuild with no cache
  echo "[build] Building image (this may take a few minutes)..."
  docker build --no-cache -t "${IMAGE_NAME}" "${SCRIPT_DIR}"

  # Verify critical tools are present
  echo "[build] Verifying image..."
  MISSING=""
  for tool in lsof git gh jq node npm pnpm python3 mysql docker claude pi gosu; do
    if ! docker run --rm --entrypoint "" "${IMAGE_NAME}" which "${tool}" > /dev/null 2>&1; then
      MISSING="${MISSING} ${tool}"
    fi
  done
  if [ -n "${MISSING}" ]; then
    echo "[build] WARNING: missing from image:${MISSING}"
  else
    echo "[build] All tools present"
  fi
  if [ -z "$(docker run --rm --entrypoint "" "${IMAGE_NAME}" ls -A /home/app/pw-browsers 2>/dev/null)" ]; then
    echo "[build] WARNING: no Playwright browsers baked into /home/app/pw-browsers"
  fi

  echo "[build] Image rebuilt successfully"
  echo ""
fi

# Get folder name and git info for terminal title
FOLDER_NAME=$(basename "${PROJECT_DIR}")
GIT_BRANCH=""
GIT_STATUS_COLOR=""
if git -C "${PROJECT_DIR}" rev-parse --git-dir > /dev/null 2>&1; then
  GIT_BRANCH=$(git -C "${PROJECT_DIR}" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "")

  # Check git status for coloring
  if [ -n "$(git -C "${PROJECT_DIR}" status --porcelain 2>/dev/null)" ]; then
    # Unstaged/uncommitted changes = RED
    GIT_STATUS_COLOR="red"
  elif [ -n "$(git -C "${PROJECT_DIR}" log @{u}.. 2>/dev/null)" ]; then
    # Committed but not pushed = YELLOW
    GIT_STATUS_COLOR="yellow"
  else
    # Clean and pushed = GREEN
    GIT_STATUS_COLOR="green"
  fi
fi

# Set terminal title
TITLE="${FOLDER_NAME}"
[ -n "${GIT_BRANCH}" ] && TITLE="${FOLDER_NAME} -- ${GIT_BRANCH}"
printf '\033]0;%s\007' "${TITLE}"

# Print colorful status line
if [ -n "${GIT_BRANCH}" ]; then
  case "${GIT_STATUS_COLOR}" in
    red)    COLOR='\033[1;31m' ;;
    yellow) COLOR='\033[1;33m' ;;
    green)  COLOR='\033[1;32m' ;;
    *)      COLOR='\033[0m' ;;
  esac
  RESET='\033[0m'
  echo ""
  echo -e "  ${FOLDER_NAME} -- ${COLOR}${GIT_BRANCH}${RESET}"
  echo ""
fi

echo "[run] Using workspace: ${PROJECT_DIR}"
echo "[run] Using env file: ${ENV_FILE}"
echo "[run] Using config dir: ${CLAUDE_CONFIG_DIR}"
echo "[run] Loop id: ${RALPH_LOOP_ID}"

# Refresh Claude OAuth token from macOS Keychain before starting container
if [[ "$(uname)" == "Darwin" ]]; then
  SYNC_SCRIPT="${SCRIPT_DIR}/docker_setup/sync-claude-token-from-keychain.sh"
  if [ -x "${SYNC_SCRIPT}" ]; then
    "${SYNC_SCRIPT}" "${CLAUDE_CONFIG_DIR}" || echo "[run] Warning: Token sync failed. You may need to /login inside the container."
  fi
fi

# Ensure shared credentials volume exists
if ! docker volume inspect "${CLAUDE_CREDS_VOLUME}" >/dev/null 2>&1; then
  echo "[run] Creating shared credentials volume '${CLAUDE_CREDS_VOLUME}'..."
  docker volume create "${CLAUDE_CREDS_VOLUME}"
fi

# Ensure this project's npm-global volume exists (holds the Claude Code install
# so the per-start update is incremental). A fresh/empty volume is auto-seeded
# from the image's /home/app/.npm-global on first mount.
if ! docker volume inspect "${NPM_VOLUME}" >/dev/null 2>&1; then
  echo "[run] Creating npm-global volume '${NPM_VOLUME}'..."
  docker volume create "${NPM_VOLUME}"
fi

# Ensure the shared pi agent home volume exists (pi's login, trust and sessions).
# Never reset by --build, so a rebuild keeps the ChatGPT login.
if ! docker volume inspect "${PI_AGENT_VOLUME}" >/dev/null 2>&1; then
  echo "[run] Creating pi agent volume '${PI_AGENT_VOLUME}'..."
  docker volume create "${PI_AGENT_VOLUME}"
fi

# Detect host OS for Docker socket handling
DOCKER_OPTS=""
if [[ "$(uname)" == "Darwin" ]]; then
  DOCKER_OPTS="-e DOCKER_HOST=unix:///var/run/docker.sock"
fi

# Shared Claude auto memory: one folder every DesignRalph clone's container
# reads and writes, so a lesson learned in one clone is known in all. Only this
# project's clones mount it. Each clone's .claude-container-config/settings.json
# points autoMemoryDirectory here.
CLAUDE_MEMORY_DIR="$(dirname "${PROJECT_DIR}")/claude-memory"
mkdir -p "${CLAUDE_MEMORY_DIR}"

# Shared reference projects. Create it so Docker doesn't make a root-owned
# folder on first mount.
REFERENCE_DIR="$(dirname "${PROJECT_DIR}")/reference-projects"
mkdir -p "${REFERENCE_DIR}"

# Mount at the same path as host so Docker volume mounts from within
# the container use paths that exist on the host.
# Also mount shared reference projects (read only). reference-projects/ inside
# the project is a symlink to ../reference-projects. Without this mount the
# symlink target is outside the container's view and would not resolve.
# The shared Claude memory is writable, since every clone saves notes there.
docker run --rm -it \
  --network host \
  --entrypoint "${SCRIPT_DIR}/docker-entrypoint.sh" \
  --env-file "${ENV_FILE}" \
  -v "${PROJECT_DIR}:${PROJECT_DIR}" \
  -w "${PROJECT_DIR}" \
  -v "${REFERENCE_DIR}:${REFERENCE_DIR}:ro" \
  -v "${CLAUDE_MEMORY_DIR}:${CLAUDE_MEMORY_DIR}" \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v "${CLAUDE_CONFIG_DIR}:/home/app/.claude" \
  -v "${CLAUDE_CREDS_VOLUME}:/home/app/.claude-persist" \
  -v "${NPM_VOLUME}:/home/app/.npm-global" \
  -v "${PI_AGENT_VOLUME}:${PI_AGENT_HOME}" \
  -e PLATFORM=devcontainer \
  -e RALPH_LOOP_ID="${RALPH_LOOP_ID}" \
  -e PEON_RELAY_HOST="${PEON_RELAY_HOST}" \
  -e PEON_RELAY_PORT="${PEON_RELAY_PORT}" \
  ${DOCKER_OPTS} \
  "${IMAGE_NAME}" \
  bash -c "${SCRIPT_DIR}/docker_setup/update-claude-code.sh; ${SCRIPT_DIR}/docker_setup/update-pi.sh; ${SCRIPT_DIR}/docker_setup/install-statusline.sh && exec /bin/bash"
