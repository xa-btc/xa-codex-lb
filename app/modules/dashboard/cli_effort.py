"""Resolve time-specific CLI reasoning effort for the native Activity view using the owning Codex turn."""

import json
import sqlite3
from contextlib import closing
from dataclasses import dataclass, field
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from threading import Lock

from starlette.concurrency import run_in_threadpool

# Only the XA desktop entry point provides a local CLI home.
cli_home: Path | None = None
EffortSample = tuple[str | None, str, str | None, float]


@dataclass
class _TurnTimeline:
    cursor: int
    changes: list[tuple[float, str, str | None]] = field(default_factory=list)
    lock: Lock = field(default_factory=Lock)
    matched: bool = False


@lru_cache(maxsize=128)
def _timeline(path: Path, offset: int, turn_id: str) -> _TurnTimeline:
    return _TurnTimeline(offset)


def _turn_selection(
    path: Path, offset: int, end: int | None, turn_id: str, thread: str, timestamp: float
) -> tuple[str, str | None] | None:
    timeline = _timeline(path, offset, turn_id)
    with timeline.lock:
        limit = end if end is not None else path.stat().st_size
        if timeline.cursor < limit:
            with path.open("rb") as source:
                source.seek(timeline.cursor)
                while source.tell() < limit:
                    # Inspect the envelope first. Skip large message and tool bodies in bounded chunks.
                    prefix = source.readline(min(256, limit - source.tell()))
                    metadata = b'"turn_context"' in prefix or b'"thread_settings_applied"' in prefix
                    pieces = [prefix] if metadata else []
                    chunk = prefix
                    while chunk and not chunk.endswith(b"\n") and source.tell() < limit:
                        chunk = source.readline(min(65536, limit - source.tell()))
                        if metadata:
                            pieces.append(chunk)
                    if not chunk.endswith(b"\n"):
                        break  # Retry a partially flushed line on the next poll.
                    timeline.cursor = source.tell()
                    if not metadata:
                        continue
                    event = json.loads(b"".join(pieces))
                    if not isinstance(event, dict):
                        continue
                    payload = event.get("payload")
                    if not isinstance(payload, dict):
                        continue
                    if event.get("type") == "turn_context":
                        if payload.get("turn_id") != turn_id:
                            break
                        timeline.matched = True
                        model, effort = payload.get("model"), payload.get("effort")
                        # The opening context also covers response events just before its flush.
                        at = (
                            float("-inf")
                            if not timeline.changes
                            else datetime.fromisoformat(event["timestamp"]).timestamp()
                        )
                    elif (
                        timeline.matched
                        and event.get("type") == "event_msg"
                        and payload.get("type") == "thread_settings_applied"
                        and payload.get("thread_id") == thread
                    ):
                        settings = payload.get("thread_settings")
                        if not isinstance(settings, dict) or "reasoning_effort" not in settings:
                            continue
                        model, effort = settings.get("model"), settings["reasoning_effort"]
                        at = datetime.fromisoformat(event["timestamp"]).timestamp()
                    else:
                        continue
                    if isinstance(model, str) and (effort is None or isinstance(effort, str)):
                        timeline.changes.append((at, model, effort))
        for at, model, effort in reversed(timeline.changes):
            if at <= timestamp:
                return model, effort
    return None


def _resolve(home: Path, samples: list[EffortSample]) -> list[str | None]:
    result = [effort for _, _, effort, _ in samples]
    try:
        with (
            closing(sqlite3.connect((home / "state_5.sqlite").as_uri() + "?mode=ro", uri=True, timeout=0.1)) as state,
            closing(
                sqlite3.connect((home / "thread_history_1.sqlite").as_uri() + "?mode=ro", uri=True, timeout=0.1)
            ) as history,
        ):
            for index, (thread, model, effort, timestamp) in enumerate(samples):
                if not thread:
                    continue
                matches = history.execute(
                    "SELECT turn_id, rollout_byte_offset, rollout_end_byte_offset FROM thread_turns "
                    "WHERE thread_id=? AND started_at<=? "
                    "AND (completed_at IS NULL OR completed_at>=?) ORDER BY started_at DESC LIMIT 2",
                    (thread, int(timestamp), int(timestamp)),
                ).fetchall()
                if len(matches) != 1 or matches[0][1] is None:
                    continue
                location = state.execute("SELECT rollout_path FROM threads WHERE id=?", (thread,)).fetchone()
                if not location or not location[0]:
                    continue
                try:
                    path = Path(location[0]).resolve()
                    # Codex stores Windows extended-length paths; compare directory identity across both spellings.
                    if not any(
                        parent.name in ("sessions", "archived_sessions") and parent.samefile(home / parent.name)
                        for parent in path.parents
                    ):
                        continue
                    turn_id, offset, end = matches[0]
                    choice = _turn_selection(path, offset, end, turn_id, thread, timestamp)
                    if choice and choice[0] == model and choice[1]:
                        result[index] = choice[1]
                except (OSError, ValueError, LookupError, TypeError, OverflowError):
                    continue
    except sqlite3.Error:
        pass
    return result


async def display_efforts(samples: list[EffortSample]) -> list[str | None]:
    if cli_home and any(thread for thread, _, _, _ in samples):
        return await run_in_threadpool(_resolve, cli_home, samples)
    return [effort for _, _, effort, _ in samples]
