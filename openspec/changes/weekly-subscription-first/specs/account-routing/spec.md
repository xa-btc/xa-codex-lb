## ADDED Requirements

### Requirement: Weekly subscription first

Weekly-first routing SHALL prioritize eligible accounts with the highest reported remaining subscription percentage, rotate equivalent movable requests, and admit purchased balances only after subscription exhaustion across the eligible pool.

#### Scenario: Sticky account at zero

- **WHEN** a movable request has a previous account at zero and another eligible account reports remaining subscription quota
- **THEN** selection routes the request to the account with subscription quota.

#### Scenario: Account quota display

- **WHEN** the dashboard or Activity account card has a known remaining quota percentage
- **THEN** it displays two decimal places.
