import os
import socket
import subprocess
import sys

import pytest
from starlette.requests import HTTPConnection

from app.core.connection_owner import LoggedClientIP, capture_connection_owner
from app.core.request_locality import resolve_request_client_host


@pytest.mark.skipif(sys.platform != "win32", reason="Windows TCP owner table")
@pytest.mark.parametrize(("family", "host"), [(socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")])
async def test_received_socket_identifies_connecting_process(family, host):
    with socket.socket(family) as listener:
        listener.bind((host, 0))
        listener.listen()
        listener.settimeout(10)
        script = (
            "import os,socket,sys; "
            "s=socket.create_connection((sys.argv[1], int(sys.argv[2])),timeout=10); "
            "s.sendall(str(os.getpid()).encode()+b'\\n'); s.recv(1)"
        )
        # A venv launcher on Windows can spawn a child with a different PID.
        with subprocess.Popen([sys.executable, "-c", script, host, str(listener.getsockname()[1])]) as proc:
            with listener.accept()[0] as connection:
                with connection.makefile("rb") as stream:
                    pid = int(stream.readline())
                scope = dict(
                    type="websocket",
                    path="/backend-api/codex/responses",
                    headers=[],
                    client=connection.getpeername()[:2],
                    server=connection.getsockname()[:2],
                )
                await capture_connection_owner(scope)
                address = resolve_request_client_host(HTTPConnection(scope))
                assert isinstance(address, LoggedClientIP)
                assert pid != os.getpid()
                assert address.connection_owner.lower() == f"python.exe (pid {pid})"
                connection.sendall(b"x")
            assert proc.wait(timeout=10) == 0
