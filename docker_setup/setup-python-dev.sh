#!/usr/bin/env bash
# Install Python package in development mode if pyproject.toml exists.
set -euo pipefail

if [ -f "${WORKSPACE}/pyproject.toml" ]; then
  echo "[python-dev] Installing package in development mode..."
  su - app -c "cd ${WORKSPACE} && pip install -e . --quiet" || true
fi
