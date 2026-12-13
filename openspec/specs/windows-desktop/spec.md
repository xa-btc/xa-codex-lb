# windows-desktop Specification

## Purpose
Define the build, runtime, ownership, branding, data-preservation, and verification contract for the XA native Windows application.

## Requirements

### Requirement: XA desktop product source is native and self-contained

The fork MUST keep the desktop application's C++ source, CMake definitions, Windows resources, dependency pins, backend packaging definition, tests, build script, and build documentation under the tracked `xa-app/` directory. The visible `Codex LB.exe` process MUST be a native C++ Windows application and MUST NOT depend on pywebview or a Python GUI entry point.

#### Scenario: Contributor inspects the application folder

- **WHEN** a contributor opens `xa-app/`
- **THEN** the folder contains all open source files needed to build the native application
- **AND** `xa-app/build.py` documents and performs the supported build/run workflow

### Requirement: Native window hosts the existing dashboard

The C++ application MUST create a persistent native Win32 window, initialize the Microsoft Edge WebView2 control, show a loading document immediately, and navigate to the existing codex-lb dashboard only after the service passes its health identity contract. It MUST show actionable errors inside the native window when WebView2, the backend, or the configured port is unavailable.

#### Scenario: Operator launches the native executable

- **WHEN** an operator double-clicks `Codex LB.exe`
- **THEN** a native loading window appears without a console or separate browser
- **AND** the live dashboard replaces the loading view after backend readiness

### Requirement: Native launcher owns only the backend it starts

The native launcher MUST reuse a healthy codex-lb service on the configured loopback port, MUST refuse to replace an unrelated listener, and MUST start the bundled backend invisibly when the port is unused. It MUST signal and wait for graceful shutdown of an owned backend and MUST NOT stop a reused backend.

#### Scenario: Existing healthy service is reused

- **GIVEN** codex-lb is healthy on the selected port
- **WHEN** the native app opens and closes
- **THEN** the dashboard uses that service
- **AND** the service remains healthy with the same process after the app closes

#### Scenario: Bundled backend is owned

- **GIVEN** the selected port is unused
- **WHEN** the native app opens and closes
- **THEN** it starts the bundled backend with a private shutdown event
- **AND** closing the window causes the backend to complete graceful Uvicorn shutdown

### Requirement: XA LB icon identifies the running application

The native executable MUST embed a deterministic multi-resolution icon with a white `L` and a blue `B` on a dark navy rounded square with a blue border. The large and small window class icons, title bar, taskbar, and executable file MUST use that resource.

#### Scenario: Native application is running

- **WHEN** Windows displays the executable or its running window
- **THEN** the XA-style LB icon is visible instead of a generic application icon

### Requirement: Native release preserves codex-lb data and is verified

The release MUST use ordinary codex-lb data-directory resolution so existing accounts, settings, usage history, and request statistics appear without import. The build MUST assemble a one-directory release with the native host and bundled backend and MUST exclude local auth/database/key files. The default build SHALL skip test execution. With explicit testing enabled, the build MUST fail unless source contract tests and the isolated packaged self-test pass.

#### Scenario: XA native build completes

- **WHEN** the default Windows build reports success
- **THEN** its printed release path contains the native executable, headless backend and required resources.

#### Scenario: Operator requests verification

- **WHEN** the operator supplies `--test` or `--full-tests`
- **THEN** the build SHALL run source contract tests and the packaged self-test and SHALL also run the upstream unit suite for `--full-tests`.
- **AND** the packaged self-test SHALL cover health, readiness, dashboard HTML/assets, statistics API, persistence initialization and graceful shutdown.

### Requirement: Offline pricing in the Windows backend

The Windows package MUST ship the backend pricing snapshot alongside the pricing module.

#### Scenario: First request on an offline installation

- **WHEN** a freshly built desktop installation estimates a known model before a catalog refresh
- **THEN** the backend can read its bundled snapshot at the same relative path as a source installation

### Requirement: Desktop release version follows the backend

The desktop host, Windows file and product versions, assembly manifest and self-test report MUST use the release version from the repository's project metadata.

#### Scenario: Upstream changes the release version

- **WHEN** the builder configures a desktop build after the backend version changes
- **THEN** the Windows resources and native host receive the updated version

### Requirement: Incremental native build

The default Windows builder SHALL retain compiler and backend analysis caches across builds, refresh the packaged dashboard from the current frontend output, and provide a clean build option.

#### Scenario: Dashboard-only edit

- **WHEN** a dashboard rebuild replaces a generated asset
- **THEN** the next package SHALL include the replacement and omit the removed asset without requiring fresh Python dependency analysis.

### Requirement: Desktop startup after upstream changes

The Windows bundle MUST include the Astra instructions and license and provide one database head reachable from both XA and upstream histories.

#### Scenario: Upgrade the XA profile

- **WHEN** the backend starts on the XA connection-owner revision
- **THEN** the registry imports and the migration retains connection ownership while adding upstream cache-write and model-source support
