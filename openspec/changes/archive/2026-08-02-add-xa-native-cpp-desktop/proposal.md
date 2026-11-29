## Why

The fork needs a maintainable XA-owned desktop application whose product shell is native C++ rather than a Python/pywebview GUI. Application source, build instructions, icon generation, backend packaging, and verification should live together in a tracked `xa-app/` folder.

## What Changes

- Add a native Win32 C++ WebView2 application that hosts the existing dashboard.
- Add an XA-style `LB` application icon used by the executable, title bar, taskbar, and running window.
- Add a Python build/run orchestrator and all CMake, resource, backend-freezing, test, and documentation files under `xa-app/`.
- Reuse a healthy codex-lb service or start and own the bundled Python backend; Python remains the existing server implementation, not the desktop UI.
- Replace the obsolete root pywebview/PyInstaller GUI wiring with the native XA application workflow.

## Capabilities

### New Capabilities

- `windows-desktop`

### Modified Capabilities

(none)

## Impact

- **Native code:** tracked Win32/WebView2 C++17 sources and CMake build.
- **Build:** `xa-app/build.py` builds the frontend, frozen backend, native host, release bundle, and smoke tests.
- **Runtime:** the visible process is a native C++ Windows executable; the bundled codex-lb Python service remains headless.
- **Dependencies:** pinned Microsoft WebView2 SDK and PyInstaller build tool; Evergreen WebView2 Runtime on the target Windows machine.
- **Documentation:** native application build and operator guide in `xa-app/README.md` plus published Windows desktop documentation.

