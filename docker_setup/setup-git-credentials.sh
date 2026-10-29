#!/usr/bin/env bash
# Configure git credentials and GitHub CLI authentication.
# Reads GIT_TOKEN (or GITHUB_TOKEN) and GIT_USERNAME from the environment.
set -euo pipefail

GIT_TOKEN="${GIT_TOKEN:-${GITHUB_TOKEN:-}}"
GIT_USERNAME="${GIT_USERNAME:-${DEFAULT_GIT_USERNAME}}"

if [ -n "${GIT_TOKEN}" ]; then
  export GH_TOKEN="${GIT_TOKEN}"
  # The helper reads the token from the environment each time git asks, so
  # the token is never written to ~/.gitconfig. GIT_TOKEN comes from
  # --env-file, so shells opened with `docker exec` have it too.
  # shellcheck disable=SC2016 # expanded by git's shell at use, not here
  helper='!f() { test "$1" = get || return 0; echo "username=${GIT_USERNAME:-x-access-token}"; echo "password=${GH_TOKEN:-${GIT_TOKEN:-}}"; }; f'
  gosu app git config --global credential.https://github.com.helper "${helper}"
  echo "[git-credentials] Configured git + GitHub CLI authentication"
fi
