#!/usr/bin/env bash
# Dependency-free foundation regression suite; no GitHub writes or model calls.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
export PYTHONDONTWRITEBYTECODE=1
while IFS= read -r -d '' file; do bash -n "$file"; done < <(
  find bootstrap .claude/hooks -type f -name '*.sh' -print0
)
python3 -m unittest discover -s bootstrap -p 'test_*.py' -v
python3 -m unittest discover -s packages/skills/prd-to-slices/scripts -p 'test_*.py' -v
mapfile -t tests < <(find .pi/extensions -name '*.test.mjs' -type f | sort)
node --test "${tests[@]}"
