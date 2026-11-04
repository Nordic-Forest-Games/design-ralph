#!/usr/bin/env bash

# Extract blocker issue numbers from every "Blocked by" paragraph in an issue body.
# Looks for lines starting with "Blocked by" (optional leading #-prefix),
# skips blank lines right under them, then collects every #N until the next
# blank line or next header / hr. #N on the "Blocked by" line itself count.
# Scanning continues after each paragraph; a heading that ends one can begin the next.
# Regexes avoid interval expressions like #{0,6}: the container's awk is
# mawk, which doesn't support them, so they silently never match.
extract_blockers() {
  awk '
    BEGIN { in_section = 0; seen_content = 0 }
    in_section && /^[[:space:]]*$/ { if (seen_content) in_section = 0; next }
    in_section && (/^[[:space:]]*#+[[:space:]]/ || /^---/) { in_section = 0 }
    !in_section && /^[[:space:]]*#*[[:space:]]*[Bb]locked by/ {
      in_section = 1; seen_content = ($0 ~ /#[0-9]/); print; next
    }
    in_section { seen_content = 1; print }
  ' <<<"$1" | grep -oE '#[0-9]+' | tr -d '#' | sort -un || true
}
