#!/usr/bin/env python3
"""Run or resume one headless Claude Code stage without losing the session.

Recoverability is the point: the session id is persisted before Claude starts,
the raw event stream is teed to disk while it runs, and every ending -- success,
limit checkpoint, error, interrupt, timeout -- writes state instead of discarding it.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import signal
import subprocess
import tempfile
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path

# Anomaly detectors, not budgets: ~1.5-2x the maximum a healthy run was observed to
# reach. They should never fire on normal work; when they do, that is the signal.
DEFAULT_MAX_TURNS = 150
DEFAULT_MAX_BUDGET_USD = 20.0
DEFAULT_TIMEOUT_S = 2400
SIGINT_GRACE_S = 120

# Claude reports a spent ceiling as a result, not a crash. The work is on disk and
# the session resumes from where it stopped, so this is a decision point, not a failure.
CHECKPOINT_SUBTYPES = {"error_max_turns", "error_max_budget_usd"}
INTERRUPT_CODES = {130, 143, -signal.SIGINT, -signal.SIGTERM}
EXIT_CODES = {"completed": 0, "checkpoint": 2, "unavailable": 3}

CONTEXT_FIELDS = ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens")


def autocompact(value: str) -> str:
    """The CLI takes `auto` or a token ceiling. Validate the shape, pass it through unchanged."""
    if value == "auto" or (value.isdigit() and int(value) > 0):
        return value
    raise argparse.ArgumentTypeError("expects 'auto' or a positive token count")


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--repo", required=True, type=Path)
    p.add_argument("--prompt", required=True, type=Path)
    p.add_argument("--state", required=True, type=Path)
    p.add_argument("--output", required=True, type=Path)
    p.add_argument("--model", default="opus")
    p.add_argument("--effort", default="xhigh")
    p.add_argument("--permission-mode", default="acceptEdits")
    p.add_argument("--allow-tool", action="append", default=[])
    p.add_argument("--claude-bin", default="claude")
    p.add_argument("--events", type=Path, help="NDJSON event log (default: alongside --output)")
    p.add_argument("--goal-context", type=Path, help="controller-owned invariants for --append-system-prompt-file")
    p.add_argument("--max-turns", type=int, default=DEFAULT_MAX_TURNS, help="0 disables")
    p.add_argument("--max-budget-usd", type=float, default=DEFAULT_MAX_BUDGET_USD, help="0 disables")
    p.add_argument("--autocompact", type=autocompact, help="native autocompaction: 'auto' or a token ceiling")
    p.add_argument("--timeout", type=float, default=DEFAULT_TIMEOUT_S, help="wall-clock seconds; 0 disables")
    p.add_argument(
        "--allow-controller-artifacts-in-repo",
        action="store_true",
        help="unsafe override: allow prompt/state/log files inside Claude's writable repository",
    )
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--self-test", action="store_true")
    return p


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def load_state(path: Path) -> dict:
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or not isinstance(data.get("history", []), list):
        raise ValueError(f"Invalid state file: {path}")
    return data


def write_state(path: Path, state: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def controller_artifacts_in_repo(repo: Path, paths: dict[str, Path | None]) -> list[tuple[str, Path]]:
    """Return controller-owned paths that Claude could edit from its repository."""
    return [
        (name, path)
        for name, path in paths.items()
        if path is not None and (path == repo or repo in path.parents)
    ]


def prepare_session(state: dict, repo: Path, state_path: Path) -> bool:
    """Persist the session id before Claude runs. Returns True when it is resumable.

    A reserved-but-never-started id is reused with --session-id, not minted again:
    resuming an id Claude never created would fail.
    """
    state.setdefault("history", [])
    state["repo"] = str(repo)
    if state.get("session_id") and state.get("started"):
        return True
    state.setdefault("session_id", str(uuid.uuid4()))
    state.setdefault("created_at", now())
    state.setdefault("turn", 0)
    state["status"] = "starting"
    write_state(state_path, state)
    return False


def build_command(args: argparse.Namespace, prompt: str, state: dict, resume: bool) -> list[str]:
    cmd = [
        args.claude_bin,
        "-p",
        prompt,
        "--output-format",
        "stream-json",
        "--verbose",
        "--model",
        args.model,
        "--effort",
        args.effort,
        "--permission-mode",
        args.permission_mode,
    ]
    if args.allow_tool:
        cmd.extend(["--allowedTools", *args.allow_tool])
    if args.goal_context:
        cmd.extend(["--append-system-prompt-file", str(args.goal_context)])
    if args.max_turns:
        cmd.extend(["--max-turns", str(args.max_turns)])
    if args.max_budget_usd:
        cmd.extend(["--max-budget-usd", str(args.max_budget_usd)])
    if args.autocompact:
        cmd.extend(["--autocompact", args.autocompact])
    cmd.extend(["--resume", state["session_id"]] if resume else ["--session-id", state["session_id"]])
    return cmd


def new_seen() -> dict:
    return {"result": None, "init": None, "api_retries": 0, "rate_limit": None,
            "invalid_lines": 0, "lines": 0, "context_tokens": 0}


def consume_stream(lines, sink, seen: dict, on_init=None) -> dict:
    """Tee raw NDJSON to disk first, then parse. A bad line is recorded, never fatal.

    `seen` is mutated in place so evidence survives an interrupt raised mid-stream.
    """
    for line in lines:
        if not line.strip():
            continue
        sink.write(line if line.endswith("\n") else line + "\n")
        sink.flush()
        seen["lines"] += 1
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            event = None
        if not isinstance(event, dict):
            seen["invalid_lines"] += 1
            continue
        kind, sub = event.get("type"), event.get("subtype")
        if kind == "result":
            seen["result"] = event
        elif kind == "system" and sub == "init":
            first_init, seen["init"] = seen["init"] is None, event
            if first_init and on_init:
                on_init(event)
        elif kind == "system" and sub == "api_retry":
            seen["api_retries"] += 1
        elif kind == "rate_limit_event":
            info = event.get("rate_limit_info")
            if isinstance(info, dict):
                seen["rate_limit"] = info
        elif kind == "assistant":
            usage = (event.get("message") or {}).get("usage") or {}
            active = sum(int(usage.get(f) or 0) for f in CONTEXT_FIELDS)
            seen["context_tokens"] = max(seen["context_tokens"], active)
    return seen


def classify(result: dict | None, returncode: int, timed_out: bool, interrupted: bool = False) -> str:
    if timed_out:
        return "timed_out"
    if interrupted:
        return "interrupted"
    if result is None:
        return "interrupted" if returncode in INTERRUPT_CODES else "failed"
    if result.get("subtype") in CHECKPOINT_SUBTYPES:
        return "checkpoint"
    if result.get("is_error") or result.get("subtype") != "success":
        return "failed"
    return "completed"


def rate_limit_fields(info: dict | None) -> dict:
    """Normalize Claude's rate-limit event without guessing a reset time."""
    if not isinstance(info, dict):
        return {"rate_limit_status": None, "rate_limit_type": None, "rate_limit_reset_at": None}
    raw_reset = info.get("resetsAt")
    reset_at = None
    if isinstance(raw_reset, (int, float)):
        seconds = raw_reset / 1000 if raw_reset > 10_000_000_000 else raw_reset
        try:
            reset_at = datetime.fromtimestamp(seconds, timezone.utc).isoformat()
        except (OverflowError, OSError, ValueError):
            reset_at = None
    return {
        "rate_limit_status": info.get("status"),
        "rate_limit_type": info.get("rateLimitType"),
        "rate_limit_reset_at": reset_at,
    }


def claude_unavailable(result: dict | None, info: dict | None) -> bool:
    """Only classify provider evidence; ordinary execution failures stay failures."""
    status = str((info or {}).get("status") or "").lower()
    if status and status != "allowed":
        return True
    text = json.dumps(result or {}, ensure_ascii=False).lower()
    markers = ("rate_limit", "rate limit", "session limit", "five-hour limit",
               "5-hour limit", "usage limit", "subscription limit", "http 429")
    return any(marker in text for marker in markers)


def mark(state: dict, state_path: Path, **fields) -> None:
    """Atomic mid-run transition. Called at a few moments only, never per event."""
    state.update(fields)
    state["updated_at"] = now()
    write_state(state_path, state)


def graceful_stop(proc: subprocess.Popen) -> None:
    """SIGINT ends the current turn and leaves the session resumable. Kill only if it hangs."""
    if proc.poll() is not None:
        return
    proc.send_signal(signal.SIGINT)

    def kill_if_stuck() -> None:
        if proc.poll() is None:
            proc.kill()

    escalate = threading.Timer(SIGINT_GRACE_S, kill_if_stuck)
    escalate.daemon = True
    escalate.start()


def wait_quietly(proc: subprocess.Popen) -> int:
    """A second Ctrl-C must not escape before state is durable; the kill timer bounds this."""
    while True:
        try:
            return proc.wait()
        except KeyboardInterrupt:
            graceful_stop(proc)


def run_claude(cmd: list[str], repo: Path, state: dict, state_path: Path, events_path: Path,
               stderr_path: Path, timeout: float, seen: dict) -> tuple[int, bool, bool]:
    events_path.parent.mkdir(parents=True, exist_ok=True)
    stderr_path.parent.mkdir(parents=True, exist_ok=True)
    timed_out, interrupted = threading.Event(), threading.Event()

    def on_deadline() -> None:
        timed_out.set()
        graceful_stop(proc)

    def on_init(event: dict) -> None:
        # Spawning a process is not the same as Claude creating the session. Only this
        # event proves the id exists on disk and is therefore resumable.
        fields = {"status": "running", "started": True, "resumable": True}
        reported = event.get("session_id")
        if reported and reported != state.get("session_id"):
            fields["init_session_id"] = reported
        mark(state, state_path, **fields)

    # Append on both: a resumed turn extends the stage's log instead of erasing it.
    with events_path.open("a", encoding="utf-8") as sink, stderr_path.open("a", encoding="utf-8") as err:
        proc = subprocess.Popen(cmd, cwd=repo, text=True, stdout=subprocess.PIPE, stderr=err, bufsize=1)
        mark(state, state_path, status="running", pid=proc.pid, launched_at=now())
        timer = None
        if timeout:
            timer = threading.Timer(timeout, on_deadline)
            timer.daemon = True
            timer.start()
        try:
            consume_stream(iter(proc.stdout.readline, ""), sink, seen, on_init)
        except KeyboardInterrupt:
            interrupted.set()
            graceful_stop(proc)
            try:  # drain whatever the interrupted turn still emits; keep what we already have
                consume_stream(iter(proc.stdout.readline, ""), sink, seen, on_init)
            except (KeyboardInterrupt, OSError, ValueError):
                pass
        finally:
            if timer:
                timer.cancel()
            proc.stdout.close()
            returncode = wait_quietly(proc)
    return returncode, timed_out.is_set(), interrupted.is_set()


def record(state: dict, state_path: Path, output_path: Path, status: str,
           seen: dict, entry: dict) -> None:
    """Persist evidence for every ending, including the ones with no result event."""
    initialized = bool(state.get("started") or seen["init"])
    result = seen["result"] or {
        "type": "result",
        "subtype": status,
        "is_error": True,
        "session_id": state["session_id"],
        "result": None,
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    state.update({
        "status": status,
        "turn": entry["turn"],
        "updated_at": now(),
        "started": initialized,
        "resumable": initialized,
    })
    if status == "unavailable":
        state["handoff_required"] = True
        state["active_worker"] = "codex"
        state["claude_retry_at"] = entry.get("claude_retry_at")
    else:
        state.pop("handoff_required", None)
        state.pop("active_worker", None)
        state.pop("claude_retry_at", None)
    state.pop("pid", None)
    state.setdefault("history", []).append(entry)
    write_state(state_path, state)


def self_test() -> None:
    sid = "11111111-1111-4111-8111-111111111111"
    base = parser().parse_args(
        ["--repo", ".", "--prompt", "task.md", "--state", "state.json", "--output", "out.json"]
    )

    fresh = build_command(base, "do it", {"session_id": sid}, resume=False)
    assert fresh[:3] == ["claude", "-p", "do it"]
    assert fresh[fresh.index("--output-format") + 1] == "stream-json" and "--verbose" in fresh
    assert fresh[-2:] == ["--session-id", sid] and "--resume" not in fresh
    assert fresh[fresh.index("--model") + 1] == "opus"          # never silently switched
    assert fresh[fresh.index("--effort") + 1] == "xhigh"
    assert fresh[fresh.index("--permission-mode") + 1] == "acceptEdits"
    assert fresh[fresh.index("--max-turns") + 1] == str(DEFAULT_MAX_TURNS)
    assert fresh[fresh.index("--max-budget-usd") + 1] == str(DEFAULT_MAX_BUDGET_USD)
    assert "--autocompact" not in fresh and "--append-system-prompt-file" not in fresh

    resumed = build_command(base, "fix it", {"session_id": sid}, resume=True)
    assert resumed[2] == "fix it" and resumed[-2:] == ["--resume", sid]
    assert "--session-id" not in resumed

    def tune(*extra):
        return build_command(
            parser().parse_args([
                "--repo", ".", "--prompt", "task.md", "--state", "state.json",
                "--output", "out.json", "--goal-context", "goal.md",
                "--max-turns", "0", "--max-budget-usd", "0", "--allow-tool", "Bash(pytest:*)",
                *extra,
            ]),
            "go", {"session_id": sid}, resume=False,
        )

    tuned = tune("--autocompact", "120000")
    assert tuned[tuned.index("--append-system-prompt-file") + 1] == "goal.md"
    assert tuned[tuned.index("--allowedTools") + 1] == "Bash(pytest:*)"
    assert "--max-turns" not in tuned and "--max-budget-usd" not in tuned

    # The CLI takes either form; both must survive unchanged, and nothing else must.
    assert tuned[tuned.index("--autocompact") + 1] == "120000"
    auto = tune("--autocompact", "auto")
    assert auto[auto.index("--autocompact") + 1] == "auto"
    assert "--autocompact" not in tune()
    fable = tune("--model", "fable-5-configured-id")
    assert fable[fable.index("--model") + 1] == "fable-5-configured-id"
    for bad in ("0", "-5", "AUTO", "12k", ""):
        try:
            autocompact(bad)
        except argparse.ArgumentTypeError:
            continue
        raise AssertionError(f"--autocompact should reject {bad!r}")

    stream = [
        json.dumps({"type": "system", "subtype": "init", "session_id": sid}),
        "{ this line is not json",
        json.dumps({"type": "system", "subtype": "api_retry", "error": "rate_limit", "attempt": 1}),
        json.dumps({"type": "rate_limit_event", "rate_limit_info": {
            "status": "allowed", "resetsAt": 1787863800, "rateLimitType": "five_hour"}}),
        json.dumps({"type": "assistant", "message": {"usage": {
            "input_tokens": 10, "cache_creation_input_tokens": 0, "cache_read_input_tokens": 190000}}}),
        json.dumps({"type": "result", "subtype": "success", "is_error": False,
                    "session_id": sid, "num_turns": 7, "total_cost_usd": 1.5}),
    ]

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        events = tmp_dir / "events.jsonl"
        inits = []
        seen = new_seen()
        with events.open("a", encoding="utf-8") as sink:
            consume_stream(iter(stream), sink, seen, inits.append)
        assert len(events.read_text(encoding="utf-8").splitlines()) == len(stream)  # bad line kept
        assert seen["init"] and seen["api_retries"] == 1 and seen["invalid_lines"] == 1
        assert seen["rate_limit"]["rateLimitType"] == "five_hour"
        fields = rate_limit_fields(seen["rate_limit"])
        assert fields["rate_limit_reset_at"].startswith("2026-")
        assert not claude_unavailable(seen["result"], seen["rate_limit"])
        assert claude_unavailable({"is_error": True, "result": "You've hit your session limit"}, None)
        assert claude_unavailable(None, {"status": "rejected"})
        assert seen["result"]["num_turns"] == 7 and seen["context_tokens"] == 190010
        assert len(inits) == 1 and inits[0]["session_id"] == sid   # fires once, on init only

        # Ctrl-C mid-stream: everything already consumed must survive into `seen`.
        def exploding(items):
            yield from items
            raise KeyboardInterrupt

        partial = new_seen()
        try:
            with (tmp_dir / "partial.jsonl").open("a", encoding="utf-8") as sink:
                consume_stream(exploding(stream[:3]), sink, partial, None)
            raise AssertionError("KeyboardInterrupt should reach the caller")
        except KeyboardInterrupt:
            pass
        assert partial["lines"] == 3 and partial["init"] and partial["api_retries"] == 1
        assert partial["result"] is None
        assert len((tmp_dir / "partial.jsonl").read_text(encoding="utf-8").splitlines()) == 3

        assert classify(seen["result"], 0, False) == "completed"
        # A controller interrupt outranks whatever the child managed to emit.
        assert classify(seen["result"], 0, False, True) == "interrupted"
        assert classify(None, 0, False, True) == "interrupted"
        assert classify({"subtype": "error_max_turns", "is_error": True}, 1, False) == "checkpoint"
        assert classify({"subtype": "error_max_budget_usd", "is_error": True}, 1, False) == "checkpoint"
        assert classify({"subtype": "error_during_execution", "is_error": True}, 1, False) == "failed"
        assert classify(None, 143, False) == "interrupted"
        assert classify(None, 1, False) == "failed"
        assert classify(None, 130, True) == "timed_out"
        assert EXIT_CODES.get("checkpoint") == 2 and EXIT_CODES.get("failed", 1) == 1

        state_path, output_path = tmp_dir / "state.json", tmp_dir / "out.json"
        state: dict = {}
        assert prepare_session(state, tmp_dir, state_path) is False
        reserved = json.loads(state_path.read_text(encoding="utf-8"))
        assert reserved["status"] == "starting" and reserved["session_id"] == state["session_id"]
        assert not (tmp_dir / "state.json.tmp").exists()

        # A spawn that never produced a process must not leave the state at `starting`.
        record(state, state_path, output_path, "failed", new_seen(),
               {"turn": 1, "status": "failed", "exit_code": -1,
                "error": "FileNotFoundError: claude"})
        crashed_state = json.loads(state_path.read_text(encoding="utf-8"))
        assert crashed_state["status"] == "failed" and crashed_state["session_id"] == state["session_id"]
        assert crashed_state["started"] is False           # process never spawned, id unusable
        assert crashed_state["resumable"] is False
        assert prepare_session(crashed_state, tmp_dir, state_path) is False   # retry with --session-id
        assert crashed_state["session_id"] == state["session_id"]             # same id, not a new one
        assert crashed_state["history"][0]["error"].startswith("FileNotFoundError")

        # Live transitions: `running` with a PID at spawn, then `started` only on init.
        mark(state, state_path, status="running", pid=4321, launched_at=now())
        launched = json.loads(state_path.read_text(encoding="utf-8"))
        assert launched["status"] == "running" and launched["pid"] == 4321
        assert launched.get("started") is not True     # spawned is not initialized
        mark(state, state_path, status="running", started=True, resumable=True)
        assert json.loads(state_path.read_text(encoding="utf-8"))["started"] is True

        # A run that died after init must keep the id and the log.
        crashed = new_seen()
        crashed.update({"init": {"type": "system", "subtype": "init"}, "lines": 12})
        record(state, state_path, output_path, "interrupted", crashed,
               {"turn": 2, "status": "interrupted", "exit_code": 143})
        after = json.loads(state_path.read_text(encoding="utf-8"))
        assert after["session_id"] == reserved["session_id"]
        assert after["status"] == "interrupted" and after["started"] and after["resumable"]
        assert "pid" not in after                     # stale PID never outlives the process
        assert json.loads(output_path.read_text(encoding="utf-8"))["subtype"] == "interrupted"
        assert prepare_session(after, tmp_dir, state_path) is True   # now resumable

        # A spent ceiling is a checkpoint: same session, next turn continues it.
        checkpoint = new_seen()
        checkpoint.update({
            "result": {"type": "result", "subtype": "error_max_turns",
                       "is_error": True, "session_id": after["session_id"]},
            "lines": 40, "context_tokens": 150000,
        })
        record(after, state_path, output_path, "checkpoint", checkpoint,
               {"turn": 3, "status": "checkpoint", "exit_code": 1})
        final = json.loads(state_path.read_text(encoding="utf-8"))
        assert final["status"] == "checkpoint" and final["session_id"] == reserved["session_id"]
        assert [h["status"] for h in final["history"]] == ["failed", "interrupted", "checkpoint"]
        assert prepare_session(final, tmp_dir, state_path) is True

        # A provider limit is a durable handoff to Codex, with one known return time.
        record(final, state_path, output_path, "unavailable", new_seen(),
               {"turn": 4, "status": "unavailable", "exit_code": 3,
                "claude_retry_at": "2026-08-28T18:30:00+00:00"})
        handed_off = json.loads(state_path.read_text(encoding="utf-8"))
        assert handed_off["handoff_required"] is True
        assert handed_off["active_worker"] == "codex"
        assert handed_off["claude_retry_at"] == "2026-08-28T18:30:00+00:00"

        repo = tmp_dir / "implementation"
        repo.mkdir()
        outside = tmp_dir / "controller" / "run.md"
        assert controller_artifacts_in_repo(repo, {"state": outside}) == []
        assert controller_artifacts_in_repo(repo, {"state": repo / ".orchestrator" / "state.json"})

    print("self-test: ok")


def main() -> int:
    args = parser().parse_args()
    if args.self_test:
        self_test()
        return 0

    repo = args.repo.expanduser().resolve()
    prompt_path = args.prompt.expanduser().resolve()
    state_path = args.state.expanduser().resolve()
    output_path = args.output.expanduser().resolve()
    events_path = (args.events.expanduser().resolve() if args.events
                   else output_path.with_suffix(".events.jsonl"))
    stderr_path = output_path.with_suffix(".stderr.log")
    goal_context_path = args.goal_context.expanduser().resolve() if args.goal_context else None
    args.goal_context = goal_context_path

    if not repo.is_dir():
        raise SystemExit(f"Repository directory does not exist: {repo}")
    if not prompt_path.is_file():
        raise SystemExit(f"Prompt file does not exist: {prompt_path}")
    if goal_context_path and not goal_context_path.is_file():
        raise SystemExit(f"Goal context file does not exist: {goal_context_path}")

    controller_paths = {
        "prompt": prompt_path,
        "state": state_path,
        "output": output_path,
        "events": events_path,
        "stderr": stderr_path,
        "goal-context": goal_context_path,
    }
    exposed = controller_artifacts_in_repo(repo, controller_paths)
    if exposed and not args.allow_controller_artifacts_in_repo:
        details = ", ".join(f"{name}={path}" for name, path in exposed)
        raise SystemExit(
            "Controller artifacts must live outside Claude's writable --repo directory. "
            "Run Claude in an isolated implementation worktree and keep .orchestrator in "
            f"the controller checkout. Exposed paths: {details}"
        )

    prompt = prompt_path.read_text(encoding="utf-8")
    if not prompt.strip():
        raise SystemExit("Prompt file is empty")

    state = load_state(state_path)
    recorded_repo = state.get("repo")
    if recorded_repo and Path(recorded_repo) != repo:
        raise SystemExit(f"State belongs to another repository: {recorded_repo}")

    if args.dry_run:
        preview = dict(state)
        preview.setdefault("session_id", "<uuid-generated-at-launch>")
        safe = build_command(args, prompt, preview, bool(state.get("session_id") and state.get("started")))
        safe[2] = f"<prompt:{len(prompt)} chars>"
        print(json.dumps({"cwd": str(repo), "command": safe}, ensure_ascii=False, indent=2))
        return 0

    resume = prepare_session(state, repo, state_path)
    cmd = build_command(args, prompt, state, resume)

    seen, error = new_seen(), None
    try:
        returncode, timed_out, interrupted = run_claude(
            cmd, repo, state, state_path, events_path, stderr_path, args.timeout, seen)
    except OSError as exc:  # the binary is missing or unrunnable: still a durable ending
        returncode, timed_out, interrupted = -1, False, False
        error = f"{type(exc).__name__}: {exc}"

    status = "failed" if error else classify(seen["result"], returncode, timed_out, interrupted)
    result = seen["result"] or {}
    if status == "failed" and claude_unavailable(seen["result"], seen["rate_limit"]):
        status = "unavailable"

    limit_fields = rate_limit_fields(seen["rate_limit"])

    entry = {
        "turn": int(state.get("turn", 0)) + 1,
        "at": now(),
        "model": args.model,
        "status": status,
        "resumed": resume,
        "prompt": str(prompt_path),
        "prompt_sha256": hashlib.sha256(prompt.encode()).hexdigest(),
        "goal_context_sha256": (
            hashlib.sha256(goal_context_path.read_bytes()).hexdigest()
            if goal_context_path else None
        ),
        "output": str(output_path),
        "events": str(events_path),
        "stderr": str(stderr_path),
        "subtype": result.get("subtype"),
        "is_error": bool(result.get("is_error", True)),
        "num_turns": result.get("num_turns"),
        "total_cost_usd": result.get("total_cost_usd"),
        "context_tokens": seen["context_tokens"] or None,
        "api_retries": seen["api_retries"],
        **limit_fields,
        "claude_retry_at": limit_fields["rate_limit_reset_at"] if status == "unavailable" else None,
        "invalid_lines": seen["invalid_lines"],
        "stream_lines": seen["lines"],
        "exit_code": returncode,
        "error": error,
    }
    record(state, state_path, output_path, status, seen, entry)

    print(json.dumps({"session_id": state["session_id"], **entry}, ensure_ascii=False))
    return EXIT_CODES.get(status, 1)


if __name__ == "__main__":
    raise SystemExit(main())
