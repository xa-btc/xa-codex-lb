from __future__ import annotations

import json
from pathlib import Path

XA_APP = Path(__file__).resolve().parents[1]


def test_dependency_lock_pins_webview2_with_sha256() -> None:
    lock = json.loads((XA_APP / "dependencies.lock.json").read_text(encoding="utf-8"))
    webview = lock["webview2"]
    assert webview["version"] == "1.0.4078.44"
    assert len(webview["sha256"]) == 64
    int(webview["sha256"], 16)


def test_native_host_uses_owned_shutdown_event_and_webview2() -> None:
    source = (XA_APP / "src" / "main.cpp").read_text(encoding="utf-8")
    assert "CreateCoreWebView2EnvironmentWithOptions" in source
    assert "CreateEventW" in source
    assert "SetEvent" in source
    assert "JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE" in source
    assert "TerminateProcess(g_app.backendProcess" in source
    assert "backendReady.load()" in source
    assert source.count("g_app.backendReady = true") == 2
    assert "taskkill" not in source.casefold()


def test_native_owned_backend_disables_http_responses_session_bridge() -> None:
    source = (XA_APP / "src" / "main.cpp").read_text(encoding="utf-8")
    child_environment_start = source.index(
        "const std::map<std::wstring, std::wstring> childEnvironment"
    )
    self_test_start = source.index("if (g_app.options.selfTest)", child_environment_start)
    ordinary_child_environment = source[child_environment_start:self_test_start]
    bridge_override = (
        '{L"CODEX_LB_HTTP_RESPONSES_SESSION_BRIDGE_ENABLED", L"false"}'
    )

    assert bridge_override in ordinary_child_environment
    assert source.count("CODEX_LB_HTTP_RESPONSES_SESSION_BRIDGE_ENABLED") == 1


def test_native_host_uses_static_webview_loader_and_static_msvc_runtime() -> None:
    cmake = (XA_APP / "CMakeLists.txt").read_text(encoding="utf-8")
    assert "WebView2LoaderStatic.lib" in cmake
    assert 'MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>"' in cmake


def test_release_contract_excludes_local_auth_and_database_names() -> None:
    expected_exclusions = {"auth.json", "store.db", "encryption.key"}
    build_source = (XA_APP / "build.py").read_text(encoding="utf-8")
    assert all(name in build_source for name in expected_exclusions)
    assert "def _safe_remove_generated_child" in build_source
    assert "shutil.rmtree(package_dir)" not in build_source
    assert "shutil.rmtree(test_data)" not in build_source


def test_backend_spec_excludes_unused_legacy_database_drivers() -> None:
    spec = (XA_APP / "backend.spec").read_text(encoding="utf-8")
    assert '"MySQLdb"' in spec
    assert '"pysqlite2"' in spec
    assert '"sqlalchemy.dialects.sqlite.aiosqlite"' in spec
    assert '"sqlalchemy.dialects.postgresql.asyncpg"' in spec
    assert '"sqlalchemy.dialects.postgresql.psycopg"' in spec


def test_backend_spec_bundles_offline_pricing_snapshot() -> None:
    spec = (XA_APP / "backend.spec").read_text(encoding="utf-8")
    assert '(str(repo_root / "app/core/usage/pricing_snapshot.json"), "app/core/usage")' in spec
    catalog = json.loads((XA_APP.parent / "app/core/usage/pricing_snapshot.json").read_text(encoding="utf-8"))
    assert {"gpt-6.3-astra", "gpt-6.2-astra", "gpt-6.2-sol", "gpt-6.1-terra"} <= catalog["models"].keys()


def test_desktop_icon_contains_the_reviewed_frames() -> None:
    import struct

    icons = XA_APP / "assets/icons"
    data = (icons / "windows/app.ico").read_bytes()
    sizes = (16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 128, 256)
    assert struct.unpack_from("<HHH", data) == (0, 1, len(sizes))
    for index, size in enumerate(sizes):
        width, height, _, _, _, _, length, offset = struct.unpack_from("<BBBBHHII", data, 6 + index * 16)
        assert (width or 256, height or 256) == (size, size)
        assert data[offset:offset + length] == (icons / "frames" / f"{size}.png").read_bytes()


def test_desktop_registry_resources_and_migration_head() -> None:
    from alembic.script import ScriptDirectory

    spec = (XA_APP / "backend.spec").read_text(encoding="utf-8")
    assert '"app/core/openai/gpt-6-astra-instructions*.txt"), "app/core/openai"' in spec
    app = XA_APP.parent / "app"
    for suffix in (".txt", ".LICENSE.txt"):
        assert (app / "core/openai" / f"gpt-6-astra-instructions{suffix}").stat().st_size > 0
    scripts = ScriptDirectory(str(app / "db/alembic"))
    assert len(scripts.get_heads()) == 1
    history = {step.revision for step in scripts.walk_revisions()}
    assert "20261129_000000_request_connection_owner" in history
    assert "20261211_000000_merge_cache_write_and_model_source_heads" in history
