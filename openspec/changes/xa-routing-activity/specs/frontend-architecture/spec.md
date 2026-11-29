## ADDED Requirements

### Requirement: Native routing activity

The native dashboard SHALL display a routing activity tab with local active stream and response-create leases and recent request-log model, status, reasoning effort and reported reasoning tokens.

#### Scenario: Idle or unavailable telemetry

- **WHEN** the selected process has zero active leases and no recent upstream or usage events, or telemetry is unavailable
- **THEN** the view distinguishes idle and unavailable lease telemetry and only animates work supported by an observed lease or event.

#### Scenario: Account identity

- **WHEN** a viewer lacks account-write permission
- **THEN** the live snapshot omits individual account identities.

#### Scenario: Route and price inspection

- **WHEN** the dashboard observes a new positive token count for a request
- **THEN** it animates the recorded account-to-model route through the central nebula and shows the recent recorded cost, token volume and timing.
- **WHEN** the operator compares a priced model for a request with known input and output usage
- **THEN** the estimate uses the active pricing catalog and the same token mix, service tier and request time as the recorded request.

#### Scenario: Streaming CLI activity

- **WHEN** an owned response emits output, reasoning or tool events over HTTP streaming, WebSocket or the HTTP bridge
- **THEN** the dashboard SHALL animate the observed account and model before the final usage record is available, respect reduced-motion settings, and omit frame bodies from its feed.

#### Scenario: Concurrent reasoning efforts

- **WHEN** requests use the same model with different reasoning efforts
- **THEN** each observed model and effort pair SHALL have a distinct destination card for its live stream and reported usage signals, with unspecified effort displayed separately.

#### Scenario: CLI Ultra reported as Xhigh

- **WHEN** a native Activity signal or request reports Xhigh or Max and its matching local CLI turn records Ultra for the same model
- **THEN** Activity SHALL display Ultra for that turn and retain the reported effort when the turn cannot be verified.

#### Scenario: Reasoning effort changes during a turn

- **WHEN** the CLI applies a new reasoning effort during a turn
- **THEN** Activity SHALL label each observed signal and request using the latest matching CLI selection at its timestamp, including changes between any supported effort levels.

#### Scenario: Account balances in privacy mode

- **WHEN** the operator can read account summaries and hides account identities
- **THEN** each matched account card SHALL show its remaining quota windows, subscription and purchased credit balances, and available reset count using the dashboard values while blurring the account label using the dashboard privacy style. The route inspector and recent request list SHALL apply the same blur to account labels.

#### Scenario: Remember the comparison model

- **WHEN** the operator chooses a comparison model and returns to Activity in the same app profile
- **THEN** Activity SHALL restore that model and keep it selected as requests change, including while a quote is unavailable.

#### Scenario: Trace accounts through the router

- **WHEN** several accounts send traffic through the Activity router
- **THEN** each visible account SHALL use a consistent color for its wires and packets on both sides of the router, with separate center lanes and distinct endpoints for accounts sharing a destination.

#### Scenario: Compare models during live traffic

- **WHEN** new requests arrive while the comparison menu is open
- **THEN** Activity SHALL update its recent request feed in place, preserve the open menu and inspected request, and resume following the latest request when the menu closes if follow mode is active.
