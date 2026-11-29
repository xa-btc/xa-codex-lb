## 1. Native application contract

- [x] 1.1 Add tracked `xa-app/` CMake, C++17, resource, and dependency definitions.
- [x] 1.2 Add deterministic XA-style multi-resolution LB icon generation and executable resource wiring.
- [x] 1.3 Implement native window, WebView2 lifecycle, health identification, visible error states, and resize handling.

## 2. Backend ownership and packaging

- [x] 2.1 Add a headless backend entry with named-event graceful shutdown.
- [x] 2.2 Add a PyInstaller backend spec containing dashboard, migrations, templates, and configuration registries.
- [x] 2.3 Implement `xa-app/build.py` build, run, clean-target guards, release assembly, and self-test workflow.

## 3. Repository integration

- [x] 3.1 Remove obsolete root pywebview GUI dependencies/entry point and refresh `uv.lock`.
- [x] 3.2 Add `xa-app/README.md`, published desktop docs, navigation, and scoped ignore rules.
- [x] 3.3 Add native source-contract and backend lifecycle tests.

## 4. Verification

- [x] 4.1 Validate icon resources, C++ compilation, warnings, and native PE imports.
- [x] 4.2 Run packaged isolated backend/dashboard/stats/persistence/graceful-shutdown self-test.
- [x] 4.3 Launch the native executable, visually confirm the LB icon and live dashboard, and prove reuse/owned shutdown behavior.
- [x] 4.4 Run focused tests, strict docs/OpenSpec validation, synchronize the capability, and archive the verified change.
