# Update desktop model pricing

## Why

The bundled October catalog predates GPT-6.2 Astra, GPT-6.2 Sol, and GPT-6.1 Terra. The desktop backend must ship the same pricing data as a source installation.

## What Changes

- Include the current published token rates for these models and apply the dated Ultrafast promotion to eligible requests.
- Include the offline catalog in the Windows package and verify persisted request and dashboard estimates.

## Impact

These changes affect API-equivalent usage estimates, cost-based quotas, and Windows backend packaging.

OpenAI publishes separate short-context and long-context tables for Standard, Flex, Fast, and Ultrafast. The estimate uses the uncached input, cached input, and output counts available in request logs. [OpenAI API pricing](https://developers.openai.com/api/docs/pricing)
