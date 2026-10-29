# Peon-Ping Docker VM Debugging Guide

Collected from debugging session on 2026-02-26.

## Common Failure Points (in order of likelihood)

### 1. Relay not running on Mac host

The relay process can die silently. The PID file becomes stale, so `peon relay --status` falsely reports "already running" when the actual PID belongs to an unrelated macOS process.

**Diagnose:**

```bash
# Check if relay is ACTUALLY running (not just stale PID)
lsof -i :19998
# If nothing shows up, the relay is dead regardless of what --status says
```

**Fix:**

```bash
peon relay --stop 2>/dev/null; peon relay --daemon
```

### 2. Symlink 403 bug (relay receives requests but no sound plays)

**Symptom:** Desktop notifications appear, but no audio plays. Relay log shows `code 403, message Forbidden`.

**Root cause:** Homebrew installs peon-ping with `~/.claude/hooks/peon-ping/packs` as a symlink to `/Users/ca_ai/.openpeon/packs`. The relay's path traversal protection uses `os.path.realpath()` to resolve the full file path. The resolved path (e.g. `/Users/ca_ai/.openpeon/packs/peon/sounds/file.wav`) no longer starts with the PEON_DIR (`/Users/ca_ai/.claude/hooks/peon-ping/`), so the relay rejects it as a path traversal attempt.

**Diagnose:**

```bash
# Check if packs is a symlink
ls -la ~/.claude/hooks/peon-ping/packs
# If it shows -> /Users/ca_ai/.openpeon/packs, that's the problem

# Check relay log for 403s
tail -20 ~/.claude/hooks/peon-ping/.relay.log
```

**Fix:**

```bash
cd ~/.claude/hooks/peon-ping && rm packs && cp -r /Users/ca_ai/.openpeon/packs .
peon relay --stop && peon relay --daemon
```

**Warning:** `brew upgrade peon-ping` may recreate the symlink. Run the fix again after upgrades.

### 3. Missing peon-ping in Dockerfile

**Symptom:** No sound, no hook errors. The container simply has no peon-ping files.

**Root cause:** The `~/.claude` volume mount overwrites whatever was installed at build time. The Dockerfile needs to install peon-ping, back it up to `/opt/peon-ping-backup`, and the entrypoint needs to restore it.

**Required Dockerfile additions** (after Claude Code install):

```dockerfile
# Install audio player for peon-ping (aplay from alsa-utils)
USER root
RUN apt-get update \
  && apt-get install -y --no-install-recommends alsa-utils \
  && rm -rf /var/lib/apt/lists/*

# Install peon-ping for terminal notifications (relay mode)
USER app
RUN mkdir -p /home/app/.claude \
  && curl -fsSL https://raw.githubusercontent.com/PeonPing/peon-ping/main/install.sh | bash -s -- --packs=peon \
  || true
# Backup peon-ping installation (volume mount will overwrite ~/.claude at runtime)
USER root
RUN cp -a /home/app/.claude /opt/peon-ping-backup 2>/dev/null || true
```

**Required docker-entrypoint.sh addition** (before `exec gosu app "$@"`):

```bash
# Restore peon-ping into mounted .claude dir (build installs to image, but volume mount overwrites)
PEON_BACKUP="/opt/peon-ping-backup"
if [ -d "${PEON_BACKUP}/hooks/peon-ping" ] && [ ! -d "${CLAUDE_LOCAL}/hooks/peon-ping" ]; then
  echo "[entrypoint] Restoring peon-ping installation..."
  cp -a "${PEON_BACKUP}/hooks" "${CLAUDE_LOCAL}/"
  if [ -f "${PEON_BACKUP}/settings.json" ]; then
    if [ ! -f "${CLAUDE_LOCAL}/settings.json" ] || [ ! -s "${CLAUDE_LOCAL}/settings.json" ]; then
      cp "${PEON_BACKUP}/settings.json" "${CLAUDE_LOCAL}/settings.json"
    else
      jq -s '.[0] * {hooks: (.[0].hooks // {} | to_entries + (.[1].hooks // {} | to_entries) | group_by(.key) | map({key: .[0].key, value: [.[] | .value[]] | unique}) | from_entries)}' \
        "${CLAUDE_LOCAL}/settings.json" "${PEON_BACKUP}/settings.json" > "${CLAUDE_LOCAL}/settings.json.tmp" \
        && mv "${CLAUDE_LOCAL}/settings.json.tmp" "${CLAUDE_LOCAL}/settings.json" \
        || cp "${PEON_BACKUP}/settings.json" "${CLAUDE_LOCAL}/settings.json"
    fi
  fi
  chown -R app:app "${CLAUDE_LOCAL}"
  echo "[entrypoint] peon-ping restored"
fi
```

### 4. Missing relay environment variables in run-claude.sh

**Symptom:** Peon-ping is installed, hooks fire, but peon.sh tries to play audio locally inside the container instead of routing to the Mac relay.

**Root cause:** The hook commands in settings.json call peon.sh without `PLATFORM=devcontainer` or relay host/port env vars. Without these, peon.sh detects `linux` platform and tries local playback (which fails silently in a headless container).

**Fix:** Add env vars to `docker run` in run-claude.sh:

```bash
# Peon-ping relay: route audio from container to Mac host via HTTP relay on port 19998
docker run --rm -it \
  ...
  -e PLATFORM=devcontainer \
  -e PEON_RELAY_HOST=host.docker.internal \
  -e PEON_RELAY_PORT=19998 \
  ...
```

## Quick Verification Checklist

**On Mac host:**

```bash
lsof -i :19998                   # Relay listening?
peon preview                     # Local sound works?
ls -la ~/.claude/hooks/peon-ping/packs  # Symlink or real dir?
tail -5 ~/.claude/hooks/peon-ping/.relay.log  # Any 403s?
```

**Inside container:**

```bash
echo $PLATFORM                   # Should be "devcontainer"
echo $PEON_RELAY_HOST            # Should be "host.docker.internal"
ls ~/.claude/hooks/peon-ping/peon.sh  # Script exists?
curl -s http://host.docker.internal:19998/health  # Relay reachable?
```
