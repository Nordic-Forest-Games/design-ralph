#!/usr/bin/env bash
# Git settings for working on the bind-mounted project.
#
# Docker Desktop's bind mount gives a file a new inode number a few ms after
# it is deleted and re-created, which is how git writes every file it checks
# out. With the default stat check, git then sees files it just wrote as
# locally modified, and a rebase stops with "would be overwritten". minimal
# leaves the inode out of the check (and uid/gid, ctime, sub-second mtime),
# keeping size and mtime. Set here, not in .git/config, which the host's git
# shares.
set -euo pipefail

gosu app git config --global core.checkStat minimal
echo "[git-config] core.checkStat=minimal (the bind mount renumbers inodes)"

# The container's home is not persisted, so set the commit author on every start.
gosu app git config --global user.name "CA Ewerbring"
gosu app git config --global user.email "ca@nordicforestgames.com"
