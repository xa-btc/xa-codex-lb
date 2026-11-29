## ADDED Requirements

### Requirement: GPT-6.2 and GPT-6.1 Terra request pricing

The system MUST price GPT-6.2 Astra, GPT-6.2 Sol, and GPT-6.1 Terra from the bundled catalog for default and Fast/Priority requests, and price Terra Flex requests at their published rates. The full request MUST use long-context rates above 272,000 input tokens including cache reads. Ultrafast requests for GPT-6.2 Astra and Sol MUST cost three times Standard through February 28, 2027 Pacific time and six times Standard thereafter. Historical request estimates MUST use the request timestamp.

#### Scenario: Cached long-context Astra on Fast

- **WHEN** a GPT-6.2 Astra request on Fast uses 300,000 input tokens including 200,000 cached and generates 10,000 output tokens
- **THEN** the request log and usage summary include an estimated USD 4.72

#### Scenario: Ultrafast promotion expires

- **WHEN** identical GPT-6.2 Sol requests on Ultrafast span midnight on March 1, 2027 in Los Angeles
- **THEN** the earlier request costs three times Standard and the later request costs six times Standard
