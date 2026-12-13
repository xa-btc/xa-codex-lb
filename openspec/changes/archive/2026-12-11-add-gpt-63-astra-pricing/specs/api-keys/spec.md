## ADDED Requirements

### Requirement: GPT-6.3 Astra cost estimates

The service MUST price GPT-6.3 Astra and dated snapshots using Standard or Fast rates for uncached input, cached input, cache writes and output. It MUST apply long-context pricing to the full request only above 272,000 total input tokens, including cached tokens.

#### Scenario: Fast long-context estimate

- **WHEN** a Fast request uses 300,000 input tokens including 200,000 cached reads and generates 10,000 output tokens
- **THEN** the request log and usage summary include USD 4.72
