#!/usr/bin/env python3
"""Linux process-group supervisor for one fresh Pi child.

The TypeScript extension owns policy and transcript parsing. This small native
supervisor owns descendants: it requests SIGTERM when its parent dies, puts the
child in its own process group, and escalates the complete group on termination.
It intentionally writes an independent terminal result so a SIGKILLed parent
cannot fabricate a successful child completion.
"""

from __future__ import annotations

import argparse
import ctypes
import json
import os
import signal
import subprocess
import sys
import threading
import time
from pathlib import Path
from types import FrameType
from typing import BinaryIO, TypeAlias

JsonValue: TypeAlias = (
    None | bool | int | float | str | list["JsonValue"] | dict[str, "JsonValue"]
)

PR_SET_PDEATHSIG = 1
GRACE_SECONDS = 5.0

child: subprocess.Popen[bytes] | None = None
termination_reason: str | None = None


def atomic_json(path: Path, payload: dict[str, JsonValue]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    with temp.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, sort_keys=True)
        handle.write("\n")
        handle.flush()
        os.fsync(handle.fileno())
    os.replace(temp, path)


def set_parent_death_signal() -> None:
    if sys.platform != "linux":
        raise RuntimeError("ralph subagent supervisor requires Linux PR_SET_PDEATHSIG")
    libc = ctypes.CDLL(None, use_errno=True)
    if libc.prctl(PR_SET_PDEATHSIG, signal.SIGTERM, 0, 0, 0) != 0:
        err = ctypes.get_errno()
        raise OSError(err, os.strerror(err))


def request_termination(signum: int, _frame: FrameType | None) -> None:
    global termination_reason
    termination_reason = signal.Signals(signum).name.lower()


def pump(source: BinaryIO, destination: BinaryIO) -> None:
    try:
        read = getattr(source, "read1", source.read)
        while True:
            chunk = read(65536)
            if not chunk:
                return
            destination.write(chunk)
            destination.flush()
    except (BrokenPipeError, OSError):
        return


def close_stdin_when_done(source: BinaryIO, destination: BinaryIO) -> None:
    try:
        pump(source, destination)
    finally:
        try:
            destination.close()
        except OSError:
            pass


def terminate_process_group(proc: subprocess.Popen[bytes]) -> None:
    try:
        os.killpg(proc.pid, signal.SIGTERM)
    except ProcessLookupError:
        return

    deadline = time.monotonic() + GRACE_SECONDS
    while proc.poll() is None and time.monotonic() < deadline:
        time.sleep(0.05)
    # The leader exiting does not prove its descendants exited. Always reap the remaining
    # group, including children that ignore TERM after their leader has already died.
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass


def main() -> int:
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--result", required=True)
    parser.add_argument("--cwd", required=True)
    parser.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if not args.command or args.command[0] != "--" or len(args.command) < 2:
        raise SystemExit(
            "usage: supervisor.py --result PATH --cwd PATH -- COMMAND [ARGS...]"
        )

    result_path = Path(args.result)
    command = args.command[1:]
    started_at = time.time()
    set_parent_death_signal()
    signal.signal(signal.SIGTERM, request_termination)
    signal.signal(signal.SIGHUP, request_termination)
    signal.signal(signal.SIGINT, request_termination)

    global child
    try:
        child = subprocess.Popen(
            command,
            cwd=args.cwd,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            start_new_session=True,
        )
    except BaseException as exc:
        atomic_json(
            result_path,
            {
                "schemaVersion": 1,
                "status": "spawn_failed",
                "startedAt": started_at,
                "finishedAt": time.time(),
                "error": str(exc),
            },
        )
        raise

    assert (
        child.stdin is not None
        and child.stdout is not None
        and child.stderr is not None
    )
    stdin_thread = threading.Thread(
        target=close_stdin_when_done, args=(sys.stdin.buffer, child.stdin), daemon=True
    )
    stdout_thread = threading.Thread(
        target=pump, args=(child.stdout, sys.stdout.buffer), daemon=True
    )
    stderr_thread = threading.Thread(
        target=pump, args=(child.stderr, sys.stderr.buffer), daemon=True
    )
    for thread in (stdin_thread, stdout_thread, stderr_thread):
        thread.start()

    while child.poll() is None:
        if termination_reason:
            terminate_process_group(child)
            break
        time.sleep(0.05)

    returncode = child.wait()
    stdout_thread.join(timeout=1)
    stderr_thread.join(timeout=1)
    status = (
        "aborted"
        if termination_reason
        else ("completed" if returncode == 0 else "failed")
    )
    atomic_json(
        result_path,
        {
            "schemaVersion": 1,
            "status": status,
            "termination": termination_reason,
            "childPid": child.pid,
            "processGroupId": child.pid,
            "exitCode": returncode,
            "startedAt": started_at,
            "finishedAt": time.time(),
        },
    )
    # Propagate real child status. An external parent SIGTERM has already been
    # recorded as aborted and must not be mistaken for normal success.
    return returncode if not termination_reason else 128 + signal.SIGTERM


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"ralph subagent supervisor failed: {error}", file=sys.stderr)
        raise
