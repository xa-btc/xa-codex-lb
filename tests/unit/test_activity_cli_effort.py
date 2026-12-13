import json
import os
import sqlite3
from pathlib import Path

from app.modules.dashboard.cli_effort import _resolve


def test_display_uses_matching_turn_and_model(tmp_path: Path) -> None:
    sessions = tmp_path / "sessions"
    sessions.mkdir()
    rollout = sessions / "thread.jsonl"
    with rollout.open("wb") as output:
        offsets = []
        for turn, effort in (("one", "ultra"), ("two", "xhigh")):
            offsets.append(output.tell())
            record = {"type": "turn_context", "payload": {"turn_id": turn, "effort": effort, "model": "astra"}}
            output.write(json.dumps(record).encode() + b"\n")

    with sqlite3.connect(tmp_path / "state_5.sqlite") as state:
        state.execute("CREATE TABLE threads(id, rollout_path)")
        stored_path = "\\\\?\\" + str(rollout) if os.name == "nt" and rollout.drive.endswith(":") else str(rollout)
        state.execute("INSERT INTO threads VALUES (?, ?)", ("thread", stored_path))
    with sqlite3.connect(tmp_path / "thread_history_1.sqlite") as history:
        history.execute(
            "CREATE TABLE thread_turns(thread_id, turn_id, started_at, completed_at, "
            "rollout_byte_offset, rollout_end_byte_offset)"
        )
        history.executemany(
            "INSERT INTO thread_turns VALUES (?, ?, ?, ?, ?, ?)",
            [
                ("thread", "one", 10, 20, offsets[0], offsets[1]),
                ("thread", "two", 30, None, offsets[1], None),
            ],
        )

    assert _resolve(
        tmp_path,
        [
            ("thread", "astra", "xhigh", 15),
            ("thread", "astra", "xhigh", 35),
            ("thread", "sol", "xhigh", 15),
            ("unknown", "astra", "xhigh", 15),
            ("thread", "astra", "medium", 15),
            ("thread", "astra", "xhigh", 25),
        ],
    ) == ["ultra", "xhigh", "xhigh", "xhigh", "ultra", "xhigh"]

    # An open turn can change effort several times after its initial context was already cached.
    for index, effort in enumerate(("ultra", "xhigh", "max", "high", "medium", "low", "minimal", "none")):
        instant = 40 + index
        event = {
            "timestamp": f"1970-01-01T00:00:{instant}.500Z",
            "type": "event_msg",
            "payload": {
                "type": "thread_settings_applied",
                "thread_id": "thread",
                "thread_settings": {"model": "astra", "reasoning_effort": effort},
            },
        }
        with rollout.open("ab") as output:
            output.write(json.dumps(event).encode() + b"\n")
        assert _resolve(tmp_path, [("thread", "astra", "xhigh", instant + 0.5)]) == [effort]
    assert _resolve(
        tmp_path,
        [
            ("thread", "astra", "xhigh", 41.499),
            ("thread", "astra", "xhigh", 41.500),
        ],
    ) == ["ultra", "xhigh"]
