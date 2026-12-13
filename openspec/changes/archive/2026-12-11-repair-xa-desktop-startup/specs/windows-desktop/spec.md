## ADDED Requirements

### Requirement: Desktop startup after upstream changes

The Windows bundle MUST include the Astra instructions and license and provide one database head reachable from both XA and upstream histories.

#### Scenario: Upgrade the XA profile

- **WHEN** the backend starts on the XA connection-owner revision
- **THEN** the registry imports and the migration retains connection ownership while adding upstream cache-write and model-source support
