# Implementation

- [x] Add public capability discovery and enforce the pool digest on authenticated requests.
- [x] Route text reviews through the assigned subscription accounts with normal model and usage controls.
- [x] Exercise readiness, fail-closed behavior and successful routing, then validate the specification.

The focused integration run passed 38 tests, including discovery in both global authentication modes, assignment drift, duplicate pool headers, invalid inputs, empty-tools compatibility, token accounting, and failover to the second selected account. The change passed strict OpenSpec validation and the runtime and test files passed Ruff.
