#!/usr/bin/env bash
# Fix Docker socket access for the app user on Docker Desktop.
#
# The bind-mounted /var/run/docker.sock arrives with the HOST's docker GID,
# which usually differs from whatever GID we created inside the container.
# Trying to chgrp the socket inside the container is unreliable on Docker
# Desktop bind-mounts (the change often doesn't propagate). Instead we
# realign the container's group identities to match the socket's GID, then
# rely on the app user's group membership.
#
# Runs as root via the entrypoint, before `gosu app` swaps users — gosu
# reads /etc/group fresh, so the updated memberships take effect for the
# new shell.
set -euo pipefail

if [ ! -S /var/run/docker.sock ]; then
  return 0
fi

SOCKET_GID=$(stat -c '%g' /var/run/docker.sock 2>/dev/null || echo "")
CONTAINER_DOCKER_GID=$(getent group docker | cut -d: -f3 2>/dev/null || echo "")

if [ -z "${SOCKET_GID}" ]; then
  echo "[docker-socket] could not stat socket, skipping"
  return 0
fi

if [ "${SOCKET_GID}" = "${CONTAINER_DOCKER_GID}" ]; then
  echo "[docker-socket] GIDs already match (${SOCKET_GID})"
  return 0
fi

EXISTING_GROUP=$(getent group "${SOCKET_GID}" | cut -d: -f1 2>/dev/null || echo "")

if [ -n "${EXISTING_GROUP}" ]; then
  if ! id -nG app | tr ' ' '\n' | grep -qx "${EXISTING_GROUP}"; then
    usermod -aG "${EXISTING_GROUP}" app
  fi
  echo "[docker-socket] added app to existing group '${EXISTING_GROUP}' (GID ${SOCKET_GID})"
elif [ -n "${CONTAINER_DOCKER_GID}" ]; then
  groupmod -g "${SOCKET_GID}" docker
  echo "[docker-socket] renumbered docker group: ${CONTAINER_DOCKER_GID} -> ${SOCKET_GID}"
else
  groupadd -g "${SOCKET_GID}" docker
  usermod -aG docker app
  echo "[docker-socket] created docker group at GID ${SOCKET_GID} and added app"
fi
