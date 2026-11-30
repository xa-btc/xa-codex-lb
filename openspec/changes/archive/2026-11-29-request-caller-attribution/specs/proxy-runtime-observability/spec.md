## ADDED Requirements

### Requirement: Routing activity caller attribution

Routing activity SHALL display the client group for historical and new requests and the request kind for the inspected route. For Windows loopback proxy requests with an identifiable TCP peer, the log SHALL record the connection owner's executable basename and PID and expose them only to viewers authorized for sensitive request metadata.

#### Scenario: Editor prewarm

- **WHEN** an operator inspects a prewarm reporting the Codex VS Code client
- **THEN** the route identifies the VS Code extension and the prewarm

#### Scenario: Incomplete evidence

- **WHEN** either the client group or connection owner is unavailable
- **THEN** the dashboard leaves the missing identity unknown independently of the available identity
