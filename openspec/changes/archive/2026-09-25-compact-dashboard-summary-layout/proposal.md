## Why

The XA desktop dashboard shows six summary cards in a five-column grid, leaving Error Rate alone on a second row. Accounts appear below the credit cards, making account status harder to reach.

## What Changes

- Fit the visible summary cards in one equal-width row at desktop widths of at least 1280 CSS pixels, retaining responsive wrapping on smaller screens.
- Place Accounts directly after the summary cards and before the 5-Hour Credits, Weekly Credits, and weekly pace cards.
- Match the loading skeleton to the summary count and section order.

## Capabilities

### Modified Capabilities

- `frontend-architecture`: Define the desktop summary row and account-first dashboard section order.

## Impact

The shared React dashboard embedded by `xa-app` changes presentation only. Account controls, preferences, metrics, API contracts, and native process ownership remain unchanged.
