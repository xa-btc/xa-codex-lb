"""Process-local activity counters for the native route monitor. No frame bodies are retained."""

from collections import OrderedDict
from dataclasses import dataclass
from time import monotonic, time


@dataclass(slots=True)
class RouteSignal:
    account_id: str
    model: str
    conversation_id: str | None
    reasoning_effort: str | None
    kind: str
    sequence: int
    observed_at_ms: int
    touched: float


_routes: OrderedDict[tuple[str, str, str | None, str, str | None], RouteSignal] = OrderedDict()
_sequence = 0
_MAX_ROUTES = 512
_VISIBLE_SECONDS = 15


def record_route_frame(
    account_id: str,
    model: str | None,
    event_type: str | None,
    reasoning_effort: str | None = None,
    conversation_id: str | None = None,
) -> None:
    # Writers and snapshots run synchronously on the proxy's ASGI event loop.
    if not model or not event_type:
        return
    if event_type in ("response.created", "response.in_progress"):
        kind = "started"
    elif event_type.startswith("response.reasoning"):
        kind = "reasoning"
    elif event_type.startswith(("response.function_call", "response.custom_tool_call")):
        kind = "tool"
    elif event_type.endswith(".delta"):
        kind = "output"
    else:
        return
    global _sequence
    _sequence += 1
    key = (account_id, model, reasoning_effort, kind, conversation_id)
    _routes[key] = RouteSignal(
        account_id, model, conversation_id, reasoning_effort, kind, _sequence, int(time() * 1000), monotonic()
    )
    _routes.move_to_end(key)
    if len(_routes) > _MAX_ROUTES:
        _routes.popitem(last=False)


def recent_route_signals() -> list[RouteSignal]:
    cutoff = monotonic() - _VISIBLE_SECONDS
    while _routes and next(iter(_routes.values())).touched < cutoff:
        _routes.popitem(last=False)
    return list(_routes.values())
