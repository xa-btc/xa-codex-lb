## Context

Codex-lb is a FastAPI/SQLAlchemy Python service with a built React dashboard. Rewriting that backend in C++ would be a separate product rewrite and would discard the upstream implementation. This change replaces only the desktop host: the process with a window, icon, lifecycle policy, and embedded browser is native C++; a separately bundled headless executable runs the unchanged server.

## Goals

- Put every XA desktop source and build artifact definition under `xa-app/`.
- Make `Codex LB.exe` a native PE built from open C++ source.
- Preserve existing data, auth integration, routes, and dashboard behavior.
- Make backend ownership explicit and graceful.
- Make the build reproducible from one Python entry point.

## Non-goals

- Reimplement FastAPI, SQLAlchemy, Alembic, OAuth, or proxy routing in C++.
- Add remote desktop-server attachment or a new codex-lb setting.
- Bundle a fixed Edge browser runtime.

## Architecture

`xa-app/build.py` performs four build stages:

1. synchronize locked Python dependencies and compile the React dashboard;
2. freeze `xa-app/backend_entry.py` and the codex-lb package into a headless backend folder;
3. obtain the pinned Microsoft WebView2 SDK and build `Codex LB.exe` with CMake and MSVC;
4. assemble and smoke-test `xa-app/release/Codex LB/`.

The native host creates its Win32 window and WebView2 loading view immediately. A worker probes `127.0.0.1:<port>` and requires both the codex-lb health payload and `X-App-Version`. A healthy existing process is reused. Otherwise the host starts `backend/codex-lb-backend.exe` with a unique named shutdown event in its environment. The backend entry waits for that event and sets Uvicorn's `should_exit` flag, preserving the normal FastAPI lifespan shutdown. Closing the window signals only an owned backend and waits for it; reused services remain.

## Icon

The icon generator follows XA DevHub's deterministic design language: dark navy rounded square, accent-blue border, white `L`, and accent-blue `B`. It emits a multi-resolution ICO used as the executable resource and Win32 class icon. The generator source is retained so the asset is reproducible and open.

## Security and failure handling

- The release never includes `auth.json`, `store.db`, or `encryption.key`.
- The C++ host logs only operational lifecycle information and never request headers, payloads, environment values, or tokens.
- Port conflicts and missing WebView2 are rendered in the persistent native window with an actionable message.
- The backend shutdown event name contains random process-local entropy but no credential and is inherited only as an environment value by the child.

## Example

With no service running, double-clicking `Codex LB.exe` displays the branded loading window, starts the bundled backend invisibly, and navigates to the live dashboard using the existing `%USERPROFILE%\.codex-lb` database. Closing the window signals the named event, the backend completes its application shutdown, and both owned processes exit. If the console service already owns port 2455, the same window attaches to it and leaves it alive on close.

