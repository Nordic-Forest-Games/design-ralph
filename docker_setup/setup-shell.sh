#!/usr/bin/env bash
# Shell customizations for the app user (aliases, prompt tweaks, etc.)

echo "alias cdv='claude --dangerously-skip-permissions --verbose --effort xhigh'" >> /home/app/.bashrc
echo "[shell] Claude Code: effort=xhigh via --effort (agents keep their own), adaptive_thinking=off"
