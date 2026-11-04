#!/usr/bin/env python3
"""Turn the Ralph loop's shared flow logs into numbers. The counting half of /ralph-loop-retro.

Every loop pushes its log to origin/main as bootstrap/logs/flow-<loop id>.jsonl (see
bootstrap/ralph-loop-log.sh). This script reads all of them; the retro reads its output, so no one
tallies JSON lines by eye, which goes wrong silently.

  python3 bootstrap/ralph_flow.py --verify
      Exit 1 on a malformed line. Reports events that share an id.
  python3 bootstrap/ralph_flow.py --snapshot [--with-gh] [--all]
      Compute metrics for the events since the previous snapshot (--all: every event), print
      them with the agents' notes, blocked reasons and a per-issue table, and append one row
      to AI-Info/workflow-retrospectives/ralph-flow-ledger.jsonl. --with-gh adds cycle, queue
      and flow-efficiency times from GitHub (one gh call per closed issue).
  python3 bootstrap/ralph_flow.py --stats [--since RUN_ID]
      Compare the newest ledger row with an earlier one (default: the row before it).

Add --local to read bootstrap/logs/ from the working tree instead of origin/main.
"""
import argparse
import json
import subprocess
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LEDGER = ROOT / "AI-Info" / "workflow-retrospectives" / "ralph-flow-ledger.jsonl"
LOG_DIR = "bootstrap/logs"
REQUIRED = ("id", "ts", "loop", "phase")

# Ledger columns, in print order. Rates are 0..1, times are seconds unless named _h (hours).
METRICS = [
    "loops", "iterations", "exited", "seam_kill", "cap_fire", "cap_fire_rate", "seam_kill_rate",
    "elapsed_p50", "elapsed_p85", "issues_done", "iters_per_issue_p50", "iters_per_issue_p85",
    "gate_runs", "gate_pass_rate", "gate_s_p50", "blocked", "blocked_rate",
    "subagent_starts", "subagents_killed", "subagent_kill_rate", "seam_dispatch", "seam_commit",
    "e2e_worker_runs", "e2e_runs_per_issue",
    "picker_s_p50", "waits", "notes", "throughput_per_day",
    "cycle_h_p50", "queue_h_p50", "work_h_p50", "flow_eff_p50",
]


def git(*args):
    return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True, check=False)


def read_logs(local):
    """Return {path: text} for every loop's log."""
    if local:
        return {str(p.relative_to(ROOT)): p.read_text() for p in sorted((ROOT / LOG_DIR).glob("flow-*.jsonl"))}
    git("fetch", "-q", "origin", "main")
    names = git("ls-tree", "--name-only", "origin/main", LOG_DIR + "/").stdout.split()
    return {n: git("show", f"origin/main:{n}").stdout for n in names if n.endswith(".jsonl")}


def parse(logs):
    events, problems = [], []
    for path, text in logs.items():
        for no, line in enumerate(text.splitlines(), 1):
            if not line.strip():
                continue
            try:
                ev = json.loads(line)
                if not isinstance(ev, dict) or any(k not in ev for k in REQUIRED):
                    raise ValueError("missing " + ", ".join(k for k in REQUIRED if k not in ev))
                ev["_t"] = ts(ev["ts"])
            except (ValueError, TypeError) as err:
                problems.append(f"{path}:{no}: {err}")
                continue
            events.append(ev)
    events.sort(key=lambda e: e["_t"])
    return events, problems


def ts(s):
    return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)


def pct(xs, q):
    xs = sorted(x for x in xs if x is not None)
    if not xs:
        return None
    k = (len(xs) - 1) * q
    lo = int(k)
    hi = min(lo + 1, len(xs) - 1)
    return round(xs[lo] + (xs[hi] - xs[lo]) * (k - lo), 2)


def ratio(a, b):
    return round(a / b, 3) if b else None


def gh_times(issue):
    out = subprocess.run(["gh", "issue", "view", str(issue), "--json", "createdAt,closedAt"],
                         capture_output=True, text=True, check=False)
    if out.returncode != 0:
        return None, None
    data = json.loads(out.stdout)
    created = datetime.fromisoformat(data["createdAt"].replace("Z", "+00:00"))
    closed = data.get("closedAt")
    return created, datetime.fromisoformat(closed.replace("Z", "+00:00")) if closed else None


def compute(window, all_events, with_gh):
    by = defaultdict(list)
    for e in window:
        by[e["phase"]].append(e)
    iters = by["iteration"]
    outcomes = defaultdict(int)
    for e in iters:
        outcomes[e.get("outcome", "exited")] += 1
    done = [e for e in by["issue_done"] if e.get("gate_pass") is True]
    done_issues = sorted({e["issue"] for e in done})
    # Iterations per done issue count every iteration of that issue, also those before the window.
    iters_of = defaultdict(list)
    for e in all_events:
        if e["phase"] == "iteration":
            iters_of[e["issue"]].append(e)
    stops = {e.get("agent_id") for e in by["subagent_stop"]}
    killed = [e for e in by["subagent_start"] if e.get("agent_id") not in stops]
    e2e_runs = [e for e in by["subagent_start"] if e.get("agent_type") == "ralph-e2e-worker"]
    span_days = max((window[-1]["_t"] - window[0]["_t"]).total_seconds() / 86400, 1 / 24) if window else None
    m = {
        "loops": len({e["loop"] for e in window}),
        "iterations": len(iters),
        "exited": outcomes["exited"],
        "seam_kill": outcomes["seam_kill"],
        "cap_fire": outcomes["cap_fire"],
        "cap_fire_rate": ratio(outcomes["cap_fire"], len(iters)),
        "seam_kill_rate": ratio(outcomes["seam_kill"], len(iters)),
        "elapsed_p50": pct([e.get("elapsed_s") for e in iters], 0.5),
        "elapsed_p85": pct([e.get("elapsed_s") for e in iters], 0.85),
        "issues_done": len(done_issues),
        "iters_per_issue_p50": pct([len(iters_of[i]) for i in done_issues], 0.5),
        "iters_per_issue_p85": pct([len(iters_of[i]) for i in done_issues], 0.85),
        "gate_runs": len(by["issue_done"]),
        "gate_pass_rate": ratio(len(done), len(by["issue_done"])),
        "gate_s_p50": pct([e.get("gate_s") for e in by["issue_done"]], 0.5),
        "blocked": len(by["blocked"]),
        "blocked_rate": ratio(len(by["blocked"]), len(done_issues) + len(by["blocked"])),
        "subagent_starts": len(by["subagent_start"]),
        "subagents_killed": len(killed),
        "subagent_kill_rate": ratio(len(killed), len(by["subagent_start"])),
        "seam_dispatch": sum(1 for e in by["seam_kill"] if e.get("seam") == "dispatch"),
        "seam_commit": sum(1 for e in by["seam_kill"] if e.get("seam") == "commit"),
        "e2e_worker_runs": len(e2e_runs),
        "e2e_runs_per_issue": ratio(len(e2e_runs), len(done_issues)),
        "picker_s_p50": pct([e.get("picker_s") for e in by["picker"]], 0.5),
        "waits": sum(1 for e in by["picker"] if e.get("status") == "wait"),
        "notes": len(by["note"]),
        "throughput_per_day": round(len(done_issues) / span_days, 2) if span_days else None,
        "cycle_h_p50": None, "queue_h_p50": None, "work_h_p50": None, "flow_eff_p50": None,
    }
    if with_gh and done_issues:
        cycle, queue, work, eff = [], [], [], []
        for issue in done_issues:
            created, closed = gh_times(issue)
            if not created or not closed:
                continue
            first_pick = next((e["_t"] for e in all_events
                               if e["phase"] == "picker" and e["issue"] == issue and e.get("status") == "found"), None)
            worked = sum(e.get("elapsed_s", 0) for e in iters_of[issue]) / 3600
            c = (closed - created).total_seconds() / 3600
            cycle.append(c)
            work.append(worked)
            eff.append(worked / c if c else None)
            if first_pick:
                queue.append((first_pick - created).total_seconds() / 3600)
        m.update(cycle_h_p50=pct(cycle, 0.5), queue_h_p50=pct(queue, 0.5),
                 work_h_p50=pct(work, 0.5), flow_eff_p50=pct(eff, 0.5))
    return m


def print_metrics(m):
    for k in METRICS:
        print(f"  {k:<22} {'-' if m.get(k) is None else m[k]}")


def print_detail(window, all_events):
    notes = [e for e in window if e["phase"] == "note"]
    blocked = [e for e in window if e["phase"] == "blocked"]
    if notes:
        print("\nAgent notes:")
        for e in notes:
            print(f"  #{e['issue']} (loop {e['loop']}, {e['ts']}): {e.get('text', '')}")
    if blocked:
        print("\nBlocked:")
        for e in blocked:
            print(f"  #{e['issue']} (PRD #{e.get('prd', '?')}, loop {e['loop']}): {e.get('reason', '')}")
    rows = defaultdict(lambda: {"prd": "", "iters": 0, "outcomes": defaultdict(int), "end": "open"})
    for e in all_events:
        if not e.get("issue"):
            continue
        r = rows[e["issue"]]
        r["prd"] = e.get("prd") or r["prd"]
        if e["phase"] == "iteration":
            r["iters"] += 1
            r["outcomes"][e.get("outcome", "exited")] += 1
        elif e["phase"] == "issue_done" and e.get("gate_pass") is True:
            r["end"] = "done"
        elif e["phase"] == "blocked":
            r["end"] = "blocked"
    touched = {e["issue"] for e in window if e.get("issue")}
    if touched:
        print("\nPer issue (all iterations, issues active in this window):")
        print("  issue  prd   iters  exited seam cap   end")
        for issue in sorted(touched, key=lambda i: int(i) if str(i).isdigit() else 0):
            r = rows[issue]
            o = r["outcomes"]
            print(f"  #{issue:<5} #{r['prd']:<4} {r['iters']:>5}  {o['exited']:>6} {o['seam_kill']:>4} "
                  f"{o['cap_fire']:>3}   {r['end']}")


def load_ledger():
    if not LEDGER.exists():
        return []
    return [json.loads(line) for line in LEDGER.read_text().splitlines() if line.strip()]


def cmd_verify(events, problems):
    ids = defaultdict(list)
    for e in events:
        ids[e["id"]].append(e)
    shared = [i for i, evs in ids.items() if len(evs) > 1]
    print(f"{len(events)} events, {len(problems)} malformed lines, {len(shared)} shared ids")
    for p in problems:
        print("  MALFORMED", p)
    for i in shared[:20]:
        print("  SHARED ID", i)
    return 1 if problems else 0


def cmd_snapshot(events, with_gh, all_events_window):
    ledger = load_ledger()
    since = None if all_events_window or not ledger else ledger[-1]["until"]
    window = [e for e in events if since is None or e["ts"] > since]
    if not window:
        print(f"No events since {since}. Nothing to snapshot." if since else "No events logged yet. Nothing to snapshot.")
        return 0
    m = compute(window, events, with_gh)
    now = datetime.now(timezone.utc)
    row = {"run_id": now.strftime("%Y%m%d%H%M%S"), "date": now.strftime("%Y-%m-%d"),
           "since": window[0]["ts"], "until": window[-1]["ts"], "events": len(window), **m}
    print(f"Snapshot {row['run_id']}: {row['events']} events, {row['since']} to {row['until']}")
    print_metrics(m)
    print_detail(window, events)
    LEDGER.parent.mkdir(parents=True, exist_ok=True)
    with LEDGER.open("a") as f:
        f.write(json.dumps(row) + "\n")
    print(f"\nAppended to {LEDGER.relative_to(ROOT)}")
    return 0


def cmd_stats(since_id):
    ledger = load_ledger()
    if len(ledger) < 2:
        print("Need at least two snapshots to compare." if ledger else "No snapshots yet.")
        return 0
    now = ledger[-1]
    then = next((r for r in ledger if r["run_id"] == since_id), None) if since_id else ledger[-2]
    if then is None:
        print(f"No snapshot with run_id {since_id}.")
        return 1
    print(f"{'metric':<22} {then['run_id']:>15} {now['run_id']:>15}   delta")
    for k in METRICS:
        a, b = then.get(k), now.get(k)
        delta = round(b - a, 3) if isinstance(a, (int, float)) and isinstance(b, (int, float)) else ""
        print(f"{k:<22} {'-' if a is None else a:>15} {'-' if b is None else b:>15}   {delta}")
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = ap.add_mutually_exclusive_group(required=True)
    mode.add_argument("--verify", action="store_true")
    mode.add_argument("--snapshot", action="store_true")
    mode.add_argument("--stats", action="store_true")
    ap.add_argument("--with-gh", action="store_true")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--since")
    ap.add_argument("--local", action="store_true")
    args = ap.parse_args()
    if args.stats:
        return cmd_stats(args.since)
    events, problems = parse(read_logs(args.local))
    if args.verify:
        return cmd_verify(events, problems)
    if problems:
        print(f"{len(problems)} malformed lines skipped; run --verify for the list.", file=sys.stderr)
    return cmd_snapshot(events, args.with_gh, args.all)


if __name__ == "__main__":
    sys.exit(main())
