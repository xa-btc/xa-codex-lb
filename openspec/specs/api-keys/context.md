# API Keys Context

See `openspec/specs/api-keys/spec.md` for normative requirements.

## Background reset sweep progress

The sweep pages by increasing limit ID and advances from the last selected row even when a guarded update misses. This keeps batches bounded without accumulating skipped IDs or weakening the exact `reset_at` ownership guard.

For example, SQLite text `2026-09-19 10:30:18` parses to the same datetime as `2026-09-19 10:30:18.000000`, but does not equal SQLAlchemy's bound representation. That row remains expired and unchanged; it no longer keeps the sweep in a busy loop or blocks later rows. Timestamp normalization and compatibility in lazy-reset/reservation paths are outside this fix. A row already passed by the cursor is reconsidered on the next scheduled sweep.

## Request-aware reservation estimate

The admission budget for token and `cost_usd` limits (Requirement
"Request-aware API-key usage reservations") sizes the input side from the
forwarded request payload: `min(utf8_length(serialized_payload_minus_caps), 8192)`.
Two implementation notes keep that value exact while avoiding redundant work on
the hot path:

- **Shared dump.** `ResponsesRequest.to_payload()` is deterministic, so the
  HTTP bridge prepare path computes it once and threads the same dict through
  client-metadata derivation, the forwarded `response.create` frame and
  `estimate_api_key_request_usage(payload, upstream_payload=...)`. The budget,
  frame bytes and input fingerprints are byte-identical to computing each stage
  from its own dump. When the prepare path rewrites the request (replayed
  side-effect tool-call dedupe under `previous_response_id`) the caller's dump
  is discarded and recomputed from the rewritten request, so the forwarded
  frame never carries un-deduped input. Callers that do not hold a dump keep
  the default single-argument form.
- **Early-exit serialization.** Because the estimate is capped at 8192 bytes,
  the estimator returns the cap as soon as it is proven: an `instructions`
  string of 8192+ characters alone suffices (a JSON string literal is never
  shorter than its character count), otherwise the payload is streamed through
  the same `sort_keys`/`ensure_ascii=False` encoder and stopped once 8192 bytes
  have been produced. Sub-cap payloads still yield the exact serialized length.
  The opaque-context checks (`previous_response_id`, `conversation`, file or
  image references) run before either shortcut, so the conservative `None`
  budget is unchanged.

Edge: a lone surrogate (`"\ud800"`) anywhere in the payload used to raise
`UnicodeEncodeError` (HTTP 500) from the full dump. It now raises only when it
sits in a chunk that is actually UTF-8 encoded, i.e. within the first ~8 KiB of
serialized output and not inside a string literal that the length shortcuts
(`instructions` >= 8192 chars, or a single chunk that alone covers the
remaining budget) prove the cap without encoding. Surrogates skipped that way
yield the 8192 cap like any other large payload.

## GPT-6.2 and GPT-6.1 Terra cost estimates

The November 24, 2026 bundled catalog includes GPT-6.2 Astra, GPT-6.2 Sol, and GPT-6.1 Terra. Cost estimates use uncached input, cache reads, and output. Standard and Fast/Priority use the full-request long-context rates above 272,000 total input tokens. Terra also has published Flex rates. GPT-6.2 Ultrafast costs three times Standard until midnight Pacific on March 1, 2027, when it changes to six times Standard. Request logs use the request timestamp, and cost-based API key reservations use their creation time for settlement. [OpenAI API pricing](https://developers.openai.com/api/docs/pricing)

## GPT-6.3 Astra pricing

[OpenAI’s model page](https://developers.openai.com/api/docs/models/gpt-6.3-astra) lists Standard rates of $8 input, $0.40 cached input, $10 cache writes and $40 output per million tokens. Above 272,000 input tokens these become $16, $0.80, $20 and $60 respectively. Fast doubles each rate. The usage record has one write count without a retention duration, so estimates use the 30-minute rate. A million 12-hour write tokens would cost twice the estimated write charge. Flex and Ultrafast are unsupported.
