## MODIFIED Requirements

### Requirement: Native release preserves codex-lb data and is verified

The release MUST use ordinary codex-lb data-directory resolution so existing accounts, settings, usage history, and request statistics appear without import. The build MUST assemble a one-directory release with the native host and bundled backend and MUST exclude local auth/database/key files. The default build SHALL skip test execution. With explicit testing enabled, the build MUST fail unless source contract tests and the isolated packaged self-test pass.

#### Scenario: XA native build completes

- **WHEN** the default Windows build reports success
- **THEN** its printed release path contains the native executable, headless backend and required resources.

#### Scenario: Operator requests verification

- **WHEN** the operator supplies `--test` or `--full-tests`
- **THEN** the build SHALL run source contract tests and the packaged self-test and SHALL also run the upstream unit suite for `--full-tests`.
- **AND** the packaged self-test SHALL cover health, readiness, dashboard HTML/assets, statistics API, persistence initialization and graceful shutdown.
