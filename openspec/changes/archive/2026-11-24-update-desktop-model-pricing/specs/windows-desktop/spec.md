## ADDED Requirements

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
