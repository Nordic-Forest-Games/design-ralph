#!/usr/bin/env bash
#
# bootstrap/ralph-loop-kill-self.sh: shared helper, meant to be SOURCED.
#
# Defines ralph_kill_iteration: end the current Ralph iteration now by SIGKILLing the claude
# process that owns it. The done script, the blocked script and the seam kill hook all use it,
# so the one kill mechanism lives here.
#
# Why a token and not pkill: the container has no procps, so pkill and pgrep don't exist (the
# old `pkill || true` silently did nothing and every iteration ran to its cap). Matching on a
# command line would also be wrong: `--dangerously-skip-permissions` is on the loop's launch
# line AND on every interactive `cdv` session (docker_setup/setup-shell.sh), so a match could
# kill a human's session.
#
# So ralph-loop.sh mints a fresh RALPH_ITER_TOKEN per iteration and injects it with `env`,
# AFTER the `timeout` wrapper, into the claude process only. That gives three properties:
#   * an interactive session carries no token and can never be a target;
#   * the token is inherited, so every descendant has it, and the topmost ancestor that
#     carries it is exactly the loop's claude (never `timeout`, which would orphan claude);
#   * a fresh value per iteration stops a late caller from ending the NEXT iteration.
# The walk up our own /proc ancestry stops at the first ancestor without the token.

# Print the pid this iteration would SIGKILL, or nothing. Sends no signal.
ralph_kill_target() {
  local token pid=$$ ppid target=""
  token=$(tr '\0' '\n' < "/proc/$$/environ" 2>/dev/null | sed -n 's/^RALPH_ITER_TOKEN=//p' | head -n1) || token=""
  # No token: not inside a Ralph iteration (interactive session, a test). Nothing to end.
  [[ -n "$token" ]] || return 0
  while [[ "${pid:-0}" -gt 1 ]]; do
    ppid=$(awk '/^PPid:/{print $2}' "/proc/$pid/status" 2>/dev/null) || break
    [[ -n "${ppid:-}" && "$ppid" != "0" ]] || break
    tr '\0' '\n' < "/proc/$ppid/environ" 2>/dev/null | grep -qxF "RALPH_ITER_TOKEN=$token" || break
    target=$ppid
    pid=$ppid
  done
  [[ -n "$target" ]] && printf '%s\n' "$target"
  return 0
}

# End the iteration now instead of idling until the hard ceiling's SIGKILL.
ralph_kill_iteration() {
  local target
  target=$(ralph_kill_target) || target=""
  if [[ -n "$target" ]]; then
    kill -KILL "$target" 2>/dev/null || true
  elif grep -qa 'RALPH_ITER_TOKEN=' "/proc/$$/environ" 2>/dev/null; then
    # Held a token but found no carrier. Fail safe (kill nothing) but say so, or it shows up
    # as an unexplained cap_fire in the flow log.
    echo "ralph-kill-self: iteration token set but no owning claude found; leaving the cap to fire." >&2
  fi
  return 0
}
