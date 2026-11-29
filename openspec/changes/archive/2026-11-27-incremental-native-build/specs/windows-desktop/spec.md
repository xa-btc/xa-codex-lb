## ADDED Requirements

### Requirement: Incremental native build

The default Windows builder SHALL retain compiler and backend analysis caches across builds, refresh the packaged dashboard from the current frontend output, and provide a clean build option.

#### Scenario: Dashboard-only edit

- **WHEN** a dashboard rebuild replaces a generated asset
- **THEN** the next package SHALL include the replacement and omit the removed asset without requiring fresh Python dependency analysis.
