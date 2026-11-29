## ADDED Requirements

### Requirement: Account-scoped stateless Responses

The proxy SHALL expose a public version probe at `GET /v1/scoped/responses`. The corresponding POST SHALL require a valid API key with a nonempty explicit subscription account assignment and one `X-XM-Account-Pool` header equal to the lowercase SHA-256 digest of the sorted UTF-8 account IDs joined by newlines. It SHALL use the assigned subscription accounts with ordinary balancing, key controls and usage accounting for stateless non-streaming text reviews.

#### Scenario: Discover an installed provider

- **WHEN** a client requests the version without a key
- **THEN** it receives `accountScopeVersion` equal to 1.

#### Scenario: Verify a saved pool

- **WHEN** the key assignment and digest match and a client submits a stateless text review
- **THEN** the proxy dispatches using only the assigned subscription accounts and returns the normal Responses payload.

#### Scenario: Fail closed

- **WHEN** the key is missing or invalid, the pool is absent or mismatched, or the request requires continuity or tools
- **THEN** the proxy rejects the request before dispatch.
