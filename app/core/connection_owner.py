"""Best-effort Windows TCP owner lookup for the client side of a loopback socket."""

from __future__ import annotations

import asyncio
import ctypes
import ntpath
import socket
import struct
import sys
from ipaddress import ip_address

from starlette.types import Scope

from app.core.resilience.overload import is_proxy_path


class LoggedClientIP(str):
    """Carry socket ownership through the same per-request path as the client IP."""

    connection_owner: str

    def __new__(cls, ip: str, connection_owner: str) -> LoggedClientIP:
        value = super().__new__(cls, ip)
        value.connection_owner = connection_owner
        return value


def _process_name(pid: int) -> str | None:
    kernel = ctypes.windll.kernel32
    open_process = kernel.OpenProcess
    open_process.restype = ctypes.c_void_p
    handle = open_process(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not handle:
        return None
    try:
        size = ctypes.c_ulong(32768)
        path = ctypes.create_unicode_buffer(size.value)
        if kernel.QueryFullProcessImageNameW(ctypes.c_void_p(handle), 0, path, ctypes.byref(size)):
            return ntpath.basename(path.value)
    finally:
        kernel.CloseHandle(ctypes.c_void_p(handle))
    return None


def _lookup_owner(client: tuple[str, int], server: tuple[str, int]) -> str | None:
    src = ip_address(client[0])
    dst = ip_address(server[0])
    if not src.is_loopback or src.version != dst.version:
        return None
    ipv4 = src.version == 4
    family = socket.AF_INET if ipv4 else socket.AF_INET6
    # MIB_TCPROW_OWNER_PID and MIB_TCP6ROW_OWNER_PID, in Windows field order.
    row = struct.Struct("<I4sI4sII" if ipv4 else "<16sII16sIIII")
    size = ctypes.c_ulong(0)
    buffer = None
    for _ in range(3):
        result = ctypes.windll.iphlpapi.GetExtendedTcpTable(
            buffer,
            ctypes.byref(size),
            False,
            family,
            5,
            0,  # TCP_TABLE_OWNER_PID_ALL
        )
        if result == 122:  # ERROR_INSUFFICIENT_BUFFER (also handles table growth)
            buffer = ctypes.create_string_buffer(size.value)
            continue
        if result or buffer is None:
            return None
        data = memoryview(buffer).cast("B")
        count = struct.unpack_from("<I", data)[0]
        for offset in range(4, 4 + count * row.size, row.size):
            fields = row.unpack_from(data, offset)
            if ipv4:
                state, local, local_port, remote, remote_port, pid = fields
            else:
                local, _, local_port, remote, _, remote_port, state, pid = fields
            if (
                state == 5
                and local == src.packed
                and remote == dst.packed
                and socket.ntohs(local_port & 0xFFFF) == client[1]
                and socket.ntohs(remote_port & 0xFFFF) == server[1]
            ):
                name = _process_name(pid)
                return f"{name} (PID {pid})" if name else None
        break
    return None


async def capture_connection_owner(scope: Scope) -> None:
    if sys.platform != "win32" or not is_proxy_path(scope["path"]):
        return
    client, server = scope.get("client"), scope.get("server")
    if not client or not server:
        return
    try:
        if ip_address(client[0]).is_loopback:
            scope["codex_lb_connection_owner"] = await asyncio.to_thread(_lookup_owner, client, server)
    except (ValueError, OSError):
        pass  # Non-IP test transports and unavailable OS metadata are valid.
